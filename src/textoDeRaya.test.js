import { test } from "node:test";
import assert from "node:assert/strict";
import { actividadDeTexto, ausenciaDeTexto, cultivoEnTexto, lugarEnTexto } from "./textoDeRaya.js";
import { claveDelDia, nombreDelDia } from "./costoRaya.js";
import { momentoDe } from "./cicloAgricola.js";
import { apartadoDe, APARTADOS } from "./ciclosDelRancho.js";

const catalogo = new Map([
  ["RA51", { clase: "ubicacion", significado: "Rancho 51" }], ["DJ3", { clase: "ubicacion", significado: "Don José 3" }],
  ["NARANJO", { clase: "ubicacion", significado: "Naranjo" }], ["NA1", { clase: "ubicacion", significado: "Naranjo 1" }], ["NA2", { clase: "ubicacion", significado: "Naranjo 2" }],
  ["GU1", { clase: "ubicacion", significado: "Güero 1" }], ["TM", { clase: "cultivo", significado: "Tomatillo Morado" }], ["A01", { clase: "actividad", significado: "Rastreo" }],
]);

test("aflojar_frijol_en_el_51_dice_actividad_cultivo_y_lugar_aunque_no_traiga_clave", () => {
  assert.equal(actividadDeTexto("AFLOJA FRIJOL RA51").nombre, "Aflojar");
  assert.equal(cultivoEnTexto("AFLOJA FRIJOL RA51"), "Frijol");
  assert.equal(lugarEnTexto("AFLOJA FRIJOL RA51", catalogo), "RA51");
  assert.equal(momentoDe({ tipo: "Aflojar" }).momento, "cosecha");
});

test("go1_es_reparar_y_lo_que_sigue_es_la_maquina", () => {
  for (const t of ["GO1 TRAC ALTO", "G01 TRACTOR AZUL", "GO1 SUBURBAN"]) { const a = actividadDeTexto(t); assert.equal(a.nombre, "Arreglar maquinaria", t); assert.equal(a.clase, "general"); assert.equal(a.que, "mantenimiento"); }
  assert.equal(actividadDeTexto("GO1 TRAC ALTO CON CAVINA").maquina, "Trac alto con cabina");
  assert.equal(actividadDeTexto("ARREGLA CINTILLA")?.clase === "general", false, "arreglar la cintilla es del campo, no mantenimiento");
});

test("las_ausencias_escritas_de_cualquier_forma_tienen_un_solo_nombre", () => {
  for (const t of ["INCAPASITADO", "ICAPACITADO", "INCAPASITADA"]) assert.equal(ausenciaDeTexto(t), "Incapacidad", t);
  for (const t of ["VACASIONES", "VACASINES", "vacaciones", "De vacaciones"]) assert.equal(ausenciaDeTexto(t), "Vacaciones", t);
  for (const t of ["DIA 1 DEL AÑO", "Día primero"]) assert.equal(ausenciaDeTexto(t), "Día festivo", t);
});

test("aparta_chiles_es_seleccionar_los_chiles_postcosecha", () => {
  assert.equal(actividadDeTexto("APARTA CHILES").nombre, "Seleccionar", "el nombre no lleva el cultivo: el chile va en su campo");
  assert.equal(cultivoEnTexto("APARTA CHILES"), "Chile");
  assert.equal(momentoDe({ tipo: "Seleccionar" }).momento, "postcosecha");
});

test("el_lugar_se_lee_pegado_cortado_o_con_su_numero_aparte", () => {
  assert.equal(lugarEnTexto("ACARREA AJOSDJ3", catalogo), "DJ3");
  assert.equal(lugarEnTexto("ECHAN TIERRA NARAN 1", catalogo), "NA1");
  assert.equal(lugarEnTexto("SACA ESTAC NARANJO 2", catalogo), "NA2");
  assert.equal(lugarEnTexto("QUITA HILO NARANJO", catalogo), "NARANJO");
  assert.equal(cultivoEnTexto("ACARREA T/M NARANJO2", catalogo), "Tomatillo Morado", "T/M es lo que se dijo en Claves de las rayas");
  assert.equal(cultivoEnTexto("ECHA TIERRA GU1 CH"), "Chile");
  assert.equal(cultivoEnTexto("LLEVA PINTOS"), "Frijol");
});

test("un_numero_que_no_va_primero_no_es_una_clave_sin_su_a", () => {
  const d = { fecha: "2026-03-02", actividad: "", escrito: { actividad: "ECHAN TIERRA NARAN 1" } };
  const semana = [d, { fecha: "2026-03-03", actividad: "A01" }];
  assert.equal(claveDelDia(d, semana, catalogo).clave, "", "NARAN 1 es Naranjo 1, no Rastreo");
  assert.equal(nombreDelDia(d, claveDelDia(d, semana, catalogo), catalogo), "Echar tierra");
});

test("lo_que_no_es_de_un_ciclo_dice_por_que", () => {
  assert.equal(APARTADOS[apartadoDe({ tipo: "costo", general: true, generalQue: "mantenimiento" })], "Mantenimiento y reparaciones");
  assert.equal(apartadoDe({ tipo: "costo", ausencia: "Vacaciones" }), "ausencia");
  assert.equal(apartadoDe({ tipo: "costo", sinDias: true }), "personal");
  assert.equal(apartadoDe({ tipo: "costo", parcelaId: "p1" }), "parcela");
});

import { cultivoParecido } from "./textoDeRaya.js";
test("un_cultivo_mal_escrito_se_lee_si_la_diferencia_es_una_letra", () => {
  for (const [t, c] of [["AAJOS", "Ajo"], ["ACHILES", "Chile"], ["FRUJOL", "Frijol"], ["FREIJOL", "Frijol"], ["T(M", "Tomatillo"], ["2TM", "Tomatillo"], ["LLEVA FRIJO A AGUAS", "Frijol"]]) assert.equal(cultivoParecido(t), c, t);
  for (const t of ["N/B", "AOS", "GE"]) assert.equal(cultivoParecido(t), "", `${t}: lo corto no se adivina`);
});

test("chofer_escrito_de_cualquier_forma_es_trabajo_general", () => {
  for (const t of ["CHOFER", "CHOFRR", "COFER", "CHFER"]) assert.equal(actividadDeTexto(t)?.nombre, "Chofer", t);
  assert.equal(actividadDeTexto("FUE POR DIEESEL")?.nombre, "Traer insumos");
});
