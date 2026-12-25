// El aguinaldo de todos en una hoja: la cuenta de siempre, de un jalón.
import { test } from "node:test";
import assert from "node:assert/strict";
import { anioDelAguinaldo, hojaDeAguinaldo, decirAguinaldo, pagarAguinaldo, hojaParaFirmar } from "./aguinaldo.js";
import { cuentaDe, provisionDe } from "./prestaciones.js";
import { conSueldoSemanal, sumarDinero } from "./calculos.js";
import { exigirValidacion, vigentes } from "./eventos.js";
import { normalizeData } from "./normalizar.js";

const HOY = "2026-12-23", admin = { id: "adm", nombre: "Admin", rol: "admin" }, ahora = "2026-12-23T18:00:00.000Z";
const reglas = { aguinaldoDias: 15, primaPct: 25, vacExtra: 0, diasPromedio: 30 };
const con = (id, nombre, ingreso, semana = 3500, mas = {}) => conSueldoSemanal({ id, nombre, sueldo_semana: semana, activo: true, fechaIngreso: ingreso, ...mas });
const gente = [con("t1", "Uno", "2020-01-06"), con("t2", "Dos", "2026-07-06"), con("t3", "Tres", "2022-01-03", 4200)];
let azar = 0.01; const sello = () => ({ quien: admin, cuando: ahora, autorizo: "Admin", azar: (azar += 0.01) });
const hoja = (eventos = [], personas = gente) => hojaDeAguinaldo({ anio: 2026, personas, eventos, reglas });

test("el_aguinaldo_de_todos_es_el_mismo_que_sale_de_uno_por_uno", () => {
  const h = hoja();
  assert.deepEqual(h.filas.map(f => [f.nombre, f.propuesto, f.dias]), [["Dos", 3678.08, 7.36], ["Tres", 9000, 15], ["Uno", 7500, 15]], "quien entró en julio recibe su parte: 179 de 365 días");
  assert.equal(h.total, sumarDinero(3678.08, 9000, 7500)); assert.equal(h.sinDecir.length, 3); assert.equal(h.porPagar.length, 0); assert.equal(h.limite, "2026-12-20");
});
test("de_que_ano_se_habla", () => {
  assert.deepEqual(["2026-10-31", "2026-11-01", "2026-12-23", "2027-01-15", "2027-02-28", "2027-03-01"].map(anioDelAguinaldo), [null, 2026, 2026, 2026, 2026, null]);
});
test("se_deja_dicho_con_nombre_y_su_cuenta_y_no_se_puede_dos_veces", () => {
  const r = decirAguinaldo({ filas: hoja().filas, anio: 2026, corte: "2026-12-31", eventos: [], fecha: HOY, ...sello() });
  assert.ok(r.ok, r.dice); assert.equal(r.personas, 3); assert.equal(r.total, 20178.08); assert.ok(r.eventos.every(e => e.datos.autorizo === "Admin" && e.datos.concepto === "aguinaldo" && e.datos.periodo === "2026" && /Propuesta de la app/.test(e.datos.calculo)));
  const h = hoja(r.eventos); assert.equal(h.sinDecir.length, 0); assert.equal(h.falta, 20178.08); assert.equal(h.porPagar.length, 3);
  assert.equal(decirAguinaldo({ filas: h.filas, anio: 2026, corte: "2026-12-31", eventos: r.eventos, fecha: HOY, ...sello() }).ok, false);
  assert.equal(decirAguinaldo({ filas: hoja().filas, anio: 2026, corte: "2026-12-31", eventos: [], fecha: HOY, ...sello(), quien: { id: "e1", rol: "encargado" } }).ok, false, "un encargado no lo determina");
});
test("lo_que_se_corrige_manda_y_queda_que_proponia_la_app", () => {
  const r = decirAguinaldo({ filas: hoja().filas, montos: { t1: "8000", t2: "" }, anio: 2026, corte: "2026-12-31", eventos: [], fecha: HOY, ...sello() }), de = (id) => r.eventos.find(e => e.datos.personaId === id).datos;
  assert.equal(de("t1").monto, 8000); assert.match(de("t1").calculo, /La app proponía: 7500/); assert.equal(de("t2").monto, 3678.08);
});
test("ya_se_les_pago_en_un_toque_con_su_dia_y_su_medio", () => {
  const h = hoja(), a = pagarAguinaldo({ hoja: h, ids: new Set(["t1", "t2"]), dia: "2026-12-18", hoy: HOY, medio: "transferencia", eventos: [], ...sello() });
  assert.ok(a.ok, a.dice); assert.equal(a.eventos.length, 4, "dos dichos y dos pagos"); assert.equal(a.total, 11178.08);
  const pago = a.eventos.find(e => e.tipo === "pago_prestacion" && e.datos.personaId === "t1"); assert.equal(pago.fecha, "2026-12-18"); assert.equal(pago.capturado, ahora); assert.equal(pago.origen, a.eventos.find(e => e.tipo === "prestacion_determinada" && e.datos.personaId === "t1").id);
  const h2 = hoja(a.eventos); assert.deepEqual(h2.porPagar.map(f => f.id), []); assert.deepEqual(h2.sinDecir.map(f => f.id), ["t3"]); assert.equal(h2.pagado, 11178.08);
  const b = pagarAguinaldo({ hoja: h2, ids: new Set(["t1", "t2", "t3"]), dia: HOY, hoy: HOY, medio: "efectivo", eventos: a.eventos, ...sello() });
  assert.deepEqual(b.eventos.map(e => [e.tipo, e.datos.personaId]), [["prestacion_determinada", "t3"], ["pago_prestacion", "t3"]], "a los que ya cobraron no se les vuelve a pagar");
  assert.equal(pagarAguinaldo({ hoja: h, ids: new Set(["t1"]), dia: "2026-12-24", hoy: HOY, medio: "efectivo", eventos: [], ...sello() }).ok, false, "un pago de mañana todavía no se registra");
  assert.equal(pagarAguinaldo({ hoja: h, ids: new Set(["t1"]), dia: HOY, hoy: HOY, medio: "", eventos: [], ...sello() }).ok, false);
  assert.equal(pagarAguinaldo({ hoja: h, ids: new Set(), dia: HOY, hoy: HOY, medio: "efectivo", eventos: [], ...sello() }).ok, false);
});
test("a_quien_no_tiene_como_calcularse_no_se_le_inventa_una_cifra", () => {
  const sin = con("t4", "Cuatro", undefined), h = hoja([], [...gente, sin]);
  const f = h.filas.find(x => x.id === "t4"); assert.equal(f.propuesto, null); assert.match(f.porque, /fecha de ingreso/i); assert.equal(h.sinCifra.length, 1);
  const r = decirAguinaldo({ filas: h.filas, anio: 2026, corte: "2026-12-31", eventos: [], fecha: HOY, ...sello() }); assert.equal(r.personas, 3); assert.deepEqual(r.sin, ["Cuatro"]);
  assert.equal(decirAguinaldo({ filas: h.filas, montos: { t4: "5000" }, anio: 2026, corte: "2026-12-31", eventos: [], fecha: HOY, ...sello() }).personas, 4, "si alguien pone la cifra, vale");
});
test("no_sale_quien_ya_no_trabaja_aqui_ni_quien_entro_despues_de_ese_ano", () => {
  assert.deepEqual(hoja([], [...gente, con("t5", "Ido", "2020-01-06", 3500, { activo: false }), con("t6", "Nuevo", "2027-01-04"), con("t7", "Sin", "2020-01-06", 3500, { prestaciones: { sin: true, sinPorque: "Es socio" } })]).filas.map(f => f.id), ["t2", "t3", "t1"]);
});
test("a_quien_salio_este_ano_tambien_le_toca_su_parte_y_se_dice_quien_es", () => {
  const h = hoja([], [...gente, con("t5", "Ido", "2020-01-06", 3500, { activo: false, fuera: { desde: "2026-08-01" } }), con("t6", "Ido antes", "2020-01-06", 3500, { activo: false, fuera: { desde: "2025-08-01" } })]);
  assert.deepEqual(h.salieron, ["Ido"]); assert.equal(h.filas.length, 3, "no entra en la lista: va en su finiquito");
});
test("con_la_base_lo_recien_dicho_no_se_ofrece_otra_vez_mientras_se_valida", () => {
  exigirValidacion(true);
  try {
    const r = pagarAguinaldo({ hoja: hoja(), ids: new Set(["t1"]), dia: HOY, hoy: HOY, medio: "efectivo", eventos: [], permitidoDeterminar: true, permitidoPagar: true, ...sello() }); assert.ok(r.ok, r.dice);
    assert.equal(vigentes(r.eventos).length, 0, "sin el sello todavía no cuenta");
    const f = hoja(r.eventos).filas.find(x => x.id === "t1"); assert.equal(f.porValidar, true); assert.equal(f.falta, 0); assert.ok(f.det);
    const h = hoja(r.eventos.map(e => ({ ...e, _validacion: "autorizado" }))).filas.find(x => x.id === "t1"); assert.equal(h.porValidar, false); assert.equal(h.falta, 0);
  } finally { exigirValidacion(false); }
});
test("decirlo_y_pagarlo_cuadra_con_la_cuenta_de_cada_quien_y_con_el_costo", () => {
  const evs = pagarAguinaldo({ hoja: hoja(), ids: new Set(gente.map(g => g.id)), dia: HOY, hoy: HOY, medio: "efectivo", eventos: [], ...sello() }).eventos;
  for (const p of gente) { const c = cuentaDe(p, evs, { inicio: "2026-10-30", hoy: "2026-12-31", reglas }).conceptos.aguinaldo; assert.equal(c.pendiente, 0, p.nombre); assert.equal(c.pagado, c.determinado); }
  // Al costo sólo llega lo de este sistema: lo generado desde el primer registro más la diferencia, nunca el pago ni otra vez el total.
  const c = cuentaDe(gente[0], evs, { inicio: "2026-10-30", hoy: "2026-12-31", reglas }).conceptos.aguinaldo; assert.ok(Math.abs(c.alCosto - 7500 * 63 / 365) < 0.05, String(c.alCosto));
  const d = normalizeData({ trabajadores: gente, actividades: [], parcelas: [], eventos: evs }); assert.ok(d.prestaciones.cuentas.length === 3);
});
test("la_lista_para_firmar_trae_a_todos_con_su_firma_en_blanco_y_dice_que_no_es_el_cfdi", () => {
  const p = hojaParaFirmar(hoja()), t = p.secciones[0].tabla; assert.equal(t.firma, true); assert.equal(t.filas.length, 3); assert.equal(t.columnas.at(-1).t, "Firma"); assert.ok(t.filas.every(f => f.at(-1) === "")); assert.match(p.notas.join(" "), /CFDI/); assert.equal(t.total[3].dinero, 20178.08);
});
test("el_aguinaldo_de_2026_que_se_dice_en_enero_es_costo_de_2026", () => {
  // Se pagó en diciembre y se registró pasando el año: lo que faltaba (o sobraba) contra lo que se fue generando es del año que se ganó, no del nuevo.
  const enero = { ...sello(), cuando: "2027-01-05T18:00:00.000Z" }, r = decirAguinaldo({ filas: hoja().filas, montos: { t1: "8000" }, anio: 2026, corte: "2026-12-31", eventos: [], fecha: "2027-01-05", ...enero }), de = (persona, eventos = r.eventos) => provisionDe(persona, eventos, { inicio: "2026-01-01", hoy: "2027-01-05", reglas }).renglones.filter(x => x.concepto === "aguinaldo");
  const uno = de(gente[0]); assert.deepEqual(uno.filter(x => x.ajuste).map(x => [x.fecha, x.mes]), [["2026-12-31", "2026-12"]]); assert.equal(sumarDinero(uno.filter(x => x.fecha < "2027-01-01").map(x => x.monto)), 8000); assert.ok(uno.filter(x => x.fecha > "2026-12-31").every(x => x.periodo === "2027"), "en enero sólo lo que se va generando del nuevo");
  // A quien no se le puede calcular (no tiene su fecha de ingreso), lo mismo.
  const sin = { ...gente[0], id: "t9", fechaIngreso: "" }, e = { ...r.eventos[0], id: "x9", datos: { ...r.eventos[0].datos, personaId: "t9", monto: 500 } }; assert.deepEqual(de(sin, [e]).map(x => [x.fecha, x.monto]), [["2026-12-31", 500]]);
});
