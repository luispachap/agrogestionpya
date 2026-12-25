// Lo que ha trabajado cada persona (23 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { trabajoPorPersona, nombresSinDueno, trabajosDe, ultimoDiaPorParcela, pintadoSinHoras, loHecho, aplicadoSinDecirConQue } from "./porPersona.js";
import { ligarPersonaDeRaya } from "./costoRaya.js";
import { lugarDeActividad } from "./acomodoRaya.js";

test("la_ficha_cuenta_los_dias_de_la_app_y_los_de_la_raya_de_quien_ya_se_sabe_quien_es", () => {
  const Q = { id: "u1", nombre: "ADMIN DE PRUEBA" }, trabajadores = [{ id: "t1", nombre: "Uno" }];
  const liga = ligarPersonaDeRaya({ nombre: "PERSONA UNO", trabajadorId: "t1", trabajadores, quien: Q, cuando: "2026-12-20T18:00:00Z", fecha: "2026-12-20", azar: 0.1 }).evento;
  const raya = (fecha, nombre, costoMO) => ({ id: `r${fecha}${nombre}`, fecha, trabajadorNombre: nombre, costoMO, _deRaya: {} }), app = (fecha, id, costoMO) => ({ id: `a${fecha}${id}${costoMO}`, fecha, registradoPor: { id }, costoMO });
  const actividades = [raya("2026-03-02", "Persona Uno", 500), raya("2026-03-02", "Persona Uno", 100), raya("2026-03-03", "Persona Uno", 500), raya("2026-03-03", "Otra Persona", 900), raya("2025-12-30", "Persona Uno", 7), app("2026-12-21", "t1", 300.5), app("2026-12-21", "t1", 200), { ...app("2026-12-22", "t1", 1), cancelado: true }];
  const m = trabajoPorPersona({ actividades, eventos: [liga], desde: "2026-01-01", hasta: "2026-12-31" });
  assert.deepEqual(m.get("t1"), { dias: 3, monto: 1600.5, deRaya: true, primero: "2026-03-02", ultimo: "2026-12-21" }, "dos trabajos el mismo día son un día"); assert.equal(m.size, 1, "de quien nadie ha dicho quién es no se adivina"); assert.deepEqual(nombresSinDueno({ actividades: [...actividades, raya("2026-03-03", "Cuadrilla Prueba", 9)], eventos: [liga] }), ["OTRA PERSONA"]);
});

test("mis_dias_trae_lo_que_hizo_de_donde_este_registrado_y_no_lo_de_su_cuadrilla", () => {
  const liga = { id: "l1", tipo: "persona_de_raya", estado: "vigente", cuando: "2026-12-01T12:00:00Z", capturado: "2026-12-01T12:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "X" }, datos: { nombre: "PERSONA UNO", llave: "PERSONA UNO", trabajadorId: "t1" } };
  const A = (id, fecha, mas) => ({ id, fecha, tipo: "Riego", costoMO: 100, ...mas }), actividades = [A("a", "2026-12-01", { registradoPor: { tipo: "planta", id: "t1" } }), A("b", "2026-12-03", { trabajadorId: "t1", _deEventos: ["x"] }), A("c", "2026-11-05", { trabajadorNombre: "Persona Uno", _deRaya: {} }), A("d", "2026-12-02", { trabajadorId: "t2" }),
    A("e", "2026-11-06", { trabajadorNombre: "PERSONA UNO", _deRaya: {}, costoMO: 8500 }), A("f", "2026-12-04", { trabajadorId: "t1", cancelado: true }), A("g", "2026-12-05", { registradoPor: { tipo: "almacen", id: "t1" } })];
  assert.deepEqual(trabajosDe("t1", { actividades, eventos: [liga] }).map(a => a.id), ["b", "a", "c"]); assert.deepEqual(trabajosDe("t1", { actividades }).map(a => a.id), ["b", "a"], "sin decir quién es, lo de la raya no es de nadie"); assert.deepEqual(trabajosDe(null, { actividades }), []);
});

test("sin_actividad_reciente_mira_la_raya_y_la_tabla_del_dia_y_no_lo_pintado_por_error", () => {
  const ev = (id, tipo, minuto, fecha, datos) => ({ id, tipo, estado: "vigente", cuando: `${fecha}T13:00:00.000Z`, capturado: `${fecha}T14:${minuto}:00.000Z`, fecha, quien: { id: "u1", nombre: "X" }, datos: { corte: "c1", trabajadorIds: ["t1"], ...datos } });
  const actividades = [{ id: "a", fecha: "2026-11-01", parcelaId: "p1", costoMO: 1 }, { id: "b", fecha: "2026-12-10", parcelaId: "p1", costoMO: 1, _deRaya: {} }, { id: "c", fecha: "2026-12-20", parcelaId: "p1", registradoPor: { tipo: "almacen" } }];
  const eventos = [ev("e1", "asignacion", "01", "2026-12-22", { parcelaId: "p2", actividad: "Riego" }), ev("e2", "asignacion", "01", "2026-12-23", { parcelaId: "p1", actividad: "Riego" }), ev("e3", "fin_asignacion", "05", "2026-12-23", { borra: true })];
  assert.deepEqual([...ultimoDiaPorParcela({ actividades, eventos })], [["p1", "2026-12-10"], ["p2", "2026-12-22"]]); assert.equal(ultimoDiaPorParcela().size, 0);
});

// 25 dic: Parcelas decía «lo último que se trabajó aquí… el 21 nov» con siete personas en la tabla del 23 dic, y en la página de la parcela ese día no salía.
test("lo_pintado_que_todavia_no_tiene_horas_se_dice_con_su_dia_su_actividad_y_cuantos_son", () => {
  const ev = (id, tipo, minuto, fecha, ids, datos) => ({ id, tipo, estado: "vigente", cuando: `${fecha}T13:00:00.000Z`, capturado: `${fecha}T14:${minuto}:00.000Z`, fecha, quien: { id: "u1", nombre: "X" }, datos: { corte: "c1", trabajadorIds: ids, ...datos } });
  const eventos = [ev("e1", "asignacion", "01", "2026-12-22", ["t1"], { parcelaId: "p1", actividad: "Riego" }), ev("e2", "asignacion", "01", "2026-12-23", ["t1", "t2", "t3"], { parcelaId: "p1", actividad: "Aflojar hule" }), ev("e3", "asignacion", "02", "2026-12-23", ["t1"], { parcelaId: "p1", actividad: "Aflojar hule", corte: "c2" }),
    ev("e4", "fin_asignacion", "05", "2026-12-23", ["t3"], { borra: true }), ev("e5", "asignacion", "01", "2026-12-21", ["t4"], { bodega: "Ajo", actividad: "Reparar" }), ev("e6", "asignacion", "01", "2026-12-19", ["t5"], { parcelaId: "p2", actividad: "Riego" })];
  const actividades = [{ id: "a", fecha: "2026-12-22", parcelaId: "p1", tipo: "Riego", registradoPor: { tipo: "trabajador", id: "t1" }, costoMO: 5 }, { id: "b", fecha: "2026-12-19", parcelaId: "p2", tipo: "RIEGO", trabajadorNombre: "ALGUIEN", _deRaya: {}, costoMO: 5 }];
  assert.deepEqual(pintadoSinHoras({ actividades, eventos }), [{ fecha: "2026-12-23", parcelaId: "p1", actividad: "Aflojar hule", personas: 2 }], "quien ya tiene sus horas sale por su trabajo; lo pintado por error no cuenta; y el día que ya trae la raya lo dice la raya");
  assert.deepEqual(pintadoSinHoras(), []);
});

// 25 dic: «Últimas actividades» acababa el martes con nueve personas puestas en la tabla del miércoles, y Personal → Actividades decía que no había ninguna.
test("lo_ultimo_que_se_hizo_trae_lo_de_la_tabla_del_dia_aunque_le_falten_las_horas_y_no_lo_de_manana", () => {
  const ev = (id, tipo, fecha, ids, datos) => ({ id, tipo, estado: "vigente", cuando: `${fecha}T13:00:00.000Z`, capturado: `${fecha}T14:01:00.000Z`, fecha, quien: { id: "u1", nombre: "X" }, datos: { corte: "c1", trabajadorIds: ids, ...datos } });
  const eventos = [ev("e1", "asignacion", "2026-12-23", ["t1", "t2"], { parcelaId: "p1", actividad: "Aflojar hule" }), ev("e2", "asignacion", "2026-12-23", ["t3"], { bodega: "__general__", actividad: "Reparar" }), ev("e3", "asignacion", "2026-12-26", ["t1"], { parcelaId: "p1", actividad: "Riego" }), ev("e4", "asignacion", "2026-12-22", ["t1"], { bodega: "Frijol", actividad: "Encostalar" })];
  const actividades = [{ id: "a", fecha: "2026-12-22", esBodega: true, cultivoBodega: "Frijol", tipo: "Encostalar", registradoPor: { tipo: "trabajador", id: "t1", nombre: "Ana" }, costoMO: 5, costoTotal: 5 }, { id: "b", fecha: "2026-12-22", tipo: "Uso", registradoPor: { tipo: "almacen" }, costoTotal: 9 }];
  const como = { t1: "Ana", t2: "Beto", t3: "Carla" }, l = loHecho({ actividades, eventos, hasta: "2026-12-25", cuantas: Infinity, quien: (a) => a.registradoPor.nombre, nombre: (id) => como[id] });
  assert.deepEqual(l.map(x => [x.fecha, x.tipo, x.personas, x.quienes, !!x.sinHoras, lugarDeActividad(x, () => "EL LLANO")]), [["2026-12-23", "Aflojar hule", 2, ["Ana", "Beto"], true, "EL LLANO"], ["2026-12-23", "Reparar", 1, ["Carla"], true, "Bodega (general)"], ["2026-12-22", "Encostalar", 1, ["Ana"], false, "Bodega · Frijol"]], "lo de mañana todavía no se hizo; lo usado del almacén no es trabajo");
  assert.deepEqual(loHecho({ actividades, eventos, hasta: "2026-12-25", cuantas: 1 }).map(x => [x.tipo, x.personas, x.quienes]), [["Aflojar hule", 2, undefined]]); assert.deepEqual(loHecho(), []);
});

test("descansar_o_cobrar_no_es_algo_que_se_hizo", () => {
  const de = (id, tipo, mas = {}) => ({ id, fecha: "2026-12-25", tipo, trabajadorNombre: id, costoMO: 5, costoTotal: 5, _deRaya: {}, ...mas });
  const actividades = [de("a", "Riego", { parcelaId: "p1" }), de("b", "Vacaciones", { _ausencia: "Vacaciones" }), de("c", "Día festivo", { _ausencia: "Día festivo" }), de("d", "Pago sin días escritos", { _deRaya: { sinDias: true } }), de("e", "Aguinaldo"), de("f", "Cuadrilla", { _cuenta: { personas: 12 } })];
  assert.deepEqual(loHecho({ actividades, cuantas: Infinity }).map(x => x.tipo).sort(), ["Cuadrilla", "Riego"]);
});

// 25 dic: Aplicaciones decía «sin aplicaciones registradas» y el inicio del agrónomo «0 este mes», con setenta y ocho días de fumigar y fertilizar en la raya.
test("fumigar_o_fertilizar_en_el_trabajo_tambien_es_una_aplicacion_aunque_no_diga_con_que", () => {
  const de = (id, fecha, parcelaId, tipo, mas = {}) => ({ id, fecha, parcelaId, tipo, trabajadorNombre: "ALGUIEN", _deRaya: {}, costoMO: 5, costoTotal: 5, ...mas });
  const actividades = [de("a", "2026-12-17", "p1", "A07"), de("b", "2026-12-17", "p1", "A07", { trabajadorNombre: "OTRO" }), de("c", "2026-11-05", "p2", "Fertilización"), de("d", "2026-11-04", "p2", "Fertilización"), de("e", "2026-12-10", "p1", "Riego"), de("f", "2026-12-01", null, "A07")];
  const catalogo = new Map([["A07", { significado: "FUMIGAR" }]]), dice = (aplicaciones) => aplicadoSinDecirConQue({ actividades, aplicaciones, catalogo, hoy: "2026-12-25" }).map(x => [x.fecha, x.parcelaId, x.tipo, x.personas]);
  assert.deepEqual(dice([]), [["2026-12-17", "p1", "Fumigar", 2], ["2026-11-05", "p2", "Fertilización", 1], ["2026-11-04", "p2", "Fertilización", 1]], "regar no es aplicar; sin parcela no se sabe dónde");
  assert.deepEqual(dice([{ id: "x", parcelaId: "p1", fecha: "2026-12-17", tipo: "Foliar" }, { id: "y", parcelaId: "p2", fecha: "2026-11-05", tipo: "Otro", cancelado: { motivo: "no fue" } }]), [["2026-11-05", "p2", "Fertilización", 1], ["2026-11-04", "p2", "Fertilización", 1]], "la que ya se registró con su producto no se pregunta otra vez; una cancelada no cuenta");
  assert.deepEqual(aplicadoSinDecirConQue(), []);
});
