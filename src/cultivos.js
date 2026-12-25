// CÓMO SE LLAMA UN CULTIVO, escrito como venga. La raya dice «CHILES», «9JO» o «FRJ»; el catálogo de la app, Chile mirasol, Ajo, Frijol.
// Puro. Salió de costoRaya.js (24 dic) para que quien compara dos cultivos no lo haga letra por letra.
import { recordar } from "./recordar.js";
const plano = recordar((v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim());

// El cultivo como se escribió («AJOS», «9JO», «CHLES», «FRJ») → su familia. Lo que no se reconoce se queda sin cultivo.
const FAMILIAS = [[/^TOMATILL/, "Tomatillo"], [/^TOMATAS?\b/, "Tomata"], [/^(AJ|9J|2J)|^PAJ(?!A)/, "Ajo"], [/^CH[IL]/, "Chile"], [/^(FR[IJ]|FRJ)/, "Frijol"], [/^CEB|^D ?CEB/, "Cebolla"], [/^ALF/, "Alfalfa"], [/^MA[IÍ][ZS]|^MAB/, "Maíz"], [/^TRIG/, "Trigo"], [/^AVEN/, "Avena"], [/^TOMAT|^JITOM/, "Jitomate"]];
export function cultivoDeRaya(escrito) {
  const t = plano(escrito).replace(/^\d+\s+/, "");
  for (const [re, nombre] of FAMILIAS) if (re.test(t)) return nombre;
  return "";
}
export function nombreDeCultivo(dicho) {
  const t = plano(dicho);
  if (/^MAIZ AMARILL/.test(t)) return "Maíz amarillo";
  if (/^MAIZ BLANC/.test(t)) return "Maíz blanco";
  return cultivoDeRaya(t) || String(dicho).trim();
}
// ¿Son el mismo? «Chiles» y «Chile mirasol» sí: uno dice la familia y el otro cuál. «Chile ancho» y «Chile mirasol», no.
export function mismoCultivo(a, b) {
  const x = plano(a), y = plano(b); if (!x || !y) return false; if (x === y) return true;
  const f = cultivoDeRaya(x); return !!f && f === cultivoDeRaya(y) && (!x.includes(" ") || !y.includes(" "));
}
// EL MISMO CULTIVO, CON UN SOLO NOMBRE EN TODAS LAS PANTALLAS (25 dic). El catálogo del rancho trae «Alfalfas» y «Tomate rojo»; la raya y los reportes, Alfalfa y
// Jitomate. Sólo el plural y ese otro nombre: «Chile mirasol» o «Maíz blanco» dicen cuál es y se quedan así. Se aplica al LEER (normalizar.js): lo guardado no cambia.
const PAREJOS = { ALFALFAS: "Alfalfa", "TOMATE ROJO": "Jitomate", "TOMATES ROJOS": "Jitomate", TOMATE: "Jitomate", TOMATES: "Jitomate", JITOMATES: "Jitomate", AJOS: "Ajo", CHILES: "Chile", FRIJOLES: "Frijol", TOMATILLOS: "Tomatillo", CEBOLLAS: "Cebolla", MAICES: "Maíz", AVENAS: "Avena" };
export const nombreParejo = (dicho) => (dicho && PAREJOS[plano(dicho)]) || dicho;
// Una lista leída con ese nombre en `campo`. La misma lista da siempre la misma respuesta (y si nada cambia, es ella): quien guarda cuentas por lista no las rehace.
// `conCuidado`: en el catálogo no se deja el mismo nombre dos veces.
const hechas = new WeakMap();
export function conNombreParejo(lista, campo, conCuidado = false) {
  if (!Array.isArray(lista)) return lista; if (hechas.has(lista)) return hechas.get(lista);
  const hay = new Set(conCuidado ? lista.map(x => plano(x?.[campo])) : []); let cambio = false;
  const l = lista.map(x => { const n = nombreParejo(x?.[campo]); if (!x || n === x[campo] || hay.has(plano(n))) return x; cambio = true; return { ...x, [campo]: n }; }), r = cambio ? l : lista;
  hechas.set(lista, r); return r;
}
// De dos maneras de decir el mismo, la que dice más.
export const elMasPreciso = (a, b) => (plano(b).split(" ").length > plano(a).split(" ").length ? b : a);
