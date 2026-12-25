// EL DÍA DE UNA MARCA DE TIEMPO ES EL DEL RANCHO (24 dic). Lo que se guarda lleva hora de Londres: a las 8 de la noche allá ya es mañana, y lo que se
// cancelaba a esa hora salía con la fecha del día siguiente. `diaDe` da el día de aquí; cortarle la fecha a la marca, no.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { diaDe, diaYHora } from "./calculos.js";
import { ultimoDiaDe } from "./personal.js";
import { antecedentes, deDondeSalio } from "./mensajeria.js";
import { proponerAplicacion } from "./lectura.js";
import { proponer } from "./importacion.js";
import { revisarRespaldo, sobreDeRespaldo } from "./espacio.js";
import { leerRespaldo } from "./respaldoPos.js";

process.env.TZ = "America/Mexico_City";
const NOCHE = "2026-12-25T01:59:00.000Z";      // las 7:59 de la noche del 24, en el rancho

test("lo_que_paso_en_la_noche_es_de_ese_dia_y_no_del_siguiente", () => {
  assert.equal(diaDe(NOCHE), "2026-12-24"); assert.equal(diaDe("2026-12-24"), "2026-12-24"); assert.equal(diaDe(""), null); assert.equal(diaDe("cualquier cosa"), null); assert.equal(diaDe("2026-12"), null, "un mes no es un día"); assert.equal(diaDe("2026"), null); assert.equal(diaDe(7), null);
  assert.equal(diaYHora(NOCHE), "24 dic 2026, 7:59 p.m."); assert.equal(diaYHora("2026-12-24"), "24 dic 2026"); assert.equal(diaYHora(""), "");
});
test("a_quien_se_da_de_baja_en_la_noche_su_ultimo_dia_es_ese", () => {
  assert.equal(ultimoDiaDe({ activo: false, _actualizado: NOCHE }), "2026-12-24"); assert.equal(ultimoDiaDe({ activo: true, _actualizado: NOCHE }), ""); assert.equal(ultimoDiaDe({ activo: false, fechaBaja: "2026-12-19", _actualizado: NOCHE }), "2026-12-19");
});
const DICHO = { id: "h1", tema: "riego", cuando: NOCHE, dicho: [{ quien: "Persona de Prueba", cuando: NOCHE, texto: "se regó", enConversacion: "Campo", disponible: true }], interpretado: { que: "riego", porque: "", deAclaraciones: [], sobre: null, momento: null, heredado: [] } };
test("buscar_lo_dicho_hasta_un_dia_incluye_lo_que_se_dijo_esa_noche", () => {
  assert.equal(antecedentes([DICHO], { desde: "2026-12-24", hasta: "2026-12-24" }).length, 1); assert.equal(antecedentes([DICHO], { desde: "2026-12-25" }).length, 0);
});
test("la_hora_de_lo_dicho_es_la_del_rancho", () => { assert.equal(deDondeSalio(DICHO).dicho[0].linea, "Persona de Prueba, 24 dic 2026, 7:59 p.m., en Campo: «se regó»"); });
test("el_papel_que_ya_se_aplico_y_el_archivo_repetido_dicen_el_dia_en_que_paso", () => {
  assert.match(proponerAplicacion({ aplicado: { seccion: "gastos", id: "e1", cuando: NOCHE } }).porque, /el 24 dic 2026\./);
  const doc = { id: "d2", nombre: "b.xml", huella: "h" }; assert.match(proponer(doc, { documentos: [{ id: "d1", nombre: "a.xml", huella: "h", estado: "propuesto", recibido: NOCHE }, doc] }).resumen, /recibido el 24 dic 2026\./);
  assert.equal(revisarRespaldo(sobreDeRespaldo({ trabajadores: [] }, "de-prueba", NOCHE), "de-prueba").dice, "Respaldo de este espacio, del 24 dic 2026.");
});

test("una_venta_de_la_noche_del_programa_anterior_de_la_bodega_es_de_ese_dia", () => {
  const venta = (id, folio, createdAt) => ({ id, folio, createdAt, customer: { name: "Cliente Inventado" }, items: [], total: 100, paymentMethod: "Credito", collectionStatus: "Credito" });
  const r = leerRespaldo({ app: "x", exportedAt: "2026-12-27T01:00:00.000Z", data: { products: [], customers: [{ id: "c", name: "Cliente Inventado" }], suppliers: [], sales: [venta("v1", 1, "2026-12-25T01:59:00.000Z"), venta("v2", 2, "2026-12-25T18:00:00.000Z"), venta("v0", 3, "2026-12-01T02:00:00.000Z")], expenses: [{ createdAt: "2026-12-01T02:30:00.000Z", amount: 40 }] } });
  assert.equal(r.hasta, "2026-12-26", "el respaldo sacado a las 7 de la noche del 26 llega hasta el 26"); assert.deepEqual(r.dias.map(x => [x.fecha, x.tickets]), [["2026-11-30", 1], ["2026-12-24", 1], ["2026-12-25", 1]]); assert.deepEqual(r.notas.map(n => n.fecha).sort(), ["2026-11-30", "2026-12-24", "2026-12-25"]);
  assert.deepEqual(r.historico.map(x => [x.mes, x.tickets, x.gastos]), [["2026-11", 1, 40], ["2026-12", 2, 0]], "la noche del 30 de noviembre es de noviembre");
});

// Que no vuelva: a una marca de tiempo no se le corta el día (ni el mes, ni la hora). En el clima, `cuando` es la hora de aquí que manda el pronóstico.
test("a_ninguna_marca_de_tiempo_se_le_corta_el_dia", () => {
  const raiz = fileURLToPath(new URL(".", import.meta.url)), mal = [], CORTA = /\b(cuando|createdAt|exportedAt|canceladoEn|_actualizado|capturadoEn|recibido|registradoEn|reactivadoEn)\b[^;,?]{0,40}\.slice\(0, ?(7|10|16)\)|new Date\(\)\.toISOString\(\)\.slice\(0, ?(7|10)\)/;
  const ve = (dir) => { for (const x of readdirSync(dir, { withFileTypes: true })) { const p = `${dir}${x.name}`; if (x.isDirectory()) ve(`${p}/`); else if (/\.jsx?$/.test(x.name) && !/\.test\.js$/.test(x.name) && x.name !== "clima.js") readFileSync(p, "utf8").split("\n").forEach((l, i) => { if (!/^\s*\/\//.test(l) && CORTA.test(l)) mal.push(`${p.slice(raiz.length)}:${i + 1}`); }); } };
  ve(raiz); assert.deepEqual(mal, []);
});
