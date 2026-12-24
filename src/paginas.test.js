// LA BASE ENTREGA MIL RENGLONES POR PEDIDO, se pidan los que se pidan (24 dic, antes de meter un año de facturas de un jalón).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { leerPorPaginas } from "./paginas.js";

// Una base que nunca da más de `corte` renglones, y dice cuántos hay en total (como la de verdad).
const base = (cuantos, { corte = 1000, dice = true } = {}) => { const filas = Array.from({ length: cuantos }, (_, i) => ({ id: `r${i}` })), pedidos = []; return { pedidos, filas, pedir: async (desde, hasta) => { pedidos.push([desde, hasta]); return { data: filas.slice(desde, Math.min(hasta + 1, desde + corte)), count: dice ? cuantos : null, error: null }; } }; };

test("una_tabla_con_mas_de_mil_renglones_baja_completa_y_no_se_queda_en_mil_callada", async () => {
  for (const n of [0, 1, 999, 1000, 1001, 2500, 3200]) { const b = base(n), r = await leerPorPaginas(b.pedir); assert.equal(r.filas.length, n); assert.equal(r.hay, n); }
  const chica = base(40); await leerPorPaginas(chica.pedir); assert.equal(chica.pedidos.length, 1, "una tabla chica sigue costando un solo pedido");
});
test("con_tope_baja_hasta_el_tope_y_dice_que_hay_mas", async () => {
  const b = base(3200), r = await leerPorPaginas(b.pedir, { tope: 2500 }); assert.deepEqual([r.filas.length, r.hay, b.pedidos], [2500, 3200, [[0, 999], [1000, 1999], [2000, 2499]]]);
});
test("si_la_base_corta_antes_de_mil_o_no_dice_cuantos_hay_tampoco_se_queda_a_medias", async () => {
  assert.equal((await leerPorPaginas(base(1300, { corte: 500 }).pedir)).filas.length, 1300); const b = base(1700, { dice: false }); assert.equal((await leerPorPaginas(b.pedir)).filas.length, 1700); const c = base(30, { dice: false }); await leerPorPaginas(c.pedir); assert.equal(c.pedidos.length, 1);
});
test("si_una_pagina_falla_falla_la_lectura_completa_y_un_renglon_que_se_movio_no_sale_dos_veces", async () => {
  await assert.rejects(leerPorPaginas(async (d) => (d ? { data: null, error: new Error("sin red") } : { data: Array.from({ length: 1000 }, (_, i) => ({ id: i })), count: 1500, error: null })), /sin red/);
  const r = await leerPorPaginas(async (d) => ({ data: d ? [{ id: 999 }, { id: 1000 }] : Array.from({ length: 1000 }, (_, i) => ({ id: i })), count: 1001, error: null })); assert.deepEqual([r.filas.length, new Set(r.filas.map(f => f.id)).size], [1001, 1001]);
});
test("quien_baja_las_tablas_lo_hace_por_paginas", () => {
  const c = readFileSync(new URL("./dataApi.js", import.meta.url), "utf8"), f = c.slice(c.indexOf("export async function leerColeccion"), c.indexOf("//  LEER TODO")); assert.match(f, /leerPorPaginas\(/); assert.match(f, /count: "exact"/); assert.doesNotMatch(f, /\.limit\(/);
});
