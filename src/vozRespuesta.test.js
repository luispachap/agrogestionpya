import { test } from "node:test";
import assert from "node:assert/strict";
import { paraDecir } from "./vozRespuesta.js";

test("la_respuesta_en_voz_dice_pesos_en_vez_del_signo_y_no_lee_simbolos", () => {
  assert.equal(paraDecir("Se le debe $7,500 · semana del lunes 14"), "Se le debe 7,500 pesos , semana del lunes 14");
  assert.equal(paraDecir("**Total**\n$1,250.50"), "Total. 1,250.50 pesos");
  assert.equal(paraDecir(""), "");
});
