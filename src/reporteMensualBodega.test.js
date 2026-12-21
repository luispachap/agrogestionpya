// El libro mensual de Excel de la bodega: se lee, se guarda uno por mes y es HISTORIA. Datos inventados.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { leerReporteMensual, esReporteMensual, mesDelArchivo, eventosDeLosMeses, mesesDeExcel, diasDeExcel, excelDelPeriodo, fechaDeExcel, T_MES_EXCEL } from "./reporteMensualBodega.js";
import { ventasPorDia, pronosticoDe } from "./resumenBodega.js";
import { reporteDeLaBodega, hojaDeLaBodega } from "./reporteBodega.js";
import { esDeBodega, TIPOS_DE_BODEGA } from "./bodega.js";

const serie = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400000) + 25569;
// Un libro de junio de 2026 (30 días) con ventas los días 1 a `hasta`.
function libro({ hasta = 30, ventaDia = 1000, informeVenta = null, viejo = false } = {}) {
  const con = [["BODEGA DE PRUEBA"], viejo
    ? ["VENTAS TOTALES", "", "", "COMPRAS PROVEEDORES", "", "", "GASTOS", "", "", "", "", "", "PRESTAMOS RANCHO", "", "", "SUELDOS", "", "", "LONCHES"]
    : ["VENTAS TOTALES", "", "", " PROVEEDORES", "", "", "", "GASTOS ", "", "", "", " RANCHO", "", "", "", "", "SUELDOS", "", "", "LONCHES"],
  viejo ? ["DIA", "TOTAL", "", "DIA", "TOTAL", "", "", "EXTERNOS", "DEPOSITOS", "ABONOS PROVEEDORES", "INTERNOS", "", "DIA", "TOTAL", "", "DIA", "TOTAL", "", "DIA", "TOTAL"]
    : ["DIA", "TOTAL", "", "DIA", "COMPRA", "ABONO", "", "DIA", "EXTERNOS", "INTERNOS", "", "DIA", "PRESTAMOS A BODEGA", "COMPRA", "ABONO", "", "DIA", "TOTAL", "", "DIA", "TOTAL"]];
  for (let d = 1; d <= 31; d++) { const v = d <= hasta ? ventaDia : 0;
    con.push(viejo ? [d, v, "", d, v ? 400 : 0, "", d, 0, 0, v ? 300 : 0, v ? 50 : 0, "", d, 0, "", d, d === 6 ? 700 : 0, "", d, v ? 20 : 0]
      : [d, v, "", d, v ? 400 : 0, v ? 300 : 0, "", d, 0, v ? 50 : 0, "", d, 0, d === 3 ? 900 : 0, v ? 250 : 0, "", d, d === 6 ? 700 : 0, "", d, v ? 20 : 0, "", "VTAS. TOTALES", 0]); }
  con.push(["TOTAL", hasta * ventaDia]);
  const dia = (d) => [["REPORTE DE VENTAS"], ["CREDITO DE CLIENTES", "", "", "", "", "", "", "", "", "", "Venta del dia:", d <= hasta ? ventaDia : 0],
    ["NOMBRE", "", "SALD INICIAL", "CARGO", "ABONO", "SALDO FINAL", "", "", "", "", "LONCHES ", 20], ["", "", 0, "", "", 0, "", "", "", "", "CREDITOS", 100], ["", "", 0, "", "", 0, "", "", "", "", "ABONOS", 40],
    ["", "", "", "", "", "", "", "", "", "", "EFECTIVO", 700], ["", "", "", "", "", "", "", "", "", "", "TRANSFERENCIA", 240],
    ["PRODUCTO", "INV.  INICIAL", "", "ENTRADA", "ENTRADA", "AJUSTE", "VENTA", "VENTA", "DESTARE DE CAJAS", "BASURA/MERMA", "INV. FINAL"],
    ["", "KG", "CAJA", "KG", "CAJAS", "", "KG", "CAJA", "CAJAS", "", "KG", "CAJA", "", "", ...(viejo ? [] : ["PRECIO COMPRA", "PRECIO PROM VENTA", "VTA DEL DIA"])],
    ["Producto uno", 100, 5, "", "", "", d <= hasta ? 10 : "", 1, "", 0.5, 90, 4, "", "Producto uno", ...(viejo ? [] : [50, 60, d <= hasta ? 600 : 0])],
    ["Producto dos", 50, 0, "", "", "", d <= hasta ? 8 : "", "", "", "", 42, 0, "", "Producto dos", ...(viejo ? [] : [40, "#DIV/0!", d <= hasta ? 400 : 0])]];
  const prov = [["PROVEEDORES"], ["RANCHO", "", "", "", "", "", "Proveedor uno"], ["FECHA", "SALDO INICIAL", "COMPRA", "ABONO", "SALDO FINAL", "", "FECHA", "SALDO INICIAL", "COMPRA", "ABONO", "SALDO FINAL"],
    [serie("2026-05-20"), 0, "", 100, 100, "", serie("2026-05-28"), 0, 5000, "", 5000], [serie("2026-06-04"), 100, 900, 250, -550, "", serie("2026-06-10"), 5000, 2000, 3000, 4000],
    ["", "", "", "", "", "", serie("2026-07-02"), 4000, 1000, "", 5000]];
  return [{ nombre: "CONCENTRADO", filas: con }, { nombre: "INVENTARIO", filas: [["INVENTARIO FINAL"], ["PRODUCTO", "KG", "CAJA", "COSTO UNITARIO", "TOTAL"], ["Producto uno", 90, 4, 50, 4500], ["Producto dos", 0.01, 0, 40, 0.4]] },
    { nombre: "PROVEEDORES", filas: prov }, { nombre: "INFORME DE VENTAS", filas: [["REPORTE DE VENTAS  MES DE JUNIO"], ["INVENTARIO INICIAL", 8000], ["INVENTARIO FINAL", 4500], ["VENTA TOTAL MES", informeVenta ?? hasta * ventaDia], ["SALDO INICIAL PROVEEDORES", 5000], ["SALDO FINAL PROVEEEDORES", 4000]] },
    ...Array.from({ length: 31 }, (_, i) => ({ nombre: String(i + 1), filas: dia(i + 1) }))];
}
const quien = { id: "u1", nombre: "Administración" }, sello = { quien, cuando: "2026-12-21T18:00:00.000Z", fecha: "2026-12-21" };

test("el_mes_sale_del_nombre_del_archivo_y_la_fecha_de_excel_se_lee", () => {
  assert.equal(mesDelArchivo("REPORTE_DE_VENTAS_OCTUBRE_26.xlsx"), "2026-10");
  assert.equal(mesDelArchivo("Reporte de ventas marzo 2025.xlsx"), "2025-03");
  assert.equal(mesDelArchivo("ventas.xlsx", "REPORTE DE VENTAS MES DE JUNIO"), "");
  assert.equal(fechaDeExcel(serie("2026-06-10")), "2026-06-10");
  assert.equal(fechaDeExcel("hola"), "");
});

test("un_libro_se_lee_con_sus_dias_su_rancho_sus_productos_y_sus_proveedores", () => {
  const h = libro(); assert.ok(esReporteMensual(h)); assert.equal(esReporteMensual([{ nombre: "Hoja1", filas: [] }]), false);
  const l = leerReporteMensual(h, { nombre: "REPORTE_DE_VENTAS_JUNIO_26.xlsx" });
  assert.ok(l.ok); assert.equal(l.mes, "2026-06"); assert.equal(l.hasta, "2026-06-30"); assert.equal(l.completo, true);
  assert.equal(l.dias.length, 30, "el día 31 de un mes de 30 no entra");
  assert.equal(l.total.ventas, 30000); assert.equal(l.total.provCompra, 12000); assert.equal(l.total.provAbono, 9000);
  assert.equal(l.total.gastos, 1500); assert.equal(l.total.sueldos, 700); assert.equal(l.total.lonches, 600);
  assert.equal(l.total.ranchoCompra, 900); assert.equal(l.total.ranchoAbono, 7500);
  assert.equal(l.total.efectivo, 21000); assert.equal(l.total.transferencia, 7200); assert.equal(l.total.creditos, 3000);
  const p1 = l.productos.find(p => p.nombre === "Producto uno"); assert.equal(p1.kilos, 300); assert.equal(p1.importe, 18000); assert.equal(p1.merma, 15);
  assert.deepEqual(l.avisos, []);
  const rancho = l.proveedores.find(p => p.esRancho), uno = l.proveedores.find(p => !p.esRancho);
  assert.equal(rancho.abonos, 250); assert.equal(uno.compras, 2000); assert.equal(uno.abonos, 3000); assert.equal(uno.saldoInicial, 5000);
  assert.equal(uno.saldoFinal, 4000, "el saldo con que cerró el mes, no el del mes siguiente");
  assert.equal(l.inventarioFinal.length, 1, "un centavo de kilo no es existencia");
});

test("el_formato_de_antes_tambien_se_lee_y_sin_importe_por_producto_no_se_inventa", () => {
  const l = leerReporteMensual(libro({ viejo: true }), { nombre: "REPORTE DE VENTAS JUNIO 26.xlsx" });
  assert.equal(l.total.ventas, 30000); assert.equal(l.total.provCompra, 12000); assert.equal(l.total.provAbono, 9000, "los abonos venían dentro de GASTOS");
  assert.equal(l.total.gastos, 1500); assert.equal(l.total.sueldos, 700);
  assert.equal(l.productos[0].importe, null); assert.equal(l.productos.find(p => p.nombre === "Producto uno").kilos, 300);
});

test("lo_que_no_cuadra_se_dice_y_no_se_corrige", () => {
  const l = leerReporteMensual(libro({ informeVenta: 31000 }), { nombre: "VENTAS_JUNIO_26.xlsx" });
  assert.equal(l.total.ventas, 30000); assert.equal(l.informe.ventas, 31000);
  assert.ok(l.avisos.some(a => /La venta del mes/.test(a)));
  const sin = leerReporteMensual(libro(), { nombre: "ventas.xlsx" }); assert.equal(sin.ok, false); assert.match(sin.dice, /qué mes/);
});

test("subir_el_mismo_mes_no_duplica_y_el_que_llega_mas_lejos_manda", () => {
  const corto = leerReporteMensual(libro({ hasta: 13 }), { nombre: "VENTAS_JUNIO_26.xlsx" }), largo = leerReporteMensual(libro(), { nombre: "VENTAS_JUNIO_26.xlsx" });
  assert.equal(corto.completo, false); assert.equal(corto.hasta, "2026-06-13");
  const a = eventosDeLosMeses([corto, corto], { ...sello, eventos: [] });
  assert.equal(a.eventos.length, 1); assert.deepEqual(a.repetidos, ["2026-06"]); assert.equal(a.eventos[0].tipo, T_MES_EXCEL);
  assert.equal(eventosDeLosMeses([corto], { ...sello, eventos: a.eventos }).eventos.length, 0, "otra vez lo mismo: nada nuevo");
  const b = eventosDeLosMeses([largo], { ...sello, eventos: a.eventos }); assert.equal(b.eventos.length, 1);
  const todos = [...a.eventos, ...b.eventos], m = mesesDeExcel(todos);
  assert.equal(m.length, 1); assert.equal(m[0].hasta, "2026-06-30"); assert.equal(m[0].total.ventas, 30000);
  assert.equal(eventosDeLosMeses([corto], { ...sello, eventos: todos }).eventos.length, 0, "uno más corto no pisa al completo");
  assert.ok(esDeBodega(a.eventos[0].tipo) && TIPOS_DE_BODEGA.includes(T_MES_EXCEL), "sólo lo ve quien ve la bodega");
});

test("los_dias_del_libro_llenan_el_calendario_solo_donde_no_hay_nada_mejor", () => {
  const ev = eventosDeLosMeses([leerReporteMensual(libro(), { nombre: "VENTAS_JUNIO_26.xlsx" })], { ...sello, eventos: [] }).eventos;
  assert.equal(diasDeExcel(ev).length, 30);
  const antes = { id: "bod_dia_antes-2026-06-05", tipo: "bod_dia_antes", estado: "vigente", cuando: sello.cuando, fecha: "2026-06-05", quien, datos: { fecha: "2026-06-05", ventas: 1234, tickets: 7, clientes: ["c1"] } };
  const dias = ventasPorDia([...ev, antes], { desde: "2026-06-01", hasta: "2026-06-30" });
  assert.equal(dias.length, 30); const d5 = dias.find(x => x.fecha === "2026-06-05"), d6 = dias.find(x => x.fecha === "2026-06-06");
  assert.equal(d5.ventas, 1234, "el del programa anterior trae más detalle: manda"); assert.ok(!d5.deExcel);
  assert.ok(d6.deExcel && d6.deAntes); assert.equal(d6.ventas, 1000);
  const p = pronosticoDe(dias, "2026-07-01"); assert.ok(p.hay); assert.equal(p.ventas, 1000); assert.equal(p.tickets, null, "del libro no se saben los tickets: no se inventan");
});

test("en_el_reporte_de_la_bodega_va_aparte_y_no_entra_a_ninguna_cuenta", () => {
  const ev = eventosDeLosMeses([leerReporteMensual(libro(), { nombre: "VENTAS_JUNIO_26.xlsx" })], { ...sello, eventos: [] }).eventos;
  const rep = reporteDeLaBodega(ev, { desde: "2026-06-01", hasta: "2026-06-30", hoy: "2026-12-21" });
  assert.equal(rep.excel.total.ventas, 30000); assert.deepEqual(rep.excel.completos, ["2026-06"]);
  assert.equal(rep.resultado.tickets, 0); assert.equal(rep.resultado.ventas ?? 0, 0); assert.equal(rep.antes.dias, 0, "no se cuenta como del programa anterior");
  const h = hojaDeLaBodega(rep), sec = h.secciones.find(s => s.titulo === "Los reportes mensuales de Excel");
  assert.ok(sec); assert.equal(sec.tabla.total[2].dinero, 30000); assert.ok(h.secciones.some(s => /Excel: proveedores/.test(s.titulo)));
  const medio = excelDelPeriodo(ev, { desde: "2026-06-10", hasta: "2026-06-19" });
  assert.equal(medio.total.ventas, 10000); assert.equal(medio.meses[0].completo, false); assert.deepEqual(medio.productos, [], "por producto sólo de meses completos");
  assert.equal(reporteDeLaBodega(ev, { desde: "2026-01-01", hasta: "2026-01-31", hoy: "2026-12-21" }).excel.meses.length, 0);
});

test("ningun_modulo_de_dinero_del_rancho_ni_de_la_bodega_lee_los_libros_de_excel", () => {
  for (const f of ["resultado.js", "cierreMes.js", "pagos.js", "indirectos.js", "cuentaBodega.js", "bodega.js", "valuacionBodega.js", "nominaBodega.js", "caja.js", "ciclosDelRancho.js"]) {
    const t = fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8");
    assert.ok(!/reporteMensualBodega|diasDeExcel|mesesDeExcel|excelDelPeriodo/.test(t), f);
  }
});
