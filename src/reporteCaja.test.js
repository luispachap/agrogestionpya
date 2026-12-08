import { test } from "node:test";
import assert from "node:assert/strict";
import { leerReporteDeCaja, revisarReporte, revisarCuentasPorCobrar, nuevoCorte, cortesDe } from "./reporteCaja.js";

// Como sale el texto del PDF (renglones), con las cifras de un reporte de mayo y clientes inventados.
const REPORTE = `REPORTE DE CAJA
Periodo: 2026-05-18 a 2026-05-18
P&A AGROSELECTOS Generado: 18/5/2026, 3:25:27 p.m.
Ventas brutas Efectivo esperado Efectivo contado Diferencia
$79,077 $2,288 $2,288 $0
Neto transferencia Credito Tickets Cuentas por cobrar
$0 $60,289 29 $303,248
Saldo proveedores
$443,476
Cierre de caja
Concepto Monto
Fondo inicial (Fondo inicial guardado para el dia.) $30,094
Ventas efectivo $18,788
Abonos efectivo $12,836
Entradas extra $0
Gastos / salidas -$780
Pagos proveedores efectivo -$58,650
Salidas extra $0
Efectivo esperado $2,288
Efectivo contado $2,288
Diferencia $0
Transferencias, credito y cobranza
Ventas transferencia $0
Abonos transferencia $0
Pagos proveedores transferencia $0
Neto transferencia $0
Pendiente de pago $0
Credito $59,789
Ajustes sin caja $0
Resumen operativo
Ventas brutas $79,077
Costo estimado $68,916
Utilidad propia $10,161
Cliente que nos debe Saldo
CREDITO INVENTADO / 0000000000 $94,677`.split("\n");

test("el_reporte_de_caja_se_lee_con_sus_tarjetas_y_sus_tablas", () => {
  const r = leerReporteDeCaja(REPORTE);
  assert.equal(r.ok, true, r.dice);
  assert.equal(r.reporte.desde, "2026-05-18");
  assert.equal(r.reporte.ventasBrutas, 79077);
  assert.equal(r.reporte.creditoTarjeta, 60289);
  assert.equal(r.reporte.creditoDetalle, 59789, "el renglón de un cliente que empieza igual no lo pisa");
  assert.equal(r.reporte.tickets, 29);
  assert.equal(r.reporte.cuentasPorCobrar, 303248);
  assert.equal(r.reporte.pagosProveedoresEfectivo, -58650);
});

test("no_guarda_nombres_de_clientes_ni_telefonos", () => {
  const r = leerReporteDeCaja(REPORTE);
  assert.ok(!JSON.stringify(r.reporte).includes("INVENTADO"));
  assert.ok(!/\d{10}/.test(JSON.stringify(r.reporte)));
});

test("la_tarjeta_de_credito_que_no_coincide_con_el_detalle_se_dice_con_su_diferencia", () => {
  const c = revisarReporte(leerReporteDeCaja(REPORTE).reporte);
  const tarjeta = c.find(x => /tarjeta de crédito/.test(x.que));
  assert.equal(tarjeta.cuadra, false); assert.equal(tarjeta.diferencia, 500);
  const brutas = c.find(x => /Ventas brutas/.test(x.que));
  assert.equal(brutas.cuadra, false); assert.equal(brutas.diferencia, 500);
  assert.equal(c.find(x => /efectivo esperado/.test(x.que)).cuadra, true);
  assert.equal(c.find(x => /contado/.test(x.que)).cuadra, true);
});

test("lo_que_se_debe_hoy_es_lo_de_ayer_mas_el_credito_menos_los_abonos", () => {
  const ayer = { cuentasPorCobrar: 225009 }, hoy = { cuentasPorCobrar: 240579, creditoDetalle: 18080, abonosEfectivo: 3742, abonosTransferencia: 0 };
  const r = revisarCuentasPorCobrar(ayer, hoy);
  assert.equal(r.esperado, 239347); assert.equal(r.diferencia, 1232); assert.equal(r.cuadra, false);
});

test("otro_pdf_no_se_toma_por_reporte", () => {
  assert.equal(leerReporteDeCaja(["FACTURA", "Total $100"]).ok, false);
});

test("el_mismo_dia_subido_dos_veces_es_el_mismo_corte", () => {
  const Q = { id: "u1", nombre: "ADMIN" }, rep = leerReporteDeCaja(REPORTE).reporte;
  const a = nuevoCorte({ reporte: rep, quien: Q, cuando: "2026-05-18T22:00:00Z", fecha: "2026-05-18" }).evento;
  const b = nuevoCorte({ reporte: rep, quien: Q, cuando: "2026-05-19T10:00:00Z", fecha: "2026-05-19" }).evento;
  assert.equal(a.id, b.id);
  assert.equal(cortesDe([a]).length, 1);
});
