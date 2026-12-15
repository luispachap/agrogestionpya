// Clientes, RFC y folios INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { guardarProducto, ponerPrecio, guardarCliente, prepararVenta, cancelarVenta, CLIENTE_GENERAL, resumenDeVentas, cajaDelDia, TIPOS_DE_BODEGA } from "./bodega.js";
import { cancelarEvento } from "./eventos.js";
import { revisarFiscales, guardarFiscales, fiscalesDeClientes, pedirFactura, facturasPedidas, facturaDeVentas, ventasParaFacturar, marcarFacturada, facturadoPorEmisor, textoDeSolicitud } from "./facturasBodega.js";

const BENI = { id: "u-bodega", nombre: "ENCARGADO DE PRUEBA", rol: "bodega" }, ADM = { id: "u-adm", nombre: "ADMIN DE PRUEBA", rol: "admin" };
let n = 0;
const at = (fecha, hora = "16:00", quien = BENI) => ({ cuando: `${fecha}T${hora}:00Z`, fecha, azar: `0.${String(++n).padStart(6, "0")}`, quien });
const D1 = "2026-12-14", D2 = "2026-12-15";
const FISCALES = { rfc: "xaxx-010101 aaa", razon: "  Cliente Inventado SA de CV ", cp: "20000", regimen: "601", uso: "g01", correo: "cliente@ejemplo.test" };
const FOLIO = "11111111-2222-3333-4444-555555555555";
function base() {
  const ev = [], mete = (r) => { assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };
  const ajo = mete(guardarProducto({ eventos: ev, nombre: "Ajo inventado", clase: "rancho", categoria: "Ajos", ...at(D1, "14:00") })).datos.productoId;
  const chile = mete(guardarProducto({ eventos: ev, nombre: "Chile inventado", clase: "terceros", categoria: "Chiles", ...at(D1, "14:00") })).datos.productoId;
  mete(ponerPrecio({ eventos: ev, productoId: ajo, precio: 80, ...at(D1, "14:30") })); mete(ponerPrecio({ eventos: ev, productoId: chile, precio: 120, ...at(D1, "14:30") }));
  const uno = mete(guardarCliente({ eventos: ev, nombre: "Cliente Uno", ...at(D1, "14:10") })).datos.clienteId, dos = mete(guardarCliente({ eventos: ev, nombre: "Cliente Dos", ...at(D1, "14:10") })).datos.clienteId;
  const vende = (clienteId, renglones, fecha = D1, hora = "16:00") => mete(prepararVenta({ eventos: ev, clienteId, renglones, formaPago: "efectivo", aparato: "pc", ...at(fecha, hora) })).id;
  return { ev, mete, ajo, chile, uno, dos, vende };
}

test("los_datos_fiscales_se_revisan_y_se_guardan_limpios_y_vale_lo_ultimo_dicho", () => {
  assert.deepEqual(revisarFiscales(FISCALES).fiscales, { rfc: "XAXX010101AAA", razon: "Cliente Inventado SA de CV", cp: "20000", regimen: "601", uso: "G01", correo: "cliente@ejemplo.test" });
  for (const [mal, dice] of [[{ rfc: "" }, /Falta el RFC/], [{ rfc: "ABC" }, /forma de un RFC/], [{ razon: "" }, /razón social/], [{ cp: "2000" }, /código postal/], [{ regimen: "" }, /régimen/], [{ uso: "" }, /uso del CFDI/], [{ correo: "sin arroba" }, /correo/]])
    assert.match(revisarFiscales({ ...FISCALES, ...mal }).dice, dice);
  const { ev, mete, uno } = base();
  assert.match(guardarFiscales({ eventos: ev, clienteId: CLIENTE_GENERAL.id, fiscales: FISCALES, ...at(D1) }).dice, /cliente general/);
  mete(guardarFiscales({ eventos: ev, clienteId: uno, fiscales: FISCALES, ...at(D1, "15:00") }));
  mete(guardarFiscales({ eventos: ev, clienteId: uno, fiscales: { ...FISCALES, cp: "20100" }, ...at(D1, "15:05") }));
  assert.equal(fiscalesDeClientes(ev).get(uno).cp, "20100");
});

test("la_bodega_marca_tickets_de_un_cliente_y_la_solicitud_llega_armada_con_conceptos_tickets_y_total", () => {
  const { ev, mete, ajo, chile, uno, dos, vende } = base();
  const v1 = vende(uno, [{ productoId: ajo, kilos: 30 }]), v2 = vende(uno, [{ productoId: ajo, kilos: 20 }, { productoId: chile, kilos: 2.5 }], D2), v3 = vende(dos, [{ productoId: ajo, kilos: 5 }]);
  assert.match(pedirFactura({ eventos: ev, ventaIds: [], ...at(D2) }).dice, /Marca al menos un ticket/);
  assert.match(pedirFactura({ eventos: ev, ventaIds: [v1, v3], fiscales: FISCALES, ...at(D2) }).dice, /un solo cliente/);
  assert.match(pedirFactura({ eventos: ev, ventaIds: [v1], ...at(D2) }).dice, /Faltan los datos fiscales/);
  mete(guardarFiscales({ eventos: ev, clienteId: uno, fiscales: FISCALES, ...at(D2, "15:00") }));
  assert.equal(ventasParaFacturar(ev, uno).length, 2);
  const p = mete(pedirFactura({ eventos: ev, ventaIds: [v2, v1], nota: " la quiere hoy ", ...at(D2, "17:00") }));
  assert.equal(p.tipo, "bod_factura_pedida"); assert.equal(p.datos.cliente, "Cliente Uno"); assert.equal(p.datos.fiscales.rfc, "XAXX010101AAA");
  assert.deepEqual(p.datos.tickets.map(t => [t.ventaId, t.total]), [[v1, 2400], [v2, 1900]], "en el orden en que se vendieron");
  assert.deepEqual(p.datos.conceptos, [{ nombre: "Ajo inventado", kilos: 50, precio: 80, importe: 4000 }, { nombre: "Chile inventado", kilos: 2.5, precio: 120, importe: 300 }], "mismo producto y precio, un renglón");
  assert.equal(p.datos.total, 4300); assert.equal(p.datos.nota, "la quiere hoy");
  assert.equal(ventasParaFacturar(ev, uno).length, 0, "ya no se ofrecen");
  assert.match(pedirFactura({ eventos: ev, ventaIds: [v1], ...at(D2, "17:05") }).dice, /ya está en otra solicitud/);
  const t = textoDeSolicitud(facturasPedidas(ev)[0]);
  for (const x of ["FACTURA PARA Cliente Inventado SA de CV", "RFC XAXX010101AAA", "CP 20000", "Régimen 601 (General de Ley Personas Morales)", "Uso G01", "Ajo inventado: 50 kg a $80.00 = $4000.00", "Total: $4300.00", "Mandar a: cliente@ejemplo.test", "Nota: la quiere hoy"]) assert.ok(t.includes(x), x + "\n" + t);
  // Cambiar después los datos del cliente no cambia lo que ya se pidió: la solicitud lleva su foto.
  mete(guardarFiscales({ eventos: ev, clienteId: uno, fiscales: { ...FISCALES, cp: "99999" }, ...at(D2, "18:00") }));
  assert.equal(facturasPedidas(ev)[0].fiscales.cp, "20000");
});

test("al_cliente_general_se_le_factura_dictando_sus_datos_en_la_solicitud_y_un_ticket_cancelado_no_se_factura", () => {
  const { ev, mete, ajo, vende } = base();
  const v = vende(CLIENTE_GENERAL.id, [{ productoId: ajo, kilos: 10 }]), w = vende(CLIENTE_GENERAL.id, [{ productoId: ajo, kilos: 1 }]);
  assert.match(pedirFactura({ eventos: ev, ventaIds: [v], ...at(D1) }).dice, /Faltan los datos fiscales/);
  const c = cancelarVenta(ev.find(e => e.id === w), { motivo: "se equivocó", quien: BENI, cuando: `${D1}T16:30:00Z` }); assert.ok(c.ok, c.dice); ev[ev.findIndex(e => e.id === w)] = c.evento;
  assert.match(pedirFactura({ eventos: ev, ventaIds: [w], fiscales: FISCALES, ...at(D1) }).dice, /cancelado no se factura/);
  const p = mete(pedirFactura({ eventos: ev, ventaIds: [v], fiscales: FISCALES, ...at(D1, "17:00") }));
  assert.equal(p.datos.fiscales.razon, "Cliente Inventado SA de CV"); assert.equal(fiscalesDeClientes(ev).size, 0, "y no se le guardan al cliente general");
});

test("quien_factura_dice_con_que_rfc_y_folio_quedo_y_cancelar_la_solicitud_deja_libres_sus_tickets", () => {
  const { ev, mete, ajo, uno, vende } = base();
  const v1 = vende(uno, [{ productoId: ajo, kilos: 30 }]), v2 = vende(uno, [{ productoId: ajo, kilos: 10 }], D2);
  mete(guardarFiscales({ eventos: ev, clienteId: uno, fiscales: FISCALES, ...at(D1, "15:00") }));
  const p1 = mete(pedirFactura({ eventos: ev, ventaIds: [v1], ...at(D1, "17:00") })), p2 = mete(pedirFactura({ eventos: ev, ventaIds: [v2], ...at(D2, "17:00") }));
  const EMISOR = { id: "t1", nombre: "TITULAR INVENTADO", rfc: "peai900101ab1" };
  assert.match(marcarFacturada({ eventos: ev, pedidoId: p1.id, emisor: {}, folio: FOLIO, ...at(D2, "18:00", ADM) }).dice, /con qué RFC/);
  assert.match(marcarFacturada({ eventos: ev, pedidoId: p1.id, emisor: EMISOR, folio: "123", ...at(D2, "18:00", ADM) }).dice, /folio fiscal/);
  mete(marcarFacturada({ eventos: ev, pedidoId: p1.id, emisor: EMISOR, folio: FOLIO.toLowerCase(), fechaFactura: D2, ...at(D2, "18:00", ADM) }));
  const [dos, una] = facturasPedidas(ev);
  assert.equal(una.estado, "hecha"); assert.equal(una.hecha.folio, FOLIO); assert.equal(una.hecha.emisor.rfc, "PEAI900101AB1"); assert.equal(una.hecha.quien, "ADMIN DE PRUEBA"); assert.equal(dos.estado, "pedida");
  assert.match(marcarFacturada({ eventos: ev, pedidoId: p1.id, emisor: EMISOR, folio: FOLIO.replace("1", "2"), ...at(D2, "18:10", ADM) }).dice, /ya tiene su factura/);
  assert.match(marcarFacturada({ eventos: ev, pedidoId: p2.id, emisor: EMISOR, folio: FOLIO, ...at(D2, "18:10", ADM) }).dice, /ya está puesto en otra/);
  assert.deepEqual(facturadoPorEmisor(ev, 2026), [{ rfc: "PEAI900101AB1", nombre: "TITULAR INVENTADO", total: 2400, facturas: 1 }]); assert.deepEqual(facturadoPorEmisor(ev, 2027), []);
  // Cancelar la segunda: con su porqué, se queda a la vista, y su ticket se puede volver a pedir.
  const c = cancelarEvento(p2, { motivo: "el cliente ya no la quiso", quien: BENI, cuando: `${D2}T19:00:00Z` }); assert.ok(c.ok, c.dice); ev[ev.findIndex(e => e.id === p2.id)] = c.evento;
  assert.equal(facturasPedidas(ev)[0].estado, "cancelada"); assert.equal(facturasPedidas(ev)[0].motivo, "el cliente ya no la quiso");
  assert.ok(!facturaDeVentas(ev).has(v2)); assert.deepEqual(ventasParaFacturar(ev, uno).map(v => v.id), [v2]);
  assert.match(marcarFacturada({ eventos: ev, pedidoId: p2.id, emisor: EMISOR, folio: FOLIO.replace("1", "3"), ...at(D2, "19:10", ADM) }).dice, /cancelada/);
});

test("pedir_o_hacer_una_factura_no_mueve_dinero_ni_ventas_y_ningun_modulo_de_dinero_lo_lee", () => {
  const { ev, mete, ajo, uno, vende } = base();
  const v1 = vende(uno, [{ productoId: ajo, kilos: 30 }]);
  const antes = JSON.stringify([resumenDeVentas(ev, D1), cajaDelDia(ev, D1)]);
  mete(guardarFiscales({ eventos: ev, clienteId: uno, fiscales: FISCALES, ...at(D1, "15:00") }));
  const p = mete(pedirFactura({ eventos: ev, ventaIds: [v1], ...at(D1, "17:00") }));
  mete(marcarFacturada({ eventos: ev, pedidoId: p.id, emisor: { rfc: "PEAI900101AB1", nombre: "X" }, folio: FOLIO, ...at(D1, "18:00", ADM) }));
  assert.equal(JSON.stringify([resumenDeVentas(ev, D1), cajaDelDia(ev, D1)]), antes);
  for (const t of ["bod_cliente_fiscal", "bod_factura_pedida", "bod_factura_hecha"]) assert.ok(TIPOS_DE_BODEGA.includes(t), t);
  for (const f of ["resultado.js", "cierreMes.js", "pagos.js", "cuentaBodega.js", "indirectos.js", "caja.js"]) assert.ok(!/facturasBodega/.test(fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8")), f);
  const src = fs.readFileSync(new URL("./facturasBodega.js", import.meta.url), "utf8");
  assert.ok(!/fetch\(|\biva\b|impuesto[^s]/i.test(src.replace(/\/\/.*$/gm, "")), "ni llama a nadie ni calcula impuestos");
});
