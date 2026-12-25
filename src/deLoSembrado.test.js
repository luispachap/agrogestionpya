// Lo que hay sembrado y cuándo se hizo un trabajo, preguntado al asistente (src/deLoSembrado.js; 25 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entenderPregunta, contestar } from "./consultas.js";
import { pintar, cortesVigentes } from "./cortes.js";
import { registrarAusencia } from "./pagos.js";

const HOY = "2026-12-25", ROL = ["chat", "eldia", "operacion", "panel-parcelas", "calendario", "riego", "aplicaciones", "nomina", "contabilidad", "reportes", "tareas"];
const P = [["p1", "Don José 2", 9.5], ["p2", "Rancho 4", 6.7], ["p3", "San Felipe 2", 10], ["p4", "El 51", 0], ["p5", "Alfalfa", 1.8], ["p6", "Canal", 3]].map(([id, nombre, hectareas]) => ({ id, nombre, hectareas }));
const deRaya = (id, parcelaId, fechaSiembra, _sembrado, mas = {}) => ({ id, parcelaId, cultivoNombre: "Ajo", fechaSiembra, fechaCosechaEstimada: "2027-07-31", estado: "activa", deLaRaya: { desde: fechaSiembra, hasta: "2026-11-13" }, _sembrado, ...mas });
const S = [deRaya("s1", "p1", "2026-07-08", { desde: "2026-08-15", hasta: "2026-08-26" }), deRaya("s2", "p2", "2026-06-29", { desde: "2026-08-28", hasta: "2026-09-17" }), deRaya("s3", "p3", "2026-08-12", null),
  { id: "s5", parcelaId: "p5", cultivoNombre: "Alfalfas", fechaSiembra: "2026-04-01", fechaCosechaEstimada: "2027-04-01", estado: "activa" }, { id: "s4", parcelaId: "p4", cultivoNombre: "Frijol", fechaSiembra: "2026-07-20", fechaCosechaReal: "2026-11-20", estado: "cosechada" }];
let n = 0; const t = (fecha, tipo, parcelaId, mas = {}) => ({ id: `a${++n}`, fecha, tipo, parcelaId, trabajadorId: `t${n}`, costoMO: 500, costoTotal: 500, ...mas });
const A = [t("2026-12-16", "Deshierbe", "p1"), t("2026-12-17", "Deshierbe", "p1"), t("2026-12-17", "Deshierbe", "p1"), t("2026-11-20", "Deshierbe", "p1"), t("2026-12-08", "Deshierbe", "p2"), t("2026-08-15", "Siembra", "p1"), t("2026-12-12", "Sacar hule", "p2"), t("2026-12-15", "Sacar cintilla", "p4"), t("2026-11-17", "Moler", "p4"), t("2026-11-19", "Trillar", "p4"), t("2026-12-20", "Encostalar", null, { esBodega: true, cultivoBodega: "Chile" })];
const pregunta = (f, data = {}, extra = {}) => contestar(entenderPregunta(f), { data: { parcelas: P, siembras: S, actividadesContables: A, eventos: [], cultivos: [{ id: "c1", nombre: "Ajo" }, { id: "c2", nombre: "Frijol" }, { id: "c3", nombre: "Chile mirasol" }], ...data }, hoy: HOY, pantallasDelRol: ROL, costoDe: () => ({ renglones: [], rancho: 0 }), ...extra });

test("que_hay_sembrado_dice_cada_cultivo_en_que_parcelas_y_cuantas_hectareas", () => {
  for (const f of ["¿Qué hay sembrado?", "que tenemos sembrado", "¿Qué cultivos tenemos ahorita?", "¿Qué está sembrado?"]) {
    const r = pregunta(f); assert.equal(r.consulta, "sembrado", f);
    assert.equal(r.texto, "Hay 3 siembras en la tierra, 18 hectáreas:\n· Ajo 2026-2027: 2 parcelas, 16.2 ha. Don José 2 (9.5 ha) y Rancho 4 (6.7 ha).\n· Alfalfas 2026: 1 parcela, 1.8 ha. Alfalfa (1.8 ha).\nEn San Felipe 2 se trabaja la tierra para ajo y no hay siembra registrada.", f);
  }
  assert.equal(pregunta("¿Qué hay sembrado?", { siembras: [] }).texto, "No hay nada sembrado en el Calendario.");
});
test("donde_hay_un_cultivo_y_cuantas_hectareas_son", () => {
  for (const f of ["¿Dónde hay ajo?", "¿En qué parcelas hay ajo?", "¿Cuántas hectáreas de ajo tenemos?", "¿Cuánto ajo hay sembrado?", "qué parcelas tienen ajo"]) assert.equal(pregunta(f).texto, "Ajo 2026-2027: 2 parcelas, 16.2 ha. Don José 2 (9.5 ha) y Rancho 4 (6.7 ha).\nEn San Felipe 2 se trabaja la tierra para ajo y no hay siembra registrada.", f);
  assert.equal(pregunta("¿Dónde hay frijol?").texto, "No hay frijol sembrado en el Calendario. Lo último fue Frijol 2026, que se trabajó hasta el 15 dic 2026.");
  const dar = { siembrasPorDar: [{ parcelaId: "p6", cultivo: "Ajo", siembra: true, desde: "2026-11-07", hasta: "2026-11-09" }] };
  assert.match(pregunta("¿Dónde hay ajo?", dar).texto, /\nLa raya dice que también se sembró ajo en Canal, y falta ponerlo en el Calendario\.$/);
  assert.equal(pregunta("¿Qué hay en Canal?", dar).texto, "En Canal no hay nada en el Calendario.\nLa raya dice que se sembró ajo en Canal, y falta ponerlo en el Calendario.");
  assert.doesNotMatch(pregunta("¿Qué parcelas están vacías?", dar).texto, /· Canal/, "la que la raya dice sembrada no está vacía");
});
test("que_hay_en_una_parcela", () => {
  for (const f of ["¿Qué hay en Rancho 4?", "¿Qué tiene Rancho 4?", "¿Qué hay sembrado en Rancho 4?"]) assert.equal(pregunta(f).texto, "En Rancho 4 (6.7 hectáreas) hay Ajo 2026-2027: se sembró del 28 ago al 17 sep 2026, día 119.", f);
  assert.equal(pregunta("¿Qué hay en San Felipe 2?").texto, "En San Felipe 2 (10 hectáreas) hay Ajo 2026-2027: se trabaja desde el 12 ago 2026, sin siembra registrada.");
  assert.equal(pregunta("¿Qué hay en El 51?").texto, "En El 51 no hay nada en el Calendario. Lo último fue Frijol 2026, que se trabajó hasta el 15 dic 2026.");
  assert.equal(pregunta("¿Cuántas hectáreas tiene Rancho 4?").texto.split("\n")[0], "Rancho 4 mide 6.7 hectáreas."); assert.equal(pregunta("¿Cuánto mide Rancho 4?").texto.split("\n")[0], "Rancho 4 mide 6.7 hectáreas.");
  assert.match(pregunta("¿Dónde hay maíz?", { cultivos: [{ id: "c4", nombre: "Maíz blanco" }, { id: "c5", nombre: "Maíz amarillo" }] }).texto, /^No hay maíz sembrado en el Calendario\./, "como se dijo, no cada maíz por su nombre"); assert.equal(pregunta("¿Cuántas hectáreas tiene El 51?").texto.split("\n")[0], "De El 51 falta decir sus hectáreas.");
  assert.equal(pregunta("¿Cuántas parcelas tenemos?").texto, "Son 6 parcelas, 31 hectáreas (de 1 faltan); 3 con algo sembrado. En San Felipe 2 se trabaja la tierra para ajo y no hay siembra registrada.");
  assert.match(pregunta("¿Qué parcelas están vacías?").texto, /^2 parcelas no tienen nada sembrado en el Calendario:\n· El 51: lo último fue Frijol 2026, que se trabajó hasta el 15 dic 2026\n· Canal$/);
});
test("cuando_se_sembro_es_cuando_se_registro_sembrar_no_cuando_se_empezo_a_trabajar", () => {
  assert.equal(pregunta("¿Cuándo se sembró el ajo?").texto, "Cuándo se sembró, Ajo 2026-2027:\n· Don José 2: del 15 al 26 ago 2026 (hace 132 días)\n· Rancho 4: del 28 ago al 17 sep 2026 (hace 119 días)\n· San Felipe 2: no hay siembra registrada; esa tierra se trabaja desde el 12 ago 2026");
  assert.equal(pregunta("¿Cuándo sembramos Rancho 4?").texto, "Ajo 2026-2027, en Rancho 4: del 28 ago al 17 sep 2026 (hace 119 días)."); assert.equal(pregunta("¿Cuántos días tiene el ajo de Don José 2?").texto, "Ajo 2026-2027, en Don José 2: del 15 al 26 ago 2026 (hace 132 días).");
  assert.equal(pregunta("¿Cuándo se sembró el frijol?").texto, "Frijol 2026, en El 51: el 20 jul 2026 (hace 158 días).", "ya no está en la tierra: se dice del último"); assert.match(pregunta("¿Cuándo se sembró el chile?").texto, /No hay ninguna siembra registrada de chile/);
  // Lo que falta poner en el Calendario pero la raya sí trae sembrado o plantado.
  const conChile = { actividadesContables: [...A, ...["2026-04-02", "2026-04-04", "2026-04-08"].map(f => t(f, "Plantar", "p6", { cultivo: "Chile" })), t("2026-06-01", "Deshierbe", "p6", { cultivo: "Chile" })] };
  assert.equal(pregunta("¿Cuándo se plantó el chile?", conChile).texto, "En el Calendario no hay siembra de chile. En el trabajo registrado:\n· Plantar, Canal: del 2 al 8 abr 2026 (hace 267 días)");
});
test("cuando_se_hizo_un_trabajo_se_busca_por_su_verbo_y_dice_el_ultimo_dia_en_cada_lugar", () => {
  assert.equal(pregunta("¿Cuándo se deshierbó Don José 2?").texto, "Deshierbe en Don José 2: lo último registrado fue el jueves 17 de diciembre (hace 8 días), con 2 personas.\nEsa vez se anduvo en eso 2 días, del 16 al 17 dic 2026.");
  for (const f of ["¿Cuándo fue el último deshierbe?", "¿Cuándo fue la última vez que deshierbamos?", "¿Hace cuánto que no se deshierba?"]) assert.equal(pregunta(f).texto, "Deshierbe, la última vez en cada lugar:\n· Don José 2: el jueves 17 de diciembre (hace 8 días)\n· Rancho 4: el martes 8 de diciembre (hace 17 días)", f);
  assert.match(pregunta("¿Cuándo sacaron la cintilla?").texto, /^Sacar cintilla, la última vez en cada lugar:\n· El 51: el martes 15 de diciembre \(hace 10 días\)$/); assert.match(pregunta("¿Cuándo se molió el frijol?").texto, /^Moler del frijol, .*\n· El 51: el martes 17 de noviembre/);
  assert.equal(pregunta("¿Cuándo se deshierbó Canal?").texto, "No hay ningún trabajo de Deshierbe registrado en Canal. Lo último fue el jueves 17 de diciembre (hace 8 días), en Don José 2.");
  assert.equal(pregunta("¿Cuándo se empezó a deshierbar en Don José 2?").texto, "Deshierbe en Don José 2: en Ajo 2026-2027 se empezó el viernes 20 de noviembre (hace 35 días) y lo último registrado es del jueves 17 de diciembre (hace 8 días).");
  assert.match(pregunta("cuándo se cultivó Rancho 4", { actividadesContables: [...A, t("2026-11-10", "Cultivar", "p2")] }).texto, /^Cultivar en Rancho 4: lo último registrado fue el martes 10 de noviembre/);
});
test("la_cosecha_se_busca_por_los_trabajos_que_lo_son_y_un_verbo_solo_no_junta_otros_trabajos", () => {
  assert.equal(pregunta("¿Cuándo cosechamos el frijol?").texto, "Cosecha del frijol (Trillar), la última vez en cada lugar:\n· El 51: el jueves 19 de noviembre (hace 36 días)");
  const corte = { actividadesContables: [t("2026-11-05", "Corte", "p6", { cultivo: "Chile" }), t("2026-12-01", "Cortar estacas", "p6", { cultivo: "Chile" })] };
  assert.equal(pregunta("¿Cuándo se cortó el chile?", corte).texto, "Corte del chile, la última vez en cada lugar:\n· Canal: el jueves 5 de noviembre (hace 50 días)"); assert.match(pregunta("¿Cuándo cortaron las estacas?", corte).texto, /^Cortar estacas, /);
});
test("lo_que_ya_se_contestaba_se_sigue_contestando_igual_y_lo_que_no_es_del_campo_no_se_inventa", () => {
  const cae = (f) => entenderPregunta(f)?.consulta;
  assert.deepEqual(["¿Cuándo fue el último riego de Rancho 4?", "¿Cuándo aplicamos en Rancho 4 y con qué?", "¿Cuándo pagamos la luz?", "¿Cuánto gastamos en sembrar el ajo?", "¿Cuánto rindió por hectárea el ajo?", "¿Qué se ha hecho hoy?", "¿Quién sembró ayer?"].map(cae), ["riego", "aplicacion", "gasto", "gasto", "rendimiento", "hoy", "hoy"]);
  for (const f of ["¿Qué hay de nuevo?", "¿Dónde está Fulano?", "¿Cuándo es la fiesta?", "¿Cuándo nació el becerro?", "¿Cuándo llega el camión?"]) assert.equal(pregunta(f).clase, "no_se", f);
  assert.equal(pregunta("¿Qué hay sembrado?", {}, { pantallasDelRol: ["bodega"] }).clase, "sin_permiso");
});
test("lo_que_esta_en_la_tabla_del_dia_sin_sus_horas_tambien_se_hizo", () => {
  const cortes = cortesVigentes([]), { eventos } = pintar({ eventos: [], trabajadorIds: ["t1", "t2"], fecha: "2026-12-23", corteId: cortes[0].id, cortes, parcelaId: "p2", actividad: "Aflojar hule", quien: { id: "u1", nombre: "x", rol: "admin" }, capturado: "2026-12-23T14:00:00Z", azar: 0.3 });
  assert.equal(pregunta("¿Cuándo aflojaron el hule?", { eventos }).texto, "Aflojar hule, la última vez en cada lugar:\n· Rancho 4: el miércoles 23 de diciembre (hace 2 días)");
  assert.equal(pregunta("¿Cuándo aflojaron el hule en Rancho 4?", { eventos }).texto, "Aflojar hule en Rancho 4: lo último registrado fue el miércoles 23 de diciembre (hace 2 días), con 2 personas; todavía sin sus horas.");
});
// Estos días hay gente de vacaciones: «¿quién está de vacaciones?» contestaba «todavía no la sé».
test("quien_esta_de_vacaciones_hoy_o_en_unas_fechas_y_si_ya_no_hay_nadie_se_dice_hasta_cuando_fueron", () => {
  const quien = { id: "u", nombre: "U", rol: "admin" }, au = (id, f, clase, k) => registrarAusencia({ trabajadorId: id, desde: f, clase, causa: "Trámite", autorizo: "U", quien, cuando: `${f}T18:00:00Z`, capturado: `${f}T18:00:00Z`, azar: k }).eventos;
  const data = { trabajadores: [["t1", "Ana"], ["t2", "Beto"], ["t3", "Caro"]].map(([id, nombre]) => ({ id, nombre, activo: true })), eventos: [...au("t1", "2026-12-22", "vacaciones", 0.1), ...au("t1", "2026-12-23", "vacaciones", 0.2), ...au("t2", "2026-12-23", "vacaciones", 0.3), ...au("t3", "2026-12-25", "permiso", 0.4)] }, de = (f, hoy = HOY) => contestar(entenderPregunta(f), { data, hoy, pantallasDelRol: ROL }).texto;
  assert.equal(de("¿Quién está de vacaciones?", "2026-12-23"), "De vacaciones hoy: Ana y Beto."); assert.equal(de("¿Quiénes están de vacaciones esta semana?"), "De vacaciones esta semana (del lunes 21 al viernes 25):\n· Ana: martes 22 y miércoles 23\n· Beto: miércoles 23");
  assert.equal(de("¿Quién está de vacaciones?"), "Hoy no hay vacaciones registradas de nadie. Las últimas, el miércoles 23: Ana y Beto."); assert.equal(contestar(entenderPregunta("¿Quién está de vacaciones?"), { data: { trabajadores: [], eventos: [] }, hoy: HOY, pantallasDelRol: ROL }).texto, "No hay vacaciones registradas de nadie.");
  assert.equal(entenderPregunta("¿Cuánto llevamos gastado en vacaciones?").consulta, "gasto");
});
// Un trabajo del catálogo que nadie ha registrado: se contestaba «todavía no la sé», como si no se hubiera entendido.
test("un_trabajo_del_catalogo_que_nadie_ha_registrado_se_dice_que_no_hay_y_lo_que_no_es_un_trabajo_no_se_contesta", () => {
  const poco = { actividadesContables: [t("2026-12-10", "Riego", "p2")], actividades: [], eventos: [] };
  assert.equal(pregunta("¿Cuándo se deshierbó Rancho 4?", poco).texto, "No hay ningún trabajo de Deshierbe registrado en Rancho 4."); assert.equal(pregunta("¿Cuándo se rastreó?", poco).texto, "No hay ningún trabajo de Rastreo registrado.");
  assert.match(pregunta("¿Cuándo es la fiesta de Rancho 4?", poco).texto, /todavía no la sé contestar/);
});
