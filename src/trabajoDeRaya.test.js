// DÓNDE TRABAJÓ LO QUE LA RAYA NO DICE (src/trabajoDeRaya.js; Luis, 24 dic: «¿qué es lo que dice cuadrilla?»). Datos inventados.
// Lo que se cuida: que decirlo mueva el costo a su cultivo sin cambiar un peso, que nunca pise lo que la hoja sí dice, y que se
// pueda corregir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { costoDeLaRaya } from "./costoRaya.js";
import { catalogoDeClaves } from "./claves.js";
import { normalizeData } from "./normalizar.js";
import { nuevoEvento, cancelarEvento } from "./eventos.js";
import { sumarDinero } from "./calculos.js";
import { decirTrabajoDeRaya, trabajosDichos, trabajoDichoDe, porDecirTrabajo, loMasHechoEsaSemana, destinoDicho, T_TRABAJO_RAYA } from "./trabajoDeRaya.js";
import { mismoCultivo } from "./cultivos.js";

const D = "bitacora inventada.xlsx", SEM = { desde: "2026-11-16", hasta: "2026-11-21" }, QUIEN = { id: "u1", nombre: "Luis de Prueba", rol: "admin" }, AHORA = "2026-12-24T18:00:00.000Z", HOY = "2026-12-24";
const dia = (renglon, fecha, escrito, contraparte = "x", mas = {}) => { const p = escrito.split(" "), act = /^A\d\d$/.test(p[0]) ? p[0] : null; return { clase: "raya", documento: D, hoja: "N", renglon, fecha, contraparte, semana: SEM, actividad: act, claves: act ? [act, p[1]].filter(Boolean) : [], escrito: { actividad: escrito, ubicacion: act ? p[1] || "" : "" }, cultivoEscrito: act ? p.slice(2).join(" ") : "", observacion: act ? "" : escrito, ...mas }; };
const pago = (renglon, monto, contraparte, mas = {}) => ({ clase: "raya_pago", documento: D, hoja: "N", renglon, contraparte, monto, semana: SEM, fecha: SEM.hasta, llave: `p:${renglon}`, ...mas });
const RAYA = [
  pago(40, 6300, "Cuadrilla Las de prueba"), dia(40, "2026-11-16", "CUADRILLA 10X350", "Cuadrilla Las de prueba"), dia(40, "2026-11-17", "CUADRILLA 8X350", "Cuadrilla Las de prueba"),
  pago(41, 350, "Cuadrilla Las de prueba · supervisor"), dia(41, "2026-11-16", "SUPERVISAR CUADRILLA 1X350", "Cuadrilla Las de prueba · supervisor"),
  pago(5, 2000, "PERSONA UNO"), dia(5, "2026-11-16", "A16 RA4", "PERSONA UNO"), dia(5, "2026-11-17", "A16 RA4", "PERSONA UNO"),
  pago(9, 1000, "PERSONA CINCO"), dia(9, "2026-11-18", "DESHIERBA", "PERSONA CINCO"),
  pago(6, 900, "PERSONA DOS"), pago(7, 700, "PERSONA TRES"), pago(8, 800, "PERSONA CUATRO"), dia(8, "2026-11-16", "VACACIONES", "PERSONA CUATRO") ];
const PARCELAS = [{ id: "p4", nombre: "Rancho 4" }, { id: "p1", nombre: "Don José 1" }], LIGAS = new Map([["RA4", { clave: "RA4", tipo: "parcela", parcelaId: "p4" }]]);
const costo = (eventos = []) => { const t = trabajosDichos(eventos); return costoDeLaRaya({ historico: RAYA, catalogo: catalogoDeClaves([]), ligas: LIGAS, parcelas: PARCELAS, trabajoDicho: (n, f, sinDias) => trabajoDichoDe(t, n, f, sinDias) }); };
const di = (mas, n = 0) => decirTrabajoDeRaya({ nombre: "Cuadrilla Las de prueba", desde: "2026-11-16", hasta: "2026-11-21", actividad: "Juntar", donde: "parcela", parcelaId: "p1", cultivo: "Frijol", quien: QUIEN, cuando: `2026-12-24T18:00:0${n}.000Z`, fecha: HOY, ...mas });
const de = (c, nombre) => c.actividades.filter(a => a.trabajadorNombre === nombre).map(a => [a.fecha, a.tipo, a.parcelaId, a.esBodega ? a.cultivoBodega : a.cultivo || "", a.costoTotal]);

test("decir_donde_anduvo_una_cuadrilla_lleva_su_costo_ahi_con_su_supervisor_y_sin_cambiar_un_peso", () => {
  const antes = costo(), r = di(); assert.equal(r.ok, true, r.dice); const c = costo([r.evento]);
  assert.deepEqual(de(antes, "Cuadrilla Las de prueba"), [["2026-11-16", "Cuadrilla", null, "", 3500], ["2026-11-17", "Cuadrilla", null, "", 2800]]);
  assert.deepEqual(de(c, "Cuadrilla Las de prueba"), [["2026-11-16", "Juntar", "p1", "Frijol", 3500], ["2026-11-17", "Juntar", "p1", "Frijol", 2800]]);
  const [s] = de(c, "Cuadrilla Las de prueba · supervisor"); assert.deepEqual([s[2], s[3], s[4]], ["p1", "Frijol", 350], "quien la supervisó va con ella"); assert.notEqual(s[1], "Juntar", "pero él no juntó: sigue siendo supervisar");
  assert.equal(c.total, antes.total); assert.equal(sumarDinero(c.actividades.map(a => a.costoTotal)), sumarDinero(antes.actividades.map(a => a.costoTotal))); assert.equal(sumarDinero(antes.pendiente, -c.pendiente), 6300);
  const [a] = c.actividades.filter(x => x.trabajadorNombre === "Cuadrilla Las de prueba"); assert.equal(a._deRaya.porque, undefined); assert.deepEqual([a._deRaya.dicho.quien, a._deRaya.escrito], ["Luis de Prueba", "CUADRILLA 10X350"], "dice quién lo dijo, y lo escrito en la hoja se queda");
  assert.deepEqual(new Set(c.actividades.map(x => x.id)), new Set(antes.actividades.map(x => x.id)));
});
test("lo_que_la_hoja_si_dice_nunca_se_pisa", () => {
  const c = costo([di({ nombre: "PERSONA UNO", actividad: "Riego" }).evento, di({ nombre: "PERSONA CINCO", actividad: "Riego" }, 1).evento, di({ nombre: "PERSONA CUATRO" }, 2).evento]);
  assert.deepEqual(de(costo(), "PERSONA UNO").map(x => x[2]), ["p4", "p4"]); assert.deepEqual(de(c, "PERSONA UNO"), de(costo(), "PERSONA UNO"), "dice Rancho 4 y ahí se queda");
  assert.deepEqual(de(c, "PERSONA CINCO").map(x => x.slice(1, 4)), [["Deshierbe", "p1", "Frijol"]], "la hoja sí decía qué hizo: sólo se le pone dónde"); assert.deepEqual(de(c, "PERSONA CUATRO"), de(costo(), "PERSONA CUATRO"), "unas vacaciones no son trabajo en una parcela");
});
test("un_lugar_escrito_que_nadie_ha_dicho_que_parcela_es_se_contesta_alla_y_no_aqui", () => {
  const raya = [pago(5, 1000, "PERSONA UNO"), dia(5, "2026-11-16", "A16 DJ7", "PERSONA UNO")], c = (evs) => { const t = trabajosDichos(evs); return costoDeLaRaya({ historico: raya, catalogo: catalogoDeClaves([]), ligas: LIGAS, parcelas: PARCELAS, trabajoDicho: (n, f, s) => trabajoDichoDe(t, n, f, s) }); };
  assert.match(c([]).actividades[0]._deRaya.porque, /qué parcela es «DJ7»/); assert.deepEqual(porDecirTrabajo(c([]).actividades), []); assert.equal(c([di({ nombre: "PERSONA UNO" }).evento]).actividades[0].parcelaId, null, "la hoja sí dice dónde: falta ligar DJ7");
});
// «A08 SFT AJO 20X350»: el lugar no se entiende y el cultivo sí está escrito. Decía «dice Ajo» y aun así quedaba sin cultivo.
test("si_la_hoja_escribio_el_cultivo_y_no_el_lugar_el_costo_va_a_ese_cultivo_sin_preguntar", () => {
  const raya = [pago(5, 1000, "PERSONA UNO"), dia(5, "2026-11-16", "A08", "PERSONA UNO", { cultivoEscrito: "AJO" })], c = costoDeLaRaya({ historico: raya, catalogo: catalogoDeClaves([]), ligas: LIGAS, parcelas: PARCELAS });
  assert.deepEqual([c.actividades[0].cultivo, c.actividades[0].parcelaId], ["Ajo", null]); assert.match(c.actividades[0]._deRaya.porque, /no dice en qué lugar; dice Ajo/); assert.deepEqual(porDecirTrabajo(c.actividades), []);
});
test("a_los_que_cobraron_sin_dias_escritos_se_les_dice_de_una_vez_y_a_nadie_mas", () => {
  const c = costo([di({ nombre: "", donde: "bodega", parcelaId: "", cultivo: "Chile", actividad: "Seleccionar" }).evento]);
  assert.deepEqual([...de(c, "PERSONA DOS"), ...de(c, "PERSONA TRES")], [["2026-11-21", "Seleccionar", null, "Chile", 900], ["2026-11-21", "Seleccionar", null, "Chile", 700]]);
  assert.deepEqual(de(c, "Cuadrilla Las de prueba"), de(costo(), "Cuadrilla Las de prueba"), "la cuadrilla sí trae sus días: se dice aparte");
  const uno = costo([di({ nombre: "", donde: "general", parcelaId: "", cultivo: "", actividad: "" }).evento, di({ nombre: "PERSONA TRES" }, 1).evento]); assert.deepEqual([de(uno, "PERSONA DOS")[0][3], de(uno, "PERSONA TRES")[0][2]], ["__general__", "p1"], "lo dicho de una persona manda sobre lo dicho de todos");
});
test("vale_lo_ultimo_que_se_dijo_y_cancelarlo_lo_regresa_a_como_estaba", () => {
  const a = di().evento, b = di({ donde: "cultivo", parcelaId: "", cultivo: "Ajo", actividad: "Sembrar" }, 1).evento; assert.deepEqual(de(costo([b, a]), "Cuadrilla Las de prueba")[0].slice(1, 4), ["Sembrar", null, "Ajo"]);
  const fuera = [a, b].map(e => cancelarEvento(e, { motivo: "No era", quien: QUIEN, cuando: AHORA }).evento); assert.deepEqual(costo(fuera).actividades, costo().actividades);
  assert.deepEqual(de(costo([di({ hasta: "2026-11-16" }).evento]), "Cuadrilla Las de prueba").map(x => x[2]), ["p1", null], "sólo los días que se dijeron");
});
// Lo escrito manda (Luis, 19 dic), y lo que una persona dice aquí es como si estuviera escrito: la regla «el hilo y las estacas son de los
// tomates» es para cuando nadie dijo nada (24 dic: se dijo chile y el costo se iba al jitomate).
test("el_cultivo_que_se_dijo_manda_sobre_la_regla_del_hilo_y_las_estacas", () => {
  for (const actividad of ["Sacar estacas", "Poner hilo"]) for (const donde of [{ donde: "cultivo", parcelaId: "" }, { donde: "parcela", parcelaId: "p1" }]) assert.deepEqual(de(costo([di({ actividad, cultivo: "Chile mirasol", ...donde }).evento]), "Cuadrilla Las de prueba").map(x => x[3]), ["Chile mirasol", "Chile mirasol"], `${actividad} ${donde.donde}`);
  assert.equal(de(costo([di({ actividad: "Sacar estacas", donde: "parcela", parcelaId: "p1", cultivo: "" }).evento]), "Cuadrilla Las de prueba")[0][3], "Jitomate", "si no se dijo de qué cultivo, sigue la regla");
});
test("decir_que_fue_general_no_le_quita_el_cultivo_a_los_dias_que_si_lo_traen_escrito", () => {
  const raya = [pago(5, 1000, "PERSONA UNO"), dia(5, "2026-11-16", "A08", "PERSONA UNO", { cultivoEscrito: "AJO" }), dia(5, "2026-11-17", "ARREGLAR", "PERSONA UNO")], t = trabajosDichos([di({ nombre: "PERSONA UNO", donde: "general", parcelaId: "", cultivo: "", actividad: "" }).evento]);
  const c = costoDeLaRaya({ historico: raya, catalogo: catalogoDeClaves([]), ligas: LIGAS, parcelas: PARCELAS, trabajoDicho: (n, f, sinDias) => trabajoDichoDe(t, n, f, sinDias) }); assert.deepEqual(de(c, "PERSONA UNO").map(x => [x[0], x[3]]), [["2026-11-16", "Ajo"], ["2026-11-17", "__general__"]]);
});
test("si_el_dia_trae_escrito_otro_cultivo_no_se_le_pone_la_parcela_que_se_dijo_para_el_otro", () => {
  // «Anduvo en Don José 1, en el tomatillo»: el día que la hoja dice AJO no fue ahí.
  const raya = [pago(5, 1000, "PERSONA UNO"), dia(5, "2026-11-16", "A08", "PERSONA UNO", { cultivoEscrito: "AJO" }), dia(5, "2026-11-17", "DESHIERBA", "PERSONA UNO")], c = (mas) => { const t = trabajosDichos([di({ nombre: "PERSONA UNO", actividad: "", ...mas }).evento]); return de(costoDeLaRaya({ historico: raya, catalogo: catalogoDeClaves([]), ligas: LIGAS, parcelas: PARCELAS, trabajoDicho: (n, f, sinDias) => trabajoDichoDe(t, n, f, sinDias) }), "PERSONA UNO").map(x => x.slice(2, 4)); };
  assert.deepEqual(c({ cultivo: "Tomatillo" }), [[null, "Ajo"], ["p1", "Tomatillo"]]); assert.deepEqual(c({ cultivo: "" })[0], ["p1", "Ajo"], "si sólo se dijo la parcela, sí es ahí");
});
// La raya escribe «CHILES» y el catálogo de la app dice Chile mirasol: es el mismo. Se tomaba por otro cultivo y ese día se quedaba sin parcela.
test("chiles_en_la_hoja_y_chile_mirasol_en_el_catalogo_son_el_mismo_cultivo", () => {
  const x = { donde: "parcela", parcelaId: "p1", cultivo: "Chile mirasol" }; for (const escrito of ["Chile", "CHILES", "Chile mirasol"]) assert.deepEqual(destinoDicho(x, escrito), { parcelaId: "p1", cultivo: "Chile mirasol" }, escrito);
  assert.deepEqual(destinoDicho({ ...x, cultivo: "Chile" }, "Chile mirasol"), { parcelaId: "p1", cultivo: "Chile mirasol" }, "vale el más preciso, lo haya dicho quien lo haya dicho"); assert.deepEqual(destinoDicho({ donde: "cultivo", cultivo: "Chile mirasol" }, "Chile"), { parcelaId: null, cultivo: "Chile mirasol" });
  for (const otro of ["Ajo", "Chile ancho", "Tomatillo"]) assert.deepEqual(destinoDicho(x, otro), { parcelaId: null, cultivo: otro }, `${otro} sí es otro`); assert.equal(mismoCultivo("Jitomate", "Tomatillo"), false); assert.equal(mismoCultivo("Maíz", "Maíz amarillo"), true); assert.equal(mismoCultivo("", "Ajo"), false);
});
test("dos_cosas_dichas_en_el_mismo_instante_dan_lo_mismo_en_todos_los_telefonos", () => {
  const a = di().evento, b = di({ donde: "cultivo", parcelaId: "", cultivo: "Ajo", desde: "2026-11-17" }).evento; assert.equal(a.cuando, b.cuando); assert.deepEqual(de(costo([a, b]), "Cuadrilla Las de prueba"), de(costo([b, a]), "Cuadrilla Las de prueba"));
});
test("no_se_guarda_a_medias_y_dice_que_falta", () => {
  assert.match(di({ parcelaId: "" }).dice, /qué parcela/); assert.match(di({ donde: "cultivo", cultivo: "" }).dice, /qué cultivo/); assert.match(di({ donde: "" }).dice, /dónde/); assert.match(di({ hasta: "2026-11-01" }).dice, /fechas/); assert.match(di({ desde: "" }).dice, /fechas/); assert.match(di({ quien: null }).dice, /quién/);
  assert.equal(di().evento.tipo, T_TRABAJO_RAYA);
});
test("lo_que_falta_por_decir_sale_junto_por_quien_y_semana_con_lo_que_dice_la_hoja", () => {
  const p = porDecirTrabajo(costo().actividades), por = Object.fromEntries(p.map(x => [x.nombre || "sin días", x]));
  assert.deepEqual(p.map(x => [x.nombre, x.monto]), [["Cuadrilla Las de prueba", 6300], ["", 1600], ["PERSONA CINCO", 1000]], "de más a menos; las vacaciones no salen");
  assert.deepEqual([por["Cuadrilla Las de prueba"].aparte, por["Cuadrilla Las de prueba"].desde, por["Cuadrilla Las de prueba"].hasta, por["Cuadrilla Las de prueba"].escrito], [350, "2026-11-16", "2026-11-17", ["CUADRILLA 10X350", "CUADRILLA 8X350"]]);
  assert.deepEqual([por["sin días"].personas, por["sin días"].semana], [["PERSONA DOS", "PERSONA TRES"], SEM]); assert.equal(por["PERSONA CINCO"].actividad, "Deshierbe", "de ésa sólo falta el lugar");
  assert.deepEqual(porDecirTrabajo(costo([di().evento]).actividades).map(x => x.nombre), ["", "PERSONA CINCO"], "lo ya dicho no se vuelve a preguntar");
});
test("propone_lo_que_mas_se_hizo_esa_semana_y_dice_cuanto_fue", () => {
  const m = loMasHechoEsaSemana(costo().actividades, SEM); assert.deepEqual([m.parcelaId, m.dias, m.de], ["p4", 2, 2], "sólo cuenta lo que sí dice dónde fue"); assert.equal(loMasHechoEsaSemana(costo().actividades, { desde: "2026-01-01", hasta: "2026-01-07" }), null);
  // De quien sí dice qué hizo («RIEGO») y no dónde, lo que sirve es dónde se hizo ESO esa semana, no lo que hicieron los demás.
  const mas = [["Riego", "p1"], ["Riego", "p1"], ["Deshierbe", "p4"], ["Deshierbe", "p4"], ["Deshierbe", "p4"]].map(([tipo, parcelaId]) => ({ tipo, parcelaId, fecha: "2026-11-17", trabajadorNombre: "X", _deRaya: {} }));
  const r = loMasHechoEsaSemana(mas, SEM, "Riego"); assert.deepEqual([r.actividad, r.parcelaId, r.dias, r.de], ["Riego", "p1", 2, 2]); assert.equal(loMasHechoEsaSemana(mas, SEM, "Fumigar"), null); assert.equal(loMasHechoEsaSemana(mas, SEM).actividad, "Deshierbe");
});
test("en_la_app_completa_el_costo_llega_a_su_cultivo_y_el_total_del_rancho_no_cambia", () => {
  const lote = nuevoEvento({ tipo: "historico_lote", cuando: "2026-12-01T18:00:00.000Z", fecha: "2026-12-01", quien: QUIEN, azar: 0.1, datos: { docId: "d1", documento: D, renglones: RAYA } }), base = { parcelas: PARCELAS, eventos: [lote] };
  const S = (d, f = () => true) => sumarDinero(d.actividadesContables.filter(f).map(a => a.costoTotal)), a = normalizeData(structuredClone(base)), b = normalizeData(structuredClone({ ...base, eventos: [lote, di().evento] }));
  assert.ok(S(a) > 0); assert.equal(S(a), S(b)); assert.equal(S(b, x => x.parcelaId === "p1"), 6650);
});
