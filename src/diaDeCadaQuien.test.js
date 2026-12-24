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
