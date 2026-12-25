// Desde cuándo está una persona, sus vacaciones y a qué hora checó, preguntado al asistente (src/deUnaPersona.js; 25 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entenderPregunta, contestar } from "./consultas.js";
import { registrarAusencia } from "./pagos.js";

const HOY = "2026-12-25", VE_PAGOS = ["chat", "eldia", "operacion", "panel-parcelas", "nomina", "contabilidad", "personal"], quien = { id: "u", nombre: "U", rol: "admin" };
const au = (id, f, k) => registrarAusencia({ trabajadorId: id, desde: f, clase: "vacaciones", causa: "Vacaciones", autorizo: "U", quien, cuando: `${f}T18:00:00Z`, capturado: `${f}T18:00:00Z`, azar: k }).eventos;
const marca = (id, f, hora, sentido, n) => ({ id: `m${n}`, tipo: "marca", estado: "vigente", fecha: f, cuando: `${f}T${hora}:00-06:00`, capturado: `${f}T${hora}:00-06:00`, datos: { trabajadorId: id, sentido, via: "qr" } });
const dias = (mas) => ({ ganados: 0, tomados: 3, deLaRaya: 0, traia: null, pendientes: null, pendientesDesdeElSistema: -3, anioEnCurso: 5, delAnioEnCurso: 20, cumple: "2027-01-10", delAnioCumplido: 18, cumplio: "2026-01-10", ...mas });
const data = { parcelas: [{ id: "p1", nombre: "Rancho 4", hectareas: 6.7 }], trabajadores: [{ id: "t1", nombre: "Beltrano", fechaIngreso: "2022-01-10", activo: true }, { id: "t2", nombre: "Zutano", activo: true }, { id: "t3", nombre: "Mengano", fechaIngreso: "2026-11-02", activo: true }],
  actividades: [], actividadesContables: [{ id: "a1", fecha: "2026-12-23", tipo: "Trabajo general", trabajadorId: "t2", costoMO: 400, costoTotal: 400 }],
  eventos: [...au("t1", "2026-12-21", 0.1), ...au("t1", "2026-12-22", 0.2), ...au("t1", "2026-12-23", 0.3), marca("t2", "2026-12-23", "07:02", "entrada", 1), marca("t2", "2026-12-23", "15:00", "salida", 2), marca("t2", "2026-12-23", "16:05", "entrada", 3), marca("t3", "2026-12-22", "07:10", "entrada", 4), marca("t3", "2026-12-22", "18:31", "salida", 5)],
  prestaciones: { cuentas: [{ personaId: "t1", dias: dias({}) }, { personaId: "t3", dias: dias({ tomados: 0, anioEnCurso: 1, delAnioEnCurso: 12, cumple: "2027-11-02", delAnioCumplido: 0, cumplio: null, traia: 0, pendientes: 0 }) }] } };
const r = (f, mas = {}, extra = {}) => contestar(entenderPregunta(f), { data: { ...data, ...mas }, hoy: HOY, ahora: `${HOY}T18:00:00Z`, pantallasDelRol: VE_PAGOS, costoDe: () => ({ renglones: [], rancho: 0 }), ...extra });

test("desde_cuando_trabaja_alguien_es_su_fecha_de_ingreso_y_no_el_ultimo_dia_de_un_trabajo", () => {
  for (const f of ["¿Desde cuándo trabaja Beltrano?", "¿Cuándo entró a trabajar Beltrano?", "¿Cuánto tiempo tiene Beltrano trabajando?", "¿Cuántos años lleva Beltrano?", "antigüedad de Beltrano"]) { const x = r(f); assert.equal(x.consulta, "persona", f); assert.equal(x.texto, "Beltrano entró el lunes 10 de enero de 2022: lleva 4 años y 11 meses.", f); }
  // «Vacaciones de Fulano del 21 al 23» es un registro, no una pregunta; y «¿cuánto tiene de préstamo?», lo que debe.
  assert.equal(entenderPregunta("vacaciones de Beltrano del 21 al 23"), null); assert.equal(entenderPregunta("vacaciones de Beltrano esta semana"), null); assert.equal(r("¿Cuánto tiene Beltrano de préstamo?", { prestamos: [{ id: "q1", trabajadorId: "t1", monto: 900, abonado: 0, estado: "activo" }] }, { pantallasDelRol: [...VE_PAGOS, "deudas"] }).texto, "Beltrano debe $900 de lo que se le prestó.");
  assert.notEqual(r("¿Cuánto lleva el ajo?").consulta, "persona"); assert.equal(entenderPregunta("¿Cuánto tiempo lleva sin regarse Rancho 4?").consulta, "riego");
  assert.equal(r("¿Desde cuándo trabaja Mengano?").texto, "Mengano entró el lunes 2 de noviembre de 2026: lleva 1 mes."); assert.equal(r("¿Desde cuándo trabaja Zutano?").texto, "De Zutano falta decir su fecha de ingreso: se pone en su ficha, en Personal.");
});
// 26 dic se le iba a rebajar a uno lo que se le prestó el miércoles: al preguntar cuánto le toca no se decía.
test("al_decir_lo_que_le_toca_se_dice_lo_que_debe_y_en_que_quedo", () => {
  const prestamos = [{ id: "q1", trabajadorId: "t2", monto: 1500, abonado: 0, estado: "activo", autorizacion: { condiciones: "El sábado, de sus vacaciones" } }, { id: "q2", trabajadorId: "t2", monto: 900, abonado: 900, estado: "pagado" }], debe = "· Debe $1,500 de préstamo (El sábado, de sus vacaciones). No se le descuenta solo.";
  for (const f of ["¿Cuánto le toca a Zutano?", "¿Cuánto le doy a Zutano?"]) assert.ok(r(f, { prestamos }).texto.split("\n").includes(debe), r(f, { prestamos }).texto);
  assert.doesNotMatch(r("¿Cuánto le toca a Zutano?").texto, /préstamo/); assert.doesNotMatch(r("¿Qué hizo Zutano esta semana?", { prestamos }).texto, /préstamo/, "lo de dinero, sólo cuando se pregunta de dinero");
});
test("los_dias_de_vacaciones_de_una_persona_son_los_de_pagos_al_personal", () => {
  const suyas = "Vacaciones de Beltrano: corre su año 5 de servicio; al cumplirlo (10 ene 2027) son 20 días. Por el que cumplió el 10 ene 2026 le tocan 18.\n· Ha tomado 3 días: lunes 21, martes 22 y miércoles 23\n· No se sabe cuántos traía pendientes de antes: se capturan como saldo inicial de vacaciones, en Pagos al personal.";
  for (const f of ["¿Cuántos días de vacaciones le quedan a Beltrano?", "¿Cuántas vacaciones ha tomado Beltrano?", "¿Cuántos días de vacaciones le tocan a Beltrano?", "vacaciones de Beltrano"]) { const x = r(f); assert.equal(x.consulta, "persona", f); assert.equal(x.texto, suyas, f); }
  assert.match(r("¿Cuántos días de vacaciones le quedan a Mengano?").texto, /corre su año 1 de servicio; al cumplirlo \(2 nov 2027\) son 12 días\.\n· No tiene ninguno registrado\n· Le quedan 0 días por disfrutar$/);
  assert.equal(r("¿Beltrano está de vacaciones?").texto.split("\n")[0], "No: hoy Beltrano no tiene vacaciones registradas. Las últimas, el miércoles 23."); assert.equal(r("¿Beltrano está de vacaciones?", {}, { hoy: "2026-12-22" }).texto.split("\n")[0], "Sí: hoy Beltrano está de vacaciones.");
  assert.equal(r("¿Cuántos días de vacaciones le quedan a Zutano?").texto, "De Zutano falta decir su fecha de ingreso: sin ella no se sabe cuántos días de vacaciones le tocan.");
  assert.equal(r("¿Cuántos días de vacaciones le quedan a Beltrano?", {}, { pantallasDelRol: ["chat", "eldia", "operacion"] }).clase, "sin_permiso", "quien no ve los pagos no ve esta cuenta"); assert.equal(r("¿Quién está de vacaciones?").consulta, "vacaciones");
});
// Empezando la pregunta con el verbo («¿Vino Fulano?») contestaba «todavía no la sé», y con minúscula sí (lo encontró el recorrido).
test("de_quien_no_esta_en_el_personal_se_dice_empiece_como_empiece_la_pregunta", () => {
  for (const f of ["¿Vino Fulano hoy?", "¿Faltó Fulano ayer?", "¿Trabajó Fulano esta semana?", "vino Fulano hoy?", "¿Qué hizo Fulano ayer?"]) assert.equal(r(f).texto, "En el personal no hay nadie que se llame «Fulano».", f);
});
test("a_que_hora_llego_alguien_sale_de_lo_que_checo", () => {
  assert.equal(r("¿A qué hora llegó Zutano el miércoles?").texto, "Zutano, el miércoles 23: entró a las 7:02 a.m. y salió a las 3:00 p.m.; volvió a entrar a las 4:05 p.m. y no checó salida."); assert.equal(r("¿A qué hora salió Mengano el martes?").texto, "Mengano, el martes 22: entró a las 7:10 a.m. y salió a las 6:31 p.m.");
  assert.equal(r("¿A qué hora llegó Beltrano el miércoles?").texto, "De Beltrano no hay ninguna entrada checada el miércoles 23."); assert.equal(r("¿A qué hora entró Mengano hoy?").texto, "De Mengano no hay ninguna entrada checada hoy.");
});
