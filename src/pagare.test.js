import { test } from "node:test";
import assert from "node:assert/strict";
import { pagareDe, fechaEnPalabras, inicioDelPagare, LUGAR_HABITUAL } from "./pagare.js";

const prestamo = { id: "pr1766400000000ab12cd", monto: 5000, abonado: 1500, autorizacion: { abonoSemanal: 500 } };
const persona = { id: "t1", nombre: "Chuy", nombreCompleto: "Jesús Inventado Prueba" };
const base = { prestamo, persona, beneficiario: "Rancho de Prueba", lugar: "Calera, Zacatecas", hoy: "2026-12-22" };

test("el_pagare_dice_pagare_la_promesa_incondicional_el_importe_en_letra_a_quien_donde_y_cuando", () => {
  const r = pagareDe({ ...base, vence: "2027-03-31" });
  assert.equal(r.ok, true);
  assert.match(r.pagare.texto, /pagaré incondicionalmente por este pagaré a la orden de Rancho de Prueba, en Calera, Zacatecas, el día 31 de marzo de 2027/);
  assert.match(r.pagare.texto, /CINCO MIL PESOS/);
  assert.equal(r.pagare.suscriptor, "Jesús Inventado Prueba");
  assert.equal(r.pagare.fecha, "22 de diciembre de 2026");
  assert.deepEqual(r.avisos, []);
});
test("sin_fecha_de_vencimiento_el_pagare_es_a_la_vista", () => {
  assert.match(pagareDe(base).pagare.texto, /a la vista, la cantidad/);
});
test("el_pagare_por_lo_que_falta_resta_lo_abonado_y_uno_ya_pagado_no_se_hace", () => {
  assert.equal(pagareDe({ ...base, importe: "saldo" }).pagare.monto, 3500);
  assert.equal(pagareDe({ ...base, importe: "saldo", prestamo: { ...prestamo, abonado: 5000 } }).ok, false);
});
test("sin_nombre_completo_en_la_ficha_el_pagare_sale_con_el_nombre_de_siempre_y_lo_avisa", () => {
  const r = pagareDe({ ...base, persona: { nombre: "Chuy" } });
  assert.equal(r.pagare.suscriptor, "Chuy"); assert.equal(r.avisos.length, 1);
});
test("el_pagare_no_se_hace_sin_a_la_orden_de_quien_sin_lugar_ni_con_vencimiento_pasado", () => {
  assert.equal(pagareDe({ ...base, beneficiario: " " }).ok, false);
  assert.equal(pagareDe({ ...base, lugar: "" }).ok, false);
  assert.equal(pagareDe({ ...base, vence: "2026-12-01" }).ok, false);
  assert.equal(pagareDe({ ...base, prestamo: { ...prestamo, monto: 0 } }).ok, false);
});
test("el_abono_por_semana_va_aparte_y_no_dentro_del_texto_del_pagare", () => {
  const r = pagareDe(base);
  assert.equal(r.pagare.control.abonoSemanal, 500);
  assert.doesNotMatch(r.pagare.texto, /semana|abono/i);
});
test("la_fecha_en_palabras_no_inventa", () => { assert.equal(fechaEnPalabras("no"), ""); assert.equal(fechaEnPalabras("2027-01-05"), "5 de enero de 2027"); });
test("el_pagare_empieza_con_el_primer_titular_y_el_lugar_de_siempre_y_la_sociedad_escrita_queda_de_opcion", () => {
  const titulares = [{ id: "t1797488542062b", nombre: "Hijo Inventado" }, { id: "t1797488502743a", nombre: "Papá Inventado" }];
  const a = inicioDelPagare({ titulares });
  assert.equal(a.beneficiario, "Papá Inventado"); assert.equal(a.lugar, LUGAR_HABITUAL);
  const b = inicioDelPagare({ titulares, recordado: { beneficiario: "Sociedad Inventada SPR", lugar: "Otro lado" } });
  assert.deepEqual(b.opciones, ["Papá Inventado", "Hijo Inventado", "Sociedad Inventada SPR"]);
  assert.equal(b.beneficiario, "Papá Inventado", "un nombre escrito una vez no se vuelve el de siempre"); assert.equal(b.lugar, LUGAR_HABITUAL);
  const c = inicioDelPagare({ titulares, recordado: { beneficiario: "Hijo Inventado", escritos: b.escritos } });
  assert.equal(c.beneficiario, "Hijo Inventado"); assert.ok(c.opciones.includes("Sociedad Inventada SPR"), "la sociedad no se pierde al usar otro");
  assert.equal(inicioDelPagare({}).beneficiario, "", "sin titulares no se inventa a nadie");
});
