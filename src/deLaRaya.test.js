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

// 25 dic, víspera de la primera raya pagada en la app: «¿cuánto le pago a Fulano el sábado?» contestaba lo del sábado PASADO, y «¿cuánto le toca hoy?», en sábado,
// que no había nada. En presente se pregunta por la raya que viene; «pagó», «le pagué» y las fechas de antes, por lo que ya se dio.
const conNombre = (e) => ({ ...e, datos: { ...e.datos, a: { ...e.datos.a, nombre: GENTE.find(p => p.id === e.datos.a.id).nombre } } }), YA_HUBO = [pago("t1", 3000, "efectivo", ANTES), pago("t2", 2100, "efectivo", ANTES), pago("t3", 1800, "efectivo", ANTES)].map(conNombre);
const conRaya = (mas = {}, hoy = HOY) => { const con = { data: armar({ eventos: YA_HUBO, ...mas }), hoy, ahora: `${hoy}T23:00:00Z`, pantallasDelRol: ["nomina", "deudas", "contabilidad", "operacion", "eldia"], rol: "admin", porPagarDeLaSemana: () => [{ de: "raya", concepto: "Raya de la semana (lo que falta entregar)", monto: "7200" }] }; return (f, extra = {}) => { const e = entenderPregunta(f); return e ? contestar(e, { ...con, ...extra }) : { texto: "no la entiende" }; }; };
test("cuanto_le_pago_y_cuanto_le_toca_el_sabado_son_la_raya_que_viene_y_no_la_que_ya_se_pago", () => {
  const sabado = conRaya(), viernes = conRaya({ actividades: GENTE.flatMap(p => trabajo(p.id, DIAS.slice(0, 5))) }, "2026-11-20");
  const F = ["¿Cuánto le pago a Persona Dos?", "cuanto le pago a persona dos", "¿Cuánto le pago a Persona Dos esta semana?", "¿Cuánto le pago a Persona Dos el sábado?", "¿Cuánto le pago hoy a Persona Dos?", "¿Cuánto le toca a Persona Dos hoy?", "¿Cuánto le toca a Persona Dos el sábado?", "¿Cuánto le doy a Persona Dos este sábado?", "¿Cuánto le voy a pagar a Persona Dos el sábado?", "¿Cuánto hay que pagarle a Persona Dos hoy?", "¿Cuánto va a cobrar Persona Dos?", "¿Cuánto va a recibir Persona Dos el sábado?", "¿Cuánto recibe Persona Dos?"];
  for (const f of F) { const x = sabado(f); assert.equal(x.consulta, "persona", f); assert.match(x.texto, /^Persona Dos, esta semana \(del lunes 16 al sábado 21\): le tocan \$2,400 por 6 días\./, f); }
  for (const f of ["¿Cuánto le pago mañana a Persona Dos?", "¿Cuánto le toca a Persona Dos el sábado?", "¿Cuánto le toca a Persona Dos mañana?", "¿Cuánto le pago a Persona Dos el sábado?", "¿Cuánto le pago hoy a Persona Dos?"]) assert.match(viernes(f).texto, /^Persona Dos, esta semana \(del lunes 16 al viernes 20\): le tocan \$2,000 por 5 días\./, f);
  // Lo que ya pasó sigue siendo lo que ya pasó, y el día de un día, de ese día.
  for (const f of ["¿Cuánto le pagué a Persona Dos el sábado?", "¿Cuánto se le pagó a Persona Dos la semana pasada?", "¿Cuánto le pagó Administración a Persona Dos la semana pasada?", "¿Cuánto le pago a Persona Dos la semana pasada?", "cuanto se le pago a persona dos el sabado"]) { const x = viernes(f); assert.equal(x.consulta, "pagado", f); assert.match(x.texto, /se le pagaron \$2,100 a Persona Dos/, f); }
  assert.match(viernes("¿Cuánto le toca a Persona Dos hoy?").texto, /^Persona Dos, hoy: ganó \$400 por 1 día\./, "entre semana, «hoy» es ese día"); assert.match(sabado("¿Cuánto ganó Persona Dos el viernes?").texto, /^Persona Dos, el viernes 20: ganó \$400 por 1 día\./);
  assert.equal(sabado("¿Cuánto le pago a Persona Dos?", { pantallasDelRol: ["operacion", "eldia"] }).clase, "sin_permiso", "a quien no ve los pagos no se le dice");
});
test("ya_le_pague_hoy_o_el_sabado_es_de_la_raya_de_esa_semana", () => {
  const con = (eventos, hoy = HOY) => conRaya({ eventos: [...YA_HUBO, ...eventos] }, hoy);
  for (const f of ["¿Ya le pagué a Persona Dos hoy?", "¿Ya le pagué hoy a Persona Dos?", "¿Ya se le pagó a Persona Dos?"]) { assert.match(con([])(f).texto, /^Todavía no hay ningún pago suyo registrado\.\nPersona Dos, esta semana/, f); assert.match(con([pago("t2", 2400)])(f).texto, /^Sí\.\nPersona Dos, esta semana[^]*Ya se le entregaron \$2,400/, f); }
  assert.match(con([pago("t2", 2400)], "2026-11-23")("¿Ya le pagué a Persona Dos el sábado?").texto, /^Sí\.\nPersona Dos, la semana pasada[^]*Ya se le entregaron \$2,400/);
});
test("cuanto_les_pago_a_todos_es_la_raya_que_viene_y_no_lo_pagado_en_el_mes", () => {
  const r = conRaya();
  for (const f of ["¿Cuánto les pago?", "¿Cuánto les pago mañana?", "cuanto les pago mañana", "¿Cuánto pago mañana?", "¿Cuánto pago el sábado?", "¿Cuánto les voy a pagar?", "¿Cuánto hay que pagarles?", "¿Cuánto tengo que pagarles hoy?", "¿Cuánto les pago a todos?", "¿Cuánto le pago a la gente?", "¿Cuánto le pago a la gente mañana?", "¿Cuánto les pago esta semana?"]) { const x = r(f); assert.equal(x.consulta, "pagado", f); assert.match(x.texto, /Falta por pagar: raya de la semana \(lo que falta entregar\) \$7,200\./, f); assert.doesNotMatch(x.texto, /se le pagaron/, f); }
  assert.match(r("¿Cuánto le pagamos a la gente la semana pasada?").texto, /se le pagaron \$6,900 a la gente/); assert.match(r("¿Cuánto se les pagó este mes?").texto, /\$6,900/);
  for (const f of ["¿Cuánto pago de luz?", "¿Cuánto pago de renta mañana?"]) assert.doesNotMatch(r(f).texto, /raya de la semana[^]*\$7,200\.$/, f);
});
test("cuanto_le_toca_a_cada_quien_dice_los_nombres", () => {
  for (const f of ["¿Cuánto le toca a cada quien?", "cuanto le toca a cada quien", "¿Cuánto le toca a cada uno esta semana?", "¿Cuánto le pago a cada quien?", "¿Cuánto les toca a todos?", "¿Cuánto les toca?"]) { const x = conRaya()(f); assert.equal(x.consulta, "pagado", f); assert.match(x.texto, /· Persona Uno: \$3,000\n· Persona Dos: \$2,400\n· Persona Tres: \$1,800/, f); }
});
// Nada se descuenta solo: se dice quién debe y en qué se quedó, que es lo que hay que recordar al pagar.
test("a_quien_le_descuento_dice_quien_debe_y_en_que_quedo", () => {
  const prestamos = [{ id: "q1", trabajadorId: "t2", monto: 1500, abonado: 0, estado: "activo", autorizacion: { condiciones: "El sábado, de su raya" } }, { id: "q2", trabajadorId: "t3", monto: 900, abonado: 400, estado: "activo" }, { id: "q3", trabajadorId: "t1", monto: 300, abonado: 300, estado: "pagado" }], r = conRaya({ prestamos });
  for (const f of ["¿A quién le descuento?", "¿A quién le descuento esta semana?", "¿A quién hay que descontarle?", "¿A quién se le descuenta el sábado?", "¿Quién tiene que abonar?", "¿Quién debe abonar este sábado?", "¿A quién le toca abonar?"]) { const x = r(f); assert.equal(x.consulta, "pagado", f); assert.equal(x.texto, "Nada se descuenta solo: se pone al pagar, en «Abonar a préstamo». Deben:\n· Persona Dos: $1,500 (El sábado, de su raya)\n· Persona Tres: $500, sin decir en qué se quedó", f); }
  for (const f of ["¿Cuánto le descuento a Persona Dos?", "¿Cuánto hay que descontarle a Persona Dos?"]) { const x = r(f); assert.equal(x.consulta, "persona", f); assert.equal(x.texto, "Persona Dos debe $1,500 que se le prestaron; todavía no ha abonado.\nSe quedó en: El sábado, de su raya. No se le descuenta solo.", f); }
  assert.equal(conRaya()("¿A quién le descuento?").texto, "Nadie debe nada de préstamos: no hay nada que descontar."); assert.equal(r("¿A quién le descuento?", { pantallasDelRol: ["operacion"] }).clase, "sin_permiso");
});
// Media raya pagada: «¿a quién ya le pagué?» contestaba lo pagado a todos en el mes.
test("a_quien_ya_le_pague_dice_los_nombres_de_esta_semana", () => {
  const con = (e) => conRaya({ eventos: [...YA_HUBO, ...e] }), va = con([pago("t1", 3000), pago("t2", 400, "transferencia")]), S2 = "Esta semana (del lunes 16 al sábado 21)";
  for (const f of ["¿A quién ya le pagué?", "¿A quiénes ya les pagué?", "¿Quién ya cobró?", "¿Quiénes ya cobraron?", "¿A quién ya se le pagó?", "¿A quién le pagué hoy?", "¿A quién ya le pagamos esta semana?", "a quien ya le pague"]) { const x = va(f); assert.equal(x.consulta, "pagado", f); assert.equal(x.texto, `${S2} se le ha pagado a 2 de 3 personas, $3,400:\n· Persona Uno: $3,000\n· Persona Dos: $400, y le faltan $2,000\nFalta Persona Tres.`, f); }
  assert.equal(con([])("¿A quién ya le pagué?").texto, `${S2} todavía no está registrado el pago de nadie.`); assert.equal(con([pago("t1", 3000), pago("t2", 2400), pago("t3", 1800)])("¿A quién ya le pagué?").texto, `${S2} se le ha pagado a 3 de 3 personas, $7,200:\n· Persona Uno: $3,000\n· Persona Dos: $2,400\n· Persona Tres: $1,800`);
  assert.equal(va("¿A quién le pagamos la semana pasada?").texto, "La semana pasada (del lunes 9 al domingo 15) se le pagó a 3 personas, $6,900:\n· Persona Uno: $3,000\n· Persona Dos: $2,100\n· Persona Tres: $1,800");
  for (const f of ["¿A quién le pagamos la renta?", "¿A quién le pagamos el diésel?", "¿A quién le pagamos en noviembre?"]) assert.equal(preguntaDeLaRaya(f), null, f);
});
test("a_quien_se_le_transfiere_y_cuanto_a_cada_uno_es_lo_de_pagar_a_todos", () => {
  const antes = [pago("t1", 2000, "transferencia", ANTES), pago("t1", 1000, "efectivo", ANTES), pago("t2", 2400, "efectivo", ANTES), pago("t3", 5000, "transferencia", ANTES)].map(conNombre), r = conRaya({ eventos: antes }), S2 = "esta semana (del lunes 16 al sábado 21)";
  for (const f of ["¿A quién se le transfiere?", "¿A quiénes les transfiero?", "¿A quién hay que transferirle?", "¿A quién le disperso?", "¿A quién le vamos a transferir?"]) { const x = r(f); assert.equal(x.consulta, "pagado", f); assert.equal(x.texto, "Esta semana (del lunes 16 al sábado 21), por transferencia, lo mismo que la semana pasada, $3,800 a 2 personas:\n· Persona Uno: $2,000\n· Persona Tres: $1,800\nLo demás, en efectivo: $3,400.", f); }
  for (const f of ["¿Cuánto le transfiero a Persona Uno?", "¿Cuánto se le transfiere a Persona Uno?", "¿Cuánto hay que transferirle a Persona Uno?", "¿Cuánto efectivo le doy a Persona Uno?", "¿Cuánto le doy en efectivo a Persona Uno?"]) { const x = r(f); assert.equal(x.consulta, "pagado", f); assert.equal(x.texto, `Persona Uno, ${S2}: le faltan $3,000.\n· Por transferencia, lo mismo que la semana pasada: $2,000\n· En efectivo: $1,000`, f); }
  assert.equal(r("¿Cuánto le transfiero a Fulano?").texto, "En el personal no hay nadie que se llame «Fulano».", "ni lo de todos");
  assert.equal(r("¿Cuánto le transfiero a Persona Dos?").texto, `Persona Dos, ${S2}: le faltan $2,400. La semana pasada no se le transfirió nada: en efectivo es todo.`);
  assert.equal(conRaya({ eventos: [...antes, pago("t1", 3000)] })("¿Cuánto le transfiero a Persona Uno?").texto, `Persona Uno, ${S2}: de lo que la app sabe, no le falta nada.`); assert.equal(conRaya()("¿A quién se le transfiere?").texto, "La semana pasada no se le transfirió a nadie de la lista: esta semana en efectivo es todo, $7,200.");
  assert.equal(r("¿A quién le transferimos la semana pasada?").texto, "La semana pasada (del lunes 9 al domingo 15) se transfirieron $7,000 a 2 personas:\n· Persona Tres: $5,000\n· Persona Uno: $2,000");
});
test("la_raya_pasada_lo_que_le_toco_y_lo_de_fulano_se_entienden", () => {
  const r = conRaya(); for (const f of ["¿Cuánto fue la raya pasada?", "¿Cuánto fue la nómina anterior?", "¿Cuánto fue de raya la semana pasada?"]) assert.match(r(f).texto, /^La semana pasada \(del lunes 9 al domingo 15\) se le pagaron \$6,900 a la gente:/, f);
  assert.match(conRaya({ actividades: trabajo("t2", ["2026-11-09", "2026-11-10"]) })("¿Cuánto le tocó a Persona Dos la semana pasada?").texto, /^Persona Dos, la semana pasada \(del lunes 9 al domingo 15\): le tocaron \$800 por 2 días\./);
  for (const f of ["¿Cuánto es de Persona Dos?", "¿Cuánto es lo de Persona Dos?", "¿Cuánto es la raya de Persona Dos?", "¿De cuánto es la raya de Persona Dos?"]) assert.match(r(f).texto, /^Persona Dos, esta semana \(del lunes 16 al sábado 21\): le tocan \$2,400 por 6 días\./, f);
});
