import { test } from "node:test";
import assert from "node:assert/strict";
import { textoDeEstiba, leerEstiba, origenDe } from "./trazabilidad.js";

const estibas = [{ id: "e1", codigo: "AS-C-012" }];

test("la_etiqueta_lleva_el_codigo_y_se_lee_de_vuelta", () => {
  assert.equal(textoDeEstiba(estibas[0]), "AGRO1:E:AS-C-012");
  assert.equal(leerEstiba("AGRO1:E:AS-C-012", estibas).estiba.id, "e1");
});

test("tambien_se_acepta_el_codigo_escrito_a_mano", () => {
  assert.equal(leerEstiba("as-c-012", estibas).ok, true);
});

test("un_codigo_de_otra_cosa_no_se_confunde_con_una_estiba", () => {
  assert.equal(leerEstiba("AGRO1:A:i-urea", estibas).ok, false);
  assert.match(leerEstiba("AGRO1:E:AS-C-999", estibas).dice, /no está en este aparato/);
});

test("el_origen_trae_el_ciclo_y_solo_las_aplicaciones_de_ese_ciclo", () => {
  const r = origenDe({
    parcelasIds: ["p1", "p1"], fechaMasVieja: "2026-04-20",
    parcelas: [{ id: "p1", nombre: "PARCELA UNO" }],
    siembras: [{ parcelaId: "p1", fechaSiembra: "2025-09-01", cultivoNombre: "Ajo", variedadNombre: "Perla", fechaCosechaReal: "2026-04-15" }, { parcelaId: "p1", fechaSiembra: "2024-09-01", cultivoNombre: "Ajo" }],
    aplicaciones: [
      { id: "a1", parcelaId: "p1", fecha: "2025-11-02", tipo: "Fungicida", productos: [{ nombre: "FUNGICIDA INVENTADO" }], ejecutores: [{ nombre: "ANA" }] },
      { id: "a0", parcelaId: "p1", fecha: "2025-05-01", tipo: "Herbicida", productos: [{ nombre: "DEL CICLO DE ANTES" }] },
      { id: "a2", parcelaId: "p1", fecha: "2026-01-10", tipo: "Foliar", productos: [{ nombre: "CANCELADA" }], cancelado: { motivo: "x" } },
    ],
  });
  assert.equal(r.length, 1, "una parcela una vez");
  assert.equal(r[0].ciclo.variedad, "Perla");
  assert.deepEqual(r[0].aplicaciones.map(a => a.productos[0]), ["FUNGICIDA INVENTADO"]);
  assert.deepEqual(r[0].aplicaciones[0].aplicaron, ["ANA"]);
});

test("sin_ciclo_registrado_se_dice", () => {
  const r = origenDe({ parcelasIds: ["p9"], fechaMasVieja: "2026-04-20" });
  assert.equal(r[0].sinCiclo, true);
  assert.match(r[0].parcela, /ya no está/);
});
