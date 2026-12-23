// REVISIÓN A FONDO DE LAS CUENTAS DE LA BODEGA Y DEL DISEÑADOR (22 dic 2026). Productos, nombres e importes INVENTADOS.
// Cada error encontrado deja su prueba, y cientos de semanas de bodega al azar donde el dinero, los kilos y la cuenta con
// el rancho tienen que cuadrar entre sí.
import { test } from "node:test";
import assert from "node:assert/strict";
import { guardarProducto, ponerPrecio, guardarCliente, prepararVenta, guardarProveedor, registrarCompra, pagarAProveedor, recibirDelRancho, ajustarExistencia, contarExistencia, cobrar, cancelarVenta, cobrosDe,
  ventasPorCobrar, registrarGasto, retirar, ponerFondo, cajaDelDia, cerrarCaja, existenciasDeBodega, saldosDeProveedores, ventasDe, CLIENTE_GENERAL } from "./bodega.js";
import { cancelarEvento } from "./eventos.js";
import { cuentaConElRancho, resultadoDeLaBodega } from "./cuentaBodega.js";
import { valuacionDelInventario } from "./valuacionBodega.js";
import { reporteDeLaBodega } from "./reporteBodega.js";
import { armarReporte } from "./disenador.js";
import { sumarDinero, sumarDias } from "./calculos.js";

const Q = { id: "u1", nombre: "ENCARGADO DE PRUEBA", rol: "bodega" };
function bodega() {
  let n = 0; const ev = [];
  const at = (fecha) => { n++; return { cuando: new Date(Date.parse(`${fecha}T13:00:00Z`) + n * 1000).toISOString(), fecha, azar: (n % 9973) / 1e4 + n / 1e8, quien: Q }; };
  const mete = (r) => { assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };
  const producto = (nombre, clase) => { const id = mete(guardarProducto({ eventos: ev, nombre, clase, categoria: clase === "rancho" ? "Ajo" : "Granos", ...at("2026-11-01") })).datos.productoId; mete(ponerPrecio({ eventos: ev, productoId: id, precio: 30, ...at("2026-11-01") })); return id; };
  return { ev, at, mete, producto, cliente: (nombre) => mete(guardarCliente({ eventos: ev, nombre, ...at("2026-11-01") })).datos.clienteId, prov: () => mete(guardarProveedor({ eventos: ev, nombre: "Proveedor de prueba", ...at("2026-11-01") })).datos.proveedorId };
}

test("agrupar_por_concepto_no_duplica_las_jornadas_ni_lo_aplicado", () => {
  const r = { id: "1", tipo: "costo", fecha: "2026-12-01", monto: 700, que: { manoDeObra: 500, insumos: 200 }, jornadas: 1, insumos: [{ nombre: "Urea", unidad: "kg", cantidad: 10, costo: 200 }], cultivo: "Ajo", actividad: "Fertilizar", momento: "cultivo", ciclo: { clave: "a", nombre: "Ajo", orden: "1" } };
  for (const agrupar of [["ciclo"], ["concepto"], ["ciclo", "concepto"]]) {
    const t = armarReporte([r], { agrupar, periodo: "todo", conceptos: true, extras: ["jornadas", "insumos"] }, { hoy: "2026-12-22" }).total;
    assert.deepEqual([t.costo, t.jornadas, t.porJornada, t.aplicado.length, t.aplicado[0].cantidad, t.aplicado[0].costo], [700, 1, 500, 1, 10, 200], agrupar.join());
  }
});
test("lo_vendido_antes_de_anotar_la_compra_no_se_queda_tambien_en_el_inventario", () => {
  const b = bodega(), f = b.producto("Frijol", "terceros"), p = b.prov();
  b.mete(prepararVenta({ eventos: b.ev, formaPago: "efectivo", renglones: [{ productoId: f, kilos: 5 }], ...b.at("2026-12-01") }));
  b.mete(registrarCompra({ eventos: b.ev, proveedorId: p, pago: "caja", renglones: [{ productoId: f, kilos: 20, precio: 10 }], ...b.at("2026-12-02") }));
  const x = valuacionDelInventario(b.ev, {}).productos[0];
  assert.equal(x.finalKilos, 15);
  for (const k of ["peps", "promedio"]) { assert.equal(x.metodos[k].inventarioFinal, 150, k); assert.equal(x.metodos[k].costoVentas, 50, k); assert.equal(x.metodos[k].sinCosto, 0, k); assert.ok(x.metodos[k].cuadra); }
});
test("una_nota_pagada_en_abonos_deja_al_rancho_exactamente_lo_suyo", () => {
  const b = bodega(), a = b.producto("Ajo", "rancho"), f = b.producto("Frijol", "terceros"), c = b.cliente("Cliente uno");
  const v = b.mete(prepararVenta({ eventos: b.ev, clienteId: c, formaPago: "credito", renglones: [{ productoId: a, kilos: 1, precio: 33.33 }, { productoId: f, kilos: 1, precio: 66.68 }], ...b.at("2026-12-01") }));
  for (const m of [0.01, 0.02, 33.33, 16.67, 49.98]) b.mete(cobrar({ eventos: b.ev, clienteId: c, monto: m, medio: "efectivo", ...b.at("2026-12-02") }));
  assert.equal(v.datos.total, 100.01); const k = cuentaConElRancho(b.ev); assert.equal(k.saldo, 33.33); assert.equal(k.porCobrarDelRancho, 0);
});
test("una_venta_con_abonos_no_se_cancela_hasta_cancelar_el_cobro", () => {
  const b = bodega(), a = b.producto("Ajo", "rancho"), c = b.cliente("Cliente uno");
  const v = b.mete(prepararVenta({ eventos: b.ev, clienteId: c, formaPago: "credito", renglones: [{ productoId: a, kilos: 10 }], ...b.at("2026-12-01") }));
  const cobro = b.mete(cobrar({ eventos: b.ev, clienteId: c, monto: 100, medio: "efectivo", ...b.at("2026-12-02") })), pide = () => cancelarVenta(v, { eventos: b.ev, motivo: "lo regresó", quien: Q, cuando: "2026-12-03T15:00:00Z" });
  assert.equal(pide().ok, false); assert.match(pide().dice, /\$100/);
  b.ev[b.ev.indexOf(cobro)] = cancelarEvento(cobro, { motivo: "se le regresó su dinero", quien: Q, cuando: "2026-12-03T14:00:00Z" }).evento;
  assert.ok(pide().ok);
});

const semilla = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
test("en_cientos_de_semanas_de_bodega_al_azar_el_dinero_los_kilos_y_la_cuenta_con_el_rancho_cuadran", () => {
  for (let s = 1; s <= 150; s++) {
    const R = semilla(s), de = (...l) => l[Math.floor(R() * l.length)], k = (m) => 0.5 + Math.floor(R() * m * 1000) / 1000, pesos = (m) => 0.01 + Math.floor(R() * m * 100) / 100;
    const b = bodega(), ajo = b.producto("Ajo", "rancho"), fri = b.producto("Frijol", "terceros"), cha = b.producto("Chile", "terceros"), c = [b.cliente("Cliente uno"), b.cliente("Cliente dos")], p = b.prov(), D = "2026-12-07";
    b.mete(ponerFondo({ monto: 1000, ...b.at(D) }));
    let efectivo = 1000;
    for (let i = 0; i < 6; i++) {
      const f = sumarDias(D, i);
      for (let j = 0; j < 6; j++) {
        const que = R();
        if (que < 0.4) { const forma = de("efectivo", "transferencia", "credito", "pendiente"), v = b.mete(prepararVenta({ eventos: b.ev, clienteId: ["credito", "pendiente"].includes(forma) ? de(...c) : de(CLIENTE_GENERAL.id, ...c), formaPago: forma, renglones: [{ productoId: ajo, kilos: k(30), precio: pesos(80) + 1 }, { productoId: de(fri, cha), kilos: k(30), precio: pesos(80) + 1 }].slice(R() < 0.3 ? 1 : 0), ...b.at(f) }));
          if (forma === "efectivo") efectivo = sumarDinero(efectivo, v.datos.total);
          if (R() < 0.1) { const x = cancelarVenta(v, { eventos: b.ev, motivo: "se equivocó", quien: Q, cuando: `${f}T23:00:00Z` }); if (x.ok) { b.ev[b.ev.indexOf(v)] = x.evento; if (forma === "efectivo") efectivo = sumarDinero(efectivo, -v.datos.total); } } }
        else if (que < 0.6) { const quien = de(...c), debe = sumarDinero(...ventasPorCobrar(b.ev, f).filter(x => x.clienteId === quien).map(x => x.falta), 0); if (debe > 0) { const m = R() < 0.5 ? debe : Math.max(0.01, Math.floor(debe * R() * 100) / 100), medio = de("efectivo", "transferencia"); b.mete(cobrar({ eventos: b.ev, clienteId: quien, monto: m, medio, ...b.at(f) })); if (medio === "efectivo") efectivo = sumarDinero(efectivo, m); } }
        else if (que < 0.75) { const pago = de("caja", "transferencia", "credito"), x = b.mete(registrarCompra({ eventos: b.ev, proveedorId: p, pago, renglones: [{ productoId: de(fri, cha), kilos: k(60), precio: pesos(40) }], ...b.at(f) })); if (pago === "caja") efectivo = sumarDinero(efectivo, -x.datos.total); }
        else if (que < 0.8) { const debe = saldosDeProveedores(b.ev)[0]?.debe || 0; if (debe > 0) { const medio = de("caja", "transferencia"); b.mete(pagarAProveedor({ eventos: b.ev, proveedorId: p, monto: debe, medio, ...b.at(f) })); if (medio === "caja") efectivo = sumarDinero(efectivo, -debe); } }
        else if (que < 0.85) b.mete(recibirDelRancho({ eventos: b.ev, productoId: ajo, kilos: k(100), ...b.at(f) }));
        else if (que < 0.9) b.mete(R() < 0.5 ? ajustarExistencia({ eventos: b.ev, productoId: de(ajo, fri), kilos: k(3), causa: "merma", ...b.at(f) }) : contarExistencia({ eventos: b.ev, productoId: de(ajo, fri, cha), kilos: k(80), ...b.at(f) }));
        else if (que < 0.95) { const m = pesos(200); b.mete(registrarGasto({ categoria: "Flete", monto: m, origen: "caja", ...b.at(f) })); efectivo = sumarDinero(efectivo, -m); }
        else { const m = pesos(300); b.mete(retirar({ monto: m, destino: "rancho", ...b.at(f) })); efectivo = sumarDinero(efectivo, -m); }
      }
      const caja = cajaDelDia(b.ev, f); assert.equal(caja.esperado, efectivo, `caja ${s} ${f}`);
      if (efectivo >= 0) b.mete(cerrarCaja({ eventos: b.ev, contado: efectivo, ...b.at(f) })); else { efectivo = 500; b.mete(ponerFondo({ monto: 500, ...b.at(sumarDias(f, 1)) })); }
    }
    const fin = sumarDias(D, 5), v = ventasDe(b.ev).filter(x => !x.cancelada), por = cuentaConElRancho(b.ev), suyo = sumarDinero(...v.flatMap(x => x.renglones.filter(r => r.clase === "rancho").map(r => r.importe)), 0);
    assert.equal(sumarDinero(por.por.cobrado, por.porCobrarDelRancho), suyo, `rancho ${s}: lo cobrado más lo que falta es lo vendido del rancho`);
    assert.equal(sumarDinero(...ventasPorCobrar(b.ev).map(x => x.falta), ...cobrosDe(b.ev).map(x => x.monto), 0), sumarDinero(...v.filter(x => ["credito", "pendiente"].includes(x.formaPago)).map(x => x.total), 0), `crédito ${s}`);
    const val = valuacionDelInventario(b.ev, {}), hay = existenciasDeBodega(b.ev);
    for (const x of val.productos) { assert.equal(x.finalKilos, hay.find(y => y.productoId === x.productoId).kilos, `kilos ${s}`); for (const m of Object.values(x.metodos)) { assert.ok(m.cuadra, `valuación ${s}`); assert.ok(m.inventarioFinal >= 0 && (x.finalKilos > 0.0005 || m.inventarioFinal === 0), `sin kilos no hay valor ${s}`); } }
    const r = resultadoDeLaBodega(b.ev, {}), rep = reporteDeLaBodega(b.ev, { desde: D, hasta: fin, hoy: fin, agrupar: ["cliente", "producto"] });
    assert.equal(r.ventas, sumarDinero(...v.map(x => x.total), 0)); assert.equal(rep.ventas.total.ventas, r.ventas); assert.ok(rep.ventas.cuadra); assert.equal(rep.rancho.saldo, por.saldo); assert.equal(rep.cobranza.debenTotal, sumarDinero(...ventasPorCobrar(b.ev).map(x => x.falta), 0));
  }
});
