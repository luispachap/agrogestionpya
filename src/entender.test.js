// PEDIRLE A LA IA QUE ENTIENDA UN MENSAJE: lo puro. La llamada de verdad se prueba en pruebas/funcion_entender.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pedidoParaEntender, numerosNuevos, borradorDeLaIA } from "./entender.js";
import { todaLaApp } from "./todaLaApp.js";

test("a_la_ia_solo_viajan_la_frase_y_los_nombres_de_parcelas_actividades_y_productos", () => {
  const r = pedidoParaEntender({ frase: "  le eche urea a la 53  ", parcelas: [{ id: "p1", nombre: "El 53", hectareas: 9 }], actividades: ["Riego", "Riego"], productos: [{ nombre: "Urea", costo_unit: 580 }], origen: "m1" });
  assert.deepEqual(r.pedido, { frase: "le eche urea a la 53", parcelas: ["El 53"], actividades: ["Riego"], productos: ["Urea"], origen: "m1" });
  assert.equal(pedidoParaEntender({ frase: " " }).ok, false);
});
test("un_numero_que_la_ia_puso_y_no_venia_se_avisa_y_nunca_se_manda_solo", () => {
  assert.deepEqual(numerosNuevos("compramos 10 bultos a 580", ["Compramos 10 bultos de urea a 580 cada uno."]), []);
  assert.deepEqual(numerosNuevos("compramos urea", ["Compramos 10 bultos de urea."]), ["10"]);
  const inventado = borradorDeLaIA("compramos urea", { esRegistro: true, frases: ["Compramos 10 bultos de urea."], dudas: [] });
  assert.equal(inventado.ok, true); assert.match(inventado.dice, /el número 10 no venía en tu mensaje/); assert.match(inventado.dice, /borrador/);
  const dePalabras = borradorDeLaIA("compramos mil litros de diesel", { esRegistro: true, frases: ["Compramos 1000 litros de diésel."], dudas: [] });
  assert.match(dePalabras.dice, /tu mensaje los traía con palabras/);
});
test("si_la_ia_no_encuentra_nada_o_falla_no_se_propone_nada", () => {
  assert.equal(borradorDeLaIA("hola", { esRegistro: false, frases: [], dudas: [] }).ok, false);
  assert.match(borradorDeLaIA("xx yy", { esRegistro: true, frases: [], dudas: ["no se entiende qué pasó"] }).dice, /tampoco supo qué registrar: no se entiende/);
  assert.match(borradorDeLaIA("algo", { error: "sin_presupuesto", dice: "Se llegó al tope de IA de este mes." }).dice, /tope de IA/);
  assert.match(borradorDeLaIA("algo", null).dice, /queda guardado tal cual/);
});
test("a_la_ia_nunca_se_le_pide_sola_al_mandar_o_guardar_un_mensaje", () => {
  // Sólo hay UN lugar que la pide, y es el botón que toca la persona.
  const app = todaLaApp(), veces = (app.match(/pedirQueLoEntienda\(/g) || []).length;
  assert.equal(veces, 1, "se llama desde un solo lugar");
  const chat = readFileSync(new URL("./pantallas/ChatDelRancho.jsx", import.meta.url), "utf8");
  const mandar = chat.slice(chat.indexOf("const mandar = async"), chat.indexOf("const mandar = async") + 6000);
  assert.ok(!/pedirQueLoEntienda|entenderConIA\(/.test(mandar.split("const entenderConIA")[0]), "mandar un mensaje no llama a la IA");
});
