// La raya de la semana, preguntada al asistente: a quién le falta y cuánto se ocupa en efectivo salen de la misma cuenta de Pagos al personal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeData } from "./normalizar.js";
import { nuevoEvento } from "./eventos.js";
import { entenderPregunta, contestar } from "./consultas.js";
import { loDeLaRaya, preguntaDeLaRaya } from "./deLaRaya.js";

const ADM = { id: "u1", nombre: "Administración", rol: "admin" }, HOY = "2026-11-21", SEM = { desde: "2026-11-16", hasta: "2026-11-22" }, ANTES = { desde: "2026-11-09", hasta: "2026-11-15" };
const DIAS = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21"];
let k = 0; const ev = (tipo, fecha, datos) => nuevoEvento({ tipo, cuando: `${fecha}T18:00:00Z`, fecha, quien: ADM, azar: (++k) / 1e6, datos });
const GENTE = [["t1", "Persona Uno", 500], ["t2", "Persona Dos", 400], ["t3", "Persona Tres", 300]].map(([id, nombre, sueldo_dia]) => ({ id, nombre, sueldo_dia, activo: true, modalidadPago: "dia", sinPrestaciones: true }));
const trabajo = (id, dias) => dias.map(f => ({ id: `${id}-${f}`, fecha: f, parcelaId: "p1", tipo: "Riego", registradoPor: { tipo: "trabajador", id }, costoMO: GENTE.find(p => p.id === id).sueldo_dia, costoTotal: GENTE.find(p => p.id === id).sueldo_dia }));
const pago = (id, monto, medio = "efectivo", sem = SEM) => ev("pago_personal", sem === SEM ? HOY : "2026-11-14", { a: { tipo: "trabajador", id, nombre: id }, ...sem, monto, medio });
const armar = ({ actividades = GENTE.flatMap(p => trabajo(p.id, DIAS)), eventos = [], ...mas } = {}) => normalizeData(structuredClone({ parcelas: [{ id: "p1", nombre: "El 53" }], trabajadores: GENTE, actividades, eventos, ...mas }));
const di = (f, d = {}) => loDeLaRaya(f, { data: armar(d), hoy: HOY, ahora: `${HOY}T23:00:00Z` })?.texto, S = "Esta semana (del lunes 16 al sábado 21)";

// 25 dic: «¿a quién le falta pagarle?» contestaba la cifra de todos juntos, y no a quién.
test("a_quien_le_falta_pagarle_dice_los_nombres", () => {
  const q = "¿A quién le falta pagarle?";
  assert.equal(di(q), `${S} todavía no está registrado el pago de nadie. De lo registrado les tocan $7,200 a 3 personas:\n· Persona Uno: $3,000\n· Persona Dos: $2,400\n· Persona Tres: $1,800`);
  assert.equal(di(q, { eventos: [pago("t1", 3000), pago("t2", 400)] }), `${S} faltan 2 de 3 personas, $3,800:\n· Persona Dos: $2,000\n· Persona Tres: $1,800`);
  assert.equal(di(q, { eventos: [pago("t1", 3000), pago("t2", 2400), pago("t3", 1800)] }), "A nadie: de lo registrado esta semana (del lunes 16 al sábado 21) ya se entregó todo, $7,200 a 3 personas.");
  // Lo que falta registrar no es una deuda todavía: se dice aparte, con los sueldos.
  const sinSabado = GENTE.flatMap(p => trabajo(p.id, DIAS.slice(0, 5)));
  assert.equal(di(q, { actividades: sinSabado, eventos: [pago("t1", 2500), pago("t2", 2000), pago("t3", 1500)] }), "A nadie: de lo registrado esta semana (del lunes 16 al sábado 21) ya se entregó todo, $6,000 a 3 personas.\nFalta registrar el sábado 21: con los sueldos son $1,200 más.");
  assert.match(di(q, { actividades: [] }), /^Esta semana \(del lunes 16 al sábado 21\) no hay nada registrado que pagar\.\nFalta registrar el lunes 16, martes 17, [^]*sábado 21: con los sueldos son \$7,200\.$/);
  // De la semana pasada, lo que se quedó sin pagar de ella.
  const pasada = GENTE.flatMap(p => trabajo(p.id, ["2026-11-09", "2026-11-10"])); assert.match(di("¿A quién le faltó pagarle la semana pasada?", { actividades: pasada, eventos: [pago("t1", 1000, "efectivo", ANTES), pago("t2", 800, "efectivo", ANTES)] }), /^La semana pasada \(del lunes 9 al domingo 15\) falta 1 de 3 personas, \$600:\n· Persona Tres: \$600/);
});
// 25 dic, al ensayar la raya de 17 personas: «· Y 5 más» deja sin contestar a quién.
test("a_quien_le_falta_pagarle_dice_a_todos_aunque_sean_muchos", () => {
  const muchos = Array.from({ length: 17 }, (_, i) => ({ id: `m${i}`, nombre: `Persona Número ${i + 1}`, sueldo_dia: 100 + i, activo: true, modalidadPago: "dia", sinPrestaciones: true })), actividades = muchos.map(p => ({ id: `a-${p.id}`, fecha: DIAS[0], parcelaId: "p1", tipo: "Riego", registradoPor: { tipo: "trabajador", id: p.id }, costoMO: p.sueldo_dia, costoTotal: p.sueldo_dia }));
  const t = di("¿A quién le falta pagarle?", { trabajadores: muchos, actividades }); for (const p of muchos) assert.ok(t.includes(`· ${p.nombre}: `), p.nombre); assert.doesNotMatch(t, /· Y \d+ más/);
});
test("cuanto_efectivo_se_ocupa_descuenta_lo_que_se_transfirio_la_semana_pasada_como_en_pagar_a_todos", () => {
  const antes = [pago("t1", 2000, "transferencia", ANTES), pago("t1", 1000, "efectivo", ANTES), pago("t2", 2400, "efectivo", ANTES), pago("t3", 5000, "transferencia", ANTES)];
  const cual = `${S} faltan $7,200 por entregar:\n· Por transferencia, lo mismo que la semana pasada: $3,800 a 2 personas\n· En efectivo: $3,400`;
  for (const f of ["¿Cuánto efectivo necesito para la raya?", "¿Cuánto hay que transferir?", "¿Cuánto vamos a dispersar?", "¿Cuánto ocupo en efectivo para el sábado?"]) assert.equal(di(f, { eventos: antes }), cual, f);
  assert.equal(di("¿Cuánto efectivo necesito para la raya?"), `${S} faltan $7,200 por entregar. La semana pasada no se transfirió nada: en efectivo es todo.`);
  assert.equal(di("¿Cuánto hay que transferir?", { eventos: [...antes, pago("t1", 3000), pago("t2", 2400), pago("t3", 1800)] }), "De lo que la app sabe, no falta nada por pagar esta semana.");
  // De quien no hay nada en toda la semana va contado su sueldo, y se dice: puede que no esté viniendo.
  const sinTres = [...trabajo("t1", DIAS), ...trabajo("t2", DIAS)]; assert.match(di("¿Cuánto efectivo necesito para la raya?", { actividades: sinTres, eventos: antes }), /En efectivo: \$3,400\nVa contado el sueldo de Persona Tres \(\$1,800\): no tiene nada registrado esta semana\.$/);
  assert.match(di("¿Cuánto efectivo necesito para la raya?", { actividades: trabajo("t1", DIAS), eventos: antes }), /\nVa contado el sueldo de Persona Dos y Persona Tres \(\$4,200\): no tienen nada registrado esta semana\.$/); assert.doesNotMatch(di("¿Cuánto efectivo necesito para la raya?", { eventos: antes }), /Va contado/);
  assert.match(di("¿Cuánto efectivo necesito para la raya?", { actividades: [], eventos: antes }), /^Esta semana \(del lunes 16 al sábado 21\) faltan \$7,200 por entregar, contando con los sueldos lo que falta por registrar:/);
});
test("las_preguntas_del_sabado_se_entienden_y_no_se_llevan_otras", () => {
  const con = { data: armar(), hoy: HOY, ahora: `${HOY}T23:00:00Z`, pantallasDelRol: ["nomina", "deudas", "contabilidad", "operacion"], porPagarDeLaSemana: () => [{ de: "raya", concepto: "Raya de la semana (lo que falta entregar)", monto: "7200" }] }, r = (f) => contestar(entenderPregunta(f), con);
  for (const f of ["¿A quién le falta pagarle?", "¿Quién falta de pagar?", "¿A quiénes les falta su pago?", "¿A quién no se le ha pagado?", "¿Quién no ha cobrado?", "¿Quiénes faltan de cobrar?", "¿A quién nos falta pagarle esta semana?"]) { const x = r(f); assert.equal(x.consulta, "pagado", f); assert.match(x.texto, /· Persona Uno: \$3,000/, f); }
  for (const f of ["¿Cuánto es de raya?", "¿Cuánto es de nómina esta semana?", "¿De cuánto es la raya?", "¿Cuánto se va a pagar hoy?", "¿Cuánto vamos a pagar el sábado?", "¿Cuánto va a ser de raya?", "¿Cuánto necesito para mañana?", "¿Cuánto dinero ocupo para el sábado?"]) { const x = r(f); assert.equal(x.consulta, "pagado", f); assert.match(x.texto, /Falta por pagar: raya de la semana \(lo que falta entregar\) \$7,200\./, f); }
  for (const f of ["¿Cuánto le doy a Persona Dos?", "¿Cuánto le vamos a pagar a Persona Dos?", "¿Cuánto le voy a dar a Persona Dos?"]) { const x = r(f); assert.equal(x.consulta, "persona", f); assert.match(x.texto, /Persona Dos, esta semana[^]*le tocan \$2,400/, f); }
  for (const f of ["¿Quién falta?", "¿Quién faltó hoy?", "¿A quién le falta el aguinaldo?", "¿Quién nos falta por pagar?", "¿Cuánto falta por pagar?", "¿Cuánto transferimos la semana pasada?", "¿Cuánto efectivo salió esta semana?", "¿Cuánto hay que pagar de luz?"]) assert.equal(preguntaDeLaRaya(entenderPregunta(f).frase), null, f);
  assert.equal(entenderPregunta("¿A quién le falta el aguinaldo?").consulta, "aguinaldo"); assert.notEqual(entenderPregunta("¿Cuánto vamos a pagar de renta?").consulta, "pagado"); assert.equal(entenderPregunta("¿Cuánto transferimos la semana pasada?").consulta, "flujo");
  assert.equal(contestar(entenderPregunta("¿A quién le falta pagarle?"), { ...con, pantallasDelRol: ["operacion"] }).clase, "sin_permiso", "sólo a quien ve los pagos");
});

// 25 dic: es lo primero que se ocupa saber antes de pagar, y no lo sabía contestar. Dice lo mismo que Pagos al personal (`loQueNoVa`).
test("que_falta_por_registrar_dice_los_dias_y_de_quien_como_en_pagos_al_personal", () => {
  const r = (f, d = {}, pantallas = ["nomina"]) => { const e = entenderPregunta(f); return e && contestar(e, { data: armar(d), hoy: HOY, ahora: `${HOY}T23:00:00Z`, pantallasDelRol: pantallas, rol: "admin" }); };
  const actividades = [...trabajo("t1", DIAS.slice(0, 5)), ...trabajo("t2", DIAS.slice(0, 3))], dice = `${S} falta:\n· Hoy (sábado 21) todavía no está registrado: no va en la cuenta de nadie.\n· A Persona Dos no le cuentan el jueves 19 y viernes 20: nadie ha dicho qué pasó esos días.\n· Persona Tres no tiene nada registrado esta semana: no se le paga nada.`;
  for (const f of ["¿Qué falta por registrar?", "¿Qué días faltan por registrar?", "¿Qué me falta para pagar la raya?", "¿Falta algo por capturar?", "¿Qué día no se registró?", "qué falta por registrar"]) { const x = r(f, { actividades }); assert.equal(x?.consulta, "registrar", f); assert.equal(x.texto, dice, f); }
  assert.equal(r("¿Qué falta por registrar?", { actividades }, ["eldia"]).texto, dice, "también a quien lleva el día"); assert.equal(r("¿Qué falta por registrar?", { actividades }, ["parcelas"]).clase, "sin_permiso");
  assert.equal(r("¿Qué falta por registrar?").texto, `${S} no falta nada por registrar.`);
  for (const f of ["¿Qué falta por hacer?", "¿Cuánto falta por pagar?", "¿Falta riego en Rancho 4?"]) assert.notEqual(entenderPregunta(f)?.consulta, "registrar", f);
});

// 25 dic: «¿ya pagaron?» no la sabía, y «¿ya le pagué a Fulano?» contestaba cuánto se le pagó en todo el mes. El sábado se pregunta de esta semana.
test("si_ya_se_pago_se_contesta_de_esta_semana_y_dice_a_quien_le_falta", () => {
  const r = (f, d = {}) => contestar(entenderPregunta(f), { data: armar(d), hoy: HOY, ahora: `${HOY}T23:00:00Z`, pantallasDelRol: ["nomina", "deudas", "contabilidad", "operacion"], rol: "admin", costoDe: () => ({ renglones: [], rancho: 0 }) });
  const s = "esta semana (del lunes 16 al sábado 21)", parte = { eventos: [pago("t1", 3000), pago("t2", 400)] }, todo = { eventos: [pago("t1", 3000), pago("t2", 2400), pago("t3", 1800)] };
  for (const f of ["¿Ya se pagó?", "¿Ya pagaron?", "¿Ya pagamos?", "¿Ya se les pagó a todos?", "¿Ya le pagamos a la gente?", "¿Ya se pagó la raya?", "¿Ya se pagó la semana?", "¿Ya se pagó esta semana?", "¿Ya están pagados todos?", "¿Ya les pagamos?"]) {
    assert.equal(r(f).texto, `Todavía no: ${s} no está registrado el pago de nadie. De lo registrado les tocan $7,200 a 3 personas:\n· Persona Uno: $3,000\n· Persona Dos: $2,400\n· Persona Tres: $1,800`, f);
    assert.equal(r(f, parte).texto, `Todavía no: ${s} faltan 2 de 3 personas, $3,800:\n· Persona Dos: $2,000\n· Persona Tres: $1,800`, f);
    assert.equal(r(f, todo).texto, `Sí: de lo registrado ${s} ya se entregó todo, $7,200 a 3 personas.`, f);
  }
  const suya = "Persona Dos, esta semana (del lunes 16 al sábado 21): le tocan $2,400 por 6 días.";
  for (const f of ["¿Ya le pagué a Persona Dos?", "¿Ya le pagamos a Persona Dos?", "¿Ya se le pagó a Persona Dos?", "¿Ya cobró Persona Dos?"]) {
    assert.equal(r(f).texto, `Todavía no hay ningún pago suyo registrado.\n${suya}\n· Le faltan por recibir $2,400`, f);
    assert.equal(r(f, parte).texto, `Una parte.\n${suya}\n· Ya se le entregaron $400\n· Le faltan por recibir $2,000`, f);
    assert.equal(r(f, todo).texto, `Sí.\n${suya}\n· Ya se le entregaron $2,400\n· No le falta nada de lo registrado`, f);
  }
  // Lo de otra cosa, o de quien no es del personal, sigue su camino.
  for (const f of ["¿Ya se pagó la renta?", "¿Ya se pagó la luz?", "¿Ya le pagamos al Sr Inventado?", "¿Cuánto le pagamos a la gente la semana pasada?", "¿Ya pagó Persona Dos su préstamo?"]) assert.equal(preguntaDeLaRaya(f), null, f); assert.equal(entenderPregunta("¿Ya se pagó el aguinaldo?").consulta, "aguinaldo"); assert.equal(entenderPregunta("¿Ya pagó Persona Dos su préstamo?").consulta, "persona");
});
