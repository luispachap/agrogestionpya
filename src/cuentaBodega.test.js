// Productos, clientes, proveedores e importes INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  guardarProducto, ponerPrecio, guardarCliente, guardarProveedor, registrarCompra, prepararVenta, cobrar, retirar, registrarGasto,
  ajustarExistencia, recibirDelRancho, cancelarVenta, esDeBodega,
} from "./bodega.js";
import { cuentaConElRancho, resultadoDeLaBodega, porCanal, decirCostoDelRancho, costosDelRancho, costoDelRanchoEn, T_COSTO_RANCHO } from "./cuentaBodega.js";

function bodega() {
  let evs = [], n = 0;
  const sello = (fecha, hora = "10:00") => ({ eventos: evs, quien: { id: "u1", nombre: "Encargado de prueba" }, cuando: `${fecha}T${hora}:${String(n++ % 60).padStart(2, "0")}.000Z`, fecha, azar: 0.1 + (n % 80) / 100 });
  const mete = (r) => { assert.ok(r.ok, r.dice); evs = [...evs, r.evento]; return r.evento; };
  const chile = mete(guardarProducto({ ...sello("2026-12-01"), nombre: "Chile guajillo", categoria: "Chiles", clase: "terceros" })).datos.productoId;
  const ajo = mete(guardarProducto({ ...sello("2026-12-01"), nombre: "Ajo del 8", categoria: "Ajo", clase: "rancho" })).datos.productoId;
  mete(ponerPrecio({ ...sello("2026-12-01"), productoId: chile, precio: 120 }));
  mete(ponerPrecio({ ...sello("2026-12-01"), productoId: ajo, precio: 77 }));
  const prov = mete(guardarProveedor({ ...sello("2026-12-01"), nombre: "Proveedor de chiles" })).datos.proveedorId;
  const cli = mete(guardarCliente({ ...sello("2026-12-01"), nombre: "Cliente de prueba" })).datos.clienteId;
  const vende = (fecha, formaPago, renglones, extra = {}) => mete(prepararVenta({ ...sello(fecha, "12:00"), formaPago, aparato: "pc", renglones, ...extra }));
  return { get evs() { return evs; }, sello, mete, chile, ajo, prov, cli, vende };
}
// Un mes chico: una compra por transferencia, tres ventas (contado, transferencia, crédito), un cobro, retiros y gastos.
function mes() {
  const b = bodega();
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "transferencia", renglones: [{ productoId: b.chile, kilos: 50, precio: 80 }] }));
  b.mete(recibirDelRancho({ ...b.sello("2026-12-02"), productoId: b.ajo, kilos: 100 }));
  b.vende("2026-12-03", "efectivo", [{ productoId: b.chile, kilos: 10 }, { productoId: b.ajo, kilos: 20 }]);
  b.vende("2026-12-03", "transferencia", [{ productoId: b.ajo, kilos: 10 }]);
  const fiado = b.vende("2026-12-04", "credito", [{ productoId: b.ajo, kilos: 10 }, { productoId: b.chile, kilos: 5 }], { clienteId: b.cli });
  b.mete(cobrar({ ...b.sello("2026-12-10"), clienteId: b.cli, monto: 685, medio: "transferencia", hoy: "2026-12-10" }));
  b.mete(retirar({ ...b.sello("2026-12-05"), monto: 1000, destino: "rancho" }));
  b.mete(retirar({ ...b.sello("2026-12-05"), monto: 500, destino: "banco" }));
  b.mete(registrarGasto({ ...b.sello("2026-12-06"), categoria: "Renta", monto: 300, origen: "transferencia" }));
  b.mete(registrarGasto({ ...b.sello("2026-12-06"), categoria: "Lonches", monto: 50, origen: "otro", quienPuso: "Alguien de prueba" }));
  b.mete(ajustarExistencia({ ...b.sello("2026-12-07"), productoId: b.chile, kilos: 2, causa: "merma", nota: "se mojó" }));
  return { ...b, get evs() { return b.evs; }, fiado };
}

test("la_bodega_le_debe_al_rancho_lo_que_ya_cobro_de_su_producto_menos_lo_que_el_rancho_ya_tiene", () => {
  const b = mes(), c = cuentaConElRancho(b.evs);
  // cobrado: 20×77 de contado + 10×77 por transferencia + la parte del rancho del cobro del fiado (685 × 770/1370)
  assert.equal(c.por.cobrado, 1540 + 770 + 385);
  assert.equal(c.por.transferencia, -(770 + 685), "toda transferencia de un cliente cayó a la cuenta de la familia, sea de lo que sea");
  assert.equal(c.por.efectivo, -1500, "lo que se llevó al rancho y lo depositado al banco: los dos caen del lado del rancho");
  assert.equal(c.por.pagado, 4000 + 300, "lo que la familia pagó por transferencia a nombre de la bodega");
  assert.equal(c.saldo, 1540 + 770 + 385 - 770 - 685 - 1500 + 4000 + 300);
  assert.equal(c.porCobrarDelRancho, 385, "lo del rancho vendido y sin cobrar todavía no es deuda de la bodega");
  assert.deepEqual(c.aparte, { alBanco: 0, deSuBolsa: 50 }, "lo que alguien puso de su bolsa va aparte y no cuenta");
  assert.equal(c.movimientos.reduce((s, m) => s + m.monto, 0), c.saldo);
});

test("una_venta_de_puro_producto_de_terceros_en_efectivo_no_mueve_la_cuenta_con_el_rancho", () => {
  const b = bodega();
  b.mete(registrarCompra({ ...b.sello("2026-12-02"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 50, precio: 80 }] }));
  b.vende("2026-12-03", "efectivo", [{ productoId: b.chile, kilos: 10 }]);
  const c = cuentaConElRancho(b.evs);
  assert.equal(c.saldo, 0); assert.equal(c.movimientos.length, 0);
});

test("lo_cancelado_no_cuenta_en_la_cuenta_ni_en_el_resultado", () => {
  const b = bodega();
  const v = b.vende("2026-12-03", "transferencia", [{ productoId: b.ajo, kilos: 10 }]);
  const r = cancelarVenta(v, { motivo: "prueba", quien: { id: "u1", nombre: "Encargado de prueba" }, cuando: "2026-12-03T13:00:00Z" }); assert.ok(r.ok);
  const evs = b.evs.map(e => e.id === v.id ? r.evento : e);
  assert.equal(cuentaConElRancho(evs).movimientos.length, 0);
  assert.equal(resultadoDeLaBodega(evs).ventas, 0);
});

test("la_cuenta_se_puede_ver_a_una_fecha", () => {
  const b = mes();
  const c = cuentaConElRancho(b.evs, { hasta: "2026-12-04" });
  assert.equal(c.por.cobrado, 1540 + 770); assert.equal(c.por.efectivo, 0); assert.equal(c.por.pagado, 4000);
  assert.equal(c.porCobrarDelRancho, 770, "a esa fecha el fiado no se había cobrado nada");
});

test("lo_de_terceros_deja_venta_menos_lo_que_costaba_ese_dia_y_una_compra_posterior_no_lo_cambia", () => {
  const b = mes();
  let r = resultadoDeLaBodega(b.evs, { desde: "2026-12-01", hasta: "2026-12-31" });
  assert.equal(r.terceros.ventas, 1800); assert.equal(r.terceros.costo, 1200); assert.equal(r.terceros.bruta, 600); assert.ok(r.terceros.completo);
  assert.equal(r.mermas.costo, 160); assert.equal(r.gastos.total, 350);
  assert.equal(r.propia, 600 - 160 - 350);
  b.mete(registrarCompra({ ...b.sello("2026-12-20"), proveedorId: b.prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 50, precio: 100 }] }));
  r = resultadoDeLaBodega(b.evs, { desde: "2026-12-01", hasta: "2026-12-31" });
  assert.equal(r.terceros.costo, 1200, "lo que ya se vendió se queda con su costo de entonces");
});

test("lo_vendido_de_terceros_sin_ninguna_compra_antes_no_tiene_costo_y_se_dice_no_es_cero", () => {
  const b = bodega();
  b.vende("2026-12-03", "efectivo", [{ productoId: b.chile, kilos: 10 }]);
  const r = resultadoDeLaBodega(b.evs);
  assert.equal(r.terceros.sinCosto, 1200); assert.equal(r.terceros.completo, false); assert.equal(r.terceros.bruta, 0, "sobre lo que no tiene costo no se dice utilidad");
});

test("sin_el_costo_del_rancho_no_se_dice_cuanto_dejo_su_producto_ni_la_celula", () => {
  const b = mes(), r = resultadoDeLaBodega(b.evs);
  assert.equal(r.rancho.ventas, 3080); assert.equal(r.rancho.kilos, 40);
  assert.equal(r.rancho.sinCosto, 3080); assert.equal(r.rancho.completo, false); assert.equal(r.celula, null);
  assert.equal(r.rancho.filas[0].nombre, "Ajo"); assert.equal(r.rancho.filas[0].precio, 77); assert.equal(r.rancho.filas[0].bruta, null);
});

test("el_costo_del_rancho_lo_dice_una_persona_con_fecha_y_de_donde_sale_y_vale_el_de_ese_dia", () => {
  const b = mes();
  assert.match(decirCostoDelRancho({ ...b.sello("2026-12-08"), categoria: "Ajo", costo: 30, desde: "2026-12-01" }).dice, /de dónde sale/);
  assert.match(decirCostoDelRancho({ ...b.sello("2026-12-08"), categoria: "Ajo", costo: 0, desde: "2026-12-01", nota: "costo del ciclo entre kilos" }).dice, /costo por kilo/);
  const e = b.mete(decirCostoDelRancho({ ...b.sello("2026-12-08"), categoria: "Ajo", costo: 30, desde: "2026-12-01", nota: "costo del ciclo entre kilos" }));
  assert.equal(e.tipo, T_COSTO_RANCHO); assert.equal(esDeBodega(e.tipo), false, "es un hecho del rancho: a la cuenta de la bodega no le llega");
  let r = resultadoDeLaBodega(b.evs);
  assert.equal(r.rancho.costo, 1200); assert.equal(r.rancho.bruta, 1880); assert.ok(r.rancho.completo);
  assert.equal(r.celula, r.propia + 1880);
  // Cambia desde el 4: lo vendido el 3 se queda con 30 y lo del 4 lleva 35.
  b.mete(decirCostoDelRancho({ ...b.sello("2026-12-09"), categoria: "ajo", costo: 35, desde: "2026-12-04", nota: "entró el flete" }));
  r = resultadoDeLaBodega(b.evs);
  assert.equal(r.rancho.costo, 30 * 30 + 10 * 35);
  assert.equal(costoDelRanchoEn(costosDelRancho(b.evs), "ajo", "2026-11-30"), null, "antes del primer «desde» no se sabe");
  assert.equal(costosDelRancho(b.evs).length, 2, "el anterior se queda en el historial");
});

test("quien_no_tiene_las_cuentas_del_rancho_no_ve_el_costo_ni_la_utilidad_de_lo_del_rancho", () => {
  const b = mes();
  b.mete(decirCostoDelRancho({ ...b.sello("2026-12-08"), categoria: "Ajo", costo: 30, desde: "2026-12-01", nota: "costo del ciclo entre kilos" }));
  const r = resultadoDeLaBodega(b.evs, { conCostoDelRancho: false });
  assert.equal(r.rancho.ventas, 3080); assert.equal(r.rancho.bruta, null); assert.equal(r.rancho.costo, 0); assert.equal(r.celula, null);
  assert.equal(r.propia, 90, "lo propio de la bodega sí lo ve");
});

test("el_resultado_respeta_el_periodo", () => {
  const b = mes();
  const r = resultadoDeLaBodega(b.evs, { desde: "2026-12-04", hasta: "2026-12-04" });
  assert.equal(r.tickets, 1); assert.equal(r.terceros.ventas, 600); assert.equal(r.rancho.ventas, 770); assert.equal(r.gastos.total, 0); assert.equal(r.mermas.costo, 0);
});

test("por_canal_dice_kilos_precio_y_dias_a_cobro_de_la_bodega_y_lo_vendido_desde_el_rancho_sin_sumarlos", () => {
  const b = mes();
  const c = porCanal({ eventos: b.evs, ingresos: [{ fecha: "2026-12-05", monto: 50000, cantidad: 1000 }, { fecha: "2026-11-05", monto: 9 }], desde: "2026-12-01", hasta: "2026-12-31" });
  assert.equal(c.bodega.importe, 3080); assert.equal(c.bodega.kilos, 40); assert.equal(c.bodega.precio, 77);
  assert.equal(c.bodega.porCobrar, 385); assert.equal(c.bodega.diasACobro, 0, "las dos de contado; la fiada todavía no acaba de cobrarse y no cuenta");
  assert.deepEqual(c.rancho, { importe: 50000, ventas: 1, cantidad: 1000 });
  assert.equal(c.enBodega, 60, "lo del rancho que sigue en la bodega, en kilos y sin valor");
  assert.equal(c.total, undefined, "no hay un total que junte los dos canales");
  // Ya cobrada completa, la fiada cuenta sus días: del 4 al 12.
  b.mete(cobrar({ ...b.sello("2026-12-12"), clienteId: b.cli, monto: 685, medio: "efectivo", hoy: "2026-12-12" }));
  const d = porCanal({ eventos: b.evs, desde: "2026-12-01", hasta: "2026-12-31" });
  assert.equal(d.bodega.porCobrar, 0); assert.equal(d.bodega.diasACobro, Math.round(8 / 3 * 10) / 10);
});

test("nada_de_esto_entra_a_las_cuentas_del_rancho_ni_escribe_otra_cosa_que_el_costo_dicho", () => {
  for (const f of ["resultado.js", "cierreMes.js", "pagos.js", "caja.js", "indirectos.js", "socios.js", "cuentaSocios.js", "movimientos.js", "costoRaya.js", "conciliacion.js", "periodos.js"]) {
    const s = fs.readFileSync(new URL("./" + f, import.meta.url), "utf8");
    assert.ok(!/cuentaBodega\.js|rancho_costo_kilo/.test(s), f + " lee la cuenta de la bodega");
  }
  const s = fs.readFileSync(new URL("./cuentaBodega.js", import.meta.url), "utf8");
  assert.equal((s.match(/nuevoEvento\(/g) || []).length, 1, "sólo nace un hecho aquí: el costo que dice una persona");
  assert.ok(!/\bfetch\(|localStorage|supabase/.test(s));
});

test("por_canal_dice_lo_mismo_que_finanzas_tambien_de_lo_que_la_bodega_tomo_antes_de_la_app", () => {
  // 23 dic: con diez camiones de chile por la báscula y un año de libros, decía «a través de la bodega $0» y «desde el rancho, nada».
  const c = porCanal({ eventos: [], desde: "2026-01-01", hasta: "2026-12-31", ingresos: [
    { id: "b1", _de: "bodega", delLibro: true, fecha: "2026-03-05", monto: 1000 }, { id: "b2", _de: "bodega", delLibro: true, fecha: "2025-03-05", monto: 77 }, { id: "b3", _de: "bodega", fecha: "2026-11-05", monto: 9 },
    { id: "s1", _de: "bascula", fecha: "2026-11-10", monto: 5000, cantidad: 100 }, { id: "g1", fecha: "2026-06-10", monto: 200 }] });
  assert.equal(c.bodega.deLosLibros, 1000, "lo de la app no va aquí: sale de sus ventas"); assert.deepEqual(c.rancho, { importe: 5200, ventas: 2, cantidad: 100 });
  assert.equal(c.enBodega, null, "si nadie ha anotado ni contado lo del rancho, no se sabe: no es cero");
});
