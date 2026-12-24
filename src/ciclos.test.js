// El cultivo de una parcela depende de la fecha: lo que el Excel de rayas no podía hacer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cultivoEn, partesDe, parteDe, siembrasEn } from "./ciclos.js";

const S = [
  { id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2024-10-01", fechaCosechaReal: "2025-05-20", estado: "finalizada" },
  { id: "s2", parcelaId: "p1", cultivoNombre: "Maíz", fechaSiembra: "2025-06-10", fechaCosechaEstimada: "2025-11-30", estado: "activa" },
  { id: "s3", parcelaId: "p2", cultivoNombre: "Chile", variedadNombre: "Mirasol", fechaSiembra: "2025-03-01", fechaCosechaEstimada: "2025-10-30", superficie: 3, estado: "activa" },
  { id: "s4", parcelaId: "p2", cultivoNombre: "Chile", variedadNombre: "Árbol", fechaSiembra: "2025-03-15", fechaCosechaEstimada: "2025-10-30", superficie: 1, estado: "activa" },
  { id: "s5", parcelaId: "p3", cultivoNombre: "Frijol", fechaSiembra: "2025-07-01", fechaCosechaEstimada: "2025-10-15", estado: "cancelada" },
];
const costo = (monto, parcelaId, fecha, mas = {}) => ({ tipo: "costo", monto, parcelaId, fecha, ...mas });

test("el_cultivo_de_una_parcela_es_el_del_ciclo_de_esa_fecha_no_una_etiqueta_fija", () => {
  assert.equal(cultivoEn(S, "p1", "2024-12-01").cultivo, "Ajo"); assert.equal(cultivoEn(S, "p1", "2025-08-01").cultivo, "Maíz");
  assert.equal(cultivoEn(S, "p1", "2025-05-30").estado, "sin_ciclo", "entre un ciclo y otro no hay cultivo: no se supone el anterior ni el siguiente");
  assert.equal(cultivoEn(S, "p9", "2025-01-01").estado, "sin_ciclo");
});

test("un_ciclo_terminado_sigue_contando_en_sus_fechas_y_uno_cancelado_no", () => {
  assert.deepEqual(siembrasEn(S, "p1", "2025-01-15").map(s => s.id), ["s1"], "el ajo ya se cosechó, pero enero fue de ajo");
  assert.equal(cultivoEn(S, "p3", "2025-08-01").estado, "sin_ciclo");
});

test("una_parcela_que_cambio_de_cultivo_no_le_carga_lo_viejo_al_nuevo", () => {
  assert.deepEqual(["2024-11-05", "2025-07-01"].map(f => cultivoEn(S, "p1", f).cultivo), ["Ajo", "Maíz"]);
  assert.equal(cultivoEn(S, "p1", "2025-06-01").estado, "sin_ciclo", "lo del 1 de junio no es de ningún ciclo: queda aparte");
});

test("dos_ciclos_a_la_vez_reparten_el_costo_y_no_lo_duplican", () => {
  assert.deepEqual(partesDe({ parcelaId: "p2", fecha: "2025-04-01" }, S).map(p => [p.siembra.id, p.parte]), [["s3", 0.75], ["s4", 0.25]]);
  assert.equal(parteDe({ parcelaId: "p2", fecha: "2025-03-05" }, "s3", S), 1, "antes de que empezara el otro, todo es del primero");
  assert.equal(parteDe({ parcelaId: "p2", fecha: "2025-04-01", siembraId: "s4" }, "s4", S), 1, "si la persona dijo de cuál ciclo es, se respeta");
});

import { cosechaPorTemporada as cosechaPorTemporada_t } from "./ciclos.js";
// Defecto 39: el costo por kilo de Cosechas juntaba todas las temporadas de la parcela.
test("el_costo_por_kilo_de_una_cosecha_es_el_de_su_temporada_no_el_de_todas", () => {
  const siembras = [{ id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-09-01", fechaCosechaReal: "2026-05-15" },
    { id: "s2", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2026-09-01", fechaCosechaEstimada: "2027-05-15" },
    { id: "s3", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2024-09-01", estado: "cancelada" }];
  const cosecha = { registros: [{ fecha: "2026-05-10", cantidad: 1000 }, { fecha: "2026-05-12", cantidad: 500, cancelado: { motivo: "x" } }, { fecha: "2026-11-20", cantidad: 200, siembraId: "s2" }], ajustes: [{ fecha: "2026-05-14", delta: -100 }] };
  const costos = { "2025-09-01|2026-05-15": 45000, "2026-09-01|2026-11-21": 30000 };
  const t = cosechaPorTemporada_t({ cosecha, siembras, parcelaId: "p1", hoy: "2026-11-21", costoEntre: (a, b) => costos[`${a}|${b}`] });
  assert.equal(t.length, 2, "la cancelada no cuenta");
  assert.deepEqual(t.map(x => [x.id, x.cantidad, x.costo, x.costoPorUnidad]), [["s2", 200, 30000, 150], ["s1", 900, 45000, 50]], "cada temporada con su costo entre su cosecha (lo cancelado no cuenta; el ajuste de su fecha sí)");
  assert.equal(t[0].cerrada, false); assert.equal(t[1].cerrada, true);
});

// 24 dic: el chile vendido de una parcela que ya descansa se guardaba como venta del cultivo «En descanso», y el ciclo del chile no tenía su venta.
import { cultivoDeLaCosecha } from "./ciclos.js";
test("lo_vendido_de_una_parcela_que_ya_descansa_es_del_ultimo_cultivo_que_tuvo_no_de_en_descanso", () => {
  const data = { parcelas: [{ id: "p1", cultivo: "En descanso" }, { id: "p2", cultivo: "Alfalfa" }, { id: "p3", cultivo: "En descanso" }], siembras: [
    { id: "a", parcelaId: "p1", cultivoNombre: "Chile mirasol", fechaSiembra: "2026-04-01", fechaCosechaReal: "2026-10-30", estado: "cosechada" }, { id: "b", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", fechaCosechaReal: "2026-03-10", estado: "cosechada" }, { id: "x", parcelaId: "p1", cultivoNombre: "Trigo", fechaSiembra: "2026-05-01", estado: "cancelada" }] };
  const de = (pid, f) => cultivoDeLaCosecha(data, pid, f); assert.deepEqual([de("p1", "2026-07-01"), de("p1", "2026-11-20"), de("p1", "2026-03-20")], ["Chile mirasol", "Chile mirasol", "Ajo"]);
  assert.equal(de("p1", "2027-06-01"), "", "medio año después ya no se sabe: no se inventa"); assert.deepEqual([de("p2", "2026-11-20"), de("p3", "2026-11-20"), de("", "2026-11-20"), de("no-existe", "2026-11-20")], ["Alfalfa", "", "", ""]);
  // Con dos a la vez, lo que se vende es del que ya estaba: el otro apenas empieza.
  assert.equal(cultivoDeLaCosecha({ parcelas: [], siembras: [{ id: "1", parcelaId: "p1", cultivoNombre: "Alfalfa", fechaSiembra: "2026-09-01" }, { id: "2", parcelaId: "p1", cultivoNombre: "Frijol", fechaSiembra: "2026-06-01", fechaCosechaReal: "2026-10-10" }] }, "p1", "2026-10-01"), "Frijol");
});
