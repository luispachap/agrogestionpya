import { test } from "node:test";
import assert from "node:assert/strict";
import { porExplicar } from "./porExplicar.js";

test("lo_que_nadie_ha_explicado_sale_junto_con_cuanto_es_y_donde_se_resuelve", () => {
  const data = {
    cajachica: [{ id: "c1", tipo: "salida", monto: 300, concepto: "VARIOS INVENTADOS", fecha: "2026-12-07" }],
    egresos: [{ id: "e1", categoria: "insumos", monto: 1200, concepto: "INSUMO SIN DECIR", fecha: "2026-12-07" }, { id: "e2", categoria: "insumos", monto: 500, parcelaId: "p1", fecha: "2026-12-07", concepto: "OK" }],
    manoDeObraEventos: { porAclarar: { minutos: 150, monto: 125 } },
    calculosQueNoCuadran: [{ id: "a1" }],
  };
  const r = porExplicar(data);
  const por = Object.fromEntries(r.map(x => [x.id, x]));
  assert.equal(por.caja.cuantas, 1); assert.equal(por.caja.monto, 300); assert.equal(por.caja.donde, "caja");
  assert.equal(por.insumos.cuantas, 1); assert.equal(por.insumos.monto, 1200);
  assert.equal(por.tiempo.horas, 2.5); assert.equal(por.tiempo.monto, 125);
  assert.equal(por.rehechos.cuantas, 1);
});

test("sin_pendientes_no_sale_nada", () => {
  assert.deepEqual(porExplicar({}), []);
});

test("lo_cancelado_no_es_un_pendiente", () => {
  const r = porExplicar({ cajachica: [{ id: "c1", tipo: "salida", monto: 300, cancelado: { motivo: "mal", por: "x", el: "2026-12-07" } }] });
  assert.equal(r.length, 0);
});
