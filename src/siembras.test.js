// Las siembras que salieron de la raya y cómo se llama cada ciclo (src/siembras.js; Luis, 23 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { siembrasAlDia, siembraDeRaya, siembrasQueFaltan, mismoCiclo, nombreSiembra, anioSiembra, estadoDeSiembra, sigueEnLaTierra, juntarTramos, cabeEnOtro, naceDeLaRaya, cuantoLleva } from "./siembras.js";
import { ciclosDeLaRaya } from "./costoRaya.js";
import { normalizeData } from "./normalizar.js";
import { ciclosDelRancho, registrosDe } from "./ciclosDelRancho.js";
import { nuevoEvento } from "./eventos.js";

const deRaya = (mas = {}) => { const s = { id: "s1", parcelaId: "p1", cultivoId: "cul_ajo", cultivoNombre: "Ajo", fechaSiembra: "2026-07-08", fechaCosechaReal: "2026-11-13", fechaCosechaEstimada: "2027-03-05", estado: "cosechada", _actualizado: "2026-12-11T02:00:00Z", ...mas };
  return { ...s, deLaRaya: mas.deLaRaya || { lugar: "DJ2", desde: s.fechaSiembra, hasta: s.fechaCosechaReal } }; };
const AJO = { id: "cul_ajo", nombre: "Ajo", duracionDias: 240 }, FRIJOL = { id: "cul_f", nombre: "Frijol", duracionDias: 120 };

test("el_ajo_recien_sembrado_sigue_en_la_tierra_aunque_la_raya_lo_hubiera_dejado_cosechado", () => {
  const [s] = siembrasAlDia([deRaya()], { hoy: "2026-12-23" });
  assert.deepEqual([s.estado, s.fechaCosechaReal, s.fechaCosechaEstimada, s._segunRaya], ["activa", "", "2027-07-31", true]);
  assert.equal(estadoDeSiembra(s), "en la tierra"); assert.equal(nombreSiembra(s), "Ajo 2026-2027");
});

test("al_acabar_julio_se_da_por_cosechado_y_sus_fechas_cubren_el_ciclo_completo_no_solo_hasta_noviembre", () => {
  const [s] = siembrasAlDia([deRaya()], { hoy: "2027-08-15" });
  assert.deepEqual([s.estado, s.fechaCosechaReal], ["cosechada", "2027-07-31"]);
});

test("lo_que_una_persona_corrigio_manda_y_no_se_toca", () => {
  const tocadas = [deRaya({ estado: "finalizada" }), deRaya({ fechaCosechaReal: "2026-12-01", deLaRaya: { desde: "2026-07-08", hasta: "2026-11-13" } }), deRaya({ fechaSiembra: "2026-09-15", deLaRaya: { desde: "2026-07-08", hasta: "2026-11-13" } }), { ...deRaya(), deLaRaya: undefined }];
  assert.deepEqual(siembrasAlDia(tocadas, { hoy: "2026-12-23" }), tocadas);
});

test("un_ajo_que_ya_se_habia_cosechado_cuando_se_dio_de_alta_se_queda_como_estaba", () => {
  const viejo = deRaya({ fechaSiembra: "2026-01-05", fechaCosechaReal: "2026-05-06" }), frijol = deRaya({ cultivoNombre: "Frijol", fechaSiembra: "2026-11-19", fechaCosechaReal: "2026-12-01" });
  assert.deepEqual(siembrasAlDia([viejo, frijol], { hoy: "2026-12-23" }), [viejo, frijol]);
});

test("si_despues_se_sembro_otra_cosa_en_esa_parcela_el_ajo_no_puede_seguir_ahi", () => {
  const ajo = deRaya(), chile = { id: "s2", parcelaId: "p1", cultivoNombre: "Chile", fechaSiembra: "2026-12-05", estado: "activa" };
  assert.equal(siembrasAlDia([ajo, chile], { hoy: "2026-12-23" })[0].estado, "cosechada");
  assert.equal(siembrasAlDia([ajo, { ...chile, parcelaId: "p2" }], { hoy: "2026-12-23" })[0].estado, "activa", "en otra parcela no estorba");
});

test("cada_ciclo_de_ajo_tiene_un_solo_nombre_y_dos_de_la_misma_parcela_no_se_llaman_igual", () => {
  const n = (fechaSiembra, fechaCosechaReal, cultivoNombre = "Ajo") => nombreSiembra({ cultivoNombre, fechaSiembra, fechaCosechaReal });
  assert.deepEqual([n("2025-12-29", "2026-04-25"), n("2026-06-29", "2026-11-13"), n("2025-09-01", "2026-06-10")], ["Ajo 2025-2026", "Ajo 2026-2027", "Ajo 2025-2026"]);
  assert.deepEqual([n("2026-06-13", "2026-09-14", "Maíz amarillo"), nombreSiembra({ cultivoNombre: "Frijol", fechaSiembra: "2026-11-01", fechaCosechaEstimada: "2027-03-01" }), nombreSiembra(null), anioSiembra(null)], ["Maíz amarillo 2026", "Frijol 2026", "—", ""], "por el año en que se sembró, como los ciclos del rancho");
  assert.equal(nombreSiembra({ cultivoNombre: "Ajo", fechaSiembra: "2026-10-01" }), "Ajo 2026-2027", "sin fecha de cosecha también");
});

const cat = new Map([["A08", { clase: "actividad", significado: "Deshierbar" }], ["A17", { clase: "actividad", significado: "Sembrar" }], ["A16", { clase: "actividad", significado: "Riego" }], ["DJ2", { clase: "ubicacion", significado: "Don José 2" }], ["SF1", { clase: "ubicacion", significado: "San Felipe 1" }]]);
const ligas = new Map([["DJ2", { clave: "DJ2", tipo: "parcela", parcelaId: "p1" }], ["SF1", { clave: "SF1", tipo: "parcela", parcelaId: "p2" }]]);
const dia = (fecha, texto, renglon = 5) => { const [a, l, c = ""] = texto.split(" "); return { clase: "raya", documento: "d", hoja: "h", renglon, fecha, dia: "LUNES", nombre: "PERSONA UNO", contraparte: "PERSONA UNO", actividad: a, ubicacion: l, claves: [a, l], cultivoEscrito: c, escrito: { actividad: a, ubicacion: l }, observacion: "" }; };

test("sembrar_un_solo_dia_ya_es_un_ciclo_pero_dos_dias_sueltos_de_otra_cosa_no", () => {
  const c = ciclosDeLaRaya({ historico: [dia("2026-11-07", "A17 SF1 AJOS"), dia("2026-11-09", "A17 SF1 AJOS"), dia("2026-11-10", "A16 DJ2 AJOS"), dia("2026-11-11", "A16 DJ2 AJOS")], catalogo: cat, ligas });
  assert.deepEqual(c.map(x => [x.lugar, x.desde, x.hasta, x.dias, x.siembra, x.cosecho]), [["SF1", "2026-11-07", "2026-11-09", 2, true, false]]);
});

test("una_parcela_con_ajo_todo_el_ano_son_dos_ciclos_y_no_uno_de_doce_meses", () => {
  const f = ["2026-01-05", "2026-02-10", "2026-03-15", "2026-04-20", "2026-05-25", "2026-07-08", "2026-08-10", "2026-09-15", "2026-10-20"];
  const c = ciclosDeLaRaya({ historico: f.map(x => dia(x, "A16 DJ2 AJOS")), catalogo: cat, ligas });
  assert.deepEqual(c.map(x => [x.desde, x.hasta, x.dias]), [["2026-01-05", "2026-05-25", 5], ["2026-07-08", "2026-10-20", 4]]);
});

test("un_ciclo_de_la_raya_se_da_de_alta_en_la_tierra_si_sigue_y_cosechado_si_ya_termino", () => {
  const alta = (c, cul) => siembraDeRaya({ parcelaId: "p1", lugar: "DJ2", dias: 9, ...c }, cul, { hoy: "2026-12-23", id: "x" });
  const ajo = alta({ cultivo: "Ajo", desde: "2026-08-17", hasta: "2026-11-03" }, AJO);
  assert.deepEqual([ajo.estado, ajo.fechaCosechaReal, ajo.fechaCosechaEstimada], ["activa", "", "2027-07-31"]); assert.match(ajo.notas, /del 17 ago al 3 nov 2026 \(9 días escritos\)/);
  const juntado = alta({ cultivo: "Frijol", desde: "2026-08-01", hasta: "2026-12-17", cosecho: true }, FRIJOL); assert.deepEqual([juntado.estado, juntado.fechaCosechaReal], ["cosechada", "2026-12-17"]);
  assert.equal(alta({ cultivo: "Frijol", desde: "2026-11-01", hasta: "2026-12-17", cosecho: false }, FRIJOL).estado, "activa", "se trabajó hace seis días y nadie ha cosechado");
  assert.equal(alta({ cultivo: "Frijol", desde: "2026-06-01", hasta: "2026-09-10", cosecho: false }, FRIJOL).estado, "cosechada", "hace más de tres meses que nadie lo trabaja");
  assert.equal(sigueEnLaTierra({ cultivo: "Ajo", desde: "2026-08-17", hasta: "2027-06-10", cosecho: true }, { hoy: "2027-06-20" }), "", "cosechado en junio ya no sigue");
  assert.equal(sigueEnLaTierra({ cultivo: "Ajo", desde: "2026-08-17", hasta: "2026-11-03", cosecho: true }, { hoy: "2026-12-23" }), "2027-07-31", "limpiar en agosto es del ajo anterior: no cosecha a éste");
});

test("lo_que_la_raya_trae_sembrado_y_no_esta_dado_de_alta_se_ofrece_una_vez", () => {
  const sf1 = { parcelaId: "p2", cultivo: "Ajo", lugar: "SF1", desde: "2026-11-07", hasta: "2026-11-09", dias: 2, siembra: true, cosecho: false }, viejo = { ...sf1, desde: "2026-01-05", hasta: "2026-05-06" };
  const falta = (s) => siembrasQueFaltan([sf1, viejo, { ...sf1, parcelaId: null }], s, { hoy: "2026-12-23" });
  assert.deepEqual(falta([]), [sf1]); assert.deepEqual(falta([{ parcelaId: "p2", cultivoNombre: "Ajo", fechaSiembra: "2026-10-20", fechaCosechaEstimada: "2027-06-01", estado: "activa" }]), [], "ya está, aunque sus fechas sean otras");
  assert.deepEqual(falta([{ parcelaId: "p2", cultivoNombre: "Ajo", fechaSiembra: "2025-10-20", fechaCosechaReal: "2026-05-06", estado: "cosechada" }]), [sf1], "el del ciclo pasado no es éste");
  assert.equal(mismoCiclo({ cultivoNombre: "Frijol", fechaSiembra: "2026-06-01", fechaCosechaReal: "2026-09-01" }, { cultivo: "Frijol", desde: "2026-08-20", hasta: "2026-10-01" }), true);
});

test("lo_que_se_le_trabaja_despues_al_ajo_sin_escribir_el_cultivo_es_del_ajo_y_no_de_otro", () => {
  // La raya escribía «A08 DJ2 AJOS»; la bitácora de diciembre sólo «DESH DJ2». El ajo decía cosechado en noviembre y en esa
  // parcela había un día de frijol: el deshierbe de diciembre se iba al frijol.
  const HOJA = { documento: "raya inventada.xlsx", hoja: "S1" }, r = (renglon, fecha, actividad, cultivoEscrito) => ({ ...HOJA, clase: "raya", renglon, fecha, dia: "LUNES", llave: `r:${renglon}:${fecha}`, actividad, ubicacion: "DJ2", claves: [actividad, "DJ2"], escrito: { actividad: cultivoEscrito ? `${actividad} DJ2 ${cultivoEscrito}` : "DESHIERBAR", ubicacion: "DJ2" }, observacion: cultivoEscrito ? "" : "DESHIERBAR", contraparte: "PERSONA UNO", nombre: "PERSONA UNO", ...(cultivoEscrito ? { cultivoEscrito } : {}), monto: null });
  const pago = (renglon, fecha, monto) => ({ ...HOJA, clase: "raya_pago", renglon, fecha, semana: { desde: fecha, hasta: fecha }, llave: `p:${renglon}`, contraparte: "PERSONA UNO", monto, abono: 0 });
  const ev = (tipo, datos, azar) => nuevoEvento({ tipo, cuando: "2026-12-20T12:00:00-06:00", fecha: "2026-12-20", quien: { id: "u1", rol: "admin" }, azar, datos });
  const d = normalizeData({ parcelas: [{ id: "p1", nombre: "Don José 2", hectareas: 9 }], siembras: [deRaya()], eventos: [
    ev("historico_lote", { docId: "d", documento: HOJA.documento, renglones: [r(5, "2026-11-13", "A08", "AJOS"), pago(5, "2026-11-14", 500), r(7, "2026-11-28", "A14", "FRIJOL"), pago(7, "2026-11-28", 90), r(6, "2026-12-15", "", ""), pago(6, "2026-12-19", 700)] }, 0.1),
    ev("clave_parcela", { clave: "DJ2", tipo: "parcela", parcelaId: "p1" }, 0.2)] });
  const R = ciclosDelRancho(registrosDe(d), { siembras: d.siembras });
  assert.equal(R.ciclos.find(c => c.nombre === "Ajo 2026-2027")?.costo, 1200, JSON.stringify(R.ciclos.map(c => [c.nombre, c.costo])));
  assert.equal(R.ciclos.find(c => c.cultivo === "Frijol")?.costo, 90);
});

test("el_chile_que_se_corta_en_octubre_es_el_mismo_que_se_sembro_y_no_otra_siembra", () => {
  const C = (cultivo, desde, hasta, dias, siembra, cosecho, parcelaId = "p1") => ({ lugar: "L1", cultivo, desde, hasta, dias, siembra, cosecho, parcelaId });
  const chile = C("Chile", "2026-01-23", "2026-08-07", 65, true, false), corte = C("Chile", "2026-10-09", "2026-11-07", 8, false, true);
  assert.deepEqual(juntarTramos([corte, chile]).map(c => [c.desde, c.hasta, c.dias, c.cosecho]), [["2026-01-23", "2026-11-07", 73, true]]); assert.equal(chile.hasta, "2026-08-07", "no toca lo que recibe");
  assert.equal(juntarTramos([chile, { ...corte, siembra: true }]).length, 2, "si se volvió a sembrar, es otra");
  assert.equal(juntarTramos([C("Chile", "2026-01-24", "2026-01-31", 6, false, true), C("Chile", "2026-04-06", "2026-05-08", 5, false, true)]).length, 2, "la cola de la cosecha anterior no se junta con lo de este año");
  assert.equal(juntarTramos([chile, C("Frijol", "2026-08-20", "2026-09-30", 20, true, true), corte]).length, 3, "en medio hubo otro cultivo");
  assert.equal(juntarTramos([C("Ajo", "2026-01-01", "2026-05-20", 40, false, false), C("Ajo", "2026-07-08", "2026-08-01", 9, false, true)]).length, 2, "el ajo va por su temporada");
  const ajo = C("Ajo", "2026-03-17", "2026-04-10", 2, true, false); assert.equal(cabeEnOtro(ajo, [chile, ajo]), chile, "dos días de ajo escritos en medio del chile"); assert.equal(cabeEnOtro(ajo, [{ ...chile, parcelaId: "p2" }, ajo]), null); assert.equal(cabeEnOtro(chile, [chile, ajo]), null);
});

test("el_chile_a_secas_de_la_raya_y_el_chile_mirasol_del_calendario_son_el_mismo_ciclo", () => {
  const c = { cultivo: "Chile", desde: "2026-01-23", hasta: "2026-11-07" }, s = { cultivoNombre: "Chile mirasol", fechaSiembra: "2026-01-23", fechaCosechaReal: "2026-11-07" };
  assert.equal(mismoCiclo(s, c), true); assert.equal(mismoCiclo({ ...s, cultivoNombre: "Frijol" }, c), false); assert.equal(mismoCiclo({ ...s, cultivoNombre: "Chilean" }, c), false);
  assert.equal(naceDeLaRaya({ fechaSiembra: "2026-01-23", deLaRaya: { desde: "2026-01-23" } }), true); assert.equal(naceDeLaRaya({ fechaSiembra: "2026-01-20", deLaRaya: { desde: "2026-01-23" } }), false, "si la corrigieron ya es la de siembra"); assert.equal(naceDeLaRaya(s), false);
});

test("cuanto_lleva_una_siembra_se_dice_por_lo_que_se_sabe_de_su_fecha", () => {
  const hoy = "2026-12-24";
  assert.equal(cuantoLleva({ fechaSiembra: "2026-10-01" }, hoy), "día 84");
  assert.equal(cuantoLleva({ fechaSiembra: "2026-08-12", deLaRaya: { desde: "2026-08-12", hasta: "2026-12-05" } }, hoy), "se trabaja desde el 12 ago 2026", "la raya no dice cuándo se sembró, sino desde cuándo se trabaja");
  assert.equal(cuantoLleva({ fechaSiembra: "2027-01-02" }, hoy), "se siembra el 2 ene 2027", "nunca «día -9»");
  assert.equal(cuantoLleva({}, hoy), "sin fecha de siembra");
});
