// Clientes, productos e importes INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import { guardarProducto, ponerPrecio, guardarCliente, prepararVenta, guardarProveedor, registrarCompra, contarExistencia, T_DIA_ANTES } from "./bodega.js";
import { nuevoEvento, cancelarEvento } from "./eventos.js";
import { sumarDias } from "./calculos.js";
import { ventasPorDia, diaDelRespaldo, pronosticoDe, calendarioDelMes, elDiaDeHoy, avisosDeBodega, rankingsDelPeriodo, ordenDeCobranza } from "./resumenBodega.js";
import { historiaDeLaBodega } from "./historiaBodega.js";

const Q = { id: "u1", nombre: "ENCARGADO DE PRUEBA", rol: "bodega" };
let n = 0;
const at = (fecha, hora = "16:00") => ({ cuando: `${fecha}T${hora}:${String(++n % 60).padStart(2, "0")}Z`, fecha, azar: `0.${String(n).padStart(6, "0")}`, quien: Q });
const mete = (ev, r) => { assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };
function base() {
  const ev = [];
  const ajo = mete(ev, guardarProducto({ eventos: ev, nombre: "Ajo de prueba", clase: "rancho", categoria: "Ajos", ...at("2026-10-01", "08:00") })).datos.productoId;
  const chile = mete(ev, guardarProducto({ eventos: ev, nombre: "Chile de prueba", clase: "terceros", categoria: "Chiles", ...at("2026-10-01", "08:00") })).datos.productoId;
  mete(ev, ponerPrecio({ eventos: ev, productoId: ajo, precio: 70, ...at("2026-10-01", "08:10") }));
  mete(ev, ponerPrecio({ eventos: ev, productoId: chile, precio: 100, ...at("2026-10-01", "08:10") }));
  const cli = mete(ev, guardarCliente({ eventos: ev, nombre: "Cliente uno de prueba", ...at("2026-10-01", "08:20") })).datos.clienteId;
  return { ev, ajo, chile, cli };
}
const vende = (b, fecha, kilos, extra = {}) => mete(b.ev, prepararVenta({ eventos: b.ev, formaPago: "efectivo", aparato: "pc", renglones: [{ productoId: b.ajo, kilos }], ...at(fecha, "12:00"), ...extra }));

test("sin_tres_dias_iguales_no_hay_pronostico_y_se_dice_cuantos_hay", () => {
  const b = base();
  vende(b, "2026-12-01", 10); vende(b, "2026-12-08", 20);       // dos martes
  const p = pronosticoDe(ventasPorDia(b.ev), "2026-12-15");
  assert.equal(p.hay, false); assert.equal(p.base, 2);
});

test("el_pronostico_es_el_promedio_de_los_mismos_dias_y_dice_su_rango", () => {
  const b = base();
  vende(b, "2026-11-24", 10); vende(b, "2026-12-01", 20); vende(b, "2026-12-08", 30); // martes: 700, 1400, 2100
  vende(b, "2026-12-09", 100);                                                        // un miércoles no cuenta
  const p = pronosticoDe(ventasPorDia(b.ev), "2026-12-15");
  assert.equal(p.hay, true); assert.equal(p.base, 3);
  assert.equal(p.ventas, 1400); assert.equal(p.minimo, 700); assert.equal(p.maximo, 2100);
});

test("lo_del_programa_anterior_cuenta_para_el_pronostico_pero_un_dia_de_aqui_no_se_suma_dos_veces", () => {
  const b = base();
  for (const [f, v] of [["2026-11-24", 1000], ["2026-12-01", 2000], ["2026-12-08", 3000]])
    b.ev.push(nuevoEvento({ id: `${T_DIA_ANTES}-${f}`, tipo: T_DIA_ANTES, ...at(f, "09:00"), datos: { fecha: f, ventas: v, tickets: 5, clientes: [b.cli] } }));
  vende(b, "2026-12-08", 10);   // ese día ya tiene ventas aquí: vale lo de aquí (700), no lo de antes
  const dias = ventasPorDia(b.ev);
  assert.equal(dias.find(d => d.fecha === "2026-12-08").ventas, 700);
  const p = pronosticoDe(dias, "2026-12-15");
  assert.equal(p.ventas, Math.round((1000 + 2000 + 700) / 3 * 100) / 100);
  assert.deepEqual(p.suelen.map(x => x.clienteId), [b.cli], "el cliente vino 2 de 3 martes");
});

test("el_calendario_dice_lo_vendido_hasta_hoy_y_el_pronostico_desde_hoy", () => {
  const b = base();
  vende(b, "2026-12-01", 10); vende(b, "2026-12-08", 10); vende(b, "2026-11-24", 10); vende(b, "2026-11-17", 10);
  const cal = calendarioDelMes(b.ev, "2026-12", "2026-12-10");
  assert.equal(cal.length, 31);
  assert.equal(cal.find(d => d.fecha === "2026-12-08").real.ventas, 700);
  assert.equal(cal.find(d => d.fecha === "2026-12-08").pronostico, null);
  assert.equal(cal.find(d => d.fecha === "2026-12-15").pronostico.ventas, 700);
  assert.equal(cal.find(d => d.fecha === "2026-12-16").sinBase, 0, "los miércoles no tienen base");
});

test("hoy_no_cuenta_lo_cancelado_y_dice_lo_que_quedo_por_cobrar", () => {
  const b = base(), hoy = "2026-12-15";
  vende(b, hoy, 10); vende(b, hoy, 5, { clienteId: b.cli, formaPago: "credito" });
  const mal = vende(b, hoy, 100); b.ev[b.ev.indexOf(mal)] = cancelarEvento(mal, { motivo: "prueba", quien: Q, cuando: `${hoy}T18:00:00Z` });
  const h = elDiaDeHoy(b.ev, hoy);
  assert.equal(h.ventas, 1050); assert.equal(h.tickets, 2); assert.equal(h.porCobrar, 350);
  assert.equal(h.productos[0].kilos, 15);
});

test("los_avisos_dicen_la_cobranza_vieja_el_margen_bajo_y_al_cliente_que_dejo_de_venir", () => {
  const b = base(), hoy = "2026-12-15";
  vende(b, "2026-11-20", 5, { clienteId: b.cli, formaPago: "credito" });             // 25 días sin pagar
  for (const f of ["2026-10-01", "2026-10-08", "2026-10-15", "2026-10-22"]) vende(b, f, 1, { clienteId: b.cli });
  const prov = mete(b.ev, guardarProveedor({ eventos: b.ev, nombre: "Proveedor de prueba", ...at("2026-12-01", "08:00") })).datos.proveedorId;
  mete(b.ev, contarExistencia({ eventos: b.ev, productoId: b.chile, kilos: 0, ...at("2026-12-01", "08:30") }));
  mete(b.ev, registrarCompra({ eventos: b.ev, proveedorId: prov, pago: "caja", renglones: [{ productoId: b.chile, kilos: 100, precio: 95 }], ...at("2026-12-02", "09:00") }));
  const a = avisosDeBodega(b.ev, hoy);
  assert.equal(a.cobranza.length, 1); assert.equal(a.cobranza[0].dias, 25);
  assert.equal(a.margen.length, 0, "deja poco (5%) pero no va abajo del costo: no hay umbral, no se avisa");
  assert.equal(a.ausentes.length, 1, "compraba cada semana y lleva 25 días sin venir");
  assert.equal(a.ausentes[0].cadaCuanto, 13, "cinco compras en 50 días");
});

test("los_mejores_clientes_no_mezclan_al_cliente_general", () => {
  const b = base();
  vende(b, "2026-12-10", 10); vende(b, "2026-12-10", 3, { clienteId: b.cli });
  const r = rankingsDelPeriodo(b.ev, "2026-12-01", "2026-12-31");
  assert.deepEqual(r.clientes, [{ label: "Cliente uno de prueba", valor: 210 }]); assert.equal(r.general, 700);
  assert.equal(r.porProducto[0].valor, 910);
});

test("la_cobranza_no_tiene_dias_de_corte_y_va_de_la_deuda_mas_vieja_a_la_mas_nueva", () => {
  const b = base(), hoy = "2026-12-15";
  const otro = mete(b.ev, guardarCliente({ eventos: b.ev, nombre: "Cliente dos de prueba", ...at("2026-10-01", "08:30") })).datos.clienteId;
  vende(b, "2026-12-14", 100, { clienteId: otro, formaPago: "credito" });   // debe mucho, de ayer
  vende(b, "2026-12-01", 1, { clienteId: b.cli, formaPago: "credito" });    // debe poco, de hace dos semanas
  const a = avisosDeBodega(b.ev, hoy);
  assert.deepEqual(a.cobranza.map(c => [c.cliente, c.dias]), [["Cliente uno de prueba", 14], ["Cliente dos de prueba", 1]], "aunque sea de ayer, sale");
  assert.deepEqual(ordenDeCobranza(a.cobranza, "importe").map(c => c.cliente)[0], "Cliente dos de prueba");
});

test("el_dia_en_que_se_saco_el_respaldo_cuenta_en_el_mes_y_no_en_el_pronostico", () => {
  const Q0 = { id: "u1", nombre: "ADMIN DE PRUEBA" }, origen = { de: "programa_anterior", hasta: "2026-12-21" };
  const dia = (fecha, ventas, tickets) => ({ id: `d-${fecha}`, tipo: "bod_dia_antes", estado: "vigente", fecha: "2026-12-21", cuando: "2026-12-21T18:00:00Z", capturado: "2026-12-21T18:00:00Z", quien: Q0, datos: { fecha, ventas, tickets, clientes: [], origen } });
  const mes = (ventas, tickets) => ({ id: "h-12", tipo: "bod_historico", estado: "vigente", fecha: "2026-12-21", cuando: "2026-12-21T18:00:00Z", capturado: "2026-12-21T18:00:00Z", quien: Q0, datos: { mes: "2026-12", ventas, tickets, rancho: { importe: 0 }, terceros: { importe: 0 }, productos: [], origen } });
  const evs = [dia("2026-12-18", 1000, 4), dia("2026-12-19", 2000.5, 6), mes(3500.75, 13)];
  assert.deepEqual(diaDelRespaldo(evs), { fecha: "2026-12-21", ventas: 500.25, tickets: 3 });
  assert.equal(historiaDeLaBodega(evs, { desde: "2026-12-01", hasta: "2026-12-31", hoy: "2026-12-23" }).total.ventas, 3500.75, "los días suman lo del mes");
  const c = calendarioDelMes(evs, "2026-12", "2026-12-23").find(x => x.fecha === "2026-12-21"); assert.equal(c.real.ventas, 500.25); assert.equal(c.real.parcial, true);
  assert.ok(!ventasPorDia(evs).some(x => x.fecha === "2026-12-21"), "a medias no entra a ningún promedio");
  assert.equal(diaDelRespaldo([dia("2026-12-18", 1000, 4), dia("2026-12-19", 2500.75, 9), mes(3500.75, 13)]), null, "si ese día no vendió, no hay nada que decir");
  assert.equal(diaDelRespaldo([mes(3500.75, 13)]), null, "sin los días no se sabe de cuál es");
});

test("cada_dia_de_las_graficas_trae_su_fecha_completa_y_en_enero_los_de_diciembre_son_del_año_pasado", () => {
  const b = base(); vende(b, "2026-12-31", 1); vende(b, "2027-01-02", 2);
  assert.deepEqual(rankingsDelPeriodo(b.ev, "2026-12-28", "2027-01-03").porDia.map(x => [x.label, x.fecha]), [["31/12", "2026-12-31"], ["02/01", "2027-01-02"]]);
});

// 25 dic: de Navidad el calendario pronosticaba $33,159 y a qué clientes esperar. El año pasado ese día no se abrió, y los de junto sí.
test("el_dia_que_el_ano_pasado_no_se_abrio_no_se_pronostica", () => {
  const dia = (fecha, ventas = 1000) => ({ fecha, ventas, tickets: 5, clientes: new Set(["c1"]) }), ahora = ["2026-12-04", "2026-12-11", "2026-12-18"].map(f => dia(f));
  const antes = [-4, -3, -2, -1, 1, 2, 3, 4].map(k => dia(sumarDias("2025-12-25", k))), p = pronosticoDe([...antes, ...ahora], "2026-12-25");
  assert.deepEqual([p.hay, p.cerro], [false, "2025-12-25"]);
  assert.equal(pronosticoDe([...antes, dia("2025-12-25"), ...ahora], "2026-12-25").hay, true, "si se abrió, sí"); assert.equal(pronosticoDe(ahora, "2026-12-25").hay, true, "sin lo del año pasado no se sabe: se pronostica como siempre");
  assert.equal(pronosticoDe([dia("2025-12-20"), ...ahora], "2026-12-25").hay, true, "con un año pasado a medias tampoco se supone que cerró"); assert.equal(pronosticoDe([...antes, ...ahora], "2026-12-18").hay, false, "faltan viernes"); assert.equal(pronosticoDe([...antes, ...ahora], "2026-12-18").cerro, undefined);
});
