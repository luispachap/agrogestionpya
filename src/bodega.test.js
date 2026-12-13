// Productos, clientes y precios INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  guardarProducto, catalogoDeBodega, ponerPrecio, precioEn, preciosDelDia, historialDePrecios, guardarCliente, clientesDeBodega,
  precioFinal, leerDiferencia, diferenciaEnPalabras, prepararVenta, cancelarVenta, ventasDe, resumenDeVentas, folioSiguiente,
  masVendidos, loDeSiempre, ticketDe, CLIENTE_GENERAL, T_VENTA, TIPOS_DE_BODEGA, esDeBodega,
} from "./bodega.js";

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
