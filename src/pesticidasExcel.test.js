// LA HOJA DE PESTICIDAS. Renglones inventados con la forma de la de Fito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerPesticidas, articulosDePesticidas, tipoDeFuncion } from "./pesticidasExcel.js";
const N = null;
const HOJA = [
  ["BITACORA DE USO DE PESTICIDAS"],
  ["NUMERO DE SEMANA", "FECHA DE APLICACIÓN", "NOMBRE DE PRODUCTO", "PROVEDOR", "FUNCION", "Dosis (KG/HA)", "Dosis (LT/HA)", "INGREDIENTE ACTIVO (S)", N, N, "PORCENTAJE"],
  [1, 44679, "MATABICHOS INVENTADO", "PROVEEDOR UNO", "INCECTICIDA", N, 1, "ingrediente uno"],
  [N, N, "HONGOFUERA INVENTADO", "PROVEEDOR UNO", "FUNGICIDA", ".0.2", N, "ingrediente dos", N, N, 25],
  [2, 44686, "LIMPIASUELO", "PROVEEDOR UNO", "DESINTOXICADOR DE SUELO", ".", 5, "PEROXIDO"],
  ["BITACORA DE USO DE PESTICIDAS"],
  ["NUMERO DE SEMANA", "FECHA DE APLICACIÓN", "NOMBRE DE PRODUCTO", "PROVEDOR", "FUNCION", "Dosis (KG/HA)", "Dosis (LT/HA)", "INGREDIENTE ACTIVO (S)", N, N, "PORCENTAJE"],
  [1, 44679, "Matabichos Inventado", "PROVEEDOR UNO", "INCECTICIDA", N, 1, "ingrediente uno"],
];
test("de_la_hoja_de_pesticidas_sale_el_catalogo_sin_repetir_y_sin_inventar_dosis", () => {
  const r = leerPesticidas([{ nombre: "PESTICIDAS", filas: HOJA }, { nombre: "OTRA", filas: [["x"]] }]);
  assert.deepEqual(r.hojas, ["PESTICIDAS"]);
  assert.deepEqual(r.productos.map(p => p.nombre), ["HONGOFUERA INVENTADO", "LIMPIASUELO", "MATABICHOS INVENTADO"]);
  const m = r.productos.find(p => p.nombre === "MATABICHOS INVENTADO");
  assert.equal(m.veces, 2); assert.equal(m.tipoAgro, "Insecticida"); assert.equal(m.dosisRec, 1); assert.equal(m.unidadDosis, "L/ha"); assert.equal(m.ingredienteActivo, "ingrediente uno");
  const h = r.productos.find(p => p.nombre === "HONGOFUERA INVENTADO");
  assert.equal(h.dosisRec, null, "«.0.2» no es un número: la dosis no se supone"); assert.equal(h.ingredienteActivo, "ingrediente dos 25%");
  assert.equal(r.productos.find(p => p.nombre === "LIMPIASUELO").tipoAgro, "Otro");
});
test("al_catalogo_solo_se_propone_lo_que_no_esta_y_entra_sin_existencia_ni_costo_ni_reentrada", () => {
  const { productos } = leerPesticidas([{ nombre: "P", filas: HOJA }]);
  const r = articulosDePesticidas(productos, [{ id: "i1", nombre: "limpiasuelo" }]);
  assert.deepEqual(r.yaEstaban, ["LIMPIASUELO"]); assert.equal(r.nuevos.length, 2);
  for (const a of r.nuevos) { assert.equal(a.cat, "agroquimico"); assert.equal(a.existencia, 0); assert.equal(a.costo_unit, 0); assert.equal(a.reentradaDias, undefined); assert.equal(a.carenciaDias, undefined); }
  assert.equal(r.nuevos.find(a => a.nombre.startsWith("HONGO")).dosisRec, "");
  assert.equal(tipoDeFuncion("incecticida"), "Insecticida"); assert.equal(tipoDeFuncion(""), "");
});
