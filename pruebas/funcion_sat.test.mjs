// La función que PASA al SAT las peticiones de la descarga masiva, probada sin red: la base y el SAT son de mentira.
// Se comprueba que sólo atiende a un administrador, que sólo habla con las direcciones del SAT (nunca a otra parte),
// que manda el permiso como lo pide el SAT, que no guarda nada y que tiene las mismas direcciones que la app.
// Uso: node --test pruebas/funcion_sat.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { SERVICIO } from "../src/satDescarga.js";

const fuente = new URL("../supabase/functions/sat-descarga/index.ts", import.meta.url).pathname;
const js = buildSync({ entryPoints: [fuente], bundle: true, format: "esm", write: false }).outputFiles[0].text;

async function montar({ admin = true, sat = null } = {}) {
  const log = { sat: [], base: [] }; let manejador = null;
  const env = { SUPABASE_URL: "https://base.invalid", SUPABASE_ANON_KEY: "publica" };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { manejador = f; } };
  globalThis.fetch = async (url, opc = {}) => {
    const u = String(url);
    if (u.includes("/rpc/es_admin")) { log.base.push(opc.headers?.Authorization); return new Response(JSON.stringify(admin), { status: 200 }); }
    if (u.includes(".sat.gob.mx")) { log.sat.push({ url: u, cab: opc.headers, cuerpo: opc.body }); return sat ? sat(u, opc) : new Response("<s:Envelope><AutenticaResult>TOKEN</AutenticaResult></s:Envelope>", { status: 200 }); }
    log.otro = u; return new Response("", { status: 404 });
  };
  await import(`data:text/javascript;base64,${Buffer.from(js + `\n// ${Math.random()}`).toString("base64")}`);
  const pedir = async (cuerpo, conSesion = true) => { const r = await manejador(new Request("https://f.invalid/", { method: "POST", headers: { "content-type": "application/json", ...(conSesion ? { Authorization: "Bearer x.y.z" } : {}) }, body: JSON.stringify(cuerpo) })); return { estado: r.status, datos: await r.json() }; };
  return { pedir, log };
}
const SOBRE = "<s:Envelope xmlns:s=\"x\"></s:Envelope>";

test("sin_sesion_o_sin_ser_administrador_no_se_le_habla_al_sat", async () => {
  let m = await montar(); let r = await m.pedir({ paso: "autentica", sobre: SOBRE }, false);
  assert.equal(r.estado, 401); assert.equal(m.log.sat.length, 0);
  m = await montar({ admin: false }); r = await m.pedir({ paso: "autentica", sobre: SOBRE });
  assert.equal(r.estado, 403); assert.equal(m.log.sat.length, 0);
});

test("solo_habla_con_las_direcciones_del_sat_y_con_su_accion_fija", async () => {
  const m = await montar();
  let r = await m.pedir({ paso: "https://otra.invalid/robar", sobre: SOBRE });
  assert.equal(r.estado, 400); assert.equal(m.log.sat.length, 0); assert.equal(m.log.otro, undefined);
  r = await m.pedir({ paso: "autentica", sobre: "no es un sobre" });
  assert.equal(r.estado, 400);
  r = await m.pedir({ paso: "autentica", sobre: SOBRE });
  assert.equal(r.estado, 200); assert.equal(r.datos.cuerpo.includes("TOKEN"), true);
  assert.equal(m.log.sat[0].url, SERVICIO.autentica.url);
  assert.equal(m.log.sat[0].cab.SOAPAction, `"${SERVICIO.autentica.accion}"`);
  assert.equal(m.log.sat[0].cab.Authorization, undefined);
});

test("los_pasos_despues_de_autenticar_llevan_el_permiso_como_lo_pide_el_sat_y_sin_el_no_salen", async () => {
  const m = await montar();
  let r = await m.pedir({ paso: "verifica", sobre: SOBRE });
  assert.equal(r.estado, 400); assert.equal(m.log.sat.length, 0);
  r = await m.pedir({ paso: "verifica", sobre: SOBRE, token: 'abc" , x="1' });
  assert.equal(r.estado, 400, "un permiso con comillas no se pega en el encabezado");
  r = await m.pedir({ paso: "descarga", sobre: SOBRE, token: "eyJabc" });
  assert.equal(r.estado, 200);
  assert.equal(m.log.sat[0].cab.Authorization, 'WRAP access_token="eyJabc"');
  assert.equal(m.log.sat[0].url, SERVICIO.descarga.url);
});

test("si_el_sat_contesta_con_error_se_regresa_su_respuesta_para_leerla", async () => {
  const m = await montar({ sat: () => new Response("<s:Fault><faultstring>Bad</faultstring></s:Fault>", { status: 500 }) });
  const r = await m.pedir({ paso: "autentica", sobre: SOBRE });
  assert.deepEqual(r.datos, { estado: 500, cuerpo: "<s:Fault><faultstring>Bad</faultstring></s:Fault>" });
});

test("la_funcion_no_guarda_nada_y_tiene_las_mismas_direcciones_que_la_app", async () => {
  const { readFileSync } = await import("node:fs");
  const texto = readFileSync(fuente, "utf8");
  assert.doesNotMatch(texto, /SERVICE_ROLE|\/rest\/v1\/(?!rpc\/es_admin)|console\.log/, "no escribe en la base ni anota lo que pasa");
  for (const [paso, s] of Object.entries(SERVICIO)) { assert.ok(texto.includes(s.url), paso); assert.ok(texto.includes(s.accion), paso); }
});
