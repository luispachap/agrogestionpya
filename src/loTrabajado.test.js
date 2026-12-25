// LO QUE SE HIZO EN VARIOS DÍAS (src/loTrabajado.js): el Resumen semanal y el asistente leen lo mismo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loTrabajado, dondeSeTrabajo, llaveDeLugar, nombreDeLugar, LO_QUE_PAGO_SIN_TRABAJARSE } from "./loTrabajado.js";
import { cortesVigentes, pintar } from "./cortes.js";

const QUIEN = { id: "adm", nombre: "ADMIN", rol: "admin" }, G = [["t1", "Persona Uno"], ["t2", "Persona Dos"], ["t3", "Persona Tres"]].map(([id, nombre]) => ({ id, nombre }));
const a = (id, fecha, tipo, mas = {}) => ({ id: `${id}-${fecha}-${tipo}`, fecha, tipo, parcelaId: "p4", registradoPor: { tipo: "trabajador", id }, costoMO: 400, costoTotal: 400, ...mas });
const BASE = { trabajadores: G, parcelas: [{ id: "p4", nombre: "Rancho 4" }, { id: "p1", nombre: "Rancho 1" }] }, SEMANA = { desde: "2026-12-21", hasta: "2026-12-27", hoy: "2026-12-25" };

// 25 dic: el Resumen semanal decía «Encostalar 9 veces»: eran cinco personas el lunes y cuatro el martes.
test("lo_trabajado_se_dice_en_dias_y_personas_y_no_en_renglones", () => {
  const r = loTrabajado({ ...BASE, actividades: [a("t1", "2026-12-21", "Riego"), a("t2", "2026-12-21", "Riego"), a("t1", "2026-12-22", "Riego"), a("t3", "2026-12-22", "Limpieza", { parcelaId: null, esBodega: true, cultivoBodega: "Frijol" }), a("t1", "2026-12-28", "Riego"), a("t1", "2026-12-19", "Riego")] }, SEMANA);
  assert.deepEqual(r.lista.map(x => [x.tipo, x.donde, x.dias, x.mas]), [["Riego", "Rancho 4", 2, 2], ["Limpieza", "Bodega · Frijol", 1, 1]]);
  assert.equal(r.dias, 2); assert.equal(r.gente, 2, "dos personas el día que más"); assert.deepEqual(r.sinHoras, []);
});
// Y lo que está en la tabla sin entrada ni salida sale aquí igual que en el inicio, dicho: su costo todavía no cuenta.
test("lo_pintado_sin_sus_horas_sale_y_se_dice_de_que_dia", () => {
  const cortes = cortesVigentes([]), eventos = pintar({ eventos: [], trabajadorIds: ["t1", "t2"], fecha: "2026-12-23", corteId: "c1", cortes, parcelaId: "p1", actividad: "Deshierbe", quien: QUIEN, capturado: "2026-12-23T20:00:00.000Z", azar: 0.1 }).eventos;
  const r = loTrabajado({ ...BASE, eventos, actividades: [a("t1", "2026-12-21", "Riego")] }, SEMANA);
  assert.deepEqual(r.lista.map(x => [x.tipo, x.donde, x.dias, x.mas, x.sinHoras]), [["Deshierbe", "Rancho 1", 1, 2, true], ["Riego", "Rancho 4", 1, 1, false]]);
  assert.deepEqual(r.sinHoras, ["2026-12-23"]); assert.equal(r.dias, 2);
});
// 25 dic: el Resumen semanal decía «Pago sin días escritos: 21 veces» y «Vacaciones: 3 veces» en lo que se trabajó.
test("en_lo_trabajado_no_cuentan_los_pagos_sin_dias_ni_las_ausencias_ni_lo_que_solo_salio_del_almacen", () => {
  const P = { deRaya: true }, r = loTrabajado({ ...BASE, actividades: [a("t1", "2026-12-21", "Riego"), a("x", "2026-12-26", "Moler", { ...P, _deRaya: { sinDias: true, dicho: { id: "x" } } }), a("y", "2026-12-26", "Pago sin días escritos", { _deRaya: { sinDias: true }, costoTotal: 100 }), a("z", "2026-12-22", "Vacaciones", { _ausencia: true, _deRaya: { ausencia: "Vacaciones" } }), a("w", "2026-12-22", "Consumo", { registradoPor: { tipo: "almacen" } })] }, { ...SEMANA, hoy: "2026-12-27" });
  assert.deepEqual(r.lista.map(x => [x.tipo, x.dias]), [["Riego", 1], ["Moler", 0]], "de lo que alguien dijo qué fue no se saben los días: sale, sin inventarlos"); assert.deepEqual(r.sinDias, { cuantos: 1, monto: 100 }); assert.equal(r.dias, 1);
});
test("sin_nada_registrado_no_hay_dias_ni_gente_y_lo_pagado_sin_dias_va_aparte", () => {
  assert.deepEqual(loTrabajado({ ...BASE, actividades: [] }, SEMANA), { lista: [], dias: 0, gente: 0, sinHoras: [], sinDias: { cuantos: 0, monto: 0 } });
  const r = loTrabajado({ ...BASE, actividades: [a("t1", "2026-12-26", "", { _deRaya: { sinDias: true }, costoTotal: 900, costoMO: 900 })] }, { ...SEMANA, hoy: "2026-12-27" });
  assert.deepEqual(r.sinDias, { cuantos: 1, monto: 900 }); assert.equal(r.lista.length, 0);
});
// 25 dic: «Mano de obra», en un mes con raya, decía «En la bodega (no es de una parcela)» de supervisar, el chofer y el taller; y «es sólo lo trabajado: las
// vacaciones… están en Pagos al personal» con las vacaciones de la raya sumadas arriba.
test("en_mano_de_obra_lo_general_del_rancho_no_es_la_bodega_y_las_ausencias_van_en_su_renglon", () => {
  const g = (costoMO, dr, mas = {}) => ({ fecha: "2026-11-13", tipo: "X", costoMO, parcelaId: null, esBodega: true, cultivoBodega: "__general__", ...(dr ? { _deRaya: dr } : {}), ...mas }), l = [
    { costoMO: 1000, parcelaId: "p1", _deRaya: {} }, g(80, {}, { cultivoBodega: "Ajo" }), g(20, { general: { que: "bodega" } }), g(5), g(500, { lugar: "GEN" }), g(300, { general: { que: "mantenimiento" } }), g(200, { general: { que: "ganado" } }),
    { costoMO: 400, parcelaId: null, _deRaya: { ausencia: "Vacaciones" } }, { costoMO: 60, parcelaId: null, _deRaya: { sinDias: true } }];
  const r = dondeSeTrabajo(l);
  assert.deepEqual(r, { total: 2565, parcelas: 1000, bodega: 105, general: [{ que: "general", nombre: "Trabajo general del rancho", monto: 500 }, { que: "mantenimiento", nombre: "Mantenimiento y reparaciones", monto: 300 }, { que: "ganado", nombre: "Ganado y pastura", monto: 200 }], ausencias: 400, resto: 60 });
  assert.equal(r.parcelas + r.bodega + r.general.reduce((s, x) => s + x.monto, 0) + r.ausencias + r.resto, r.total, "las partes suman exacto");
  assert.deepEqual(dondeSeTrabajo([]), { total: 0, parcelas: 0, bodega: 0, general: [], ausencias: 0, resto: 0 });
  assert.equal(llaveDeLugar(l[4]), "g:general"); assert.equal(llaveDeLugar(l[1]), "b:Ajo"); assert.equal(llaveDeLugar(l[2]), "b:__general__"); assert.equal(llaveDeLugar(l[0]), "p1"); assert.equal(llaveDeLugar(l[8]), null); assert.equal(llaveDeLugar(l[7]), "x:ausencia"); assert.equal(nombreDeLugar("x:ausencia"), LO_QUE_PAGO_SIN_TRABAJARSE, "abajo, con el mismo nombre y el mismo importe que arriba");
  assert.equal(nombreDeLugar("g:mantenimiento"), "Mantenimiento y reparaciones"); assert.equal(nombreDeLugar("b:__general__"), "Bodega (general)"); assert.equal(nombreDeLugar("p1"), null, "el de una parcela lo sabe la pantalla");
});
