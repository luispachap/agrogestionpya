// LA ORDEN SEMANAL DE EXCEL. Hojas inventadas con la FORMA de la de Fito; ninguna cifra es suya.
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerOrdenSemanal, proponerParcela, renglonesDeOrdenExcel, hectareasDeLaHoja } from "./ordenExcel.js";

const N = null;
// Dos cuadros lado a lado en el primer piso (uno con dosis y extras, otro vacío) y otro abajo.
const HOJA = [
  [N, "REGISTRO DE COMPRA", "ORDENES DE FERTIRRIEGO"],
  [N, N, N, N, N, "Fertiliriego  en el cultivo:", N, "AJO", N, "Superficie en Ha:", 7, N, "Fertiliriego  en el cultivo:", N, N, N, "Superficie en Ha:", 6],
  [N, N, "NUMERO DE SEMANA:", 29, N, "Parcela:", "R4", "Fecha:", 46363, N, N, N, "Parcela:", "R2", "Fecha:", 46363],
  ["RANCHO", N, "FECHA :", 46363, N, "Fertilizantes:", "Dosis kg/ha", "Fertilizante total:", "Productos Extras:", "Dosis/ha: Lt o Kg", " Producto total", N, "Fertilizantes:", "Dosis kg/ha", "Fertilizante total:", "Productos Extras:", "Dosis/ha", "Producto total"],
  ["Fertilizantes:", "necesario", "en stock", "Total", N, "Fosfonitrato", 25, 175, "biologico uno", 3, 0, N, "Fosfonitrato", N, 0, N, N, 0],
  ["Fosfonitrato", 570, N, 570, N, "S.Amonio", N, 0, N, N, 0, N, "S.Amonio", N, 0],
  ["MAP", 175, N, 175, N, "MAP", 25, 175, N, N, 0, N, "MAP", N, 0],
  [],
  [N, N, N, N, N, "Fertiliriego  en el cultivo:", N, "CHILE", N, "Superficie en Ha:", 11],
  [N, N, N, N, N, "Parcela:", "GÜERO(52)", "Fecha:", "07/12/2026"],
  [N, N, N, N, N, "Fertilizantes:", "Dosis kg/ha", "Fertilizante total:", "Productos Extras:", "Dosis/ha:", " Producto total"],
  [N, N, N, N, N, "MKP", 40, 440],
  [N, N, N, N, N, "UREA", 0, 0],
];
const PARCELAS = [{ id: "r2", nombre: "Rancho 2" }, { id: "r4", nombre: "Rancho 4" }, { id: "g1", nombre: "Güero 1" }, { id: "g2", nombre: "Güero 2" }, { id: "e53", nombre: "El 53", hectareas: 9 }, { id: "ca", nombre: "Canal" }, { id: "sf3", nombre: "San Felipe 3" }];

test("de_la_orden_de_excel_salen_los_cuadros_con_dosis_y_los_vacios_solo_se_cuentan", () => {
  const r = leerOrdenSemanal([{ nombre: "sem. 46", filas: HOJA }, { nombre: "OTRA", filas: [["nada"]] }]);
  assert.equal(r.ordenes.length, 1);
  const o = r.ordenes[0];
  assert.equal(o.hoja, "sem. 46"); assert.equal(o.semana, 29); assert.equal(o.vacios, 1); assert.equal(o.fecha, "2026-12-07");
  assert.deepEqual(o.bloques.map(b => b.parcelaEscrita), ["R4", "GÜERO(52)"]);
  assert.deepEqual(o.bloques[0].productos, [{ nombre: "Fosfonitrato", dosis: 25, unidad: "kg/ha" }, { nombre: "MAP", dosis: 25, unidad: "kg/ha" }]);
  assert.deepEqual(o.bloques[0].extras, [{ nombre: "biologico uno", dosis: 3 }]);
  assert.equal(o.bloques[0].hectareas, 7); assert.equal(o.bloques[0].cultivo, "AJO"); assert.equal(o.bloques[0].fecha, "2026-12-07");
  assert.deepEqual(o.bloques[1].productos, [{ nombre: "MKP", dosis: 40, unidad: "kg/ha" }]);   // la urea en cero no pasa
  assert.equal(o.bloques[1].hectareas, 11); assert.equal(o.bloques[1].fecha, "2026-12-07");
  assert.deepEqual(r.noSon.map(x => x.hoja), ["OTRA"]);
});

test("el_cuadro_de_existencias_de_la_hoja_no_se_lee_como_si_fuera_una_parcela", () => {
  const o = leerOrdenSemanal([{ nombre: "s", filas: HOJA }]).ordenes[0];
  assert.ok(!o.bloques.some(b => b.productos.some(p => p.dosis === 570 || p.dosis === 175)));
});

test("la_parcela_solo_se_propone_cuando_lo_escrito_casa_con_una", () => {
  assert.equal(proponerParcela("R4", PARCELAS), "r4");
  assert.equal(proponerParcela("53", PARCELAS), "e53");
  assert.equal(proponerParcela("CANAL", PARCELAS), "ca");
  assert.equal(proponerParcela("SF3", PARCELAS), "sf3");
  assert.equal(proponerParcela("GÜERO(52)", PARCELAS), null);   // hay dos Güeros: lo dice la persona
  assert.equal(proponerParcela("CARR. FULANITO", PARCELAS), null);
  assert.equal(proponerParcela("R10", PARCELAS), null);         // «Rancho 10» no es «Rancho 1»
  assert.equal(proponerParcela("", PARCELAS), null);
});

test("a_la_orden_pasan_los_fertilizantes_y_de_los_extras_solo_los_que_dijeron_su_unidad", () => {
  const o = leerOrdenSemanal([{ nombre: "s", filas: HOJA }]).ordenes[0];
  const bloques = o.bloques.map(b => ({ ...b, parcelaId: proponerParcela(b.parcelaEscrita, PARCELAS) || "" }));
  const sin = renglonesDeOrdenExcel(bloques);
  assert.deepEqual(sin.renglones.map(r => `${r.parcelaId}|${r.nombre}|${r.dosis}|${r.unidad}`), ["r4|Fosfonitrato|25|kg/ha", "r4|MAP|25|kg/ha"]);
  assert.deepEqual(sin.sinParcela, ["GÜERO(52)"]);
  const con = renglonesDeOrdenExcel(bloques, { [`${bloques[0].renglon}|biologico uno`]: "L/ha" });
  assert.ok(con.renglones.some(r => r.nombre === "biologico uno" && r.unidad === "L/ha" && r.dosis === 3));
});

test("las_hectareas_de_la_hoja_solo_se_proponen_para_la_parcela_que_no_las_tiene", () => {
  const b = [{ parcelaId: "r4", hectareas: 7 }, { parcelaId: "e53", hectareas: 11 }, { parcelaId: "", hectareas: 5 }, { parcelaId: "r2", hectareas: 6 }, { parcelaId: "r2", hectareas: 8 }];
  assert.deepEqual(hectareasDeLaHoja(b, PARCELAS), [{ parcelaId: "r4", parcela: "Rancho 4", hectareas: 7, distintas: false }]);   // El 53 ya tiene; Rancho 2 dice dos cosas
});
