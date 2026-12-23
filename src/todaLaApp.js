// Para las pruebas que leen el código de las pantallas como texto: la app ya no es un solo archivo (docs/PARTIR-APP.md).
// Junta App.jsx, sus partes, las piezas compartidas y cada pantalla que salió a su archivo, para que una prueba que busca
// (o que exige que NO esté) algo en «la app» lo siga buscando en toda ella.
import { readFileSync, readdirSync, existsSync } from "node:fs";
export function todaLaApp() {
  const aqui = new URL("./", import.meta.url);
  const de = (carpeta) => { const d = new URL(`./${carpeta}/`, import.meta.url); return existsSync(d) ? readdirSync(d).filter(f => f.endsWith(".jsx")).sort().map(f => `${carpeta}/${f}`) : []; };
  const archivos = ["App.jsx", "normalizar.js", "alertas.js", "inicial.js", "piezas.jsx", ...de("partes"), ...de("pantallas")];
  return archivos.map(f => readFileSync(new URL(f, aqui), "utf8")).join("\n");
}
