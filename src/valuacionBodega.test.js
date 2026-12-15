// Productos e importes INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import { guardarProducto, ponerPrecio, prepararVenta, guardarProveedor, registrarCompra, contarExistencia, ajustarExistencia } from "./bodega.js";
import { resultadoDeLaBodega } from "./cuentaBodega.js";
import { valuacionDelInventario } from "./valuacionBodega.js";

const Q = { id: "u1", nombre: "ENCARGADO DE PRUEBA", rol: "bodega" };
let n = 0;
const at = (fecha, hora = "10:00") => ({ cuando: `${fecha}T${hora}:${String(++n % 60).padStart(2, "0")}Z`, fecha, azar: `0.${String(n).padStart(6, "0")}`, quien: Q });
const mete = (ev, r) => { assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };
function base() {
  const ev = [];
  const frijol = mete(ev, guardarProducto({ eventos: ev, nombre: "Frijol de prueba", clase: "terceros", categoria: "Granos", ...at("2026-11-01", "07:00") })).datos.productoId;
  mete(ev, ponerPrecio({ eventos: ev, productoId: frijol, precio: 30, ...at("2026-11-01", "07:10") }));
  const prov = mete(ev, guardarProveedor({ eventos: ev, nombre: "Proveedor de prueba", ...at("2026-11-01", "07:20") })).datos.proveedorId;
  const compra = (f, kilos, precio, h = "09:00") => mete(ev, registrarCompra({ eventos: ev, proveedorId: prov, pago: "caja", renglones: [{ productoId: frijol, kilos, precio }], ...at(f, h) }));
  const vende = (f, kilos, h = "12:00") => mete(ev, prepararVenta({ eventos: ev, formaPago: "efectivo", aparato: "pc", renglones: [{ productoId: frijol, kilos, precio: 30 }], ...at(f, h) }));
  return { ev, frijol, compra, vende };
}

test("peps_ueps_y_promedio_dan_el_costo_de_lo_vendido_y_el_inventario_final_del_libro", () => {
  const b = base();
  b.compra("2026-12-01", 10, 10); b.compra("2026-12-02", 10, 20); b.vende("2026-12-03", 12);
  const v = valuacionDelInventario(b.ev, { desde: "2026-12-01", hasta: "2026-12-31" }), x = v.productos[0].metodos;
  assert.equal(v.ventas, 360);
  assert.equal(x.peps.costoVentas, 140); assert.equal(x.peps.inventarioFinal, 160);
  assert.equal(x.ueps.costoVentas, 220); assert.equal(x.ueps.inventarioFinal, 80);
  assert.equal(x.promedio.costoVentas, 180); assert.equal(x.promedio.inventarioFinal, 120);
  for (const k of ["peps", "ueps", "promedio"]) { assert.equal(x[k].disponible, 300); assert.ok(x[k].cuadra, k); assert.equal(x[k].utilidad, 360 - x[k].costoVentas); }
});

test("el_promedio_es_el_mismo_costo_que_usa_la_operacion", () => {
  const b = base();
  b.compra("2026-12-01", 10, 10); b.vende("2026-12-02", 4); b.compra("2026-12-03", 20, 25); b.vende("2026-12-04", 10);
  const v = valuacionDelInventario(b.ev, {}), r = resultadoDeLaBodega(b.ev, {});
  assert.equal(v.productos[0].metodos.promedio.costoVentas, r.terceros.costo);
});

test("el_inventario_inicial_del_periodo_es_el_final_del_anterior_con_cada_metodo", () => {
  const b = base();
  b.compra("2026-11-10", 10, 10); b.compra("2026-11-20", 10, 20); b.vende("2026-11-25", 12);
  b.compra("2026-12-05", 5, 30); b.vende("2026-12-06", 5);
  const nov = valuacionDelInventario(b.ev, { desde: "2026-11-01", hasta: "2026-11-30" }).productos[0].metodos;
  const dic = valuacionDelInventario(b.ev, { desde: "2026-12-01", hasta: "2026-12-31" }).productos[0];
  for (const k of ["peps", "ueps", "promedio"]) assert.equal(dic.metodos[k].inventarioInicial, nov[k].inventarioFinal, k);
  assert.equal(dic.inicialKilos, 8); assert.equal(dic.comprasKilos, 5);
  assert.equal(dic.metodos.peps.costoVentas, 100, "PEPS: salen 5 de los de 20");
  assert.equal(dic.metodos.ueps.costoVentas, 150, "UEPS: salen los 5 de 30");
});

test("un_faltante_de_conteo_y_una_merma_salen_aparte_del_costo_de_lo_vendido", () => {
  const b = base();
  b.compra("2026-12-01", 10, 10); b.compra("2026-12-02", 10, 20);
  mete(b.ev, contarExistencia({ eventos: b.ev, productoId: b.frijol, kilos: 18, ...at("2026-12-03") }));
  mete(b.ev, ajustarExistencia({ eventos: b.ev, productoId: b.frijol, kilos: 1, causa: "merma", nota: "se mojó", ...at("2026-12-04") }));
  const p = valuacionDelInventario(b.ev, {}).productos[0], x = p.metodos;
  assert.equal(p.mermasKilos, 3); assert.equal(p.finalKilos, 17);
  assert.equal(x.peps.mermas, 30); assert.equal(x.ueps.mermas, 60);
  for (const k of ["peps", "ueps", "promedio"]) { assert.equal(x[k].costoVentas, 0); assert.ok(x[k].cuadra, k); }
});

test("el_arranque_contado_sin_costo_no_vale_cero_se_dice_sin_costo", () => {
  const b = base();
  mete(b.ev, contarExistencia({ eventos: b.ev, productoId: b.frijol, kilos: 10, ...at("2026-12-01", "07:00") }));
  b.vende("2026-12-02", 4);
  const x = valuacionDelInventario(b.ev, {}).productos[0].metodos;
  for (const k of ["peps", "ueps", "promedio"]) { assert.equal(x[k].costoVentas, 0); assert.equal(x[k].sinCosto, 10, k); }
});
