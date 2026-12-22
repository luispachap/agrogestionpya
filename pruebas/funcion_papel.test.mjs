// La función que lee la foto de un papel con IA, probada SIN red y SIN gastar (la base y la API son de mentira).
// Uso: node --test pruebas/funcion_papel.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";

const js = buildSync({ entryPoints: [new URL("../supabase/functions/leer-papel/index.ts", import.meta.url).pathname], bundle: true, format: "esm", write: false }).outputFiles[0].text;
const LLAVE = "sk-ant-LLAVE-DE-MENTIRA";
const LEIDO = { transcripcion: "FERRETERIA\nTOTAL 100.00", tipo: "ticket", campos: { emisor: "Ferretería", total: 100 }, renglones: [], noSeLeyo: [], avisos: [] };
const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });
const contesta = (texto, stop_reason = "end_turn") => json({ content: [{ type: "thinking", thinking: "" }, { type: "text", text: texto }], usage: { input_tokens: 3000, output_tokens: 900 }, stop_reason });

async function montar({ perfil = true, admin = false, reserva = { id: "res-1", aviso: false, pct: 3 }, memoria = null, api = null } = {}) {
  const log = { anthropic: [], rpc: [] }; let manejador = null;
  const env = { SUPABASE_URL: "https://base.invalid", SUPABASE_SERVICE_ROLE_KEY: "servicio", SUPABASE_ANON_KEY: "publica", ANTHROPIC_API_KEY: LLAVE };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { manejador = f; } };
  globalThis.fetch = async (url, opc = {}) => {
    const u = String(url), cuerpo = opc.body ? JSON.parse(opc.body) : null;
    if (u.includes("api.anthropic.com")) { log.anthropic.push(cuerpo); return api ? api(cuerpo, log.anthropic.length) : contesta(JSON.stringify(LEIDO)); }
    if (u.includes("/rpc/tiene_perfil")) return json(perfil);
    if (u.includes("/rpc/es_admin")) return json(admin);
    if (u.includes("/rpc/reservar_ia_mes")) { log.rpc.push(["reservar", cuerpo]); return json(reserva); }
    if (u.includes("/rpc/cerrar_ia")) { log.rpc.push(["cerrar", cuerpo]); return json(null); }
    if (u.includes("/rest/v1/uso_ia")) return json(memoria ? [{ resultado: memoria }] : []);
    return json({}, 404);
  };
  await import(`data:text/javascript;base64,${Buffer.from(js + `\n// ${Math.random()}`).toString("base64")}`);
  const jwt = `x.${Buffer.from(JSON.stringify({ sub: "cuenta-1" })).toString("base64url")}.y`;
  const pedir = async (cuerpo, conSesion = true) => {
    const r = await manejador(new Request("https://f.invalid/", { method: "POST", headers: { "content-type": "application/json", ...(conSesion ? { Authorization: `Bearer ${jwt}` } : {}) }, body: JSON.stringify(cuerpo) }));
    const texto = await r.text(); assert.ok(!texto.includes(LLAVE), "la llave nunca sale"); return { estado: r.status, datos: JSON.parse(texto) };
  };
  return { pedir, log };
}
const PEDIDO = { imagenBase64: Buffer.from("foto".repeat(2000)).toString("base64"), tipoMedio: "image/jpeg", tipo: "ticket" };

test("sin_sesion_sin_perfil_o_sin_presupuesto_no_se_llama_a_la_ia", async () => {
  let m = await montar(); assert.equal((await m.pedir(PEDIDO, false)).estado, 401); assert.equal(m.log.anthropic.length, 0);
  m = await montar({ perfil: false }); assert.equal((await m.pedir(PEDIDO)).estado, 403); assert.equal(m.log.anthropic.length, 0);
  m = await montar({ reserva: { id: null, motivo: "tope_del_mes" } }); const r = await m.pedir(PEDIDO);
  assert.ok(r.datos.error); assert.match(r.datos.dice, /límite de gasto/); assert.equal(m.log.anthropic.length, 0);
});
test("se_aparta_lo_maximo_se_lee_y_se_anota_lo_que_costo_de_verdad", async () => {
  const m = await montar(), r = await m.pedir(PEDIDO);
  assert.equal(r.datos.ok, true); assert.equal(r.datos.campos.total, 100);
  assert.deepEqual(m.log.rpc.map(x => x[0]), ["reservar", "cerrar"]);
  assert.equal(m.log.rpc[0][1].p_microusd_max, 8000 * 0.10 + 8000 * 0.50); assert.equal(m.log.rpc[1][1].p_microusd, 3000 * 0.10 + 900 * 0.50);
  const c = m.log.anthropic[0]; assert.equal(c.model, "claude-haiku-5-5"); assert.equal(c.max_tokens, 8000); assert.equal(c.output_config.effort, "medium");
});
test("el_modelo_superior_solo_lo_usa_quien_administra", async () => {
  let m = await montar({ admin: true }); await m.pedir({ ...PEDIDO, nivel: "superior" }); assert.equal(m.log.anthropic[0].model, "claude-sonnet-5-6");
  m = await montar({ admin: false }); await m.pedir({ ...PEDIDO, nivel: "superior" }); assert.ok(!m.log.anthropic.some(c => c.model.includes("sonnet")));
});
test("el_mismo_papel_no_se_paga_dos_veces", async () => {
  const m = await montar({ memoria: LEIDO }), r = await m.pedir(PEDIDO);
  assert.equal(r.datos.campos.total, 100); assert.equal(m.log.anthropic.length, 0); assert.ok(!m.log.rpc.some(x => x[0] === "reservar"));
});
test("si_no_acepta_el_esquema_se_pide_con_palabras_una_sola_vez", async () => {
  const m = await montar({ api: (c, n) => (n === 1 ? json({ error: { message: "output_config.format.schema: additionalProperties must be false" } }, 400) : contesta(`Aquí va: ${JSON.stringify(LEIDO)}`)) }), r = await m.pedir(PEDIDO);
  assert.equal(r.datos.ok, true); assert.equal(m.log.anthropic.length, 2); assert.match(m.log.anthropic[1].system, /JSON Schema/); assert.deepEqual(m.log.anthropic[1].output_config, { effort: "medium" });
});
test("una_respuesta_cortada_se_dice_y_se_anota_lo_que_costo", async () => {
  const m = await montar({ api: () => contesta('{"transcripcion":"FERRE', "max_tokens") }), r = await m.pedir(PEDIDO);
  assert.equal(r.datos.error, "respuesta_cortada"); assert.match(r.datos.dice, /por partes/); assert.ok(m.log.rpc.at(-1)[1].p_microusd > 0);
});
