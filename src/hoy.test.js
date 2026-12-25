import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hoyEnElRancho, elTrabajoDeHoy, decirDeLaGenteEnUna } from "./hoy.js";
import { nuevoEvento } from "./eventos.js";
import { FALTA_DECIR_QUIEN } from "./porPersona.js";

const HOY = "2026-11-30";
const marca = (id, t, sentido, hora) => ({ id, tipo: "marca", estado: "vigente", cuando: `${HOY}T${hora}:00.000Z`, fecha: HOY, datos: { trabajadorId: t, sentido, via: "pin" } });

test("hoy_en_el_rancho_junta_lo_registrado_y_no_llama_falta_a_quien_no_checo", () => {
  const r = hoyEnElRancho({
    hoy: HOY, ahora: `${HOY}T20:00:00.000Z`,
    trabajadores: [{ id: "t1", nombre: "Ana Inventada" }, { id: "t2", nombre: "Beto Inventado" }, { id: "t3", nombre: "Caro Inventada" }],
    eventos: [marca("m1", "t1", "entrada", "13:00")],
    parcelas: [{ id: "p1", nombre: "Norte" }],
    actividades: [
      { id: "a1", fecha: HOY, parcelaId: "p1", tipo: "Riego", trabajadorId: "t1" },
      { id: "a2", fecha: HOY, parcelaId: "p1", tipo: "Riego", trabajadorId: "t2" },
      { id: "a3", fecha: HOY, parcelaId: "p1", tipo: "Riego", trabajadorId: "t2", estado: "rechazado" },
      { id: "a4", fecha: "2026-11-29", parcelaId: "p1", tipo: "Deshierbe", trabajadorId: "t3" },
    ],
    egresos: [{ id: "e1", fecha: HOY, concepto: "Diésel", monto: 1200.1 }, { id: "e2", fecha: HOY, concepto: "Refacción", monto: 300.2 }, { id: "e3", fecha: HOY, concepto: "Mal capturado", monto: 9999, cancelado: true }],
    ingresos: [],
    incidencias: [{ id: "i1", fecha: "2026-11-28", estado: "pendiente", desc: "Fuga en el regulador 3", trabajadorId: "t3" }, { id: "i2", fecha: HOY, estado: "resuelta", desc: "Manguera" }],
    aplicaciones: [{ id: "ap1", fecha: HOY, parcelaId: "p1", productos: [{ nombre: "Producto inventado" }] }],
  });
  assert.deepEqual(r.trabajos, [{ parcelaId: "p1", parcela: "Norte", actividad: "Riego", personas: 2, registros: 2, nombres: ["Ana Inventada", "Beto Inventado"] }]);   // lo deshecho no cuenta
  assert.equal(r.gente.checaron, 1); assert.equal(r.gente.sinChecarConActividad, 1); assert.equal(r.gente.sinRegistro, 1);
  assert.equal(r.gastos.total, 1500.3); assert.equal(r.gastos.cuantos, 2);                                              // lo cancelado no cuenta, y al centavo
  assert.equal(r.ventas.cuantos, 0);
  assert.equal(r.incidencias.deHoy, 1); assert.deepEqual(r.incidencias.pendientes.map(i => [i.dice, i.quien]), [["Fuga en el regulador 3", "Caro Inventada"]]);
  assert.deepEqual(r.aplicaciones, [{ id: "ap1", parcela: "Norte", productos: ["Producto inventado"] }]);
  assert.equal(hoyEnElRancho({ hoy: HOY, ahora: `${HOY}T20:00:00.000Z` }).hayAlgo, false);
});

test("direccion_ve_el_mismo_dia_que_la_administracion", () => {
  // 23 dic: a la misma hora un inicio decía «hay registro de 18 de 22 personas» y el otro «no hay trabajo registrado hoy».
  const ev = (id, tipo, datos) => ({ id, tipo, estado: "vigente", cuando: `${HOY}T13:00:00.000Z`, capturado: `${HOY}T14:00:00.000Z`, fecha: HOY, quien: { id: "u1", nombre: "ADMIN DE PRUEBA" }, datos });
  const trabajadores = ["Ana", "Beto", "Caro", "Dino", "Elsa"].map((n, i) => ({ id: `t${i + 1}`, nombre: `${n} de prueba`, activo: true }));
  const eventos = [marca("m1", "t1", "entrada", "13:00"),
    ev("a1", "asignacion", { trabajadorIds: ["t2", "t3"], corte: "c1", parcelaId: "p1", actividad: "Deshierbe" }), ev("a2", "asignacion", { trabajadorIds: ["t2"], corte: "c2", bodega: "Ajo", actividad: "Moler" }),
    ev("v1", "ausencia", { trabajadorId: "t4", clase: "vacaciones", paga: true })];
  const base = { eventos, trabajadores, parcelas: [{ id: "p1", nombre: "Norte" }], hoy: HOY, ahora: `${HOY}T20:00:00.000Z` }, r = hoyEnElRancho(base), g = r.gente, adm = elTrabajoDeHoy({ eventos, personas: trabajadores, hoy: HOY, ahora: base.ahora });
  assert.deepEqual([g.conAlgo, g.total], [adm.conAlgoHoy, adm.gente]); assert.deepEqual([g.conAlgo, g.total, g.checaron, g.sinMarcas, g.sinRegistro], [4, 5, 1, 2, 1]); assert.equal(adm.sinMarcasHoy, g.sinMarcas);
  assert.deepEqual(r.trabajos.map(t => [t.actividad, t.parcela, t.personas]), [["Deshierbe", "Norte", 2], ["Moler", "Bodega · Ajo", 1]]); assert.deepEqual(g.explicados, [{ clase: "Vacaciones", cuantos: 1 }]);
  assert.equal(decirDeLaGenteEnUna(g), "1 checó entrada (1 sigue adentro) · 2 en la tabla del día sin su entrada y su salida · vacaciones: 1 · 1 sin ningún registro (no se sabe si vinieron)");
});

// 24 dic: el mismo trabajo decía «Bodega» en la mañana y «Sin parcela» en cuanto la gente tenía su salida; a medio día salía en dos renglones.
test("lo_de_la_bodega_se_dice_igual_tenga_o_no_sus_marcas", () => {
  const ev = (id, tipo, datos) => ({ id, tipo, estado: "vigente", cuando: `${HOY}T13:00:00.000Z`, capturado: `${HOY}T14:00:00.000Z`, fecha: HOY, quien: { id: "u1", nombre: "ADMIN DE PRUEBA" }, datos });
  const trabajadores = ["Ana", "Beto", "Caro"].map((n, i) => ({ id: `t${i + 1}`, nombre: `${n} de prueba`, activo: true }));
  const actividades = [{ id: "x1", fecha: HOY, parcelaId: null, esBodega: true, cultivoBodega: "Ajo", tipo: "Encostalar", registradoPor: { tipo: "trabajador", id: "t1" } }, { id: "x2", fecha: HOY, parcelaId: null, esBodega: true, cultivoBodega: "__general__", tipo: "Reparar", registradoPor: { tipo: "trabajador", id: "t1" } }];
  const eventos = [ev("a1", "asignacion", { trabajadorIds: ["t1", "t2"], corte: "c1", bodega: "Ajo", actividad: "Encostalar" }), ev("a2", "asignacion", { trabajadorIds: ["t1"], corte: "c2", vehiculoId: "v1", vehiculo: "Tractor rojo", actividad: "Reparar" }), ev("a3", "asignacion", { trabajadorIds: ["t3"], corte: "c1", bodega: "__general__", actividad: "Reparar" })];
  const r = hoyEnElRancho({ hoy: HOY, ahora: `${HOY}T20:00:00.000Z`, trabajadores, actividades, eventos });
  assert.deepEqual(r.trabajos.map(t => [t.actividad, t.parcela, t.personas]), [["Encostalar", "Bodega · Ajo", 2], ["Reparar", "Bodega (general)", 2], ["Reparar", "Tractor rojo", 1]]);
});
test("a_quien_se_pinto_por_error_y_se_borro_no_se_le_registro_nada", () => {
  const ev = (id, tipo, minuto, datos) => ({ id, tipo, estado: "vigente", cuando: `${HOY}T13:00:00.000Z`, capturado: `${HOY}T14:${minuto}:00.000Z`, fecha: HOY, quien: { id: "u1", nombre: "ADMIN DE PRUEBA" }, datos: { corte: "c1", ...datos } });
  const personas = [{ id: "t1", nombre: "Ana", activo: true }, { id: "t2", nombre: "Beto", activo: true }];
  const eventos = [ev("a1", "asignacion", "01", { trabajadorIds: ["t1", "t2"], parcelaId: "p1", actividad: "Deshierbe" }), ev("b1", "fin_asignacion", "05", { trabajadorIds: ["t2"], borra: true })];
  const de = (evs) => elTrabajoDeHoy({ eventos: evs, personas, hoy: HOY, ahora: `${HOY}T20:00:00.000Z` }).conAlgoHoy;
  assert.equal(de(eventos), 1); assert.equal(hoyEnElRancho({ eventos, trabajadores: personas, hoy: HOY, ahora: `${HOY}T20:00:00.000Z` }).gente.sinRegistro, 1);
  assert.equal(de([...eventos, ev("a2", "asignacion", "09", { trabajadorIds: ["t2"], parcelaId: "p1", actividad: "Riego" })]), 2, "si se vuelve a pintar, sí");
});

// 25 dic: en Navidad el inicio de Dirección decía «22 sin ningún registro (no se sabe si vinieron)», y el de la administración, que era festivo.
test("en_un_festivo_de_ley_se_dice_que_es_festivo_a_quien_no_tiene_registro", () => {
  const gente = (fecha) => hoyEnElRancho({ trabajadores: [{ id: "t1", nombre: "Uno", activo: true }, { id: "t2", nombre: "Dos", activo: true }], hoy: fecha, ahora: `${fecha}T18:00:00.000Z` }).gente;
  assert.equal(decirDeLaGenteEnUna(gente("2026-12-25")), "2 sin ningún registro (es festivo: Navidad)"); assert.equal(decirDeLaGenteEnUna(gente("2026-12-24")), "2 sin ningún registro (no se sabe si vinieron)");
});

// 25 dic: cada domingo el inicio de Dirección iba a decir «nadie ha checado · 22 sin ningún registro (no se sabe si vinieron)», y el de la administración, que
// faltaba registrar el día. Al que no le toca trabajar ese día no se le espera.
test("a_quien_no_le_toca_trabajar_ese_dia_no_se_le_echa_de_menos", () => {
  const DOMINGO = "2026-12-27", personas = [{ id: "t1", nombre: "Uno", activo: true }, { id: "t2", nombre: "Dos", activo: true }], de = (trabajadores, fecha = DOMINGO, eventos = []) => hoyEnElRancho({ trabajadores, eventos, hoy: fecha, ahora: `${fecha}T18:00:00.000Z` }).gente, casa = (gente, fecha = DOMINGO, eventos = []) => elTrabajoDeHoy({ personas: gente, eventos, hoy: fecha, ahora: `${fecha}T18:00:00.000Z` });
  assert.equal(de(personas).sinRegistro, 0); assert.deepEqual(de(personas).quienes.sin, []); assert.equal(decirDeLaGenteEnUna(de(personas)), "Es domingo: a nadie le toca trabajar"); assert.equal(casa(personas).descanso, "domingo");
  // Quien sí trabaja los domingos (el velador) sí se espera; y si alguien vino, se dice.
  const velador = [...personas, { id: "t3", nombre: "Tres", activo: true, diasAsistencia: [6, 7] }]; assert.equal(decirDeLaGenteEnUna(de(velador)), "1 sin ningún registro (no se sabe si vinieron)"); assert.deepEqual(de(velador).quienes.sin, ["Tres"]); assert.equal(casa(velador).descanso, "");
  const vino = [{ id: "m1", tipo: "marca", estado: "vigente", cuando: `${DOMINGO}T14:00:00.000Z`, fecha: DOMINGO, datos: { trabajadorId: "t1", sentido: "entrada", via: "pin" } }]; assert.equal(de(personas, DOMINGO, vino).conAlgo, 1); assert.equal(decirDeLaGenteEnUna(de(personas, DOMINGO, vino)), "1 checó entrada (1 sigue adentro)");
  // Entre semana todo sigue igual, y el festivo se dice también en el trabajo de hoy.
  assert.equal(de(personas, "2026-12-28").sinRegistro, 2); assert.equal(casa(personas, "2026-12-28").descanso, ""); assert.equal(casa(personas, "2026-12-25").festivo, "Navidad"); assert.equal(casa(personas, "2026-12-28").festivo, "");
});

// 25 dic: el lunes el inicio ofrecía «Abrir la tabla de ayer (domingo 27)», que nadie trabajó; la que se busca es la del sábado.
test("el_dia_de_trabajo_anterior_al_lunes_es_el_sabado_salvo_que_alguien_haya_ido_el_domingo", () => {
  const personas = [{ id: "t1", nombre: "Uno", activo: true }], de = (hoy, eventos = [], gente = personas) => elTrabajoDeHoy({ personas: gente, eventos, hoy, ahora: `${hoy}T18:00:00.000Z` }).anterior;
  assert.deepEqual([de("2026-12-28"), de("2026-12-29"), de("2026-12-27")], ["2026-12-26", "2026-12-28", "2026-12-26"]);
  const vino = [{ id: "m1", tipo: "marca", estado: "vigente", cuando: "2026-12-27T14:00:00.000Z", fecha: "2026-12-27", datos: { trabajadorId: "t1", sentido: "entrada", via: "pin" } }]; assert.equal(de("2026-12-28", vino), "2026-12-27");
  assert.equal(de("2026-12-28", [], [{ id: "t3", nombre: "Tres", activo: true, diasAsistencia: [6, 7] }]), "2026-12-27", "quien sí trabaja los domingos");
});

// 25 dic: «¿qué se hizo el 15 de diciembre?» contestaba «registro de 0 de 22, nadie checó, no se sabe si vinieron», y abajo cada trabajo con «0 personas»: ese
// día sólo está en la raya, y la raya sí dice quién lo hizo.
test("un_dia_que_solo_esta_en_la_raya_dice_quien_trabajo_y_en_que", () => {
  const D = "2026-12-15", raya = (nombre, tipo, mas = {}, r = {}) => ({ id: `r:${nombre}:${tipo}`, fecha: D, tipo, trabajadorNombre: nombre, parcelaId: "p1", costoMO: 500, ...mas, _deRaya: { nombre, ...r } }), ligar = (nombre, trabajadorId, azar) => nuevoEvento({ tipo: "persona_de_raya", cuando: "2026-12-20T18:00:00Z", fecha: "2026-12-20", quien: { id: "u1", nombre: "x", rol: "admin" }, azar, datos: { nombre, escrito: nombre, trabajadorId } });
  const h = hoyEnElRancho({ eventos: [ligar("UNO GARCIA", "t1", 0.1), ligar("DOS", "t2", 0.2)], trabajadores: ["Uno", "Dos", "Tres"].map((n, i) => ({ id: `t${i + 1}`, nombre: `Persona ${n}`, activo: true })), parcelas: [{ id: "p1", nombre: "Canal" }], hoy: D, deVerdad: "2026-12-24", ahora: "2026-12-24T18:00:00Z",
    actividades: [raya("Uno Garcia", "Moler"), raya("Dos", "Vacaciones", { parcelaId: null }, { ausencia: "Vacaciones" }), raya("Alguien Sin Ligar", "Moler"), raya("Cuadrilla de Fulano", "Cosechar", {}, { cuenta: { personas: 17, precio: 350 } }), raya("Tres", "Pago sin días escritos", { parcelaId: null }, { sinDias: true })] });
  assert.deepEqual(h.trabajos.map(t => [t.actividad, t.parcela, t.personas, t.nombres]), [["Cosechar", "Canal", 17, ["Cuadrilla de Fulano (17 personas)"]], ["Moler", "Canal", 2, ["Alguien Sin Ligar", "Persona Uno"]]], "ni las vacaciones ni un pago que no dice de qué días son un trabajo de ese día");
  assert.equal(decirDeLaGenteEnUna(h.gente), "19 trabajaron según la raya · vacaciones: 1 · 1 sin ningún registro (no se sabe si vinieron)"); assert.equal(h.gente.conAlgo, 2);
  // Quien en la raya se llama igual que una ficha y nadie lo ha ligado no sale a la vez «con registro» y «sin ningún registro».
  const g3 = hoyEnElRancho({ eventos: [], trabajadores: [{ id: "t3", nombre: "Tres", activo: true }], parcelas: [], hoy: D, deVerdad: "2026-12-24", ahora: "2026-12-24T18:00:00Z", actividades: [raya("TRES", "Moler")] }).gente; assert.deepEqual([g3.sinRegistro, g3.quienes.sin, g3.quienes.con], [0, [], [`TRES${FALTA_DECIR_QUIEN}`]]);
  assert.deepEqual(h.gente.quienes, { con: ["Alguien Sin Ligar", "Cuadrilla de Fulano (17 personas)", "Persona Uno"], explicados: [{ clase: "Vacaciones", nombres: ["Persona Dos"] }], sin: ["Persona Tres"] });
});

test("el_resumen_de_hoy_solo_informa_no_dice_falta_ni_no_vino_ni_ordena", () => {
  const texto = readFileSync(new URL("./hoy.js", import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.ok(!/no vino|falt[óo]\b|deber[ií]a|hay que/i.test(texto));
});

import { loUltimoDelCampo } from "./hoy.js";
test("en_que_se_trabajo_la_ultima_vez_sale_de_la_tabla_de_lo_tecleado_o_de_la_raya_lo_que_sea_mas_nuevo", () => {
  const ev = (id, fecha, datos) => ({ id, tipo: "asignacion", estado: "vigente", cuando: `${fecha}T13:00:00.000Z`, capturado: `${fecha}T14:00:00.000Z`, fecha, quien: { id: "u1", nombre: "ADMIN DE PRUEBA" }, datos }), parcelas = [{ id: "p1", nombre: "UNO" }, { id: "p2", nombre: "DOS" }];
  const raya = { id: "r", fecha: "2026-12-05", parcelaId: "p2", tipo: "Riego", trabajadorNombre: "X", costoMO: 100, _deRaya: {} }, base = { parcelas, actividades: [raya], hoy: "2026-12-23" };
  assert.deepEqual(loUltimoDelCampo(base).trabajos.map(t => [t.parcela, t.actividad]), [["DOS", "Riego"]]); assert.equal(loUltimoDelCampo(base).fecha, "2026-12-05");
  const u = loUltimoDelCampo({ ...base, eventos: [ev("a1", "2026-12-22", { trabajadorIds: ["t1"], corte: "c1", parcelaId: "p1", actividad: "Deshierbe" }), ev("a2", "2026-12-24", { trabajadorIds: ["t1"], corte: "c1", parcelaId: "p2", actividad: "Mañana" })] });
  assert.deepEqual([u.fecha, u.trabajos.map(t => [t.parcela, t.actividad, t.personas])], ["2026-12-22", [["UNO", "Deshierbe", 1]]], "lo propuesto para mañana todavía no pasó"); assert.equal(loUltimoDelCampo({ parcelas, hoy: "2026-12-23" }), null);
  assert.equal(loUltimoDelCampo({ ...base, actividades: [{ ...raya, registradoPor: { tipo: "almacen" } }] }), null, "un consumo del almacén no es gente trabajando");
});

// 25 dic: el Resumen semanal decía «Pago sin días escritos: 21 veces» y «Vacaciones: 3 veces» en lo que se trabajó, y las contaba como actividades.
import { trabajadoEntre } from "./hoy.js";
test("en_lo_trabajado_de_la_semana_no_cuentan_los_pagos_sin_dias_ni_las_ausencias_ni_lo_que_solo_salio_del_almacen", () => {
  const a = (tipo, fecha, mas = {}) => ({ id: `${tipo}${fecha}`, tipo, fecha, costoMO: 100, costoTotal: 100, ...mas }), r = trabajadoEntre([a("Riego", "2026-12-15"), a("Riego", "2026-12-16", { _deRaya: {} }), a("Moler", "2026-12-16", { _deRaya: { sinDias: true, dicho: { id: "x" } } }), a("Pago sin días escritos", "2026-12-19", { _deRaya: { sinDias: true } }), a("Vacaciones", "2026-12-17", { _deRaya: { ausencia: "Vacaciones" } }), a("Riego", "2026-12-25")], "2026-12-14", "2026-12-20");
  assert.deepEqual(r, { cuantas: 3, porTipo: [["Riego", 2], ["Moler", 1]], sinDias: { cuantos: 1, monto: 100 } }); assert.deepEqual(trabajadoEntre([], "2026-12-14", "2026-12-20"), { cuantas: 0, porTipo: [], sinDias: { cuantos: 0, monto: 0 } });
});
