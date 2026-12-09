import { test } from "node:test";
import assert from "node:assert/strict";
import { comoSeInstala, estaInstalada, PASOS_IPHONE } from "./instalar.js";

const aparato = (ua, { instalada = false, standalone } = {}) => ({ navigator: { userAgent: ua, standalone }, matchMedia: () => ({ matches: instalada }) });
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1";

test("ya_instalada_no_se_ofrece_instalar_ni_en_android_ni_en_iphone", () => {
  assert.equal(comoSeInstala(aparato(ANDROID, { instalada: true }), { hayAviso: true }).clase, "instalada");
  assert.equal(comoSeInstala(aparato(IPHONE, { standalone: true })).clase, "instalada");
  assert.equal(estaInstalada(aparato(IPHONE, { standalone: true })), true);
});

test("en_android_el_boton_sale_solo_cuando_el_navegador_aviso_que_se_puede", () => {
  assert.equal(comoSeInstala(aparato(ANDROID), { hayAviso: true }).clase, "android");
  // Sin ese aviso el botón no haría nada: no se ofrece.
  assert.equal(comoSeInstala(aparato(ANDROID)).clase, "nada");
});

test("en_iphone_se_ensenan_los_pasos_porque_no_hay_instalacion_de_un_toque", () => {
  const r = comoSeInstala(aparato(IPHONE));
  assert.equal(r.clase, "iphone");
  assert.equal(r.pasos, PASOS_IPHONE);
  assert.ok(r.pasos.some((p) => /Compartir/.test(p)) && r.pasos.some((p) => /Agregar a inicio/.test(p)) && r.pasos.some((p) => /Safari/.test(p)));
});

test("en_una_computadora_sin_aviso_del_navegador_no_se_ofrece_nada", () => {
  assert.equal(comoSeInstala(aparato("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/133.0")).clase, "nada");
  assert.equal(comoSeInstala({}).clase, "nada");
});
