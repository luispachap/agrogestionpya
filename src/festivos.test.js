import { test } from "node:test";
import assert from "node:assert/strict";
import { festivosDe, festivoEn, festivosEntre } from "./festivos.js";
import { elTrabajoDeHoy } from "./hoy.js";
import { comoEstaElDia, ponerDiaSinTrabajo, quitarDiaSinTrabajo, vacacionesPorFestivo, decidirFestivoTrabajado, festivosPorDecir, faltaDecir } from "./diaFestivo.js";
import { manoDeObra, asignar, decidirJornada } from "./cuadrillas.js";
import { semanaDe, registrarAusencia, ausenciasDe, CLASES_AUSENCIA } from "./pagos.js";
import { normalizeData } from "./normalizar.js";
import { nuevoEvento, vigentes } from "./eventos.js";
import { sumarDinero, conSueldoSemanal } from "./calculos.js";

const NAV = "2026-12-25", LUN = "2026-12-21", DOM = "2026-12-27", admin = { id: "adm", nombre: "Admin", rol: "admin" };
const a_ = (f, h) => new Date(`${f}T${h}:00-06:00`).toISOString();
let k = 0; const azar = () => (++k) / 1e7;
const gente = ["Uno", "Dos", "Tres", "Cuatro"].map((n, i) => conSueldoSemanal({ id: `t${i + 1}`, nombre: n, sueldo_semana: 3500, activo: true }));
const marca = (t, f, h, sentido) => nuevoEvento({ tipo: "marca", cuando: a_(f, h), fecha: f, quien: admin, azar: azar(), datos: { trabajadorId: t, sentido } });
const trabajo = (t, f, de = "07:00", a = "15:00", parcelaId = "p1") => [marca(t, f, de, "entrada"), marca(t, f, a, "salida"), asignar({ trabajadorIds: [t], parcelaId, actividad: "Riego", desde: a_(f, de), fecha: f, quien: admin, azar: azar() }).evento];
const sello = () => ({ quien: admin, cuando: a_("2026-12-26", "09:00"), azar: azar() });
const como = (eventos, fecha = NAV, personas = gente) => comoEstaElDia({ fecha, personas, eventos });

test("los_dias_de_descanso_de_ley_salen_solos_cada_anio", () => {
  assert.deepEqual(festivosDe(2027).map(f => f.fecha), ["2027-01-01", "2027-02-01", "2027-03-15", "2027-05-01", "2027-06-06", "2027-09-16", "2027-11-15", "2027-12-25"]);
  assert.deepEqual(festivosDe(2026).map(f => f.fecha), ["2026-01-01", "2026-02-02", "2026-03-16", "2026-05-01", "2026-09-16", "2026-11-16", "2026-12-25"]);
  assert.ok(festivosDe(2030).some(f => f.fecha === "2030-10-01"), "el 1 de octubre, cada seis años"); assert.ok(!festivosDe(2027).some(f => f.fecha === "2027-10-01"));
  assert.equal(festivoEn(NAV).nombre, "Navidad"); assert.equal(festivoEn("2026-12-24"), null, "el 24 no es festivo de ley"); assert.equal(festivoEn(""), null);
  assert.deepEqual(festivosEntre("2026-12-20", "2027-01-05").map(f => f.nombre), ["Navidad", "Año Nuevo"]);
});

test("el_festivo_se_pone_de_un_toque_a_quien_no_tiene_nada_registrado_y_se_le_paga_su_dia", () => {
  const evs = trabajo("t1", NAV), d = como(evs);
  assert.deepEqual(d.faltan.map(p => p.id), ["t2", "t3", "t4"], "a quien sí trabajó no se le pone");
  const r = ponerDiaSinTrabajo({ dia: d, ...sello() }); assert.ok(r.ok, r.dice); assert.equal(r.eventos.length, 3); assert.match(r.dice, /viernes 25 queda como festivo \(Navidad\) para 3 personas/);
  const todos = [...evs, ...r.eventos], s = semanaDe({ trabajador: gente[1], desde: LUN, hasta: DOM, hoy: "2026-12-26", ausencias: ausenciasDe(todos) });
  const v = s.dias.find(x => x.fecha === NAV); assert.equal(v.estado, "ausencia_pagada"); assert.equal(v.clase, "festivo"); assert.equal(v.causa, "Navidad"); assert.equal(v.monto, 583.33);
  assert.ok(!s.sinRegistro.includes(NAV), "ya no se pregunta por qué no vino");
  assert.equal(ponerDiaSinTrabajo({ dia: como(todos), ...sello() }).ok, false, "otro toque no lo pone dos veces");
  assert.equal(CLASES_AUSENCIA.festivo.paga, true);
});

// 25 dic: con la semana de Navidad de verdad, la tarjeta le ponía su día a cuatro personas de las que no había NADA en toda la semana, sin decirlo.
test("de_quien_no_hay_nada_en_toda_la_semana_se_dice_y_se_puede_dejar_fuera", () => {
  const MAR = "2026-12-22", MIE = "2026-12-23", JUE = "2026-12-24", vac = registrarAusencia({ trabajadorId: "t3", desde: MAR, clase: "vacaciones", autorizo: "Admin", quien: admin, cuando: a_(MAR, "09:00"), capturado: a_(MAR, "09:00"), azar: azar() }).eventos;
  const evs = [...trabajo("t1", LUN), ...trabajo("t2", LUN), ...trabajo("t1", MAR), ...vac, ...trabajo("t1", MIE)], sin = (d) => d.sinSemana.map(p => p.id);
  assert.deepEqual(sin(como(evs)), ["t4"], "quien vino un día o tiene vacaciones sí está"); assert.deepEqual(como(evs).faltan.map(p => p.id), ["t1", "t2", "t3", "t4"]);
  // Los demás días sin trabajar que se pusieron a todos no dicen que alguien esté viniendo.
  const jueves = ponerDiaSinTrabajo({ dia: como(evs, JUE), causa: "Nochebuena", ...sello() }); assert.equal(jueves.eventos.length, 4); assert.deepEqual(sin(como([...evs, ...jueves.eventos])), ["t4"]);
  const r = ponerDiaSinTrabajo({ dia: como(evs), menos: ["t4"], ...sello() }); assert.ok(r.ok, r.dice); assert.deepEqual(r.eventos.map(e => e.datos.trabajadorId), ["t1", "t2", "t3"]); assert.match(r.dice, /para 3 personas\. .*A Cuatro no se le puso\.$/);
  const ya = como([...evs, ...r.eventos]); assert.deepEqual(ya.faltan.map(p => p.id), ["t4"]); assert.equal(faltaDecir(ya), false, "dicho que a él no, el inicio no lo sigue preguntando"); assert.equal(faltaDecir(como(evs)), true);
  assert.equal(faltaDecir(como([...evs, ...r.eventos, ...trabajo("t4", MIE)])), true, "si luego se registra que sí vino esa semana, se vuelve a ofrecer");
  // Con un solo día registrado no se sabe todavía quién está viniendo; y si de nadie hay nada, no se señala a nadie.
  assert.deepEqual(sin(como(trabajo("t1", LUN))), []); assert.deepEqual(sin(como([])), []);
  assert.equal(ponerDiaSinTrabajo({ dia: { ...como(evs), faltan: [gente[3]] }, menos: ["t4"], ...sello() }).ok, false);
});

test("el_festivo_se_puede_dejar_puesto_desde_antes_y_sale_en_el_aviso_tres_dias_antes", () => {
  const lunes = trabajo("t1", LUN), ver = (hoy, eventos = []) => festivosPorDecir({ hoy, personas: gente, eventos: [...lunes, ...eventos] }).map(d => d.festivo.nombre);
  assert.deepEqual(festivosPorDecir({ hoy: "2026-12-23", personas: gente, eventos: [] }), [], "un rancho que todavía no registra nada aquí no tiene qué contestar");
  assert.deepEqual(ver("2026-12-21"), []); assert.deepEqual(ver("2026-12-22"), ["Navidad"]); assert.deepEqual(ver("2026-12-29"), ["Navidad", "Año Nuevo"], "lo que nadie dijo se sigue recordando una semana");
  // 25 dic: el sábado 2 de enero ya no estaba la tarjeta de Navidad, y ese viernes salía entre los días que a alguien se le olvidaron.
  assert.deepEqual(ver("2027-01-02"), ["Navidad", "Año Nuevo"], "toda la semana siguiente"); assert.deepEqual(ver("2027-01-04"), ["Año Nuevo"]);
  const t = elTrabajoDeHoy({ eventos: [...lunes], personas: gente, hoy: "2027-01-02", ahora: "2027-01-02T16:00:00Z" }); assert.ok(t.atrasadosDeAntes.includes("2026-12-24") && !t.atrasadosDeAntes.includes(NAV) && !t.atrasados.includes("2027-01-01") && t.atrasados.includes("2026-12-31"), "el festivo tiene su tarjeta: no es un día olvidado");
  const antes = ponerDiaSinTrabajo({ dia: como([]), quien: admin, cuando: a_("2026-12-23", "10:00"), azar: azar() });
  assert.deepEqual(ver("2026-12-23", antes.eventos), [], "dicho, ya no se pregunta");
  const s = semanaDe({ trabajador: gente[0], desde: LUN, hasta: DOM, hoy: "2026-12-23", ausencias: antes.eventos });
  assert.equal(s.dias.find(x => x.fecha === NAV).monto, 583.33, "y ya cuenta para la semana aunque todavía no llegue");
});

test("un_dia_que_no_trabajo_nadie_y_no_es_festivo_va_como_descanso_con_su_porque", () => {
  const d = como([], "2026-12-24"); assert.equal(d.festivo, null);
  assert.equal(ponerDiaSinTrabajo({ dia: d, ...sello() }).ok, false, "sin decir por qué, no");
  const r = ponerDiaSinTrabajo({ dia: d, causa: "Nochebuena", ...sello() });
  assert.ok(r.ok, r.dice); assert.ok(r.eventos.every(e => e.datos.clase === "descanso" && e.datos.paga && e.datos.causa === "Nochebuena" && e.datos.autorizo === "Admin"));
});

test("con_la_semana_cerrada_o_sin_ser_encargado_no_se_pone", () => {
  assert.equal(ponerDiaSinTrabajo({ dia: como([]), ...sello(), semanaCerrada: true }).ok, false);
  assert.equal(ponerDiaSinTrabajo({ dia: como([]), ...sello(), quien: { id: "t9", nombre: "X", rol: "trabajador" } }).ok, false);
});

test("si_siempre_si_se_trabaja_el_festivo_se_quita_a_todos_y_queda_cancelado_no_borrado", () => {
  const p = ponerDiaSinTrabajo({ dia: como([]), ...sello() }).eventos;
  assert.equal(quitarDiaSinTrabajo({ dia: como(p), motivo: "", ...sello() }).ok, false, "sin motivo, no");
  const r = quitarDiaSinTrabajo({ dia: como(p), motivo: "Se va a cosechar", ...sello() });
  assert.equal(r.cambios.length, 4); assert.ok(r.cambios.every(e => e.estado === "cancelado")); assert.equal(como(r.cambios).faltan.length, 4);
});

test("un_festivo_no_gasta_un_dia_de_vacaciones_y_el_cambio_deja_historial", () => {
  const v = registrarAusencia({ trabajadorId: "t1", desde: NAV, clase: "vacaciones", autorizo: "Admin", ...sello() }).eventos, d = como(v);
  assert.equal(d.vacaciones.length, 1); assert.ok(faltaDecir({ ...d, faltan: [] }));
  const r = vacacionesPorFestivo({ dia: d, ...sello() }), todos = [r.pares[0].anterior, r.pares[0].nuevo];
  assert.equal(vigentes(todos).length, 1); assert.equal(vigentes(todos)[0].datos.clase, "festivo"); assert.equal(todos[0].datos.clase, "vacaciones", "lo que decía antes se conserva");
  assert.equal(vacacionesPorFestivo({ dia: como([], "2026-12-24"), ...sello() }).ok, false);
});

test("a_quien_trabaja_en_festivo_no_se_le_paga_el_doble_solo_lo_decide_una_persona", () => {
  const evs = trabajo("t1", NAV), mo = (l) => manoDeObra(l, gente, { desde: LUN, hasta: DOM, hoy: "2026-12-26", ahora: a_("2026-12-26", "10:00") });
  assert.equal(mo(evs).total, 583.33, "mientras nadie decida, su día");
  const d = como(evs); assert.equal(d.trabajaron[0].doble, 1166.66); assert.ok(faltaDecir({ ...d, faltan: [] }));
  const r = decidirFestivoTrabajado({ dia: d, pago: "festivo", ...sello() }); assert.ok(r.ok, r.dice); assert.equal(r.deMas, 1166.66); assert.match(r.eventos[0].datos.motivo, /art\. 75/);
  const con = mo([...evs, ...r.eventos]); assert.equal(con.total, 1749.99, "su día y además el doble"); assert.equal(con.partes[0].parcelaId, "p1", "y su costo va a la parcela donde trabajó");
  assert.equal(con.devengado[0].festivo, true); assert.equal(como([...evs, ...r.eventos]).trabajaron[0].decidido, "festivo");
  assert.equal(decidirFestivoTrabajado({ dia: d, pago: "completo", ...sello() }).ok, false, "dejarlo como un día normal pide el porqué");
  assert.equal(decidirFestivoTrabajado({ dia: d, pago: "completo", motivo: "Así se acordó con él", ...sello() }).ok, true);
});

test("a_quien_solo_se_le_tecleo_una_actividad_en_festivo_no_se_le_ofrece_un_doble_que_no_le_moveria_el_pago", () => {
  const d = comoEstaElDia({ fecha: NAV, personas: gente, eventos: trabajo("t1", NAV), actividades: [{ id: "a1", fecha: NAV, registradoPor: { id: "t2" }, costoMO: 500 }], asistencia: [{ id: "x", trabajadorId: "t3", fecha: NAV, presente: true }] });
  assert.deepEqual(d.trabajaron.map(t => [t.persona.id, t.porDia]), [["t1", true], ["t2", false], ["t3", false]]);
  const r = decidirFestivoTrabajado({ dia: d, pago: "festivo", ...sello() }); assert.deepEqual(r.eventos.map(e => e.datos.trabajadorId), ["t1"]);
  assert.equal(faltaDecir({ ...d, faltan: [], trabajaron: d.trabajaron.slice(1) }), false, "de ellos no se sigue preguntando");
});

test("el_doble_solo_existe_en_un_dia_de_descanso_de_ley", () => {
  assert.equal(decidirJornada({ trabajadorId: "t1", fecha: "2026-12-24", situacion: "festivo", pago: "festivo", motivo: "x", ...sello() }).ok, false);
});

test("quien_fue_un_rato_en_festivo_no_sale_como_que_se_fue_antes", () => {
  const evs = [...trabajo("t1", NAV, "07:00", "10:00"), ...trabajo("t2", "2026-12-23", "07:00", "10:00")];
  const r = manoDeObra(evs, gente, { desde: LUN, hasta: DOM, hoy: "2026-12-26", ahora: a_("2026-12-26", "10:00") });
  assert.deepEqual(r.salidasPorRevisar.map(x => x.trabajadorId), ["t2"]);
});

test("lo_del_festivo_llega_al_costo_completo_y_cuadra_con_lo_que_se_paga", () => {
  const evs = [...trabajo("t1", "2026-12-22"), ...trabajo("t2", "2026-12-22", "07:00", "15:00", "p2"), ...trabajo("t1", NAV)];
  const p = ponerDiaSinTrabajo({ dia: como(evs), ...sello() }).eventos, doble = decidirFestivoTrabajado({ dia: como(evs), pago: "festivo", ...sello() }).eventos, todos = [...evs, ...p, ...doble];
  const d = normalizeData({ trabajadores: gente, actividades: [], eventos: todos, parcelas: [{ id: "p1", nombre: "A" }, { id: "p2", nombre: "B" }] });
  const debe = sumarDinero(gente.map(t => semanaDe({ trabajador: t, desde: LUN, hasta: DOM, hoy: "2026-12-26", devengado: d.manoDeObraEventos.devengado, ausencias: ausenciasDe(todos) }).corresponde));
  const costo = sumarDinero(d.actividadesContables.map(a => a.costoMO), d.personalIndirecto.items.map(i => i.monto));
  assert.equal(costo, debe); assert.equal(debe, sumarDinero(583.33 * 2, 1749.99, 583.33 * 3));
  assert.equal(d.personalIndirecto.items.filter(i => i.concepto === "festivo").length, 3);
  assert.deepEqual(d.indirectos.partes.filter(x => x.concepto === "festivo").map(x => [x.personaId, x.parcelaId, x.monto]), [["t2", "p2", 583.33]], "su festivo va a donde trabajó ese mes");
  assert.deepEqual(d.indirectos.pendientes.filter(x => x.concepto === "festivo").map(x => x.personaId), ["t3", "t4"], "de quien no tiene trabajo ese mes queda a la vista, no se inventa parcela");
});
test("a_quien_se_le_puso_el_festivo_sale_en_el_orden_de_la_lista_y_no_en_el_de_los_registros", () => {
  const { eventos } = ponerDiaSinTrabajo({ dia: como([]), ...sello() }), nombres = (l) => como(l).puestos.map(e => e.datos.trabajadorId), orden = gente.map(p => p.id).filter(id => eventos.some(e => e.datos.trabajadorId === id));
  assert.ok(eventos.length > 2); assert.deepEqual(nombres(eventos), orden); assert.deepEqual(nombres([...eventos].reverse()), orden); assert.deepEqual(nombres([eventos.at(-1), ...eventos.slice(0, -1)]), orden);
});
