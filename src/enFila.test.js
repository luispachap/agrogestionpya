// LO DE UN MISMO REGISTRO SUBE EN ORDEN (src/enFila.js). Datos inventados.
// Lo que se cuida: que lo último que se dijo sea lo que quede en la nube, aunque la primera subida se tarde más que la segunda.
import { test } from "node:test";
import assert from "node:assert/strict";
import { enFila, unaALaVez } from "./enFila.js";

const espera = (ms) => new Promise(r => setTimeout(r, ms));
// Una nube que se tarda lo que se le diga, y una cola como la del teléfono.
function aparato({ tardan = {}, truenan = new Set(), veLaCola = true } = {}) {
  const nube = new Map(), cola = [], orden = [], red = { hay: true };
  const mandar = async (op, sec, x) => { orden.push(`${x.id}:${x.v}`); await espera(tardan[x.v] || 0); if (truenan.has(x.v)) throw new Error("Failed to fetch"); nube.set(`${sec}|${x.id}`, x.v); };
  const subir = enFila({ mandar, encolar: (op, sec, x) => cola.push(`${x.id}:${x.v}`), hayEnCola: (sec, id) => veLaCola && cola.some(c => c.startsWith(`${id}:`)), enLinea: () => red.hay });
  return { nube, cola, orden, subir, red };
}

test("dos_guardados_seguidos_del_mismo_registro_quedan_como_se_dijeron_aunque_el_primero_tarde", async () => {
  const a = aparato({ tardan: { cancelada: 1, activa: 40 } });
  await Promise.all([a.subir("upd", "creditos", { id: "cr1", v: "activa" }), a.subir("upd", "creditos", { id: "cr1", v: "cancelada" })]);
  assert.deepEqual([a.nube.get("creditos|cr1"), a.orden, a.cola], ["cancelada", ["cr1:activa", "cr1:cancelada"], []], "la deuda deshecha no revive");
});

test("los_registros_distintos_no_se_esperan_unos_a_otros", async () => {
  const a = aparato({ tardan: { lento: 60, rapido: 1 } }), l = a.subir("upd", "creditos", { id: "cr1", v: "lento" }), t = Date.now();
  await a.subir("upd", "creditos", { id: "cr2", v: "rapido" }); assert.ok(Date.now() - t < 50); await a.subir("add", "egresos", { id: "cr1", v: "rapido" }); assert.ok(Date.now() - t < 55, "el mismo identificador en otra tabla es otro registro"); await l;
});

test("si_el_primero_se_quedo_en_la_cola_el_segundo_se_forma_detras_y_no_se_le_adelanta", async () => {
  // Si el segundo subiera directo, al volver la señal la cola subiría el viejo encima.
  const a = aparato({ tardan: { uno: 10 }, truenan: new Set(["uno"]) });
  await Promise.all([a.subir("upd", "creditos", { id: "cr1", v: "uno" }), a.subir("upd", "creditos", { id: "cr1", v: "dos" })]);
  assert.deepEqual([a.cola, a.nube.size], [["cr1:uno", "cr1:dos"], 0]);
  await a.subir("upd", "creditos", { id: "cr1", v: "tres" }); assert.deepEqual(a.cola, ["cr1:uno", "cr1:dos", "cr1:tres"], "y mientras la cola tenga algo suyo, todo lo suyo va a la cola"); await a.subir("upd", "creditos", { id: "cr9", v: "otro" }); assert.equal(a.nube.get("creditos|cr9"), "otro");
});

test("si_se_va_la_senal_a_medio_subir_lo_viejo_no_se_queda_de_ultimo_en_la_cola", async () => {
  const a = aparato({ tardan: { viejo: 30 }, truenan: new Set(["viejo"]) }), uno = a.subir("upd", "creditos", { id: "cr1", v: "viejo" }); a.red.hay = false;
  const dos = a.subir("upd", "creditos", { id: "cr1", v: "nuevo" }); a.subir("upd", "egresos", { id: "eg1", v: "x" }); assert.deepEqual(a.cola, ["eg1:x"], "lo que no espera a nadie se guarda en la cola en ese instante"); await Promise.all([uno, dos]); assert.deepEqual(a.cola, ["eg1:x", "cr1:viejo", "cr1:nuevo"]);
});

test("lo_que_se_acaba_de_formar_en_la_cola_ya_cuenta_aunque_la_pantalla_todavia_no_la_haya_vuelto_a_pintar", async () => {
  const a = aparato({ truenan: new Set(["uno"]), veLaCola: false }); await a.subir("upd", "creditos", { id: "cr1", v: "uno" }); await a.subir("upd", "creditos", { id: "cr1", v: "dos" }); assert.deepEqual([a.cola, a.nube.size], [["cr1:uno", "cr1:dos"], 0]);
});

test("lo_que_se_borra_tambien_espera_su_turno", async () => {
  const orden = [], subir = enFila({ mandar: async (op, sec, x) => { await espera(op === "add" ? 30 : 0); orden.push(op); }, encolar: () => {} });
  await Promise.all([subir("add", "bitacora", { id: "b1" }), subir("del", "bitacora", "b1")]); assert.deepEqual(orden, ["add", "del"]);
});

// LA COLA SE MANDA EN UNA SOLA PASADA A LA VEZ (25 dic). Al despertar el teléfono, los dos relojes de la cola se vencen juntos y la primera pasada
// se queda esperando a que la cuenta renueve su entrada: la segunda se metía y todo iba dos veces (y lo apartado salía dos veces como «sin subir»).
test("mientras_una_pasada_de_la_cola_espera_la_cuenta_otra_no_vuelve_a_mandar_lo_mismo", async () => {
  const pasada = unaALaVez(), mandados = []; let cuentaLista; const cuenta = new Promise(r => { cuentaLista = r; });
  const mandarLaCola = async () => { await cuenta; mandados.push("eg1"); await espera(5); };
  const una = pasada(mandarLaCola), otra = pasada(mandarLaCola); cuentaLista(); await Promise.all([una, otra]);
  assert.deepEqual(mandados, ["eg1"]);
  await pasada(mandarLaCola); assert.deepEqual(mandados, ["eg1", "eg1"], "acabada una, la siguiente sí entra");
});

test("si_una_pasada_de_la_cola_truena_la_siguiente_si_entra", async () => {
  const pasada = unaALaVez(); let entro = 0;
  await assert.rejects(pasada(async () => { throw new Error("algo que nadie esperaba"); }), /nadie esperaba/);
  await pasada(async () => { entro++; }); assert.equal(entro, 1, "la cola no se queda cerrada para siempre");
});
