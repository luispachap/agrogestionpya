// ============================================================
// DE LA RAYA AL COSTO (Luis, 10 dic 2026: «los costos son lo que busco meter; si quedan como históricos y no hacen
// nada, no sirve de nada»; y «que se sepa exactamente cuál fue el costo histórico, no que se acumule todo a la misma
// cosecha de diferentes ciclos»).
//
// De la raya semanal de 2026 (excelRayas.js → histórico) sale el COSTO DE MANO DE OBRA de esas fechas:
//  · Lo que se le PAGÓ a cada persona esa semana (la columna «PAGO», `raya_pago`) se reparte, parejo y al centavo
//    (`repartirDinero`), entre los días que esa misma persona tiene escritos en ese mismo renglón.
//  · Cada día va a donde dice su celda: el lugar (RA4, SF3…) → la parcela que una persona dijo que es (`clave_parcela`);
//    BOD → la bodega del cultivo escrito; GEN → general. Así cae en el CICLO que esa parcela tenía ESE día (ciclos.js lo
//    decide por fecha y parcela); nunca se carga «a la cosecha» en general.
//  · Una falta, un descanso o «sin» no se lleva parte. Vacaciones, incapacidad o el día festivo sí (se pagaron), pero no
//    van a ninguna parcela: quedan aparte, a la vista.
//  · Lo que no se puede ubicar (un lugar que nadie ha dicho qué parcela es, un día sin lugar, un pago sin días) NO se
//    reparte a ojo: queda «sin parcela», con su porqué. Cuando alguien liga el lugar, el costo se mueve solo (se calcula).
//  · Sólo es el EFECTIVO: lo dispersado por transferencia no viene en la raya. Cada renglón lo dice.
//  · Lo que ya está registrado en la app no se cuenta dos veces, PERSONA POR PERSONA Y DÍA POR DÍA (22 dic): si la app ya
//    trae la mano de obra de esa persona ese día, esa parte de la raya no se cuenta (sale en `noContado`); los demás sí.
//
// Los renglones que salen tienen la forma de una actividad contable (`_deRaya`), SIN `trabajadorId`: son costo, no un
// día que Pagos al personal deba pagar (ese dinero ya se entregó). No se guardan: se calculan cada vez.
// ============================================================

import { recordar } from "./recordar.js";
import { repartirDinero, sumarDinero } from "./calculos.js";
import { canonica, normalizarClave, entradaEn } from "./claves.js";
import { nombreDelCatalogo } from "./actividades.js";
import { cultivoEn } from "./ciclos.js";
import { nombreDeCultivo, cultivoDeRaya } from "./cultivos.js";
import { momentoDe, esAjo } from "./cicloAgricola.js";
import { nuevoEvento, vigentes } from "./eventos.js";
import { destinoDicho, SIN_ACTIVIDAD } from "./trabajoDeRaya.js";
import { actividadDeTexto, ausenciaDeTexto, cultivoEnTexto, cultivoParecido, lugarEnTexto } from "./textoDeRaya.js";

const plano = recordar((v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim());

// Qué fue cada día escrito.
// «ISN» es «SIN» con dos letras volteadas (Luis, 18 dic; en la raya va entre dos «SIN» de la misma persona).
const FALTA = /^(FALTA|FALTO|FNJ|FAJ|SIN(?![A-Z]{2})|SN(?![A-Z]{2})|ISN\b|SNI\b|DESCANS|NO VINO|NO TRABAJ)/;
const PAGADO_SIN_TRABAJO = /^(VAC|DE VACACION|VACA[CS]ION|INCA|IN CA|ICAPA|PERMISO|DIA (PRIMERO|1)\b|FESTIVO)/;
export function claseDeDia(r) {
  const act = plano(r.actividad || r.claves?.[0] || ""), texto = plano(r.observacion || r.escrito?.actividad || "");
  if (act === "FNJ" || act === "FAJ" || (!r.actividad && FALTA.test(texto))) return "falta";
  if (act === "VAC" || (!r.actividad && PAGADO_SIN_TRABAJO.test(texto))) return "pagado_sin_trabajo";
  return "trabajo";
}

// Lo que el día dice que costó (Luis, 10 dic: «cuando dice 10x350 es una cuadrilla: tantas personas a tanto diario»;
// «49X40 12X12» es destajo: tantas piezas a tanto). Sólo la PRIMERA opción de «17X350 O 19X350»; «35O» es 350.
// El día de una persona nunca cuesta menos de esto: «300X12» son cajas a $12 y «150X40» lo que hizo una cuadrilla, no 300 ni 150 personas (24 dic).
const MINIMO_DE_UN_DIA = 100;
export function importeDelDia(d) {
  const t = plano(d?.escrito?.actividad || d?.observacion || "").replace(/(\d)O(?=\d|\b)/g, "$10").split(/\s+O\s+/)[0];
  const partes = [...t.matchAll(/(\d+)\s*[X×*]\s*\$?(\d+(?:\.\d+)?)/g)].map(m => ({ n: Number(m[1]), precio: Number(m[2]) })).filter(x => x.n > 0 && x.precio > 0);
  return { monto: partes.reduce((a, x) => a + x.n * x.precio, 0), partes };
}
// Trabajo del rancho que no es de una parcela: GO = mantenimiento (arreglar maquinaria, partes, albañilería, reparar),
// GA = ganado (ordenar, moler, alimentar). «TRAC ALTO» dice QUÉ tractor: se anota, no se inventa un vehículo.
export function trabajoGeneralDe(d) {
  const act = plano(d?.actividad || d?.claves?.[0] || ""), texto = plano(d?.escrito?.actividad || d?.observacion || "");
  const maquina = (texto.match(/\bTRAC(?:TOR)?\b\s*(.*)$/) || [])[1];
  const queMaquina = maquina !== undefined ? `Tractor${maquina ? " " + maquina.toLowerCase().replace(/\bcavina\b/, "cabina").replace(/\bsin ca\b/, "sin cabina") : ""}` : "";
  if (/^G[O0]/.test(act) || /^(ARREGLA|REPARA|BANDA)(?! [CS]IN?TILLA)/.test(texto)) return { que: "mantenimiento", ...(queMaquina ? { maquina: queMaquina } : {}) };
  if (/^GA/.test(act)) return { que: "ganado" };
  return null;
}

// Con lo que ya se dijo en «Claves de las rayas» (MA = Maíz amarillo, TR = Jitomate, CHLES = Chiles…) manda lo dicho; si
// no, la familia por cómo empieza. El nombre que sale es el del cultivo, no cómo se escribió («Chiles» → Chile).
export function cultivoConCatalogo(escrito, catalogo = new Map()) {
  const t = String(escrito || "").replace(/\d+\s*[X×]\s*\d+(\.\d+)?/gi, " ").replace(/\+?\s*FLETE\b/gi, " ").trim(), p = t.split(/\s+/);
  for (const intento of [t, p[0], p.slice(0, 2).join(" ")]) {
    if (!intento) continue;
    const e = catalogo.get(normalizarClave(intento).clave);
    if (e?.clase === "cultivo" && e.significado) return nombreDeCultivo(e.significado);
  }
  return cultivoDeRaya(t) ? nombreDeCultivo(t) : "";   // «MAIZ AMARILLO» escrito completo es Maíz amarillo, no Maíz a secas
}
export { nombreDeCultivo, cultivoDeRaya };

/* ── Las personas de la raya ── Un nombre escrito («FEDERICO LOMAS») todavía no es una persona de la app. Una persona dice
   quién es (`persona_de_raya`): alguien del catálogo, o se da de alta como alguien que ya no trabaja. No cambia el costo
   (el costo va por lugar y fecha); deja ligado el historial a una persona. */
export const T_PERSONA_RAYA = "persona_de_raya";
export const llaveDeNombre = (n) => plano(n).replace(/[^A-Z ]/g, "").replace(/\s+/g, " ").trim();
export function personasDeRayaLigadas(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_PERSONA_RAYA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id))))
    m.set(e.datos.nombre, { nombre: e.datos.nombre, escrito: e.datos.escrito || e.datos.nombre, trabajadorId: e.datos.trabajadorId, quien: e.quien?.nombre || "", fecha: e.fecha || "" });
  return m;
}
// LA DISPERSIÓN QUE NO VIENE EN LA RAYA (Luis, 12 dic: «sí, mételas»). La raya trae sólo el efectivo; a quien además se le
// dispersa por transferencia, una persona dice cuánto por semana y desde qué semana (`dispersion_de_raya`). Es una
// ESTIMACIÓN (el importe de una lista de nómina, supuesto igual cada semana) y así se dice en cada renglón. Vale lo último
// dicho por persona y «desde»; con importe cero se quita. No es un pago ni mueve dinero: sólo completa el costo.
export const T_DISPERSION_RAYA = "dispersion_de_raya";
export function decirDispersionDeRaya({ nombre, monto, desde = "", hasta = "", fuente = "", quien, cuando, fecha, azar }) {
  const n = llaveDeNombre(nombre), m = Number(monto);
  if (!n) return { ok: false, dice: "Falta el nombre, como viene en la raya." };
  if (!Number.isFinite(m) || m < 0) return { ok: false, dice: "El importe por semana tiene que ser un número (cero para quitarla)." };
  if (desde && !/^\d{4}-\d{2}-\d{2}$/.test(desde)) return { ok: false, dice: "La fecha «desde» va como 2026-10-17." };
  if (hasta && !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) return { ok: false, dice: "La fecha «hasta» va como 2026-10-17." };
  return { ok: true, evento: nuevoEvento({ tipo: T_DISPERSION_RAYA, cuando, fecha, quien, azar, datos: { nombre: n, escrito: String(nombre).trim(), monto: m, desde, hasta, fuente: String(fuente || "").trim() } }) };
}
export function dispersionesDeRaya(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_DISPERSION_RAYA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id)))) {
    const d = e.datos, lista = (m.get(d.nombre) || []).filter(x => x.desde !== (d.desde || ""));
    if (Number(d.monto) > 0) lista.push({ nombre: d.nombre, escrito: d.escrito || d.nombre, monto: Number(d.monto), desde: d.desde || "", hasta: d.hasta || "", fuente: d.fuente || "", quien: e.quien?.nombre || "", fecha: e.fecha || "" });
    if (lista.length) m.set(d.nombre, lista); else m.delete(d.nombre);
  }
  return m;
}
// Lo dispersado a esa persona en la semana de ese pago: la regla con el «desde» más reciente que la cubre.
function dispersionDe(p, dispersiones) {
  const lista = dispersiones.get(llaveDeNombre(p.contraparte)); if (!lista) return 0;
  const dia = p.semana?.hasta || p.fecha || "";
  const r = lista.filter(x => (!x.desde || dia >= x.desde) && (!x.hasta || dia <= x.hasta)).sort((a, b) => b.desde.localeCompare(a.desde))[0];
  return r ? r.monto : 0;
}
// Pegado de un jalón: un renglón por persona, «NOMBRE, importe por semana, desde» (la fecha es opcional).
export function leerDispersionesPegadas(texto) {
  const ok = [], mal = [];
  for (const l of String(texto || "").split(/\n/).map(x => x.trim()).filter(Boolean)) {
    // El importe puede venir como $2,395.00: se busca el número al final (y la fecha después, si viene), no se parte por comas.
    const m = l.match(/^(.*?)[\s,;|]+\$?\s*(\d[\d,]*(?:\.\d+)?)(?:[\s,;|]+(\d{4}-\d{2}-\d{2}))?$/);
    const nombre = m ? m[1].replace(/[\s,;|]+$/, "").trim() : "", monto = m ? Number(m[2].replace(/,/g, "")) : NaN;
    if (!m || !nombre || !/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(nombre) || !Number.isFinite(monto)) mal.push(l); else ok.push({ nombre, monto, desde: m[3] || "" });
  }
  return { ok, mal };
}
export function ligarPersonaDeRaya({ nombre, trabajadorId, trabajadores = [], quien, cuando, fecha, azar }) {
  const n = llaveDeNombre(nombre);
  if (!n) return { ok: false, dice: "Falta el nombre." };
  if (!trabajadorId || !trabajadores.some(t => t.id === trabajadorId)) return { ok: false, dice: "Falta decir quién es." };
  return { ok: true, evento: nuevoEvento({ tipo: T_PERSONA_RAYA, cuando, fecha, quien, azar, datos: { nombre: n, escrito: String(nombre).trim(), trabajadorId } }) };
}
// La ficha de quien sale en la raya y ya no está en el catálogo: sin PIN, sin sueldo y como que ya no trabaja aquí
// (Luis, 10 dic: «alta como que ya no trabajan»). No entra a pagos, checador ni asistencia.
export function altaDeQuienYaNoTrabaja({ nombre, desde, hasta, id }) {
  const bonito = String(nombre).trim().toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());
  return { id, nombre: bonito, activo: false, estado: "baja", deRaya: true, rayaDesde: desde || null, rayaHasta: hasta || null, categoria: "jornalero", nota: `Sale en la raya de ${desde || "?"} a ${hasta || "?"}; se dio de alta para que su historial quede ligado. No trabaja aquí hoy.` };
}
// Quién del catálogo podría ser (sólo se PROPONE): el nombre o el apodo al principio del nombre escrito.
export function quienPodriaSer(nombre, trabajadores = []) {
  const t = llaveDeNombre(nombre).split(" ");
  return trabajadores.filter(x => {
    const n = llaveDeNombre(x.nombre).split(" ").filter(Boolean); if (!n.length || !t[0]) return false;
    if (n.join(" ") === t.join(" ")) return true;
    if (n.length >= 2 && n.every(p => t.includes(p))) return true;
    return n[0].length >= 4 && t[0].startsWith(n[0]) && (n.length === 1 || t.includes(n[1]));
  }).map(x => x.id);
}

/* ── El cálculo ── */
// El NOMBRE de la actividad de un día de la raya (Luis, 17 dic: al enseñarle el detalle a su papá salían «A08», «GO1»):
// la clave se lee con lo que una persona ya dijo que significa (`clave_aprendida`), en ESA fecha. Lo que nadie ha dicho
// se queda escrito como venía: no se inventa. La clave original no se pierde (`_deRaya.clave`).
const enPalabras = (t) => { const x = String(t || "").trim(); return x && x === x.toUpperCase() ? x.charAt(0) + x.slice(1).toLowerCase() : x; };
export function nombreDeActividad(escrita, catalogo = new Map(), fecha = null) {
  const c = String(escrita ?? "").trim();
  if (!c) return "";
  let e = entradaEn(catalogo.get(canonica(c, catalogo)), fecha);
  if (e?.significado && e.clase !== "ubicacion" && catalogo.has(normalizarClave(e.significado).clave)) e = entradaEn(catalogo.get(canonica(e.significado, catalogo)), fecha) || e;   // una clave que se dijo que es otra
  return e?.significado && e.clase !== "ubicacion" && e.clase !== "cultivo" ? nombreDelCatalogo(enPalabras(e.significado)) : c;   // y con el nombre del catálogo: «Deshierbar» es «Deshierbe»
}

// El nombre del día: la clave que una persona ya dijo; si no hay clave conocida, lo escrito leído por su verbo
// (`textoDeRaya.js`: «AFLOJA FRIJOL RA51» → Aflojar, «GO1 TRAC ALTO» → Arreglar maquinaria, «VACASIONES» → Vacaciones);
// si tampoco, como venía.
export function nombreDelDia(d, cd = { clave: d?.actividad || "" }, catalogo = new Map(), fecha = null) {
  const porClave = cd.clave ? nombreDeActividad(cd.clave, catalogo, fecha) : "";
  if (porClave && porClave !== String(cd.clave).trim()) return porClave;
  const texto = d?.escrito?.actividad || d?.observacion || "";
  const lt = actividadDeTexto(texto) || (cd.clave ? actividadDeTexto(cd.clave) : null);
  if (lt) return nombreDelCatalogo(lt.nombre);   // escrita con letra es la misma que con su clave: «EMPACAR» es Empaque
  return porClave || texto || "Trabajo";
}

// UNA CLAVE MAL ESCRITA SE LEE POR LO QUE ESA PERSONA HIZO ESA SEMANA (Luis, 18 dic: «busca y relaciona por lógica, AA08 ha
// de ser que se les fue una A de más… A62 ha de ser A26 pero se fue chueco… 24 SF3 ha de ser A24… revisa con las demás
// actividades de la misma semana a ver si coincide»). Sólo para una clave que nadie ha dicho qué es: se prueban las
// formas en que se suele escribir mal (letra repetida, dos números volteados, el número sin la A) y se acepta UNA sola,
// y sólo si esa misma persona la escribió en otro día de la misma semana y es una clave conocida. Si no, se queda como
// venía. Lo escrito no cambia (`_deRaya.clave`) y queda dicho por qué se leyó así (`_deRaya.corregida`).
export function claveDelDia(d, semana = [], catalogo = new Map()) {
  const k = normalizarClave(d?.actividad || "").clave;
  if (k && catalogo.get(canonica(k, catalogo))) return { clave: d.actividad };
  // Errores de dedo que no dejan duda (Luis, 18 dic): «A0A19» y «A013» son A19 y A13; «A1O» es A10 (O por cero). Si sale
  // UNA clave de actividad conocida, ésa es.
  const arreglar = (x) => [...new Set([x.replace(/^A0A(\d{2})$/, "A$1"), x.replace(/^A0(\d{2})$/, "A$1"), x.replace(/^(A\d)O$/, "$10"), x.replace(/^AO(\d)$/, "A0$1")])].filter(y => y !== x && catalogo.get(canonica(y, catalogo))?.clase === "actividad");
  const escritaK = k || (String(d?.escrito?.actividad || "").toUpperCase().split(/\s+/)[0] || "");
  if (escritaK) {
    const arreglos = arreglar(escritaK);
    if (arreglos.length === 1) return { clave: arreglos[0], corregida: { escrita: escritaK, leida: arreglos[0], porque: `«${escritaK}» es ${arreglos[0]} mal tecleada.` } };
  }
  const candidatas = new Set();
  if (k) {
    candidatas.add(k.replace(/^([A-Z])\1+/, "$1"));
    const m = k.match(/^([A-Z]+)(\d)(\d)$/); if (m) candidatas.add(`${m[1]}${m[3]}${m[2]}`);
  } else {   // sin clave leída: se busca en lo escrito («AA08 DJ1 AJOS», «24 SF3 AJOS», «INISIA A08 RA4»)
    // Un número suelto sólo es la clave sin su A si va PRIMERO («24 SF3»): «NARAN 1» es Naranjo 1, no A01.
    String(d?.escrito?.actividad || "").toUpperCase().split(/\s+/).forEach((t, i) => {
      if (/^\d{1,2}$/.test(t)) { if (i === 0) candidatas.add(`A${t.padStart(2, "0")}`); }
      else if (/^[A-Z]{1,3}\d{1,2}$/.test(t)) { const x = normalizarClave(t).clave; candidatas.add(x); candidatas.add(x.replace(/^([A-Z])\1+/, "$1")); }
      else if (/^[A-Z]\d{2}\.?[A-Z]+$/.test(t)) candidatas.add(t.slice(0, 3));   // «A23GEN», «A23.GEN»: la clave pegada al lugar
    });
  }
  candidatas.delete(k);
  // Una clave que SÍ se conoce, escrita dentro del renglón («SF3 A12 SINTILLA AJOS»), es la del día: sólo se leyó mal la columna.
  if (!k) { const exactas = [...candidatas].filter(c => /^[A-Z]{1,2}\d{1,2}$/.test(c) && catalogo.get(canonica(c, catalogo))?.clase === "actividad");
    if (exactas.length === 1) return { clave: exactas[0], corregida: { escrita: d?.escrito?.actividad || "", leida: exactas[0], porque: `La clave ${exactas[0]} venía escrita en el renglón.` } }; }
  const enLaSemana = new Set(semana.filter(x => x !== d).map(x => normalizarClave(x.actividad || "").clave).filter(Boolean));
  const buenas = [...candidatas].filter(c => enLaSemana.has(c) && catalogo.get(canonica(c, catalogo)));
  if (buenas.length !== 1) return { clave: d?.actividad || "" };
  return { clave: buenas[0], corregida: { escrita: d?.actividad || d?.escrito?.actividad || "", leida: buenas[0], porque: `La misma persona escribió ${buenas[0]} otros días de esa semana.` } };
}

// LO QUE UN DÍA NO DICE, LO DICE SU SEMANA (Luis, 18 dic: «casi todas las cosas que no tienen explicación sí la tienen
// viendo el contexto de la semana… entiende la operación del rancho»). Para un día que no se entiende solo:
//   1. una frase escrita una palabra por día («ARMA» · «TRCTOR» · «90» = armar el tractor 90) se lee junta;
//   2. si aun así no se entiende («~~~~», «ACTIVIDAD UVICASION»), es lo que esa persona hizo el día de antes y el de
//      después, si los dos dicen lo mismo (o sólo hay uno).
// El día conserva lo escrito (`_deRaya.escrito`) y dice cómo se leyó (`_deRaya.leidoComo`).
// Trae su clave (aunque nadie haya dicho todavía qué es) o el lugar: eso ya es suyo, no se le cambia por el de al lado.
const conocida = (d) => !!normalizarClave(d.actividad || "").clave || !!lugarDe(d);
const seEntiende = (d, catalogo) => conocida(d, catalogo) || !!claveDelDia(d, [d], catalogo).clave || !!actividadDeTexto(d.escrito?.actividad || d.observacion || "") || claseDeDia(d) !== "trabajo";
export function leerConLaSemana(dias = [], catalogo = new Map(), ligas = new Map(), comun = null) {
  const salen = [...dias], texto = (d) => String(d.escrito?.actividad || d.observacion || "").trim();
  // Tramos de días seguidos sin clave ni lugar (texto suelto): si alguno no se entiende solo, se lee la frase junta.
  const suelto = (d) => !conocida(d) && claseDeDia(d) === "trabajo" && !!texto(d);
  for (let i = 0; i < dias.length; i++) {
    if (!suelto(dias[i])) continue;
    let j = i; while (j + 1 < dias.length && suelto(dias[j + 1])) j++;
    const tramo = dias.slice(i, j + 1);
    if (j > i && tramo.some(x => !seEntiende(x, catalogo))) {
      const frase = tramo.map(texto).join(" "), lt = actividadDeTexto(frase);
      if (lt) for (let k = i; k <= j; k++) if (!seEntiende(dias[k], catalogo)) salen[k] = { ...dias[k], actividad: null, escrito: { ...(dias[k].escrito || {}), actividad: frase }, observacion: frase, _leidoComo: `se leyó junto con los días de al lado: «${frase}»` };
    }
    i = j;
  }
  // Trae el lugar pero no la actividad («SF1A AJOS», «RA1 AJO 57 X40»): la actividad es la del día de antes y el de
  // después (si es la misma); el lugar y el cultivo se quedan los suyos.
  for (let i = 0; i < dias.length; i++) {
    const d = dias[i];
    if (salen[i] !== d || normalizarClave(d.actividad || "").clave || claseDeDia(d) !== "trabajo" || actividadDeTexto(texto(d)) || claveDelDia(d, [d], catalogo).clave) continue;
    const t = texto(d); if (!lugarDe(d) && !lugarEnTexto(t, catalogo, ligas)) continue;
    const conClave = (x) => x !== d && normalizarClave(x.actividad || "").clave && claseDeDia(x) === "trabajo";
    const antes = [...dias.slice(0, i)].reverse().find(conClave), despues = dias.slice(i + 1).find(conClave);
    const usa = antes && despues ? (normalizarClave(antes.actividad).clave === normalizarClave(despues.actividad).clave ? antes : null) : antes || despues;
    if (usa) salen[i] = { ...d, actividad: usa.actividad, _leidoComo: `traía el lugar sin la actividad: es ${usa.actividad}, lo que esa persona hizo ${antes && despues ? "el día de antes y el de después" : antes ? "el día de antes" : "el día de después"}` };
  }
  for (let i = 0; i < dias.length; i++) {
    if (salen[i] !== dias[i] || seEntiende(dias[i], catalogo)) continue;
    const antes = [...dias.slice(0, i)].reverse().find(x => seEntiende(x, catalogo) && claseDeDia(x) === "trabajo"), despues = dias.slice(i + 1).find(x => seEntiende(x, catalogo) && claseDeDia(x) === "trabajo");
    const igual = (a, b) => texto(a).toUpperCase() === texto(b).toUpperCase() || (a.actividad && a.actividad === b.actividad && lugarDe(a) === lugarDe(b));
    const usa = antes && despues ? (igual(antes, despues) ? antes : null) : antes || despues;
    if (usa) salen[i] = { ...usa, fecha: dias[i].fecha, dia: dias[i].dia, _leidoComo: `no se entendía («${texto(dias[i])}»): es lo que esa persona hizo ${antes && despues ? "el día de antes y el de después" : antes ? "el día de antes" : "el día de después"}` };
    // Sin nada al lado que lo diga («ACTIVIDAD UVICASION»): lo que más se hizo esa semana en el rancho (Luis, 18 dic).
    else if (comun && !seEntiende(dias[i], catalogo)) salen[i] = { ...comun, fecha: dias[i].fecha, dia: dias[i].dia, _leidoComo: `no se entendía («${texto(dias[i])}»): es lo que más se hizo esa semana en el rancho («${texto(comun)}»)` };
  }
  return salen;
}

export function costoDeLaRaya({ historico = [], catalogo = new Map(), ligas = new Map(), parcelas = [], siembras = [], deLaApp = [], personas: ligadas = new Map(), dispersiones = new Map(), dispersadoExacto = null, yaGenerada = null, aguinaldoGenerado = null, trabajoDicho = null, yaEnLaSemana = null, fichas = new Map() } = {}) {
  // Para los lugares escritos sin número («CARRETERA»): qué cultivo tenía cada parcela en una fecha. Primero el ciclo del
  // Calendario; si no hay, lo que la propia raya dice de esa parcela por su código con número (CA1, CA2), con un mes de margen.
  const deLaRaya = ciclosDeLaRaya({ historico, catalogo, ligas });
  const cultivoDeParcela = (pid, fecha) => {
    const c = cultivoEn(siembras, pid, fecha); if (c.cultivo) return c.cultivo;
    const m = (f, n) => new Date(Date.parse(f) + n * 864e5).toISOString().slice(0, 10);
    const cerca = (x) => m(x.desde, -30) <= fecha && fecha <= m(x.hasta, 30);
    // Primero lo escrito con el lugar exacto; si no, lo escrito con el lugar sin número que la incluye (NARANJO).
    for (const r of [deLaRaya.filter(x => x.parcelaId === pid && cerca(x)), deLaRaya.filter(x => (x.parcelaIds || []).includes(pid) && cerca(x))]) {
      const cs = [...new Set(r.map(x => x.cultivo))]; if (cs.length === 1) return cs[0]; if (cs.length > 1) return "";
    }
    return "";
  };
  const ctx = { catalogo, ligas, existe: new Set(parcelas.map(p => p.id)), nombre: new Map(parcelas.map(p => [p.id, p.nombre])), cultivoDeParcela, cultivoEnCalendario: (pid, fecha) => cultivoEn(siembras, pid, fecha).cultivo || "" };
  const pagos = historico.filter(h => h.clase === "raya_pago" && (Number(h.monto) > 0 || Number(h.dispersion) > 0));
  const dias = new Map();
  for (const h of historico) if (h.clase === "raya" && h.hoja && h.renglon) { const k = `${h.documento}|${h.hoja}|${h.renglon}`; if (!dias.has(k)) dias.set(k, []); dias.get(k).push(h); }
  const actividades = [], noContado = [], vacaciones = [], aguinaldos = []; let total = 0, dispersado = 0, dispersadoDeLista = 0;
  // LO QUE SE LE ENTREGÓ A CADA QUIEN (23 dic, para el flujo de efectivo; src/dineroMovido.js). El costo de arriba deja
  // fuera los días que la app ya trae; el DINERO de la raya, no: ese sábado se pagó completo.
  const entregas = [], entrega = (p, clase, extra = 0, mas = {}) => { const ab = Number(p.abono) || 0;
    entregas.push({ id: `raya-pago:${p.documento}:${p.hoja}:${p.renglon}`, fecha: p.fecha || p.semana?.hasta || "", semana: p.semana || null, nombre: p.contraparte || "", trabajadorId: ligadas.get(llaveDeNombre(p.contraparte))?.trabajadorId || "",
      clase, efectivo: Number(p.monto) || 0, transferencia: extra, abono: ab > 0 ? ab : 0, prestado: ab < 0 ? -ab : 0, cuadrilla: /^cuadrilla /i.test(p.contraparte || ""), documento: p.documento, hoja: p.hoja, renglon: p.renglon, ...mas }); };
  // Quien esa semana no cobró pero abonó, a quien sólo se le prestó (un abono en negativo) y el préstamo que venía sumado con
  // la raya («PRESTAMO …»): nada de eso es costo, pero ese dinero sí cambió de mano.
  for (const p of historico) {
    if (p.clase === "raya_pago" && !(Number(p.monto) > 0) && !(Number(p.dispersion) > 0) && Number(p.abono)) entrega(p, "nomina");
    else if (p.clase === "raya_aguinaldo" && !p.pendiente) {
      // El aguinaldo que trae la hoja: salió lo que se le dio ya sin lo que debía. Si era a él a quien se le debía, eso va aparte.
      const debia = Math.max(0, Number(p.adeudos) || 0), seLeDebia = Math.max(0, -(Number(p.adeudos) || 0)), neto = Math.max(0, sumarDinero(Number(p.aguinaldo) || 0, -debia)), transf = Number(p.transferencia) || 0;
      const deAguinaldo = Math.min(transf, neto), deLoDemas = Math.min(sumarDinero(transf, -deAguinaldo), seLeDebia), cual = `${p.documento}:${p.hoja}:${p.renglon}`;
      if (neto > 0) entrega({ ...p, monto: sumarDinero(neto, -deAguinaldo), abono: 0 }, "aguinaldo", deAguinaldo, { id: `raya-aguinaldo:${cual}` });
      if (seLeDebia > 0) entrega({ ...p, monto: sumarDinero(seLeDebia, -deLoDemas), abono: 0 }, "debia", deLoDemas, { id: `raya-debia:${cual}` });
    } else if (p.clase === "prestamo_raya" && p.enLaRaya && Number(p.prestamo) > 0) entrega({ ...p, monto: p.prestamo, abono: 0 }, "prestamo", 0, { id: `raya-prestamo:${p.documento}:${p.hoja}:${p.renglon}` });
  }
  // ¿Ese día de esa persona ya lo trae la app? Quien está ligado se busca por persona. A quien nadie ha dicho quién es, y a
  // una cuadrilla («17X350»), no se le puede buscar: si ese día la app trae a alguien que tampoco es de la raya (o una
  // cuadrilla), no se cuenta aquí —podría ser el mismo— y se dice.
  // Una persona sale en las rayas con varios nombres, así que quien viene sin ligar puede ser cualquiera de los que la app trae esa semana y que NO
  // salen en esa hoja con un nombre ya ligado (25 dic: antes, con que tuviera OTRO nombre ligado, se daba por hecho que no era él, y sus días
  // costaban en la app y en la raya). Si uno de ellos se llama igual en su ficha, se toma por él para no contar doble: no se liga a nadie.
  const enLaApp = new Set(deLaApp.map(x => `${x.trabajadorId || ""}|${x.fecha}`)), conCuadrilla = new Set(deLaApp.filter(x => !x.trabajadorId).map(x => x.fecha)), porHoja = new Map();
  const semanaDeLaHoja = (p) => (p.semana?.desde ? p.semana : { desde: p.fecha, hasta: p.fecha }), ligado = (nombre) => ligadas.get(llaveDeNombre(nombre))?.trabajadorId || "", esDeCuadrilla = (nombre) => /^cuadrilla /i.test(nombre || "");
  const sueltosDe = (p) => {
    const k = `${p.documento}|${p.hoja}`; if (porHoja.has(k)) return porHoja.get(k);
    const { desde, hasta } = semanaDeLaHoja(p), suyos = pagos.filter(x => `${x.documento}|${x.hoja}` === k), conNombre = new Set(suyos.map(x => ligado(x.contraparte)).filter(Boolean));
    const quedan = new Set(deLaApp.filter(x => x.trabajadorId && x.fecha >= desde && x.fecha <= hasta && !conNombre.has(x.trabajadorId)).map(x => x.trabajadorId)), seLlama = new Map();
    for (const x of suyos) { const n = llaveDeNombre(x.contraparte); if (!n || ligado(x.contraparte) || esDeCuadrilla(x.contraparte) || seLlama.has(n)) continue;
      const id = [...quedan].find(q => llaveDeNombre(fichas.get(q) || "") === n); if (id) { seLlama.set(n, id); quedan.delete(id); } }
    const r = { seLlama, quedan, yaTomado: 0 }; porHoja.set(k, r); return r;
  };
  const PODRIA_SER = "que no está ligado a un nombre de la raya: di quién es esta persona para saber si es la misma.", PARECE = (id) => `Parece que es «${fichas.get(id)}», que en la app ya tiene registrado`;
  const yaEnLaApp = (p, fecha, esCuadrilla) => {
    if (esCuadrilla) return enLaApp.has(`|${fecha}`) ? "Ese día la app ya trae el trabajo de una cuadrilla." : "";
    const id = ligado(p.contraparte); if (id) return enLaApp.has(`${id}|${fecha}`) ? "Ese día de esa persona ya está registrado en la app." : "";
    const s = sueltosDe(p), igual = s.seLlama.get(llaveDeNombre(p.contraparte));
    if (igual) return enLaApp.has(`${igual}|${fecha}`) ? `${PARECE(igual)} ese día: di quién es esta persona para estar seguros.` : "";
    return [...s.quedan].some(q => enLaApp.has(`${q}|${fecha}`)) ? `Ese día la app ya trae a alguien ${PODRIA_SER}` : "";
  };
  const comunes = new Map();
  const masComunDe = (p) => {
    const k = `${p.documento}|${p.hoja}`; if (comunes.has(k)) return comunes.get(k);
    const cuenta = new Map();
    for (const [kk, ds] of dias) if (kk.startsWith(`${k}|`)) for (const d of ds) {
      if (claseDeDia(d) !== "trabajo" || !normalizarClave(d.actividad || "").clave || !catalogo.get(canonica(normalizarClave(d.actividad).clave, catalogo))) continue;
      const llave = `${normalizarClave(d.actividad).clave}|${lugarDe(d)}|${d.cultivoEscrito || ""}`, x = cuenta.get(llave) || { n: 0, d }; x.n++; cuenta.set(llave, x);
    }
    const top = [...cuenta.values()].sort((a, b) => b.n - a.n)[0]?.d || null;
    comunes.set(k, top); return top;
  };
  for (const p of pagos) {
    const k = `${p.documento}|${p.hoja}|${p.renglon}`, suyos = (dias.get(k) || []).filter(d => d.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const base = { documento: p.documento, hoja: p.hoja, renglon: p.renglon, semana: p.semana || null, nombre: p.contraparte, pagoSemana: Number(p.monto), soloEfectivo: true };
    total = sumarDinero(total, p.monto);
    const cuentan = suyos.filter(d => claseDeDia(d) !== "falta");
    const renglon = (fecha, monto, destino0, d, porque0, cd = d ? claveDelDia(d, suyos, catalogo) : null) => { let destino = destino0, porque = porque0, tipo = d ? nombreDelDia(d, cd, catalogo, fecha) : (porque0 && /aguinaldo/i.test(porque0) ? "Aguinaldo" : "Pago sin días escritos");
      // Lo que la hoja no dice y una persona ya dijo (trabajoDeRaya.js): una cuadrilla, quien cobró sin días escritos, un día sin lugar.
      const calla = tipo !== "Aguinaldo" && (!d || !!destino._sinLugar || (/·/.test(p.contraparte || "") && !destino.parcelaId && !destino._ausencia)), dicho = calla ? trabajoDicho?.(p.contraparte, fecha, !d) || null : null;
      if (destino._sinLugar) { destino = { ...destino }; delete destino._sinLugar; }
      if (dicho) { destino = { ...destino, _general: undefined, esBodega: undefined, cultivoBodega: undefined, ...destinoDicho(dicho, destino.cultivo || "") }; porque = undefined; if (SIN_ACTIVIDAD.has(tipo) && dicho.actividad) tipo = dicho.actividad; }
      actividades.push({
      id: `raya:${p.documento}:${p.hoja}:${p.renglon}:${fecha}${d?.corte ? `:${d.corte}` : ""}`, fecha, tipo, horas: null,
      trabajadorNombre: p.contraparte, insumos: [], costoInsumos: 0, costoMaq: 0, costoMO: monto, costoTotal: monto, ...destino,
      _deRaya: { ...base, escrito: d?.escrito?.actividad || "", clave: d?.actividad || "", ...(Number(d?.peso) > 0 && Number(d.peso) < 1 ? { peso: Number(d.peso) } : {}), ...(cd?.corregida ? { corregida: cd.corregida } : {}), lugar: d ? lugarDe(d) : "", cultivoEscrito: d?.cultivoEscrito || "", ...(porque ? { porque } : {}), ...(destino._eleccion ? { eleccion: destino._eleccion } : {}), ...(destino._cuenta ? { cuenta: destino._cuenta } : {}), ...(destino._general ? { general: destino._general } : {}), ...(destino._ausencia ? { ausencia: destino._ausencia } : {}), ...(destino._delTexto ? { delTexto: destino._delTexto } : {}), ...(!d ? { sinDias: true } : {}), ...(calla ? { sinLugar: true } : {}), ...(dicho ? { dicho: { id: dicho.id, quien: dicho.quien, cuando: dicho.cuando, ...(dicho.cultivo ? { conCultivo: true } : {}) } } : {}) } }); };
    // Un renglón cuyos días dicen «PRESTAMO» es dinero prestado, no trabajo: no es costo. Uno que dice «AGUINALDO» es una
    // prestación: costo de personal, pero de ninguna parcela.
    const texto = suyos.map(d => plano(d.observacion || d.escrito?.actividad || "")).join(" ");
    if (!suyos.some(d => d.actividad) && /P[RT]*E?STAMO/.test(texto)) { entrega(p, "prestamo"); noContado.push({ ...base, porque: "Sus días dicen «préstamo»: es dinero prestado, no trabajo. No es costo (queda en el histórico)." }); total = sumarDinero(total, -p.monto); continue; }
    // El de quien tiene cuenta de prestaciones ya se fue cargando al costo conforme lo generó: ese día sólo se paga (24 dic: costaba dos veces).
    if (/AGUINALDO/.test(texto) && aguinaldoGenerado?.(ligadas.get(llaveDeNombre(p.contraparte))?.trabajadorId, p.semana?.hasta || p.fecha)) {
      entrega(p, "aguinaldo"); aguinaldos.push({ trabajadorId: ligadas.get(llaveDeNombre(p.contraparte)).trabajadorId, fecha: p.semana?.hasta || p.fecha, monto: Number(p.monto), id: `raya-pago:${p.documento}:${p.hoja}:${p.renglon}` });
      noContado.push({ ...base, monto: Number(p.monto), porque: "Es su aguinaldo: su costo ya se fue cargando conforme lo generó (Pagos al personal, Prestaciones)." }); total = sumarDinero(total, -p.monto); continue; }
    if (/AGUINALDO/.test(texto)) { entrega(p, "aguinaldo"); renglon(p.semana?.hasta || p.fecha, Number(p.monto), { parcelaId: null }, null, "Es el aguinaldo: costo de personal, de ninguna parcela."); continue; }
    if (!cuentan.length) {
      // Sin días donde ponerlo, lo dispersado que viene escrito en el mismo renglón (la bitácora para nómina) cuenta igual.
      const escrita = Number(p.dispersion) > 0 ? Number(p.dispersion) : 0;
      if (escrita) { base.dispersion = escrita; base.deLista = true; base.soloEfectivo = false; total = sumarDinero(total, escrita); dispersado = sumarDinero(dispersado, escrita); dispersadoDeLista = sumarDinero(dispersadoDeLista, escrita); }
      entrega(p, "nomina", escrita);
      // LO QUE LA APP YA TRAE DE ESA SEMANA NO CUESTA OTRA VEZ (25 dic): con los días en la app, en la hoja puede venir sólo cuánto se le
      // pagó, y ese pago entraba completo además de los días. De quien se sabe quién es (o se llama igual que alguien que no sale en la hoja),
      // aquí va sólo lo que pase de lo registrado; de quien no se sabe, se quita a lo más lo que la app trae de los que podrían ser él. Se dice.
      const pagado = sumarDinero(p.monto, escrita), sem = semanaDeLaHoja(p), hastaF = sem.hasta || p.fecha, esCuadrilla = esDeCuadrilla(p.contraparte), suelto = esCuadrilla || ligado(p.contraparte) ? null : sueltosDe(p), igual = suelto?.seLlama.get(llaveDeNombre(p.contraparte)) || "", quien = ligado(p.contraparte) || igual, enApp = (id) => yaEnLaSemana?.(id, sem) || 0;
      const podriaSer = suelto && !igual ? Math.max(0, sumarDinero([...suelto.quedan].map(enApp), -suelto.yaTomado)) : 0;
      const cubre = quien ? Math.min(pagado, enApp(quien)) : esCuadrilla ? ([...conCuadrilla].some(f => f >= sem.desde && f <= hastaF) ? pagado : 0) : Math.min(pagado, podriaSer), resto = sumarDinero(pagado, -cubre);
      if (cubre > 0) { if (suelto && !igual) suelto.yaTomado = sumarDinero(suelto.yaTomado, cubre);
        noContado.push({ ...base, fecha: hastaF, monto: cubre, porque: igual ? `${PARECE(igual)} parte de esa semana: di quién es esta persona para estar seguros.` : quien ? "Sus días de esa semana ya están registrados en la app." : esCuadrilla ? "Esa semana la app ya trae el trabajo de una cuadrilla." : `Esa semana la app ya trae a alguien ${PODRIA_SER}` });
        total = sumarDinero(total, -cubre); if (escrita) { const suya = sumarDinero(escrita * cubre / pagado); dispersado = sumarDinero(dispersado, -suya); dispersadoDeLista = sumarDinero(dispersadoDeLista, -suya); } }
      if (resto > 0.004) renglon(hastaF, resto, { parcelaId: null }, null, cubre > 0 ? "Se le pagó más de lo que la app trae registrado de esa semana, y la hoja no dice de qué días." : suyos.length ? "Todos sus días dicen falta o descanso: lo pagado no se puede poner en ningún día." : "Lo pagado no trae días escritos en ese renglón."); continue; }
    // Lo dispersado de esa semana (estimado) se suma a lo pagado y se reparte igual que el efectivo.
    // Si la lista de nómina firmada de esa semana dice cuánto se le dispersó, vale ESO (exacto, aunque sea cero); si no,
    // la estimación de siempre (src/listaNomina.js).
    // La bitácora para nómina trae lo dispersado escrito en el mismo renglón: vale eso.
    const exacto = p.dispersion != null ? Number(p.dispersion) : typeof dispersadoExacto === "function" ? dispersadoExacto(p) : null;
    const extra = exacto ?? dispersionDe(p, dispersiones), pagado = sumarDinero(p.monto, extra);
    entrega(p, "nomina", extra, extra > 0 && exacto == null ? { estimado: true } : {});
    if (extra > 0) { base.dispersion = extra; base.estimado = exacto == null; if (exacto != null) base.deLista = true; base.soloEfectivo = false; total = sumarDinero(total, extra); dispersado = sumarDinero(dispersado, extra); if (exacto != null) dispersadoDeLista = sumarDinero(dispersadoDeLista, extra); }
    // Parejo entre sus días; pero si los días dicen cuánto costaron (cuadrilla «17X350», destajo «49X40»), en ESA proporción.
    const importes = cuentan.map(importeDelDia), conImporte = importes.some(x => x.monto > 0);
    const partes = repartirDinero(pagado, conImporte ? importes.map(x => x.monto) : cuentan.map(d => Number(d.peso) > 0 ? Number(d.peso) : 1));
    const leidos = leerConLaSemana(cuentan, catalogo, ligas, masComunDe(p));
    cuentan.forEach((d0, i) => {
      const d = leidos[i];
      const clase = claseDeDia(d), ausencia = clase === "pagado_sin_trabajo" ? ausenciaDeTexto(d.observacion || d.escrito?.actividad || "") || (plano(d.actividad) === "VAC" ? "Vacaciones" : "Ausencia pagada") : "";
      let ya = partes[i] ? yaEnLaApp(p, d.fecha, importes[i].partes.length === 1 && importes[i].partes[0].n > 1 && importes[i].partes[0].precio >= 100) : "";
      const suyo = ligadas.get(llaveDeNombre(p.contraparte))?.trabajadorId;
      // Vacaciones de quien tiene cuenta de prestaciones: su costo ya se cargó conforme las generó, y ese día queda como tomado en su cuenta.
      if (partes[i] && !ya && ausencia === "Vacaciones" && yaGenerada?.(suyo, d.fecha)) { ya = "Son sus vacaciones: su costo ya se fue cargando conforme las generó (Pagos al personal, Prestaciones)."; vacaciones.push({ trabajadorId: suyo, fecha: d.fecha, monto: partes[i] }); }
      if (ya) {
        // De lo que no se cuenta, lo que era dispersión también sale de esa cifra.
        const deDispersion = extra > 0 && pagado ? sumarDinero(extra * partes[i] / pagado) : 0;
        noContado.push({ ...base, fecha: d.fecha, monto: partes[i], porque: ya });
        total = sumarDinero(total, -partes[i]); dispersado = sumarDinero(dispersado, -deDispersion); if (exacto != null) dispersadoDeLista = sumarDinero(dispersadoDeLista, -deDispersion);
        return;
      }
      if (clase === "pagado_sin_trabajo") return renglon(d.fecha, partes[i], { parcelaId: null, _ausencia: ausencia }, d, `Se pagó sin trabajar en una parcela (${d.observacion || d.escrito?.actividad || d.actividad}).`);
      const x = destinoDe(d, { ...ctx, semana: suyos }), im = importes[i];
      if (im.partes.length) x.destino._cuenta = im.partes.length === 1 && im.partes[0].precio >= MINIMO_DE_UN_DIA ? { personas: im.partes[0].n, precio: im.partes[0].precio, escrito: im.monto } : { piezas: im.partes, escrito: im.monto };
      renglon(d.fecha, partes[i], x.destino, d, x.porque);
      if (d !== d0) { const a = actividades[actividades.length - 1]; a._deRaya.escrito = d0.escrito?.actividad || d0.observacion || ""; a._deRaya.leidoComo = d._leidoComo; }
    });
  }
  // UNA ACTIVIDAD QUE SIEMPRE FUE DE UN CULTIVO (Luis, 18 dic: «acomódalo»): si cada vez que la raya escribió el cultivo de
  // «Sacar estacas» fue chile (tres o más días, ninguno de otro), los días de «Sacar estacas» sin cultivo en una parcela
  // que esas fechas no tiene ciclo en el Calendario son del chile. Dice en qué se basó; con dos cultivos no se escoge.
  const vistos = new Map();
  for (const a of actividades) { const c = a._deRaya?.delTexto?.cultivo && !a._deRaya.delTexto.cultivoPor ? a._deRaya.delTexto.cultivo : a._deRaya?.cultivoEscrito ? cultivoConCatalogo(a._deRaya.cultivoEscrito, catalogo) : "";
    if (!c || a.esBodega) continue; const m = vistos.get(a.tipo) || new Map(); m.set(c, (m.get(c) || 0) + 1); vistos.set(a.tipo, m); }
  for (const a of actividades) {
    if (a.cultivo || a.esBodega || !a.parcelaId || a._deRaya?.cultivoEscrito || a._deRaya?.ausencia || ctx.cultivoEnCalendario(a.parcelaId, a.fecha)) continue;
    const m = vistos.get(a.tipo); if (!m || m.size !== 1) continue;
    const [[c, n]] = [...m]; if (n < 3) continue;
    a.cultivo = c; a._deRaya.delTexto = { ...(a._deRaya.delTexto || {}), cultivo: c, cultivoPor: `«${a.tipo}» fue de ${c} las ${n} veces que la raya escribió el cultivo` };
  }
  // LO QUE SE TRABAJABA AHÍ ESOS DÍAS (Luis, 18 dic: «viendo el contexto de la semana o de las semanas circundantes»):
  // un día en una parcela sin ciclo en el Calendario y sin cultivo escrito es del cultivo que la raya escribió en ESA
  // parcela esa semana (tres días antes o después) o, si no, en las tres semanas de alrededor — siempre que sea UNO.
  // Si es trabajo de preparar la tierra (voltear, subsolear, rastrear, barbechar, arrodillar), el que se escribió ahí
  // DESPUÉS (hasta cinco meses): se prepara para lo que viene.
  const lejos = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  const escritoAhi = new Map();
  for (const a of actividades) if (a.parcelaId && !a.esBodega && (a._deRaya?.cultivoEscrito || (a._deRaya?.delTexto?.cultivo && !a._deRaya.delTexto.cultivoPor))) {
    const c = a._deRaya.cultivoEscrito ? cultivoConCatalogo(a._deRaya.cultivoEscrito, catalogo) || a.cultivo : a._deRaya.delTexto.cultivo;
    if (!c) continue; if (!escritoAhi.has(a.parcelaId)) escritoAhi.set(a.parcelaId, []); escritoAhi.get(a.parcelaId).push({ fecha: a.fecha, c: nombreDeCultivo(c), tipo: a.tipo });
  }
  const PREPARAR = /voltear|subsoleo|rastreo|barbecho|arrodilla|surcar|preparacion/i;
  for (const a of actividades) {
    const escritoSeEntiende = a._deRaya?.cultivoEscrito && (cultivoConCatalogo(a._deRaya.cultivoEscrito, catalogo) || cultivoParecido(a._deRaya.cultivoEscrito, catalogo));
    if (a.cultivo || a.esBodega || !a.parcelaId || escritoSeEntiende || a._deRaya?.ausencia || ctx.cultivoEnCalendario(a.parcelaId, a.fecha)) continue;
    const ahi = escritoAhi.get(a.parcelaId) || [];
    const unico = (lista) => { const cs = [...new Set(lista.map(x => x.c))]; return cs.length === 1 ? cs[0] : ""; };
    let c = "", por = "";
    if (PREPARAR.test(plano(a.tipo).toLowerCase())) { const prox = ahi.filter(x => x.fecha > a.fecha && lejos(a.fecha, x.fecha) <= 150).sort((x, y) => x.fecha.localeCompare(y.fecha))[0]; if (prox) { c = prox.c; por = `se preparaba la tierra: ${c} es lo que la raya escribió ahí después`; } }
    // La MISMA actividad en esa parcela esas semanas (Luis, 18 dic: «ECHAN TIERRA NARAN 1» es echarle tierra a los chiles
    // porque los otros días de echar tierra ahí dicen CH).
    if (!c) { const u = unico(ahi.filter(x => x.tipo === a.tipo && lejos(x.fecha, a.fecha) <= 21)); if (u) { c = u; por = `«${a.tipo}» en esa parcela esas semanas se escribió de ${u}`; } }
    if (!c) for (const [dias, como] of [[3, "esa semana"], [21, "las semanas de alrededor"]]) { const u = unico(ahi.filter(x => lejos(x.fecha, a.fecha) <= dias)); if (u) { c = u; por = `${u} es lo que la raya escribió en esa parcela ${como}`; break; } }
    if (c) { a.cultivo = c; a._deRaya.delTexto = { ...(a._deRaya.delTexto || {}), cultivo: c, cultivoPor: por }; }
  }
  // EL HILO Y LAS ESTACAS SON DE LOS TOMATES (Luis, 18 dic): un día de hilo o estacas SIN cultivo escrito va al tomate
  // (Jitomate o Tomatillo) de esa parcela más cercano en fechas (Calendario o lo que la raya escribió ahí, hasta 4 meses);
  // si no se sabe cuál, al que más se escribe con esa actividad. **Lo escrito manda (Luis, 19 dic: «obedece al cultivo que
  // está registrado… si había chiles, ponlos en los chiles»)**: si la raya escribió el cultivo, se queda con ése.
  const DE_UN_CULTIVO = [
    { re: /hilo|estaca/i, cultivos: ["Jitomate", "Tomatillo"], dicho: "el hilo y las estacas son de los tomates" },
  ];
  for (const regla of DE_UN_CULTIVO) {
    const suyo = new Set(regla.cultivos), esSuyo = (c) => suyo.has(nombreDeCultivo(c));
    const delDe = (pid, fecha) => [...siembras.filter(x => x.parcelaId === pid && esSuyo(x.cultivoNombre)).map(x => ({ c: nombreDeCultivo(x.cultivoNombre), d: Math.min(lejos(x.fechaSiembra || fecha, fecha), lejos(x.fechaCosechaReal || x.fechaCosecha || x.fechaSiembra || fecha, fecha)) })),
      ...deLaRaya.filter(x => (x.parcelaId === pid || (x.parcelaIds || []).includes(pid)) && esSuyo(x.cultivo)).map(x => ({ c: nombreDeCultivo(x.cultivo), d: fecha < x.desde ? lejos(fecha, x.desde) : fecha > x.hasta ? lejos(x.hasta, fecha) : 0 }))]
      .filter(x => x.d <= 120).sort((a, b) => a.d - b.d)[0]?.c || "";
    const masEscrito = (tipo) => [...(vistos.get(tipo) || new Map())].filter(([c]) => esSuyo(c)).sort((a, b) => b[1] - a[1])[0]?.[0] || regla.cultivos[0];
    for (const a of actividades) {
      if (!regla.re.test(a.tipo || "") || a.esBodega) continue;
      const escrito = a._deRaya?.cultivoEscrito || (a._deRaya?.delTexto?.cultivo && !a._deRaya.delTexto.cultivoPor ? a._deRaya.delTexto.cultivo : "");
      if (escrito || a._deRaya?.dicho?.conCultivo) continue;   // lo que una persona dijo (¿Dónde trabajaron?) vale como escrito
      const actual = a.cultivo;
      if (actual && esSuyo(actual)) continue;
      const enParcela = !a.esBodega && a.parcelaId ? delDe(a.parcelaId, a.fecha) : "";
      const c = enParcela || masEscrito(a.tipo);
      if (a.esBodega) a.cultivoBodega = c; else a.cultivo = c;
      a._deRaya.delTexto = { ...(a._deRaya.delTexto || {}), cultivo: c, forzado: true,
        cultivoPor: `${regla.dicho}: ${c}${enParcela ? " que tuvo esa parcela esas fechas" : `, el que más se escribe con «${a.tipo}»`}${actual ? ` (la raya decía ${nombreDeCultivo(actual) || actual})` : ""}` };
    }
  }
  const pendientes = actividades.filter(a => !a.parcelaId && !a.esBodega);
  return { actividades, noContado, vacaciones, aguinaldos, entregas, ciclos: deLaRaya, total, dispersado, dispersadoDeLista, pendiente: sumarDinero(pendientes.map(a => a.costoTotal)), porLugar: porLugarPendiente(pendientes) };
}
// Hasta el 24 dic la raya se leía sin el número de NARANJO y CARRETERA, y lo de Naranjo 2 se le cargaba a Naranjo 1. La celda completa quedó
// guardada: de ahí se vuelve a leer el número (NARANJO 10X350 no lo trae: son diez personas a 350; NARANJO 2TM sí, aunque
// venga pegado al cultivo).
const SIN_NUMERO = new Map([["NARANJO", /\bNARA(?:N(?:JO)?)?\s?([1-9])(?!\d|\s?X)/], ["CARRETERA", /\bCARRE(?:TERA)?\s?([1-9])(?!\d|\s?X)/]]);
export function lugarDe(d) {
  const l = plano(d.ubicacion || d.escrito?.ubicacion || (d.claves || []).slice(1)[0] || ""), re = SIN_NUMERO.get(l), m = re && plano(d.escrito?.actividad || d.observacion || "").match(re);
  return m ? l + m[1] : l;
}
function destinoDe(d, ctx) {
  const x = destinoSinTexto(d, ctx), texto = d.escrito?.actividad || d.observacion || "";
  // Lo leído del texto libre (Luis, 18 dic): el cultivo escrito dentro va en el renglón para que no quede «sin cultivo».
  const cultivoTexto = !d.cultivoEscrito && texto ? nombreDeCultivo(cultivoEnTexto(texto, ctx.catalogo) || cultivoParecido(texto, ctx.catalogo)) : "";
  if (cultivoTexto && !x.destino.esBodega) { x.destino.cultivo = cultivoTexto; x.destino._delTexto = { ...(x.destino._delTexto || {}), cultivo: cultivoTexto }; }
  // En una parcela que ese día no tiene ciclo en el Calendario, el cultivo que la propia raya escribió AHÍ esas fechas
  // (un mes antes o después): «QUITA HILO NARANJO» en las semanas de «PONE HILO NARA 1 CHI» es del chile.
  else if (x.destino.parcelaId && !x.destino.cultivo && !d.cultivoEscrito && !ctx.cultivoEnCalendario(x.destino.parcelaId, d.fecha)) {
    const c = ctx.cultivoDeParcela(x.destino.parcelaId, d.fecha);
    if (c) { x.destino.cultivo = c; x.destino._delTexto = { ...(x.destino._delTexto || {}), cultivo: c, cultivoPor: "lo que la raya escribió en esa parcela esas semanas" }; }
  }
  return x;
}
function destinoSinTexto(d, ctx) {
  const { catalogo, ligas, existe, nombre, cultivoDeParcela } = ctx;
  const texto = d.escrito?.actividad || d.observacion || "";
  const deColumna = lugarDe(d), enTexto = !deColumna && texto ? lugarEnTexto(texto, catalogo, ligas) : "";
  const escrito = deColumna || enTexto, lugar = escrito ? canonica(escrito, catalogo) : "", e = lugar ? catalogo.get(lugar) : null;
  // El cultivo: lo escrito después del lugar; en texto libre («APARTA CHILES BOD»), la palabra que lo nombra.
  const cultivo = cultivoConCatalogo(d.cultivoEscrito || "", catalogo) || nombreDeCultivo(cultivoEnTexto(texto, catalogo) || cultivoParecido(texto, catalogo)) || plano(texto).split(" ").map(cultivoDeRaya).find(Boolean) || "";
  const lt = !normalizarClave(d.actividad || "").clave || !catalogo.get(canonica(normalizarClave(d.actividad || "").clave, catalogo)) ? actividadDeTexto(texto || d.actividad || "") : null;
  const gral = trabajoGeneralDe(d) || (lt?.clase === "general" ? { que: lt.que, ...(lt.maquina ? { maquina: lt.maquina } : {}) } : null);
  // La pastura con su lugar y su cultivo («ACARREA PASTURA GU2 M/B») es lo que quedó de esa cosecha: va a ese cultivo.
  const pasturaDeCultivo = lt?.que === "ganado" && lugar && cultivo;
  if (gral && !pasturaDeCultivo && (!lugar || lt?.clase === "general")) return { destino: { parcelaId: null, esBodega: true, cultivoBodega: "__general__", _general: gral } };
  // «A23 GEN», «A23GEN», «A23. GEN», «A23 GE»: trabajo general, aunque la columna del lugar venga vacía.
  if (!lugar && /\bGEN?(ERAL)?\b|\d\.?GEN\b/.test(plano(texto))) return { destino: { parcelaId: null, esBodega: true, cultivoBodega: "__general__", _general: { que: "general" } } };
  // Sin lugar ese día: el de los OTROS días de esa persona esa semana, si todos dicen el mismo (Luis, 18 dic: «relaciona
  // por lógica… con la misma semana»). Si dicen varios, no se escoge.
  if (!lugar && ctx.semana?.length) {
    // El día con lugar más cercano antes y después; si dicen el mismo (o sólo hay uno), ése.
    const lugarDeX = (x) => { const t = x.escrito?.actividad || x.observacion || ""; const l = lugarDe(x) || (t ? lugarEnTexto(t, catalogo, ligas) : ""); return l ? canonica(l, catalogo) : ""; };
    const conLugar = ctx.semana.filter(x => x.fecha !== d.fecha && claseDeDia(x) === "trabajo" && lugarDeX(x) && !["BOD", "GEN"].includes(lugarDeX(x)));
    const antes = conLugar.filter(x => x.fecha < d.fecha).at(-1), despues = conLugar.find(x => x.fecha > d.fecha);
    const otros = antes && despues ? (lugarDeX(antes) === lugarDeX(despues) ? [lugarDeX(antes)] : []) : antes ? [lugarDeX(antes)] : despues ? [lugarDeX(despues)] : [];
    if (otros.length === 1) { const r = destinoSinTexto({ ...d, ubicacion: otros[0] }, { catalogo, ligas, existe, nombre, cultivoDeParcela }); if (r.destino.parcelaId) { r.destino._delTexto = { lugar: otros[0], lugarPor: "el día de antes y el de después de la misma persona" }; return r; } }
  }
  if (!lugar) return { destino: { parcelaId: null, _sinLugar: true, ...(cultivo ? { cultivo } : {}) }, porque: cultivo ? `El día no dice en qué lugar; dice ${cultivo}.` : "El día no dice en qué lugar." };
  if (enTexto) { const r = destinoSinTexto({ ...d, ubicacion: enTexto }, { catalogo, ligas, existe, nombre, cultivoDeParcela }); r.destino._delTexto = { lugar: enTexto }; return r; }
  if (lugar === "GEN" || e?.clase === "general") return { destino: { parcelaId: null, esBodega: true, cultivoBodega: "__general__" } };
  // En la bodega sin cultivo («A26 BOD D VENENOS»: limpiar la bodega de venenos) es trabajo general de la bodega.
  if (lugar === "BOD" || /BODEGA/.test(plano(e?.significado))) return cultivo ? { destino: { parcelaId: null, esBodega: true, cultivoBodega: cultivo } } : { destino: { parcelaId: null, esBodega: true, cultivoBodega: "__general__", _general: { que: "general" } }, porque: `Trabajo en la bodega sin cultivo («${d.cultivoEscrito || "nada escrito"}»): general de la bodega.` };
  // Un cultivo escrito donde va el lugar («A26 AJ0»): es de ese cultivo, sin parcela.
  if (e?.clase === "cultivo" || (!e && cultivoConCatalogo(lugar, catalogo))) { const c = nombreDeCultivo(e?.significado || cultivoConCatalogo(lugar, catalogo)); return { destino: { parcelaId: null, cultivo: c, _delTexto: { cultivo: c } } }; }
  const liga = ligas.get(lugar);
  if (!liga) return { destino: { parcelaId: null }, porque: `Falta decir qué parcela es «${lugar}».` };
  if (liga.tipo === "parcela" && existe.has(liga.parcelaId)) return { destino: { parcelaId: liga.parcelaId } };
  if (liga.tipo === "grupo") {
    const ids = (liga.parcelaIds || []).filter(id => existe.has(id));
    if (!ids.length) return { destino: { parcelaId: null }, porque: `Las parcelas que se dijeron para «${lugar}» ya no existen.` };
    const coincide = cultivo ? ids.filter(id => plano(cultivoDeParcela(id, d.fecha)) === plano(cultivo)) : [];
    const id = coincide[0] || ids[0];
    return { destino: { parcelaId: id, _eleccion: coincide.length ? `«${lugar}» sin número: ${nombre.get(id)}, que ese día tenía ${cultivo}.` : `«${lugar}» sin número: ${nombre.get(id)}, la que vale cuando el cultivo no lo decide${cultivo ? ` (ninguna tenía ${cultivo} ese día)` : ""}.` } };
  }
  if (liga.tipo === "no_es_parcela") return { destino: { parcelaId: null, esBodega: true, cultivoBodega: "__general__" } };
  return { destino: { parcelaId: null }, porque: liga.tipo === "parcela" ? `La parcela que se dijo para «${lugar}» ya no existe.` : `«${lugar}» se dijo que ${liga.tipo === "varias" ? "son varias parcelas" : "ya no se trabaja"}: no se reparte a ojo.` };
}
function porLugarPendiente(pendientes) {
  const m = new Map();
  for (const a of pendientes) { const k = a._deRaya.lugar || "(sin lugar)"; const x = m.get(k) || { lugar: k, monto: 0, dias: 0, porque: a._deRaya.porque || "" }; x.monto = sumarDinero(x.monto, a.costoTotal); x.dias++; m.set(k, x); }
  return [...m.values()].sort((a, b) => b.monto - a.monto);
}

// Lo que la app ya trae de mano de obra, por persona y día (checador, tabla del día, actividad tecleada, vehículo, una
// ausencia pagada) y por cuadrilla (sin persona): con eso se sabe qué día de la raya ya está contado.
export function manoDeObraDeLaApp({ actividades = [], partes = [], ausencias = [] } = {}) {
  const m = new Map(), pon = (trabajadorId, fecha) => { if (fecha) m.set(`${trabajadorId || ""}|${fecha}`, { trabajadorId: trabajadorId || null, fecha }); };
  for (const a of actividades) if (a && !a._deRaya && Number(a.costoMO) > 0) pon(a.registradoPor?.tipo === "cuadrilla" ? null : a.trabajadorId || a.registradoPor?.id, a.fecha);
  for (const p of partes) if (p && Number(p.monto) > 0) pon(p.trabajadorId, p.fecha);
  for (const e of ausencias) if (e?.datos?.trabajadorId && e.datos.paga === true) pon(e.datos.trabajadorId, e.fecha);
  return [...m.values()];
}

/* ── Los ciclos que delata la raya ── Si en RA4 se escribió «AJOS» de diciembre a junio, ahí hubo ajo. Se PROPONE con sus
   fechas (primer y último día escrito; dos tramos si pasaron más de 45 días sin nada) y una persona lo da de alta en el
   Calendario. No se inventa la siembra ni la cosecha: son los días en que se trabajó ese cultivo ahí. */
export function ciclosDeLaRaya({ historico = [], catalogo = new Map(), ligas = new Map(), separacion = 45 } = {}) {
  const m = new Map(), dias = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
  // Qué fue ese trabajo: sembrar o cosechar. Se guarda por lo escrito: son miles de renglones y pocas frases distintas.
  const leidas = new Map(), leer = (h, texto, cultivo) => { const k = `${h.actividad || ""}|${texto}|${cultivo}`; let x = leidas.get(k);
    if (!x) { const act = nombreDelDia(h, undefined, catalogo, h.fecha); x = { siembra: ES_SEMBRAR.test(llano(act)), cosecha: ["cosecha", "postcosecha"].includes(momentoDe({ tipo: act }, cultivo).momento) }; leidas.set(k, x); }
    return x; };
  for (const h of historico) {
    if (h.clase !== "raya" || !h.fecha || claseDeDia(h) !== "trabajo") continue;
    // También lo escrito a mano: «PONE HILO NARA 1 CHI» dice lugar (Naranjo 1) y cultivo (chile).
    const texto = h.escrito?.actividad || h.observacion || "";
    const escrito = lugarDe(h) || (texto ? lugarEnTexto(texto, catalogo, ligas) : ""), lugar = escrito ? canonica(escrito, catalogo) : "";
    const cultivo = cultivoConCatalogo(h.cultivoEscrito || "", catalogo) || (texto ? nombreDeCultivo(cultivoEnTexto(texto, catalogo)) : "");
    if (!lugar || !cultivo || lugar === "BOD" || lugar === "GEN") continue;
    const k = `${lugar}|${cultivo}`; if (!m.has(k)) m.set(k, new Map());
    // Si se sembró o se cosechó: de ahí sale si ese cultivo sigue en la tierra (src/siembras.js).
    const l = leer(h, texto, cultivo), x = m.get(k).get(h.fecha);
    m.get(k).set(h.fecha, { siembra: !!x?.siembra || l.siembra, cosecha: !!x?.cosecha || l.cosecha });
  }
  const salen = [];
  for (const [k, porDia] of m) {
    const [lugar, cultivo] = k.split("|"), liga = ligas.get(lugar), tramos = []; let t = [];
    for (const f of [...porDia.keys()].sort()) { if (t.length && dias(t[t.length - 1], f) > separacion) { tramos.push(t); t = []; } t.push(f); }
    tramos.push(t);
    for (const f of tramos.flatMap(x => (esAjo(cultivo) ? partirPorCicloDeAjo(x) : [x]))) salen.push({ lugar, cultivo, desde: f[0], hasta: f[f.length - 1], dias: f.length, siembra: f.some(x => porDia.get(x).siembra), cosecho: f.some(x => porDia.get(x).cosecha),
      parcelaId: liga?.tipo === "parcela" ? liga.parcelaId : null, ...(liga?.tipo === "grupo" ? { parcelaIds: liga.parcelaIds || [] } : {}) });
  }
  // Uno o dos días sueltos no son un ciclo (alguien que pasó por ahí), salvo que lo que se hizo fue sembrar.
  return salen.filter(c => c.dias >= 3 || c.siembra).sort((a, b) => a.lugar.localeCompare(b.lugar, "es", { numeric: true }) || a.desde.localeCompare(b.desde));
}
const ES_SEMBRAR = /^(siembra|sembra|plantar|trasplant)/, llano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
// Una parcela con ajo todo el año (se cosecha en junio y en julio ya se prepara para el otro) son DOS ciclos: se parte en el
// hueco más grande entre la cosecha y la siembra. Juntos daban un solo ajo de doce meses y el nuevo no existía.
function partirPorCicloDeAjo(f) {
  for (let y = Number(f[0].slice(0, 4)); y <= Number(f[f.length - 1].slice(0, 4)); y++) {
    if (!(f[0] < `${y}-05-01` && f[f.length - 1] > `${y}-08-31`)) continue;
    let corte = 0, hueco = 0;
    for (let i = 1; i < f.length; i++) { const d = (Date.parse(f[i]) - Date.parse(f[i - 1])) / 864e5; if (f[i] >= `${y}-05-01` && f[i - 1] <= `${y}-09-15` && d > hueco) { hueco = d; corte = i; } }
    if (corte) return [f.slice(0, corte), ...partirPorCicloDeAjo(f.slice(corte))];
  }
  return [f];
}
