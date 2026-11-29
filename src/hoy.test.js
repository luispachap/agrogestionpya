import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hoyEnElRancho } from "./hoy.js";

const HOY = "2026-11-30";
const marca = (id, t, sentido, hora) => ({ id, tipo: "marca", estado: "vigente", cuando: `${HOY}T${hora}:00.000Z`, fecha: HOY, datos: { trabajadorId: t, sentido, via: "pin" } });

test("hoy_en_el_rancho_junta_lo_registrado_y_no_llama_falta_a_quien_no_checo", () => {
  const r = hoyEnElRancho({
    hoy: HOY, ahora: `${HOY}T20:00:00.000Z`,
    trabajadores: [{ id: "t1", nombre: "Ana Inventada" }, { id: "t2", nombre: "Beto Inventado" }, { id: "t3", nombre: "Caro Inventada" }],
    eventos: [marca("m1", "t1", "entrada", "13:00")],
    parcelas: [{ id: "p1", nombre: "Norte" }],
    actividades: [
      { id: "a1", fecha: HOY, parcelaId: "p1", tipo: "Riego", trabajadorId: "t1" },
      { id: "a2", fecha: HOY, parcelaId: "p1", tipo: "Riego", trabajadorId: "t2" },
      { id: "a3", fecha: HOY, parcelaId: "p1", tipo: "Riego", trabajadorId: "t2", estado: "rechazado" },
      { id: "a4", fecha: "2026-11-29", parcelaId: "p1", tipo: "Deshierbe", trabajadorId: "t3" },
    ],
    egresos: [{ id: "e1", fecha: HOY, concepto: "Diésel", monto: 1200.1 }, { id: "e2", fecha: HOY, concepto: "Refacción", monto: 300.2 }, { id: "e3", fecha: HOY, concepto: "Mal capturado", monto: 9999, cancelado: true }],
    ingresos: [],
    incidencias: [{ id: "i1", fecha: "2026-11-28", estado: "pendiente", desc: "Fuga en el regulador 3", trabajadorId: "t3" }, { id: "i2", fecha: HOY, estado: "resuelta", desc: "Manguera" }],
    aplicaciones: [{ id: "ap1", fecha: HOY, parcelaId: "p1", productos: [{ nombre: "Producto inventado" }] }],
  });
  assert.deepEqual(r.trabajos, [{ parcelaId: "p1", parcela: "Norte", actividad: "Riego", personas: 2, registros: 2 }]);   // lo deshecho no cuenta
  assert.equal(r.gente.checaron, 1); assert.equal(r.gente.sinChecarConActividad, 1); assert.equal(r.gente.sinRegistro, 1);
  assert.equal(r.gastos.total, 1500.3); assert.equal(r.gastos.cuantos, 2);                                              // lo cancelado no cuenta, y al centavo
  assert.equal(r.ventas.cuantos, 0);
  assert.equal(r.incidencias.deHoy, 1); assert.deepEqual(r.incidencias.pendientes.map(i => [i.dice, i.quien]), [["Fuga en el regulador 3", "Caro Inventada"]]);
  assert.deepEqual(r.aplicaciones, [{ id: "ap1", parcela: "Norte", productos: ["Producto inventado"] }]);
  assert.equal(hoyEnElRancho({ hoy: HOY, ahora: `${HOY}T20:00:00.000Z` }).hayAlgo, false);
});

test("el_resumen_de_hoy_solo_informa_no_dice_falta_ni_no_vino_ni_ordena", () => {
  const texto = readFileSync(new URL("./hoy.js", import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.ok(!/no vino|falt[óo]\b|deber[ií]a|hay que/i.test(texto));
});
