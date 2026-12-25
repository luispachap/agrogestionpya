// ════════════════════════════════════════════════════════════════════════
//  LAS SIEMBRAS QUE SALIERON DE LA RAYA, AL DÍA CON LA RAYA (Luis, 23 dic: «errores de coherencia o de relación»)
//
//  «Meter todo de un toque» dio de alta un ciclo por cada parcela y cultivo que trae la raya, y a TODOS los dejó
//  «cosechados» el último día que alguien trabajó ahí. Para el ajo recién sembrado eso era falso, y de ahí colgaban cuatro
//  cosas: Parcelas decía «sin siembra activa», ¿Cómo vamos? no traía lo invertido en el ajo, el mapa y el calendario lo
//  daban por terminado, y lo que se le trabajaba después (la bitácora no escribe el cultivo) se cargaba a otro cultivo.
//
//  QUÉ SE HACE. A una siembra que salió de la raya y NADIE ha corregido se le dice cómo va, cada vez que se abre la app:
//    · El ajo sigue en la tierra hasta que acaba su ciclo (julio), salvo que en su temporada ya se haya cosechado. Es la
//      regla de Luis de cicloAgricola.js: de agosto a julio es un ciclo.
//    · Los demás cultivos: sigue si lo último que se le hizo es de hace poco y no se ha cosechado nada.
//  No escribe: es una lectura. En cuanto una persona la corrige en el Calendario, manda lo que dijo la persona.
//
//  UN SOLO NOMBRE. El mismo ajo se llamaba «Ajo 2026» en una pantalla y «Ajo 2026-2027» en otra; dos ciclos de la misma
//  parcela salían con el mismo nombre. `nombreSiembra` lo dice como los ciclos del rancho.
// ════════════════════════════════════════════════════════════════════════
import { cicloDelAjo, esAjo, COSECHA_DESDE_MES } from "./cicloAgricola.js";
import { siembraNueva } from "./ciclos.js";
import { fechaLocal, periodoCorto, fechaCorta, diaDe } from "./calculos.js";

export const RECIENTE_DIAS = 45;
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(String(f || ""));
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const enMedio = (a, b) => new Date((Date.parse(a) + Date.parse(b)) / 2).toISOString().slice(0, 10);

// De qué ciclo del ajo es algo que duró de `desde` a `hasta`: el que tenía a la mitad. (Por su primer día, el que se empezó a
// preparar en junio caía en el ciclo que se estaba cosechando.)
export const cicloDeAjoDe = (desde, hasta) => (esFecha(desde) ? cicloDelAjo(enMedio(desde, esFecha(hasta) && hasta > desde ? hasta : desde), "cultivo") : null);
const finDicho = (s) => s?.fechaCosechaReal || s?.fechaCosechaEstimada || "";

// La temporada de una siembra: «2026-2027» si es ajo; si no, el año en que se sembró, como en los ciclos del rancho (por el año de
// la cosecha, el maíz de 2025 que se tapiscó en enero salía «Maíz blanco 2026» aquí y «Maíz blanco 2025» en Finanzas).
export function anioSiembra(s) {
  if (!s) return "";
  if (esAjo(s.cultivoNombre || "")) { const k = cicloDeAjoDe(s.fechaSiembra, finDicho(s)) || cicloDeAjoDe(finDicho(s)); if (k) return `${k.fin - 1}-${k.fin}`; }
  return (s.fechaSiembra || finDicho(s) || "").slice(0, 4);
}
// La tierra se trabaja para un cultivo y nadie ha registrado que se sembró (`conSuSiembra`): no se cuenta como sembrada ni se dice que no lo está.
const sinSembrar = (s) => s?.estado === "activa" && naceDeLaRaya(s) && s._sembrado === null;
export const enLaTierra = (siembras = []) => { const l = siembras.filter(s => s?.estado === "activa"); return { sembradas: l.filter(s => !sinSembrar(s)), porSembrar: l.filter(sinSembrar) }; };
// Cómo se dice su estado. «finalizada» (la marcó una persona) y «cosechada» (la dejó la raya) son lo mismo.
export const estadoDeSiembra = (s) => (sinSembrar(s) ? "sin siembra registrada" : { activa: "en la tierra", planeada: "planeada", finalizada: "cosechada", cosechada: "cosechada", cancelada: "cancelada" }[s?.estado] || s?.estado || "");
export const nombreSiembra = (s) => (s ? `${s.cultivoNombre || "Cultivo"} ${anioSiembra(s)}` : "—");

// ¿Un ciclo de la raya sigue en la tierra? Devuelve hasta cuándo, o "" si ya terminó.
//   c: { cultivo, desde, hasta, cosecho }   cosecho = la raya ya trae cosecha o postcosecha de ese ciclo
export function sigueEnLaTierra(c, { hoy, estimada = "" }) {
  if (!esFecha(c.desde) || !esFecha(hoy)) return "";
  if (esAjo(c.cultivo)) {
    const k = cicloDeAjoDe(c.desde, c.hasta), cosecha = `${k.fin}-${String(COSECHA_DESDE_MES).padStart(2, "0")}-01`;
    return hoy <= k.hasta && !(c.cosecho && (c.hasta || c.desde) >= cosecha) ? k.hasta : "";
  }
  return !c.cosecho && dias(c.hasta || c.desde, hoy) <= RECIENTE_DIAS ? (estimada > hoy ? estimada : hoy) : "";
}

// Dar de alta un ciclo que trae la raya (`ciclosDeLaRaya`): en la tierra si sigue, cosechado si ya terminó.
export function siembraDeRaya(c, cultivo, { hoy = fechaLocal(), quien = null, id } = {}) {
  const s = siembraNueva({ id, parcelaId: c.parcelaId, cultivo, fechaSiembra: c.desde, quien,
    notas: `De la raya: se trabajó ${c.cultivo} en ${c.lugar} ${periodoCorto(c.desde, c.hasta)} (${c.dias} ${c.dias === 1 ? "día escrito" : "días escritos"}). Las fechas son de trabajo, no de siembra ni de cosecha: corrígelas si las sabes.` });
  const sigue = sigueEnLaTierra(c, { hoy, estimada: s.fechaCosechaEstimada }), deLaRaya = { lugar: c.lugar, desde: c.desde, hasta: c.hasta };
  return sigue ? { ...s, fechaCosechaEstimada: sigue, deLaRaya } : { ...s, fechaCosechaReal: c.hasta, estado: "cosechada", deLaRaya };
}

// Su fecha es el primer día que se trabajó, no el día en que se sembró (si alguien la corrige, ya es la de siembra).
export const naceDeLaRaya = (s) => !!s?.deLaRaya && s.deLaRaya.desde === s.fechaSiembra;

// CUÁNDO SE SEMBRÓ (25 dic). De una parcela la app decía «sembrado el 29 de junio, hace 179 días» —en su página, en el mapa, en la etiqueta y en el expediente
// que lee la IA— y ese día se subsoló: se sembró del 28 de agosto al 17 de septiembre, y también está registrado. De ahí sale: los días que se registró sembrar en
// esa parcela, ese cultivo, en la raya o aquí. Si nadie lo registró no se sabe, y se dice. La fecha que puso una persona manda.
//   `cultivoDe(a)`: el cultivo que dice cada trabajo («» si no lo dice).
export const esDeSembrar = (a) => !!a?.parcelaId && esFecha(a.fecha) && !a.cancelado && /^(siembra|sembra|plantar|trasplant)/.test(plano(a.tipo));
const esSuCultivo = (dicho, s) => !dicho || (esAjo(dicho) ? esAjo(s.cultivoNombre || "") : plano(s.cultivoNombre) === plano(dicho) || plano(s.cultivoNombre).startsWith(`${plano(dicho)} `));
export function conSuSiembra(siembras = [], actividades = [], cultivoDe = (a) => a.cultivo || "") {
  const L = actividades.filter(esDeSembrar);
  return siembras.map(s => {
    if (!naceDeLaRaya(s)) return s;
    const f = L.filter(a => a.parcelaId === s.parcelaId && a.fecha >= s.fechaSiembra && a.fecha <= (finDicho(s) || "9999") && (a.siembraId ? a.siembraId === s.id : esSuCultivo(cultivoDe(a), s))).map(a => a.fecha).sort();
    return { ...s, _sembrado: f.length ? { desde: f[0], hasta: f.at(-1) } : null };
  });
}
// Desde qué día se cuentan sus días. Vacío: no se sabe.
export const sembradoEl = (s) => (!esFecha(s?.fechaSiembra) ? "" : naceDeLaRaya(s) ? s._sembrado?.desde || "" : s.fechaSiembra);
// Cuánto lleva, dicho igual en Parcelas y en el Calendario: «día 133» se cuenta desde que se sembró; si sólo se sabe desde cuándo se trabaja la tierra, eso se dice.
export const cuantoLleva = (s, hoy = fechaLocal()) => (!esFecha(s?.fechaSiembra) ? "sin fecha de siembra"
  : naceDeLaRaya(s) ? (s._sembrado ? `se sembró ${periodoCorto(s._sembrado.desde, s._sembrado.hasta)}, día ${dias(s._sembrado.desde, hoy)}` : `se trabaja desde el ${fechaCorta(s.fechaSiembra)}${s._sembrado === null ? ", sin siembra registrada" : ""}`)
  : s.fechaSiembra > hoy ? `se siembra el ${fechaCorta(s.fechaSiembra)}` : `día ${dias(s.fechaSiembra, hoy)}`);

// La que dejó «Meter todo» y nadie ha tocado: cosechada justo el último día escrito.
const sinTocar = (s) => !!s.deLaRaya && s.estado === "cosechada" && s.fechaSiembra === s.deLaRaya.desde && s.fechaCosechaReal === s.deLaRaya.hasta;
export function siembrasAlDia(siembras = [], { hoy = fechaLocal() } = {}) {
  return siembras.map(s => {
    if (!s || !sinTocar(s) || !esAjo(s.cultivoNombre || "")) return s;
    const k = cicloDeAjoDe(s.fechaSiembra, s.fechaCosechaReal), alta = diaDe(s._actualizado) || "";
    // Cuando se dio de alta su ciclo ya había pasado: ahí la raya trae hasta la cosecha y sus fechas están bien.
    if (!k || (esFecha(alta) ? alta : hoy) > k.hasta) return s;
    // Si ya se sembró otra cosa en esa parcela, el ajo no puede seguir ahí: terminó cuando empezó lo otro.
    const otra = siembras.filter(x => x && x.id !== s.id && x.parcelaId === s.parcelaId && x.estado !== "cancelada" && x.fechaSiembra > s.fechaCosechaReal && !esAjo(x.cultivoNombre || "")).map(x => x.fechaSiembra).sort()[0];
    if (otra) return s;
    return hoy <= k.hasta ? { ...s, estado: "activa", fechaCosechaReal: "", fechaCosechaEstimada: k.hasta, _segunRaya: true } : { ...s, fechaCosechaReal: k.hasta, _segunRaya: true };
  });
}

// Lo que la raya dice que está en la tierra y no tiene siembra dada de alta: se ofrece de un toque, no se da de alta solo.
export function siembrasQueFaltan(ciclos = [], siembras = [], { hoy = fechaLocal() } = {}) {
  return ciclos.filter(c => c.parcelaId && sigueEnLaTierra(c, { hoy }) && !siembras.some(s => s.parcelaId === c.parcelaId && s.estado !== "cancelada" && mismoCiclo(s, c)));
}
// EL MISMO CULTIVO, PARTIDO (23 dic). La raya deja de escribir el chile en agosto y lo vuelve a escribir en octubre, cuando se corta:
// son las mismas matas, no otra siembra. Se juntan si lo de después es cosecha y no se sembró nada, si lo primero no era la cola de
// una cosecha anterior, y si en medio no hubo otro cultivo en esa parcela.
export function juntarTramos(ciclos = [], { hueco = 120 } = {}) {
  const salen = [], igual = (x, c) => x.parcelaId === c.parcelaId && plano(x.cultivo) === plano(c.cultivo);
  for (const c of [...ciclos].sort((a, b) => a.desde.localeCompare(b.desde))) {
    const previo = c.parcelaId && c.cosecho && !c.siembra && !esAjo(c.cultivo) ? salen.filter(x => igual(x, c)).at(-1) : null;
    const seguido = previo && (previo.siembra || !previo.cosecho) && dias(previo.hasta, c.desde) <= hueco && !ciclos.some(x => x.parcelaId === c.parcelaId && !igual(x, c) && x.dias >= 3 && x.desde > previo.hasta && x.desde < c.desde);
    if (seguido) Object.assign(previo, { hasta: c.hasta > previo.hasta ? c.hasta : previo.hasta, dias: previo.dias + c.dias, cosecho: true }); else salen.push({ ...c });
  }
  return salen;
}
// Dos días de «AJO» escritos en medio del chile no son otra siembra en esa parcela: el cultivo es el que ya tenía.
export const cabeEnOtro = (c, ciclos = []) => ciclos.find(x => x !== c && x.parcelaId === c.parcelaId && plano(x.cultivo) !== plano(c.cultivo) && x.desde <= c.desde && x.hasta >= c.hasta && c.dias <= 5 && x.dias >= c.dias * 3) || null;

// ¿Esa siembra es ese ciclo de la raya? El ajo, por su ciclo; lo demás, por el cultivo y las fechas que se enciman.
const plano = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export function mismoCiclo(s, c, cultivoId = null) {
  const ajo = esAjo(c.cultivo);
  if (ajo !== esAjo(s.cultivoNombre || "")) return false;
  if (ajo) return cicloDeAjoDe(s.fechaSiembra, finDicho(s))?.fin === cicloDeAjoDe(c.desde, c.hasta)?.fin;
  // La raya escribe «Chile» a secas; el Calendario dice cuál («Chile mirasol»): es el mismo ciclo.
  const a = plano(s.cultivoNombre), b = plano(c.cultivo);
  return (cultivoId ? s.cultivoId === cultivoId : a === b || (!!b && a.startsWith(`${b} `))) && s.fechaSiembra <= c.hasta && (finDicho(s) || "9999") >= c.desde;
}
