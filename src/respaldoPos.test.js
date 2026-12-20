// Pasar los datos del programa anterior de la bodega. Datos INVENTADOS: ningún nombre ni importe real.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { esRespaldoDelPos, leerRespaldo, eventosDelRespaldo, origenesDe, historicoDeLaBodega } from "./respaldoPos.js";
import { avisoDeLoDeAntes, catalogoDeBodega, clientesDeBodega, proveedoresDeBodega, cuentasPorCobrar, saldosDeProveedores, cobrar, pagarAProveedor, ventasDe, precioEn, existenciasDeBodega, guardarProducto, contarExistencia, prepararVenta, registrarCompra, existenciaDe } from "./bodega.js";
import { resultadoDeLaBodega, cuentaConElRancho } from "./cuentaBodega.js";

const quien = { id: "u-prueba", nombre: "Administración de prueba", rol: "admin" };
const sello = { quien, cuando: "2026-12-20T18:00:00Z", fecha: "2026-12-20" };
function respaldo() {
  const prod = (id, name, category, price, active = true) => ({ id, name, category, price, unit: "KILO", active, notes: "", components: [] });
  const lote = (id, itemName, provider, qty) => ({ id, itemId: "inv-" + id, itemName, qtyInitial: qty, qtyRemaining: 0, unitCost: 10, provider, date: "2026-06-01" });
  const venta = (id, folio, fecha, cliente, items, paymentMethod, collectionStatus = "Pagado") => ({ id, folio, createdAt: fecha + "T15:00:00Z", customer: { name: cliente, phone: "" }, items, total: items.reduce((t, i) => t + i.total, 0), paymentMethod, collectionStatus });
  const it = (name, qty, price) => ({ productId: "x", qty, price, total: qty * price, productSnapshot: { name } });
  const mov = (id, saleId, itemName, usos) => ({ id, type: "Venta", saleId, itemName, qty: usos.reduce((t, u) => t + u.qty, 0), lotUsages: usos });
  return { app: "Programa de prueba", exportedAt: "2026-12-20T17:00:00Z", data: {
    products: [prod("p6", "BULBO #8", "AJOS", 70), prod("p7", "BULBO # 10", "AJOS", 75), prod("p1", "AJO UNO", "AJOS", 80), prod("p2", "CHILE DOS", "CHILES SECOS", 150), prod("p3", "FRIJOL TRES", "FRIJOL", 20), prod("p4", "Nuevo producto", "General", 0, false), prod("p5", "COSA VIEJA", "General", 5, false)],
    customers: [{ id: "c0", name: "PUBLICO GENERAL", phone: "", active: true }, { id: "c1", name: "Cliente Inventado Uno", phone: "5550000001", active: true }, { id: "c2", name: "Cliente Inventado Dos", phone: "", active: true }, { id: "c3", name: "Cliente Archivado", phone: "", active: true, archivedAt: "2026-08-01T00:00:00Z" }],
    suppliers: [{ id: "s1", name: "BODEGA RANCHO", phone: "", notes: "", active: true }, { id: "s2", name: "RANCHEROS", phone: "", notes: "AJOS", active: true }, { id: "s3", name: "Proveedor Inventado", phone: "", notes: "", active: true }],
    inventoryLots: [lote("l1", "AJO UNO", "BODEGA RANCHO", 100), lote("l2", "AJO UNO", "RANCHEROS", 50), lote("l3", "CHILE DOS", "Proveedor Inventado", 30), lote("l4", "FRIJOL TRES", "RANCHO", 200)],
    sales: [
      venta("v1", 1, "2026-06-10", "PUBLICO GENERAL", [it("AJO UNO", 10, 80)], "Efectivo"),
      venta("v2", 2, "2026-06-11", "Cliente Inventado Uno", [it("AJO UNO", 20, 78), it("CHILE DOS", 2, 150)], "Credito", "Credito"),
      venta("v3", 3, "2026-07-02", "Cliente Inventado Dos", [it("FRIJOL TRES", 50, 20)], "Transferencia"),
      venta("v4", 4, "2026-07-03", "Cliente Inventado Dos", [it("CHILE DOS", 1, 150)], "Pendiente", "Pendiente"),
      venta("v5", 5, "2026-07-04", "PUBLICO GENERAL", [it("CHILE DOS", 1, 150)], "Pendiente", "Pendiente"),
    ],
    debtPayments: [{ id: "a1", targetSaleId: "v2", amount: 860, paymentMethod: "Efectivo" }],
    inventoryMovements: [
      mov("m1", "v1", "AJO UNO", [{ lotId: "l1", qty: 10 }]),
      mov("m2", "v2", "AJO UNO", [{ lotId: "l1", qty: 15 }, { lotId: "l2", qty: 5 }]), mov("m3", "v2", "CHILE DOS", [{ lotId: "l3", qty: 2 }]),
      mov("m4", "v3", "FRIJOL TRES", [{ lotId: "l4", qty: 50 }]), mov("m5", "v4", "CHILE DOS", [{ lotId: "l3", qty: 1 }]),
      { ...mov("m6", "v1", "AJO UNO", [{ lotId: "l1", qty: 99 }]), reverseOf: "m0" },
    ],
    supplierPurchases: [{ supplierName: "BODEGA RANCHO", amount: 5000 }, { supplierName: "RANCHEROS", amount: 3000 }, { supplierName: "Proveedor Inventado", amount: 900 }],
    supplierPayments: [{ supplierName: "BODEGA RANCHO", amount: 6000, paymentMethod: "Transferencia" }, { supplierName: "BODEGA RANCHO", amount: 500, paymentMethod: "Efectivo" }, { supplierName: "RANCHEROS", amount: 1000, paymentMethod: "Efectivo" }, { supplierName: "Proveedor Inventado", amount: 1000, paymentMethod: "Efectivo" }],
    expenses: [{ date: "2026-06-15", amount: 300, category: "Otro" }],
    inventoryItems: [{ id: "i1", name: "AJO UNO", unitCost: 60 }, { id: "i2", name: "CHILE DOS", unitCost: 110 }, { id: "i3", name: "FRIJOL TRES", unitCost: 15 }],
    users: [{ id: "u", name: "ALGUIEN", passwordHash: "no-se-lee", passwordSalt: "no-se-lee" }],
  } };
}

test("se_reconoce_el_respaldo_y_no_cualquier_archivo", () => {
  assert.equal(esRespaldoDelPos(respaldo()), true);
  assert.equal(esRespaldoDelPos({ data: { ventas: [] } }), false);
  assert.equal(leerRespaldo({}).ok, false);
});

test("se_propone_como_rancho_al_que_se_llama_asi_y_rancheros_no_lo_es", () => {
  const o = origenesDe(respaldo());
  assert.deepEqual(o.filter(x => x.propuesto).map(x => x.nombre).sort(), ["BODEGA RANCHO", "RANCHO"]);
  assert.equal(o.find(x => x.nombre === "RANCHEROS").propuesto, false);
});

test("un_producto_que_llego_del_rancho_y_de_terceros_se_vuelve_dos_y_los_de_prueba_no_pasan", () => {
  const r = leerRespaldo(respaldo());
  assert.deepEqual(r.productos.map(p => [p.nombre, p.clase]), [["BULBO #8", "terceros"], ["BULBO # 10", "terceros"], ["AJO UNO", "rancho"], ["AJO UNO (comprado)", "terceros"], ["CHILE DOS", "terceros"], ["FRIJOL TRES", "rancho"], ["COSA VIEJA", "terceros"]]);
  assert.deepEqual(r.productos.slice(0, 2).map(p => [p.grupo, p.variante]), [["BULBO", "#8"], ["BULBO", "#10"]], "el número de calibre sale del nombre: «X #8» es el calibre #8 de X");
  assert.equal(r.productos.find(p => p.nombre === "COSA VIEJA").sinEntradas, true);
  assert.equal(r.productos.some(p => /nuevo producto/i.test(p.nombre)), false);
});

test("lo_que_debe_cada_cliente_sale_nota_por_nota_con_sus_abonos_y_el_general_no_es_cliente", () => {
  const r = leerRespaldo(respaldo());
  assert.deepEqual(r.clientes.map(c => c.nombre), ["Cliente Inventado Uno", "Cliente Inventado Dos", "Cliente Archivado"]);
  assert.equal(r.clientes.find(c => c.nombre === "Cliente Archivado").activo, false);
  assert.deepEqual(r.notas.map(n => [n.cliente, n.folio, n.debe]), [["Cliente Inventado Uno", 2, 1000], ["Cliente Inventado Dos", 4, 150]]);
  assert.match(r.avisos.join(" "), /nota 5 .*no dice de qué cliente/);
  assert.equal(r.totales.debenClientes, 1150);
});

test("el_rancho_no_es_proveedor_y_lo_pagado_de_mas_a_uno_no_se_vuelve_saldo", () => {
  const r = leerRespaldo(respaldo());
  assert.deepEqual(r.proveedores.map(p => p.nombre), ["RANCHEROS", "Proveedor Inventado"]);
  assert.deepEqual(r.saldos, [{ proveedorClave: "rancheros", proveedor: "RANCHEROS", debe: 2000 }]);
  assert.match(r.avisos.join(" "), /Proveedor Inventado.*100 de más/);
  assert.deepEqual(r.cuentaRancho, { leCompro: 5000, leAbono: 6500, porMedio: { transferencia: 6000, efectivo: 500 }, saldo: -1500 });
});

test("lo_vendido_de_antes_dice_de_quien_era_por_el_lote_del_que_salio", () => {
  const r = leerRespaldo(respaldo()), [jun, jul] = r.historico;
  assert.equal(jun.mes, "2026-06");
  assert.deepEqual(jun.rancho, { kilos: 25, importe: 10 * 80 + 15 * 78 });
  assert.deepEqual(jun.terceros, { kilos: 7, importe: 5 * 78 + 2 * 150 });
  assert.equal(jun.ventas, 800 + 1860); assert.equal(jun.sinOrigen, 0); assert.equal(jun.gastos, 300);
  assert.deepEqual(jul.rancho, { kilos: 50, importe: 1000 });
  assert.equal(jul.sinOrigen, 150, "la venta sin movimiento de inventario no se le pega a ninguno: se dice");
  assert.equal(r.totales.delRancho, 2970); assert.equal(r.totales.kilosDelRancho, 75);
  // Si la persona dice que el rancho es otro, cambia de quién era.
  const otro = leerRespaldo(respaldo(), { ranchos: ["RANCHEROS"] });
  assert.equal(otro.totales.delRancho, 5 * 78);
  assert.deepEqual(otro.proveedores.map(p => p.nombre), ["BODEGA RANCHO", "Proveedor Inventado"]);
});

test("pasar_los_datos_deja_catalogo_clientes_saldos_e_historico_y_nada_de_eso_es_venta_ni_compra", () => {
  const r = leerRespaldo(respaldo()), x = eventosDelRespaldo(r, { ...sello, corte: "2026-12-20" });
  assert.equal(x.ok, true);
  const evs = x.eventos;
  assert.deepEqual(catalogoDeBodega(evs).map(p => [p.nombre, p.clase]), [["AJO UNO", "rancho"], ["AJO UNO (comprado)", "terceros"], ["BULBO # 10", "terceros"], ["BULBO #8", "terceros"], ["CHILE DOS", "terceros"], ["FRIJOL TRES", "rancho"]], "lo inactivo no pasa");
  assert.equal(precioEn(evs, catalogoDeBodega(evs)[0].id, "2026-12-20").precio, 80);
  assert.deepEqual(clientesDeBodega(evs).map(c => c.nombre).sort(), ["Cliente Inventado Dos", "Cliente Inventado Uno"], "el archivado sin deuda no pasa");
  assert.deepEqual(proveedoresDeBodega(evs).map(p => p.nombre).sort(), ["Proveedor Inventado", "RANCHEROS"]);
  assert.deepEqual(cuentasPorCobrar(evs, "2026-12-21").map(c => [c.cliente, c.debe, c.notas.length]), [["Cliente Inventado Uno", 1000, 1], ["Cliente Inventado Dos", 150, 1]]);
  assert.deepEqual(saldosDeProveedores(evs, "2026-12-21").map(s => [s.proveedor, s.debe]), [["RANCHEROS", 2000]]);
  assert.equal(ventasDe(evs).length, 0);
  const res = resultadoDeLaBodega(evs, { desde: "2026-01-01", hasta: "2026-12-31", conCostoDelRancho: true });
  assert.equal(res.terceros.ventas + res.rancho.ventas, 0, "lo de antes no entra al resultado de hoy");
  assert.equal(res.propia, 0);
  const cta = cuentaConElRancho(evs);
  assert.equal(cta.saldo, -1500, "la cuenta con el rancho arranca con el saldo del programa: lo que le compró menos lo que le abonó");
  assert.equal(cta.por.inicial, -1500); assert.equal(cta.movimientos.length, 1);
  const sinCuenta = eventosDelRespaldo(r, { ...sello, partes: ["catalogo", "clientes", "proveedores", "notas", "saldos", "historico"], corte: "2026-12-20" });
  assert.equal(cuentaConElRancho(sinCuenta.eventos).saldo, 0, "desmarcada, la cuenta empieza de cero");
  const ajo = catalogoDeBodega(evs).filter(p => p.grupo === "AJO UNO");
  assert.deepEqual(ajo.map(p => [p.clase, p.enTicket, p.variante]), [["rancho", "AJO UNO", ""], ["terceros", "AJO UNO", ""]], "los dos dueños del mismo producto se venden como uno");
  assert.ok(existenciasDeBodega(evs, "2026-12-21").every(e => !e.seSabe), "las existencias no se copian: se cuentan");
  assert.equal(historicoDeLaBodega(evs).length, 2);
  assert.doesNotMatch(JSON.stringify(evs), /no-se-lee|ALGUIEN/, "del usuario del programa no se lee nada");
  assert.doesNotMatch(JSON.stringify(historicoDeLaBodega(evs)), /Cliente Inventado/, "el histórico no lleva nombres de clientes");
});

test("lo_que_ya_se_debia_se_cobra_y_se_paga_como_cualquier_nota", () => {
  const r = leerRespaldo(respaldo()); let evs = eventosDelRespaldo(r, { ...sello, corte: "2026-12-20" }).eventos;
  const uno = clientesDeBodega(evs).find(c => c.nombre === "Cliente Inventado Uno");
  const c = cobrar({ eventos: evs, clienteId: uno.id, monto: 400, medio: "efectivo", hoy: "2026-12-21", quien, cuando: "2026-12-21T16:00:00Z", fecha: "2026-12-21" });
  assert.equal(c.ok, true); evs = [...evs, c.evento];
  assert.equal(cuentasPorCobrar(evs, "2026-12-21").find(x => x.clienteId === uno.id).debe, 600);
  const pv = proveedoresDeBodega(evs).find(p => p.nombre === "RANCHEROS");
  assert.equal(pagarAProveedor({ eventos: evs, proveedorId: pv.id, monto: 2500, medio: "caja", quien, cuando: "2026-12-21T16:05:00Z", fecha: "2026-12-21" }).ok, false, "no se paga más de lo que se debe");
  const p = pagarAProveedor({ eventos: evs, proveedorId: pv.id, monto: 2000, medio: "caja", quien, cuando: "2026-12-21T16:06:00Z", fecha: "2026-12-21" });
  assert.equal(p.ok, true); assert.equal(saldosDeProveedores([...evs, p.evento]).length, 0);
});

test("pasarlo_dos_veces_o_con_algo_ya_dado_de_alta_no_duplica_nada", () => {
  const r = leerRespaldo(respaldo());
  const ya = guardarProducto({ eventos: [], nombre: "Chile dos", categoria: "Chiles", clase: "terceros", quien, cuando: "2026-12-19T10:00:00Z", fecha: "2026-12-19", azar: 0.4 }).evento;
  const uno = eventosDelRespaldo(r, { ...sello, eventos: [ya], corte: "2026-12-20" });
  assert.equal(catalogoDeBodega([ya, ...uno.eventos]).filter(p => /chile dos/i.test(p.nombre)).length, 1, "el que ya existía con ese nombre se respeta");
  const dos = eventosDelRespaldo(r, { ...sello, eventos: [ya, ...uno.eventos], corte: "2026-12-20" });
  assert.equal(dos.eventos.length, 0);
  assert.equal(eventosDelRespaldo(r, { ...sello, corte: "" }).ok, false, "sin fecha de corte no se pasa nada");
  const solo = eventosDelRespaldo(r, { ...sello, partes: ["notas"], corte: "2026-12-20" });
  assert.deepEqual([...new Set(solo.eventos.map(e => e.tipo))].sort(), ["bod_cliente", "bod_corte_anterior", "bod_nota_anterior"], "pasar sólo lo que deben da de alta a quien debe, con la foto de ese día");
});

test("los_nombres_viven_en_los_datos_y_ningun_modulo_de_dinero_del_rancho_lee_esto", () => {
  const codigo = fs.readFileSync(new URL("./respaldoPos.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codigo, /fetch\(|localStorage/);
  for (const f of ["resultado.js", "cierreMes.js", "pagos.js", "caja.js", "indirectos.js", "socios.js", "cuentaSocios.js", "movimientos.js", "costoRaya.js", "conciliacion.js", "periodos.js"])
    assert.doesNotMatch(fs.readFileSync(new URL("./" + f, import.meta.url), "utf8"), /respaldoPos|bod_historico|bod_nota_anterior|bod_saldo_proveedor/, f);
});

test("lo_comprado_a_terceros_arranca_con_el_costo_que_tenia_y_la_primera_compra_lo_promedia", () => {
  const r = leerRespaldo(respaldo()); let evs = eventosDelRespaldo(r, { ...sello, corte: "2026-12-20" }).eventos;
  const cat = catalogoDeBodega(evs), chile = cat.find(p => p.nombre === "CHILE DOS"), ajoR = cat.find(p => p.nombre === "AJO UNO"), ajoC = cat.find(p => p.nombre === "AJO UNO (comprado)");
  assert.equal(chile.costoInicial, 110); assert.equal(ajoC.costoInicial, 60); assert.equal(ajoR.costoInicial, null, "lo del rancho no lleva costo de la bodega");
  const mete = (x) => { assert.ok(x.ok, x.dice); evs = [...evs, x.evento]; return x.evento; };
  const en = (f, h) => ({ eventos: evs, quien, cuando: `${f}T${h}:00Z`, fecha: f });
  mete(contarExistencia({ ...en("2026-12-21", "15:00"), productoId: chile.id, kilos: 10 }));
  assert.deepEqual([existenciaDe(evs, chile.id, "2026-12-21").costo, existenciaDe(evs, chile.id, "2026-12-21").costoDeArranque], [110, true]);
  mete(prepararVenta({ ...en("2026-12-21", "16:00"), renglones: [{ productoId: chile.id, kilos: 4 }], formaPago: "efectivo" }));
  const res = resultadoDeLaBodega(evs, { desde: "2026-12-21", hasta: "2026-12-21" });
  assert.equal(res.terceros.costo, 440); assert.equal(res.terceros.completo, true, "ya no dice «no se sabe» después del conteo inicial");
  const pv = proveedoresDeBodega(evs).find(p => p.nombre === "RANCHEROS");
  mete(registrarCompra({ ...en("2026-12-22", "15:00"), proveedorId: pv.id, pago: "caja", renglones: [{ productoId: chile.id, kilos: 6, precio: 130 }] }));
  assert.deepEqual([existenciaDe(evs, chile.id, "2026-12-22").costo, existenciaDe(evs, chile.id, "2026-12-22").costoDeArranque], [120, false]);
  const cambiado = guardarProducto({ ...en("2026-12-23", "15:00"), productoId: chile.id, nombre: "CHILE DOS", categoria: "Chiles de prueba", clase: "terceros" });
  assert.equal(catalogoDeBodega([...evs, cambiado.evento]).find(p => p.id === chile.id).costoInicial, 110, "cambiarle la categoría no le borra el costo de arranque");
});

// ── Lo que compraba cada cliente (14 dic) ───────────────────────────────────
import { clientesParaVender, loDeSiempre, masVendidos, historiaDeClientes, FRECUENTE_DESDE } from "./bodega.js";
function respaldoConFrecuente() {
  const r = respaldo(), it = (name, qty, price) => ({ productId: "x", qty, price, total: qty * price, productSnapshot: { name } });
  ["2026-11-20", "2026-11-28", "2026-12-05", "2026-12-12", "2026-12-19"].forEach((f, i) => r.data.sales.push({ id: "vf" + i, folio: 100 + i, createdAt: f + "T15:00:00Z", customer: { name: "Cliente Inventado Dos", phone: "" }, items: [it("AJO UNO", 30, 76 + i)], total: 30 * (76 + i), paymentMethod: "Transferencia", collectionStatus: "Pagado" }));
  r.data.sales.push({ id: "vg", folio: 200, createdAt: "2026-12-19T16:00:00Z", customer: { name: "PUBLICO GENERAL", phone: "" }, items: [it("CHILE DOS", 1, 150)], total: 150, paymentMethod: "Efectivo", collectionStatus: "Pagado" });
  return r;
}
test("del_respaldo_sale_que_compraba_cada_cliente_cuantas_veces_y_a_que_precio_la_ultima_vez", () => {
  const r = leerRespaldo(respaldoConFrecuente()), dos = r.historia.find(h => h.cliente === "Cliente Inventado Dos");
  assert.equal(dos.tickets, 7); assert.equal(dos.ultimos90, 5); assert.equal(dos.ultima, "2026-12-19"); assert.equal(dos.primera, "2026-07-02");
  assert.equal(dos.forma, "transferencia");
  assert.deepEqual(dos.productos.map(p => [p.nombre, p.veces, p.precio]), [["AJO UNO", 5, 80], ["FRIJOL TRES", 1, 20], ["CHILE DOS", 1, 150]], "el precio es el de la última vez");
  assert.ok(!r.historia.some(h => /GENERAL/i.test(h.cliente)), "el cliente general no tiene historia");
});
test("desde_el_primer_dia_se_sabe_quien_es_frecuente_y_que_suele_llevar_y_con_el_tiempo_lo_de_antes_deja_de_contar", () => {
  const r = leerRespaldo(respaldoConFrecuente()), evs = eventosDelRespaldo(r, { ...sello, corte: "2026-12-20" }).eventos;
  assert.equal(historiaDeClientes(evs).size, 2);
  const lista = clientesParaVender(evs, "2026-12-21");
  assert.deepEqual(lista.map(c => [c.nombre, c.veces, c.frecuente]), [["Cliente Inventado Dos", 5, true], ["Cliente Inventado Uno", 0, false]], "el que más compra va primero");
  assert.ok(FRECUENTE_DESDE <= 5);
  assert.deepEqual(lista[0].suele, ["AJO UNO", "FRIJOL TRES", "CHILE DOS"]); assert.equal(lista[0].ultima, "2026-12-19");
  const cat = catalogoDeBodega(evs), nombres = loDeSiempre(evs, lista[0].id, "2026-12-21").map(id => cat.find(p => p.id === id).nombre);
  assert.deepEqual(nombres, ["AJO UNO", "AJO UNO (comprado)", "FRIJOL TRES", "CHILE DOS"], "lo que suele llevar, por el nombre del ticket (los dos dueños del mismo producto)");
  assert.equal(clientesParaVender(evs, "2027-06-01")[0].veces, 0, "seis meses después lo del programa anterior ya no lo hace frecuente");
  assert.equal(ventasDe(evs).length, 0, "la historia no es una venta");
  const res = resultadoDeLaBodega(evs, { desde: "2026-01-01", hasta: "2026-12-31", conCostoDelRancho: true });
  assert.equal(res.terceros.ventas + res.rancho.ventas, 0, "ni entra al resultado");
});
test("sin_ventas_aqui_los_botones_se_acomodan_por_lo_vendido_en_los_ultimos_meses_del_programa_anterior", () => {
  const r = leerRespaldo(respaldoConFrecuente()), evs = eventosDelRespaldo(r, { ...sello, corte: "2026-12-20" }).eventos, cat = catalogoDeBodega(evs);
  const k = masVendidos(evs, "2026-12-21"), nombre = (id) => cat.find(p => p.id === id).nombre;
  assert.deepEqual([...k.entries()].map(([id, kg]) => [nombre(id), kg]).sort((a, b) => b[1] - a[1]), [], "esas ventas no traen de qué lote salieron: sin origen no se le carga a ningún artículo");
  const viejo = eventosDelRespaldo(leerRespaldo(respaldo()), { ...sello, corte: "2026-12-20" }).eventos, c2 = catalogoDeBodega(viejo);
  assert.deepEqual([...masVendidos(viejo, "2026-12-21").entries()].map(([id, kg]) => [c2.find(p => p.id === id).nombre, kg]).sort((a, b) => b[1] - a[1]), [["FRIJOL TRES", 50], ["AJO UNO", 25], ["AJO UNO (comprado)", 5], ["CHILE DOS", 3]]);
});
test("pasar_otra_vez_el_respaldo_agrega_solo_la_historia_que_faltaba", () => {
  const r = leerRespaldo(respaldoConFrecuente()), sinHistoria = eventosDelRespaldo(r, { ...sello, partes: ["catalogo", "clientes", "proveedores", "notas", "saldos", "cuentaRancho", "historico"], corte: "2026-12-20" }).eventos;
  const otra = eventosDelRespaldo(r, { ...sello, eventos: sinHistoria, corte: "2026-12-20" });
  assert.deepEqual(Object.keys(otra.hecho).sort(), ["dias", "historia"]); assert.equal(otra.hecho.historia, 2);
  assert.ok(otra.eventos.every(e => ["bod_cliente_antes", "bod_dia_antes"].includes(e.tipo)), "sólo lo que faltaba: la historia y lo de cada día");
  const tercera = eventosDelRespaldo(r, { ...sello, eventos: [...sinHistoria, ...otra.eventos], corte: "2026-12-20" });
  assert.equal(tercera.eventos.length, 0, "y pasarla dos veces no la duplica");
  // Un respaldo MÁS NUEVO pone al día lo que compraba cada quien (vale el más nuevo).
  const nuevo = respaldoConFrecuente(); nuevo.exportedAt = "2026-12-27T17:00:00Z";
  nuevo.data.sales.push({ id: "vh", folio: 300, createdAt: "2026-12-26T15:00:00Z", customer: { name: "Cliente Inventado Dos", phone: "" }, items: [{ productId: "x", qty: 5, price: 81, total: 405, productSnapshot: { name: "AJO UNO" } }], total: 405, paymentMethod: "Efectivo", collectionStatus: "Pagado" });
  const todo = [...sinHistoria, ...otra.eventos], mas = eventosDelRespaldo(leerRespaldo(nuevo), { ...sello, eventos: todo, partes: ["historia"], corte: "2026-12-27" });
  assert.equal(mas.hecho.historia, 2);
  const dos = clientesParaVender([...todo, ...mas.eventos], "2026-12-28").find(c => c.nombre === "Cliente Inventado Dos");
  assert.equal(dos.ultima, "2026-12-26"); assert.equal(dos.compras, 8);
});

test("del_respaldo_sale_lo_vendido_cada_dia_y_quien_vino_sin_el_dia_a_medias_del_respaldo", () => {
  const r = leerRespaldo(respaldoConFrecuente());
  const d = r.dias.find(x => x.fecha === "2026-12-12");
  assert.ok(d, "un día completo pasa"); assert.equal(d.tickets, 1);
  assert.deepEqual(d.clientes, [r.clientes.find(c => c.nombre === "Cliente Inventado Dos").clave]);
  assert.ok(r.dias.every(x => !r.hasta || x.fecha < r.hasta), "el día del respaldo puede ir a medias: no pasa");
  const dia19 = r.dias.find(x => x.fecha === "2026-12-19");
  if (dia19) assert.equal(dia19.clientes.length, 1, "el público general cuenta en la venta, no como cliente");
  const x = eventosDelRespaldo(r, { eventos: [], partes: ["clientes", "dias"], corte: "2026-12-20", quien: { id: "u", nombre: "u" }, cuando: "2026-12-20T10:00:00Z", fecha: "2026-12-20" });
  const ev = x.eventos.filter(e => e.tipo === "bod_dia_antes");
  assert.equal(ev.length, r.dias.length);
  assert.ok(ev.every(e => e.datos.clientes.every(c => c.startsWith("bcant-"))), "los clientes van con su identificador de aquí");
  const otra = eventosDelRespaldo(r, { eventos: x.eventos, partes: ["clientes", "dias"], corte: "2026-12-20", quien: { id: "u", nombre: "u" }, cuando: "2026-12-21T10:00:00Z", fecha: "2026-12-21" });
  assert.equal(otra.eventos.filter(e => e.tipo === "bod_dia_antes").length, 0, "pasarlo otra vez no repite los días");
});

// Luis, 20 dic («tiene errores»): lo de antes se pasó tres veces (14, 15 y 19 dic) y cada vez sólo entraba lo nuevo. Una
// nota que se pagó allá entre un paso y otro seguía debiéndose aquí, una que bajó seguía con lo de antes, el proveedor ya
// pagado seguía saliendo y el mes a medias se quedaba a medias.
test("pasar_un_respaldo_mas_nuevo_pone_al_dia_lo_que_se_debe_y_el_mes_que_iba_a_medias", () => {
  const r1 = leerRespaldo(respaldo());
  let evs = eventosDelRespaldo(r1, { ...sello, corte: "2026-12-20" }).eventos;
  assert.equal(historicoDeLaBodega(evs).find(m => m.mes === "2026-07").ventas, 1300);
  const nuevo = respaldo(); nuevo.exportedAt = "2026-12-23T17:00:00Z";
  nuevo.data.debtPayments.push({ id: "a2", targetSaleId: "v2", amount: 1000, paymentMethod: "Efectivo" });      // la nota de Uno se pagó allá
  nuevo.data.debtPayments.push({ id: "a3", targetSaleId: "v4", amount: 50, paymentMethod: "Efectivo" });        // la de Dos bajó
  nuevo.data.supplierPayments.push({ supplierName: "RANCHEROS", amount: 2000, paymentMethod: "Efectivo" });       // a RANCHEROS ya no se le debe
  nuevo.data.sales.push({ id: "v7", folio: 7, createdAt: "2026-07-20T15:00:00Z", customer: { name: "Cliente Inventado Dos", phone: "" }, items: [{ productId: "x", qty: 1, price: 150, total: 150, productSnapshot: { name: "CHILE DOS" } }], total: 150, paymentMethod: "Credito", collectionStatus: "Credito" });
  nuevo.data.inventoryMovements.push({ id: "m7", type: "Venta", saleId: "v7", itemName: "CHILE DOS", qty: 1, lotUsages: [{ lotId: "l3", qty: 1 }] });
  const r2 = leerRespaldo(nuevo);
  assert.notEqual(r2.hasta, r1.hasta);
  const x = eventosDelRespaldo(r2, { ...sello, eventos: evs, corte: "2026-12-23" });
  assert.ok(x.ok, x.dice); evs = [...evs, ...x.eventos];
  assert.deepEqual(cuentasPorCobrar(evs, "2026-12-24").map(c => [c.cliente, c.debe, c.notas.length]), [["Cliente Inventado Dos", 250, 2]], "Uno ya no debe; a Dos le bajó una nota y tiene otra nueva");
  assert.deepEqual(saldosDeProveedores(evs, "2026-12-24"), [], "al proveedor ya pagado allá no se le debe aquí");
  assert.equal(historicoDeLaBodega(evs).find(m => m.mes === "2026-07").ventas, 1450, "el mes vale lo del respaldo más nuevo (trae la venta que le faltaba)");
});

test("sin_la_foto_de_cada_paso_la_app_avisa_que_lo_que_deben_puede_estar_de_mas", () => {
  const r = leerRespaldo(respaldo());
  const viejo = (corte) => eventosDelRespaldo(r, { ...sello, partes: ["clientes", "notas"], corte }).eventos.filter(e => e.tipo !== "bod_corte_anterior");
  const evs = [...viejo("2026-12-14"), ...viejo("2026-12-19").map(e => e.tipo === "bod_nota_anterior" ? { ...e, id: e.id + "-otra", datos: { ...e.datos, corte: "2026-12-19" } } : e)];
  assert.match(avisoDeLoDeAntes(evs)?.dice || "", /2 fechas.*vuelve a pasar el último respaldo/);
  assert.equal(avisoDeLoDeAntes(eventosDelRespaldo(r, { ...sello, corte: "2026-12-20" }).eventos), null, "con un solo paso no hay nada que avisar");
});
