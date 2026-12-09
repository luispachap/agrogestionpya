import { test } from "node:test";
import assert from "node:assert/strict";
import { mezclaPorTanque } from "./mezcla.js";

test("la_mezcla_por_tanque_dice_cuantos_tanques_son_y_cuanto_de_cada_producto_va_en_cada_uno", () => {
  // 9 ha, tanque de 2,000 L, 400 L de agua por hectárea: un tanque cubre 5 ha; son 2 tanques, el segundo con 1,600 L.
  const m = mezclaPorTanque({ superficie: 9, tanqueL: 2000, aguaLHa: 400, productos: [{ nombre: "FUNGICIDA INVENTADO", dosis: 2, unidad: "L/ha" }, { nombre: "ADHERENTE", dosis: "0.25", unidad: "L/ha" }] });
  assert.equal(m.ok, true);
  assert.deepEqual([m.haPorTanque, m.aguaTotal, m.tanques, m.completos, m.ultimoL], [5, 3600, 2, 1, 1600]);
  assert.deepEqual(m.productos[0], { nombre: "FUNGICIDA INVENTADO", unidad: "L", porTanque: 10, enElUltimo: 8, total: 18 });
  assert.deepEqual(m.productos[1], { nombre: "ADHERENTE", unidad: "L", porTanque: 1.25, enElUltimo: 1, total: 2.25 });
  // Lo de los tanques suma exacto lo de la dosis: 10 + 8 = 18.
  assert.equal(m.productos[0].porTanque * m.completos + m.productos[0].enElUltimo, m.productos[0].total);
});

test("cuando_los_tanques_salen_exactos_no_hay_un_ultimo_tanque_a_medias", () => {
  const m = mezclaPorTanque({ superficie: 10, tanqueL: 2000, aguaLHa: 400, productos: [{ nombre: "X", dosis: 1, unidad: "kg/ha" }] });
  assert.deepEqual([m.tanques, m.ultimoL, m.productos[0].enElUltimo, m.productos[0].porTanque], [2, null, null, 5]);
});

test("sin_el_tanque_el_agua_por_hectarea_o_las_hectareas_no_se_supone_nada", () => {
  assert.equal(mezclaPorTanque({ superficie: 9, tanqueL: "", aguaLHa: 400 }).ok, false);
  assert.equal(mezclaPorTanque({ superficie: 9, tanqueL: 2000, aguaLHa: 0 }).ok, false);
  assert.match(mezclaPorTanque({ superficie: 0, tanqueL: 2000, aguaLHa: 400 }).dice, /hectáreas/);
});
