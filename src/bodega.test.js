// Productos, clientes y precios INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  guardarProducto, catalogoDeBodega, ponerPrecio, precioEn, preciosDelDia, historialDePrecios, guardarCliente, clientesDeBodega,
  precioFinal, leerDiferencia, diferenciaEnPalabras, prepararVenta, cancelarVenta, ventasDe, resumenDeVentas, folioSiguiente,
  masVendidos, loDeSiempre, ticketDe, CLIENTE_GENERAL, T_VENTA, TIPOS_DE_BODEGA, esDeBodega,
  ventasPorCobrar, cuentasPorCobrar, saldoDeCliente, cobrar, cobrosDe, ventasPorEntregar, entregar, registrarGasto, gastosDe, categoriasDeGasto,
  resumenDeGastos, retirar, ponerFondo, fondoDe, cajaDelDia, cerrarCaja, cierresGuardados, diferenciaContraElCierre,
} from "./bodega.js";
import { cancelarEvento } from "./eventos.js";

const BENI = { id: "u-bodega", nombre: "ENCARGADO DE PRUEBA", rol: "bodega" };
let n = 0;
const at = (fecha, hora = "16:00") => ({ cuando: `${fecha}T${hora}:00Z`, fecha, azar: `0.${String(++n).padStart(6, "0")}`, quien: BENI });
const D1 = "2026-12-14", D2 = "2026-12-15", D3 = "2026-12-16";
function producto(ev, nombre, clase, categoria = "Ajos", extra = {}) {
  const r = guardarProducto({ eventos: ev, nombre, clase, categoria, ...at(D1, "14:00"), ...extra }); assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento.datos.productoId;
}
function precio(ev, productoId, p, fecha, hora = "14:30") { const r = ponerPrecio({ eventos: ev, productoId, precio: p, ...at(fecha, hora) }); assert.ok(r.ok, r.dice); ev.push(r.evento); }
function cliente(ev, nombre, extra = {}) { const r = guardarCliente({ eventos: ev, nombre, ...at(D1, "14:10"), ...extra }); assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento.datos.clienteId; }
function base() {
  const ev = [];
  const ajo6 = producto(ev, "Ajo número 6", "rancho"), guajillo = producto(ev, "Chile guajillo", "terceros", "Chiles secos");
  precio(ev, ajo6, 77, D1); precio(ev, guajillo, 110, D1);
  return { ev, ajo6, guajillo };
}
const vender = (ev, extra) => prepararVenta({ eventos: ev, formaPago: "efectivo", aparato: "pc", ...at(D1), ...extra });

test("un_producto_dice_si_es_del_rancho_o_de_terceros_y_no_se_repite_el_nombre", () => {
  const { ev } = base();
  assert.equal(guardarProducto({ eventos: ev, nombre: "Nuez", clase: "", ...at(D1) }).ok, false, "sin clase no entra");
  assert.match(guardarProducto({ eventos: ev, nombre: "ajo numero 6", clase: "rancho", ...at(D1) }).dice, /Ya hay un producto/);
  const cat = catalogoDeBodega(ev);
  assert.deepEqual(cat.map(p => [p.nombre, p.clase]), [["Ajo número 6", "rancho"], ["Chile guajillo", "terceros"]]);
});

test("cambiar_un_producto_es_otro_hecho_con_el_mismo_producto_y_desactivarlo_lo_quita_de_los_precios_del_dia", () => {
  const { ev, guajillo } = base();
  const r = guardarProducto({ eventos: ev, productoId: guajillo, nombre: "Chile guajillo", categoria: "Chiles secos", clase: "terceros", activo: false, ...at(D2) });
  assert.ok(r.ok); ev.push(r.evento);
  assert.equal(catalogoDeBodega(ev).length, 2); assert.equal(catalogoDeBodega(ev).find(p => p.id === guajillo).activo, false);
  assert.deepEqual(preciosDelDia(ev, D2).map(p => p.nombre), ["Ajo número 6"]);
  assert.equal(ev.filter(e => e.tipo === "bod_producto").length, 3, "el hecho anterior se queda");
});

test("el_precio_del_dia_sigue_el_de_ayer_hasta_que_alguien_lo_cambia_y_todo_queda_en_el_historial", () => {
  const { ev, ajo6 } = base();
  assert.deepEqual([precioEn(ev, ajo6, D1).precio, precioEn(ev, ajo6, D1).deHoy], [77, true]);
  assert.deepEqual([precioEn(ev, ajo6, D2).precio, precioEn(ev, ajo6, D2).deHoy, precioEn(ev, ajo6, D2).desde], [77, false, D1]);
  precio(ev, ajo6, 80, D3);
  assert.equal(precioEn(ev, ajo6, D2).precio, 77, "el de ayer no cambia por el de hoy");
  assert.equal(precioEn(ev, ajo6, D3).precio, 80);
  precio(ev, ajo6, 82, D3, "18:00");
  assert.equal(precioEn(ev, ajo6, D3).precio, 82, "dos cambios el mismo día: vale el último");
  assert.deepEqual(historialDePrecios(ev, ajo6).map(h => h.precio), [82, 80, 77]);
  assert.equal(ponerPrecio({ eventos: ev, productoId: ajo6, precio: 82, ...at(D3) }).igual, true, "el mismo precio no se guarda otra vez");
});

test("un_producto_sin_precio_no_vale_cero_dice_que_no_tiene", () => {
  const { ev } = base(); const nuez = producto(ev, "Nuez", "terceros", "Semillas");
  assert.equal(precioEn(ev, nuez, D1).precio, null);
  const r = vender(ev, { renglones: [{ productoId: nuez, kilos: 2 }] });
  assert.equal(r.ok, false); assert.match(r.dice, /no tiene precio/);
  const r2 = vender(ev, { renglones: [{ productoId: nuez, kilos: 2, precio: 310 }] });
  assert.ok(r2.ok, r2.dice); assert.equal(r2.evento.datos.total, 620);
});

test("el_precio_especial_es_una_diferencia_contra_el_precio_del_dia_en_pesos_o_en_porcentaje", () => {
  assert.equal(precioFinal(77, -2), 75);
  assert.equal(precioFinal(77, { tipo: "$", valor: 1 }), 78);
  assert.equal(precioFinal(80, { tipo: "%", valor: -5 }), 76);
  assert.equal(precioFinal(77, { tipo: "$", valor: -77 }), null, "un precio en cero no es un precio");
  assert.equal(precioFinal(null, -2), null);
  assert.deepEqual(leerDiferencia(""), { tipo: "$", valor: 0 });
  assert.equal(diferenciaEnPalabras(-2), "−$2 por kilo"); assert.equal(diferenciaEnPalabras({ tipo: "%", valor: -5 }), "−5 % por kilo"); assert.equal(diferenciaEnPalabras(0), "precio del día");
});

test("el_cliente_frecuente_sigue_al_precio_del_dia_con_su_diferencia", () => {
  const { ev, ajo6 } = base(); const c = cliente(ev, "Cliente Frecuente Uno", { diferencia: { tipo: "$", valor: -2 }, pagoHabitual: "credito" });
  const r1 = vender(ev, { clienteId: c, formaPago: "credito", renglones: [{ productoId: ajo6, kilos: 30 }] });
  assert.ok(r1.ok, r1.dice); ev.push(r1.evento);
  assert.deepEqual([r1.evento.datos.renglones[0].precioDia, r1.evento.datos.renglones[0].precio, r1.evento.datos.total], [77, 75, 2250]);
  precio(ev, ajo6, 80, D2);
  const r2 = prepararVenta({ eventos: ev, clienteId: c, formaPago: "credito", aparato: "pc", renglones: [{ productoId: ajo6, kilos: 10 }], ...at(D2) });
  assert.equal(r2.evento.datos.renglones[0].precio, 78, "sube el precio del día, sube el suyo");
});

test("la_venta_guarda_precio_del_dia_diferencia_y_precio_final_de_cada_renglon_en_kilos_con_decimales", () => {
  const { ev, ajo6, guajillo } = base();
  const r = vender(ev, { renglones: [{ productoId: ajo6, kilos: "14.5", diferencia: -1 }, { productoId: guajillo, kilos: 0.25 }], pagaCon: 1200 });
  assert.ok(r.ok, r.dice); const d = r.evento.datos;
  assert.deepEqual(d.renglones.map(x => [x.kilos, x.precioDia, x.diferencia.valor, x.precio, x.importe, x.clase]), [[14.5, 77, -1, 76, 1102, "rancho"], [0.25, 110, 0, 110, 27.5, "terceros"]]);
  assert.equal(d.total, 1129.5); assert.equal(d.kilos, 14.75); assert.equal(d.cambio, 70.5); assert.equal(d.cliente, CLIENTE_GENERAL.nombre);
  assert.equal(r.evento.tipo, T_VENTA); assert.match(r.avisos[0], /abajo del precio del día/);
});

test("un_precio_escrito_a_mano_en_la_venta_manda_y_la_diferencia_queda_dicha_en_pesos", () => {
  const { ev, ajo6 } = base();
  const r = vender(ev, { renglones: [{ productoId: ajo6, kilos: 10, precio: 74.5 }] });
  assert.deepEqual([r.evento.datos.renglones[0].precio, r.evento.datos.renglones[0].diferencia.valor, r.evento.datos.total], [74.5, -2.5, 745]);
});

test("lo_vendido_con_el_precio_de_ayer_lo_dice_y_no_cambia_cuando_despues_se_pone_el_precio_de_hoy", () => {
  const { ev, ajo6 } = base();
  const r = prepararVenta({ eventos: ev, formaPago: "efectivo", aparato: "pc", renglones: [{ productoId: ajo6, kilos: 10 }], ...at(D2, "15:00") });
  ev.push(r.evento); assert.equal(r.evento.datos.renglones[0].precioDe, D1);
  precio(ev, ajo6, 85, D2, "17:00");
  assert.equal(ventasDe(ev, { desde: D2, hasta: D2 })[0].total, 770, "la venta se queda con el precio al que se vendió");
});

test("a_credito_o_pendiente_hace_falta_un_cliente_con_nombre", () => {
  const { ev, ajo6 } = base();
  for (const formaPago of ["credito", "pendiente"]) assert.match(vender(ev, { formaPago, renglones: [{ productoId: ajo6, kilos: 5 }] }).dice, /cliente general no se le puede cobrar/);
  assert.match(vender(ev, { renglones: [] }).dice, /Falta agregar/);
  assert.match(vender(ev, { renglones: [{ productoId: ajo6, kilos: 0 }] }).dice, /Faltan los kilos/);
  assert.match(vender(ev, { renglones: [{ productoId: ajo6, kilos: 10 }], pagaCon: 500 }).dice, /Paga con menos/);
});

test("el_folio_lleva_el_dia_y_el_aparato_dos_aparatos_sin_senal_no_lo_repiten", () => {
  const { ev, ajo6 } = base();
  const a = vender(ev, { renglones: [{ productoId: ajo6, kilos: 1 }] }); ev.push(a.evento);
  const b = vender(ev, { renglones: [{ productoId: ajo6, kilos: 1 }] });
  const otro = prepararVenta({ eventos: ev.slice(0, -1), formaPago: "efectivo", aparato: "tel", renglones: [{ productoId: ajo6, kilos: 1 }], ...at(D1) });
  assert.deepEqual([a.evento.datos.folio, b.evento.datos.folio, otro.evento.datos.folio], ["261214-PC-001", "261214-PC-002", "261214-TEL-001"]);
  assert.equal(folioSiguiente(ev, D2, "pc"), "261215-PC-001", "cada día empieza en uno");
});

test("una_venta_no_se_borra_se_cancela_con_motivo_y_deja_de_contar_pero_se_ve_y_su_folio_no_se_reusa", () => {
  const { ev, ajo6 } = base();
  const a = vender(ev, { renglones: [{ productoId: ajo6, kilos: 10 }] }); ev.push(a.evento);
  assert.equal(cancelarVenta(a.evento, { motivo: "", quien: BENI, cuando: `${D1}T17:00:00Z` }).ok, false);
  const c = cancelarVenta(a.evento, { motivo: "El cliente ya no lo quiso", quien: BENI, cuando: `${D1}T17:00:00Z` });
  assert.ok(c.ok); ev[ev.indexOf(a.evento)] = c.evento;
  const r = resumenDeVentas(ev, D1);
  assert.deepEqual([r.tickets, r.total, r.canceladas], [0, 0, 1]);
  assert.equal(ventasDe(ev, { desde: D1, hasta: D1 })[0].cancelada, true); assert.equal(ventasDe(ev, { desde: D1, hasta: D1 })[0].motivo, "El cliente ya no lo quiso");
  assert.equal(folioSiguiente(ev, D1, "pc"), "261214-PC-002");
});

test("el_resumen_del_dia_separa_por_forma_de_pago_y_lo_del_rancho_de_lo_de_terceros", () => {
  const { ev, ajo6, guajillo } = base(); const c = cliente(ev, "Cliente Dos");
  for (const x of [
    { renglones: [{ productoId: ajo6, kilos: 10 }] },
    { renglones: [{ productoId: guajillo, kilos: 2 }], formaPago: "transferencia" },
    { renglones: [{ productoId: ajo6, kilos: 20 }], formaPago: "credito", clienteId: c, entrega: "por_entregar", quienLleva: "Repartidor" },
  ]) { const r = vender(ev, x); assert.ok(r.ok, r.dice); ev.push(r.evento); }
  const r = resumenDeVentas(ev, D1);
  assert.deepEqual([r.tickets, r.total, r.kilos], [3, 2530, 32]);
  assert.deepEqual(r.porForma, { efectivo: 770, transferencia: 220, credito: 1540, pendiente: 0 });
  assert.deepEqual(r.porClase, { rancho: 2310, terceros: 220 });
  assert.equal(r.porCobrar.length, 1); assert.equal(r.porEntregar.length, 1);
});

test("lo_mas_vendido_y_lo_de_siempre_de_un_cliente_salen_de_sus_ventas", () => {
  const { ev, ajo6, guajillo } = base(); const c = cliente(ev, "Cliente Tres");
  for (const x of [{ productoId: ajo6, kilos: 30 }, { productoId: ajo6, kilos: 30 }, { productoId: guajillo, kilos: 1 }]) { const r = vender(ev, { clienteId: c, renglones: [x] }); ev.push(r.evento); }
  assert.deepEqual(loDeSiempre(ev, c, D1), [ajo6, guajillo]);
  assert.equal(masVendidos(ev, D1).get(ajo6), 60);
  assert.deepEqual(loDeSiempre(ev, CLIENTE_GENERAL.id, D1), []);
});

test("un_cliente_no_se_repite_y_el_general_no_se_da_de_alta", () => {
  const { ev } = base(); cliente(ev, "Cliente Cuatro");
  assert.match(guardarCliente({ eventos: ev, nombre: "cliente cuatro", ...at(D1) }).dice, /Ya hay un cliente/);
  assert.match(guardarCliente({ eventos: ev, nombre: "Cliente general", ...at(D1) }).dice, /ya existe/);
  assert.equal(guardarCliente({ eventos: ev, nombre: "Cliente Cinco", diferencia: { tipo: "%", valor: -100 }, ...at(D1) }).ok, false);
  assert.equal(clientesDeBodega(ev).length, 1);
});

test("el_ticket_trae_folio_cliente_renglones_total_y_forma_de_pago", () => {
  const { ev, ajo6 } = base();
  const r = vender(ev, { renglones: [{ productoId: ajo6, kilos: 14.5 }], pagaCon: 1200 }); ev.push(r.evento);
  const t = ticketDe(ventasDe(ev, { desde: D1, hasta: D1 })[0], { negocio: "BODEGA DE PRUEBA", leyenda: "Gracias por su compra" });
  for (const x of ["BODEGA DE PRUEBA", "Ticket 261214-PC-001", "Cliente: Cliente general", "14.5 kg x $77.00 = $1116.50", "TOTAL $1116.50", "Pago: Efectivo", "cambio $83.50", "Gracias por su compra"]) assert.ok(t.includes(x), x + "\n" + t);
});

test("ningun_modulo_de_dinero_del_rancho_lee_todavia_lo_de_la_bodega", () => {
  // Hasta que se construya la cuenta rancho ↔ bodega y el resultado por canal (docs/POS.md), una venta de la bodega
  // no debe llegar por un lado al resultado, al flujo, al cierre de mes ni a los pagos.
  for (const f of ["resultado.js", "cierreMes.js", "pagos.js", "caja.js", "indirectos.js", "socios.js", "cuentaSocios.js", "movimientos.js", "costoRaya.js", "conciliacion.js"]) {
    const s = fs.readFileSync(new URL("./" + f, import.meta.url), "utf8");
    assert.ok(!/bodega\.js|bod_(venta|precio|producto|cliente)/.test(s), f + " lee lo de la bodega");
  }
  assert.ok(TIPOS_DE_BODEGA.every(esDeBodega));
});

// ── Etapa 2: cobrar, entregar, gastos y la caja del día ─────────────────────
function conCredito() {
  const { ev, ajo6, guajillo } = base(); const c = cliente(ev, "Cliente A Crédito");
  for (const [fecha, kilos] of [[D1, 10], [D2, 20], [D3, 5]]) { const r = prepararVenta({ eventos: ev, clienteId: c, formaPago: "credito", aparato: "pc", renglones: [{ productoId: ajo6, kilos }], ...at(fecha) }); assert.ok(r.ok, r.dice); ev.push(r.evento); }
  return { ev, ajo6, guajillo, c };
}
const mete = (ev, r) => { assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };

test("lo_que_debe_un_cliente_sale_de_sus_notas_a_credito_con_los_dias_de_la_mas_vieja", () => {
  const { ev, c } = conCredito();
  const cx = cuentasPorCobrar(ev, D3)[0];
  assert.deepEqual([cx.debe, cx.notas.length, cx.masVieja, cx.dias], [2695, 3, D1, 2]);
  assert.equal(saldoDeCliente(ev, c, D3), 2695);
});

test("una_transferencia_paga_varias_notas_de_la_mas_vieja_a_la_mas_nueva_y_un_abono_deja_el_resto", () => {
  const { ev, c } = conCredito();
  const r = mete(ev, cobrar({ eventos: ev, clienteId: c, monto: 2000, medio: "transferencia", ...at(D3, "18:00") }));
  assert.deepEqual(r.datos.partes.map(p => p.monto), [770, 1230], "tapa la primera completa y abona a la segunda");
  const quedan = ventasPorCobrar(ev, D3);
  assert.deepEqual(quedan.map(v => [v.fecha, v.falta]), [[D2, 310], [D3, 385]]);
  assert.equal(saldoDeCliente(ev, c, D3), 695);
  assert.match(cobrar({ eventos: ev, clienteId: c, monto: 700, medio: "efectivo", ...at(D3) }).dice, /sobran/);
  assert.match(cobrar({ eventos: ev, clienteId: c, monto: 100, medio: "", ...at(D3) }).dice, /cómo pagó/);
});

test("un_cobro_cancelado_con_motivo_regresa_la_deuda_y_el_cobro_se_queda_a_la_vista", () => {
  const { ev, c } = conCredito();
  const r = mete(ev, cobrar({ eventos: ev, clienteId: c, monto: 770, medio: "efectivo", ...at(D3) }));
  assert.equal(saldoDeCliente(ev, c, D3), 1925);
  const x = cancelarEvento(r, { motivo: "Se capturó dos veces", quien: BENI, cuando: `${D3}T19:00:00Z` }); ev[ev.indexOf(r)] = x.evento;
  assert.equal(saldoDeCliente(ev, c, D3), 2695);
  assert.equal(cobrosDe(ev, { desde: D3, hasta: D3 })[0].cancelado, true);
});

test("cobrar_solo_las_notas_escogidas_y_una_venta_cancelada_ya_no_se_debe", () => {
  const { ev, c } = conCredito(); const notas = ventasPorCobrar(ev, D3);
  const r = mete(ev, cobrar({ eventos: ev, clienteId: c, ventaIds: [notas[2].id], monto: 385, medio: "efectivo", ...at(D3) }));
  assert.deepEqual(r.datos.partes.map(p => p.folio), [notas[2].folio]);
  const x = cancelarVenta(notas[0]._evento, { motivo: "Se regresó el producto", quien: BENI, cuando: `${D3}T19:00:00Z` }); ev[ev.indexOf(notas[0]._evento)] = x.evento;
  assert.equal(saldoDeCliente(ev, c, D3), 1540);
});

test("lo_que_quedo_por_entregar_se_marca_entregado_una_sola_vez", () => {
  const { ev, ajo6 } = base(); const c = cliente(ev, "Cliente Lejos");
  const v = mete(ev, vender(ev, { clienteId: c, formaPago: "pendiente", entrega: "por_entregar", quienLleva: "Repartidor", renglones: [{ productoId: ajo6, kilos: 10 }] }));
  assert.equal(ventasPorEntregar(ev).length, 1);
  const e1 = entregar({ eventos: ev, ventaId: v.id, ...at(D1, "18:00") }), e2 = entregar({ eventos: ev, ventaId: v.id, ...at(D1, "18:05") });
  assert.equal(e1.evento.id, e2.evento.id, "dos aparatos sin señal lo marcan una vez: mismo identificador");
  ev.push(e1.evento);
  assert.equal(ventasPorEntregar(ev).length, 0); assert.equal(entregar({ eventos: ev, ventaId: v.id, ...at(D1) }).ok, false);
  assert.equal(ventasPorCobrar(ev, D1).length, 1, "entregar no es cobrar");
});

test("un_gasto_lleva_categoria_monto_y_de_donde_salio_y_las_categorias_mas_usadas_salen_primero", () => {
  const ev = [];
  assert.match(registrarGasto({ categoria: "", monto: 100, ...at(D1) }).dice, /en qué se gastó/);
  assert.match(registrarGasto({ categoria: "Lonches", monto: 0, ...at(D1) }).dice, /cuánto/);
  assert.match(registrarGasto({ categoria: "Lonches", monto: 100, origen: "otro", ...at(D1) }).dice, /quién lo puso/);
  mete(ev, registrarGasto({ categoria: "Lonches", monto: 250, ...at(D1) })); mete(ev, registrarGasto({ categoria: "Lonches", monto: 230, ...at(D2) }));
  mete(ev, registrarGasto({ categoria: "Viáticos", monto: 1200, origen: "transferencia", comentario: "vuelta al rancho", ...at(D2) }));
  mete(ev, registrarGasto({ categoria: "Papelería", monto: 90, pagado: false, ...at(D2) }));
  assert.deepEqual(categoriasDeGasto(ev).slice(0, 3), ["Lonches", "Viáticos", "Papelería"]);
  assert.ok(categoriasDeGasto(ev).includes("Flete") && categoriasDeGasto(ev).filter(c => c === "Lonches").length === 1);
  const r = resumenDeGastos(ev, D1, D2);
  assert.deepEqual([r.movimientos, r.total, r.deCaja, r.pendiente], [4, 1770, 480, 90]);
  assert.equal(gastosDe(ev, { desde: D2, hasta: D2 }).length, 3);
});

test("lo_esperado_en_caja_es_fondo_mas_efectivo_que_entro_menos_gastos_de_caja_y_retiros_y_las_transferencias_van_aparte", () => {
  const { ev, ajo6 } = base(); const c = cliente(ev, "Cliente Caja");
  assert.equal(cajaDelDia(ev, D1).esperado, null, "sin fondo dicho no se sabe: no es cero");
  mete(ev, ponerFondo({ monto: 3561, ...at(D1, "13:00") }));
  mete(ev, vender(ev, { renglones: [{ productoId: ajo6, kilos: 10 }] }));                                        // efectivo 770
  mete(ev, vender(ev, { renglones: [{ productoId: ajo6, kilos: 5 }], formaPago: "transferencia" }));           // transferencia 385
  mete(ev, vender(ev, { clienteId: c, formaPago: "credito", renglones: [{ productoId: ajo6, kilos: 20 }] }));  // crédito 1540
  mete(ev, cobrar({ eventos: ev, clienteId: c, monto: 500, medio: "efectivo", ...at(D1, "17:00") }));
  mete(ev, cobrar({ eventos: ev, clienteId: c, monto: 300, medio: "transferencia", ...at(D1, "17:10") }));
  mete(ev, registrarGasto({ categoria: "Lonches", monto: 250, ...at(D1) }));
  mete(ev, registrarGasto({ categoria: "Flete", monto: 900, origen: "transferencia", ...at(D1) }));
  mete(ev, retirar({ monto: 2000, destino: "rancho", ...at(D1) }));
  const k = cajaDelDia(ev, D1);
  assert.deepEqual([k.fondo.monto, k.ventasEfectivo, k.cobrosEfectivo, k.gastosDeCaja, k.retirado, k.esperado], [3561, 770, 500, 250, 2000, 2581]);
  assert.deepEqual([k.ventasTransferencia, k.cobrosTransferencia, k.transferencias, k.ventasCredito, k.gastosTotal], [385, 300, 685, 1540, 1150]);
  assert.match(retirar({ monto: 100, destino: "otro", ...at(D1) }).dice, /a dónde fue/);
});

test("al_cerrar_una_diferencia_pide_su_comentario_y_el_fondo_de_manana_es_lo_contado_hoy", () => {
  const { ev, ajo6 } = base();
  assert.match(cerrarCaja({ eventos: ev, contado: 100, ...at(D1) }).dice, /con cuánto efectivo empezó/);
  mete(ev, ponerFondo({ monto: 1000, ...at(D1, "13:00") })); mete(ev, vender(ev, { renglones: [{ productoId: ajo6, kilos: 10 }] }));
  assert.match(cerrarCaja({ eventos: ev, contado: 1700, ...at(D1, "23:00") }).dice, /diferencia de -\$70/);
  const c = mete(ev, cerrarCaja({ eventos: ev, contado: 1700, comentario: "Faltó cambio, no se sabe", ...at(D1, "23:00") }));
  assert.deepEqual([c.datos.esperado, c.datos.contado, c.datos.diferencia, c.datos.version], [1770, 1700, -70, 1]);
  assert.deepEqual(fondoDe(ev, D2), { monto: 1700, de: "cierre", fecha: D1 });
  assert.equal(cajaDelDia(ev, D2).esperado, 1700, "el día siguiente empieza con lo contado, sin que nadie lo teclee");
  const sinDif = cerrarCaja({ eventos: ev, contado: 1700, ...at(D2, "23:00") }); assert.ok(sinDif.ok, "sin diferencia no pide comentario");
  assert.equal(cierresGuardados(ev).length, 1);
});

test("lo_que_llega_despues_de_cerrar_se_ve_contra_la_foto_y_cerrar_otra_vez_es_otra_version", () => {
  const { ev, ajo6 } = base();
  mete(ev, ponerFondo({ monto: 0, ...at(D1, "13:00") })); mete(ev, vender(ev, { renglones: [{ productoId: ajo6, kilos: 10 }] }));
  mete(ev, cerrarCaja({ eventos: ev, contado: 770, ...at(D1, "23:00") }));
  assert.equal(diferenciaContraElCierre(ev, D1), null);
  mete(ev, prepararVenta({ eventos: ev, formaPago: "efectivo", aparato: "tel", renglones: [{ productoId: ajo6, kilos: 1 }], ...at(D1, "23:30") }));   // otro aparato, llegó tarde
  assert.deepEqual(diferenciaContraElCierre(ev, D1), { antes: 770, ahora: 847, diferencia: 77 });
  const c2 = mete(ev, cerrarCaja({ eventos: ev, contado: 847, ...at(D1, "23:50") }));
  assert.equal(c2.datos.version, 2); assert.equal(cierresGuardados(ev).length, 2); assert.equal(fondoDe(ev, D2).monto, 847);
});

// ── Etapa 3: proveedores, compras, lo del rancho y las existencias ─────────────────────────────────────────
import {
  guardarProveedor, proveedoresDeBodega, registrarCompra, comprasDe, saldosDeProveedores, pagarAProveedor, recibirDelRancho,
  ajustarExistencia, contarExistencia, existenciasDeBodega, existenciaDe, margenDe, historialDeCompra, movimientosDe,
} from "./bodega.js";

function bodegaConCompras() {
  let evs = [], n = 0;
  const sello = (fecha, hora = "10:00") => ({ eventos: evs, quien: { id: "u1", nombre: "Encargado de prueba" }, cuando: `${fecha}T${hora}:${String(n++ % 60).padStart(2, "0")}.000Z`, fecha, azar: 0.1 + (n % 80) / 100 });
  const mete = (r) => { assert.ok(r.ok, r.dice); evs = [...evs, r.evento]; return r.evento; };
  const chile = mete(guardarProducto({ ...sello("2026-12-01"), nombre: "Chile guajillo", categoria: "Chiles", clase: "terceros" })).datos.productoId;
  const ajo = mete(guardarProducto({ ...sello("2026-12-01"), nombre: "Ajo del 8", categoria: "Ajo", clase: "rancho" })).datos.productoId;
  mete(ponerPrecio({ ...sello("2026-12-01"), productoId: chile, precio: 120 }));
  mete(ponerPrecio({ ...sello("2026-12-01"), productoId: ajo, precio: 77 }));
  const prov = mete(guardarProveedor({ ...sello("2026-12-01"), nombre: "Proveedor de chiles" })).datos.proveedorId;
  return { get evs() { return evs; }, sello, mete, chile, ajo, prov };
}

test("lo_del_rancho_no_se_compra_y_lo_de_terceros_no_llega_del_rancho", () => {
  const b = bodegaConCompras();
  const c = registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.ajo, kilos: 10, precio: 60 }] });
  assert.equal(c.ok, false); assert.match(c.dice, /consignación/);
  const r = recibirDelRancho({ ...b.sello("2026-12-02"), productoId: b.chile, kilos: 10 });
  assert.equal(r.ok, false); assert.match(r.dice, /terceros/);
});

test("la_existencia_se_calcula_de_compras_llegadas_ventas_y_ajustes_y_puede_quedar_en_negativo", () => {
  const b = bodegaConCompras();
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "transferencia", renglones: [{ productoId: b.chile, kilos: 50, precio: 80 }] }));
  b.mete(recibirDelRancho({ ...b.sello("2026-12-02"), productoId: b.ajo, kilos: 145, cajas: 10, origen: "viaje del martes" }));
  b.mete(prepararVenta({ ...b.sello("2026-12-03"), renglones: [{ productoId: b.chile, kilos: 12.5 }, { productoId: b.ajo, kilos: 14.5 }], formaPago: "efectivo" }));
  b.mete(ajustarExistencia({ ...b.sello("2026-12-03", "11:00"), productoId: b.ajo, kilos: 2, causa: "merma" }));
  let x = existenciasDeBodega(b.evs, "2026-12-03");
  assert.equal(x.find(p => p.productoId === b.chile).kilos, 37.5);
  assert.equal(x.find(p => p.productoId === b.ajo).kilos, 128.5);
  // Vender más de lo que hay no se bloquea: avisa y queda en negativo, a la vista.
  const v = prepararVenta({ ...b.sello("2026-12-04"), renglones: [{ productoId: b.chile, kilos: 40 }], formaPago: "efectivo" });
  assert.ok(v.ok); assert.ok(v.avisos.some(a => /negativo/.test(a)));
  b.mete(v);
  x = existenciaDe(b.evs, b.chile, "2026-12-04");
  assert.equal(x.kilos, -2.5); assert.equal(x.negativo, true);
});

test("una_venta_cancelada_regresa_los_kilos_y_una_compra_cancelada_los_quita", () => {
  const b = bodegaConCompras();
  const compra = b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 30, precio: 80 }] }));
  const venta = b.mete(prepararVenta({ ...b.sello("2026-12-03"), renglones: [{ productoId: b.chile, kilos: 10 }], formaPago: "efectivo" }));
  assert.equal(existenciaDe(b.evs, b.chile).kilos, 20);
  const c = cancelarVenta(venta, { motivo: "se equivocó de producto", quien: { id: "u1", nombre: "x" }, cuando: "2026-12-03T12:00:00.000Z" });
  let evs = b.evs.map(e => e.id === venta.id ? c.evento : e);
  assert.equal(existenciaDe(evs, b.chile).kilos, 30);
  const c2 = cancelarEvento(compra, { motivo: "no llegó", quien: { id: "u1", nombre: "x" }, cuando: "2026-12-03T12:05:00.000Z" });
  evs = evs.map(e => e.id === compra.id ? c2.evento : e);
  assert.equal(existenciaDe(evs, b.chile).kilos, 0);
  assert.equal(existenciaDe(evs, b.chile).seSabe, false, "sin compra ni conteo, de ese producto no se sabe cuánto hay");
});

test("el_conteo_es_absoluto_dos_conteos_iguales_no_ajustan_dos_veces_y_dice_cuanto_diferia", () => {
  const b = bodegaConCompras();
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 50, precio: 80 }] }));
  b.mete(prepararVenta({ ...b.sello("2026-12-03"), renglones: [{ productoId: b.chile, kilos: 10 }], formaPago: "efectivo" }));
  b.mete(contarExistencia({ ...b.sello("2026-12-04", "09:00"), productoId: b.chile, kilos: 38 }));
  let x = existenciaDe(b.evs, b.chile);
  assert.equal(x.kilos, 38); assert.equal(x.ultimoConteo.habia, 40); assert.equal(x.ultimoConteo.diferencia, -2);
  b.mete(contarExistencia({ ...b.sello("2026-12-04", "09:30"), productoId: b.chile, kilos: 38 }));
  x = existenciaDe(b.evs, b.chile);
  assert.equal(x.kilos, 38); assert.equal(x.ultimoConteo.diferencia, 0);
  // Lo vendido después del conteo sigue bajando.
  b.mete(prepararVenta({ ...b.sello("2026-12-04", "15:00"), renglones: [{ productoId: b.chile, kilos: 8 }], formaPago: "efectivo" }));
  assert.equal(existenciaDe(b.evs, b.chile).kilos, 30);
  assert.equal(contarExistencia({ ...b.sello("2026-12-05"), productoId: b.chile, kilos: "" }).ok, false);
});

test("de_un_producto_sin_entradas_ni_conteo_no_se_dice_cuanto_hay", () => {
  const b = bodegaConCompras();
  b.mete(prepararVenta({ ...b.sello("2026-12-03"), renglones: [{ productoId: b.ajo, kilos: 20 }], formaPago: "efectivo" }));
  const x = existenciaDe(b.evs, b.ajo, "2026-12-03");
  assert.equal(x.seSabe, false); assert.equal(x.seAcaba, false); assert.equal(x.semanasQueAlcanza, null);
  // Y una venta de ese producto no avisa de "negativo": no hay con qué saberlo.
  const v = prepararVenta({ ...b.sello("2026-12-04"), renglones: [{ productoId: b.ajo, kilos: 5 }], formaPago: "efectivo" });
  assert.ok(!v.avisos.some(a => /negativo/.test(a)));
});

test("el_costo_de_lo_comprado_es_el_promedio_y_el_margen_solo_se_dice_de_terceros", () => {
  const b = bodegaConCompras();
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 10, precio: 80 }] }));
  b.mete(registrarCompra({ ...b.sello("2026-12-03"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 30, precio: 100 }] }));
  assert.equal(existenciaDe(b.evs, b.chile).costo, 95);
  const m = margenDe(b.evs, b.chile, "2026-12-03");
  assert.equal(m.porKilo, 25); assert.equal(m.abajoDelCosto, false);
  b.mete(recibirDelRancho({ ...b.sello("2026-12-03"), productoId: b.ajo, kilos: 100 }));
  assert.equal(margenDe(b.evs, b.ajo, "2026-12-03"), null, "de lo del rancho todavía no se sabe el costo");
  assert.equal(historialDeCompra(b.evs, b.chile).length, 2);
  // Vender abajo del costo avisa y no bloquea.
  const v = prepararVenta({ ...b.sello("2026-12-04"), renglones: [{ productoId: b.chile, kilos: 1, precio: 90 }], formaPago: "efectivo" });
  assert.ok(v.ok); assert.ok(v.avisos.some(a => /abajo del costo/.test(a)));
});

test("a_un_proveedor_se_le_debe_lo_comprado_a_credito_menos_lo_abonado_y_no_se_le_paga_de_mas", () => {
  const b = bodegaConCompras();
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "credito", renglones: [{ productoId: b.chile, kilos: 100, precio: 80 }] }));
  b.mete(registrarCompra({ ...b.sello("2026-12-03"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 10, precio: 80 }] }));
  assert.equal(saldosDeProveedores(b.evs, "2026-12-05")[0].debe, 8000);
  assert.equal(pagarAProveedor({ ...b.sello("2026-12-05"), proveedorId: b.prov, monto: 9000, medio: "caja" }).ok, false);
  const p = b.mete(pagarAProveedor({ ...b.sello("2026-12-05"), proveedorId: b.prov, monto: 3000, medio: "caja" }));
  assert.equal(p.datos.quedaDebiendo, 5000);
  assert.equal(saldosDeProveedores(b.evs, "2026-12-05")[0].debe, 5000);
  b.mete(pagarAProveedor({ ...b.sello("2026-12-06"), proveedorId: b.prov, monto: 5000, medio: "transferencia" }));
  assert.equal(saldosDeProveedores(b.evs).length, 0);
  assert.equal(pagarAProveedor({ ...b.sello("2026-12-06"), proveedorId: b.prov, monto: 1, medio: "caja" }).ok, false);
});

test("lo_comprado_y_lo_pagado_a_proveedores_con_efectivo_baja_lo_esperado_en_la_caja", () => {
  const b = bodegaConCompras();
  b.mete(ponerFondo({ ...b.sello("2026-12-02", "08:00"), monto: 5000 }));
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 10, precio: 80 }] }));
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "credito", renglones: [{ productoId: b.chile, kilos: 20, precio: 80 }] }));
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "transferencia", renglones: [{ productoId: b.chile, kilos: 5, precio: 80 }] }));
  b.mete(pagarAProveedor({ ...b.sello("2026-12-02", "12:00"), proveedorId: b.prov, monto: 600, medio: "caja" }));
  const c = cajaDelDia(b.evs, "2026-12-02");
  assert.equal(c.comprasDeCaja, 800); assert.equal(c.pagosDeCaja, 600); assert.equal(c.esperado, 3600);
});

test("un_ajuste_pide_causa_y_otra_cosa_pide_decir_que_paso_y_hacia_donde", () => {
  const b = bodegaConCompras();
  assert.equal(ajustarExistencia({ ...b.sello("2026-12-02"), productoId: b.chile, kilos: 2, causa: "" }).ok, false);
  assert.equal(ajustarExistencia({ ...b.sello("2026-12-02"), productoId: b.chile, kilos: 2, causa: "otro", nota: "" }).ok, false);
  assert.equal(ajustarExistencia({ ...b.sello("2026-12-02"), productoId: b.chile, kilos: 2, causa: "otro", nota: "se encontró un costal" }).ok, false);
  assert.equal(b.mete(ajustarExistencia({ ...b.sello("2026-12-02"), productoId: b.chile, kilos: 2, causa: "otro", sube: true, nota: "se encontró un costal" })).datos.kilos, 2);
  assert.equal(b.mete(ajustarExistencia({ ...b.sello("2026-12-02"), productoId: b.chile, kilos: 3, causa: "no_se_sabe" })).datos.kilos, -3);
  assert.equal(b.mete(ajustarExistencia({ ...b.sello("2026-12-02"), productoId: b.chile, kilos: 1, causa: "devolucion_cliente" })).datos.kilos, 1);
  assert.equal(movimientosDe(b.evs, b.chile).length, 3);
});

test("se_acaba_segun_lo_que_se_vende_por_semana_no_un_numero_fijo", () => {
  const b = bodegaConCompras();
  b.mete(registrarCompra({ ...b.sello("2026-12-01"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 100, precio: 80 }] }));
  for (const d of ["02", "03", "04", "05", "06", "07"]) b.mete(prepararVenta({ ...b.sello(`2026-12-${d}`), renglones: [{ productoId: b.chile, kilos: 15 }], formaPago: "efectivo" }));
  const x = existenciaDe(b.evs, b.chile, "2026-12-07");
  assert.equal(x.kilos, 10); assert.equal(x.porSemana, 90); assert.equal(x.seAcaba, true);
});

// ── En reparto (14 dic) ─────────────────────────────────────────────────────
import { enReparto, repartidores, regresoDelReparto } from "./bodega.js";
test("el_pedido_que_sale_queda_en_reparto_y_al_regresar_un_toque_lo_entrega_y_lo_cobra", () => {
  const ev = []; const ajo = producto(ev, "AJO DE REPARTO", "rancho"); precio(ev, ajo, 80, D1); const c = cliente(ev, "CLIENTE DE REPARTO");
  const pide = (kilos, formaPago, quienLleva, hora) => { const r = prepararVenta({ eventos: ev, renglones: [{ productoId: ajo, kilos }], clienteId: c, formaPago, entrega: "por_entregar", quienLleva, ...at(D1, hora) }); assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento.id; };
  const a = pide(10, "pendiente", "REPARTIDOR UNO", "15:00"), b = pide(5, "pendiente", "REPARTIDOR UNO", "15:10"), ya = pide(2, "efectivo", "REPARTIDOR DOS", "15:20");
  assert.deepEqual(enReparto(ev, D1).map(v => [v.id, v.falta]), [[a, 800], [b, 400], [ya, 0]]);
  assert.deepEqual(repartidores(ev), ["REPARTIDOR UNO", "REPARTIDOR DOS"]);
  assert.equal(regresoDelReparto({ eventos: ev, ventaId: a, como: "", ...at(D1, "17:00") }).ok, false, "si falta cobrar hay que decir cómo quedó");
  const r1 = regresoDelReparto({ eventos: ev, ventaId: a, como: "efectivo", ...at(D1, "17:00") });
  assert.equal(r1.ok, true); assert.equal(r1.cobrado, 800); assert.deepEqual(r1.eventos.map(e => e.tipo), ["bod_entrega", "bod_cobro"]); ev.push(...r1.eventos);
  assert.equal(cajaDelDia(ev, D1).cobrosEfectivo, 800, "el efectivo que trajo ya cuenta en la caja del día");
  const r2 = regresoDelReparto({ eventos: ev, ventaId: b, como: "credito", ...at(D1, "17:05") });
  assert.deepEqual(r2.eventos.map(e => e.tipo), ["bod_entrega"]); assert.equal(r2.eventos[0].datos.quedo, "credito"); ev.push(...r2.eventos);
  assert.equal(saldoDeCliente(ev, c, D1), 400, "lo que firmó sigue por cobrar");
  const r3 = regresoDelReparto({ eventos: ev, ventaId: ya, como: "", ...at(D1, "17:10") });
  assert.equal(r3.ok, true); assert.equal(r3.eventos.length, 1); ev.push(...r3.eventos);
  assert.equal(enReparto(ev, D1).length, 0);
  assert.equal(regresoDelReparto({ eventos: ev, ventaId: a, como: "efectivo", ...at(D1, "17:20") }).ok, false, "no se cobra dos veces el mismo regreso");
});

// ── Corregir la forma de pago el mismo día (15 dic: lo hacía el programa anterior) ──────────────
import { corregirFormaDePago } from "./bodega.js";
test("la_forma_de_pago_de_una_venta_se_corrige_el_mismo_dia_con_motivo_y_la_caja_lo_sigue", () => {
  const { ev, ajo6 } = base(), mete = (r) => { assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };
  mete(ponerFondo({ monto: 100, ...at(D1, "14:40") }));
  const v = mete(vender(ev, { renglones: [{ productoId: ajo6, kilos: 10 }], formaPago: "efectivo" }));
  assert.equal(cajaDelDia(ev, D1).esperado, 870);
  assert.match(corregirFormaDePago({ eventos: ev, ventaId: v.id, formaPago: "efectivo", motivo: "x y z", ...at(D1) }).dice, /Ya está/);
  assert.match(corregirFormaDePago({ eventos: ev, ventaId: v.id, formaPago: "transferencia", ...at(D1) }).dice, /por qué/);
  assert.match(corregirFormaDePago({ eventos: ev, ventaId: v.id, formaPago: "transferencia", motivo: "pagó con transferencia", ...at(D2) }).dice, /mismo día/);
  mete(corregirFormaDePago({ eventos: ev, ventaId: v.id, formaPago: "transferencia", motivo: "pagó con transferencia", ...at(D1, "17:00") }));
  const x = ventasDe(ev)[0];
  assert.equal(x.formaPago, "transferencia"); assert.equal(x.formaCorregida.antes, "efectivo"); assert.equal(x.formaCorregida.motivo, "pagó con transferencia");
  assert.equal(cajaDelDia(ev, D1).esperado, 100, "ya no se espera ese efectivo"); assert.equal(resumenDeVentas(ev, D1).porForma.transferencia, 770);
  // A crédito: aparece por cobrar; ya cobrada, no se corrige; y con la caja cerrada tampoco.
  mete(corregirFormaDePago({ eventos: ev, ventaId: v.id, formaPago: "credito", motivo: "al final quedó a crédito", ...at(D1, "17:10") }));
  assert.equal(ventasPorCobrar(ev, D1).length, 1);
  mete(cobrar({ eventos: ev, clienteId: x.clienteId, monto: 100, medio: "efectivo", hoy: D1, ...at(D1, "17:20") }));
  assert.match(corregirFormaDePago({ eventos: ev, ventaId: v.id, formaPago: "efectivo", motivo: "otra vez", ...at(D1, "17:30") }).dice, /ya tiene cobros/);
  const w = mete(vender(ev, { renglones: [{ productoId: ajo6, kilos: 1 }], formaPago: "efectivo", ...at(D1, "17:40") }));
  mete(cerrarCaja({ eventos: ev, contado: cajaDelDia(ev, D1).esperado, ...at(D1, "23:00") }));
  assert.match(corregirFormaDePago({ eventos: ev, ventaId: w.id, formaPago: "transferencia", motivo: "tarde", ...at(D1, "23:10") }).dice, /ya se cerró/);
});

import { reporteDelDia } from "./bodega.js";
test("el_reporte_del_dia_dice_en_renglones_la_misma_cuenta_de_la_caja", () => {
  const { ev, ajo6, guajillo } = base(), mete = (r) => { assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };
  mete(ponerFondo({ monto: 200, ...at(D1, "14:40") }));
  mete(vender(ev, { renglones: [{ productoId: ajo6, kilos: 10 }], formaPago: "efectivo" })); mete(vender(ev, { renglones: [{ productoId: guajillo, kilos: 2 }], formaPago: "transferencia" }));
  mete(registrarGasto({ categoria: "Lonches", monto: 150, origen: "caja", ...at(D1, "18:00") }));
  let t = reporteDelDia(ev, D1, { negocio: "BODEGA DE PRUEBA" }).join("\n");
  for (const x of ["BODEGA DE PRUEBA", "Vendido: $990.00 en 2 tickets (12 kg)", "Efectivo: $770.00", "Transferencia: $220.00", "Producto del rancho: $770.00 · de terceros: $220.00", "Gastos: $150.00 (de la caja $150.00)", "Lonches: $150.00", "Transferencias que cayeron a la cuenta: $220.00", "se esperan $820.00 en efectivo (todavía sin cerrar)"]) assert.ok(t.includes(x), x + "\n" + t);
  mete(cerrarCaja({ eventos: ev, contado: 800, comentario: "faltaron veinte", ...at(D1, "23:00") }));
  t = reporteDelDia(ev, D1).join("\n");
  assert.ok(t.includes("se esperaban $820.00, se contaron $800.00, diferencia $-20.00 (faltaron veinte). Cerró ENCARGADO DE PRUEBA."), t);
});

// ── Recibo de compra (15 dic) ───────────────────────────────────────────────
import { reciboDeCompra } from "./bodega.js";
test("el_recibo_de_compra_dice_lo_que_habia_antes_y_despues", () => {
  const b = bodegaConCompras();
  b.mete(contarExistencia({ ...b.sello("2026-12-02", "08:00"), productoId: b.chile, kilos: 20 }));
  b.mete(registrarCompra({ ...b.sello("2026-12-02", "11:00"), proveedorId: b.prov, pago: "credito", nota: "nota 455", renglones: [{ productoId: b.chile, kilos: 50, precio: 80 }] }));
  b.mete(registrarCompra({ ...b.sello("2026-12-03", "11:00"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 10, precio: 80 }] }));
  const [primera, segunda] = comprasDe(b.evs);
  const t1 = reciboDeCompra(primera, { eventos: b.evs, negocio: "Bodega de prueba" }).join("\n");
  assert.match(t1, /RECIBO DE COMPRA \/ ENTRADA/);
  assert.match(t1, /Proveedor de chiles/);
  assert.match(t1, /50 kg x \$80\.00 = \$4000\.00/);
  assert.match(t1, /20 kg -> 70 kg/, "antes 20, después 70: la compra de otro día no cuenta");
  assert.match(t1, /nota 455/);
  assert.match(t1, /Recibo interno de inventario/);
  const t2 = reciboDeCompra(segunda, { eventos: b.evs }).join("\n");
  assert.match(t2, /70 kg -> 80 kg/);
});
test("el_recibo_dice_falta_contar_cuando_no_se_sabia_lo_que_habia", () => {
  const b = bodegaConCompras();
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 5, precio: 80 }] }));
  const t = reciboDeCompra(comprasDe(b.evs)[0], { eventos: b.evs }).join("\n");
  assert.match(t, /\+5 kg \(falta contar lo que había\)/);
});

// ── Categorías de gasto (15 dic) ───────────────────────────────────────────
import { quitarCategoria, categoriasQuitadas, ultimoGasto, registrarGasto as _rg, categoriasDeGasto as _cdg } from "./bodega.js";
const _s = (i) => ({ quien: { id: "u1", nombre: "Bodega" }, cuando: `2026-12-15T1${i}:00:00.000Z`, fecha: "2026-12-15", azar: "c" + i + "abcd" });
test("quitar_una_categoria_la_saca_de_los_botones_sin_tocar_sus_gastos_y_se_puede_volver_a_poner", () => {
  const evs = [_rg({ ..._s(1), categoria: "Lonches", monto: 120 }).evento];
  assert.ok(_cdg(evs).includes("Lonches"));
  const q = quitarCategoria({ ..._s(2), eventos: evs, categoria: "lonches", quitada: true });
  assert.ok(q.ok); evs.push(q.evento);
  assert.ok(!_cdg(evs).includes("Lonches"), "ya no sale");
  assert.deepEqual(categoriasQuitadas(evs), ["lonches"]);
  assert.equal(ultimoGasto(evs).monto, 120, "el gasto sigue");
  assert.equal(quitarCategoria({ ..._s(3), eventos: evs, categoria: "Lonches", quitada: true }).ok, false, "no se quita dos veces");
  const v = quitarCategoria({ ..._s(4), eventos: evs, categoria: "Lonches", quitada: false }); evs.push(v.evento);
  assert.ok(_cdg(evs).includes("Lonches"), "volvió");
});
test("igual_que_la_ultima_vez_toma_el_ultimo_gasto_vivo", () => {
  const a = _rg({ ..._s(1), categoria: "Flete", monto: 300 }).evento, b = _rg({ ..._s(2), categoria: "Luz", monto: 900 }).evento;
  assert.equal(ultimoGasto([a, b]).categoria, "Luz");
  assert.equal(ultimoGasto([]), null);
});
