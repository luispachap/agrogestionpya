// La función que le pide a la IA su opinión sobre el expediente de una parcela, probada SIN red y SIN gastar (la base y
// la API son de mentira). Lo que cuesta si sale mal: que sin sesión, sin el perfil que toca, sin llave o sin presupuesto
// NO se llame a la IA; que se aparte contra el tope del MES antes y se anote lo real después; que el mismo expediente
// no se pague dos veces; que las fotos viajen como fotos y a lo más tres; y que la llave no salga.
// Uso: node --test pruebas/funcion_opinion.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";

const js = buildSync({ entryPoints: [new URL("../supabase/functions/opinion-agronomica/index.ts", import.meta.url).pathname], bundle: true, format: "esm", write: false }).outputFiles[0].text;
const LLAVE = "sk-ant-LLAVE-DE-MENTIRA";
const RESPUESTA = { resumen: "Puntas amarillas en la orilla.", recomendaciones: [{ que: "Revisar el riego de la orilla", fundamento: "Se vieron puntas secas y no hay riegos registrados.", basado_en: ["revisión del 2026-12-08"], confianza: "media", falta: ["análisis de agua"] }, { que: "Otra", fundamento: "x", basado_en: [], confianza: "segurísima", falta: [] }], revisar: ["foto de la raíz"], avisos: [] };

async function montar({ conLlave = true, rol = "agronomo", reserva = { id: "res-1", aviso: false, pct: 3 }, memoria = null, api = null } = {}) {
  const log = { anthropic: [], rpc: [], rest: [] }; let manejador = null;
  const env = { SUPABASE_URL: "https://base.invalid", SUPABASE_SERVICE_ROLE_KEY: "servicio", SUPABASE_ANON_KEY: "publica", ...(conLlave ? { ANTHROPIC_API_KEY: LLAVE } : {}) };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { manejador = f; } };
  globalThis.fetch = async (url, opc = {}) => {
    const u = String(url), cuerpo = opc.body ? JSON.parse(opc.body) : null;
    const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });
    if (u.includes("api.anthropic.com")) { log.anthropic.push({ cuerpo, cab: opc.headers }); return api ? api(cuerpo, log.anthropic.length) : json({ content: [{ type: "text", text: JSON.stringify(RESPUESTA) }], usage: { input_tokens: 4000, output_tokens: 600 }, stop_reason: "end_turn" }); }
    if (u.includes("/rpc/mi_rol")) return json(rol);
    if (u.includes("/rpc/reservar_ia_mes")) { log.rpc.push(["reservar", cuerpo]); return json(reserva); }
    if (u.includes("/rpc/cerrar_ia")) { log.rpc.push(["cerrar", cuerpo]); return json(null); }
    if (u.includes("/rest/v1/uso_ia")) { log.rest.push(u); return json(memoria ? [memoria] : []); }
    return json({}, 404);
  };
  await import(`data:text/javascript;base64,${Buffer.from(js + `\n// ${Math.random()}`).toString("base64")}`);
  const jwt = `x.${Buffer.from(JSON.stringify({ sub: "cuenta-1" })).toString("base64url")}.y`;
  const pedir = async (cuerpo, conSesion = true) => { const r = await manejador(new Request("https://f.invalid/", { method: "POST", headers: { "content-type": "application/json", ...(conSesion ? { Authorization: `Bearer ${jwt}` } : {}) }, body: JSON.stringify(cuerpo) })); return { estado: r.status, cuerpo: await r.json() }; };
  return { pedir, log };
}
const FOTO = { b64: "A".repeat(4000), tipoMedio: "image/jpeg" };
const PEDIDO = { expediente: "PARCELA: Parcela A (4 ha). Cultivo: Ajo.\nREVISIONES EN CAMPO: 2026-12-08 (rutina): Hojas amarillas. Tel 492 123 45 67 89.", fotos: [FOTO, FOTO], nivel: "economico", origen: "pa:2026-12-07" };

test("sin_sesion_sin_el_perfil_que_toca_o_sin_llave_no_se_llama_a_la_ia", async () => {
  let m = await montar(), r = await m.pedir(PEDIDO, false);
  assert.equal(r.estado, 401); assert.equal(m.log.anthropic.length, 0);
  for (const rol of ["encargado", "finanzas", "dueno", null]) { m = await montar({ rol }); r = await m.pedir(PEDIDO); assert.equal(r.estado, 403, String(rol)); assert.equal(m.log.anthropic.length, 0); }
  m = await montar({ conLlave: false }); r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 503); assert.equal(r.cuerpo.error, "sin_llave"); assert.equal(m.log.anthropic.length, 0); assert.equal(m.log.rpc.length, 0);
});

test("se_aparta_contra_el_tope_del_mes_antes_de_llamar_y_se_anota_lo_real_despues", async () => {
  const m = await montar(), r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 200); assert.equal(r.cuerpo.ok, true);
  const [res, cie] = m.log.rpc;
  assert.equal(res[0], "reservar"); assert.equal(res[1].p_operacion, "opinion_agronomica"); assert.equal(res[1].p_funcion, "opinion-agronomica"); assert.equal(res[1].p_cuenta, "cuenta-1"); assert.equal(res[1].p_origen, "pa:2026-12-07");
  assert.ok(res[1].p_microusd_max >= Math.ceil((1800 + 1700 * 2) * 0.10 + 6000 * 0.50));
  assert.equal(cie[0], "cerrar"); assert.equal(cie[1].p_microusd, Math.ceil(4000 * 0.10 + 600 * 0.50)); assert.equal(cie[1].p_fallo, false);
  assert.equal(r.cuerpo.uso.microusd, 700);
});

test("sin_presupuesto_no_se_llama_y_se_dice", async () => {
  const m = await montar({ reserva: { id: null, motivo: "tope_del_mes" } }), r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 402); assert.equal(r.cuerpo.error, "sin_presupuesto"); assert.equal(m.log.anthropic.length, 0);
  assert.match(r.cuerpo.dice, /No se guardó ninguna recomendación/);
});

test("el_mismo_expediente_no_se_paga_dos_veces", async () => {
  const m = await montar({ memoria: { resultado: { resumen: "de antes", recomendaciones: [], revisar: [], avisos: [] }, microusd: 700 } }), r = await m.pedir(PEDIDO);
  assert.equal(r.cuerpo.deMemoria, true); assert.equal(r.cuerpo.resumen, "de antes"); assert.equal(m.log.anthropic.length, 0); assert.equal(m.log.rpc.length, 0);
});

test("las_fotos_viajan_como_fotos_a_lo_mas_tres_y_los_numeros_largos_se_tapan", async () => {
  const m = await montar(); await m.pedir({ ...PEDIDO, fotos: [FOTO, FOTO, FOTO, FOTO, { b64: "x", tipoMedio: "image/jpeg" }, { b64: "B".repeat(500), tipoMedio: "application/pdf" }] });
  const c = m.log.anthropic[0].cuerpo.messages[0].content;
  assert.equal(c.filter(x => x.type === "image").length, 3);
  const texto = c.filter(x => x.type === "text").map(x => x.text).join("\n");
  assert.match(texto, /EXPEDIENTE\nPARCELA: Parcela A/); assert.doesNotMatch(texto, /492 123 45 67 89/); assert.match(texto, /\[número\]/);
  assert.equal(m.log.anthropic[0].cuerpo.model, "claude-haiku-5-5"); assert.equal(m.log.anthropic[0].cuerpo.max_tokens, 6000); assert.equal(m.log.anthropic[0].cuerpo.output_config.effort, "medium");
  const s = await montar(); await s.pedir({ ...PEDIDO, nivel: "superior" }); assert.equal(s.log.anthropic[0].cuerpo.model, "claude-sonnet-5-6");
  const g = await montar(), r = await g.pedir({ ...PEDIDO, fotos: [{ b64: "A".repeat(1_500_000), tipoMedio: "image/jpeg" }] });
  assert.equal(r.estado, 400); assert.equal(g.log.anthropic.length, 0);
});

test("lo_que_regresa_va_limpio_una_confianza_rara_es_baja_y_la_llave_no_sale", async () => {
  const m = await montar(), r = await m.pedir(PEDIDO);
  assert.equal(r.cuerpo.recomendaciones.length, 2); assert.equal(r.cuerpo.recomendaciones[1].confianza, "baja"); assert.deepEqual(r.cuerpo.recomendaciones[0].basadoEn, ["revisión del 2026-12-08"]);
  assert.ok(!JSON.stringify(r.cuerpo).includes(LLAVE));
  const malo = await montar({ api: () => new Response(JSON.stringify({ content: [{ type: "text", text: "no soy json" }], usage: { input_tokens: 100, output_tokens: 5 } }), { status: 200 }) }), x = await malo.pedir(PEDIDO);
  assert.equal(x.estado, 502); assert.equal(x.cuerpo.error, "respuesta_ilegible"); assert.equal(malo.log.rpc[1][1].p_fallo, false);
  const caido = await montar({ api: () => new Response("x", { status: 500 }) }), y = await caido.pedir(PEDIDO);
  assert.equal(y.estado, 502); assert.equal(caido.log.rpc[1][1].p_fallo, true); assert.match(y.cuerpo.dice, /No se guardó ninguna recomendación/);
});
