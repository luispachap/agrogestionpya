// Lo que trajeron los documentos: qué cuenta en el rancho y cómo se llama (23 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CLASES_DE_COSTO_RAYA, CLASES_DE_CAJA_RAYA, CLASE_HISTORICA, cuentaEnElRancho } from "./historicoLotes.js";
import * as I from "./importacion.js";

test("lo_que_dice_el_historico_de_que_cuenta_y_que_no_es_lo_que_hace_la_cuenta", () => {
  // La pantalla decía «NO está en los costos, ni en el resultado, ni en el flujo» de todo, también de la raya.
  assert.deepEqual([...CLASES_DE_COSTO_RAYA, ...CLASES_DE_CAJA_RAYA].filter(c => !cuentaEnElRancho(c)), []); assert.ok(!cuentaEnElRancho("gasto") && !cuentaEnElRancho("venta") && !cuentaEnElRancho("referencia_clave"));
  assert.deepEqual([I.CLASE_PAGO_RAYA, I.CLASE_CAJA_RAYA, I.CLASE_PRESTAMO_RAYA, I.CLASE_AGUINALDO_RAYA].filter(c => !cuentaEnElRancho(c)), [], "todo lo de la raya");
  const cuenta = readFileSync(new URL("normalizar.js", import.meta.url), "utf8"), pantalla = readFileSync(new URL("pantallas/ImportarDocumentos.jsx", import.meta.url), "utf8");
  assert.ok(/renglonesDelHistorico\(fix\.eventos, CLASES_DE_COSTO_RAYA\)/.test(cuenta) && /renglonesDelHistorico\(fix\.eventos, CLASES_DE_CAJA_RAYA\)/.test(cuenta), "la cuenta lee estas listas"); assert.ok(/cuentaEnElRancho\(x\.clase\)/.test(pantalla), "y la pantalla también");
});

test("cada_clase_del_historico_tiene_su_nombre_y_la_caja_dice_lo_que_entro_y_lo_que_salio", () => {
  const src = readFileSync(new URL("importacion.js", import.meta.url), "utf8"), clases = new Set([...src.matchAll(/comoHistorico\((?:\{[^}]*\}|\w+), "([a-z_]+)"/g)].map(m => m[1])); for (const c of [...CLASES_DE_COSTO_RAYA, ...CLASES_DE_CAJA_RAYA, I.CLASE_REFERENCIA].filter(Boolean)) clases.add(c);
  assert.ok(clases.size >= 9, [...clases].join()); assert.deepEqual([...clases].filter(c => !CLASE_HISTORICA[c]), [], "salía «caja_raya» en la pantalla");
  const r = I.resumenDelHistorico([{ mes: "2026-10", clase: "caja_raya", monto: null, lado: "entrada", importe: 100.5 }, { mes: "2026-10", clase: "caja_raya", monto: null, lado: "salida", importe: 30 }, { mes: "2026-10", clase: "caja_raya", monto: null, lado: "salida", importe: 0.25 }, { mes: "2026-10", clase: "raya_pago", monto: 7 }]);
  assert.deepEqual(r.map(x => [x.clase, x.n, x.monto, x.entro ?? null, x.salio ?? null]), [["caja_raya", 3, 0, 100.5, 30.25], ["raya_pago", 1, 7, null, null]]);
});
