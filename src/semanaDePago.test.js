// La semana de pago de cada quien es UNA cuenta: Pagos al personal, ¿Alcanza?, el inicio de Finanzas, ¿Cómo vamos? y el asistente dicen lo mismo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeData } from "./normalizar.js";
import { nuevoEvento } from "./eventos.js";
import { sumarDinero } from "./calculos.js";
import { registrarAusencia } from "./pagos.js";
import { semanaDePago, loQueFaltaDeLaSemana, loDemasPorEntregar, semanasSinPagar, miSemana, loQueNoVa } from "./semanaDePago.js";
import { otorgarBono } from "./bonos.js";
import { loQueHayQuePagar } from "./vigilancia.js";
import { registrarCuadrilla } from "./eventuales.js";
import { cortesVigentes, pintar } from "./cortes.js";

const ADM = { id: "u1", nombre: "Administración", rol: "admin" }, SEM = { desde: "2026-11-16", hasta: "2026-11-22" }, DIAS = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21"];
let k = 0; const ev = (tipo, fecha, datos) => nuevoEvento({ tipo, cuando: `${fecha}T18:00:00Z`, fecha, quien: ADM, azar: (++k) / 1e6, datos });
const persona = (id, nombre, sueldo_dia, mas = {}) => ({ id, nombre, sueldo_dia, activo: true, modalidadPago: "dia", sinPrestaciones: true, ...mas });
const GENTE = [persona("t1", "Persona Uno", 500), persona("t2", "Persona Dos", 400), persona("t3", "Persona Tres", 300)];
const trabajo = (id, dias) => dias.map(f => ({ id: `${id}-${f}`, fecha: f, parcelaId: "p1", tipo: "Riego", registradoPor: { tipo: "trabajador", id }, costoMO: GENTE.find(p => p.id === id).sueldo_dia, costoTotal: GENTE.find(p => p.id === id).sueldo_dia }));
const pago = (id, monto, mas = {}) => ev("pago_personal", "2026-11-21", { a: { tipo: "trabajador", id, nombre: id }, ...SEM, monto, medio: "efectivo", ...mas });
const falta = (id, fecha) => registrarAusencia({ trabajadorId: id, desde: fecha, clase: "falta", quien: ADM, cuando: `${fecha}T18:00:00Z`, capturado: `${fecha}T18:00:00Z`, azar: (++k) / 1e6 }).eventos;
const armar = ({ actividades = [], eventos = [], ...mas } = {}) => normalizeData(structuredClone({ parcelas: [{ id: "p1", nombre: "El 53" }], trabajadores: GENTE, actividades, eventos, ...mas }));
const deMas = (r) => S(r.personas.map(p => Math.max(0, sumarDinero(p.pagado, p.descuentos, -p.total)))), S = (l) => sumarDinero(l);
// Siempre: lo que cuesta la semana es lo pagado, más lo que no se entrega, más lo que falta (menos lo que se le haya dado de más a alguien).
const el = (d, hoy) => { const r = loQueFaltaDeLaSemana(d, { ...SEM, hoy, ahora: `${hoy}T23:00:00Z` }); assert.equal(sumarDinero(r.pagado, r.descuentos, r.falta, -deMas(r)), r.total, "la semana cuadra"); return r; };

test("lo_que_falta_pagar_de_la_semana_empieza_en_el_sueldo_de_todos_y_se_va_ajustando_con_lo_registrado", () => {
  const lunes = el(armar(), "2026-11-16"); assert.deepEqual([lunes.total, lunes.pagado, lunes.falta, lunes.estimado], [7200, 0, 7200, true], "nada registrado: cada quien con su sueldo por los días que le toca");
  const miercoles = el(armar({ actividades: [...trabajo("t1", DIAS.slice(0, 3)), ...trabajo("t2", DIAS.slice(0, 3))] }), "2026-11-18"); assert.equal(miercoles.falta, 7200, "lo registrado más lo que falta de la semana");
  const uno = miercoles.personas.find(p => p.id === "t1"); assert.deepEqual([uno.registrado, uno.porRegistrar.length, uno.estimado, uno.falta], [1500, 3, 1500, 3000]);
  // Una falta sin pago ya registrada no se pide.
  const conFalta = armar({ actividades: [...trabajo("t1", DIAS), ...trabajo("t2", DIAS.slice(0, 5))], eventos: falta("t2", DIAS[5]) }); assert.equal(el(conFalta, "2026-11-21").falta, 3000 + 2000 + 1800, "de quien no hay nada registrado se sigue contando su sueldo mientras falte pagarle a alguien");
});

test("ya_con_todos_pagados_no_se_sigue_pidiendo_el_sueldo_de_quien_no_vino", () => {
  const actividades = [...trabajo("t1", DIAS), ...trabajo("t2", DIAS.slice(0, 5))], menos = falta("t2", DIAS[5]), hoy = "2026-11-21";
  const listo = el(armar({ actividades, eventos: [...menos, pago("t1", 3000), pago("t2", 2000)] }), hoy); assert.deepEqual([listo.total, listo.pagado, listo.falta, listo.estimado], [5000, 5000, 0, false], "decía que faltaban $2,200");
  // Una parte el viernes por transferencia: falta lo demás.
  const parte = el(armar({ actividades, eventos: [...menos, pago("t1", 1000, { medio: "transferencia" })] }), hoy); assert.equal(parte.falta, 2000 + 2000 + 1800);
  // Lo que abonó a su préstamo no se le entrega: tampoco se pide.
  const abono = ev("abono_prestamo", hoy, { prestamoId: "s", trabajadorId: "t1", monto: 500, semana: SEM }), prestamos = [{ id: "s", trabajadorId: "t1", monto: 900, estado: "activo", fecha: "2026-11-01" }];
  const conAbono = el(armar({ actividades, prestamos, eventos: [...menos, abono, pago("t1", 2500), pago("t2", 2000)] }), hoy); assert.deepEqual([conAbono.pagado, conAbono.descuentos, conAbono.falta], [4500, 500, 0], "decía que faltaban $2,700");
  // Que a uno le hayan quedado a deber $50 no regresa el sueldo de los que no vinieron.
  assert.equal(el(armar({ actividades, eventos: [...menos, pago("t1", 2950), pago("t2", 2000)] }), hoy).falta, 50);
  // A quien se le dio de más no le tapa lo que le falta a otro.
  assert.equal(el(armar({ actividades, eventos: [...menos, pago("t1", 3900)] }), hoy).personas.find(p => p.id === "t2").falta, 2000);
});

test("un_dia_que_nadie_ha_registrado_se_cuenta_para_todos_aunque_ya_se_haya_pagado_lo_demas", () => {
  const actividades = [...trabajo("t1", DIAS.slice(0, 5)), ...trabajo("t2", DIAS.slice(0, 5))];
  const r = el(armar({ actividades, eventos: [pago("t1", 2500), pago("t2", 2000)] }), "2026-11-21"); assert.deepEqual([r.falta, r.estimado], [500 + 400 + 300, true], "falta capturar el sábado");
  const l = loQueHayQuePagar({ raya: r })[0]; assert.deepEqual([l.concepto, l.monto, l.estimado], ["Raya de la semana (por registrar: sábado 21)", "1200", true], "con todos pagados, decir por qué falta");
  // A quien ya se le pagó la semana completa, aunque falte registrar el sábado, no se le vuelve a pedir ese día.
  assert.deepEqual(el(armar({ actividades, eventos: [pago("t1", 3000), pago("t2", 2000)] }), "2026-11-21").personas.map(p => p.falta), [0, 400, 300]);
  // Cerrado el cálculo de la semana ya no se le agregan días: sólo se pide lo que quedó pendiente.
  const cierre = ev("cierre_semana", "2026-11-21", { ...SEM, motivo: "", renglones: [], total: 4500, totalNeto: 4500 }), con = el(armar({ actividades, eventos: [pago("t1", 2300), pago("t2", 2000), cierre] }), "2026-11-21"); assert.deepEqual([con.falta, con.estimado], [200, false]);
});

test("pagos_al_personal_y_lo_que_falta_de_la_semana_salen_de_la_misma_cuenta", () => {
  const d = armar({ actividades: trabajo("t1", DIAS), eventos: [pago("t1", 1200)] }), s = semanaDePago(d, { ...SEM, hoy: "2026-11-21", ahora: "2026-11-21T23:00:00Z" }), c = s.de({ ...d.trabajadores[0], _tipo: "planta" });
  assert.deepEqual([c.mo, c.saldo.entregado, c.saldo.pendiente, c.dias], [3000, 1200, 1800, 6]); assert.equal(el(d, "2026-11-21").personas.find(p => p.id === "t1").falta, c.saldo.pendiente);
  const l = loQueHayQuePagar({ raya: el(d, "2026-11-21") }).find(x => x.de === "raya"); assert.deepEqual([l.monto, l.concepto], ["1800", "Raya de la semana (lo que falta entregar)"]);
  assert.equal(loQueHayQuePagar({ raya: el(armar(), "2026-11-16") })[0].concepto, "Raya de la semana (estimada con los sueldos)");
});

// La semana que se pagó con la raya de Excel y se subió: es ese mismo dinero.
const HOJA = { documento: "raya inventada.xlsx", hoja: "SEMANA 47", semana: { desde: "2026-11-16", hasta: "2026-11-21" } };
const pagoRaya = (renglon, contraparte, monto, mas = {}) => ({ ...HOJA, clase: "raya_pago", renglon, fecha: "2026-11-21", llave: `p:${renglon}`, contraparte, monto, abono: 0, ...mas });
const raya = (...renglones) => [ev("historico_lote", "2026-11-22", { docId: "doc1", documento: HOJA.documento, renglones }), ev("persona_de_raya", "2026-11-22", { nombre: "PERSONA UNO", escrito: "PERSONA UNO", trabajadorId: "t1" })];

test("la_semana_que_se_pago_con_la_raya_de_excel_no_se_vuelve_a_pedir_ni_a_quien_falta_decir_quien_es", () => {
  const actividades = [...trabajo("t1", DIAS), ...trabajo("t2", DIAS.slice(0, 5))], hoy = "2026-11-22";
  const r = el(armar({ actividades, eventos: raya(pagoRaya(5, "PERSONA UNO", 3000, { abono: 500 }), pagoRaya(6, "PERSONA SIN LIGAR", 2000)) }), hoy);
  assert.deepEqual([r.pagado, r.enLaRaya, r.descuentos, r.falta], [4500, 5000, 500, 0], "a la persona dos se le pagó con un nombre que nadie ha ligado");
  // Pagada con la hoja, los días que la app no tiene ya no se piden para pagar (faltaba registrar el jueves y el viernes): la hoja pagó la semana completa.
  const aMedias = el(armar({ actividades: [...trabajo("t1", DIAS.slice(0, 3)), ...trabajo("t2", DIAS.slice(0, 3))], eventos: raya(pagoRaya(5, "PERSONA UNO", 3000), pagoRaya(6, "PERSONA SIN LIGAR", 2400, { abono: 400 })) }), hoy); assert.deepEqual([aMedias.total, aMedias.pagado, aMedias.descuentos, aMedias.falta, aMedias.estimado], [5400, 5000, 400, 0, false]);
  // Se pagó en la app y además se subió la hoja: el dinero es uno, y los días que sólo trae la hoja también le tocaban (decía «se le dieron $1,500 de más»).
  const enLosDos = armar({ actividades: trabajo("t1", DIAS.slice(0, 3)), eventos: [...raya(pagoRaya(5, "PERSONA UNO", 3000)), pago("t1", 3000)] }), c1 = semanaDePago(enLosDos, { ...SEM, hoy, ahora: `${hoy}T23:00:00Z` }).de({ ...enLosDos.trabajadores[0], _tipo: "planta" });
  assert.deepEqual([c1.mo, c1.saldo.entregado, c1.saldo.pendiente], [3000, 3000, 0]);
  // Lo que la hoja paga sin decir de qué días no es un día trabajado: se dice aparte («3 días trabajados», no 4), y esos días siguen sin registrarse.
  assert.deepEqual([c1.dias, c1.restoDeLaHoja, el(enLosDos, hoy).personas.find(p => p.id === "t1").restoDeLaHoja], [3, 1500, 1500]);
  assert.ok(semanaDePago(armar({ eventos: raya(pagoRaya(5, "PERSONA UNO", 3000)), actividades: trabajo("t1", DIAS.slice(0, 5)) }), { ...SEM, hoy, ahora: `${hoy}T23:00:00Z` }).nadie.has(DIAS[5]), "el sábado sigue sin registrarse");
  // A quien en la hoja viene con el nombre de su ficha y nadie lo ha ligado, se le dice: no se le propone pagarle otra vez.
  const sinLigar = armar({ actividades: trabajo("t2", DIAS), eventos: raya(pagoRaya(6, "PERSONA DOS", 2400)) }), c2 = semanaDePago(sinLigar, { ...SEM, hoy, ahora: `${hoy}T23:00:00Z` }).de({ ...sinLigar.trabajadores[1], _tipo: "planta" }); assert.deepEqual([c2.quizaEnLaHoja, c1.quizaEnLaHoja], [{ nombre: "PERSONA DOS", ganado: 2400 }, null]);
  { const r = el(sinLigar, hoy), dos = r.personas.find(p => p.id === "t2"); assert.deepEqual([r.falta, dos.falta, dos.quizaEnLaHoja.ganado], [0, 0, 2400]); }
  // Y el abono que nada más quedó escrito en la hoja tampoco se le entregó.
  const conAbono = armar({ actividades: trabajo("t1", DIAS.slice(0, 3)), eventos: [...raya(pagoRaya(5, "PERSONA UNO", 3000, { abono: 500 })), pago("t1", 2500)] }); assert.deepEqual([el(conAbono, hoy).personas.find(p => p.id === "t1").falta, el(conAbono, hoy).descuentos], [0, 500]);
  // Si además se registró su pago en la app, es el mismo dinero; y lo que se pagó otra semana no cuenta para ésta.
  const doble = el(armar({ actividades, eventos: [...raya(pagoRaya(5, "PERSONA UNO", 3000)), pago("t1", 3000), pago("t2", 9999, { desde: "2026-11-09", hasta: "2026-11-15" })] }), hoy); assert.deepEqual([doble.pagado, doble.personas.find(p => p.id === "t1").falta, doble.personas.find(p => p.id === "t2").falta], [3000, 0, 2000]);
});

test("lo_de_las_cuadrillas_va_aparte_y_no_le_quita_nada_a_lo_que_falta_del_personal", () => {
  const cq = registrarCuadrilla({ cuadrillaId: "q1", cuadrilla: "Cuadrilla inventada", responsable: "R", parcelaId: "p1", actividad: "Cosechar", modalidad: "dia", integrantes: [{ nombre: "Uno", pagoDia: 350 }, { nombre: "Dos", pagoDia: 350 }], quien: ADM, cuando: "2026-11-18T18:00:00Z", fecha: "2026-11-18", azar: 0.4 }).evento, hoy = "2026-11-21";
  const actividades = [...trabajo("t1", DIAS), ...trabajo("t2", DIAS), ...trabajo("t3", DIAS)], solo = el(armar({ actividades, eventos: [cq] }), hoy); assert.deepEqual([solo.falta, solo.cuadrillas], [7200, { corresponde: 700, entregado: 0, falta: 700 }]);
  const pagada = pago("x", 500, { a: { tipo: "cuadrilla", id: "cq:q1", nombre: "Cuadrilla inventada" }, recibe: "R" }), con = el(armar({ actividades, eventos: [cq, pagada] }), hoy); assert.deepEqual([con.falta, con.pagado, con.cuadrillas.falta], [7200, 0, 200]);
  const enRaya = el(armar({ actividades, eventos: [cq, ...raya(pagoRaya(8, "Cuadrilla inventada", 700))] }), hoy); assert.deepEqual([enRaya.falta, enRaya.cuadrillas.falta], [7200, 0], "se pagó con la raya");
  assert.deepEqual(loQueHayQuePagar({ raya: solo }).map(x => [x.de, x.monto]).slice(0, 2), [["raya", "7200"], ["cuadrillas", "700"]]);
});

test("quien_cobra_a_destajo_cuenta_por_lo_que_hizo_y_no_se_le_inventa_un_sueldo", () => {
  const trabajadores = [GENTE[0], { ...GENTE[1], modalidadPago: "destajo" }, GENTE[2]], r = el(armar({ trabajadores, actividades: trabajo("t2", DIAS.slice(0, 2)) }), "2026-11-17"); assert.equal(r.personas.find(p => p.id === "t2").falta, 800); assert.deepEqual(r.sinEstimar.map(x => x.id), ["t2"]);
});

// 25 dic: ¿Alcanza? podía contestar que alcanzaba con un finiquito o un préstamo ya autorizado por entregar: la app lo sabía y no lo contaba.
test("lo_que_ya_se_le_debe_entregar_a_alguien_cuenta_para_saber_si_alcanza", () => {
  const hoy = "2026-11-21", de = (eventos, mas = {}) => loDemasPorEntregar(armar({ eventos, ...mas }), hoy).map(x => [x.de, x.monto]);
  assert.deepEqual(de([]), []);
  const sol = { ...ev("prestamo_solicitud", hoy, { trabajadorId: "t1", monto: 1500, motivo: "x" }), id: "sol-1" }, aut = ev("prestamo_autorizacion", hoy, { solicitudId: "sol-1", monto: 1500, autorizo: "A" }), entrega = (monto) => ev("prestamo_entrega", hoy, { solicitudId: "sol-1", trabajadorId: "t1", monto, medio: "efectivo" });
  assert.deepEqual(de([sol]), [], "nada más pedido: todavía no se debe"); assert.deepEqual(de([sol, aut]), [["prestamos", 1500]]); assert.deepEqual(de([sol, aut, entrega(500)]), [["prestamos", 1000]]); assert.deepEqual(de([sol, aut, entrega(1500)]), []);
  const bono = { ...ev("bono_personal", hoy, { personaId: "t1", nombre: "Persona Uno", clase: "otro", motivo: "x", monto: 800, desde: hoy, hasta: hoy, tratamiento: "general", integra: "no" }), id: "bono-1" };
  assert.deepEqual(de([bono]), [["bonos", 800]]); assert.deepEqual(de([bono, ev("pago_bono", hoy, { bonoId: "bono-1", personaId: "t1", monto: 800, medio: "efectivo" })]), []);
  const sueldo = ev("socio_sueldo", "2026-11-16", { socioId: "s1", nombre: "Socio", monto: 3000, desde: "2026-11-16" }), aSocio = (monto) => ev("socio_pago", hoy, { socioId: "s1", nombre: "Socio", monto, medio: "efectivo" });
  assert.deepEqual(loDemasPorEntregar(armar({ eventos: [sueldo] }), "2026-11-18").map(x => [x.de, x.monto]), [["socios", 3000]], "el de esta semana, aunque no llegue el sábado"); assert.deepEqual(de([sueldo, aSocio(1000)]), [["socios", 2000]]); assert.deepEqual(de([sueldo, aSocio(3000)]), []);
  // Un finiquito y una prima ya dicha.
  const conCuenta = { trabajadores: [persona("t1", "Persona Uno", 500, { sinPrestaciones: false, fechaIngreso: "2024-01-08" })] }, baja = { ...ev("baja_personal", hoy, { personaId: "t1", nombre: "Persona Uno", causa: "renuncia", fecha: hoy, total: 5000, conceptos: [{ clave: "aguinaldo", nombre: "Aguinaldo", monto: 5000 }] }), id: "baja-1" };
  assert.deepEqual(de([baja], conCuenta), [["bajas", 5000]]); assert.deepEqual(de([baja, ev("pago_baja", hoy, { bajaId: "baja-1", personaId: "t1", monto: 5000, medio: "efectivo" })], conCuenta), []);
  const prima = ev("prestacion_determinada", hoy, { personaId: "t1", nombre: "Persona Uno", concepto: "prima", periodo: "s3", monto: 900, autorizo: "A" }); assert.deepEqual(de([prima], conCuenta), [["prima", 900]]); assert.deepEqual(de([prima, ev("pago_prestacion", hoy, { personaId: "t1", concepto: "prima", periodo: "s3", monto: 900, medio: "efectivo" })], conCuenta), []);
  // Y sale en la lista con su nombre.
  const l = loQueHayQuePagar({ raya: { falta: 0 }, demas: loDemasPorEntregar(armar({ eventos: [sol, aut, bono] }), hoy) }); assert.deepEqual(l.map(x => [x.concepto, x.monto]).slice(1, 3), [["Préstamos autorizados por entregar", "1500"], ["Bonos por pagar", "800"]]);
});

// 25 dic: al llegar el lunes, lo que se quedó sin pagar de la semana anterior no se decía en ningún lado: el inicio, ¿Alcanza? y el asistente sólo leían la que corre.
test("lo_que_quedo_sin_pagar_de_una_semana_anterior_no_se_olvida_al_llegar_el_lunes", () => {
  const actividades = [...trabajo("t1", DIAS), ...trabajo("t2", DIAS.slice(0, 5))], quedo = (d, hoy = "2026-11-23") => semanasSinPagar(d, { hoy, ahora: `${hoy}T15:00:00Z` }).map(s => [s.desde, s.hasta, s.falta, s.cuantas, s.cuadrillas]);
  assert.deepEqual(quedo(armar({ actividades })), [["2026-11-16", "2026-11-22", 5000, 2, 0]], "lo registrado: no se le agregan días a nadie, ni a quien no tiene nada");
  assert.deepEqual(quedo(armar({ actividades }), "2026-11-22"), [], "el domingo sigue siendo esa semana"); assert.deepEqual(quedo(armar({ actividades }), "2026-12-14").length, 1, "tres semanas después sigue debiéndose"); assert.deepEqual(quedo(armar()), []);
  assert.deepEqual(quedo(armar({ actividades, eventos: [pago("t1", 3000), pago("t2", 1500)] })), [["2026-11-16", "2026-11-22", 500, 1, 0]]); assert.deepEqual(quedo(armar({ actividades, eventos: [pago("t1", 3000), pago("t2", 2000)] })), []);
  // Se sube la hoja de Excel de esa semana: ya se pagó, aunque uno venga con un nombre que nadie ha ligado.
  assert.deepEqual(quedo(armar({ actividades, eventos: raya(pagoRaya(5, "PERSONA UNO", 3000), pagoRaya(6, "PERSONA SIN LIGAR", 2000)) })), []); assert.deepEqual(quedo(armar({ eventos: raya(pagoRaya(5, "PERSONA UNO", 3000)) })), []);
  // Una cuadrilla que se quedó sin su pago también.
  const cq = registrarCuadrilla({ cuadrillaId: "q1", cuadrilla: "Cuadrilla inventada", responsable: "R", parcelaId: "p1", actividad: "Cosechar", modalidad: "dia", integrantes: [{ nombre: "Uno", pagoDia: 350 }, { nombre: "Dos", pagoDia: 350 }], quien: ADM, cuando: "2026-11-18T18:00:00Z", fecha: "2026-11-18", azar: 0.4 }).evento;
  assert.deepEqual(quedo(armar({ eventos: [cq] })), [["2026-11-16", "2026-11-22", 0, 0, 700]]);
  // Y se cuenta para saber si alcanza, con su semana.
  assert.deepEqual(loDemasPorEntregar(armar({ actividades }), "2026-11-23").map(x => [x.de, x.concepto, x.monto]), [["semanas", "Semana del 16 al 22 nov 2026, sin pagar", 5000]]); assert.deepEqual(loDemasPorEntregar(armar({ actividades }), "2026-11-20"), []);
});

// 25 dic: «Mis días» hacía su propia cuenta de la semana. A quien abonó a su préstamo (o tiene retención) le seguía diciendo «Falta por entregar $500»
// ya pagado, y de los bonos sólo leía los de la pantalla vieja.
test("quien_trabaja_ve_la_misma_cuenta_de_su_semana_que_quien_le_paga", () => {
  const hoy = "2026-11-21", cuando = { ...SEM, hoy, ahora: `${hoy}T23:00:00Z` }, actividades = trabajo("t1", DIAS), ve = (d, id = "t1") => miSemana(d, { ...cuando, id });
  const abono = ev("abono_prestamo", hoy, { prestamoId: "s", trabajadorId: "t1", monto: 500, semana: SEM }), prestamos = [{ id: "s", trabajadorId: "t1", monto: 900, estado: "activo", fecha: "2026-11-01" }];
  const pagado = armar({ actividades, prestamos, eventos: [abono, pago("t1", 2500)] }), m = ve(pagado); assert.deepEqual([m.corresponde, m.dias, m.entregado, m.abono, m.retencion, m.falta], [3000, 6, 2500, 500, 0, 0], "decía que le faltaban $500");
  assert.equal(m.falta, Math.max(0, semanaDePago(pagado, cuando).de({ ...GENTE[0], _tipo: "planta" }).saldo.pendiente));
  const conRetencion = ve(armar({ trabajadores: [{ ...GENTE[0], retencion_pct: 10 }], actividades, eventos: [pago("t1", 1000)] })); assert.deepEqual([conRetencion.retencion, conRetencion.falta], [300, 1700]);
  // Su bono, el de Pagos al personal; el de otro no lo ve.
  const bono = (id, monto) => otorgarBono({ permitido: true, eventos: [], persona: { id, nombre: id }, clase: "productividad", motivo: "Meta de la semana", monto, desde: SEM.desde, hasta: hoy, autorizo: "Rodolfo", tratamiento: "general", integra: "no", quien: ADM, cuando: `${hoy}T18:00:00Z`, fecha: hoy, azar: (++k) / 1e6 }).evento;
  const conBono = armar({ actividades, eventos: [bono("t1", 500), bono("t2", 800)] }); assert.deepEqual(ve(conBono).bonos.map(b => [b.motivo, b.monto, b.pendiente]), [["Meta de la semana", 500, 500]]);
  assert.deepEqual([ve(conBono, "nadie").falta, ve(conBono, "nadie").bonos.length], [0, 0]);
});

test("antes_de_pagar_se_dice_que_dias_no_van_en_la_cuenta_y_de_quien", () => {
  // Al ensayar la primera raya: ocho personas con vacaciones puestas hasta el miércoles y el sábado sin decir. «Pagar a todos» les proponía un día menos y no lo decía.
  const que = (mas, hoy = "2026-11-21") => { const d = armar(mas), s = semanaDePago(d, { ...SEM, hoy, ahora: `${hoy}T23:00:00Z` }); return loQueNoVa(s, d.trabajadores.map(p => s.de({ ...p, _tipo: "planta" })), { hoy }); };
  const T = (a, b, c) => [...trabajo("t1", DIAS.slice(0, a)), ...trabajo("t2", DIAS.slice(0, b)), ...trabajo("t3", DIAS.slice(0, c))];
  const x = que({ actividades: T(6, 5, 0) });
  assert.deepEqual(x.dePersonas, ["A Persona Dos no le cuenta el sábado 21: nadie ha dicho qué pasó ese día.", "Persona Tres no tiene nada registrado esta semana: no se le paga nada."]);
  assert.deepEqual([x.deTodos, x.cuantas], [[], 2]); assert.equal(x.de("t2"), "No va el sábado 21: falta decir qué pasó."); assert.equal(x.de("t1"), "");
  // A quienes les falta lo mismo se les junta; a cada quien, sus días.
  assert.deepEqual(que({ actividades: T(6, 5, 5) }).dePersonas, ["A Persona Dos y Persona Tres no les cuenta el sábado 21: nadie ha dicho qué pasó ese día."]);
  assert.deepEqual(que({ actividades: T(6, 4, 6) }).dePersonas, ["A Persona Dos no le cuentan el viernes 20 y sábado 21: nadie ha dicho qué pasó esos días."]);
  // Dicho lo que pasó (aunque sea una falta sin pago), ya no se pregunta.
  assert.deepEqual(que({ actividades: T(6, 5, 6), eventos: falta("t2", DIAS[5]) }).dePersonas, []);
  // El sábado a media mañana, antes de registrar el día: a nadie le cuenta, y se dice una vez, no por persona.
  const sinHoy = que({ actividades: T(5, 5, 5) }); assert.deepEqual([sinHoy.deTodos, sinHoy.dePersonas, sinHoy.dias], [["Hoy (sábado 21) todavía no está registrado: no va en la cuenta de nadie."], [], ["2026-11-21"]]);
  const atrasado = que({ actividades: T(4, 4, 4) }); assert.deepEqual(atrasado.deTodos, ["Hoy (sábado 21) todavía no está registrado: no va en la cuenta de nadie.", "El viernes 20 no está registrado: no va en la cuenta de nadie."]);
  // Pintado en la tabla y sin entrada ni salida: ese día se arregla en su tabla, y se ofrece abrirla.
  const pintado = pintar({ eventos: [], trabajadorIds: ["t2"], fecha: DIAS[2], corteId: "c1", cortes: cortesVigentes([]), parcelaId: "p1", actividad: "Riego", quien: ADM, capturado: `${DIAS[2]}T18:00:00Z` }).eventos;
  const sinMarcas = que({ actividades: [...T(6, 0, 6), ...trabajo("t2", DIAS.filter((_, i) => i !== 2))], eventos: pintado });
  assert.deepEqual([sinMarcas.deTodos, sinMarcas.dePersonas, sinMarcas.dias, sinMarcas.de("t2")], [["El miércoles 18 hay 1 persona pintada en la tabla sin entrada ni salida: ese día todavía no le cuenta."], [], [DIAS[2]], "No va el miércoles 18: le falta su entrada y su salida."]);
});
