import { test } from "node:test";
import assert from "node:assert/strict";
import { desglose, paraElBanco } from "./sobres.js";

test("un_sobre_se_arma_con_los_billetes_mas_grandes_sin_el_de_mil", () => {
  const d = desglose(2387.5);
  assert.deepEqual(d.piezas, [{ valor: 500, cuantas: 4 }, { valor: 200, cuantas: 1 }, { valor: 100, cuantas: 1 }, { valor: 50, cuantas: 1 }, { valor: 20, cuantas: 1 }, { valor: 10, cuantas: 1 }, { valor: 5, cuantas: 1 }, { valor: 2, cuantas: 1 }, { valor: 0.5, cuantas: 1 }]);
  assert.equal(d.sobra, 0);
});

test("con_el_de_mil_si_se_pide", () => {
  assert.deepEqual(desglose(2000, { sin: [] }).piezas, [{ valor: 1000, cuantas: 2 }]);
});

test("los_centavos_que_no_alcanzan_una_moneda_se_dicen_no_se_pierden", () => {
  const d = desglose(583.33);
  assert.equal(d.sobra, 0.33);
});

test("lo_que_se_pide_al_banco_suma_exacto_lo_de_todos_los_sobres", () => {
  const r = paraElBanco([{ nombre: "ANA", monto: 2387.5 }, { nombre: "BETO", monto: 1750 }, { nombre: "SIN NADA", monto: 0 }]);
  const suma = r.piezas.reduce((s, p) => s + p.importe, 0);
  assert.equal(Math.round(suma * 100) / 100, 4137.5);
  assert.equal(r.total, 4137.5);
  const c = paraElBanco([{ nombre: "ANA", monto: 83.33 }]);
  assert.equal(c.total, 83, "se pide lo que se puede armar");
  assert.equal(c.enSobres, 83.33);
  assert.equal(c.sobra, 0.33);
  assert.equal(r.porSobre.length, 2, "un sobre vacío no se arma");
  assert.equal(r.piezas.find(p => p.valor === 500).cuantas, 4 + 3);
});
