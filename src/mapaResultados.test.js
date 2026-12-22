// Los resultados sobre el mapa: lo de cada parcela, ciclo por ciclo, y lo que dice el color. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analisisDelRancho, renglonDeSalida } from "./analisis.js";
import { registrosDe, renglonesConCiclo } from "./ciclosDelRancho.js";
import { ciclosParaElMapa, resumenDelCiclo, resultadosDeParcela, capaDeResultados, CAPAS_DE_CICLO } from "./mapaResultados.js";
import { CAPAS, GRIS, VERDE, ROJO } from "./capasMapa.js";

const siembras = [
  { id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", superficie: 4 },
  { id: "s2", parcelaId: "p2", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", superficie: 2 },
  { id: "s3", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2026-10-01", superficie: 5 },
  { id: "s4", parcelaId: "p3", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01" },   // sin superficie
];
const act = (id, fecha, tipo, parcelaId, mo, ins = 0) => ({ id, fecha, tipo, parcelaId, costoMO: mo, costoInsumos: ins });
const data = { actividadesContables: [
  act("1", "2026-01-10", "Riego", "p1", 4000), act("2", "2026-01-11", "Riego", "p2", 4000), act("3", "2026-02-10", "Deshierbe", "p1", 2000, 2000),
  act("6", "2026-02-12", "Riego", "p3", 3000),
  act("4", "2026-11-10", "Riego", "p1", 8000), act("5", "2026-11-12", "Deshierbe", "p1", 4000),
] };
const P = [{ id: "p1", nombre: "Uno" }, { id: "p2", nombre: "Dos" }, { id: "p3", nombre: "Tres" }, { id: "p4", nombre: "Cuatro" }];
const armar = (salidas = []) => {
  const rs = renglonesConCiclo(registrosDe(data), { siembras }), rsS = renglonesConCiclo(salidas.map(renglonDeSalida), { siembras });
  return { rs, a: analisisDelRancho(rs, { siembras, parcelas: [], salidas, renglonesDeSalidas: rsS, nombreParcela: (id) => P.find(p => p.id === id)?.nombre, hoy: "2026-12-21" }) };
};
const SALIDAS = [{ id: "b1", fecha: "2026-05-10", cultivo: "Ajo", parcelaId: "p1", neto: 8000, importe: 40000, sinPrecioKg: 0 },
  { id: "b2", fecha: "2026-05-11", cultivo: "Ajo", parcelaId: "p2", neto: 1000, importe: 3000, sinPrecioKg: 0 }];

test("lo_de_cada_parcela_en_el_mapa_es_la_cuenta_de_para_decidir_y_suma_lo_de_su_ciclo", () => {
  const { rs, a } = armar(SALIDAS), viejo = a.ciclos.find(c => c.nombre === "Ajo 2025-2026"), r = resumenDelCiclo(viejo);
  assert.equal(r.costo, 15000); assert.ok(r.cuadra, "las parcelas más lo sin parcela suman el ciclo");
  assert.equal(r.parcelas.reduce((s, p) => s + p.costo, 0) + r.sinParcela, viejo.costo);
  assert.equal(r.porHa, null, "falta la superficie de una parcela: no hay por hectárea del ciclo"); assert.deepEqual(r.faltanHa, ["Tres"]);
  const uno = resultadosDeParcela(a, rs, "p1");
  assert.deepEqual(uno.ciclos.map(c => c.nombre), ["Ajo 2026-2027", "Ajo 2025-2026"], "del más nuevo al más viejo");
  const c = uno.ciclos[1], enAnalisis = viejo.parcelas.find(p => p.parcelaId === "p1");
  assert.equal(c.costo, enAnalisis.costo); assert.equal(c.porHa, 2000); assert.equal(c.kg, 8000); assert.equal(c.utilidad, 32000); assert.equal(c.utilidadHa, 8000); assert.equal(c.costoKg, 1);
  assert.equal(c.conceptos.reduce((s, x) => s + x.costo, 0), c.costo, "en qué se fue suma el costo");
  assert.equal(c.momentos.reduce((s, x) => s + x.costo, 0), c.costo, "por etapa suma el costo");
  assert.equal(c.porMes.reduce((s, x) => s + x.costo, 0), c.costo, "mes por mes suma el costo");
  assert.deepEqual(c.porMes.map(m => m.mes), ["2026-01", "2026-02"]);
  assert.equal(c.actividades[0].actividad, "Riego"); assert.equal(c.actividades[0].parte, 50);
  // El ciclo nuevo contra el anterior de la misma parcela: por hectárea, porque los dos la tienen.
  const n = uno.ciclos[0].contraElAnterior; assert.equal(n.nombre, "Ajo 2025-2026"); assert.ok(n.porHa); assert.equal(n.antes, 2000); assert.equal(n.ahora, 2400); assert.equal(n.pct, 20);
});

test("lo_que_no_se_sabe_no_se_pinta_como_cero_ni_se_dice_que_dejo", () => {
  const { rs, a } = armar(SALIDAS), viejo = a.ciclos.find(c => c.nombre === "Ajo 2025-2026");
  const tres = resultadosDeParcela(a, rs, "p3").ciclos[0];
  assert.equal(tres.porHa, null); assert.equal(tres.utilidad, null); assert.equal(tres.kgHa, null); assert.equal(tres.costoKg, null);
  assert.deepEqual(resultadosDeParcela(a, rs, "p4"), { ciclos: [], costo: 0 }, "una parcela sin nada no trae ciclos inventados");
  const costo = capaDeResultados("costo_ciclo", { ciclo: viejo, parcelas: P });
  assert.equal(costo.porParcela.get("p3").color, GRIS); assert.match(costo.porParcela.get("p3").dice, /sin hectáreas no se sabe/);
  assert.equal(costo.porParcela.get("p4").dice, "sin nada en este ciclo"); assert.equal(costo.porParcela.get("p1").valor, 2000);
  const dejo = capaDeResultados("resultado", { ciclo: viejo, parcelas: P });
  assert.equal(dejo.porParcela.get("p1").color, VERDE); assert.match(dejo.porParcela.get("p1").dice, /dejó \$8,000 por hectárea/);
  assert.equal(dejo.porParcela.get("p2").color, ROJO, "valió 3,000 y costó 4,000"); assert.match(dejo.porParcela.get("p2").dice, /faltaron \$500 por hectárea/);
  assert.equal(dejo.porParcela.get("p3").color, GRIS); assert.match(dejo.porParcela.get("p3").dice, /no se sabe lo que dejó/);
  const kilos = capaDeResultados("kilos_ciclo", { ciclo: viejo, parcelas: P });
  assert.equal(kilos.porParcela.get("p1").valor, 2000); assert.equal(kilos.porParcela.get("p3").color, GRIS);
  assert.equal(capaDeResultados("costo", { ciclo: viejo, parcelas: P }), null, "las capas del año no son de aquí");
  // Sin báscula ni ventas, del ciclo tampoco se dice que dejó ni que faltó.
  assert.equal(resumenDelCiclo(armar().a.ciclos.find(c => c.nombre === "Ajo 2025-2026")).utilidad, null);
});

test("de_entrada_se_ve_el_ciclo_en_curso_y_las_capas_de_ciclo_son_de_quien_ya_ve_eso", () => {
  const { a } = armar(), c = ciclosParaElMapa(a, "2026-12-21");
  assert.deepEqual(c.lista.map(x => x.nombre), ["Ajo 2026-2027", "Ajo 2025-2026"]);
  assert.equal(c.deEntrada, a.ciclos.find(x => x.nombre === "Ajo 2026-2027").clave);
  assert.deepEqual(ciclosParaElMapa(null), { lista: [], deEntrada: "" });
  for (const k of Object.keys(CAPAS_DE_CICLO)) assert.ok(CAPAS[k]?.deCiclo && CAPAS[k].pantallas?.length, k);
  assert.deepEqual(CAPAS.resultado.pantallas, ["contabilidad", "reportes"]);
});

test("los_resultados_del_mapa_no_dicen_que_hacer_ni_escriben_nada_ni_hacen_otra_cuenta", () => {
  for (const f of ["mapaResultados.js", "MapaResultados.jsx"]) {
    const codigo = readFileSync(new URL(`./${f}`, import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
    assert.doesNotMatch(codigo, /\b(urge|hay que|debes|conviene|atrasad|descuidad)\b/i, f);
    assert.doesNotMatch(codigo, /\badd\(|\bupd\(|fetch\(|nuevoEvento/, f);
    assert.doesNotMatch(codigo, /actividadesContables|data\.egresos|data\.ingresos/, `${f}: las cifras salen del análisis, no de sumar por su lado`);
  }
});
