// EL DÍA DE LO QUE SE REGISTRA HABLANDO (25 dic): «ayer compramos…» o «el lunes regaron…» se guardaban con la fecha de HOY, y la tarjeta no lo decía: el gasto quedaba en
// otro día y el trabajo, en el día equivocado para pagar. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entenderLoDicho } from "./voz.js";
import { diaDeLoDicho, soloDiceElDia } from "./fechasClaras.js";
import { preparar, decirPropuesta, aclarar, confirmarDelChat } from "./operaciones.js";
import { respuestaDelAsistente, relacionar, respuestaCorta, decirDeRespuestaCorta } from "./mensajeria.js";
import { clasificarMensaje } from "./chat.js";

const HOY = "2026-12-26", CUANDO = `${HOY}T18:00:00.000Z`;   // sábado
const personas = [{ id: "t1", nombre: "Beltrano", activo: true }, { id: "t2", nombre: "Zutano", activo: true }], parcelas = [{ id: "p4", nombre: "Rancho 4" }, { id: "p53", nombre: "El 53" }];
const dichas = (texto, hoy = HOY) => entenderLoDicho({ texto, personas, parcelas, insumos: [], hoy }).propuestas, una = (texto, hoy) => dichas(texto, hoy)[0];
const de = { id: "u", nombre: "Uno", rol: "admin" }, plan = (texto) => preparar({ mensaje: { id: "m1", de, cuando: CUANDO }, entendido: { propuestas: dichas(texto) } });

test("lo_que_se_dice_de_ayer_o_del_lunes_se_guarda_con_ese_dia", () => {
  for (const [f, dia] of [["Ayer compramos 3 bultos de urea en 1500 pesos", "2026-12-25"], ["antier se compró diésel, 2000 pesos", "2026-12-24"], ["El lunes compramos 3 bultos de urea en 1500 pesos", "2026-12-21"], ["Compramos 500 pesos de gasolina el jueves", "2026-12-24"], ["El sábado compramos 500 pesos de clavos", "2026-12-19"], ["El 23 compramos 1200 pesos de refacciones", "2026-12-23"], ["El 15 de diciembre compramos 1200 pesos de refacciones", "2026-12-15"], ["Hace 3 días compramos 2 filtros en 500 pesos", "2026-12-23"],
    ["Hoy compramos 500 pesos de clavos", HOY], ["Compramos 500 pesos de clavos", HOY], ["Beltrano trabajó ayer en Rancho 4 ocho horas", "2026-12-25"], ["Anoche regaron Rancho 4", "2026-12-25"], ["Cosechamos 40 cajas en El 53 el viernes", "2026-12-25"], ["Ayer en la mañana regamos el 53", "2026-12-25"], ["Se descompuso la bomba el miércoles", "2026-12-23"], ["Beltrano faltó el miércoles", "2026-12-23"], ["Pagamos la luz de noviembre, 3000 pesos", HOY]]) assert.equal(una(f).fecha, dia, f);
  // Lo que está por hacer no lleva el lunes pasado; y el 4 de «regamos el 4» es la parcela.
  for (const f of ["Mañana hay que comprar urea", "El lunes hay que comprar urea", "El lunes que viene llega el diésel", "Regamos el 4 seis horas", "Hace falta diésel"]) assert.equal(una(f).fecha, HOY, f);
  assert.equal(una("El lunes compramos 500 pesos de clavos", "2026-12-21").fecha, "2026-12-14", "en lunes, «el lunes» es el pasado: el de hoy se dice «hoy»");
});
test("el_numero_del_dia_no_es_el_importe_ni_la_cantidad", () => {
  const a = una("El 23 compramos 1200 pesos de refacciones"); assert.equal(a.monto, 1200); const b = una("Hace 3 días compramos 2 bultos de urea en 500 pesos"); assert.equal(b.monto, 500); assert.equal(b.cantidad.valor, 2);
  const c = una("El 23 de diciembre compramos refacciones"); assert.equal(c.monto, null); assert.ok(c.falta.includes("cuánto costó")); assert.equal(c.frase, "El 23 de diciembre compramos refacciones", "la frase queda como se dijo");
});
test("lo_que_sigue_en_el_mismo_mensaje_es_del_mismo_dia_si_no_se_dice_otro", () => {
  const f = (t) => dichas(t).map(x => x.fecha.slice(8)); assert.deepEqual(f("Ayer regamos Rancho 4 seis horas. Compramos 2 filtros en 500 pesos."), ["25", "25"]); assert.deepEqual(f("Ayer compramos 2 filtros en 500 pesos. Hoy compramos 3 en 700 pesos."), ["25", "26"]);
  assert.deepEqual(f("Ayer se descompuso la bomba. Hace falta comprar un empaque."), ["25", "26"], "lo que hace falta, hace falta hoy"); assert.deepEqual(f("Compramos 2 filtros en 500 pesos. Ayer regamos Rancho 4 seis horas."), ["26", "25"]);
});
test("de_un_tramo_se_pregunta_que_dia_fue_y_la_respuesta_lo_dice", () => {
  for (const f of ["La semana pasada pagamos 3000 pesos de luz", "Compramos 3000 pesos de diésel el mes pasado", "Ayer y hoy compramos 3000 pesos de diésel"]) { const x = una(f); assert.ok(x.falta.includes("qué día fue"), f); assert.match(plan(f).propuestas[0].preguntas.at(-1), /^¿Qué día fue\?/, f); }
  const p = una("La semana pasada pagamos 3000 pesos de luz"); for (const [t, dia] of [["el jueves 17", "2026-12-17"], ["el 18", "2026-12-18"], ["fue el sábado", "2026-12-19"], ["viernes", "2026-12-25"], ["antier", "2026-12-24"]]) { const r = aclarar({ propuesta: p, respuesta: { texto: t }, personas, parcelas, hoy: HOY }); assert.equal(r.ok, true, t); assert.equal(r.propuesta.fecha, dia, t); assert.deepEqual(r.propuesta.falta, [], t); }
  assert.equal(aclarar({ propuesta: p, respuesta: { texto: "quién sabe" }, personas, parcelas, hoy: HOY }).ok, false);
});
test("la_tarjeta_y_la_respuesta_dicen_el_dia_cuando_no_es_hoy", () => {
  const p = plan("El lunes compramos 3 bultos de urea en 1500 pesos").propuestas[0]; assert.match(decirPropuesta(p), /^Gasto de \$1,500 · lunes 21 dic 2026$/); assert.match(respuestaDelAsistente({ plan: { propuestas: [p] } }), /lo dejé preparado como gasto, con fecha del lunes 21 dic 2026; falta que lo confirmes\./);
  const q = plan("Compramos 3 bultos de urea en 1500 pesos").propuestas[0]; assert.equal(decirPropuesta(q), "Gasto de $1,500"); assert.doesNotMatch(respuestaDelAsistente({ plan: { propuestas: [q] } }), /con fecha/);
});
test("si_el_dia_no_era_ese_se_corrige_contestando_y_asi_se_guarda", () => {
  const e = clasificarMensaje({ mensaje: { id: "m1", canal: "chat", de, cuando: CUANDO, texto: "Compramos 3 bultos de urea en 1500 pesos" }, personas, parcelas, insumos: [], hoy: HOY }), msj = { ...e, id: "m1", canal: "chat", de, cuando: CUANDO, estado: "propuesto" };
  const r = relacionar({ mensajes: [msj], nuevo: { id: "m2", de, cuando: `${HOY}T18:01:00.000Z`, texto: "fue ayer" }, personas, parcelas, ahora: `${HOY}T18:01:00.000Z`, hoy: HOY }); assert.equal(r?.clase, "aclaracion"); assert.equal(r.propuesta.fecha, "2026-12-25"); assert.match(r.dice, /el día: viernes 25 dic 2026/);
  const h = confirmarDelChat({ mensaje: msj, propuesta: r.propuesta, quien: de, hoy: HOY, cuando: CUANDO, parcelas, maquinaria: [], eventos: [] }); assert.equal(h.ok, true); assert.equal(h.escrituras[0].registro.fecha, "2026-12-25");
  assert.equal(relacionar({ mensajes: [msj], nuevo: { id: "m2", de, cuando: `${HOY}T18:01:00.000Z`, texto: "ayer regamos Rancho 4" }, personas, parcelas, ahora: `${HOY}T18:01:00.000Z`, hoy: HOY })?.clase, undefined, "eso es otra cosa, no una corrección");
});
test("que_dia_se_dijo", () => {
  assert.deepEqual(diaDeLoDicho("ayer", HOY), { fecha: "2026-12-25" }); assert.deepEqual(diaDeLoDicho("del lunes al miércoles", HOY), { cual: true }); assert.deepEqual(diaDeLoDicho("lo de siempre", HOY), {}); assert.deepEqual(diaDeLoDicho("el 28 vence la luz", HOY), {}, "lo que viene no es de antes");
  for (const [t, dia] of [["fue ayer", "2026-12-25"], ["no, fue el lunes", "2026-12-21"], ["eso fue el 23", "2026-12-23"], ["ayer", "2026-12-25"], ["hoy", HOY], ["es del jueves", "2026-12-24"]]) assert.equal(soloDiceElDia(t, HOY), dia, t); for (const t of ["ayer regamos", "gracias", "500 pesos", "la semana pasada"]) assert.equal(soloDiceElDia(t, HOY), null, t);
});
// 25 dic, al probar lo anterior con una copia de los datos: «trabajaron Beltrano y Zutano en Don José 2» le ponía el día también a Don Mengano, por el «Don» de la parcela.
test("el_nombre_de_la_parcela_no_es_el_de_una_persona", () => {
  const gente = [...personas, { id: "t3", nombre: "Don Mengano", activo: true }, { id: "t4", nombre: "José Perengano", activo: true }], lugares = [...parcelas, { id: "pj", nombre: "Don José 2" }], quienes = (texto) => entenderLoDicho({ texto, personas: gente, parcelas: lugares, insumos: [], hoy: HOY }).propuestas[0].personas.map(p => p.nombre);
  assert.deepEqual(quienes("El jueves trabajaron Beltrano y Zutano en Don José 2"), ["Beltrano", "Zutano"]); assert.deepEqual(quienes("Trabajaron en Don José 2 ocho horas"), []);
  assert.deepEqual(quienes("Trabajó Don Mengano en Don José 2"), ["Don Mengano"]); assert.deepEqual(quienes("Mengano y José trabajaron en Don José 2"), ["Don Mengano", "José Perengano"]); assert.deepEqual(quienes("Trabajó Mengano en Rancho 4"), ["Don Mengano"]);
});
// Y lo que cuenta para el pago se quedaba callado como nota: «Fulano abonó 1500», «faltó el miércoles», «el jueves no se trabajó». Se dice a dónde va, con su botón.
test("lo_que_cuenta_para_el_pago_no_se_queda_callado_como_nota", () => {
  const p = (t) => plan(t).propuestas[0];
  for (const f of ["Beltrano abonó 1500 pesos a su préstamo", "Beltrano abonó 1500", "Le descontamos 1500 a Beltrano", "Se le rebajaron 500 a Zutano de su préstamo"]) { const x = p(f); assert.equal(x.tipo, "nota", f); assert.equal(x.pantalla, "nomina", f); assert.match(x.aviso, /«Abonar a préstamo»/, f); }
  for (const f of ["Beltrano faltó el miércoles", "Hoy no vino Zutano", "El jueves no se trabajó", "Ayer nadie trabajó", "Hoy vinieron Beltrano y Zutano", "El viernes fue festivo", "Beltrano no trabajó ayer", "Beltrano descansó el martes"]) { const x = p(f); assert.equal(x.tipo, "nota", f); assert.equal(x.pantalla, "eldia", f); assert.match(x.aviso, /cuenta para el pago/, f); }
  assert.equal(p("Ayer regamos Rancho 4 seis horas").pantalla, "riego"); assert.equal(p("Ayer vendimos 500 kilos de chile a 60 pesos").pantalla, "salidas");
  // Lo que se le abona a una deuda nuestra tampoco es un gasto: contaría dos veces.
  for (const f of ["Le abonamos 5000 pesos a Agroinsumos", "Abonamos 5000 pesos a la deuda del fertilizante"]) { const x = p(f); assert.equal(x.tipo, "nota", f); assert.equal(x.pantalla, "deudas", f); }
  assert.match(respuestaDelAsistente({ plan: plan("Beltrano abonó 1500") }), /Todavía no se registra hablando/);
  for (const f of ["Vino el veterinario", "Llegó el diésel", "Se regó el aceite en la bodega"]) assert.equal(p(f).pantalla, null, f); const abono = p("Compramos abono en 900 pesos"); assert.equal(abono.tipo, "gasto"); assert.equal(abono.datos.monto, 900);
});
test("lo_que_trabajo_una_sola_persona_se_entiende_igual_que_lo_de_varias", () => {
  const p = plan("Beltrano trabajó ayer en Rancho 4 ocho horas").propuestas[0]; assert.equal(p.tipo, "actividad"); assert.deepEqual([p.datos.fecha, p.datos.parcelaNombre, p.datos.horas, p.datos.personas.map(x => x.nombre).join()], ["2026-12-25", "Rancho 4", 8, "Beltrano"]); assert.deepEqual(p.falta, []);
  assert.deepEqual(plan("Zutano anduvo en Rancho 4").propuestas[0].tipo, "actividad"); assert.deepEqual(plan("Zutano trabajó ayer").propuestas[0].falta, ["en qué parcela", "cuántas horas"]); assert.equal(plan("El trabajo de Beltrano quedó bien").propuestas[0].tipo, "nota");
});
test("si_se_dijo_cuanto_se_presto_no_se_vuelve_a_preguntar", () => {
  for (const [f, monto] of [["Le presté 500 a Beltrano", 500], ["Le prestamos mil quinientos a Zutano", 1500], ["Le presté 500 pesos a Beltrano", 500], ["Se le dio un préstamo a Beltrano de 800", 800], ["Ayer le presté 700 a Zutano", 700], ["El 23 le presté 700 a Zutano", 700]]) { const p = plan(f).propuestas[0]; assert.equal(p.tipo, "prestamo", f); assert.equal(p.datos.monto, monto, f); assert.deepEqual(p.falta, [], f); }
  assert.ok(plan("Le presté a Beltrano").propuestas[0].falta.includes("cuánto se prestó"));
});
test("el_ejemplo_que_da_la_app_se_entiende", () => {
  const m = /por ejemplo: «([^»]+)»/.exec(decirDeRespuestaCorta(respuestaCorta("sí", []))); assert.ok(m); const p = plan(m[1]).propuestas[0]; assert.notEqual(p.tipo, "nota", m[1]); assert.deepEqual(p.falta, [], m[1]);
});
test("lo_que_se_dice_que_se_hara_no_hereda_el_dia_de_antes", () => { assert.deepEqual(dichas("Ayer compramos 500 pesos de clavos. Mañana regamos 3 horas.").map(x => x.fecha.slice(8)), ["25", "26"]); });
// Todas las parcelas del rancho llevan número: «en Rancho 4 ocho horas» se leía 12 horas, «en El 53 cuarenta cajas», 93, y «para Rancho 4 mil pesos», $4,000.
test("el_numero_de_la_parcela_no_se_junta_con_lo_que_sigue", () => {
  const x = (t) => { const p = una(t); return [p.horas ?? null, p.cantidad?.valor ?? null, p.monto ?? null]; };
  for (const [t, espera] of [["Trabajaron Beltrano y Zutano en Rancho 4 ocho horas", [8, null, null]], ["Trabajaron Beltrano y Zutano en Rancho 4 8 horas", [8, null, null]], ["Cosechamos en El 53 cuarenta cajas", [null, 40, null]], ["Cosechamos en la 53 40 cajas", [null, 40, null]], ["Compramos para Rancho 4 mil pesos de urea", [null, null, 1000]], ["Compramos 3 bultos de urea para Rancho 4 en 1500 pesos", [null, 3, 1500]], ["Terminamos en Rancho 4 dos reguladores de deshierbe", [null, 2, null]], ["Compramos 3 bultos de urea a 500 pesos cada uno para el 53", [null, 3, 1500]]]) assert.deepEqual(x(t), espera, t);
  assert.equal(una("Trabajaron Beltrano y Zutano en Rancho 4 ocho horas").parcelas[0].nombre, "Rancho 4");
});
// «El jueves 17» es el 17, no el jueves más cercano; y su número no se cuenta. Si el día y el número no cuadran, se pregunta.
test("el_jueves_17_es_el_17", () => {
  for (const [f, dia] of [["El jueves 17 compramos 500 pesos de clavos", "2026-12-17"], ["El viernes 25 compramos 500 pesos de clavos", "2026-12-25"], ["Compramos 500 pesos de clavos el lunes 14", "2026-12-14"], ["El lunes 30 de noviembre compramos 500 pesos de clavos", "2026-11-30"], ["El jueves trabajaron 17 personas", "2026-12-24"]]) assert.equal(una(f).fecha, dia, f);
  assert.equal(una("El jueves 17 compramos clavos en 500").monto, 500); const x = una("El jueves 16 compramos 500 pesos de clavos"); assert.ok(x.falta.includes("qué día fue")); assert.equal(x.monto, 500);
  assert.deepEqual(diaDeLoDicho("El jueves 8 personas deshierbaron", HOY), { fecha: "2026-12-24" }); assert.equal(soloDiceElDia("el jueves 17", HOY), "2026-12-17");
});
