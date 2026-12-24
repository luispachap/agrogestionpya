// HACER UN PAQUETE PARA LUIS (docs/PAQUETES.md). Escribe el texto que él copia y pega en «Lo de Claude», y lo lee de vuelta con
// el mismo motor de la app: si algo no se entiende, no sale.
//
//   node herramientas/paquete.mjs lo-que-va.json                 → el texto, listo para copiar
//   node herramientas/paquete.mjs lo-que-va.json copia.json …    → además, renglón por renglón, qué va a decir la app
//
// `lo-que-va.json`: { "id": "deudas-del-chile", "titulo": "…", "renglones": [{ "op": "deuda", "de": "…", "dio": "dinero", … }] }
// `copia.json` (una o varias): las tablas como salen de la base, SÓLO con lecturas. Se acepta { "parcelas": [filas], … }, la lista
// [{ "tabla": "parcelas", "r": fila }, …] o el resultado guardado de la consulta tal cual (docs/PAQUETES.md trae la consulta).
// Los dos archivos traen datos del rancho: viven FUERA del repositorio, que es público.
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { escribirPaquete, leerPaquete, revisarPaquete } from "../src/paquete.js";
import { normalizeData } from "../src/normalizar.js";
import { filaAObjeto } from "../src/filas.js";
import { fechaLocal } from "../src/calculos.js";

const [, , archivo, ...copias] = process.argv, repo = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const acaba = (t) => { console.error(t); process.exit(1); };
if (!archivo) acaba("Falta el archivo con lo que va: node herramientas/paquete.mjs lo-que-va.json [copia.json …]");
for (const f of [archivo, ...copias]) if (realpathSync(f).startsWith(`${repo}/`)) acaba(`${f} está dentro del repositorio, que es público: muévelo a otra carpeta.`);

const texto = escribirPaquete(JSON.parse(readFileSync(archivo, "utf8"))), paquete = leerPaquete(texto);
if (!paquete.ok) acaba(`La app no lo leería: ${paquete.dice}`);
const malos = paquete.renglones.filter(r => r.mal); if (malos.length) acaba(malos.map(r => `Renglón ${r.n}: ${r.mal}`).join("\n"));
console.log(texto);
function tablasDe(texto) {
  let x = JSON.parse(texto); if (typeof x?.result === "string") x = JSON.parse(x.result.slice(x.result.indexOf("[{"), x.result.lastIndexOf("}]") + 2));
  if (!Array.isArray(x)) return x; const d = {}; for (const { tabla, r } of x) (d[tabla] ||= []).push(r); return d;
}
if (copias.length) {
  const d = {}; for (const f of copias) for (const [tabla, filas] of Object.entries(tablasDe(readFileSync(f, "utf8")))) d[tabla] = filas.filter(x => !x.borrado).map(filaAObjeto);
  for (const s of ["encargado", "proveedores", "ciclos", "cultivos", "siembras"]) d[`_seed_${s}`] = true;
  const r = revisarPaquete(paquete, { data: normalizeData(d), quien: { id: "revision", nombre: "Revisión", rol: "superadmin" }, hoy: fechaLocal(), cuando: new Date().toISOString() });
  const como = { lista: "va a entrar", ya: "ya está", parecida: "SE PARECE A OTRO", mal: "NO SE PUEDE" };
  console.error(`\nEntran ${r.entran} de ${r.renglones.length}.`);
  for (const x of r.renglones) console.error([`${x.n}. [${como[x.estado]}] ${x.dice}`, x.porque, ...x.avisos].filter(Boolean).join("\n     "));
}
