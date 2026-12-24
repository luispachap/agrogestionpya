// LO QUE VA EN CAMINO A LA NUBE QUEDA ANOTADO (src/camino.js). Datos inventados.
// Lo que se cuida: que nada de lo guardado se quede sólo en este teléfono porque la app se cerró antes de que la nube contestara.
import { test } from "node:test";
import assert from "node:assert/strict";
import { libretaDeCamino } from "./camino.js";
import { enFila } from "./enFila.js";

const espera = (ms) => new Promise(r => setTimeout(r, ms));
// Un teléfono: `disco` es lo que sobrevive al cerrar la app. `abrir()` es abrirla otra vez: la libreta nueva sólo sabe lo que quedó en el disco.
function telefono() {
  const disco = { nota: null, escrituras: 0 };
  return { disco, abrir: () => libretaDeCamino({ leer: () => JSON.parse(disco.nota || "[]"), escribir: (l) => { disco.escrituras++; disco.nota = JSON.stringify(l); } }) };
}

test("si_la_app_se_cierra_antes_de_que_la_nube_conteste_al_volver_se_sabe_que_falto", async () => {
  const t = telefono(), subir = enFila({ mandar: () => new Promise(() => {}), encolar: () => {}, libreta: t.abrir() });
  subir("add", "egresos", { id: "eg1", monto: 5000 }); subir("upd", "creditos", { id: "cr1" }); subir("upd", "creditos", { id: "cr1" }); subir("del", "vehiculos", "v1");
  await espera(5);   // y aquí se cierra la app: nada contestó
  assert.deepEqual(t.abrir().deAntes(), [{ op: "va", sec: "egresos", id: "eg1" }, { op: "va", sec: "creditos", id: "cr1" }, { op: "del", sec: "vehiculos", id: "v1" }]);
  assert.ok(!t.disco.nota.includes("5000"), "se anota cuál es, no lo que dice");
});

test("lo_que_la_nube_ya_contesto_no_se_vuelve_a_mandar", async () => {
  const t = telefono(), subir = enFila({ mandar: () => espera(1), encolar: () => {}, libreta: t.abrir() });
  await subir("add", "egresos", { id: "eg1" }); await espera(400); assert.deepEqual(t.abrir().deAntes(), []); assert.equal(t.disco.nota, "[]");
});

test("lo_que_paso_a_la_cola_ya_lo_cuida_la_cola", async () => {
  const cola = [], t = telefono(), subir = enFila({ mandar: async () => { throw new Error("Failed to fetch"); }, encolar: (op, sec, x) => cola.push(x.id), libreta: t.abrir() });
  await subir("add", "egresos", { id: "eg1" }); assert.deepEqual(cola, ["eg1"]); await espera(400); assert.deepEqual(t.abrir().deAntes(), []);
});

test("sin_senal_no_se_anota_nada_porque_nada_sale", async () => {
  const t = telefono(), subir = enFila({ mandar: () => espera(1), encolar: () => {}, enLinea: () => false, libreta: t.abrir() });
  await subir("add", "egresos", { id: "eg1" }); await espera(400); assert.equal(t.disco.escrituras, 0);
});

test("el_que_espera_su_turno_detras_de_otro_tambien_esta_anotado", async () => {
  let suelta; const t = telefono(), subir = enFila({ mandar: (op, sec, x) => (x.v === "uno" ? new Promise(r => { suelta = r; }) : new Promise(() => {})), encolar: () => {}, libreta: t.abrir() });
  subir("upd", "creditos", { id: "cr1", v: "uno" }); subir("upd", "creditos", { id: "cr1", v: "dos" }); await espera(5); suelta(); await espera(400);
  assert.deepEqual(t.abrir().deAntes().map(x => x.id), ["cr1"], "contestó el primero, pero el segundo sigue en camino");
});

test("lo_de_antes_sigue_anotado_hasta_que_suba_aunque_se_guarde_otra_cosa_o_se_vuelva_a_cerrar", async () => {
  const t = telefono(); t.disco.nota = JSON.stringify(["va|egresos|eg1", "va|egresos|eg2"]);
  const l = t.abrir(), subir = enFila({ mandar: () => espera(1), encolar: () => {}, libreta: l });
  await subir("add", "ingresos", { id: "in1" }); await espera(400); assert.deepEqual(t.abrir().deAntes().map(x => x.id), ["eg1", "eg2"]);
  await subir("rescate", "egresos", { id: "eg1" }); await espera(400); assert.deepEqual(t.abrir().deAntes().map(x => x.id), ["eg2"]);
  l.llego("egresos", "eg2"); await espera(400); assert.deepEqual(t.abrir().deAntes(), [], "lo que ya no existe en el teléfono se olvida");
});

test("mil_guardados_de_un_jalon_no_escriben_mil_veces_la_libreta", async () => {
  const t = telefono(), subir = enFila({ mandar: () => espera(1), encolar: () => {}, libreta: t.abrir() });
  const van = Array.from({ length: 1000 }, (_, i) => subir("add", "eventos", { id: `ev${i}` })); await espera(0); await espera(5); assert.equal(t.abrir().deAntes().length >= 0, true);
  await Promise.all(van); await espera(700); assert.ok(t.disco.escrituras <= 6, `escribió ${t.disco.escrituras} veces`); assert.deepEqual(t.abrir().deAntes(), []);
});

test("un_disco_lleno_o_una_nota_rota_no_truenan_la_app", async () => {
  const l = libretaDeCamino({ leer: () => { throw new Error("nota rota"); }, escribir: () => { throw new Error("QuotaExceededError"); } }); assert.deepEqual(l.deAntes(), []);
  l.sale("add", "egresos", "eg1"); await espera(5); l.llego("egresos", "eg1"); await espera(400);
  assert.deepEqual(libretaDeCamino({ leer: () => ["esto no es", 7, null, "va|egresos|eg|raro"] }).deAntes(), [{ op: "va", sec: "egresos", id: "eg|raro" }]);
});

test("se_puede_preguntar_si_un_registro_va_en_camino", async () => {
  let suelta; const t = telefono(); t.disco.nota = JSON.stringify(["va|egresos|eg0"]); const l = t.abrir(), subir = enFila({ mandar: () => new Promise(r => { suelta = r; }), encolar: () => {}, libreta: l });
  const va = subir("add", "egresos", { id: "eg1" }); assert.deepEqual([l.tiene("egresos", "eg0"), l.tiene("egresos", "eg1"), l.tiene("ingresos", "eg1")], [true, true, false]); suelta(); await va; assert.equal(l.tiene("egresos", "eg1"), false);
});

test("lo_que_se_junto_al_bajar_no_se_anota_ni_se_forma_en_la_cola", async () => {
  const cola = [], t = telefono(), red = { hay: true }, subir = enFila({ mandar: () => new Promise(() => {}), encolar: (op, sec, x) => cola.push(x.id), enLinea: () => red.hay, libreta: t.abrir() });
  subir("unir", "egresos", { id: "eg1" }); red.hay = false; await subir("unir", "egresos", { id: "eg2" }); await espera(5); assert.deepEqual([cola, t.disco.nota], [[], null]);
});

test("la_barra_sabe_cuantos_llevan_rato_sin_que_la_nube_conteste", async () => {
  const t = telefono(); t.disco.nota = JSON.stringify(["va|egresos|eg0"]); const l = t.abrir(), subir = enFila({ mandar: (op, sec, x) => (x.id === "eg1" ? new Promise(() => {}) : espera(1)), encolar: () => {}, libreta: l });
  assert.equal(l.cuantos(50), 1, "lo de la vez pasada ya lleva rato"); subir("add", "egresos", { id: "eg1" }); await subir("add", "egresos", { id: "eg2" }); assert.equal(l.cuantos(50), 1, "lo que acaba de salir no"); await espera(60); assert.equal(l.cuantos(50), 2);
});
