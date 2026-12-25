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

import { inventarioDeCosecha } from "./ciclos.js";
// 24 dic: el chile ya había salido por la báscula y Cosechas decía «vendido 0, disponible 5,000»; y dos temporadas se sumaban para el rendimiento.
test("lo_que_salio_por_bascula_ya_no_esta_disponible_y_el_rendimiento_es_de_la_ultima_temporada", () => {
  const cosecha = { unidad: "kg", registros: [{ id: "r1", fecha: "2025-11-01", cantidad: 4000 }, { id: "r2", fecha: "2026-11-01", cantidad: 5000 }], usosSemilla: [{ cantidad: 100 }] };
  const base = { cosecha, parcelaId: "p1", hectareas: 2, temporadas: [{ id: "b", cantidad: 5000, costoPorUnidad: 2 }, { id: "a", cantidad: 4000, costoPorUnidad: 1 }], costoTotal: 9000,
    ingresos: [{ id: "g", parcelaId: "p1", categoria: "venta_cosecha", cosechaCantidad: 300, monto: 5 }, { id: "x", parcelaId: "p1", categoria: "venta_cosecha", cosechaCantidad: 999, monto: 5, cancelado: true }, { id: "y", parcelaId: "p2", categoria: "venta_cosecha", cosechaCantidad: 50, monto: 5 }],
    salidas: [{ id: "s1", parcelaId: "p1", neto: 2000 }, { id: "s2", parcelaId: "p2", neto: 700 }, { id: "s3", parcelaId: "p1", neto: null }], envios: [{ parcelaId: "p1", cantidad: 600 }] };
  const r = inventarioDeCosecha(base); assert.deepEqual([r.total, r.vendido, r.porBascula, r.usadoSemilla, r.enviadoBodega, r.disponible, r.porHa, r.costoPorUnidad], [9000, 2300, 2000, 100, 600, 6000, 2500, 2]);
  const ton = inventarioDeCosecha({ ...base, cosecha: { ...cosecha, unidad: "ton", registros: [{ id: "r", fecha: "2026-11-01", cantidad: 5 }], usosSemilla: [] }, ingresos: [], envios: [] }); assert.deepEqual([ton.vendido, ton.disponible, ton.porAnotar], [2, 3, 0]);
  // Salió más de lo que se anotó: no hay «menos tantos disponibles», falta anotar cosecha.
  const mas = inventarioDeCosecha({ ...base, cosecha: { unidad: "kg", registros: [{ id: "r", fecha: "2026-11-01", cantidad: 1500 }] }, ingresos: [], envios: [] }); assert.deepEqual([mas.disponible, mas.porAnotar], [0, 500]);
  const cajas = inventarioDeCosecha({ ...base, cosecha: { unidad: "cajas", registros: [{ id: "r", fecha: "2026-11-01", cantidad: 10 }] }, ingresos: [], envios: [] }); assert.deepEqual([cajas.vendido, cajas.porBascula, cajas.kgSinConvertir], [0, 0, 2000], "kilos y cajas no se restan");
});

// EL CALENDARIO, MES POR MES (25 dic). Enseñaba un solo cultivo por mes: el mes en que se levantaba el ajo y se sembraba el maíz sólo salía el ajo, y lo
// sembrado después del día 28 no salía ese mes.
import { siembrasDelMes } from "./ciclos.js";
test("el_mes_en_que_un_cultivo_se_acaba_y_otro_empieza_trae_los_dos_y_en_su_orden", () => {
  const maiz = { id: "m", parcelaId: "p1", cultivoNombre: "Maíz", fechaSiembra: "2026-05-29", fechaCosechaReal: "2026-09-26" }, ajo = { id: "a", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-12-31", fechaCosechaReal: "2026-05-16" };
  const S = [maiz, ajo, { id: "x", parcelaId: "p1", cultivoNombre: "Chile", fechaSiembra: "2026-05-01", fechaCosechaEstimada: "2026-10-01", estado: "cancelada" }, { id: "o", parcelaId: "p2", cultivoNombre: "Frijol", fechaSiembra: "2026-05-10" }], de = (a, m) => siembrasDelMes(S, "p1", a, m).map(s => s.id).join("");
  assert.deepEqual([de(2025, 11), de(2025, 12), de(2026, 1), de(2026, 5), de(2026, 6), de(2026, 9), de(2026, 10)], ["", "a", "a", "am", "m", "m", ""], "lo que entra el último día del mes también es de ese mes; lo cancelado, no");
  assert.deepEqual([siembrasDelMes(S, "p2", 2026, 4).length, siembrasDelMes(S, "p2", 2027, 2).length], [0, 1], "sin fecha de cosecha, sigue");
});
