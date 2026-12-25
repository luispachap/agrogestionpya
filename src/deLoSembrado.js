// LO QUE HAY SEMBRADO Y CUÁNDO SE HIZO UN TRABAJO, preguntado al asistente (25 dic): «¿qué hay sembrado?», «¿dónde hay ajo?», «¿cuándo se deshierbó Don José 2?».
// Es lo primero que pregunta quien no anda en el rancho, y lo contestaba con «todavía no la sé» aunque estaba en Parcelas y en el Calendario. Aquí no se cuenta nada
// aparte: lo sembrado sale de `enLaTierra` (la cuenta de los inicios), cuándo se sembró, de `sembradoEl`, las hectáreas, de `hectareasDe`, y lo hecho, de `loHecho`
// («Últimas actividades»). Lo que nadie ha dicho, se dice. Puro.
import { fmtN, diaConNombre, fechaDicha, periodoCorto, Alza } from "./calculos.js";
import { normalP, deQueHabla, cuando, juntar, cuantos, diasEntre, MESES } from "./deQueSePregunta.js";
import { enLaTierra, sembradoEl, cuantoLleva, naceDeLaRaya, esDeSembrar } from "./siembras.js";
import { hectareasDe } from "./ciclos.js";
import { nombreDelCultivo } from "./ciclosDelRancho.js";
import { porCiclo, analisisDe, ultimoCicloPorParcela, nombreDeSiembra } from "./porCiclo.js";
import { comoSeDijo } from "./deQueCiclo.js";
import { loHecho } from "./porPersona.js";
import { lugarDeActividad } from "./acomodoRaya.js";
import { catalogoDeClaves } from "./claves.js";
import { catalogoEn } from "./actividades.js";

const DE_OTRA_COSA = /\b(gast|cost|cuest|vend|venta|pag|cobr|deb|rind|rend|regar|regad|riego|rego|fumig|fertiliz|aplic|kilos?|toneladas?|cajas?)/;
const SEMBRADO = /\b(sembrad[oa]s?|plantad[oa]s?|en la tierra)\b/, QUE_CULTIVOS = /\b(que|cual|cuales) (son )?((los|las|nuestros) )?(cultivos?|siembras?)( hay| tenemos| tiene| tienen| estan| traemos)\b/;
const DONDE_HAY = /^(y )?(donde|en donde|en (que|cuales|cuantas) parcelas?|(que|cuales|cuantas) parcelas?) (hay|esta|estan|tenemos|tienen|tiene|traen|son|hubo|habia|estaba|estaban|estuvo|estuvieron|tuvimos|teniamos|tuvo|pusimos|sembramos|plantamos|se (sembro|planto|puso)|(hemos|se ha) (sembrado|plantado))\b/, QUE_TIENE = /^(y )?que (hay|tiene|tenemos|traemos|esta|hubo|habia|tuvo|tenia|tuvimos)\b/;
const YA_PASO = /\b(hubo|habia|estaba|estaban|estuvo|estuvieron|tuvimos|teniamos|tuvo|pusimos|sembramos|plantamos|sembro|planto|puso)\b/;
const CUANTAS_HA = /\bcuant[ao]s (hectareas|has?)\b|\bcuanto miden?\b/, CUANTAS_PARCELAS = /\bcuantas parcelas\b/, VACIAS = /\bparcelas? (que )?(estan |hay |quedan |tenemos )?(vacias?|libres?|desocupadas?|en descanso|descansando|sin (sembrar|cultivo|siembra|nada))\b/;
const CUANDO = /^(y )?(cuando|que dias?|en que (fecha|dias?)|hace cuanto|desde cuando|cual fue el ultimo dia)\b/, SEMBRAR = /\b(sembr|siembr|plant(o|a|am|aron|ad|ar)|trasplant)/, CUANTOS_DIAS = /\bcuant[oa]s? (dias|tiempo) (tiene|tienen|lleva|llevan)\b/;
const nombreDe = (data, id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "una parcela que ya no está";
const suHa = (data, l) => { const p = (data.parcelas || []).find(x => x.id === l[0]?.parcelaId); return hectareasDe(p, l).ha; };

export const sobreLoSembrado = (n) => !DE_OTRA_COSA.test(n) && (SEMBRADO.test(n) || QUE_CULTIVOS.test(n) || DONDE_HAY.test(n) || QUE_TIENE.test(n) || CUANTAS_HA.test(n) || CUANTAS_PARCELAS.test(n) || VACIAS.test(n) || CUANTOS_DIAS.test(n) || (CUANDO.test(n) && SEMBRAR.test(n)));
// «¿Qué hay en Rancho 4?» sí; «¿qué hay de nuevo?» o «¿dónde está Fulano?», no: sin un cultivo ni una parcela, sólo lo que por sí solo habla de lo sembrado.
export function hablaDeLoSembrado(frase, data) {
  const n = normalP(frase), h = deQueHabla(frase, data); if (h.varias || h.parcela || h.cultivos) return true;
  return SEMBRADO.test(n) || QUE_CULTIVOS.test(n) || CUANTAS_PARCELAS.test(n) || VACIAS.test(n) || (CUANTAS_HA.test(n) && !h.otra) || (CUANDO.test(n) && SEMBRAR.test(n));
}

// Cuándo se sembró una: «del 15 al 26 ago 2026 (hace 132 días)».
const cuandoFue = (s, hoy) => { const d = sembradoEl(s); if (!d) return `no hay siembra registrada; esa tierra se trabaja desde el ${fechaDicha(s.fechaSiembra)}`; const dias = diasEntre(d, hoy); return `${naceDeLaRaya(s) ? periodoCorto(d, s._sembrado.hasta) : `el ${fechaDicha(d)}`} ${dias > 0 ? `(hace ${cuantos(dias, "día", "días")})` : dias === 0 ? "(hoy)" : `(en ${cuantos(-dias, "día", "días")})`}`; };
// Lo que la raya trae sembrado y falta poner en el Calendario: también está en la tierra, y se dice de dónde sale.
const porDar = (data, h) => (data.siembrasPorDar || []).filter(c => c.siembra && (!h.parcela || c.parcelaId === h.parcela.id) && (!h.cultivos || h.cultivos.includes(nombreDelCultivo(c.cultivo))));
const dicePorDar = (data, l, ademas = true) => (l.length ? `La raya dice que ${ademas ? "también " : ""}se sembró ${juntar(l.map(c => `${String(c.cultivo).toLowerCase()} en ${nombreDe(data, c.parcelaId)}`))}, y falta ponerlo en el Calendario.` : "");

// Dónde estuvo un ciclo que ya se levantó y cuántas hectáreas eran: las parcelas donde de veras estuvo (lo suelto no cuenta), como en Para decidir.
function loDeAntes(h, { data, hoy, anio }) {
  const l = analisisDe(data, { hoy }).ciclos.filter(c => (h.ciclos ? h.ciclos.some(x => x.clave === c.clave) : c.nombre.includes(anio)) && (!h.cultivos || h.cultivos.includes(nombreDelCultivo(c.cultivo)))).map(c => ({ nombre: c.nombre, p: c.parcelas.filter(p => !p.suelta && (!h.parcela || p.parcelaId === h.parcela.id)).sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true })) })).filter(c => c.p.length).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  if (!l.length) return { sinDatos: true, texto: `No hay nada registrado${h.cultivos ? ` de ${h.ciclos ? h.diceCiclos : comoSeDijo(h.cultivos)}` : ""}${h.parcela ? ` en ${h.parcela.nombre}` : ""}${anio ? ` en ${anio}` : ""}.` };
  const una = ({ nombre, p }) => { const ha = Math.round(p.reduce((t, x) => t + (x.ha || 0), 0) * 100) / 100, sin = p.filter(x => !x.ha).map(x => x.nombre), cuales = juntar(p.map(x => `${x.nombre}${x.ha ? ` (${fmtN(x.ha)} ha)` : ""}`)); return h.parcela ? `${nombre}: ${cuales}.` : `${nombre}: ${cuantos(p.length, "parcela", "parcelas")}${ha > 0 ? `, ${fmtN(ha)} ha` : ""}${sin.length ? ` (faltan las hectáreas de ${juntar(sin)})` : ""}. ${cuales}.`; };
  const primero = porCiclo(data).renglones.reduce((m, r) => (!m || r.fecha < m ? r.fecha : m), ""), falta = anio && primero > `${anio}-02-01` ? `Los registros empiezan el ${fechaDicha(primero)}: de antes puede faltar.` : "";
  return { texto: [...(l.length === 1 ? [una(l[0])] : [`${anio ? `En ${anio}` : Alza(h.diceCiclos)}:`, ...l.map(c => `· ${una(c)}`)]), falta].filter(Boolean).join("\n") };
}
export function loSembrado(frase, { data, hoy }) {
  const n = normalP(frase), h = deQueHabla(frase, data, hoy), nombreSiembra = (s) => nombreDeSiembra(data, s); if (h.varias) return { texto: `¿De cuál: ${h.varias.join(" o ")}? Pregúntalo con su nombre completo.` };
  // De un año que ya pasó («¿dónde estaba el chile el año pasado?») o de un ciclo que ya no está en la tierra, lo de ese ciclo; no lo de ahorita (25 dic).
  const q = cuando(h, frase, hoy), anio = !h.ciclos && !q.deFabrica && q.hasta < hoy && q.desde.endsWith("-01-01") && q.hasta.endsWith("-12-31") ? q.desde.slice(0, 4) : "";
  const { sembradas, porSembrar } = enLaTierra(data.siembras), activas = [...sembradas, ...porSembrar], esSuya = (s) => (!h.parcela || s.parcelaId === h.parcela.id) && (!h.cultivos || h.cultivos.includes(nombreDelCultivo(s.cultivoNombre))) && (!h.ciclos || h.deCadaCultivo || h.ciclos.some(c => c.nombre === nombreSiembra(s))) && (!anio || nombreSiembra(s).includes(anio));
  const son = sembradas.filter(esSuya), faltan = porSembrar.filter(esSuya), enUso = (data.parcelas || []).filter(p => p.activo !== false), dar = porDar(data, h), ultimo = ultimoCicloPorParcela(data);
  const conHa = (s) => { const ha = suHa(data, [s]); return `${nombreDe(data, s.parcelaId)}${ha ? ` (${fmtN(ha)} ha)` : ""}`; }, porNombre = (l) => [...l].sort((a, b) => nombreDe(data, a.parcelaId).localeCompare(nombreDe(data, b.parcelaId), "es", { numeric: true }));
  const total = (l) => { const ha = l.map(s => suHa(data, [s])), falta = l.filter((s, i) => !ha[i]); return { ha: Math.round(ha.reduce((a, b) => a + (b || 0), 0) * 100) / 100, falta }; };
  const quePasaSinSembrar = faltan.length ? `En ${juntar(porNombre(faltan).map(s => nombreDe(data, s.parcelaId)))} se trabaja la tierra para ${juntar([...new Set(faltan.map(s => String(s.cultivoNombre || "").toLowerCase()))])} y no hay siembra registrada.` : "";

  // ¿CUÁNDO SE SEMBRÓ? Lo que está en la tierra; si ya no hay, lo último de ese cultivo o de esa parcela.
  if ((CUANDO.test(n) && SEMBRAR.test(n)) || CUANTOS_DIAS.test(n)) {
    const deAntes = (data.siembras || []).filter(s => s.estado !== "cancelada" && s.estado !== "planeada" && esSuya(s) && sembradoEl(s)).sort((a, b) => sembradoEl(b).localeCompare(sembradoEl(a))), tierra = activas.filter(esSuya), l = tierra.length ? tierra : deAntes.filter(s => nombreSiembra(s) === nombreSiembra(deAntes[0]));
    if (!l.length) {
      // Lo que falta poner en el Calendario, pero sí se registró sembrar o plantar.
      const suyo = `${h.cultivos ? ` de ${h.ciclos ? h.diceCiclos : comoSeDijo(h.cultivos)}` : ""}${h.parcela ? ` en ${h.parcela.nombre}` : ""}`, filas = tandas(hechosDe(h, data, hoy).filter(esDeSembrar), data);
      if (!filas.length) return { sinDatos: true, texto: `No hay ninguna siembra registrada${suyo}.` };
      return { texto: [`En el Calendario no hay siembra${suyo}. En el trabajo registrado:`, ...filas.slice(0, 10).map(f => `· ${f.tipos}, ${f.k}: ${periodoCorto(f.desde, f.hasta)} (hace ${cuantos(diasEntre(f.desde, hoy), "día", "días")})`)].join("\n") };
    }
    if (l.length === 1) return { texto: [`${nombreSiembra(l[0])}, en ${nombreDe(data, l[0].parcelaId)}: ${cuandoFue(l[0], hoy)}.`, dicePorDar(data, dar)].filter(Boolean).join("\n") };
    const orden = [...l].sort((a, b) => (sembradoEl(a) || "9999").localeCompare(sembradoEl(b) || "9999")), unSolo = new Set(l.map(nombreSiembra)).size === 1;
    return { texto: [`Cuándo se sembró${unSolo ? `, ${nombreSiembra(l[0])}` : ""}:`, ...orden.slice(0, 12).map(s => `· ${nombreDe(data, s.parcelaId)}${unSolo ? "" : `, ${nombreSiembra(s)}`}: ${cuandoFue(s, hoy)}`), dicePorDar(data, dar)].filter(Boolean).join("\n") };
  }
  if (anio || (h.ciclos && !h.deCadaCultivo && !son.length && !faltan.length)) return loDeAntes(h, { data, hoy, anio });
  // «¿Cuántas hectáreas de frijol tuvimos este año?», ya levantado: las de su último ciclo.
  if (h.cultivos && !son.length && !faltan.length && YA_PASO.test(n)) { const c = analisisDe(data, { hoy }).ciclos.filter(x => h.cultivos.includes(nombreDelCultivo(x.cultivo))).sort((a, b) => b.ultimo.localeCompare(a.ultimo))[0]; if (c) return loDeAntes({ ...h, ciclos: [c], diceCiclos: c.nombre }, { data, hoy, anio: "" }); }
  // LAS VACÍAS: las que se trabajan y no tienen nada en el Calendario, con lo último que tuvieron.
  if (VACIAS.test(n) && !h.parcela) {
    const raya = porDar(data, {}), l = enUso.filter(p => !activas.some(s => s.parcelaId === p.id) && !raya.some(c => c.parcelaId === p.id)); if (!l.length) return { texto: "Todas las parcelas tienen algo en el Calendario." };
    return { texto: [`${Alza(cuantos(l.length, "parcela no tiene", "parcelas no tienen"))} nada sembrado en el Calendario:`, ...l.slice(0, 12).map(p => { const u = ultimo.get(p.id); return `· ${p.nombre}${u ? `: lo último fue ${u.nombre}, que se trabajó hasta el ${fechaDicha(u.hasta)}` : ""}`; }), l.length > 12 ? `· Y ${l.length - 12} más` : "", dicePorDar(data, raya, activas.length > 0)].filter(Boolean).join("\n") };
  }
  // UNA PARCELA
  if (h.parcela) {
    const ha = Number(h.parcela.hectareas) > 0 ? `${fmtN(Number(h.parcela.hectareas))} hectáreas` : "", l = [...son, ...faltan], u = ultimo.get(h.parcela.id), mide = CUANTAS_HA.test(n) ? ha ? `${h.parcela.nombre} mide ${ha}.` : `De ${h.parcela.nombre} falta decir sus hectáreas.` : "";
    const hay = l.length ? l.map(s => { const lleva = cuantoLleva(s, hoy); return `En ${h.parcela.nombre}${ha && !mide ? ` (${ha})` : ""} hay ${nombreSiembra(s)}: ${lleva.replace(/^día (\d+)$/, `se sembró el ${fechaDicha(sembradoEl(s))}, hace $1 días`)}.`; }) : [`En ${h.parcela.nombre} no hay ${h.cultivos ? comoSeDijo(h.cultivos) : "nada"} en el Calendario.${u ? ` Lo último fue ${u.nombre}, que se trabajó hasta el ${fechaDicha(u.hasta)}.` : ""}`];
    return { sinDatos: !l.length && !mide && !dar.length, texto: [mide, ...hay, dicePorDar(data, dar, l.length > 0)].filter(Boolean).join("\n") };
  }
  // UN CULTIVO: en qué parcelas y cuántas hectáreas.
  const renglon = (nombre, l) => { const t = total(l); return `${nombre}: ${cuantos(l.length, "parcela", "parcelas")}${t.ha > 0 ? `, ${fmtN(t.ha)} ha` : ""}${t.falta.length ? ` (faltan las hectáreas de ${juntar(t.falta.map(s => nombreDe(data, s.parcelaId)))})` : ""}. ${juntar(porNombre(l).map(conHa))}.`; };
  const grupos = new Map(); for (const s of son) grupos.set(nombreSiembra(s), [...(grupos.get(nombreSiembra(s)) || []), s]);
  if (h.cultivos) {
    const cual = h.ciclos ? h.diceCiclos : comoSeDijo(h.cultivos), antes = [...ultimo.values()].filter(u => h.cultivos.includes(u.cultivo)).sort((a, b) => b.hasta.localeCompare(a.hasta))[0];
    if (!son.length) return { sinDatos: !faltan.length && !dar.length, texto: [`No hay ${cual} sembrado en el Calendario.${antes && !faltan.length ? ` Lo último fue ${antes.nombre}, que se trabajó hasta el ${fechaDicha(antes.hasta)}.` : ""}`, quePasaSinSembrar, dicePorDar(data, dar, false)].filter(Boolean).join("\n") };
    return { texto: [...[...grupos].map(([k, l]) => renglon(k, l)), quePasaSinSembrar, dicePorDar(data, dar)].filter(Boolean).join("\n") };
  }
  // TODO EL RANCHO
  const con = new Set(sembradas.map(s => s.parcelaId)), medida = enUso.reduce((a, p) => a + (Number(p.hectareas) || 0), 0), sinMedir = enUso.filter(p => !(Number(p.hectareas) > 0)).length, cuantas = `Son ${cuantos(enUso.length, "parcela", "parcelas")}${medida > 0 ? `, ${fmtN(Math.round(medida * 100) / 100)} hectáreas${sinMedir ? ` (de ${sinMedir} faltan)` : ""}` : ""}; ${con.size ? `${con.size} con algo sembrado` : "ninguna con algo sembrado en el Calendario"}.`;
  if (CUANTAS_PARCELAS.test(n) || (CUANTAS_HA.test(n) && !SEMBRADO.test(n) && !SEMBRAR.test(n))) return { texto: [cuantas, quePasaSinSembrar].filter(Boolean).join(" ") };
  if (!son.length) return { sinDatos: true, texto: ["No hay nada sembrado en el Calendario.", quePasaSinSembrar, dicePorDar(data, dar, false)].filter(Boolean).join("\n") };
  const t = total(son);
  return { texto: [`Hay ${cuantos(son.length, "siembra", "siembras")} en la tierra${t.ha > 0 ? `, ${fmtN(t.ha)} hectáreas` : ""}:`, ...[...grupos].sort((a, b) => b[1].length - a[1].length).map(([k, l]) => `· ${renglon(k, l)}`), quePasaSinSembrar, dicePorDar(data, dar)].filter(Boolean).join("\n") };
}

// ─── ¿CUÁNDO SE HIZO? ─────────────────────────────────────────────────────────────────────────────────────────────
// El trabajo se busca por cómo empieza su nombre («deshierbó» es Deshierbe; «cosechamos», Cosechar); de varias palabras, «sacar la cintilla», las que se digan.
const NO_DICE = new Set(`cuando que dia dias fecha hace cuanto cual fue fueron la las el los lo un una ciclo ciclos temporada temporadas pasado pasada anterior actual este esta ultima ultimo ultimas ultimos vez veces se le les nos en de del a al por para con y ya no han ha hemos desde hizo hicieron hicimos hacer hecho trabajo trabajos trabajar trabajamos registrado registro ahi aqui toda todo todas todos rancho parcela parcelas cultivo gente personal oye me puedes decir ${MESES.join(" ")} ano semana mes`.split(" "));
const NO_ES_TRABAJO = /\b(pag|compr|vend|venta|cobr|prest|gast|deb|vence|lluev|llov|lluvia|aguinaldo|vacacion|nacio|vino|vien|lleg|falto|checo|naci|cumple)/, EMPEZAR = /^(empez|empiez|inici|arranc|comenz)/, ACABAR = /^(termin|acab)/;
const raizDe = (w) => w.replace(/(aron|ieron|eron|amos|imos|aban|ados?|adas?|idos?|idas?|ando|iendo|ar|er|ir|an|en|io|as|es|os|o|a|e)$/, "");
const dePalabra = (w) => { const r = raizDe(w); return r.length < 3 ? [w] : [r, r.replace(/ie([^aeiou]+)$/, "e$1"), r.replace(/e([^aeiou]+)$/, "ie$1"), r.replace(/o([^aeiou]+)$/, "ue$1"), r.replace(/ue([^aeiou]+)$/, "o$1")]; };
export const preguntaCuandoSeHizo = (n) => !NO_ES_TRABAJO.test(n) && (CUANDO.test(n) || /\bultim[oa] (vez|dia|[a-z]{5,})\b/.test(n));

// { tipos, dicho } — los trabajos registrados que dice la pregunta; null si no dice ninguno.
export function trabajoDicho(frase, data) {
  const h = deQueHabla(frase, data); if (h.varias) return null;
  const quitar = new Set([...normalP(h.parcela?.nombre || "").split(" "), ...(h.cultivos || []).flatMap(c => normalP(c).split(" "))].filter(Boolean)), w = normalP(frase).split(" ").filter((x, i, l) => x.length > 2 && !/\d/.test(x) && (!NO_DICE.has(x) || (x === "cultivo" && l[i - 1] === "se")) && !EMPEZAR.test(x) && !ACABAR.test(x) && ![...quitar].some(q => x.startsWith(q) || (x.length > 3 && q.startsWith(x))));
  if (!w.length) return null;
  const dice = (t, x) => normalP(t).split(" ").some(y => dePalabra(x).some(r => y.startsWith(r))), los = (l, algo = true) => { const todas = l.filter(t => w.every(x => dice(t, x))); return todas.length || !algo ? todas : l.filter(t => dice(t, w[0])); };
  // Primero entre lo registrado; lo que nadie ha registrado se busca en el catálogo de actividades, para contestar que no hay ninguno y no «no la sé».
  const con = los([...new Set(hechos(data, "9999").map(x => x.tipo))]), deCatalogo = () => { const l = los(catalogoEn(data.eventos || [], "9999-12-31").actividades.map(a => a.nombre), false); return l.length ? { h, tipos: l } : null; };
  // Un verbo solo es ese trabajo: «se cortó» es Corte, no Cortar estacas.
  const solos = w.length === 1 ? con.filter(t => !/ /.test(normalP(t))) : [], tipos = solos.length ? solos : con; if (tipos.length) return { h, tipos };
  // «¿Cuándo cosechamos el frijol?»: cosechar tiene un nombre en cada cultivo (trillar, juntar, el corte). Lo dice su momento.
  if (!/^(cosech|pizc|tapisc|recolect)/.test(w[0])) return deCatalogo();
  const deCosecha = [...new Set(porCiclo(data).renglones.filter(r => r.tipo === "costo" && r.momento === "cosecha" && r.actividad && !/cintilla/i.test(r.actividad) && (!h.parcela || r.parcelaId === h.parcela.id) && (!h.cultivos || h.cultivos.includes(r.cultivo))).map(r => r.actividad))];
  return deCosecha.length ? { h, tipos: deCosecha, titulo: "Cosecha" } : deCatalogo();
}
const hechos = (data, hoy) => loHecho({ actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [], catalogo: catalogoDeClaves(data.eventos || []), hasta: hoy, cuantas: Infinity });

// Lo hecho en una parcela o de un cultivo. De qué cultivo era cada trabajo lo dicen los ciclos, no lo que la parcela tiene hoy.
function hechosDe(h, data, hoy) {
  const deCultivo = new Set(), con = h.cultivos || h.ciclos; if (con) for (const r of porCiclo(data).renglones) if (r.tipo === "costo" && (!h.cultivos || h.cultivos.includes(r.cultivo)) && (!h.ciclos || h.ciclos.some(c => c.clave === r.ciclo?.clave))) deCultivo.add(`${r.fecha}|${r.parcelaId || ""}|${r.actividad}`);
  return hechos(data, hoy).filter(a => (!h.parcela || a.parcelaId === h.parcela.id) && (!con || deCultivo.has(`${a.fecha}|${a.parcelaId || ""}|${a.tipo}`)));
}
// Un trabajo se hace por tandas: la última son los días seguidos (con huecos de hasta una semana). Una fila por lugar, lo más nuevo primero.
const tanda = (l) => { const d = [...new Set(l.map(a => a.fecha))].sort().reverse(); let i = 0; while (i + 1 < d.length && diasEntre(d[i + 1], d[i]) <= 7) i++; const delDia = l.filter(a => a.fecha === d[0]); return { hasta: d[0], desde: d[i], dias: i + 1, personas: delDia.reduce((s, a) => s + (a.personas || 1), 0), sinHoras: delDia.every(a => a.sinHoras), tipos: juntar([...new Set(l.filter(a => a.fecha >= d[i]).map(a => a.tipo))]) }; };
function tandas(l, data) {
  const por = new Map(), nombre = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre; for (const a of l) { const k = lugarDeActividad(a, nombre); por.set(k, [...(por.get(k) || []), a]); }
  return [...por].map(([k, suyas]) => ({ k, ...tanda(suyas) })).sort((a, b) => b.hasta.localeCompare(a.hasta));
}

export function cuandoSeHizo(frase, { data, hoy }) {
  const x = trabajoDicho(frase, data); if (!x) return null;
  const { h, tipos } = x, w = normalP(frase).split(" "), nombre = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre, l = hechosDe(h, data, hoy).filter(a => tipos.includes(a.tipo));
  const cuales = tipos.length <= 3 ? juntar(tipos) : `${tipos.slice(0, 2).join(", ")} y otros`, que = x.titulo || cuales, lugar = `${h.ciclos ? ` de ${h.diceCiclos}` : h.cultivos ? ` del ${comoSeDijo(h.cultivos)}` : ""}${h.parcela ? ` en ${h.parcela.nombre}` : ""}${x.titulo ? ` (${cuales})` : ""}`;
  if (!l.length) { const u = hechos(data, hoy).find(a => tipos.includes(a.tipo)); return { sinDatos: true, texto: `No hay ningún trabajo de ${que} registrado${lugar}.${u ? ` Lo último fue el ${diaDicho(u.fecha, hoy)}, en ${lugarDeActividad(u, nombre)}.` : ""}` }; }
  if (h.parcela || w.some(y => EMPEZAR.test(y) || ACABAR.test(y))) {
    const t = tanda(l), donde = h.parcela ? "" : `, en ${juntar([...new Set(l.filter(a => a.fecha === t.hasta).map(a => lugarDeActividad(a, nombre)))])}`;
    if (w.some(y => EMPEZAR.test(y))) {
      // Cuándo se empezó en esta temporada: el primer día de ese trabajo en el ciclo del último.
      const r = porCiclo(data).renglones.filter(y => y.tipo === "costo" && y.ciclo && tipos.includes(y.actividad) && (!h.parcela || y.parcelaId === h.parcela.id) && (!h.cultivos || h.cultivos.includes(y.cultivo))).sort((a, b) => a.fecha.localeCompare(b.fecha)), c = r.at(-1)?.ciclo, primero = c && r.find(y => y.ciclo.clave === c.clave).fecha, desde = primero || t.desde;
      return { texto: `${que}${lugar}: ${c ? `en ${c.nombre}` : "la última vez"} se empezó el ${diaDicho(desde, hoy)}${t.hasta > desde ? ` y lo último registrado es del ${diaDicho(t.hasta, hoy)}` : ""}${c ? "" : donde}.` };
    }
    return { texto: `${que}${lugar}: lo último registrado fue el ${diaDicho(t.hasta, hoy)}, con ${cuantos(t.personas, "persona", "personas")}${donde}${t.sinHoras ? "; todavía sin sus horas" : ""}.${t.dias > 1 ? `\nEsa vez se anduvo en eso ${cuantos(t.dias, "día", "días")}, ${periodoCorto(t.desde, t.hasta)}.` : ""}` };
  }
  const filas = tandas(l, data);
  return { texto: [`${que}${lugar}, la última vez en cada lugar:`, ...filas.slice(0, 8).map(f => `· ${f.k}: el ${diaDicho(f.hasta, hoy)}`), filas.length > 8 ? `· Y ${filas.length - 8} más` : ""].filter(Boolean).join("\n") };
}
const diaDicho = (f, hoy) => { const d = diasEntre(f, hoy); return `${diaConNombre(f)} de ${MESES[Number(f.slice(5, 7)) - 1]}${f.slice(0, 4) !== hoy.slice(0, 4) ? ` de ${f.slice(0, 4)}` : ""} (${d === 0 ? "hoy" : d === 1 ? "ayer" : `hace ${d} días`})`; };
