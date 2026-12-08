import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decirAvance, decirFalla, MODELO_DE_VOZ } from "./vozLocal.js";

test("mientras_se_pasa_la_voz_a_texto_se_dice_que_esta_pasando_y_cuanto_falta_por_bajar", () => {
  assert.equal(decirAvance(null), "Preparando…");
  assert.equal(decirAvance({ bajado: 23e6, total: 77e6 }), "Bajando lo necesario (una sola vez): 23 de 77 MB");
  assert.equal(decirAvance({ oyendo: true }), "Pasando el audio a texto…");
});

test("si_no_se_pudo_pasar_a_texto_se_dice_por_que_y_que_el_audio_se_queda", () => {
  assert.match(decirFalla("Failed to fetch"), /Hace falta señal la primera vez/);
  assert.match(decirFalla("lo que sea", false), /Hace falta señal la primera vez/);
  assert.match(decirFalla("Out of memory"), /no le alcanzó la memoria/);
  for (const m of ["Failed to fetch", "Out of memory", "otra cosa"]) assert.match(decirFalla(m), /El audio se queda/);
});

test("la_voz_a_texto_no_manda_el_audio_a_ningun_servicio_y_el_modelo_solo_se_baja_cuando_alguien_lo_pide", () => {
  const voz = readFileSync(new URL("./vozLocal.js", import.meta.url), "utf8") + readFileSync(new URL("./vozTrabajador.js", import.meta.url), "utf8");
  assert.doesNotMatch(voz, /supabase|functions\/v1|anthropic|openai/i, "nada sale a un servicio");
  const chat = readFileSync(new URL("./pantallas/ChatDelRancho.jsx", import.meta.url), "utf8");
  assert.equal((chat.match(/pasarATexto\(/g) || []).length, 1, "sólo desde el botón");
  assert.match(chat, /onClick=\{aTexto\}/);
  assert.ok(MODELO_DE_VOZ.megas >= 70, "se dice el tamaño de verdad");
});
