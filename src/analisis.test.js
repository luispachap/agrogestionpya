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
  const comp = ajo.comparaciones[0];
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

test("el_presupuesto_es_el_costo_por_hectarea_ya_hecho_por_las_hectareas_que_se_van_a_sembrar", () => {
  const a = armar(), p = presupuestoDe("Ajo", { cultivos: a.cultivos, hectareas: 10 });
  assert.ok(p.ok); assert.deepEqual(p.base, ["Ajo 2026-2027"]); assert.equal(p.porHa, 2400); assert.equal(p.total, 24000);
  assert.match(p.dice, /Estimación/);
  const p2 = presupuestoDe("Ajo", { cultivos: a.cultivos, hectareas: 10, ciclos: ["Ajo|2026", "Ajo|2027"] });
  assert.equal(p2.porHa, 2200, "promedio de los dos ciclos");
  assert.equal(presupuestoDe("Chile", { cultivos: a.cultivos }).ok, false);
});

test("el_total_del_presupuesto_es_la_suma_de_sus_renglones_al_centavo", () => {
  const cultivos = [{ cultivo: "Ajo", ciclos: [{ clave: "k", nombre: "Ajo X", ha: 3, faltanHa: [], actividades: [{ actividad: "Barbecho", costo: 900 }, { actividad: "Desgranar", costo: 500 }] }] }];
  const p = presupuestoDe("Ajo", { cultivos, hectareas: 10 });
  assert.equal(p.total, 4666.67); assert.equal(p.porHa, 466.67);
});
