// CÓMO SE LLAMA UN CULTIVO: uno solo en todas las pantallas (src/cultivos.js y normalizar.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { nombreParejo, nombreDeCultivo, mismoCultivo } from "./cultivos.js";
import { normalizeData } from "./normalizar.js";

// 25 dic: el Calendario y las listas de parcelas decían «Alfalfas» y «Tomate rojo» (así venían en el catálogo), y los reportes, «Alfalfa» y «Jitomate».
test("un_cultivo_se_llama_igual_en_el_calendario_y_en_los_reportes", () => {
  assert.deepEqual(["Alfalfas", "Tomate rojo", "tomates", "Ajos", "Chiles", "Frijoles"].map(nombreParejo), ["Alfalfa", "Jitomate", "Jitomate", "Ajo", "Chile", "Frijol"]);
  for (const n of ["Chile mirasol", "Maíz blanco", "Tomatillo", "Tomata", "Ajo", "En descanso", "Pepino", "", undefined]) assert.equal(nombreParejo(n), n, "lo que dice cuál es, o no se conoce, se queda como se escribió");
});
test("la_app_lee_el_catalogo_las_siembras_y_las_parcelas_con_ese_nombre_y_no_cambia_lo_guardado", () => {
  const crudo = { _seed_cultivos: true, _seed_siembras: true, cultivos: [{ id: "c1", nombre: "Alfalfas" }, { id: "c2", nombre: "Tomate rojo" }, { id: "c3", nombre: "Ajo" }],
    siembras: [{ id: "s1", parcelaId: "p1", cultivoId: "c1", cultivoNombre: "Alfalfas", fechaSiembra: "2026-04-01" }, { id: "s2", parcelaId: "p2", cultivoId: "c3", cultivoNombre: "Ajo", fechaSiembra: "2026-08-15" }], parcelas: [{ id: "p1", nombre: "Alfalfa", cultivo: "Alfalfas" }, { id: "p2", nombre: "Rancho 4", cultivo: "Ajo" }] };
  const d = normalizeData(crudo);
  assert.deepEqual(d.cultivos.map(c => c.nombre), ["Alfalfa", "Jitomate", "Ajo"]); assert.deepEqual(d.siembras.map(s => s.cultivoNombre), ["Alfalfa", "Ajo"]); assert.deepEqual(d.parcelas.map(p => p.cultivo), ["Alfalfa", "Ajo"]);
  assert.equal(crudo.cultivos[0].nombre, "Alfalfas", "lo guardado no cambia"); assert.equal(crudo.siembras[0].cultivoNombre, "Alfalfas"); assert.equal(crudo.parcelas[0].cultivo, "Alfalfas");
  const otra = normalizeData({ ...crudo, bitacora: [] }); assert.equal(otra.cultivos, d.cultivos, "si el catálogo no cambió es la misma lista: no se vuelve a hacer ninguna cuenta"); assert.equal(otra.parcelas, d.parcelas);
});
// La tomata es un cultivo aparte: no es tomatillo ni jitomate (dicho por Luis). Por cómo empieza se tomaba por jitomate, y su costo se habría juntado con el de él.
test("la_tomata_no_es_jitomate_ni_tomatillo", () => {
  assert.deepEqual(["Tomata", "TOMATA", "tomatas"].map(nombreDeCultivo), ["Tomata", "Tomata", "Tomata"]); assert.deepEqual(["Tomate rojo", "TOMATES", "JITOMATE", "Tomatillo"].map(nombreDeCultivo), ["Jitomate", "Jitomate", "Jitomate", "Tomatillo"]);
  assert.equal(mismoCultivo("Tomata", "Tomate rojo"), false); assert.equal(mismoCultivo("Jitomate", "Tomate rojo"), true);
});
// Con «Jitomate» ya dado de alta aparte, «Tomate rojo» no se convierte en un segundo «Jitomate» en la lista.
test("si_el_catalogo_ya_tiene_los_dos_nombres_cada_uno_se_queda_con_el_suyo", () => {
  const d = normalizeData({ _seed_cultivos: true, _seed_siembras: true, cultivos: [{ id: "c1", nombre: "Jitomate" }, { id: "c2", nombre: "Tomate rojo" }], siembras: [], parcelas: [] });
  assert.deepEqual(d.cultivos.map(c => c.nombre), ["Jitomate", "Tomate rojo"]);
});
