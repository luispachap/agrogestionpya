// UNA FECHA SE DICE IGUAL EN TODA LA APP (24 dic). Unas pantallas decían «24 dic 2026» y otras la enseñaban como se guarda, «2026-12-24»: la semana de
// Pagos al personal, los movimientos de Finanzas, los recibos, los vales, los préstamos… Se guarda en crudo y se dice con `fechaDicha`, `periodoCorto` (un
// tramo) o `fechaCompleta` (un documento). Lo mismo el dinero de los avisos: «quedan $300», no «quedan 300».
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fechaDicha, fechaCompleta, periodoCorto, conFechasDichas } from "./calculos.js";

process.env.TZ = "America/Mexico_City";

// Lo que contesta la IA trae las fechas como venían en el expediente: «revisión del 2026-12-08».
test("las_fechas_dentro_de_un_texto_tambien_se_dicen_y_un_ciclo_no_es_una_fecha", () => {
  assert.equal(conFechasDichas("Se basa en la revisión del 2026-12-08 y el riego del 2026-12-10."), "Se basa en la revisión del 8 dic 2026 y el riego del 10 dic 2026."); assert.equal(conFechasDichas("Ajo 2026-2027, folio 2026-1208"), "Ajo 2026-2027, folio 2026-1208"); assert.equal(conFechasDichas(null), "");
  const v = readFileSync(fileURLToPath(new URL("./pantallas/Visitas.jsx", import.meta.url)), "utf8"); for (const x of ["conFechasDichas(r.resumen)", "conFechasDichas(x.que)", "conFechasDichas(x.fundamento", "conFechasDichas(x.basadoEn", "conFechasDichas(x.falta"]) assert.ok(v.includes(x), x);
});
test("una_fecha_guardada_se_dice_y_lo_que_no_es_fecha_se_queda_como_viene", () => {
  assert.equal(fechaDicha("2026-12-24"), "24 dic 2026"); assert.equal(fechaDicha("2026-12-25T01:59:00.000Z"), "24 dic 2026", "lo de las 8 de la noche es de ese día");
  assert.equal(fechaDicha(""), ""); assert.equal(fechaDicha(null), ""); assert.equal(fechaDicha(undefined), ""); assert.equal(fechaDicha("sin día"), "sin día");
  assert.equal(fechaDicha("2026-12"), "diciembre de 2026", "un mes se dice como mes, no como el último día del anterior"); assert.equal(fechaDicha("2026"), "2026"); assert.equal(fechaDicha(12), "12"); assert.equal(fechaDicha("12"), "12");
  assert.equal(fechaDicha(new Date("2026-12-25T01:59:00.000Z")), "24 dic 2026"); assert.equal(fechaDicha("Tue Dec 24"), "Tue Dec 24");
});
test("en_un_pagare_o_una_remision_la_fecha_va_completa", () => {
  assert.equal(fechaCompleta("2026-12-24"), "24 de diciembre de 2026"); assert.equal(fechaCompleta(""), ""); assert.equal(fechaCompleta("por definir"), "por definir");
  assert.equal(periodoCorto("2026-12-28", "2027-01-03"), "del 28 dic 2026 al 3 ene 2027");
});

// Que no vuelva: lo que se PINTA (no lo que se guarda, ni una llave, ni el valor de un campo, ni el nombre de un archivo) no lleva la fecha pelona.
const raiz = fileURLToPath(new URL(".", import.meta.url));
const DIA = "(?:fecha(?:[A-Z]\\w*)?|desde|hasta|vencimiento|vence|corte|saldoAl|proxima|ini|fin|lunes)";
const archivos = (dir, ext) => readdirSync(dir, { withFileTypes: true }).flatMap(x => (x.isDirectory() ? archivos(`${dir}${x.name}/`, ext) : ext.test(x.name) && !/\.test\.js$/.test(x.name) ? [`${dir}${x.name}`] : []));
const renglones = (l) => l.flatMap(p => readFileSync(p, "utf8").split("\n").map((t, i) => [p.slice(raiz.length), i + 1, t])).filter(([, , t]) => !/^\s*(\/\/|\*|\/\*)/.test(t));
test("ninguna_pantalla_pinta_una_fecha_como_se_guarda", () => {
  const mal = [], PINTA = new RegExp(`[>·(,:} ]\\{(?:[A-Za-z_][\\w?.\\[\\]]*\\.${DIA}|${DIA})(?: \\|\\| "[^"]*")?\\}(?!\\})`, "g");
  for (const [f, i, t] of renglones(archivos(raiz, /\.jsx$/))) for (const m of t.matchAll(PINTA)) { if (/=$/.test(t.slice(0, m.index + 1)) || /\b(import|const|let)\s*$/.test(t.slice(0, m.index + 1))) continue; mal.push(`${f}:${i} ${m[0].trim()}`); }
  assert.deepEqual(mal, []);
});
// En una frase: «el 24 dic 2026», «del 21 al 27 dic 2026». No cuentan lo que se le escribe a la IA, el archivo de CONTPAQi ni los nombres de archivo o etiquetas para el lector de pantalla.
test("ninguna_frase_dice_una_fecha_como_se_guarda", () => {
  const mal = [], FRASE = new RegExp(`\\b(?:el|del|al|a|desde|hasta) \\$\\{(?:[A-Za-z_][\\w?.\\[\\]]*\\.)?${DIA}\\}`, "g"), FUERA = /^(expediente|excelLoader|calculos)\.js$/;
  for (const [f, i, t] of renglones(archivos(raiz, /\.jsx?$/))) { if (FUERA.test(f)) continue; for (const m of t.matchAll(FRASE)) { if (/(aria-label|nombre|key|id)=?\{?:? ?`[^`]*$/.test(t.slice(0, m.index)) || /\.(zip|pdf)`/.test(t.slice(m.index, m.index + 90))) continue; mal.push(`${f}:${i} ${m[0]}`); } }
  assert.deepEqual(mal, []);
});
// El dinero dicho en una frase lleva su signo: «quedan $800 por entregar», no «quedan 800». Un importe suelto dentro de un texto, sin `fmt`, es la falla.
test("el_dinero_dentro_de_una_frase_lleva_su_signo", () => {
  const IMPORTE = "(?:(?:[A-Za-z_][\\w?.\\[\\]]*\\.)?(?:autorizad[oa]|entregad[oa]|porEntregar|corresponde|cuota|totalAbonos|totalCargos|calculado|monto|saldoHoy|importe|pagado)|sumarDinero\\([^`]*?\\)|Math\\.abs\\((?:diferencia|dif|saldo)\\)|porParcela\\.get\\([^)]*\\))";
  const mal = [], FRASE = new RegExp(`[a-záéíóúñ:(+−-] ?\\$\\{${IMPORTE}\\}(?!\\|)`, "g"), FUERA = /^(paquete|expediente|excelLoader|repetidos|facturasDeUnJalon)\.js$/;
  for (const [f, i, t] of renglones(archivos(raiz, /\.jsx?$/))) { if (FUERA.test(f)) continue; for (const m of t.matchAll(FRASE)) { const antes = t.slice(0, m.index + 1); if (/(aria-label|key|id|huella|llave)=?\{?:? ?`[^`]*$/.test(antes) || /[|:]$/.test(antes) && !/ $/.test(t.slice(0, m.index + 2))) continue; mal.push(`${f}:${i} ${t.slice(Math.max(0, m.index - 40), m.index + m[0].length)}`); } }
  assert.deepEqual(mal, []);
});

// 24 dic: el resumen de cada documento se guardó con la fecha en crudo («del 2026-11-16 al 2026-11-21»); se dice bien al enseñarlo, también lo que ya estaba guardado.
test("lo_que_dice_un_documento_guardado_de_antes_tambien_trae_sus_fechas_dichas", () => {
  assert.equal(conFechasDichas("Lista de nómina del 2026-11-16 al 2026-11-21 · 23 personas"), "Lista de nómina del 16 nov 2026 al 21 nov 2026 · 23 personas");
  const v = readFileSync(fileURLToPath(new URL("./pantallas/ImportarDocumentos.jsx", import.meta.url)), "utf8"); for (const x of ["conFechasDichas(d.resumen", "conFechasDichas(abierto.doc.resumen", "conFechasDichas(x)"]) assert.ok(v.includes(x), x);
});
