// Qué se sabe del día de cada persona (23 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaDeCadaQuien, diasSinDecir } from "./diaDeCadaQuien.js";

const F = "2026-12-21", ev = (id, tipo, datos, minuto = "00") => ({ id, tipo, estado: "vigente", fecha: F, cuando: `${F}T13:00:00.000Z`, capturado: `${F}T14:${minuto}:00.000Z`, quien: { id: "u1", nombre: "ADMIN DE PRUEBA" }, datos });
const marca = (id, t) => ev(id, "marca", { trabajadorId: t, sentido: "entrada", via: "pin" });

test("el_dia_de_cada_quien_se_sabe_por_donde_este_registrado_y_no_se_pide_capturarlo_otra_vez", () => {
  const eventos = [marca("m1", "bodega"), marca("m2", "nadie-dijo"), ev("a1", "asignacion", { trabajadorIds: ["pintado", "borrado"], corte: "c1", parcelaId: "p1", actividad: "Deshierbe" }), ev("b1", "fin_asignacion", { trabajadorIds: ["borrado"], corte: "c1", borra: true }, "05"),
    ev("v1", "ausencia", { trabajadorId: "vacaciones", clase: "vacaciones", paga: true })];
  const asistencia = ["palomeado", "tecleado"].map(t => ({ id: `as-${t}`, trabajadorId: t, fecha: F, presente: true })).concat({ id: "as-no", trabajadorId: "no-vino", fecha: F, presente: false });
  const partes = [{ trabajadorId: "bodega", fecha: F, bodega: "Ajo", actividad: "Moler", parcelaId: null }], actividades = [{ id: "t1", fecha: F, registradoPor: { id: "tecleado" }, tipo: "Riego" }];
  const d = diaDeCadaQuien({ asistencia, actividades, partes, eventos, dias: [F] }), quienes = ["bodega", "nadie-dijo", "pintado", "borrado", "vacaciones", "palomeado", "tecleado", "no-vino", "nada"];
  assert.deepEqual(quienes.map(q => d.estado(q, F)), ["ok", "por-decir", "en-tabla", "vacio", "dicho", "sin-actividad", "ok", "falta", "vacio"]);
  assert.equal(d.nombreDeClase("vacaciones", F), "Vacaciones"); assert.deepEqual(d.enLaTabla("pintado", F).map(v => v.actividad), ["Deshierbe"]);
  assert.deepEqual(diasSinDecir(d, quienes.map(id => ({ id })), [F]).map(x => x.t.id), ["palomeado"], "sólo de quien está palomeado y nadie dijo en qué trabajó");
});

// 25 dic: la semana pasada, con su raya completa adentro, salía en blanco en el Pase de lista y «sin marca» en Jornadas, como si nadie hubiera venido.
test("los_dias_que_trae_la_raya_de_excel_tambien_se_saben_en_el_pase_de_lista", () => {
  const liga = (nombre, trabajadorId) => ev(`l-${trabajadorId}`, "persona_de_raya", { nombre, llave: nombre, trabajadorId }), r = (trabajadorNombre, tipo, mas = {}, a = {}) => ({ id: `r-${trabajadorNombre}`, fecha: F, trabajadorNombre, tipo, parcelaId: "p1", _deRaya: mas, ...a });
  const eventos = [liga("UNO DE LA RAYA", "t1"), liga("DOS DE LA RAYA", "t2"), liga("TRES DE LA RAYA", "t3"), liga("CUATRO DE LA RAYA", "t4"), ev("a1", "asignacion", { trabajadorIds: ["t4"], corte: "c1", parcelaId: "p1", actividad: "Riego" })];
  const raya = [r("Uno de la raya", "Riego"), r("Dos de la raya", "Vacaciones", { ausencia: "Vacaciones" }, { parcelaId: null }), r("Tres de la raya", "Pago sin días escritos", { sinDias: true }), r("Cuatro de la raya", "Riego"), r("Nadie lo ha ligado", "Moler"), r("CUADRILLA · PRUEBA", "Moler", { cuenta: { personas: 12 } })];
  const d = diaDeCadaQuien({ eventos, raya, dias: [F] });
  assert.deepEqual(["t1", "t2", "t3", "t4"].map(q => d.estado(q, F)), ["ok", "dicho", "vacio", "ok"], "quien está en la tabla sin sus horas y sí viene en la raya ya tiene su día dicho");
  assert.deepEqual([d.clase("t2", F), d.nombreDeClase("t2", F), d.clases], ["vacaciones", "Vacaciones", ["vacaciones"]]); assert.deepEqual(d.enRaya("t1", F).map(a => a.tipo), ["Riego"]); assert.deepEqual(d.enRaya("t2", F), []);
  assert.deepEqual(d.sinLigar, ["Nadie lo ha ligado"]); assert.deepEqual(diaDeCadaQuien({ eventos, dias: [F] }).sinLigar, []);
});
