// CÓMO SE LLAMA UN PRODUCTO DE LA BODEGA, ESCRITO COMO VENGA (25 dic). El libro de Excel escribe «AJO *10», «GUAJILLO» y «FRIJ. PINTO»; el programa anterior y la app,
// «AJO #10», «CHILE GUAJILLO» y «FRIJOL PINTO». En el reporte del año cada producto salía en dos renglones: hasta mayo y desde junio, cuando cambió de dónde sale
// (Luis, 21 dic: «quiero que quede homogéneo»). Aquí se decide cómo se llama:
//   · las maneras de escribir lo mismo: «*10» es «#10», «FRIJ.» es FRIJOL, «1RA» es 1ERA;
//   · el que viene sin su familia es el que ya se conoce con ella, si es EXACTAMENTE ése y sólo hay uno: «GUAJILLO» es CHILE GUAJILLO.
// Parecido no es lo mismo: «LARGO EXTRA» no es CHILE LARGO LISO, y «NORTE» se queda como viene. Puro.
import { cultivoDeRaya } from "./cultivos.js";

const llano = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const igualado = (t) => llano(t).replace(/^FRIJ\b\.? ?/, "FRIJOL ").replace(/^AJO ?[*#] ?/, "AJO #").replace(/([A-Z])(\d(?:ERA|RA|DA)\b)/g, "$1 $2").replace(/\b1 ?(?:ERA|RA)\b/, "1ERA").replace(/ 1$/, " 1ERA").trim();

// De los nombres que ya se conocen (el catálogo y lo de otros meses), la función que dice cómo se llama uno escrito.
export function nombresDeProductos(conocidos = []) {
  const enteros = new Map(), sinFamilia = new Map(), comoVino = (n, k) => (k === llano(n) ? String(n).trim() : k);
  for (const c of conocidos) {
    const k = igualado(c); if (!k) continue; if (!enteros.has(k)) enteros.set(k, comoVino(c, k));
    if (cultivoDeRaya(k) && k.includes(" ")) { const corto = k.slice(k.indexOf(" ") + 1); sinFamilia.set(corto, new Set([...(sinFamilia.get(corto) || []), k])); }
  }
  return (nombre) => { const k = igualado(nombre), son = cultivoDeRaya(k) ? null : sinFamilia.get(k); return son?.size === 1 ? enteros.get([...son][0]) : enteros.get(k) || comoVino(nombre, k); };
}
// De qué familia es uno que no la dice: la única cuyos productos conocidos llevan una de sus palabras («LARGO EXTRA», por CHILE LARGO LISO). Si no se sabe, "".
export function familiasDeProductos(conocidos = []) {
  const m = new Map(), palabras = (t) => igualado(t).split(" ").filter(w => /^[A-Z]{4,}$/.test(w)); for (const c of conocidos) { const f = cultivoDeRaya(igualado(c)); if (f) for (const w of palabras(c)) m.set(w, new Set([...(m.get(w) || []), f])); }
  return (nombre) => { const f = cultivoDeRaya(igualado(nombre)); if (f) return f; const son = new Set(palabras(nombre).flatMap(w => [...(m.get(w) || [])])); return son.size === 1 ? [...son][0] : ""; };
}
// Un proveedor escrito con K o con C es el mismo. Con otro apellido, u otra cosa entre paréntesis, no se junta.
export const comoSuena = (n) => llano(n).replace(/K/g, "C");
export const mismoProveedor = (a, b) => comoSuena(a) === comoSuena(b);
