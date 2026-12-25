// DE QUÉ CICLO SE PREGUNTA (25 dic). Los ciclos salen en toda la app con su nombre («Ajo 2025-2026», «Chile 2026») y así se preguntan. El asistente leía ese nombre
// como fecha: «¿cuánto gastamos en el ajo 2025-2026?» contestaba lo de enero a diciembre de 2025, y «…en el ajo 2026-2027», los dos ciclos juntos. Aquí se reconoce
// el que se dijo:
//   · por su nombre   «el ajo 2025-2026», «25-26», «el chile 2026» (el año pegado al cultivo; «el chile en 2026» sí es el año);
//   · «este ciclo»    el más nuevo de ese cultivo, o el último que se trabajó en esa parcela; de todo el rancho, los que siguen en proceso;
//   · «el pasado»     el anterior a ése; de todo el rancho, el último terminado de cada cultivo.
// Si el que se nombra no existe, se dice, con los que hay. Puro: los ciclos son los de `porCiclo`.
import { porCiclo, analisisDe, nombreDeSiembra } from "./porCiclo.js";
import { nombreDelCultivo } from "./ciclosDelRancho.js";
import { Alza } from "./calculos.js";

const CICLO = "(?:ciclos?|temporadas?)", CON_PALABRA = new RegExp(`\\b${CICLO}\\b`);
const RANGO = /\b20(\d{2}) ?(?:[-–—/]|al?) ?(?:20)?(\d{2})\b/, RANGO_CORTO = /\b(\d{2}) ?[-–—/] ?(\d{2})\b(?! de )/, ANIO_DEL_CICLO = new RegExp(`\\b${CICLO} (?:del? )?(20\\d{2})\\b`), ANIO_PEGADO = /^(?:del? )?(20\d{2})\b/;
const PASADO = new RegExp(`\\b${CICLO} (?:agricolas? )?(?:pasad[oa]s?|anterior(?:es)?|que paso)\\b`), ESTE = new RegExp(`\\b(?:este|esta|presente|nuev[oa]) ${CICLO}\\b|\\b${CICLO} (?:agricola )?(?:actual|nuev[oa]|en curso|que va)\\b`);
const COMPARA = /\b(contra|versus|vs|compar\w*)\b/;   // «contra el ciclo pasado»: los dos
const junta = (l) => (l.length <= 1 ? l.join("") : `${l.slice(0, -1).join(", ")} y ${l.at(-1)}`), anioDe = (nombre) => Math.max(0, ...[...String(nombre).matchAll(/20\d{2}/g)].map(x => Number(x[0])));
// Los cultivos, como se dijeron: «maíz» y no «maíz blanco y maíz amarillo».
export const comoSeDijo = (l) => { const uno = [...new Set(l.map(c => c.split(" ")[0]))]; return (l.length > 1 && uno.length === 1 ? uno[0] : junta(l)).toLowerCase(); };

function ciclosQueHay(data) {
  const m = new Map(), P = porCiclo(data), pon = (clave, nombre, cultivo, fecha, parcelaId) => {
    const x = m.get(clave) || { clave, nombre, cultivo, desde: fecha, hasta: fecha, enParcela: new Map() }; m.set(clave, x);
    if (fecha < x.desde) x.desde = fecha; if (fecha > x.hasta) x.hasta = fecha; if (parcelaId && fecha > (x.enParcela.get(parcelaId) || "")) x.enParcela.set(parcelaId, fecha);
  };
  for (const r of P.renglones) if (r.ciclo) pon(r.ciclo.clave, r.ciclo.nombre, r.cultivo, r.fecha, r.parcelaId);
  // Una siembra recién dada de alta todavía no tiene trabajo: también es de su ciclo.
  for (const s of P.siembras) { const nombre = nombreDeSiembra(data, s), clave = P.cicloDe.get(s.id)?.clave || `siembra|${nombre}`, x = m.get(clave); if (!x) pon(clave, nombre, nombreDelCultivo(s.cultivoNombre), s.fechaSiembra || "", s.parcelaId); else if (s.parcelaId && !x.enParcela.has(s.parcelaId)) x.enParcela.set(s.parcelaId, s.fechaSiembra || ""); }
  return [...m.values()];
}

// n: la pregunta sin acentos ni signos; sigue: lo que va después del cultivo. Devuelve { ciclos, dice, deCadaCultivo, queda } · { noHay } · {}.
export function cicloDicho(n, sigue, h, data, hoy) {
  const suyo = h.cultivos || h.parcela; if (!suyo && !CON_PALABRA.test(n)) return {};
  const m = RANGO.exec(n) || RANGO_CORTO.exec(n), a = Number(m?.[1]), rango = m && a >= 20 && a < 60 && Number(m[2]) === a + 1 ? [`20${m[1]}`, `20${m[2]}`] : null;
  const delCiclo = rango ? null : ANIO_DEL_CICLO.exec(n), pegado = rango || delCiclo || !h.cultivos ? null : ANIO_PEGADO.exec(sigue), anio = delCiclo?.[1] || pegado?.[1], relativo = rango || anio ? null : PASADO.exec(n) || ESTE.exec(n);
  if (!rango && !anio && !relativo) return {};
  const quita = rango ? m[0] : relativo ? relativo[0] : anio, queda = n.replace(quita, " ").replace(/\s+/g, " ").trim();
  const todos = ciclosQueHay(data).filter(c => (!h.cultivos || h.cultivos.includes(c.cultivo)) && (!h.parcela || c.enParcela.has(h.parcela.id))).sort((x, y) => anioDe(y.nombre) - anioDe(x.nombre) || y.hasta.localeCompare(x.hasta));
  const da = (l, dice = junta(l.map(c => c.nombre)), mas = {}) => ({ ciclos: l.map(({ clave, nombre, desde, hasta }) => ({ clave, nombre, desde, hasta })), dice, queda, ...mas }), en = h.parcela ? ` en ${h.parcela.nombre}` : "", deQue = h.cultivos ? comoSeDijo(h.cultivos) : "";
  if (!relativo) {
    // «Ajo 2025-2026» es ese nombre; lo que se nombra con un solo año («Chile 2026»), los de esos dos años.
    const dicho = rango ? rango.join("-") : anio, con = todos.filter(c => c.nombre.includes(dicho)), son = con.length || !rango ? con : todos.filter(c => !/20\d{2}-20\d{2}/.test(c.nombre) && rango.some(y => c.nombre.includes(y)));
    if (son.length) return da(son);
    const hay = todos.slice(0, 6).map(c => c.nombre); return { noHay: `No hay nada registrado de ${deQue ? `${Alza(deQue)} ${dicho}` : `un ciclo ${dicho}`}${en}.${hay.length ? ` ${deQue ? `De ${deQue}` : "Los que"}${deQue ? "" : " sí"} hay${en}: ${junta(hay)}.` : ""}` };
  }
  const cual = PASADO.test(n) ? 1 : 0, noHay = { noHay: cual ? `No hay un ciclo anterior registrado${deQue ? ` de ${deQue}` : ""}${en}.` : `No hay ningún ciclo registrado${deQue ? ` de ${deQue}` : ""}${en}.` };
  if (h.cultivos) { const por = new Map(); for (const c of todos) por.set(c.cultivo, [...(por.get(c.cultivo) || []), c]); const son = [...por.values()].flatMap(l => (COMPARA.test(n) ? l.slice(0, 2) : [l[cual]])).filter(Boolean); return son.length ? da(son) : noHay; }
  if (h.parcela) { const l = [...todos].sort((x, y) => y.enParcela.get(h.parcela.id).localeCompare(x.enParcela.get(h.parcela.id))), son = COMPARA.test(n) ? l.slice(0, 2) : l.slice(cual, cual + 1); return son.length ? da(son) : noHay; }
  // Todo el rancho: los que siguen, o el último que terminó de cada cultivo.
  const fin = new Map(analisisDe(data, { hoy }).ciclos.map(c => [c.clave, c.terminado])), vistos = new Set(), son = todos.filter(c => (cual ? fin.get(c.clave) === true && !vistos.has(c.cultivo) && vistos.add(c.cultivo) : fin.get(c.clave) === false));
  return son.length ? da(son, cual ? "el último ciclo terminado de cada cultivo" : "los ciclos en proceso", { deCadaCultivo: true }) : noHay;
}
// Lo que no trae su ciclo ni un renglón propio (una aplicación): lo que se hizo en sus parcelas mientras duró.
export function fechasDelCiclo(data, ciclos) {
  const c = new Set(ciclos.map(x => x.clave)), m = new Map(); for (const r of porCiclo(data).renglones) if (r.parcelaId && c.has(r.ciclo?.clave)) { const x = m.get(r.parcelaId) || { desde: r.fecha, hasta: r.fecha }; m.set(r.parcelaId, x); if (r.fecha < x.desde) x.desde = r.fecha; if (r.fecha > x.hasta) x.hasta = r.fecha; }
  return (a) => { const x = m.get(a.parcelaId); return !!x && a.fecha >= x.desde && a.fecha <= x.hasta; };
}
// Las salidas por báscula de esos ciclos (la báscula no dice el ciclo: lo dice la cuenta por ciclo).
export const salidasDelCiclo = (data, ciclos) => { const P = porCiclo(data), c = new Set(ciclos.map(x => x.clave)); return new Set(P.salidas.filter((s, i) => c.has(P.renglonesDeSalidas[i]?.ciclo?.clave)).map(s => s.id)); };
