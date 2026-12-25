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

// Luis, 21 dic: «ya quedó lo de la bodega pero lo separa… quiero que quede homogéneo». El libro, el programa anterior y
// la app van en UNA serie mes por mes; cada día se cuenta una vez y nada de esto entra a las cuentas de hoy.
import { historiaDeLaBodega, noSuma, noDiceDeQuien } from "./historiaBodega.js";
import { sumarDinero } from "./calculos.js";
import { SECCIONES, seccionesVigentes } from "./reporteBodega.js";
import { guardarProducto, ponerPrecio, prepararVenta, registrarGasto, guardarProveedor, registrarCompra } from "./bodega.js";
test("el_libro_el_programa_y_la_app_van_en_una_sola_serie_y_cada_dia_se_cuenta_una_vez", () => {
  let ev = eventosDeLosMeses([leerReporteMensual(libro(), { nombre: "VENTAS_JUNIO_26.xlsx" })], { ...sello, eventos: [] }).eventos;
  const dia = (f, ventas, tickets) => ({ id: `bod_dia_antes-${f}`, tipo: "bod_dia_antes", estado: "vigente", cuando: sello.cuando, fecha: f, quien, datos: { fecha: f, ventas, tickets, clientes: [] } });
  ev = [...ev, dia("2026-06-05", 1234, 7), dia("2026-06-08", 1000, 3)];
  // Y el día 10 la bodega ya vendió, compró y gastó en la app.
  let n = 0; const s = (f) => ({ eventos: ev, quien, cuando: `${f}T15:00:${String(n++).padStart(2, "0")}.000Z`, fecha: f, azar: 0.2 + n / 50 }), mete = (r) => { assert.ok(r.ok, r.dice); ev = [...ev, r.evento]; return r.evento; };
  const prod = mete(guardarProducto({ ...s("2026-06-10"), nombre: "Producto uno", categoria: "Prueba", clase: "terceros" })).datos.productoId;
  mete(ponerPrecio({ ...s("2026-06-10"), productoId: prod, precio: 50 }));
  const prov = mete(guardarProveedor({ ...s("2026-06-10"), nombre: "Proveedor uno" })).datos.proveedorId;
  mete(registrarCompra({ ...s("2026-06-10"), proveedorId: prov, pago: "caja", renglones: [{ productoId: prod, kilos: 100, precio: 30 }] }));
  mete(prepararVenta({ ...s("2026-06-10"), formaPago: "efectivo", aparato: "pc", renglones: [{ productoId: prod, kilos: 40 }] }));
  mete(registrarGasto({ ...s("2026-06-10"), categoria: "Lonches", monto: 35, origen: "caja" }));
  const h = historiaDeLaBodega(ev, { desde: "2026-06-01", hasta: "2026-06-30", hoy: "2026-12-21" }), jun = h.meses[0];
  assert.equal(h.meses.length, 1); assert.equal(jun.completo, true); assert.equal(jun.dias, 30);
  // 27 días del libro a 1,000 + el 5 y el 8 del programa (1,234 y 1,000) + el 10 de la app (40 kg a 50).
  assert.equal(jun.ventas, 27000 + 1234 + 1000 + 2000);
  assert.deepEqual([...jun.fuentes].sort(), ["app", "excel", "programa"]);
  assert.equal(jun.tickets, 7 + 3 + 1); assert.equal(jun.sinTickets, 27, "del libro no se saben los tickets: se dice cuántos días faltan");
  // Por concepto y por día: el 10 las compras y los lonches son los de la app; los gastos de ese día, que la app no trae, los del libro.
  assert.equal(jun.compras, 29 * 400 + 3000); assert.equal(jun.lonches, 29 * 20 + 35); assert.equal(jun.gastos, 1500); assert.equal(jun.pagos, 9000);
  // La casilla «EFECTIVO» del libro (700) es lo que QUEDÓ ya sin lonches, gastos y sueldos: lo cobrado es la venta (1,000) menos lo
  // fiado (100) más lo que abonaron (40). Así se compara con la app, que lleva lo recibido (23 dic).
  assert.equal(jun.contado + jun.creditos + (h.difiere.programa - h.difiere.libro), jun.ventas, "de contado y a crédito suman lo vendido, menos lo que el programa dice de más"); assert.equal(jun.efectivo + jun.transferencia, jun.contado + jun.abonos);
  assert.equal(jun.efectivo, 29 * 940 + 2000, "el día de la app, lo cobrado es lo de la app; los del libro, lo que de verdad se recibió");
  assert.equal(sumarDinero(h.deQuien.rancho || 0, h.deQuien.terceros || 0, noDiceDeQuien(h)), jun.ventas, "lo del rancho, lo comprado a otros y lo que no dice de quién era suman lo vendido"); assert.deepEqual(noSuma(h), { dif: 234, otro: 0 }, "lo que falta para que contado y crédito sumen lo vendido es ese día"); assert.deepEqual(h.difiere, { dias: 1, programa: 1234, libro: 1000, lista: [{ fecha: "2026-06-05", programa: 1234, libro: 1000 }] }, "el día 5 el programa y el libro no dicen lo mismo: se dice, no se corrige");
  assert.deepEqual(h.libroOmitido, ["2026-06"], "con ventas en la app ese mes, los productos del libro no se suman encima");
  assert.equal(h.productos.length, 1); assert.equal(h.productos[0].importe, 2000);
  assert.equal(h.proveedores.find(p => p.proveedor === "Proveedor uno").compras, 3000, "y los proveedores del libro tampoco, si la app ya tiene compras ese mes");
  // En la hoja es UNA parte, no una del programa y otra del libro.
  const rep = reporteDeLaBodega(ev, { desde: "2026-06-01", hasta: "2026-06-30", hoy: "2026-12-21", secciones: ["antes", "excel", "gastos"] });
  assert.deepEqual(rep.secciones, ["historia", "gastos"], "un diseño guardado con las dos partes de antes trae la de ahora");
  const hoja = hojaDeLaBodega(rep), t = hoja.secciones.map(x => x.titulo), sec = hoja.secciones.find(x => x.titulo === SECCIONES.historia);
  assert.ok(sec && !t.some(x => /programa anterior|reportes mensuales de Excel|^Excel:/.test(x)), t.join(" | "));
  assert.equal(sec.tabla.total[3].dinero, jun.ventas); assert.equal(sec.tabla.filas.length, 1);
  // 25 dic: la nota de «cómo se cobró» aseguraba que contado y crédito suman lo vendido, y ese día no: lo cobrado es el del libro y lo vendido, el del programa.
  { const c = hoja.secciones.find(x => /cómo se cobró/.test(x.titulo)); assert.match(c.notas[0], /^De contado y a crédito suman lo vendido, menos \$234 de 1 día en que el programa y el libro no dicen lo mismo\./); }
  assert.match(sec.notas.join(" "), /no dicen lo mismo/); assert.match(sec.notas.join(" "), /de la app, del programa anterior y del libro de Excel/);
  assert.deepEqual(seccionesVigentes(["excel", "antes", "nada"]), ["historia"]);
});

// 24 dic: el Resumen de diciembre ponía junto a lo vendido hasta el 23 lo cobrado sólo hasta donde llega el libro (el 20), sin decirlo; y en «abonaron» faltaba lo
// que pagaron por transferencia, que en el libro va en su propia casilla. Los renglones no sumaban lo vendido y nadie sabía por qué.
test("lo_vendido_es_lo_de_contado_mas_lo_fiado_mas_lo_que_todavia_no_se_sabe_como_se_cobro", () => {
  const ev = (tipo, fecha, datos) => ({ id: `${tipo}-${fecha}`, tipo, estado: "vigente", cuando: sello.cuando, capturado: sello.cuando, fecha, quien, datos }), dia = (n, x) => ({ dia: n, fecha: `2026-12-0${n}`, ...x });
  const evs = [ev("bod_mes_excel", "2026-12-03", { mes: "2026-12", hasta: "2026-12-02", dias: [dia(1, { ventas: 1000, creditos: 300, abonos: 50, transferencia: 120, efectivo: 730, lonches: 20, provCompra: 400 }), dia(2, { ventas: 500, creditos: 0, abonos: 0, transferencia: 0, efectivo: 500 }), dia(3, { ventas: 0, creditos: 80, abonos: 10, transferencia: 0, efectivo: 0 })] }),
    ...[[1, 1000], [2, 500], [3, 700], [4, 900]].map(([n, v]) => ev("bod_dia_antes", `2026-12-0${n}`, { fecha: `2026-12-0${n}`, ventas: v, tickets: 2, clientes: [] }))];
  const h = historiaDeLaBodega(evs, { desde: "2026-12-01", hasta: "2026-12-31", hoy: "2026-12-05" }), t = h.total;
  assert.deepEqual([t.ventas, t.contado, t.creditos, t.abonos, t.efectivo, t.transferencia], [3100, 1200, 300, 170, 1250, 120]);
  assert.deepEqual(t.sinCobro, { dias: 2, monto: 1600, desde: "2026-12-03", hasta: "2026-12-04" }, "el libro se mandó a medio día del 3: lo fiado de un día sin su venta no dice cómo se cobró ese día");
  assert.equal(t.contado + t.creditos + t.sinCobro.monto, t.ventas); assert.equal(t.efectivo + t.transferencia, t.contado + t.abonos, "lo recibido es lo de contado más lo que abonaron");
  const hoja = hojaDeLaBodega(reporteDeLaBodega(evs, { desde: "2026-12-01", hasta: "2026-12-31", hoy: "2026-12-05" })), cobro = hoja.secciones.find(x => /cómo se cobró/.test(x.titulo));
  assert.deepEqual(cobro.tabla.columnas.map(x => x.t), ["Mes", "De contado", "A crédito", "Abonaron", "Efectivo recibido", "Transferencia recibida"]); assert.deepEqual(cobro.tabla.total.slice(1).map(x => x.dinero), [1200, 300, 170, 1250, 120]);
  assert.match(cobro.notas.join(" "), /De \$1,600 vendidos en 2 días \(del 3 al 4 dic 2026\) todavía no se sabe cómo se cobró: el libro de Excel no los trae completos\./);
  assert.equal(historiaDeLaBodega(evs, { desde: "2026-12-01", hasta: "2026-12-02", hoy: "2026-12-05" }).total.sinCobro, null);
  // Un día en que el libro anotó más a crédito que lo vendido: no se corrige ni sale contado negativo, se dice.
  const suyo = [ev("bod_mes_excel", "2026-12-03", { mes: "2026-11", hasta: "2026-11-16", dias: [{ dia: 16, fecha: "2026-11-16", ventas: 800, creditos: 1000, abonos: 0, transferencia: 300 }] })], raro = historiaDeLaBodega(suyo, { desde: "2026-11-01", hasta: "2026-11-30", hoy: "2026-12-05" });
  assert.match(hojaDeLaBodega(reporteDeLaBodega(suyo, { desde: "2026-11-01", hasta: "2026-11-30", hoy: "2026-12-05" })).secciones.find(x => /cómo se cobró/.test(x.titulo)).notas[0], /^De contado y a crédito suman \$200 más que lo vendido: así está anotado en el libro\./);
  assert.match(cobro.notas[0], /^De contado y a crédito suman lo vendido\. Efectivo/, "lo que falta es lo de los días sin decir cómo se cobraron, y se dice abajo");
  assert.deepEqual(noSuma(raro), { dif: 0, otro: -200 }); assert.deepEqual(noSuma(h), { dif: 0, otro: 0 });
  assert.equal(raro.total.contado, 0); assert.deepEqual(raro.avisos.filter(a => /crédito/.test(a.dice)), [{ mes: "2026-11", dice: "el 16 nov 2026 anotó más a crédito ($1,000) que lo vendido ($800); no se corrige." }]);
});

test("solo_con_los_libros_la_serie_trae_todo_y_lo_que_nadie_dice_no_es_cero", () => {
  const ev = eventosDeLosMeses([leerReporteMensual(libro({ viejo: true }), { nombre: "VENTAS_JUNIO_26.xlsx" })], { ...sello, eventos: [] }).eventos;
  const rep = reporteDeLaBodega(ev, { desde: "2026-06-01", hasta: "2026-06-30", hoy: "2026-12-21" }), h = rep.historia;
  assert.equal(h.total.ventas, 30000); assert.deepEqual(h.completos, ["2026-06"]); assert.equal(h.total.tickets, null, "el libro no dice tickets");
  assert.equal(rep.resultado.tickets, 0, "es historia: no entra al resultado de la bodega");
  assert.equal(h.productos[0].importe, null); assert.ok(h.productos[0].sinImporte && h.productos[0].precio == null, "sin importe no hay precio promedio");
  assert.equal(h.proveedores[0].saldoEnLibro, 4000);
  const hoja = hojaDeLaBodega(rep), sec = hoja.secciones.find(x => x.titulo === SECCIONES.historia);
  assert.equal(sec.tabla.total[2], "—"); assert.equal(sec.tabla.total[3].dinero, 30000);
  assert.equal(hoja.secciones[0].titulo, SECCIONES.historia, "sin ventas en la app, la serie va primero");
  assert.ok(hoja.secciones.some(x => /Proveedores, de todas las fuentes/.test(x.titulo)));
  // Un mes tomado a medias: sus días sí, sus productos (que sólo vienen por mes) no.
  const medio = historiaDeLaBodega(ev, { desde: "2026-06-10", hasta: "2026-06-19", hoy: "2026-12-21" });
  assert.equal(medio.total.ventas, 10000); assert.equal(medio.meses[0].completo, false); assert.deepEqual(medio.productos, []);
  assert.equal(historiaDeLaBodega(ev, { desde: "2026-01-01", hasta: "2026-01-31" }).meses.length, 0);
  assert.equal(excelDelPeriodo(ev, { desde: "2026-06-10", hasta: "2026-06-19" }).total.ventas, 10000);
});

test("ningun_modulo_de_dinero_del_rancho_ni_de_la_bodega_lee_los_libros_de_excel", () => {
  for (const f of ["resultado.js", "cierreMes.js", "pagos.js", "indirectos.js", "cuentaBodega.js", "bodega.js", "valuacionBodega.js", "nominaBodega.js", "caja.js", "ciclosDelRancho.js"]) {
    const t = fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8");
    assert.ok(!/reporteMensualBodega|diasDeExcel|mesesDeExcel|excelDelPeriodo|historiaBodega/.test(t), f);
  }
});

// 24 dic: el libro de un mes ya metido, vuelto a subir con una venta corregida, decía «ya está» y se quedaba la cifra de antes.
test("el_libro_de_un_mes_corregido_vale_y_la_version_vieja_no_lo_regresa", () => {
  const l = leerReporteMensual(libro(), { nombre: "VENTAS_JUNIO_26.xlsx" }), otro = structuredClone(l); otro.dias[3].ventas += 500; otro.total.ventas += 500;
  const a = eventosDeLosMeses([l], { ...sello, eventos: [] }).eventos, b = eventosDeLosMeses([otro], { ...sello, cuando: "2026-12-24T18:00:00.000Z", eventos: a }); assert.equal(b.eventos.length, 1); assert.notEqual(b.eventos[0].id, a[0].id); assert.deepEqual(b.corregidos, ["2026-06"]);
  const todos = [...a, ...b.eventos]; assert.equal(mesesDeExcel(todos).length, 1); assert.equal(mesesDeExcel(todos)[0].total.ventas, l.total.ventas + 500);
  for (const x of [l, otro]) { const r = eventosDeLosMeses([x], { ...sello, eventos: todos }); assert.deepEqual([r.eventos.length, r.yaEstan], [0, ["2026-06"]]); }
  assert.equal(eventosDeLosMeses([otro], { ...sello, eventos: a }).eventos[0].id, b.eventos[0].id, "en dos teléfonos es el mismo");
});
