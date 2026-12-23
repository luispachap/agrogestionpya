import { test } from "node:test";
import assert from "node:assert/strict";
import { analisisDelRancho, compararCiclos, parcelasCaras, presupuestoDe, renglonDeSalida } from "./analisis.js";
import { registrosDe, renglonesConCiclo } from "./ciclosDelRancho.js";

// Datos inventados: dos parcelas de ajo en dos ciclos.
const siembras = [
  { id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", superficie: 4 },
  { id: "s2", parcelaId: "p2", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", superficie: 2 },
  { id: "s3", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2026-10-01", superficie: 5 },
];
const act = (id, fecha, tipo, parcelaId, mo, ins = 0) => ({ id, fecha, tipo, parcelaId, costoMO: mo, costoInsumos: ins });
const data = { actividadesContables: [
  act("1", "2026-01-10", "Riego", "p1", 4000), act("2", "2026-01-11", "Riego", "p2", 4000), act("3", "2026-02-10", "Deshierbe", "p1", 2000, 2000),
  act("4", "2026-11-10", "Riego", "p1", 8000), act("5", "2026-11-12", "Deshierbe", "p1", 4000),
] };
const nombreParcela = (id) => ({ p1: "Uno", p2: "Dos" })[id];
const armar = (salidas = []) => {
  const rs = renglonesConCiclo(registrosDe(data), { siembras });
  const rsS = renglonesConCiclo(salidas.map(renglonDeSalida), { siembras });
  return analisisDelRancho(rs, { siembras, parcelas: [], salidas, renglonesDeSalidas: rsS, nombreParcela });
};

test("el_costo_por_hectarea_sale_de_la_superficie_de_la_siembra_y_suma_lo_mismo_que_los_reportes", () => {
  const a = armar(), c = a.ciclos.find(x => x.nombre === "Ajo 2025-2026");
  assert.equal(c.costo, 12000); assert.equal(c.ha, 6); assert.equal(c.porHa, 2000);
  assert.equal(c.conceptos.insumos, 2000); assert.equal(c.conceptosHa.manoDeObra, 1666.67);
  const uno = c.parcelas.find(p => p.nombre === "Uno"), dos = c.parcelas.find(p => p.nombre === "Dos");
  assert.equal(uno.porHa, 2000); assert.equal(dos.porHa, 2000);
});

test("sin_hectareas_no_se_inventa_un_costo_por_hectarea_y_se_dice_cual_falta", () => {
  const rs = renglonesConCiclo(registrosDe(data), { siembras: siembras.map(s => s.id === "s2" ? { ...s, superficie: 0 } : s) });
  const c = analisisDelRancho(rs, { siembras: siembras.map(s => s.id === "s2" ? { ...s, superficie: 0 } : s), nombreParcela }).ciclos.find(x => x.nombre === "Ajo 2025-2026");
  assert.equal(c.porHa, null); assert.deepEqual(c.faltanHa, ["Dos"]);
});

test("la_rentabilidad_de_una_parcela_usa_lo_que_vale_su_cosecha_por_bascula", () => {
  const salidas = [{ id: "b1", fecha: "2026-05-10", cultivo: "Ajo", parcelaId: "p1", neto: 8000, importe: 40000, sinPrecioKg: 0 }];
  const c = armar(salidas).ciclos.find(x => x.nombre === "Ajo 2025-2026"), uno = c.parcelas.find(p => p.nombre === "Uno");
  assert.equal(uno.kg, 8000); assert.equal(uno.kgHa, 2000); assert.equal(uno.valorCosecha, 40000); assert.equal(uno.utilidad, 32000); assert.equal(uno.utilidadHa, 8000);
  assert.equal(c.parcelas.find(p => p.nombre === "Dos").utilidad, null, "sin cosecha ni ventas no hay utilidad que decir");
});

test("comparar_ciclos_dice_que_actividades_movieron_el_costo_por_hectarea", () => {
  const a = armar(), ajo = a.cultivos.find(c => c.cultivo === "Ajo");
  assert.equal(ajo.comparaciones.length, 0, "los dos ciclos de prueba son incompletos: de entrada no se comparan");
  const comp = ajo.comparacionesTodas[0];
  assert.equal(comp.antes, "Ajo 2025-2026"); assert.equal(comp.despues, "Ajo 2026-2027"); assert.ok(comp.porHa);
  assert.equal(comp.totalAntes, 2000); assert.equal(comp.totalDespues, 2400, "12,000 entre las 5 hectáreas de la siembra de ESE ciclo"); assert.equal(comp.pct, 20);
  assert.equal(comp.subieron[0].actividad, "Riego");
});

test("una_parcela_es_cara_si_gasta_mas_por_hectarea_que_el_promedio_de_su_ciclo", () => {
  const d2 = { actividadesContables: [...data.actividadesContables, act("6", "2026-01-12", "Riego", "p2", 4000)] };
  const rs = renglonesConCiclo(registrosDe(d2), { siembras });
  const c = analisisDelRancho(rs, { siembras, nombreParcela }).ciclos.find(x => x.nombre === "Ajo 2025-2026");
  assert.deepEqual(parcelasCaras(c).map(p => p.nombre), ["Dos"]);
});

test("un_dia_suelto_en_otra_parcela_no_le_suma_sus_hectareas_al_ciclo", () => {
  // Como salió con las rayas de verdad (23 dic): un día de «ajo» en una parcela que no tuvo ajo metía sus 10 hectáreas al
  // promedio, y el costo por hectárea (y el presupuesto) salían a la mitad.
  const ns = (id) => ({ p1: "Uno", p2: "Dos", p8: "Suelta", p9: "Sin hectáreas" })[id], parcelas = [{ id: "p1", hectareas: 4 }, { id: "p2", hectareas: 2 }, { id: "p8", hectareas: 10 }, { id: "p9" }];
  const sinSup = siembras.map(s => ({ ...s, superficie: 0 }));
  const d2 = { actividadesContables: [...data.actividadesContables, act("7", "2026-01-15", "Riego", "p8", 600), act("8", "2026-01-16", "Riego", "p9", 500)] };
  const conCultivo = [...sinSup, { id: "s8", parcelaId: "p8", cultivoNombre: "Ajo", fechaSiembra: "2025-12-01" }, { id: "s9", parcelaId: "p9", cultivoNombre: "Ajo", fechaSiembra: "2025-12-01" }];
  const arma = (siembras, salidas = []) => analisisDelRancho(renglonesConCiclo(registrosDe(d2), { siembras }), { siembras, parcelas, nombreParcela: ns, salidas, renglonesDeSalidas: renglonesConCiclo(salidas.map(renglonDeSalida), { siembras }) }).ciclos.find(x => x.nombre === "Ajo 2025-2026");
  const c = arma(conCultivo);
  assert.deepEqual(c.sueltas.sort(), ["Sin hectáreas", "Suelta"]); assert.deepEqual(c.faltanHa, [], "a la que sólo tuvo un día no se le piden sus hectáreas");
  assert.equal(c.ha, 6); assert.equal(c.costo, 13100, "su costo sí es del ciclo"); assert.equal(c.porHa, 2183.33); assert.equal(c.promedioParcelas, 2000);
  assert.equal(c.parcelas.find(p => p.nombre === "Suelta").vsPromedio, null); assert.equal(c.parcelas.find(p => p.nombre === "Uno").vsPromedio, 1);
  // Si en el Calendario dice cuántas hectáreas se le sembraron, o si de ahí salió cosecha, cuenta aunque se le haya gastado poco.
  assert.equal(arma(conCultivo.map(s => s.id === "s8" ? { ...s, superficie: 10 } : s)).ha, 16);
  assert.equal(arma(conCultivo, [{ id: "b", fecha: "2026-05-10", cultivo: "Ajo", parcelaId: "p8", neto: 5000, importe: 100, sinPrecioKg: 0 }]).ha, 16);
});

test("el_presupuesto_es_el_costo_por_hectarea_ya_hecho_por_las_hectareas_que_se_van_a_sembrar", () => {
  const a = armar();
  assert.match(presupuestoDe("Ajo", { cultivos: a.cultivos, hectareas: 10 }).dice, /completo/, "con ciclos a medias no sale solo");
  const p = presupuestoDe("Ajo", { cultivos: a.cultivos, hectareas: 10, ciclos: ["Ajo|2027"] });
  assert.ok(p.ok); assert.deepEqual(p.base, ["Ajo 2026-2027"]); assert.equal(p.porHa, 2400); assert.equal(p.total, 24000);
  assert.match(p.dice, /Estimación/);
  const p2 = presupuestoDe("Ajo", { cultivos: a.cultivos, hectareas: 10, ciclos: ["Ajo|2026", "Ajo|2027"] });
  assert.equal(p2.porHa, 2200, "promedio de los dos ciclos");
  assert.equal(presupuestoDe("Chile", { cultivos: a.cultivos }).ok, false);
});

test("el_total_del_presupuesto_es_la_suma_de_sus_renglones_al_centavo", () => {
  const cultivos = [{ cultivo: "Ajo", ciclos: [{ clave: "k", nombre: "Ajo X", ha: 3, estado: "completo", faltanHa: [], actividades: [{ actividad: "Barbecho", costo: 900 }, { actividad: "Desgranar", costo: 500 }] }] }];
  const p = presupuestoDe("Ajo", { cultivos, hectareas: 10 });
  assert.equal(p.total, 4666.67); assert.equal(p.porHa, 466.67);
});

import { completitudDe, estimacionDeLoFaltante } from "./analisis.js";
const ciclo = (o) => ({ clave: o.nombre, cultivo: "Ajo", faltanHa: [], costo: Object.values(o.momentos || {}).reduce((s, m) => s + m.costo, 0), ...o });
const mom = (desde, hasta, costo) => ({ desde, hasta, costo, actividades: new Map() });
const semanal = (desde, hasta) => { const f = []; for (let t = Date.parse(desde); t <= Date.parse(hasta); t += 7 * 864e5) f.push(new Date(t).toISOString().slice(0, 10)); return new Set(f); };

test("un_ciclo_capturado_desde_su_preparacion_sin_huecos_y_ya_cosechado_es_completo", () => {
  const c = ciclo({ nombre: "Ajo 2024-2025", primero: "2024-08-05", ultimo: "2025-06-30", hasta: "2025-07-31", fechas: semanal("2024-08-05", "2025-06-30"),
    momentos: { preparacion: mom("2024-08-05", "2024-10-01", 1000), cultivo: mom("2024-10-02", "2025-03-30", 3000), cosecha: mom("2025-04-01", "2025-05-30", 2000) } });
  assert.equal(completitudDe(c, { inicioDeRegistros: "2024-01-10", hoy: "2026-12-19" }).estado, "completo");
  assert.equal(completitudDe({ ...c, hasta: "2027-07-31", ultimo: "2026-09-10" }, { inicioDeRegistros: "2024-01-10", hoy: "2026-12-19" }).estado, "completo", "ya cosechado y dos meses sin nada");
});

test("sin_preparacion_con_huecos_o_empezando_con_los_registros_es_incompleto_y_dice_por_que", () => {
  const base = { primero: "2026-01-10", ultimo: "2026-06-30", hasta: "2026-07-31", fechas: semanal("2026-01-10", "2026-06-30") };
  const sinPrep = completitudDe(ciclo({ nombre: "A", ...base, momentos: { cultivo: mom("2026-01-10", "2026-03-30", 1), cosecha: mom("2026-04-01", "2026-06-30", 1) } }), { inicioDeRegistros: "2025-01-01", hoy: "2026-12-19" });
  assert.equal(sinPrep.estado, "incompleto"); assert.match(sinPrep.porqueIncompleto.join(), /preparación/);
  const conHueco = completitudDe(ciclo({ nombre: "B", ...base, fechas: new Set(["2026-01-10", "2026-01-15", "2026-04-04"]), momentos: { preparacion: mom("2026-01-10", "2026-01-10", 1), cultivo: mom("2026-01-15", "2026-04-04", 1) } }), { inicioDeRegistros: "2025-01-01", hoy: "2026-12-19" });
  assert.equal(conHueco.estado, "incompleto"); assert.match(conHueco.porqueIncompleto.join(), /79 días/);
  const alInicio = completitudDe(ciclo({ nombre: "C", ...base, momentos: { preparacion: mom("2026-01-10", "2026-02-01", 1), cultivo: mom("2026-02-02", "2026-06-30", 1) } }), { inicioDeRegistros: "2026-01-20", hoy: "2026-12-19" });
  assert.equal(alInicio.estado, "incompleto"); assert.match(alInicio.porqueIncompleto.join(), /ya iba cuando empiezan los registros/);
  const enCurso = completitudDe(ciclo({ nombre: "D", primero: "2026-08-03", ultimo: "2026-12-14", hasta: "2027-07-31", fechas: semanal("2026-08-03", "2026-12-14"), momentos: { preparacion: mom("2026-08-03", "2026-10-01", 1), cultivo: mom("2026-10-02", "2026-12-14", 1) } }), { inicioDeRegistros: "2025-01-01", hoy: "2026-12-19" });
  assert.equal(enCurso.estado, "en_proceso");
});

test("lo_omitido_se_estima_momento_por_momento_con_el_costo_por_hectarea_de_un_ciclo_que_lo_tiene_completo", () => {
  const pasado = ciclo({ nombre: "Ajo 2025-2026", estado: "incompleto", ha: 40, momentos: { cultivo: mom("2026-01-10", "2026-03-30", 100000), cosecha: mom("2026-04-01", "2026-06-30", 300000) } });
  const actual = ciclo({ nombre: "Ajo 2026-2027", estado: "en_proceso", ha: 30, momentos: { preparacion: mom("2026-08-03", "2026-10-01", 90000), cultivo: mom("2026-10-02", "2026-12-14", 120000) } });
  const cultivos = [{ cultivo: "Ajo", ciclos: [pasado, actual] }];
  const e = estimacionDeLoFaltante(pasado, { cultivos });
  assert.ok(e.ok);
  const prep = e.momentos.find(m => m.momento === "preparacion"), cult = e.momentos.find(m => m.momento === "cultivo"), cos = e.momentos.find(m => m.momento === "cosecha");
  assert.equal(prep.porHa, 3000); assert.equal(prep.estimado, 120000); assert.equal(prep.omitido, 120000, "40 ha a 3,000 la hectárea, de la preparación del ciclo actual");
  assert.equal(cult.base, null, "el campo del ciclo actual todavía no termina: no sirve de referencia");
  assert.equal(cos.base, null);
  assert.equal(e.omitido, 120000); assert.equal(e.registrado, 400000); assert.equal(e.conEstimado, 520000);
  assert.match(e.dice, /no se suma a lo registrado/);
  assert.equal(estimacionDeLoFaltante({ ...pasado, ha: null, faltanHa: ["Rancho 1"] }, { cultivos }).ok, false);
  assert.equal(estimacionDeLoFaltante(actual, { cultivos }).ok, false, "un ciclo capturado desde su inicio no se estima");
});
