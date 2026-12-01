// Para las pruebas que leen el código de las pantallas como texto: la app ya no es un solo archivo (docs/PARTIR-APP.md).
// Junta App.jsx, las piezas compartidas y cada pantalla que salió a su archivo, para que una prueba que busca (o que
// exige que NO esté) algo en «la app» lo siga buscando en toda ella.
import { readFileSync, readdirSync, existsSync } from "node:fs";
export function todaLaApp() {
  const aqui = new URL("./", import.meta.url);
  const pantallas = new URL("./pantallas/", import.meta.url);
  const archivos = ["App.jsx", "piezas.jsx", ...(existsSync(pantallas) ? readdirSync(pantallas).filter(f => f.endsWith(".jsx")).sort().map(f => "pantallas/" + f) : [])];
  return archivos.map(f => readFileSync(new URL(f, aqui), "utf8")).join("\n");
}
