// Personas y sueldos INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { gastosDe, cajaDelDia, resumenDeGastos, categoriasDeGasto, registrarGasto, TIPOS_DE_BODEGA, CATEGORIA_NOMINA } from "./bodega.js";
import { cancelarEvento } from "./eventos.js";
import { resultadoDeLaBodega } from "./cuentaBodega.js";
import { semanaDe, guardarEmpleado, empleadosDeBodega, darAdelanto, adelantosPendientes, pagarNomina, cuentaDeNomina, nominasDe, nominaDeLaSemana, reciboDeNomina } from "./nominaBodega.js";

const BENI = { id: "u-bodega", nombre: "ENCARGADO DE PRUEBA", rol: "bodega" };
let n = 0;
const at = (fecha, hora = "16:00") => ({ cuando: `${fecha}T${hora}:00Z`, fecha, azar: `0.${String(++n).padStart(6, "0")}`, quien: BENI });
const LUN = "2026-12-14", MIE = "2026-12-16", SAB = "2026-12-19", OTRO_SAB = "2026-12-26";
function base() {
  const ev = [], mete = (r) => { assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };
  const ana = mete(guardarEmpleado({ eventos: ev, nombre: " Ana  Inventada ", sueldoSemana: "2,400", ...at(LUN, "14:00") })).datos.empleadoId;
  const beto = mete(guardarEmpleado({ eventos: ev, nombre: "Beto Inventado", sueldoSemana: 2000, ...at(LUN, "14:01") })).datos.empleadoId;
  return { ev, mete, ana, beto };
}

test("la_semana_va_de_lunes_a_domingo_y_la_gente_se_guarda_con_su_sueldo_por_semana", () => {
  assert.deepEqual(semanaDe(SAB), { semana: LUN, hasta: "2026-12-20" }); assert.deepEqual(semanaDe("2026-12-20"), { semana: LUN, hasta: "2026-12-20" }); assert.equal(semanaDe("2026-12-21").semana, "2026-12-21");
  const { ev, mete, ana } = base();
  assert.deepEqual(empleadosDeBodega(ev).map(p => [p.nombre, p.sueldoSemana, p.activo]), [["Ana Inventada", 2400, true], ["Beto Inventado", 2000, true]]);
  assert.match(guardarEmpleado({ eventos: ev, nombre: "ana inventada", sueldoSemana: 1, ...at(LUN) }).dice, /Ya hay alguien/);
  assert.match(guardarEmpleado({ eventos: ev, nombre: "Otra", sueldoSemana: 0, ...at(LUN) }).dice, /cuánto gana/);
  mete(guardarEmpleado({ eventos: ev, empleadoId: ana, nombre: "Ana Inventada", sueldoSemana: 2600, ...at(MIE) }));
  assert.equal(empleadosDeBodega(ev).find(p => p.id === ana).sueldoSemana, 2600, "vale lo último dicho");
});

test("pagar_la_semana_suma_extras_y_bono_resta_el_descuento_y_el_adelanto_y_deja_escrito_con_que_se_calculo", () => {
  const { ev, mete, ana } = base();
  mete(darAdelanto({ eventos: ev, empleadoId: ana, monto: 500, comentario: "para la luz", ...at(MIE, "15:00") }));
  assert.equal(adelantosPendientes(ev).get(ana), 500);
  assert.deepEqual(cuentaDeNomina({ sueldo: 2400, extras: "200", descuento: 400, bono: 100, adelanto: 300 }), { bruto: 2700, neto: 2000 });
  const pago = { eventos: ev, empleadoId: ana, semana: LUN };
  assert.match(pagarNomina({ ...pago, descuento: 400, ...at(SAB) }).dice, /descuento lleva su motivo/);
  assert.match(pagarNomina({ ...pago, bono: 100, ...at(SAB) }).dice, /bono lleva su motivo/);
  assert.match(pagarNomina({ ...pago, adelanto: 600, ...at(SAB) }).dice, /sólo debe \$500/);
  assert.match(pagarNomina({ ...pago, descuento: 5000, motivoDescuento: "todo", ...at(SAB) }).dice, /más que lo que gana/);
  assert.match(pagarNomina({ ...pago, semana: SAB, ...at(SAB) }).dice, /de qué semana/);
  assert.match(pagarNomina({ ...pago, semana: "2026-12-21", ...at(SAB) }).dice, /todavía no empieza/);
  const e = mete(pagarNomina({ ...pago, extras: 200, motivoExtras: "domingo", descuento: 400, motivoDescuento: "faltó el martes", bono: 100, motivoBono: "inventario", adelanto: 300, origen: "caja", ...at(SAB, "20:00") }));
  assert.deepEqual({ ...e.datos, empleadoId: 0 }, { empleadoId: 0, nombre: "Ana Inventada", semana: LUN, hasta: "2026-12-20", sueldo: 2400, extras: 200, motivoExtras: "domingo", descuento: 400, motivoDescuento: "faltó el martes", bono: 100, motivoBono: "inventario", adelanto: 300, bruto: 2700, neto: 2000, origen: "caja" });
  assert.equal(adelantosPendientes(ev).get(ana), 200, "sigue debiendo lo que no se le descontó");
  assert.match(pagarNomina({ ...pago, ...at(SAB, "20:05") }).dice, /ya se le pagó esa semana/);
  const t = reciboDeNomina(nominasDe(ev)[0], { negocio: "BODEGA DE PRUEBA" }).join("\n");
  for (const x of ["BODEGA DE PRUEBA", "RECIBO DE PAGO", "Trabajador: Ana Inventada", "Sueldo de la semana: $2400.00", "Extras (domingo): $200.00", "Bono (inventario): $100.00", "Descuento (faltó el martes): −$400.00", "Adelantos que se le descuentan: −$300.00", "SE LE ENTREGA: $2000.00", "Efectivo de la caja", "No sustituye un CFDI de nómina"]) assert.ok(t.includes(x), x + "\n" + t);
});

test("nada_se_descuenta_solo_quien_debe_adelantos_cobra_completo_si_nadie_dice_otra_cosa", () => {
  const { ev, mete, beto } = base();
  mete(darAdelanto({ eventos: ev, empleadoId: beto, monto: 800, ...at(MIE) }));
  const e = mete(pagarNomina({ eventos: ev, empleadoId: beto, semana: LUN, ...at(SAB) }));
  assert.equal(e.datos.neto, 2000); assert.equal(e.datos.adelanto, 0); assert.equal(adelantosPendientes(ev).get(beto), 800);
  const src = fs.readFileSync(new URL("./nominaBodega.js", import.meta.url), "utf8");
  assert.ok(!/adelanto\s*=\s*(debe|Math\.min)/.test(src), "el descuento de adelantos nunca se pone solo");
});

test("lo_pagado_y_los_adelantos_salen_solos_como_gasto_de_nomina_una_vez_y_bajan_la_caja_si_fueron_en_efectivo", () => {
  const { ev, mete, ana, beto } = base();
  mete(registrarGasto({ categoria: "Lonches", monto: 150, origen: "caja", ...at(SAB, "15:00") }));
  mete(darAdelanto({ eventos: ev, empleadoId: ana, monto: 500, origen: "caja", ...at(MIE) }));
  const pa = mete(pagarNomina({ eventos: ev, empleadoId: ana, semana: LUN, adelanto: 500, origen: "caja", ...at(SAB, "20:00") }));
  mete(pagarNomina({ eventos: ev, empleadoId: beto, semana: LUN, origen: "transferencia", ...at(SAB, "20:01") }));
  const g = gastosDe(ev).filter(x => x.categoria === CATEGORIA_NOMINA);
  assert.deepEqual(g.map(x => [x.monto, x.origen, x._deNomina]), [[500, "caja", "adelanto"], [1900, "caja", "pago"], [2000, "transferencia", "pago"]]);
  assert.equal(g.reduce((s, x) => s + x.monto, 0), 4400, "adelanto + entregado = lo que ganaron: no se cuenta dos veces");
  assert.equal(cajaDelDia(ev, MIE).gastosDeCaja, 500, "el adelanto sale de la caja el día que se da");
  assert.equal(cajaDelDia(ev, SAB).gastosDeCaja, 2050, "el efectivo entregado y los lonches; la transferencia no");
  assert.equal(resumenDeGastos(ev, LUN, SAB).total, 4550);
  assert.ok(!categoriasDeGasto(ev).includes(CATEGORIA_NOMINA), "y «Nómina» no se ofrece como gasto suelto: se paga en su pestaña");
  assert.equal(resultadoDeLaBodega(ev, { desde: LUN, hasta: SAB }).gastos.total, 4550, "y entra al resultado de la bodega");
  // Cancelar el pago: con su porqué; deja de ser gasto, la semana queda por pagar y el adelanto vuelve a deberse.
  const c = cancelarEvento(pa, { motivo: "se le pagó de más", quien: BENI, cuando: `${SAB}T21:00:00Z` }); assert.ok(c.ok, c.dice); ev[ev.findIndex(x => x.id === pa.id)] = c.evento;
  assert.equal(cajaDelDia(ev, SAB).gastosDeCaja, 150); assert.equal(adelantosPendientes(ev).get(ana), 500);
  const s = nominaDeLaSemana(ev, LUN);
  assert.deepEqual(s.renglones.map(r => [r.nombre, r.pago?.neto ?? null, r.debe]), [["Ana Inventada", null, 500], ["Beto Inventado", 2000, 0]]);
  assert.equal(s.faltan, 1); assert.equal(s.pagado, 2000); assert.equal(s.sueldosPorPagar, 2400);
  assert.equal(nominasDe(ev).find(x => x.id === pa.id).motivo, "se le pagó de más", "y el cancelado se queda a la vista");
  mete(pagarNomina({ eventos: ev, empleadoId: ana, semana: LUN, ...at(SAB, "21:05") }));
});

test("quien_ya_no_trabaja_ahi_no_sale_en_la_semana_nueva_pero_si_en_las_que_cobro", () => {
  const { ev, mete, beto } = base();
  mete(pagarNomina({ eventos: ev, empleadoId: beto, semana: LUN, ...at(SAB) }));
  mete(guardarEmpleado({ eventos: ev, empleadoId: beto, nombre: "Beto Inventado", sueldoSemana: 2000, activo: false, ...at("2026-12-21") }));
  assert.deepEqual(nominaDeLaSemana(ev, "2026-12-21").renglones.map(r => r.nombre), ["Ana Inventada"]);
  assert.deepEqual(nominaDeLaSemana(ev, LUN).renglones.map(r => r.nombre), ["Ana Inventada", "Beto Inventado"]);
  assert.match(darAdelanto({ eventos: ev, empleadoId: beto, monto: 100, ...at(OTRO_SAB) }).dice, /a quién/);
  for (const t of ["bod_empleado", "bod_adelanto", "bod_nomina"]) assert.ok(TIPOS_DE_BODEGA.includes(t), t);
  // No es la nómina del rancho: ningún módulo de dinero del rancho la lee.
  for (const f of ["pagos.js", "resultado.js", "cierreMes.js", "indirectos.js", "prestaciones.js", "personal.js"]) assert.ok(!/nominaBodega|bod_nomina|bod_adelanto/.test(fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8")), f);
});
