// La función que le pide a la IA volver a decir un mensaje que las reglas no entendieron, probada SIN red y SIN gastar
// (la base y la API son de mentira). Lo que cuesta si sale mal: que sin sesión, sin perfil, sin llave o sin presupuesto
// NO se llame a la IA; que se aparte contra el tope del MES antes y se anote lo real después; que la misma frase no se
// pague dos veces; que no viajen números largos; y que la llave no salga.
// Uso: node --test pruebas/funcion_entender.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";

const js = buildSync({ entryPoints: [new URL("../supabase/functions/entender-mensaje/index.ts", import.meta.url).pathname], bundle: true, format: "esm", write: false }).outputFiles[0].text;
const LLAVE = "sk-ant-LLAVE-DE-MENTIRA";
const RESPUESTA = { es_registro: true, frases: ["Compramos 10 bultos de urea a 580 cada uno."], dudas: [] };

async function montar({ conLlave = true, perfil = true, reserva = { id: "res-1", aviso: false, pct: 3 }, memoria = null, api = null } = {}) {
  const log = { anthropic: [], rpc: [], rest: [] }; let manejador = null;
  const env = { SUPABASE_URL: "https://base.invalid", SUPABASE_SERVICE_ROLE_KEY: "servicio", SUPABASE_ANON_KEY: "publica", ...(conLlave ? { ANTHROPIC_API_KEY: LLAVE } : {}) };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { manejador = f; } };
  globalThis.fetch = async (url, opc = {}) => {
    const u = String(url), cuerpo = opc.body ? JSON.parse(opc.body) : null;
    const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });
    if (u.includes("api.anthropic.com")) { log.anthropic.push({ cuerpo, cab: opc.headers }); return api ? api(cuerpo, log.anthropic.length) : json({ content: [{ type: "text", text: JSON.stringify(RESPUESTA) }], usage: { input_tokens: 900, output_tokens: 40 }, stop_reason: "end_turn" }); }
    if (u.includes("/rpc/tiene_perfil")) return json(perfil);
    if (u.includes("/rpc/reservar_ia_mes")) { log.rpc.push(["reservar", cuerpo]); return json(reserva); }
    if (u.includes("/rpc/cerrar_ia")) { log.rpc.push(["cerrar", cuerpo]); return json(null); }
    if (u.includes("/rest/v1/uso_ia")) { log.rest.push(u); return json(memoria ? [memoria] : []); }
    return json({}, 404);
  };
  await import(`data:text/javascript;base64,${Buffer.from(js + `\n// ${Math.random()}`).toString("base64")}`);
  const jwt = `x.${Buffer.from(JSON.stringify({ sub: "cuenta-1" })).toString("base64url")}.y`;
  const pedir = async (cuerpo, conSesion = true) => { const r = await manejador(new Request("https://f.invalid/", { method: "POST", headers: { "content-type": "application/json", ...(conSesion ? { Authorization: `Bearer ${jwt}` } : {}) }, body: JSON.stringify(cuerpo) })); return { estado: r.status, datos: await r.json() }; };
  return { pedir, log };
}
const PEDIDO = { frase: "compramos urea dies bultos a 580 c/u pa la 53", parcelas: ["El 53", "El 51"], actividades: ["Riego"], productos: ["Urea"], origen: "m123" };

test("sin_sesion_sin_perfil_o_sin_llave_no_se_llama_a_la_ia", async () => {
  let m = await montar(), r = await m.pedir(PEDIDO, false);
  assert.equal(r.estado, 401); assert.equal(m.log.anthropic.length, 0);
  m = await montar({ perfil: false }); r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 403); assert.equal(m.log.anthropic.length, 0);
  m = await montar({ conLlave: false }); r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 503); assert.equal(r.datos.error, "sin_llave"); assert.equal(m.log.rpc.length, 0, "ni siquiera se aparta");
});
test("si_ya_se_llego_al_tope_del_mes_no_se_llama_a_la_ia", async () => {
  const m = await montar({ reserva: { id: null, motivo: "tope_del_mes" } }), r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 429); assert.equal(r.datos.error, "sin_presupuesto"); assert.equal(r.datos.motivo, "tope_del_mes"); assert.equal(m.log.anthropic.length, 0);
});
test("aparta_contra_el_mes_con_su_operacion_usa_el_modelo_barato_y_anota_lo_que_costo", async () => {
  const m = await montar(), r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 200); assert.deepEqual(r.datos.frases, RESPUESTA.frases); assert.equal(r.datos.esRegistro, true);
  const [reservar, cerrar] = m.log.rpc;
  assert.equal(reservar[0], "reservar"); assert.equal(reservar[1].p_funcion, "entender-mensaje"); assert.equal(reservar[1].p_operacion, "entender_mensaje"); assert.equal(reservar[1].p_origen, "m123");
  assert.equal(reservar[1].p_modelo, "claude-haiku-5-5"); assert.equal(reservar[1].p_cuenta, "cuenta-1"); assert.ok(reservar[1].p_microusd_max > 0 && reservar[1].p_microusd_max < 2000, "menos de dos milésimas de dólar por mensaje");
  assert.match(reservar[1].p_huella, /^[0-9a-f]{64}$/);
  assert.equal(m.log.anthropic[0].cuerpo.model, "claude-haiku-5-5"); assert.equal(m.log.anthropic[0].cuerpo.max_tokens, 2000);
  assert.equal(m.log.anthropic[0].cuerpo.output_config.effort, "low", "se dice cuánto piensa: pensar gasta del mismo límite que contestar");
  assert.match(m.log.anthropic[0].cuerpo.messages[0].content, /Parcelas del rancho: El 53, El 51/);
  assert.equal(cerrar[0], "cerrar"); assert.equal(cerrar[1].p_microusd, 110, "900 × 0.10 + 40 × 0.50"); assert.equal(cerrar[1].p_fallo, false);
  assert.ok(!JSON.stringify(r.datos).includes(LLAVE), "la llave nunca viaja de regreso");
});
test("la_misma_frase_no_se_paga_dos_veces", async () => {
  const m = await montar({ memoria: { resultado: { esRegistro: true, frases: ["Ya estaba."], dudas: [] }, microusd: 110 } }), r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 200); assert.equal(r.datos.deMemoria, true); assert.deepEqual(r.datos.frases, ["Ya estaba."]);
  assert.equal(m.log.anthropic.length, 0); assert.equal(m.log.rpc.length, 0);
});
test("un_numero_largo_no_viaja_y_un_mensaje_vacio_no_cuesta", async () => {
  let m = await montar(); await m.pedir({ ...PEDIDO, frase: "depositale a la cuenta 0123 4567 8901 2345 lo de la urea" });
  const mandado = m.log.anthropic[0].cuerpo.messages[0].content;
  assert.ok(!/0123/.test(mandado) && /\[número\]/.test(mandado), mandado);
  m = await montar(); const r = await m.pedir({ frase: "  " });
  assert.equal(r.estado, 400); assert.equal(m.log.anthropic.length, 0); assert.equal(m.log.rpc.length, 0);
});
test("si_la_ia_falla_se_suelta_lo_apartado_y_se_dice_sin_tronar", async () => {
  const m = await montar({ api: () => new Response("sobrecargado", { status: 529 }) }), r = await m.pedir(PEDIDO);
  assert.equal(r.estado, 502); assert.match(r.datos.dice, /queda guardado tal cual/);
  assert.equal(m.log.rpc[1][0], "cerrar"); assert.equal(m.log.rpc[1][1].p_fallo, true); assert.equal(m.log.rpc[1][1].p_microusd, null);
});
