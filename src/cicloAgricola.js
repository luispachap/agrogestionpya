// EL AJO POR CICLO (Luis, 17 dic: «necesito que el costo del ajo se refleje en su ciclo… de agosto a junio-julio es un
// ciclo… hay actividades de cosecha y postcosecha que corresponden al ciclo anterior… limpiar el ajo en agosto no se
// aplica al costo de los ajos nuevos… desgranar en mayo se aplica al nuevo ciclo porque es preparación de semilla»).
//
// Un ciclo del ajo va de agosto a julio y se llama por sus dos años («Ajo 2025-2026»). Cada trabajo cae en un ciclo
// según su MOMENTO, no sólo según su fecha:
//   · preparación de semilla → el ciclo que EMPIEZA (desgranar en mayo es del ajo que se va a sembrar).
//   · cosecha y postcosecha → el ciclo que se está COSECHANDO (de abril en adelante, la cosecha de ese año; antes de
//     abril, todavía la del año pasado). Limpiar en agosto es del ajo que se cosechó, no del nuevo.
//   · lo demás → por su fecha (de agosto en adelante, el ciclo nuevo).
// Es sólo otra forma de AGRUPAR lo que ya se cuenta: no cambia ningún importe, ningún cierre ni ninguna parcela, y no
// escribe nada. Un trabajo cuyo momento nadie ha dicho se cuenta por su fecha y sale «por decir», a la vista.
import { claveDe } from "./actividades.js";
import { cultivoEn } from "./ciclos.js";
import { sumarDinero } from "./calculos.js";

export const DESDE_MES = 8;            // el ciclo del ajo empieza en agosto (Luis)
// Desde marzo, la cosecha es la del ciclo que termina ese año (Luis, 18 dic: «hay ajos que les dicen precoces… esos salen
// antes que todos»; en la raya de 2026 el corte y la limpieza empiezan en marzo).
export const COSECHA_DESDE_MES = 3;
export const MOMENTOS = { preparacion: "Preparación de semilla", cultivo: "En el campo", cosecha: "Cosecha", postcosecha: "Postcosecha" };

// El momento de cada actividad. Sólo lo que dijo Luis y lo que no admite duda; lo demás se cuenta por su fecha y se
// enseña como «por decir» hasta que alguien lo diga (y se agrega aquí con su fecha y quién lo dijo).
export const MOMENTO_DE = {
  desgranar: "preparacion",                  // Luis, 17 dic: preparación de semilla
  limpieza: "postcosecha", limpiar: "postcosecha", // Luis, 17 dic: limpiar el ajo en agosto es del ciclo anterior
  cosecha: "cosecha", cosechar: "cosecha",
  // Luis, 17 dic: empacar, correr en la corredora, hacer coronas, enchorizar y seleccionar (clasificar lo cosechado)
  // son postcosecha: van al ciclo que se cosechó aunque se hagan en agosto o después.
  empaque: "postcosecha", empacar: "postcosecha", "correr corredora": "postcosecha", correr: "postcosecha",
  "hacer coronas": "postcosecha", enchorisar: "postcosecha", enchorizar: "postcosecha", seleccionar: "postcosecha",
  // Luis, 18 dic: la selección de SEMILLA se hace antes de la siembra (preparación, al ciclo que empieza); la de los
  // ajos, después del corte (postcosecha). Son dos actividades: «Seleccionar» y «Seleccionar semilla».
  "seleccionar semilla": "preparacion", "seleccion de semilla": "preparacion",
  // Luis, 17 dic: voltear y desvarar son trabajo de campo: van por su fecha. Luis, 18 dic: arrodillar es pasar el
  // rodillo para desterronar la tierra: campo.
  voltear: "cultivo", desvarar: "cultivo", arrodilla: "cultivo", arrodillar: "cultivo",
  // Luis, 17 dic: de corte, juntar, manojear y arrodillar «unas sí [son cosecha], otras no»; el 18 dijo que arrodillar
  // no y habló de «después del corte»: las otras tres son cosecha.
  corte: "cosecha", juntar: "cosecha", manojear: "cosecha",
  // Lo obvio (18 dic, al separar todo por ciclo): preparar la tierra es para el cultivo que viene; el trabajo de siempre
  // en el campo va por su fecha y no se pregunta.
  barbecho: "preparacion", rastreo: "preparacion", subsoleo: "preparacion", "preparacion de suelo": "preparacion",
  riego: "cultivo", deshierbe: "cultivo", fertilizacion: "cultivo", "control de plagas": "cultivo", fumigar: "cultivo",
  siembra: "cultivo", plantar: "cultivo", cultivar: "cultivo",
  almacigos: "preparacion", "hacer almacigos": "preparacion",   // Luis, 18 dic: la hechura de la planta abre el ciclo
  // Lo escrito a mano en la raya, leído por su verbo (textoDeRaya.js; Luis, 18 dic: «aflojar frijol»… «aparta chiles es
  // seleccionar los chiles, postcosecha»). Aflojar es arrancar la mata: cosecha. Poner hilo y estacas, echar tierra y
  // hacer zanja es el campo; quitarlos es lo último de la temporada (postcosecha); cortar estacas, surcar y traer la
  // planta es antes de plantar. Llevar a vender o limpiar, acarrear, arpillar y encostalar es lo cosechado.
  aflojar: "cosecha", "seleccionar chiles": "postcosecha", "echar tierra": "cultivo", "poner hilo": "cultivo", "poner estacas": "cultivo",
  "hacer zanja": "cultivo", "quitar hilo": "postcosecha", "sacar estacas": "postcosecha", "juntar estacas": "postcosecha", "acomodar estacas": "postcosecha",
  "cortar estacas": "preparacion", surcar: "preparacion", "traer planta": "preparacion", "sacar semilla": "postcosecha", "sacar semilla de chile": "postcosecha",
  "llevar a vender o limpiar": "postcosecha", acarrear: "postcosecha", arpillar: "postcosecha", encostalar: "postcosecha",
  "acomodar ajo": "postcosecha", acomodar: "postcosecha", moler: "postcosecha", "pastura y ganado": "postcosecha",
  // La bitácora para nómina (20 dic): trillar es cosechar; cribar es limpiar lo cosechado; desbrozar y escardar, el campo.
  trillar: "cosecha", cribar: "postcosecha", desbrozar: "cultivo", escardar: "cultivo",
  descargar: "postcosecha", tumbar: "cosecha", marcar: "preparacion", "revisar el pozo": "cultivo", cargar: "postcosecha",   // Luis, 18 dic: moler el maíz es después de cosecharlo
};
// Lo que el campo trae y no es del cultivo: no se le pregunta momento a nadie.
const SIN_MOMENTO = new Set(["supervisar", "albanileria", "reparar", "arreglar maquinaria", "traer partes maquinaria", "alimentar", "acomodar caminos", "flete", "pago de la semana", "trabajo", "vacaciones", "falta justificada", "falta injustificada",
  "pago sin dias escritos", "aguinaldo", "incapacidad", "dia festivo", "permiso", "reparar maquinaria", "reparar tarimas", "baterias", "chofer", "inventario", "limpiar el rancho", "mandados", "traer insumos", "mover o armar maquinaria"]);

export const esAjo = (cultivo) => /^p?ajo|^paj$/.test(claveDe(cultivo).replace(/\s+/g, ""));

// En qué ciclo cae un trabajo. `fin` es el año en que el ciclo termina (julio).
export function cicloDelAjo(fecha, momento) {
  const f = String(fecha || ""); if (!/^\d{4}-\d{2}/.test(f)) return null;
  const anio = Number(f.slice(0, 4)), mes = Number(f.slice(5, 7));
  const fin = momento === "preparacion" ? anio + 1
    : (momento === "cosecha" || momento === "postcosecha") ? (mes >= COSECHA_DESDE_MES ? anio : anio - 1)
    : (mes >= DESDE_MES ? anio + 1 : anio);
  return { fin, nombre: `Ajo ${fin - 1}-${fin}`, desde: `${fin - 1}-${String(DESDE_MES).padStart(2, "0")}-01`, hasta: `${fin}-${String(DESDE_MES - 1).padStart(2, "0")}-31` };
}

// El momento de un trabajo: lo que dice su nombre; y si la raya escribió el cultivo como «AJO POSTCOSECHA», eso.
// Lo que la raya escribe a su modo («ACARREA AJOS SF3», «DESCARGA AJOS BOD»): se reconoce por cómo empieza.
// Luis, 18 dic: acarrear ajos (juntar las cajas o llevarlas a la bodega) es postcosecha, y descargarlas en la bodega
// también; arreglar la cintilla (con tubín, y se queda ahí) es mantenimiento; sacarla es cuando ya se saca la cosecha
// (para pasar las máquinas); tirarla es volver a colocarla para el riego del que viene. Arpillar es empacar en arpillas (del cultivo que diga la raya).
const POR_COMO_EMPIEZA = [
  [/^acarre(a|o|ar)? (de (la )?)?(ajo|cosecha|caja|chile|frijol|tomat|t m|maiz|m [ab]|jitomat)/, "postcosecha"],
  [/^da?escarga/, "postcosecha"], [/^arpill/, "postcosecha"],
  // Luis, 18 dic: acomodar los ajos en la bodega también es postcosecha.
  [/^aco?mo?da\w* (de )?(los )?(ajo|caja|chile|frijol)/, "postcosecha"],
  [/^arregl\w* [cs]intilla/, "cultivo"], [/^(saca|junta)\w* [cs]intilla/, "cosecha"], [/^tira\w* [cs]intilla/, "preparacion"],
];
// El hule depende del cultivo (Luis, 18 dic): en el ajo sólo se usa para TAPAR lo ya cosechado cuando viene una lluvia
// (mojado ya fuera de la tierra o en el secado se mancha): postcosecha. En otros cultivos es el acolchado del surco:
// preparación del que viene.
const DEL_HULE = /^(poner|sacar|aflojar|quitar) hule/;

export function momentoDe(a, cultivo = "") {
  const escrito = claveDe(a?._deRaya?.cultivoEscrito).replace(/\s+/g, "");
  if (escrito.includes("postcosecha")) return { momento: "postcosecha", por: "la raya lo escribió como postcosecha" };
  const k = claveDe(a?.tipo);
  if (DEL_HULE.test(k)) {
    if (/^ajo|^paj/.test(claveDe(cultivo))) return { momento: "postcosecha", por: "dicho" };
    if (k.startsWith("poner") && cultivo) return { momento: "preparacion", por: "dicho" };
    // Quitar el acolchado (sacarlo, aflojarlo) es lo último de la temporada: postcosecha (como quitar hilo y estacas).
    if (!k.startsWith("poner")) return { momento: "postcosecha", por: "dicho" };
  }
  for (const [re, m] of POR_COMO_EMPIEZA) if (re.test(k)) return { momento: m, por: "dicho" };
  // Una selección que la raya anotó con «semilla» (en el cultivo o en la actividad) es la de semilla, no la de ajos.
  if (k.startsWith("selec") && (escrito.includes("semilla") || k.includes("semilla"))) return { momento: "preparacion", por: "dicho" };
  if (MOMENTO_DE[k]) return { momento: MOMENTO_DE[k], por: "dicho" };
  if (SIN_MOMENTO.has(k)) return { momento: "cultivo", por: "no es del cultivo" };
  return { momento: "cultivo", por: "por_decir" };
}

// El cultivo de un renglón: el de la bodega; el que escribió la raya; el que tenía la parcela ESE día; o el anotado.
export function cultivoDelRenglon(a, { siembras = [], parcelas = [] } = {}) {
  if (a.esBodega && a.cultivoBodega && a.cultivoBodega !== "__general__") return a.cultivoBodega;
  if (a._deRaya?.cultivoEscrito) return a._deRaya.cultivoEscrito;
  if (a.parcelaId) {
    const c = cultivoEn(siembras, a.parcelaId, a.fecha);
    if (c.estado !== "sin_ciclo" && c.cultivos.length) return c.cultivos[0];
    return parcelas.find(p => p.id === a.parcelaId)?.cultivo || "";
  }
  return "";
}

const vivo = (a) => a && !a.cancelado && !a._cancelado;
const importe = (a) => sumarDinero(a.costoMO || 0, a.costoMaq || 0, a.costoInsumos || 0);

// El costo del ajo agrupado por ciclo, con cuánto fue de cada momento y de qué, y lo que falta decir.
export function costoDelAjoPorCiclo(actividades = [], { siembras = [], parcelas = [] } = {}) {
  const ciclos = new Map();
  for (const a of actividades) {
    if (!vivo(a)) continue;
    const m = importe(a); if (!m) continue;
    if (!esAjo(cultivoDelRenglon(a, { siembras, parcelas }))) continue;
    const { momento, por } = momentoDe(a);
    const c = cicloDelAjo(a.fecha, momento); if (!c) continue;
    if (!ciclos.has(c.fin)) ciclos.set(c.fin, { ...c, total: 0, momentos: Object.fromEntries(Object.keys(MOMENTOS).map(k => [k, 0])), manoDeObra: 0, insumos: 0, maquinaria: 0, enBodega: 0, deRaya: 0, porDecir: new Map(), n: 0 });
    const x = ciclos.get(c.fin);
    x.total = sumarDinero(x.total, m); x.n++;
    x.momentos[momento] = sumarDinero(x.momentos[momento], m);
    x.manoDeObra = sumarDinero(x.manoDeObra, a.costoMO || 0); x.insumos = sumarDinero(x.insumos, a.costoInsumos || 0); x.maquinaria = sumarDinero(x.maquinaria, a.costoMaq || 0);
    if (a.esBodega) x.enBodega = sumarDinero(x.enBodega, m);
    if (a._deRaya) x.deRaya = sumarDinero(x.deRaya, m);
    if (por === "por_decir") { const k = a.tipo || "Trabajo"; const p = x.porDecir.get(k) || { actividad: k, total: 0, n: 0 }; p.total = sumarDinero(p.total, m); p.n++; x.porDecir.set(k, p); }
  }
  return [...ciclos.values()].sort((a, b) => b.fin - a.fin).map(x => ({ ...x, porDecir: [...x.porDecir.values()].sort((a, b) => b.total - a.total) }));
}
