// La primera semana, vivida como la va a vivir quien lleva el rancho (recorrido del 5 dic): lo que salió de ahí, en
// reglas. El recorrido como persona es pruebas/auditoria_primera_semana_navegador.py.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { diaConNombre, diasConNombre, periodoEnPalabras, fechaCorta, periodoCorto } from "./calculos.js";
import { diasSinNadie, registradosPorDia, registrarAusencia } from "./pagos.js";
import { cortesVigentes, pintar, borrarCelda, diaParaCopiar, pintadosSinMarcas, marcasPorLoPintado } from "./cortes.js";
import { cancelarEvento } from "./eventos.js";
import { cerrarSemana } from "./cierres.js";
import { elTrabajoDeHoy } from "./hoy.js";

const ADM = { id: "u1", nombre: "ADMINISTRADOR INVENTADO", rol: "admin" };
const LUN = "2026-12-07", MAR = "2026-12-08", MIE = "2026-12-09", JUE = "2026-12-10", VIE = "2026-12-11", SAB = "2026-12-12", DOM = "2026-12-13", LUN2 = "2026-12-14";
const GENTE = ["ANA", "BETO", "CARLA", "DANIEL"].map((n, k) => ({ id: `t-${k}`, nombre: `${n} INVENTADA`, sueldo_semana: 2400, sueldo_dia: 400 }));
let n = 0, reloj = 0;
const cap = () => new Date(Date.parse("2026-12-14T18:00:00-06:00") + (++reloj) * 1000).toISOString();
const pinta = (evs, fecha, ts = GENTE, cortes = ["c1", "c2", "c3"]) => {
  for (const c of cortes) { const r = pintar({ eventos: evs, trabajadorIds: ts.map(t => t.id), fecha, corteId: c, cortes: cortesVigentes(evs), parcelaId: "p1", actividad: "Riego", quien: ADM, capturado: cap(), azar: (++n) / 1e6 }); assert.ok(r.ok, r.dice); evs = [...evs, ...r.eventos]; }
  return evs;
};
const marca = (evs, fecha, ts = GENTE) => {
  for (const t of ts) { const r = marcasPorLoPintado({ eventos: evs, trabajadorId: t.id, fecha, cortes: cortesVigentes(evs), quien: ADM, capturado: cap(), motivo: "todavía no hay checador", azar: (++n) / 1e6 }); assert.ok(r.ok, r.dice); evs = [...evs, ...r.eventos]; }
  return evs;
};
const dia = (evs, fecha, ts = GENTE) => marca(pinta(evs, fecha, ts), fecha, ts);
const sin = (evs, mas = {}) => diasSinNadie({ personas: GENTE, eventos: evs, desde: LUN, hasta: DOM, hoy: SAB, ...mas });

test("un_dia_se_dice_en_palabras_como_en_el_rancho", () => {
  assert.equal(diaConNombre(LUN), "lunes 7"); assert.equal(diaConNombre(SAB), "sábado 12"); assert.equal(diaConNombre(DOM), "domingo 13");
  assert.equal(diaConNombre(""), ""); assert.equal(diaConNombre("ayer"), "", "lo que no es una fecha no se inventa");
  assert.equal(diasConNombre([LUN]), "lunes 7"); assert.equal(diasConNombre([LUN, MAR]), "lunes 7 y martes 8");
  assert.equal(diasConNombre([LUN, MAR, JUE]), "lunes 7, martes 8 y jueves 10"); assert.equal(diasConNombre([]), "");
});

test("la_semana_de_la_hoja_que_se_firma_se_dice_en_palabras_y_no_como_la_guarda_la_maquina", () => {
  assert.equal(periodoEnPalabras(LUN, DOM), "del lunes 7 al domingo 13 de diciembre de 2026");
  assert.equal(periodoEnPalabras("2026-11-30", "2026-12-06"), "del lunes 30 de noviembre al domingo 6 de diciembre de 2026", "si cambia el mes, cada fecha dice el suyo");
  assert.equal(periodoEnPalabras("2026-12-28", "2027-01-03"), "del lunes 28 de diciembre de 2026 al domingo 3 de enero de 2027", "y si cambia el año, también");
  assert.equal(periodoEnPalabras(SAB, SAB), "el sábado 12 de diciembre de 2026");
  assert.equal(periodoEnPalabras("", DOM), ""); assert.equal(periodoEnPalabras(LUN, "pronto"), "", "lo que no es una fecha no se inventa");
});

test("un_dia_que_nadie_registro_se_pregunta_una_vez_y_no_una_por_persona", () => {
  // Se empezó a usar el miércoles: lunes y martes no tienen nada de nadie.
  const evs = dia([], MIE);
  assert.deepEqual(diasSinNadie({ personas: GENTE, eventos: evs, desde: LUN, hasta: DOM, hoy: MIE }), [LUN, MAR], "el miércoles ya tiene registro; lo de después todavía no pasa");
  // Al día siguiente en la mañana, hoy tampoco tiene nada: se dice (la pantalla lo nombra aparte, no es un atraso).
  assert.deepEqual(diasSinNadie({ personas: GENTE, eventos: evs, desde: LUN, hasta: DOM, hoy: JUE }), [LUN, MAR, JUE]);
  // El domingo no le toca a nadie: nunca es un día «sin registrar».
  assert.ok(!sin(dia(dia(dia(dia(dia(dia([], LUN), MAR), MIE), JUE), VIE), SAB), { hoy: DOM }).includes(DOM));
});

test("basta_que_haya_algo_de_una_persona_para_que_el_dia_no_sea_de_nadie", () => {
  const conUna = dia([], LUN, [GENTE[0]]);
  assert.ok(!sin(conUna).includes(LUN), "una persona con su día: de las demás la pregunta sí es por cada una");
  const aus = registrarAusencia({ trabajadorId: "t-1", desde: MAR, clase: "falta", quien: ADM, cuando: `${MAR}T18:00:00-06:00`, azar: 0.5 });
  assert.ok(aus.ok, aus.dice);
  assert.ok(!sin(aus.eventos).includes(MAR), "una falta registrada también es algo dicho de ese día");
  assert.ok(!sin([], { asistencia: [{ trabajadorId: "t-2", fecha: JUE, presente: true }] }).includes(JUE), "el pase de lista también");
  assert.ok(!sin([], { actividades: [{ id: "a1", fecha: VIE, registradoPor: { id: "t-3" }, costoMO: 400 }] }).includes(VIE), "y una actividad tecleada");
  assert.ok(sin([], { actividades: [{ id: "a1", fecha: VIE, registradoPor: { id: "t-3" }, cancelado: { motivo: "x" } }] }).includes(VIE), "una actividad cancelada no cuenta");
  // Una marca cancelada ya no dice nada de ese día.
  const m = marca(pinta([], MIE, [GENTE[0]]), MIE, [GENTE[0]]);
  const canceladas = m.map(e => { const r = cancelarEvento(e, { motivo: "se capturó en otro día", quien: ADM, cuando: `${MIE}T19:00:00-06:00` }); return r.ok ? r.evento : e; });
  assert.ok(sin(canceladas).includes(MIE), "con todo cancelado, el día vuelve a estar sin registrar");
});

test("con_muy_poca_gente_o_con_gente_que_no_le_toca_no_se_supone_nada", () => {
  assert.deepEqual(diasSinNadie({ personas: GENTE.slice(0, 2), eventos: [], desde: LUN, hasta: DOM, hoy: SAB }), [], "con dos personas, si no hay nada de una, la pregunta es por ella");
  const deLunesAViernes = GENTE.map(t => ({ ...t, diasAsistencia: [1, 2, 3, 4, 5] }));
  assert.ok(!diasSinNadie({ personas: deLunesAViernes, eventos: [], desde: LUN, hasta: DOM, hoy: SAB }).includes(SAB), "si a nadie le toca el sábado, el sábado no falta de registrar");
  const deBaja = GENTE.map((t, k) => (k < 2 ? { ...t, activo: false } : t));
  assert.deepEqual(diasSinNadie({ personas: deBaja, eventos: [], desde: LUN, hasta: DOM, hoy: SAB }), [], "quien ya no está no cuenta para decir que faltó un día");
  const nuevos = GENTE.map(t => ({ ...t, fechaIngreso: JUE }));
  assert.deepEqual(diasSinNadie({ personas: nuevos, eventos: [], desde: LUN, hasta: DOM, hoy: SAB }), [JUE, VIE, SAB], "antes de que entraran a trabajar no había día que registrar");
  assert.deepEqual(diasSinNadie({ personas: GENTE, eventos: [] }), [], "sin semana ni hoy no se dice nada");
});

test("de_quien_hay_algo_cada_dia_no_dice_que_trabajo_ni_que_se_le_paga", () => {
  const evs = pinta([], LUN, GENTE.slice(0, 3));       // pintados, sin marcas
  const { por, gente } = registradosPorDia({ personas: GENTE, eventos: evs, desde: LUN, hasta: DOM });
  assert.equal(gente.length, 4); assert.deepEqual([...por.get(LUN)].sort(), ["t-0", "t-1", "t-2"]); assert.equal(por.has(MAR), false);
});

test("los_lunes_se_copia_del_sabado_y_no_de_un_domingo_vacio", () => {
  let evs = dia([], VIE); evs = marca(pinta(evs, SAB, GENTE, ["c1", "c2"]), SAB);
  assert.deepEqual(diaParaCopiar(evs, { fecha: SAB, hoy: SAB }), { fecha: VIE, ayer: true, despues: false }, "de un día para otro, es ayer");
  assert.deepEqual(diaParaCopiar(evs, { fecha: LUN2, hoy: LUN2 }), { fecha: SAB, ayer: false, despues: false }, "el lunes: del sábado, que es el último día con algo pintado");
  assert.equal(diaParaCopiar([], { fecha: LUN2, hoy: LUN2 }), null, "sin nada pintado no hay de dónde copiar");
  assert.equal(diaParaCopiar(evs, { fecha: "2026-12-30", hoy: "2026-12-30" }), null, "de hace más de una semana no se copia: ya no es lo de siempre");
});

test("al_poner_al_corriente_un_dia_de_antes_se_copia_del_dia_registrado_mas_cercano", () => {
  const evs = dia([], MIE);                             // se empezó el miércoles
  assert.deepEqual(diaParaCopiar(evs, { fecha: LUN, hoy: JUE }), { fecha: MIE, ayer: false, despues: true }, "el lunes atrasado: del miércoles, que es el más cercano");
  assert.deepEqual(diaParaCopiar(evs, { fecha: MAR, hoy: JUE }), { fecha: MIE, ayer: false, despues: true });
  assert.equal(diaParaCopiar(evs, { fecha: LUN, hoy: MAR }), null, "nunca de un día que todavía no pasa");
  // Con el lunes ya puesto, el martes se copia de ayer (hacia atrás va primero).
  assert.deepEqual(diaParaCopiar(dia(evs, LUN), { fecha: MAR, hoy: JUE }), { fecha: LUN, ayer: true, despues: false });
});

test("un_dia_con_todo_borrado_no_sirve_para_copiar", () => {
  let evs = pinta([], VIE, [GENTE[0]], ["c1"]);
  const b = borrarCelda({ trabajadorIds: ["t-0"], fecha: VIE, corteId: "c1", cortes: cortesVigentes(evs), quien: ADM, capturado: cap(), azar: 0.7 });
  assert.ok(b.ok, b.dice); evs = [...evs, ...b.eventos];
  assert.equal(diaParaCopiar(evs, { fecha: SAB, hoy: SAB }), null);
});

test("pintado_y_sin_entrada_ni_salida_no_es_que_no_vino", () => {
  let evs = pinta([], JUE);                              // se pintó y se olvidaron las marcas
  assert.deepEqual(pintadosSinMarcas(evs, { fecha: JUE, personas: GENTE, hoy: VIE, ahora: `${VIE}T08:00:00-06:00` }).sort(), ["t-0", "t-1", "t-2", "t-3"]);
  assert.ok(!sin(evs).includes(JUE), "ese día sí tiene algo: no es de los que nadie registró");
  evs = marca(evs, JUE, GENTE.slice(0, 3));
  assert.deepEqual(pintadosSinMarcas(evs, { fecha: JUE, personas: GENTE, hoy: VIE, ahora: `${VIE}T08:00:00-06:00` }), ["t-3"], "a quien ya se le pusieron ya no le falta");
  assert.deepEqual(pintadosSinMarcas(evs, { fecha: VIE, personas: GENTE, hoy: VIE, ahora: `${VIE}T08:00:00-06:00` }), [], "un día sin nada pintado no tiene a quién le falten");
});

test("el_trabajo_de_hoy_dice_lo_que_hay_y_lo_que_falta_de_la_semana_sin_decidir_nada", () => {
  // Jueves en la tarde: se empezó el miércoles, hoy se pintó a tres y sólo a dos se les pusieron sus marcas.
  let evs = dia([], MIE); evs = pinta(evs, JUE, GENTE.slice(0, 3)); evs = marca(evs, JUE, GENTE.slice(0, 2));
  const t = elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: JUE, ahora: `${JUE}T17:30:00-06:00` });
  assert.equal(t.gente, 4); assert.equal(t.conAlgoHoy, 3); assert.equal(t.sinMarcasHoy, 1); assert.equal(t.hoySinNada, false);
  assert.equal(t.sinSalidaHoy, 0); assert.deepEqual(t.sinSalidaAntes, [], "a quien se le pusieron entrada y salida no le falta nada");
  assert.deepEqual(t.atrasados, [LUN, MAR], "los días de esta semana que nadie registró, sin contar hoy");
  assert.deepEqual(t.sinMarcasAntes, []);
  // Viernes en la mañana: hoy sin nada; el jueves quedó una persona pintada sin marcas.
  const v = elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: VIE, ahora: `${VIE}T08:00:00-06:00` });
  assert.equal(v.hoySinNada, true); assert.equal(v.conAlgoHoy, 0); assert.deepEqual(v.atrasados, [LUN, MAR]);
  assert.deepEqual(v.sinMarcasAntes, [{ fecha: JUE, cuantos: 1 }]);
  // El lunes siguiente empieza otra semana: los atrasos de ESTA semana empiezan de cero; lo de la pasada va aparte.
  assert.deepEqual(elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: LUN2, ahora: `${LUN2}T08:00:00-06:00` }).atrasados, []);
  assert.equal(elTrabajoDeHoy({ eventos: evs, personas: GENTE }), null, "sin saber qué día es no se dice nada");
});

test("a_quien_se_le_puso_solo_la_entrada_le_falta_la_salida_y_se_dice_cuando_el_dia_ya_acabo", () => {
  // Jueves, 4:45 de la tarde: se pinta el día y se ponen las marcas antes de que acabe el último corte → sólo la entrada.
  let evs = dia([], MIE); evs = pinta(evs, JUE);
  for (const t of GENTE) { const r = marcasPorLoPintado({ eventos: evs, trabajadorId: t.id, fecha: JUE, cortes: cortesVigentes(evs), quien: ADM, capturado: `${JUE}T22:45:00.000Z`, motivo: "todavía no hay checador", azar: (++n) / 1e6 }); assert.ok(r.ok, r.dice); evs = [...evs, ...r.eventos]; }
  assert.deepEqual(evs.filter(e => e.tipo === "marca" && e.fecha === JUE).map(e => e.datos.sentido), ["entrada", "entrada", "entrada", "entrada"], "a media tarde sólo se pone la entrada");
  const aLas445 = elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: JUE, ahora: `${JUE}T16:45:00-06:00` });
  assert.equal(aLas445.sinSalidaHoy, 0, "mientras el día no acaba, que falte la salida es lo normal: no se pide");
  assert.equal(elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: JUE, ahora: `${JUE}T17:05:00-06:00` }).sinSalidaHoy, 4, "ya acabó el último corte: ahora sí falta");
  const viernes = elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: VIE, ahora: `${VIE}T08:00:00-06:00` });
  assert.deepEqual(viernes.sinSalidaAntes, [{ fecha: JUE, cuantos: 4 }], "al día siguiente se recuerda: sin salida su costo no llega a la parcela");
  assert.deepEqual(viernes.sinMarcasAntes, [], "no es lo mismo que estar pintado sin ninguna marca");
});

test("el_sabado_que_se_quedo_sin_salida_se_recuerda_el_lunes_aunque_ya_sea_otra_semana", () => {
  // Sábado, 4 de la tarde: se pinta el día completo y se ponen las marcas → sólo la entrada. Nadie vuelve.
  let evs = pinta([], SAB);
  for (const t of GENTE) { const r = marcasPorLoPintado({ eventos: evs, trabajadorId: t.id, fecha: SAB, cortes: cortesVigentes(evs), quien: ADM, capturado: `${SAB}T22:00:00.000Z`, motivo: "todavía no hay checador", azar: (++n) / 1e6 }); assert.ok(r.ok, r.dice); evs = [...evs, ...r.eventos]; }
  const lunes = elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: LUN2, ahora: `${LUN2}T08:00:00-06:00` });
  assert.deepEqual(lunes.sinSalidaAntes, [{ fecha: SAB, cuantos: 4 }], "el lunes todavía se dice: sin la salida, el costo del sábado no llega a la parcela");
  assert.deepEqual(lunes.atrasados, [], "los días que nadie registró son sólo los de ESTA semana: lo de antes de empezar no es un atraso");
  // Ocho días después ya no se arrastra en el inicio (sigue en «por aclarar» de Mano de obra).
  assert.deepEqual(elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: "2026-12-20", ahora: "2026-12-20T08:00:00-06:00" }).sinSalidaAntes, []);
});

test("pintado_sin_marcas_pero_ya_se_dijo_que_paso_ya_no_se_pide", () => {
  // Se pintó a todos y uno no vino. En lugar de borrarle la celda, se dice que faltó.
  let evs = pinta([], VIE); evs = marca(evs, VIE, GENTE.slice(0, 3));
  assert.deepEqual(pintadosSinMarcas(evs, { fecha: VIE, personas: GENTE, hoy: SAB, ahora: `${SAB}T08:00:00-06:00` }), ["t-3"]);
  const aus = registrarAusencia({ trabajadorId: "t-3", desde: VIE, clase: "falta", quien: ADM, cuando: `${SAB}T08:10:00-06:00`, azar: 0.7 });
  assert.ok(aus.ok, aus.dice);
  assert.deepEqual(pintadosSinMarcas([...evs, ...aus.eventos], { fecha: VIE, personas: GENTE, hoy: SAB, ahora: `${SAB}T08:30:00-06:00` }), [], "dicha la falta, ya no se pide su entrada y su salida");
  assert.deepEqual(elTrabajoDeHoy({ eventos: [...evs, ...aus.eventos], personas: GENTE, hoy: SAB, ahora: `${SAB}T08:30:00-06:00` }).sinMarcasAntes, []);
  // Y quien tiene su actividad tecleada de ese día tampoco: su día sale de ahí.
  const tecleada = [{ id: "a1", fecha: VIE, registradoPor: { tipo: "trabajador", id: "t-3" }, costoMO: 400 }];
  assert.deepEqual(pintadosSinMarcas(evs, { fecha: VIE, personas: GENTE, hoy: SAB, ahora: `${SAB}T08:30:00-06:00`, actividades: tecleada }), []);
  assert.deepEqual(pintadosSinMarcas(evs, { fecha: VIE, personas: GENTE, hoy: SAB, ahora: `${SAB}T08:30:00-06:00`, actividades: [{ ...tecleada[0], cancelado: true }] }), ["t-3"], "una actividad cancelada no explica nada");
});

test("el_sabado_que_nadie_registro_se_recuerda_la_semana_siguiente_si_esa_semana_se_uso_y_no_se_cerro", () => {
  // Se empezó el miércoles; se registraron miércoles, jueves y viernes; el sábado se pagó de memoria y nadie lo registró.
  const evs = dia(dia(dia([], MIE), JUE), VIE);
  const lunes = elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: LUN2, ahora: `${LUN2}T08:00:00-06:00` });
  assert.deepEqual(lunes.atrasadosDeAntes, [SAB], "el sábado olvidado se recuerda el lunes; el lunes y el martes de antes de empezar, no; el domingo no le toca a nadie");
  assert.deepEqual(lunes.atrasados, [], "y no se mezcla con los atrasos de esta semana");
  assert.deepEqual(elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: "2026-12-19", ahora: "2026-12-19T08:00:00-06:00" }).atrasadosDeAntes, [SAB], "se recuerda toda la semana siguiente");
  assert.deepEqual(elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: "2026-12-21", ahora: "2026-12-21T08:00:00-06:00" }).atrasadosDeAntes, [], "dos semanas después ya no (la semana anterior a ésa no se usó: no se supone nada)");
  // Durante la misma semana no es «de antes»: sale con los de esta semana.
  assert.deepEqual(elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: SAB, ahora: `${SAB}T08:00:00-06:00` }).atrasadosDeAntes, []);
  // Si esa semana se cerró, quien la cerró ya la vio: no se vuelve a pedir (y su tabla no se pinta sin reabrirla).
  const c = cerrarSemana({ eventos: evs, desde: LUN, hasta: DOM, renglones: [], quien: ADM, cuando: `${SAB}T19:00:00-06:00`, fecha: SAB, azar: 0.31 });
  assert.ok(c.ok, c.dice);
  assert.deepEqual(elTrabajoDeHoy({ eventos: [...evs, c.evento], personas: GENTE, hoy: LUN2, ahora: `${LUN2}T08:00:00-06:00` }).atrasadosDeAntes, []);
  // Si ese día ya viene en la raya de Excel que se subió, está registrado ahí: no se le olvidó a nadie (25 dic). Tampoco pide las marcas de quien quedó pintado.
  assert.deepEqual(elTrabajoDeHoy({ eventos: evs, personas: GENTE, hoy: LUN2, ahora: `${LUN2}T08:00:00-06:00`, enLaRaya: new Set([SAB]) }).atrasadosDeAntes, []);
  // Una semana en la que no se registró nada de nadie no se supone trabajada: no hay nada que recordar.
  assert.deepEqual(elTrabajoDeHoy({ eventos: [], personas: GENTE, hoy: LUN2, ahora: `${LUN2}T08:00:00-06:00` }).atrasadosDeAntes, []);
});

test("la_tarjeta_del_trabajo_de_hoy_solo_lleva_y_ningun_modulo_de_dinero_la_lee", () => {
  const hoyJs = readFileSync(new URL("./hoy.js", import.meta.url), "utf8");
  assert.ok(!/nuevoEvento|\b(add|upd)\(\s*["']/.test(hoyJs), "hoy.js junta y dice: no escribe nada");
  for (const m of ["pagos.js", "cuadrillas.js", "cierres.js", "resultado.js", "prestaciones.js", "indirectos.js", "cierreMes.js"]) {
    assert.ok(!/from ["']\.\/hoy\.js["']/.test(readFileSync(new URL(`./${m}`, import.meta.url), "utf8")), `${m} no depende de la tarjeta del inicio`);
  }
});
test("en_un_renglon_de_lista_la_fecha_va_corta_y_en_palabras_no_como_la_escribe_una_maquina", () => {
  assert.equal(fechaCorta("2026-12-19"), "19 dic 2026"); assert.equal(fechaCorta("pronto"), ""); assert.equal(fechaCorta(null), "");
  assert.equal(periodoCorto("2026-12-14", "2026-12-19"), "del 14 al 19 dic 2026"); assert.equal(periodoCorto("2026-11-30", "2026-12-05"), "del 30 nov al 5 dic 2026");
  assert.equal(periodoCorto("2025-12-29", "2026-01-03"), "del 29 dic 2025 al 3 ene 2026"); assert.equal(periodoCorto("2026-12-19", "2026-12-19"), "el 19 dic 2026"); assert.equal(periodoCorto("2026-12-19"), "el 19 dic 2026"); assert.equal(periodoCorto("", ""), "");
});
