// Productos, clientes, proveedores e importes INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  guardarProducto, ponerPrecio, guardarCliente, guardarProveedor, registrarCompra, prepararVenta, cobrar, retirar, registrarGasto,
  ajustarExistencia, recibirDelRancho, cancelarVenta, contarExistencia, pagarAProveedor,
} from "./bodega.js";
import { resultadoDeLaBodega, decirCostoDelRancho, cuentaConElRancho } from "./cuentaBodega.js";
import { renglonesDeVentas, agruparVentas, reporteDeLaBodega, hojaDeLaBodega, SECCIONES } from "./reporteBodega.js";

function mes() {
  let evs = [], n = 0;
  const sello = (fecha, hora = "10:00") => ({ eventos: evs, quien: { id: "u1", nombre: "Cajera de prueba" }, cuando: `${fecha}T${hora}:${String(n++ % 60).padStart(2, "0")}.000Z`, fecha, azar: 0.1 + (n % 80) / 100 });
  const mete = (r) => { assert.ok(r.ok, r.dice); evs = [...evs, r.evento]; return r.evento; };
  const chile = mete(guardarProducto({ ...sello("2026-12-01"), nombre: "Chile guajillo", categoria: "Chiles", clase: "terceros" })).datos.productoId;
  const ajo = mete(guardarProducto({ ...sello("2026-12-01"), nombre: "Ajo del 8", categoria: "Ajo", clase: "rancho", grupo: "Ajo", variante: "#8" })).datos.productoId;
  mete(ponerPrecio({ ...sello("2026-12-01"), productoId: chile, precio: 120 }));
  mete(ponerPrecio({ ...sello("2026-12-01"), productoId: ajo, precio: 77 }));
  const prov = mete(guardarProveedor({ ...sello("2026-12-01"), nombre: "Proveedor de chiles" })).datos.proveedorId;
  const cli = mete(guardarCliente({ ...sello("2026-12-01"), nombre: "Cliente de prueba" })).datos.clienteId;
  const vende = (fecha, formaPago, renglones, extra = {}) => mete(prepararVenta({ ...sello(fecha, "12:00"), formaPago, aparato: "pc", renglones, ...extra }));
  mete(registrarCompra({ ...sello("2026-12-02"), proveedorId: prov, pago: "credito", renglones: [{ productoId: chile, kilos: 50, precio: 80 }] }));
  mete(recibirDelRancho({ ...sello("2026-12-02"), productoId: ajo, kilos: 100 }));
  vende("2026-12-03", "efectivo", [{ productoId: chile, kilos: 10 }, { productoId: ajo, kilos: 20 }]);
  vende("2026-12-03", "transferencia", [{ productoId: ajo, kilos: 10 }]);
  vende("2026-12-04", "credito", [{ productoId: ajo, kilos: 10 }, { productoId: chile, kilos: 5 }], { clienteId: cli });
  const mala = vende("2026-12-04", "efectivo", [{ productoId: chile, kilos: 1 }]);
  mete(cancelarVenta(mala, { motivo: "se capturó dos veces", quien: { id: "u1", nombre: "Cajera de prueba" }, cuando: "2026-12-04T13:00:00.000Z" }));
  mete(retirar({ ...sello("2026-12-05"), monto: 1000, destino: "rancho" }));
  mete(registrarGasto({ ...sello("2026-12-06"), categoria: "Renta", monto: 300, origen: "transferencia" }));
  mete(registrarGasto({ ...sello("2026-12-06"), categoria: "Lonches", monto: 50, origen: "caja" }));
  mete(ajustarExistencia({ ...sello("2026-12-07"), productoId: chile, kilos: 2, causa: "merma", nota: "se mojó" }));
  mete(pagarAProveedor({ ...sello("2026-12-08"), proveedorId: prov, monto: 1500, medio: "caja" }));
  // Después del periodo: un cobro y otra venta, que no deben moverle nada al reporte de la primera semana.
  mete(cobrar({ ...sello("2026-12-10"), clienteId: cli, monto: 1370, medio: "transferencia", hoy: "2026-12-10" }));
  vende("2026-12-11", "efectivo", [{ productoId: chile, kilos: 3 }]);
  return { get evs() { return evs; }, sello, mete, chile, ajo, prov, cli };
}

test("lo_vendido_en_el_reporte_de_la_bodega_es_lo_mismo_que_el_resultado_y_los_grupos_suman_exacto", () => {
  const b = mes(), periodo = { desde: "2026-12-01", hasta: "2026-12-08" };
  const r = resultadoDeLaBodega(b.evs, periodo), f = renglonesDeVentas(b.evs, periodo);
  const v = agruparVentas(f, { agrupar: ["clase", "producto"] });
  assert.equal(v.total.ventas, r.ventas, "la misma cuenta que «Cómo le fue»");
  assert.equal(v.total.tickets, 3, "la venta cancelada no cuenta");
  const ter = v.grupos.find(g => g.clave === "terceros");
  assert.equal(ter.costo, r.terceros.costo, "lo de terceros cuesta lo que costaba ese día");
  assert.equal(ter.deja, 15 * 120 - 15 * 80);
  assert.ok(v.cuadra);
  for (const dims of [["producto"], ["cliente", "dia"], ["forma"], ["mes", "grupo"], ["quien"], ["semana", "categoria", "producto"]]) {
    const g = agruparVentas(f, { agrupar: dims });
    assert.ok(g.cuadra, `agrupado por ${dims.join(" y ")} suma exacto`);
    assert.equal(g.total.ventas, r.ventas);
  }
  assert.equal(agruparVentas(f, { agrupar: ["grupo"] }).grupos.find(g => g.nombre === "Ajo").kilos, 40, "los calibres se juntan en su producto");
});

test("sin_costo_del_rancho_dicho_lo_que_dejo_el_ajo_no_se_sabe_y_no_es_cero", () => {
  const b = mes(), f = renglonesDeVentas(b.evs, { desde: "2026-12-01", hasta: "2026-12-08" });
  const ajo = agruparVentas(f, { agrupar: ["producto"] }).grupos.find(g => g.clave === b.ajo);
  assert.equal(ajo.deja, null); assert.equal(ajo.sinCosto, 40 * 77);
  b.mete(decirCostoDelRancho({ ...b.sello("2026-12-01"), categoria: "Ajo", costo: 30, desde: "2026-12-01", nota: "provisional de prueba" }));
  const conCosto = agruparVentas(renglonesDeVentas(b.evs, { desde: "2026-12-01", hasta: "2026-12-08" }), { agrupar: ["producto"] }).grupos.find(g => g.clave === b.ajo);
  assert.equal(conCosto.deja, 40 * 77 - 40 * 30);
  const sinVer = agruparVentas(renglonesDeVentas(b.evs, { desde: "2026-12-01", hasta: "2026-12-08", conCostoDelRancho: false }), { agrupar: ["producto"] }).grupos.find(g => g.clave === b.ajo);
  assert.equal(sinVer.deja, null, "a quien no ve el costo del rancho no se le dice");
  assert.equal(sinVer.oculto, 40 * 77);
});

test("lo_que_es_al_cierre_es_con_lo_registrado_hasta_el_ultimo_dia_del_periodo", () => {
  const b = mes(), rep = reporteDeLaBodega(b.evs, { desde: "2026-12-01", hasta: "2026-12-08", hoy: "2026-12-15" });
  assert.equal(rep.cobranza.debenTotal, 10 * 77 + 5 * 120, "el cobro del 10 todavía no había pasado");
  assert.equal(rep.cobranza.cobrado, 0);
  assert.equal(rep.compras.seDebeTotal, 4000 - 1500);
  assert.equal(rep.compras.total, 4000, "comprar es mercancía, no gasto");
  assert.equal(rep.existencias.filas.find(x => x.producto === "Chile guajillo").kilos, 50 - 15 - 2, "la venta del 11 no había pasado");
  assert.equal(rep.existencias.valorTerceros, 33 * 80);
  assert.equal(rep.rancho.saldo, cuentaConElRancho(b.evs.filter(e => e.fecha <= "2026-12-08"), { hasta: "2026-12-08" }).saldo);
  assert.equal(rep.clientes.filas.find(x => x.clave === b.cli).debe, 1370);
  const despues = reporteDeLaBodega(b.evs, { desde: "2026-12-09", hasta: "2026-12-15", hoy: "2026-12-15" });
  assert.equal(despues.cobranza.cobrado, 1370); assert.equal(despues.cobranza.debenTotal, 0);
  assert.ok(despues.clientes.filas.every(x => x.clave !== b.cli) && despues.clientes.soloDeben.length === 0);
});

test("el_efectivo_del_reporte_es_la_caja_sumada_en_el_periodo", () => {
  const b = mes(), k = reporteDeLaBodega(b.evs, { desde: "2026-12-01", hasta: "2026-12-08" }).caja;
  assert.equal(k.entra.ventas, 10 * 120 + 20 * 77, "la venta cancelada no entró");
  assert.equal(k.sale.gastos, 50, "la renta fue por transferencia: no salió de la caja");
  assert.equal(k.sale.pagos, 1500); assert.equal(k.sale.retiros.rancho, 1000);
  assert.equal(k.transferencias, 10 * 77);
  assert.equal(k.neto, 10 * 120 + 20 * 77 - 50 - 1500 - 1000);
});

test("la_hoja_de_la_bodega_trae_las_secciones_escogidas_y_no_ensena_el_costo_del_rancho_a_quien_no_lo_ve", () => {
  const b = mes();
  const todo = hojaDeLaBodega(reporteDeLaBodega(b.evs, { desde: "2026-12-01", hasta: "2026-12-08", nombrePeriodo: "Primera semana" }));
  assert.equal(todo.periodo, "Primera semana");
  for (const t of ["Cómo le fue a la bodega", "Lo vendido por producto", "Por cliente", "Por forma de pago", "Compras y proveedores", "Gastos", "El efectivo de la caja", "La cuenta con el rancho"])
    assert.ok(todo.secciones.some(s => s.titulo.startsWith(t)), `falta ${t}`);
  const formas = todo.secciones.find(s => s.titulo === "Por forma de pago");
  assert.match(formas.notas.join(" "), /1 venta cancelada.*se capturó dos veces/);
  const sinCosto = hojaDeLaBodega(reporteDeLaBodega(b.evs, { desde: "2026-12-01", hasta: "2026-12-08", conCostoDelRancho: false }));
  assert.ok(!sinCosto.secciones.some(s => s.titulo === "La cuenta con el rancho"));
  assert.ok(!JSON.stringify(sinCosto).includes("Lo que costó producirlo"));
  const poco = hojaDeLaBodega(reporteDeLaBodega(b.evs, { secciones: ["ventas"], agrupar: ["dia"], detalle: true }));
  assert.equal(poco.secciones.length, 1); assert.match(poco.secciones[0].titulo, /por día/);
  assert.ok(poco.secciones[0].tabla.filas.some(f => Array.isArray(f) && /Cliente de prueba · Ajo del 8/.test(f[0])), "con cada venta debajo de su día");
  assert.deepEqual(Object.keys(SECCIONES).length, 11);
});

test("una_merma_y_un_conteo_no_cambian_lo_vendido_y_el_producto_sin_contar_no_vale_cero", () => {
  const b = mes();
  const nuevo = b.mete(guardarProducto({ ...b.sello("2026-12-01"), nombre: "Chile de árbol", categoria: "Chiles", clase: "terceros" })).datos.productoId;
  const rep = reporteDeLaBodega(b.evs, { hasta: "2026-12-08" });
  const x = rep.existencias.filas.find(f => f.producto === "Chile de árbol");
  assert.equal(x.seSabe, false); assert.equal(x.valor, null);
  assert.ok(rep.existencias.sinContar >= 1);
  b.mete(contarExistencia({ ...b.sello("2026-12-08"), productoId: nuevo, kilos: 0 }));
  assert.equal(reporteDeLaBodega(b.evs, { hasta: "2026-12-08" }).existencias.filas.find(f => f.producto === "Chile de árbol").seSabe, true);
});

// Luis, 19 dic: el primer reporte de verdad salió con cero ventas y puras rayas: la bodega sigue vendiendo en el programa
// anterior. Lo de ese programa entra al reporte (aparte, sin sumarse a nada) y lo que no tiene nada va en una línea.
import { nuevoEvento } from "./eventos.js";
import { T_DIA_ANTES, T_HISTORICO } from "./bodega.js";
test("el_reporte_trae_lo_vendido_en_el_programa_anterior_en_la_serie_mes_por_mes_y_lo_vacio_en_una_linea", () => {
  const b = mes();
  const quien = { id: "u1", nombre: "Administración de prueba" }, ev = (tipo, fecha, datos, k) => b.mete({ ok: true, evento: nuevoEvento({ tipo, cuando: `${fecha}T15:00:0${k}.000Z`, fecha, quien, azar: 0.3 + k / 10, datos }) });
  ev(T_DIA_ANTES, "2026-11-28", { fecha: "2026-11-28", ventas: 1000, tickets: 4, clientes: [b.cli] }, 1);
  ev(T_DIA_ANTES, "2026-11-30", { fecha: "2026-11-30", ventas: 500.5, tickets: 2, clientes: [b.cli] }, 2);
  ev(T_DIA_ANTES, "2026-10-15", { fecha: "2026-10-15", ventas: 300, tickets: 1, clientes: [] }, 3);
  ev(T_HISTORICO, "2026-12-01", { mes: "2026-11", ventas: 1500.5, tickets: 6, gastos: 80, porForma: { efectivo: 1000, transferencia: 500.5 }, rancho: { kilos: 10, importe: 700 }, terceros: { kilos: 5, importe: 800.5 }, sinOrigen: 0,
    productos: [{ nombre: "Ajo de prueba", origen: "rancho", kilos: 10, importe: 700 }, { nombre: "Chile de prueba", origen: "terceros", kilos: 5, importe: 800.5 }] }, 4);
  const rep = reporteDeLaBodega(b.evs, { desde: "2026-11-01", hasta: "2026-11-30", nombrePeriodo: "Noviembre" });
  const hi = rep.historia, nov = hi.meses.find(y => y.mes === "2026-11");
  assert.equal(nov.dias, 2); assert.equal(nov.ventas, 1500.5); assert.equal(nov.tickets, 6); assert.deepEqual(nov.fuentes, ["programa"]);
  assert.deepEqual(hi.completos, ["2026-11"]); assert.equal(nov.gastos, 80, "noviembre entra completo: trae el resumen del mes del programa");
  assert.equal(nov.efectivo, 1000); assert.equal(hi.deQuien.rancho, 700); assert.equal(hi.productos.length, 2);
  assert.deepEqual(hi.clientes, [{ nombre: "Cliente de prueba", dias: 2 }]);
  const parte = reporteDeLaBodega(b.evs, { desde: "2026-11-20", hasta: "2026-12-08" }).historia;
  assert.equal(parte.meses.find(y => y.mes === "2026-11").ventas, 1500.5); assert.equal(parte.meses.find(y => y.mes === "2026-11").gastos, null, "un mes tomado a medias no lleva su resumen");
  assert.ok(!parte.productos.some(p => p.producto === "Ajo de prueba"));
  const h = hojaDeLaBodega(rep), t = h.secciones.map(s => s.titulo);
  assert.ok(t.includes("La bodega mes por mes") && t[0] === "La bodega mes por mes");
  assert.match(h.secciones[0].notas.join(" "), /es historia/);
  // En noviembre no hubo nada en la app: esas partes van en una sola sección de líneas, no como tablas de rayas.
  const vacio = h.secciones.find(s => s.titulo === "Sin movimientos en la app en el periodo");
  assert.ok(vacio && vacio.notas.some(n => n.startsWith("Lo vendido:")) && vacio.notas.some(n => n.startsWith("Gastos:")));
  assert.ok(!t.includes("Gastos") && !t.some(x => x.startsWith("Lo vendido por")));
  assert.match(h.notas.join(" "), /sale del programa anterior y de los libros/);
  // Con ventas en la app, las partes salen completas como siempre.
  const dic = hojaDeLaBodega(reporteDeLaBodega(b.evs, { desde: "2026-12-01", hasta: "2026-12-08" }));
  assert.ok(dic.secciones.some(s => s.titulo.startsWith("Lo vendido por producto")) && dic.secciones.some(s => s.titulo === "Gastos"));
});

// Luis, 20 dic: «Mes pasado» decía que nadie debía nada y que con el rancho estaban a mano, pero lo de antes se pasó el
// 19 de diciembre: antes de esa fecha la app no tiene los saldos.
import { T_NOTA_ANTERIOR, T_SALDO_RANCHO } from "./bodega.js";
test("antes_del_paso_del_programa_anterior_lo_que_se_debia_no_se_sabe_y_no_sale_en_cero", () => {
  const b = mes();
  const quien = { id: "u1", nombre: "Administración de prueba" }, ev = (tipo, datos, k) => b.mete({ ok: true, evento: nuevoEvento({ tipo, cuando: `2026-12-09T15:00:0${k}.000Z`, fecha: "2026-12-09", quien, azar: 0.5 + k / 10, datos }) });
  ev(T_NOTA_ANTERIOR, { clienteId: b.cli, cliente: "Cliente de prueba", folio: "A-1", fechaDeLaNota: "2026-11-20", total: 500, debe: 500, corte: "2026-12-09" }, 1);
  ev(T_SALDO_RANCHO, { saldo: -100, corte: "2026-12-09" }, 2);
  const antes = hojaDeLaBodega(reporteDeLaBodega(b.evs, { desde: "2026-11-01", hasta: "2026-11-30" }));
  const lineas = antes.secciones.find(s => s.titulo === "Sin movimientos en la app en el periodo").notas.join(" | ");
  for (const q of ["Lo que deben los clientes al 30 nov 2026: no se sabe", "Lo que se les debe a proveedores al 30 nov 2026: no se sabe", "La cuenta con el rancho al 30 nov 2026: no se sabe", "Existencias al 30 nov 2026: no se sabe"]) assert.ok(lineas.includes(q), q);
  assert.ok(!antes.secciones.some(s => /^Lo que deben al|^La cuenta con el rancho$/.test(s.titulo)));
  const despues = hojaDeLaBodega(reporteDeLaBodega(b.evs, { desde: "2026-12-01", hasta: "2026-12-09" }));
  assert.ok(despues.secciones.some(s => s.titulo === "Lo que deben al 9 dic 2026"), "desde el corte sí se sabe");
});
