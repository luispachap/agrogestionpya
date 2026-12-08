import { test } from "node:test";
import assert from "node:assert/strict";
import { ingredientes, mismoIngredienteReciente, dosisArriba, revisarAntesDeAplicar, tipoDeClima } from "./antesDeAplicar.js";

const inv = [{ id: "i-manco", nombre: "FUNGICIDA INVENTADO", ingredienteActivo: "Mancozeb 80%", dosisRec: "2", unidadDosis: "kg/ha" },
  { id: "i-gli", nombre: "HERBICIDA INVENTADO", ingredienteActivo: "Glifosato 360 g/L + 2,4-D", dosisRec: "3", unidadDosis: "L/ha" }];

test("el_ingrediente_se_lee_sin_concentraciones_ni_acentos", () => {
  assert.deepEqual(ingredientes("Mancozeb 80%"), ["mancozeb"]);
  assert.deepEqual(ingredientes("Glifosato 360 g/L + 2,4-D"), ["glifosato", "2,4-d"]);
  assert.deepEqual(ingredientes("Clorotalonil (720 g/L)"), ["clorotalonil"]);
});

test("el_mismo_ingrediente_en_la_misma_parcela_hace_poco_se_avisa_con_su_fecha", () => {
  const aps = [{ id: "ap1", parcelaId: "p1", fecha: "2026-12-01", tipo: "Fungicida", productos: [{ nombre: "OTRA MARCA", ingredienteActivo: "MANCOZEB 75" }] }];
  const r = mismoIngredienteReciente({ aplicaciones: aps, parcelaId: "p1", fecha: "2026-12-08", productos: [{ nombre: "FUNGICIDA INVENTADO", insumoId: "i-manco" }], inventario: inv });
  assert.equal(r.length, 1);
  assert.equal(r[0].ingrediente, "mancozeb");
  assert.equal(r[0].diasAtras, 7);
  assert.equal(r[0].productoAnterior, "OTRA MARCA");
});

test("otra_parcela_o_hace_mucho_o_lo_cancelado_no_cuenta", () => {
  const pr = [{ nombre: "X", insumoId: "i-manco" }];
  const base = { parcelaId: "p1", fecha: "2026-12-08", productos: pr, inventario: inv };
  assert.equal(mismoIngredienteReciente({ ...base, aplicaciones: [{ id: "a", parcelaId: "p2", fecha: "2026-12-07", productos: pr }] }).length, 0);
  assert.equal(mismoIngredienteReciente({ ...base, aplicaciones: [{ id: "a", parcelaId: "p1", fecha: "2026-11-01", productos: pr }] }).length, 0);
  assert.equal(mismoIngredienteReciente({ ...base, aplicaciones: [{ id: "a", parcelaId: "p1", fecha: "2026-12-07", productos: pr, cancelado: { motivo: "mal", por: "x", el: "2026-12-07" } }] }).length, 0);
});

test("la_dosis_arriba_de_la_recomendada_se_avisa_y_la_normal_no", () => {
  assert.equal(dosisArriba({ productos: [{ nombre: "F", insumoId: "i-manco", dosis: 2.1, unidad: "kg/ha" }], inventario: inv }).length, 0);
  const r = dosisArriba({ productos: [{ nombre: "F", insumoId: "i-manco", dosis: 4, unidad: "kg/ha" }], inventario: inv });
  assert.equal(r[0].veces, 2);
});

test("en_otra_unidad_no_se_compara_se_dice", () => {
  const r = dosisArriba({ productos: [{ nombre: "F", insumoId: "i-manco", dosis: 4, unidad: "g/ha" }], inventario: inv });
  assert.equal(r[0].comparable, false);
});

test("el_clima_solo_se_revisa_para_hoy_o_despues", () => {
  assert.equal(revisarAntesDeAplicar({ form: { fecha: "2026-12-01", tipo: "Foliar", productos: [] }, hoy: "2026-12-08" }).clima, null);
  const r = revisarAntesDeAplicar({ form: { fecha: "2026-12-08", tipo: "Foliar", productos: [] }, hoy: "2026-12-08", pronostico: null });
  assert.equal(r.clima.puede, null, "sin pronóstico: no se sabe, no es que sí");
});

test("el_herbicida_se_mide_con_sus_propias_reglas_de_viento", () => {
  assert.equal(tipoDeClima("Herbicida"), "herbicida");
  assert.equal(tipoDeClima("Fertirriego"), "fertirriego");
  assert.equal(tipoDeClima("Control de plagas"), "fumigar");
});

test("un_producto_sin_ingrediente_anotado_se_dice_no_se_da_por_bueno", () => {
  const r = revisarAntesDeAplicar({ form: { parcelaId: "p1", fecha: "2026-12-08", productos: [{ nombre: "SIN FICHA" }] }, hoy: "2026-12-09", inventario: inv, aplicaciones: [] });
  assert.deepEqual(r.sinIngrediente, ["SIN FICHA"]);
});
