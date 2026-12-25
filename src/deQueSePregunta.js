// DE QUÉ Y DE CUÁNDO SE PREGUNTA (24 dic). Al asistente se le entendía la pregunta (gasto, venta, cómo vamos) pero no de QUÉ: «¿cuánto llevamos gastado en
// Rancho 4?» contestaba lo de todo el rancho; «¿cuánto rindió el frijol?», los kilos del chile; y «¿cuánto ganamos con el chile?», que el rancho perdía. Aquí
// se reconoce lo preguntado y se contesta con la cuenta de su pantalla:
//   · una PARCELA  su costo completo del cierre (`costoDe`), lo vendido ahí, y en qué;
//   · un CULTIVO   por su ciclo, como en Reportes y Para decidir; si se dijeron fechas, lo de esas fechas. Es costo directo: lo indirecto es por parcela;
//   · otra cosa    las líneas de Finanzas que la nombran (mano de obra, insumos, maquinaria), o los trabajos y gastos que la dicen. Si no hay, se dice.
// Lo de todo el rancho sólo se contesta cuando se pregunta por todo. Y de las fechas que se dijeron: un día, del 1 al 15, de enero a marzo, desde octubre,
// los últimos tres meses. Puro: no guarda nada.
import { nombreDeGasto } from "./cierreMes.js";
import { maquinaDeTexto } from "./equipos.js";
import { fmt, fmtN, sumarDinero, sumarDias, diaDeLaSemana, diaConNombre, vivos, delRancho, periodoCorto, Alza, cuantos, juntar } from "./calculos.js";
import { ultimosDias, ultimosMeses } from "./periodos.js";
import { porCiclo, cuentasDe, analisisDe, vendidoSinCultivo } from "./porCiclo.js";
import { nombreDelCultivo, apartadoDe, APARTADOS } from "./ciclosDelRancho.js";
import { vendidoDe, gastadoDe, resultadoDe, fueraDeLosCiclos, dineroDe } from "./cuentas.js";
import { cicloDicho } from "./deQueCiclo.js";

const SIGNOS = /[¿?¡!.,;:«»"']/g;
const sinAcentos = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const normalP = (t) => sinAcentos(t).replace(SIGNOS, " ").replace(/\s+/g, " ").trim();
export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const finDeMes = (mes) => { const [a, m] = mes.split("-").map(Number); return `${mes}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, "0")}`; };
export const mesEnPalabras = (mes) => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
export const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000);
const dos = (n) => String(n).padStart(2, "0");

// ─── De qué parcela ───────────────────────────────────────────────────────────────────────────────────────────────
// Sólo cuando lo dicho casa con UNA: «Rancho 1» no es «Rancho 10», y «la 53» es la que lleva ese número. Con dos posibles no se escoge.
export function parcelaDicha(frase, parcelas = []) {
  const n = ` ${normalP(frase)} `;
  const exactas = (parcelas || []).filter(p => { const nom = normalP(p.nombre); return nom && new RegExp(` ${nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![0-9a-z])`).test(n); });
  // La más larga gana («San Felipe 4» sobre una que se llamara «San Felipe»).
  if (exactas.length) { const max = Math.max(...exactas.map(p => normalP(p.nombre).length)), mejores = exactas.filter(p => normalP(p.nombre).length === max); return mejores.length === 1 ? { parcela: mejores[0] } : { varias: mejores.map(p => p.nombre) }; }
  const m = / (?:la|el|del|al|en) (\d{1,3}) (?!de |dias?|semanas?|meses|al? \d)/.exec(n);
  if (m) { const c = (parcelas || []).filter(p => normalP(p.nombre).split(" ").includes(m[1]) && normalP(p.nombre).split(" ").length <= 2); if (c.length === 1) return { parcela: c[0] }; if (c.length > 1) return { varias: c.map(p => p.nombre) }; }
  // Dicha a medias («Naranjo», «Don José»): si hay una sola, ésa; si hay varias, se pregunta cuál. «El rancho» a secas es todo el rancho, no Rancho 1.
  const medias = (parcelas || []).map(p => ({ p, base: normalP(p.nombre).replace(/ (\d+|[a-z])$/, "") })).filter(x => x.base.length > 3 && !/^ranchos?$/.test(x.base) && n.includes(` ${x.base} `)), largo = Math.max(0, ...medias.map(x => x.base.length)), son = medias.filter(x => x.base.length === largo).map(x => x.p);
  return son.length === 1 ? { parcela: son[0] } : son.length ? { varias: son.map(p => p.nombre) } : {};
}

// ─── De qué fechas ────────────────────────────────────────────────────────────────────────────────────────────────
export const LETRAS = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20, treinta: 30 };
const SEMANA = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"], M = `(${MESES.join("|")})`, A = "(?: del?(?: ano)? (20\\d{2}))?";
// «Este mes» si no se dice otra cosa (`deFabrica`). Un mes por su nombre es el del año que se diga o, si no, el más reciente que ya pasó o está corriendo.
// (24 dic: «el año pasado» contestaba lo de éste; «desde octubre», sólo octubre; «el 15 de diciembre», todo diciembre.)
export function periodoDicho(frase, hoy) {
  const n = normalP(frase), anio = Number(hoy.slice(0, 4)), mesHoy = hoy.slice(0, 7), lunes = sumarDias(hoy, 1 - diaDeLaSemana(hoy)), dia = Number(hoy.slice(8)), num = (m) => MESES.indexOf(m) + 1;
  const deDias = (que, a, b) => ({ desde: a, hasta: b, dice: `${que} (${a === b ? diaConNombre(a) : `del ${diaConNombre(a)} al ${diaConNombre(b)}`})` }), alDia = (mes) => (mes === mesHoy ? ` (al ${dia})` : ""), hastaHoy = (f) => (f > hoy ? hoy : f);
  const pasado = /\bano (pasado|anterior)\b/.test(n) ? anio - 1 : null, escrito = Number(/\b(20\d{2})\b/.exec(n)?.[1]) || null, suAnio = escrito || pasado;
  const elMes = (m, a = suAnio) => `${a || (`${anio}-${dos(m)}` > mesHoy ? anio - 1 : anio)}-${dos(m)}`;
  // Días dichos: «del 1 al 15 de diciembre», «del 28 de noviembre al 5 de diciembre», «el 15 de diciembre».
  const r = new RegExp(`\\b(\\d{1,2})(?: de ${M}${A})? al? (\\d{1,2}) de ${M}${A}`).exec(n), u = !r && new RegExp(`\\b(\\d{1,2}) de ${M}${A}(?! a ${M})`).exec(n);
  if (r) { const fin = elMes(num(r[5]), Number(r[6]) || suAnio), ini = r[2] ? (r[3] ? `${r[3]}-${dos(num(r[2]))}` : `${Number(fin.slice(0, 4)) - (num(r[2]) > num(r[5]) ? 1 : 0)}-${dos(num(r[2]))}`) : fin, a = `${ini}-${dos(r[1])}`, b = `${fin}-${dos(r[4])}`; if (a <= b && b <= finDeMes(fin)) return { desde: a, hasta: b, dice: periodoCorto(a, b) }; }
  if (u) { const mes = elMes(num(u[2]), Number(u[3]) || suAnio), f = `${mes}-${dos(u[1])}`; if (f <= finDeMes(mes)) return { desde: f, hasta: f, dice: periodoCorto(f, f) }; }
  const ult = new RegExp(`\\bultim[oa]s? (?:(\\d{1,3}|${Object.keys(LETRAS).join("|")}) )?(dia|semana|mes|ano)(?:s|es)?\\b`).exec(n);
  if (ult) { const c = Number(ult[1]) || LETRAS[ult[1]] || 1, de = ult[2]; if (c > 0) return { ...(de === "dia" ? ultimosDias(hoy, c) : de === "semana" ? ultimosDias(hoy, 7 * c) : ultimosMeses(hoy, de === "ano" ? 12 * c : c)), dice: `en ${de === "semana" ? "las últimas" : "los últimos"} ${de === "mes" && c === 1 ? "30 días" : `${c === 1 && de !== "dia" ? (de === "ano" ? "doce meses" : "7 días") : `${c} ${{ dia: "días", semana: "semanas", mes: "meses", ano: "años" }[de]}`}`}`.replace("las últimas 7 días", "los últimos 7 días") }; }
  // Meses por su nombre: uno, un tramo («de enero a marzo») o desde uno hasta hoy.
  const dichos = [...n.matchAll(new RegExp(`\\b${M}\\b`, "g"))].map(x => num(x[1]));
  if (dichos.length > 1 && dichos[0] !== dichos.at(-1)) {
    const fin = elMes(dichos.at(-1)), ini = `${Number(fin.slice(0, 4)) - (dichos[0] > dichos.at(-1) ? 1 : 0)}-${dos(dichos[0])}`;
    return { desde: `${ini}-01`, hasta: hastaHoy(finDeMes(fin)), dice: `de ${ini.slice(0, 4) === fin.slice(0, 4) ? MESES[dichos[0] - 1] : mesEnPalabras(ini)} a ${mesEnPalabras(fin)}${alDia(fin)}` };
  }
  if (dichos.length) {
    const mes = elMes(dichos[0]), m = MESES[dichos[0] - 1];
    if (new RegExp(`\\b(desde|a partir de|a partir del mes de) (?:el mes de |principios de |inicios de )?${m}\\b|\\b${m}${A} (para aca|a la fecha|a hoy|hasta hoy|hasta la fecha|hasta ahorita)\\b`).test(n)) return { desde: `${mes}-01`, hasta: hoy, dice: `desde ${mesEnPalabras(mes)}` };
    return { mes, desde: `${mes}-01`, hasta: mes === mesHoy ? hoy : finDeMes(mes), dice: `en ${mesEnPalabras(mes)}${alDia(mes)}` };
  }
  if (suAnio && suAnio !== anio) return { desde: `${suAnio}-01-01`, hasta: `${suAnio}-12-31`, dice: `en todo ${suAnio}` };
  if (suAnio || /\b(este|el|del|en el) ano\b|\ben lo que va del ano\b|\banual\b/.test(n)) return { desde: `${anio}-01-01`, hasta: hoy, dice: `en lo que va de ${anio}` };
  if (/\bmes (pasado|anterior)\b/.test(n)) { const fin = sumarDias(`${mesHoy}-01`, -1), mes = fin.slice(0, 7); return { mes, desde: `${mes}-01`, hasta: fin, dice: `en ${mesEnPalabras(mes)}` }; }
  if (/\bsemana (pasada|anterior)\b/.test(n)) return deDias("la semana pasada", sumarDias(lunes, -7), sumarDias(lunes, -1));
  if (/\b(esta|la) semana\b/.test(n)) return deDias("esta semana", lunes, hoy);
  const unDia = (que, d) => ({ desde: d, hasta: d, dice: `${que}, ${diaConNombre(d)}` });
  if (/\b(antier|anteayer|antes de ayer)\b/.test(n)) return unDia("antier", sumarDias(hoy, -2));
  if (/\bayer\b/.test(n)) return unDia("ayer", sumarDias(hoy, -1));
  if (/\bhoy\b/.test(n)) return { desde: hoy, hasta: hoy, dice: "hoy" };
  const s = SEMANA.findIndex(d => new RegExp(`\\bel (?:pasado )?${d}\\b`).test(n)); if (s >= 0) { const atras = (diaDeLaSemana(hoy) - s - 1 + 7) % 7 || 7, d = sumarDias(hoy, -atras); return { desde: d, hasta: d, dice: `el ${diaConNombre(d)}` }; }
  return { mes: mesHoy, desde: `${mesHoy}-01`, hasta: hoy, dice: `en ${mesEnPalabras(mesHoy)} (al ${dia})`, ...(/\b(este|del|el) mes\b/.test(n) ? {} : { deFabrica: true }) };
}
// Al empezar el año, «este año» son unos días: lo que se pregunta sin decir de cuándo se contesta también con lo de antes.
export const vaEmpezando = (hoy) => diasEntre(`${hoy.slice(0, 4)}-01-01`, hoy) < 60;
// Lo de una parcela sin decir de cuándo: el año que va o, si apenas empieza, los últimos doce meses.
export const elAnio = (hoy) => (vaEmpezando(hoy) ? { desde: sumarDias(hoy, -364), hasta: hoy, dice: "en los últimos doce meses" } : periodoDicho("este año", hoy));
export const Dice = (p) => `${Alza(p.dice)}${p.dice.includes(",") ? "," : ""}`;

// ─── De qué cultivo, y de qué otra cosa ───────────────────────────────────────────────────────────────────────────
const raiz = (w) => { const r = w.replace(/(es|s|e)$/, "").replace(/c$/, "z"); return r === "tomat" ? "jitomat" : r; };
// Los cultivos del rancho que se nombran, en singular o en plural («chiles», «frijoles»). «Maíz» es el amarillo y el blanco; «maíz amarillo», sólo ése.
function cultivosDichos(w, data) {
  const nombres = [...new Set([...porCiclo(data).renglones.map(r => r.cultivo), ...(data.siembras || []).map(s => nombreDelCultivo(s.cultivoNombre)), ...(data.cultivos || []).map(c => nombreDelCultivo(c.nombre))].filter(Boolean))];
  const l = nombres.flatMap(nombre => { const c = normalP(nombre).split(" ").map(raiz), i = w.findIndex(x => raiz(x) === c[0]); return i < 0 ? [] : [{ nombre, i, largo: c.every((x, k) => raiz(w[i + k] || "") === x) ? c.length : 1 }]; });
  const max = Math.max(0, ...l.map(x => x.largo)); return l.filter(x => x.largo === max);
}
const ANTES = new Set(["en", "de", "del", "con", "por", "para", "a", "al"]), ARTICULOS = new Set("el la los las lo un una unos unas este esta estos estas ese esa mi su nuestro nuestra puro pura solo".split(" "));
const TITULOS = new Set("sr sra senor senora don dona ing lic".split(" "));   // «al Sr Fulano»: se pregunta por Fulano
const DE_TODO = new Set([...MESES, ...SEMANA, ...Object.keys(LETRAS), ..."que cual cuales cuanto cuanta cuantos cuantas quien quienes donde como cuando mas menos todo toda todos todas total general rancho ranchos agroselectos campo negocio empresa mes meses semana semanas ano anos dia dias hoy ayer antier fecha momento temporada ciclo ciclos periodo dinero pesos gasto gastos gastado costo costos costado venta ventas vendido ingreso ingresos utilidad utilidades ganancia ganancias perdida perdidas resultado resultados produccion parcela parcelas cultivo cultivos actividad actividades trabajo trabajos hectarea hectareas cada nosotros ahora ahorita aca aqui favor promedio pasado pasada anterior ultimo ultimos ultima ultimas inicio inicios principio principios partir manera verdad".split(" ")]);
export const deTodos = (w) => DE_TODO.has(normalP(w)) || /^(gente|personal|trabajadores|clientes|proveedores|bodega|quien|quienes|banco)$/.test(normalP(w));
// Un trabajo dicho con su verbo: «costó desgranar», «gastamos en sembrar», «cuesta sacar las estacas» (25 dic: contestaba lo de todo el rancho). «Hacer la
// cerca» o «comprar semilla» nombran la cerca y la semilla.
const UN_TRABAJO = /^(?!(?:ser|estar|haber|poder|saber|vender|dar|ver|decir|ir|vivir|ganar|sacarle)$)[a-z]{2,}[aei]r$/, SALTA = /^(comprar|pagar|hacer|producir|mantener|traer|tener)(le|les|lo|la|los|las)?$/;
// Lo que se nombra después de «en», «de», «con»… y no es una fecha, una parcela, un cultivo ni «todo». La palabra, como se escribió.
function otraCosa(frase, w, usadas) {
  const o = String(frase || "").replace(SIGNOS, " ").trim().split(/\s+/);
  // «¿Cuánto diésel se ha gastado?»: la cosa va entre el cuánto y el verbo; y después del cultivo, su clase: «¿cuánto chile guajillo se vendió?».
  let c = w.findIndex(x => /^cuant[oa]s?$/.test(x)) + 1; if (c > 0) while (usadas.has(c)) c++;
  if (c > 0 && /^[a-z]{3,}$/.test(w[c] || "") && !/^(se|nos|me|le|les|hemos|han|llev\w*|gast\w*|vend\w*|us\w+|productos?|mercancia|cosas?|clientes?|kilos?|kgs?|toneladas?|cajas?|bultos?|costales|arpillas|todavia|siempre|ultimamente)$/.test(w[c]) && !DE_TODO.has(w[c]) && !usadas.has(c) && w.slice(c + 1, c + 5).some(x => /^(gast|usa|uso|vend)/.test(x))) return o[c];
  for (let i = 0; i < w.length; i++) {
    const verbo = /^(cost|cuest|gast|dej|sali|sale|vend|pag|vas?$|van$)/.test(w[i]) && (ARTICULOS.has(w[i + 1]) || (/^(cost|cuest|sali|sale)/.test(w[i]) && (UN_TRABAJO.test(w[i + 1] || "") || SALTA.test(w[i + 1] || "")))); if (!ANTES.has(w[i]) && !verbo) continue;
    let j = i + 1; while (ARTICULOS.has(w[j]) || TITULOS.has(w[j]) || SALTA.test(w[j] || "")) j++;
    if (!w[j] || !/^[a-z]{3,}$/.test(w[j]) || DE_TODO.has(w[j]) || usadas.has(j)) continue;
    if (w[j] === "mano") return "mano de obra"; if (!UN_TRABAJO.test(w[j])) return o[j];
    let k = j + 1; while (ARTICULOS.has(w[k])) k++;   // «sacar las estacas»: qué se sacó
    return /^[a-z]{4,}$/.test(w[k] || "") && !DE_TODO.has(w[k]) && !ANTES.has(w[k]) && !usadas.has(k) ? `${o[j]} ${o[k]}` : o[j];
  }
  return null;
}
// { parcela } · { varias } · { cultivos: [nombres] } · { otra } — o varias a la vez («semilla de ajo», «el riego de Rancho 4»). Vacío: de todo el rancho.
// Y de qué ciclo, si se dijo (deQueCiclo.js): { ciclos, diceCiclos }; o { noHay }, si no existe.
export function deQueHabla(frase, data = {}, hoy = null) {
  const p = parcelaDicha(frase, data.parcelas); if (p.varias) return p;
  const w = normalP(frase).split(" "), nombre = p.parcela ? normalP(p.parcela.nombre).split(" ") : [], usadas = new Set(w.flatMap((x, i) => (nombre.includes(x) ? [i] : [])));
  // La parcela «Alfalfa» no es además el cultivo: se contesta de la parcela, y se dice.
  const c = cultivosDichos(w.map((x, i) => (usadas.has(i) ? "" : x)), data), tocaya = cultivosDichos(nombre, data).length > 0;
  for (const x of c) for (let k = 0; k < x.largo; k++) usadas.add(x.i + k);
  // Sin el nombre de la parcela, para leer las fechas: «Don José 1 de enero a marzo» no es el primero de enero.
  const sinParcela = p.parcela ? ` ${normalP(frase)} `.replace(` ${normalP(p.parcela.nombre)} `, " ").trim() : "";
  const suCiclo = cicloDicho(sinParcela || normalP(frase), w.slice(Math.max(0, ...c.map(x => x.i + x.largo))).join(" "), { parcela: p.parcela, cultivos: c.length ? c.map(x => x.nombre) : null }, data, hoy), sinNombre = suCiclo.queda ?? sinParcela;
  let otra = otraCosa(frase, w, usadas); if (otra && / /.test(otra) && UN_TRABAJO.test(normalP(otra).split(" ")[0]) && !porCiclo(data).renglones.some(x => seBusca({ otra }).test(normalP(x.actividad)))) otra = otra.split(" ")[0];   // ningún trabajo dice las dos
  return { ...p, ...(sinNombre ? { sinNombre } : {}), ...(tocaya ? { tocaya } : {}), ...(c.length ? { cultivos: c.map(x => x.nombre) } : {}), ...(otra ? { otra } : {}), ...(suCiclo.ciclos ? { ciclos: suCiclo.ciclos, diceCiclos: suCiclo.dice, deCadaCultivo: !!suCiclo.deCadaCultivo } : {}), ...(suCiclo.noHay ? { noHay: suCiclo.noHay } : {}) };
}
// De qué fechas, ya sabiendo de qué se habla. De un ciclo sin decir fechas, todo el ciclo (`deCiclo`); con fechas, lo de ese ciclo en esas fechas.
export const cuando = (h, frase, hoy) => { const q = periodoDicho(h.sinNombre || frase, hoy); return h.ciclos && q.deFabrica ? { desde: h.ciclos.map(c => c.desde).sort()[0], hasta: h.ciclos.map(c => c.hasta).sort().at(-1), dice: `en ${h.diceCiclos}`, deCiclo: true } : q; };
export const deTodo = (h) => !h.parcela && !h.cultivos && !h.otra && !h.ciclos;
const donde = (h, p = null) => `${h.ciclos ? (p?.deCiclo ? "" : ` en ${h.diceCiclos}`) : h.cultivos ? ` en ${juntar(h.cultivos)}` : ""}${h.parcela ? ` en ${h.tocaya ? "la parcela " : ""}${h.parcela.nombre}` : ""}`;
const Inicio = (p, h) => { const d = donde(h, p), junto = p.deCiclo && !p.dice.includes(","); return `${Alza(p.dice)}${!junto && (d || p.dice.includes(",")) ? "," : ""}${d}`; };
const esDe = (h, p = null) => (r) => (!h.parcela || r.parcelaId === h.parcela.id) && (!h.cultivos || h.cultivos.includes(r.cultivo)) && (!h.ciclos || h.ciclos.some(c => c.clave === r.ciclo?.clave)) && (!p || (r.fecha >= p.desde && r.fecha <= p.hasta));
// Lo capturado (un gasto, una venta) no trae su ciclo: lo dice su renglón en la cuenta por ciclo.
const suelto = (h, p, data) => { const de = esDe({ parcela: h.parcela, cultivos: h.cultivos }, p), ids = h.ciclos ? new Set(porCiclo(data).renglones.filter(esDe(h)).map(r => r.id)) : null; return (x) => (!ids || ids.has(x.id)) && de({ ...x, cultivo: nombreDelCultivo(x.cultivo) }); };
const enQue = (q) => { const l = q.porActividad.filter(a => a.total > 0); return l.length ? `En qué: ${l.slice(0, 3).map(a => `${a.tipo} ${fmt(a.total)}`).join(", ")}${l.length > 3 ? "…" : "."}` : ""; };
const vaOFue = (p, hoy) => (p.hasta < hoy ? "fueron" : "van");
const INDIRECTO = "Es el costo directo; lo indirecto (prestaciones, permisos, vehículos) se reparte por parcela, no por cultivo.";

// Los ciclos de lo que se nombró, del más nuevo al más viejo, con su cuenta y lo que les falta por capturar.
function ciclosDe(data, h, hoy) {
  const m = new Map(), como = new Map(analisisDe(data, { hoy }).ciclos.map(c => [c.clave, c]));
  for (const r of porCiclo(data).renglones) if (r.ciclo && esDe(h)(r)) { const x = m.get(r.ciclo.clave) || { clave: r.ciclo.clave, nombre: r.ciclo.nombre, l: [], desde: r.fecha, hasta: r.fecha }; m.set(x.clave, x); x.l.push(r); if (r.fecha < x.desde) x.desde = r.fecha; if (r.fecha > x.hasta) x.hasta = r.fecha; }
  return [...m.values()].map(x => ({ ...x, ...cuentasDe(x.l), falta: como.get(x.clave)?.estado === "incompleto" ? como.get(x.clave).porqueIncompleto : [] })).sort((a, b) => b.hasta.localeCompare(a.hasta));
}
const ojo = (c) => (c.falta.length ? `· Ojo, le puede faltar costo (${c.falta[0]}).` : "");
// Lo vendido que no dice de qué cultivo es: casi siempre, lo que tomó la bodega (su libro no lo dice). Sin esto, el ajo parece puro costo.
const sinCultivoDicho = (data, p = null) => {
  const { total: m, bodega } = vendidoSinCultivo(data, p);
  return m > 0 ? `Aparte hay ${fmt(m)} vendidos que no dicen de qué cultivo${bodega === m ? ": es lo que tomó la bodega" : bodega > 0 ? `; de eso, ${fmt(bodega)} es lo que tomó la bodega` : ""}.` : "";
};

// ─── Lo gastado ───────────────────────────────────────────────────────────────────────────────────────────────────
export function gastadoEn(h, { q, hoy, data, costoDe }) {
  if (h.otra) return loDeOtraCosa("gasto", h, { q, hoy, data, costoDe });
  if (h.cultivos && q.deFabrica || q.deCiclo) {
    const l = ciclosDe(data, h, hoy).filter(c => c.total > 0); if (!l.length) return { sinDatos: true, texto: `No hay ningún costo registrado${donde(h)}.` };
    if (h.deCadaCultivo) return { irA: "reportes", texto: [`${Alza(h.diceCiclos)}, costo directo:`, ...l.sort((a, b) => b.total - a.total).map(c => `· ${c.nombre}: ${fmt(c.total)}`), l.length > 1 ? `En total, ${fmt(sumarDinero(l.map(c => c.total)))}.` : "", INDIRECTO].filter(Boolean).join("\n") };
    return { irA: "reportes", texto: [...l.slice(0, h.ciclos ? 6 : 3).flatMap(c => [`${c.nombre}${h.parcela ? ` en ${h.parcela.nombre}` : ""} (${periodoCorto(c.desde, c.hasta)}): ${fmt(c.total)} de costo directo.`, `· ${enQue(c)}`, ojo(c)]), INDIRECTO].filter(x => x && x !== "· ").join("\n") };
  }
  const p = q.deFabrica ? elAnio(hoy) : q, d = cuentasDe(porCiclo(data).renglones.filter(esDe(h, p)));
  // El 5 de enero «este año» son cinco días: si no hay nada, se dice además cuánto lleva su ciclo. (De un día o una semana no hace falta.)
  const suCiclo = () => { const c = /-01-01$/.test(p.desde) && ciclosDe(data, h, hoy).filter(x => x.total > 0)[0]; return c ? `Su ciclo, ${c.nombre} (${periodoCorto(c.desde, c.hasta)}), lleva ${fmt(c.total)} de costo directo.` : ""; };
  if (h.cultivos) return d.total > 0 ? { irA: "reportes", texto: [`${Inicio(p, h)} ${vaOFue(p, hoy)} ${fmt(d.total)} de costo directo.`, enQue(d), INDIRECTO].filter(Boolean).join("\n") } : { sinDatos: true, texto: [`No hay ningún costo registrado ${p.dice}${donde(h, p)}.`, suCiclo()].filter(Boolean).join("\n") };
  const k = costoDe({ desde: p.desde, hasta: p.hasta }), r = k.renglones.find(x => x.parcelaId === h.parcela.id); if (!(r?.completo > 0)) return { sinDatos: true, texto: `No hay ningún costo registrado ${p.dice}${donde(h, p)}.` };
  const por = [...d.costos.reduce((m, x) => m.set(x.cultivo || "sin cultivo dicho", sumarDinero(m.get(x.cultivo || "sin cultivo dicho") || 0, x.monto)), new Map())].sort((a, b) => b[1] - a[1]);
  return { irA: "reportes", texto: [`${Inicio(p, h)} ${vaOFue(p, hoy)} ${fmt(r.completo)}${r.indirecto > 0 ? `: ${fmt(r.directo)} de lo trabajado y lo usado ahí, y ${fmt(r.indirecto)} de lo indirecto que le toca` : " de costo"}.`, enQue(d), por.length > 1 ? `Por cultivo: ${por.map(([c, m]) => `${c} ${fmt(m)}`).join(", ")}.` : "", k.pendiente > 0 ? `En esas fechas hay ${fmt(k.pendiente)} de costos indirectos del rancho sin repartir: no están en ninguna parcela.` : ""].filter(Boolean).join("\n") };
}
// «¿Qué cultivo ha costado más?», «lo gastado por parcela»: uno por uno, de más a menos, y con lo general suma lo de Finanzas. (Contestaba lo de todo
// el rancho en el mes, sin decir ninguno.) Sin fechas, lo que va del año. De una parcela, su costo completo del cierre; lo demás, el directo.
const REPARTOS = [["cultivo", /\b(por|cada|que|cual|cuales) (cultivos?|ciclos?)\b/], ["parcela", /\b(por|cada|que|cual|cuales) parcelas?\b/], ["actividad", /\b(por|cada|que|cual|cuales) (actividad(es)?|trabajos?)\b/]];
export const pideReparto = (frase, h) => { const d = REPARTOS.find(([, re]) => re.test(normalP(frase)))?.[0]; return !d || (h.otra && d === "actividad") || (d === "parcela" && h.parcela) || (d === "cultivo" && h.cultivos) ? null : d; };
export function gastadoPor(dim, h, { q, hoy, data, costoDe }) {
  const p = q.deFabrica ? elAnio(hoy) : q, todo = deTodo(h), busca = h.otra ? seBusca(h) : null, parte = h.otra ? PARTES_DICHAS.find(([re]) => re.test(normalP(h.otra))) : null, cuanto = (r) => (parte ? Number(r.que?.[parte[1]]) || 0 : !busca || busca.test(normalP(r.actividad)) ? r.monto : 0), nombre = new Map((data.parcelas || []).map(x => [x.id, x.nombre])), por = new Map(), pon = (k, m) => { if (m) por.set(k, sumarDinero(por.get(k) || 0, m)); }, S = (l) => sumarDinero(l.map(x => x[1]));
  let total = 0, general = 0;
  if (dim === "parcela" && todo) { const c = costoDe({ desde: p.desde, hasta: p.hasta }); for (const r of c.renglones) pon(r.nombre, r.completo); pon("Bodega", c.bodega?.total); pon("Sin parcela dicha", c.sinParcela?.total); total = c.rancho; general = sumarDinero(total, -S([...por])); }
  else { for (const r of porCiclo(data).renglones) if (r.tipo === "costo" && esDe(h, p)(r)) pon(dim === "cultivo" ? r.cultivo || "Sin cultivo dicho" : dim === "parcela" ? (r.enBodega ? "Bodega" : nombre.get(r.parcelaId) || "Sin parcela dicha") : r.actividad || "Sin decir qué", cuanto(r));
    if (todo) ({ total, monto: general } = fueraDeLosCiclos(data, { desde: p.desde, hasta: p.hasta })); }
  // Lo que no es una parcela (ni un cultivo) va después, con su nombre: a «¿en qué parcela?» no se contesta «Bodega».
  const NO_ES = ["Bodega", "Sin parcela dicha", "Sin cultivo dicho", "Sin decir qué"], hay = [...por].filter(([, m]) => m > 0), l = hay.filter(([k]) => !NO_ES.includes(k)).sort((a, b) => b[1] - a[1]), fuera = l.slice(8), aparte = NO_ES.flatMap(k => hay.filter(([x]) => x === k)); if (!hay.length) return h.otra ? null : { sinDatos: true, texto: `No hay ningún costo registrado ${p.dice}${donde(h, p)}.` };
  return { irA: "reportes", texto: [`${Inicio(p, h)}, ${h.otra ? `lo que ${parte ? `se fue en ${parte[2].toLowerCase()}` : `costó «${h.otra}»`} en cada ${dim}` : `lo que costó cada ${dim}`}, de más a menos:`.replace(",,", ","), ...l.slice(0, 8).map(([k, m]) => `· ${k}: ${fmt(m)}`), fuera.length ? `· Otr${dim === "cultivo" ? "o" : "a"}s ${fuera.length}: ${fmt(S(fuera))}` : "",
    ...aparte.map(([k, m]) => `· ${k}: ${fmt(m)}`), general > 0 ? `· General del rancho (${dim === "parcela" ? "gastos generales y lo indirecto que falta repartir" : "prestaciones, gastos chicos, lo que no es de campo"}): ${fmt(general)}` : "",
    todo ? `En total, ${fmt(total)}: lo mismo que en Finanzas.` : `En total, ${fmt(S(hay))} de costo directo.`].filter(Boolean).join("\n") };
}
// Por hectárea, los ciclos de ese cultivo, como en Para decidir; de una parcela en un ciclo, lo suyo.
export function porHectareaDe(h, { hoy, data, numero }) {
  const l = analisisDe(data, { hoy }).ciclos.filter(c => (!h.cultivos || h.cultivos.includes(nombreDelCultivo(c.cultivo))) && (!h.ciclos || h.ciclos.some(x => x.clave === c.clave))).map(c => { const p = h.parcela && c.parcelas.find(x => x.parcelaId === h.parcela.id); return h.parcela ? { nombre: `${c.nombre} en ${h.parcela.nombre}`, ultimo: c.ultimo, costo: p?.costo || 0, ha: p?.ha, porHa: p?.porHa, faltanHa: [h.parcela.nombre] } : c; }).filter(c => c.costo > 0).sort((a, b) => b.ultimo.localeCompare(a.ultimo)); if (!l.length) return { sinDatos: true, texto: `No hay ningún costo registrado${donde(h)}.` };
  return { texto: [...l.slice(0, h.ciclos ? 6 : 3).map(c => `${c.nombre}: ${fmt(c.costo)}${c.porHa ? ` en ${numero(c.ha)} ha = ${fmt(Math.round(c.porHa))} por hectárea` : ` (faltan las hectáreas${c.faltanHa.length ? ` de ${juntar(c.faltanHa)}` : ""}: por hectárea no se sabe)`}`), INDIRECTO].join("\n") };
}
// «¿A cuánto nos sale el kilo de chile?»: el costo del ciclo entre lo que ha salido por báscula, el mismo de Para decidir (25 dic: «ningún gasto que diga kilo»).
export const POR_KILO = (n) => /\b(el|un|cada|por|la|una) (kilo|kg|tonelada|ton)\b/.test(n) && /\b(cost|cuest|sale\b|salio\b|gast)/.test(n) && !/\bvend/.test(n);
export function porKiloDe(h, { hoy, data, numero }) {
  const l = analisisDe(data, { hoy }).ciclos.filter(c => (!h.cultivos || h.cultivos.includes(nombreDelCultivo(c.cultivo))) && (!h.ciclos || h.ciclos.some(x => x.clave === c.clave))).map(c => { const p = h.parcela ? c.parcelas.find(x => x.parcelaId === h.parcela.id) : c; return { nombre: `${c.nombre}${h.parcela ? ` en ${h.parcela.nombre}` : ""}`, ultimo: c.ultimo, costo: p?.costo || 0, kg: p?.kg || 0 }; }).filter(c => c.costo > 0 && (h.cultivos || h.parcela || c.kg > 0)).sort((a, b) => b.ultimo.localeCompare(a.ultimo));
  if (!l.length) return { sinDatos: true, texto: `No hay ningún costo registrado${donde(h)} con kilos que hayan salido por báscula.` };
  return { texto: [...l.slice(0, 4).map(c => (c.kg > 0 ? `${c.nombre}: ${fmt(c.costo)} de costo directo entre ${numero(Math.round(c.kg))} kg que han salido por báscula = ${fmt(Math.round(c.costo / c.kg * 100) / 100)} el kilo.` : `${c.nombre}: ${fmt(c.costo)} de costo directo, y nada ha salido por báscula: por kilo no se sabe.`)), l.some(c => c.kg > 0) ? "Lo cosechado que no ha salido no está contado: conforme salga, el kilo baja." : "", INDIRECTO].filter(Boolean).join("\n") };
}
// ─── Lo vendido ───────────────────────────────────────────────────────────────────────────────────────────────────
// «¿A quién le vendimos?»: los nombres, de más a menos. (Contestaba que no había ninguna venta que dijera «quién».)
const PIDE_A_QUIEN = /\b(a )?quien(es)?\b|\bclientes?\b|\bcomprador(es)?\b/;
export const pideAQuien = (frase) => PIDE_A_QUIEN.test(normalP(frase));
export function aQuienSeVendio(data, h = {}, p = null) {
  const m = new Map(), suya = suelto(h, p, data); for (const x of vivos(delRancho(vendidoDe(data)))) { if (!x.cliente || !suya(x)) continue; m.set(x.cliente, sumarDinero(m.get(x.cliente) || 0, Number(x.monto) || 0)); }
  const l = [...m].sort((a, b) => b[1] - a[1]); return l.length ? `A quién: ${l.slice(0, 6).map(([quien, monto]) => `${quien} ${fmt(monto)}`).join(", ")}${l.length > 6 ? ` y ${l.length - 6} más` : ""}.` : "Lo registrado no dice a quién.";
}
// «¿Cuándo vendimos el chile?»: el último día con una venta de eso, y qué fue.
export function loUltimoVendido(h, { hoy, data }) {
  const suya = suelto(h, null, data), busca = h.otra ? seBusca(h) : null, l = vivos(delRancho(vendidoDe(data))).filter(x => x.fecha && x.fecha <= hoy && Number(x.monto) > 0 && suya(x) && (!busca || busca.test(normalP([x.concepto, x.cliente, x.cultivo].filter(Boolean).join(" ")))));
  const fecha = l.map(x => x.fecha).sort().at(-1), son = l.filter(x => x.fecha === fecha); return { de: `${donde(h)}${h.otra ? ` que diga «${h.otra}»` : ""}`, fecha: fecha || null, monto: sumarDinero(son.map(x => Number(x.monto))), que: [...new Set(son.map(x => x.concepto || x.cultivo || "").filter(Boolean))] };
}
export function vendidoEn(h, { q, hoy, data, conQuien = false }) {
  if (h.otra) return loDeOtraCosa("venta", h, { q, hoy, data });
  if (h.cultivos && q.deFabrica || q.deCiclo) {
    const l = ciclosDe(data, h, hoy).filter(c => c.ingresoTotal > 0), aparte = sinCultivoDicho(data, q.deCiclo ? q : null); if (!l.length) return { sinDatos: true, texto: `No hay ninguna venta registrada${donde(h).replace(/^ en/, " de")}.${aparte ? ` ${aparte}` : ""}` };
    return { texto: [...l.slice(0, h.ciclos ? 6 : 3).map(c => `${c.nombre}${h.parcela ? ` en ${h.parcela.nombre}` : ""}: ${fmt(c.ingresoTotal)} vendidos.`), conQuien ? aQuienSeVendio(data, h) : "", aparte, "Es lo vendido, se haya cobrado o no."].filter(Boolean).join("\n") };
  }
  const p = q.deFabrica ? elAnio(hoy) : q, d = cuentasDe(porCiclo(data).renglones.filter(esDe(h, p))), aparte = h.cultivos ? sinCultivoDicho(data, p) : "";
  return d.ingresoTotal > 0 ? { texto: [`${Inicio(p, h)} ${vaOFue(p, hoy)} ${fmt(d.ingresoTotal)} de ventas.`, conQuien ? aQuienSeVendio(data, h, p) : "", aparte, "Es lo vendido, se haya cobrado o no."].filter(Boolean).join("\n") } : { sinDatos: true, texto: `No hay ninguna venta registrada ${p.dice}${donde(h, p)}.${aparte ? ` ${aparte}` : ""}` };
}
// ─── Cómo va ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Lo que todavía no vende no «pierde», y sin costo registrado no se sabe si ganó.
const contra = (vendido, costo) => [`· Se vendió ${fmt(vendido)}`, costo > 0 ? `· Costó ${fmt(costo)}` : "· De lo que costó no hay nada registrado: no se sabe si quedó algo", costo > 0 ? (vendido >= costo ? `A favor: ${fmt(sumarDinero(vendido, -costo))}` : `En contra: ${fmt(sumarDinero(costo, -vendido))}`) : ""].filter(Boolean);
// Por hectárea, si así se preguntó: con las hectáreas del ciclo (las de Para decidir) o las de la parcela (25 dic: se saltaba el «por hectárea» sin decirlo).
const cadaHa = (dif, ha, faltan = []) => (ha > 0 ? `· Por hectárea, en ${fmtN(ha)} ha: ${fmt(Math.abs(Math.round(dif / ha)))} ${dif >= 0 ? "a favor" : "en contra"}` : `· Por hectárea no se sabe: faltan las hectáreas${faltan.length ? ` de ${juntar(faltan)}` : ""}.`);
export function comoVa(h, { q, hoy, data, costoDe, porHa = false }) {
  if (h.cultivos && q.deFabrica || q.deCiclo) {
    const l = ciclosDe(data, h, hoy).filter(c => c.total > 0 || c.ingresoTotal > 0); if (h.deCadaCultivo) l.sort((a, b) => b.total - a.total); if (!l.length) return { sinDatos: true, texto: `No hay ventas ni costos registrados${donde(h).replace(/^ en/, " de")}.` };
    const como = porHa ? new Map(analisisDe(data, { hoy }).ciclos.map(c => [c.clave, h.parcela ? { ha: c.parcelas.find(x => x.parcelaId === h.parcela.id)?.ha, faltanHa: [h.parcela.nombre] } : c])) : null, ha = (c) => (como ? cadaHa(c.ingresoTotal - c.total, como.get(c.clave)?.ha, como.get(c.clave)?.faltanHa) : "");
    return { irA: "reportes", texto: [...l.slice(0, h.ciclos ? 6 : 3).flatMap(c => { const n = `${c.nombre}${h.parcela ? ` en ${h.parcela.nombre}` : ""}`; return c.ingresoTotal > 0 ? [`${n}:`, ...contra(c.ingresoTotal, c.total), ha(c), ojo(c)] : [`${n}: lleva ${fmt(c.total)} de costo directo y no tiene ventas a su nombre.`]; }), sinCultivoDicho(data, q.deCiclo ? q : null), INDIRECTO].filter(Boolean).join("\n") };
  }
  const p = q.deFabrica ? elAnio(hoy) : q, d = cuentasDe(porCiclo(data).renglones.filter(esDe(h, p))), costo = h.cultivos ? d.total : costoDe({ desde: p.desde, hasta: p.hasta }).renglones.find(x => x.parcelaId === h.parcela.id)?.completo || 0;
  if (!(d.ingresoTotal > 0) && !(costo > 0)) return { sinDatos: true, texto: `No hay ventas ni costos registrados ${p.dice}${donde(h, p)}.` };
  return { irA: "reportes", texto: (d.ingresoTotal > 0 ? [`${Inicio(p, h)}:`, ...contra(d.ingresoTotal, costo), porHa ? h.parcela ? cadaHa(d.ingresoTotal - costo, Number(h.parcela.hectareas) || 0, [h.parcela.nombre]) : "· Por hectárea se dice por ciclo, sin decir fechas." : "", h.cultivos ? INDIRECTO : ""] : [`${Inicio(p, h)} ${vaOFue(p, hoy)} ${fmt(costo)} de costo${h.cultivos ? " directo" : ""} y no hay ventas registradas.`]).filter(Boolean).join("\n") };
}

// «¿Qué cultivo dejó más?»: ciclo por ciclo, lo vendido menos su costo directo. Lo que no se sabe se dice: sin ventas a su nombre no hay con qué compararlo.
export function loQueDejoCada({ hoy, data }) {
  const l = ciclosDe(data, {}, hoy), con = l.filter(c => c.ingresoTotal > 0).map(c => ({ c, queda: c.total > 0 ? sumarDinero(c.ingresoTotal, -c.total) : null })).sort((a, b) => (b.queda ?? b.c.ingresoTotal) - (a.queda ?? a.c.ingresoTotal)), sin = l.filter(c => !(c.ingresoTotal > 0) && c.total > 0).sort((a, b) => b.total - a.total);
  if (!con.length) return { sinDatos: true, irA: "reportes", texto: ["Todavía no hay ventas que digan de qué cultivo son: no se sabe cuál dejó más.", sinCultivoDicho(data)].filter(Boolean).join("\n") };
  const una = ({ c, queda }) => `· ${c.nombre}: ${queda == null ? `se vendió ${fmt(c.ingresoTotal)} y no hay costo registrado: no se sabe cuánto quedó` : `${fmt(Math.abs(queda))} ${queda >= 0 ? "a favor" : "en contra"} (se vendió ${fmt(c.ingresoTotal)} y costó ${fmt(c.total)})${c.falta.length ? ", y le puede faltar costo" : ""}`}`;
  return { irA: "reportes", texto: ["Lo que dejó cada cultivo, lo vendido menos su costo directo:", ...con.slice(0, 6).map(una), sin.length ? `Sin ventas a su nombre: ${juntar(sin.slice(0, 5).map(c => `${c.nombre} (costó ${fmt(c.total)})`))}${sin.length > 5 ? `, y ${sin.length - 5} más` : ""}.` : "", sinCultivoDicho(data), INDIRECTO].filter(Boolean).join("\n") };
}

// ─── Otra cosa: mano de obra, insumos, diésel, luz, el deshierbe ──────────────────────────────────────────────────
// Las líneas de Finanzas que la nombran, con su nombre de ahí. Lo demás se busca en los trabajos y en los gastos.
const LINEAS = [[/^(mano|nominas?|rayas?|sueldos?|salarios?|personal|gente|trabajador(es)?)\b/, ["mo", "personal", "prestaciones", "bonos", "bajas"]], [/^insumos?$/, ["insumos", "insumos_directos", "ajustes_insumos", "consumo_general", "ajustes_generales"]], [/^(maquinaria|maquinas?|tractor(es)?|vehiculos?)$/, ["maq_cuota", "vehiculos"]], [/^prestacion(es)?$/, ["prestaciones"]], [/^(bonos?|incentivos?)$/, ["bonos"]], [/^mermas?$/, ["mermas"]]];
const PARTES_DICHAS = [[/^(mano|nominas?|rayas?|sueldos?|salarios?|personal|gente|trabajador(es)?)\b/, "manoDeObra", "Mano de obra"], [/^insumos?$/, "insumos", "Insumos"], [/^(maquinaria|maquinas?)$/, "maquinaria", "Maquinaria"]];
// «La cosecha del chile» no es un trabajo que se llame así: son los que se hacen al cosechar (corte, juntar, manojear). Los dice su momento, el mismo del ciclo.
const MOMENTOS_DICHOS = [[/^cosech(as?|ar)$/, "cosecha", "Cosecha"], [/^(postcosecha|poscosecha)$/, "postcosecha", "Postcosecha"], [/^prepara(cion|r)$/, "preparacion", "Preparación"]];
// El aguinaldo, las vacaciones y la prima que se van generando, cada uno por su lado (decía el total de las tres como si fuera del aguinaldo).
const PRESTACIONES_DICHAS = [[/^aguinaldos?$/, "aguinaldo", "Aguinaldo que se generó"], [/^vacaciones$/, "vacaciones", "Vacaciones que se generaron"], [/^primas?$/, "prima", "Prima vacacional que se generó"]];
// Y lo que en Finanzas no es de ningún ciclo, con su nombre de ahí.
const APARTADOS_DICHOS = [[/^(mantenimientos?|reparacion(es)?|composturas?)$/, "mantenimiento"], [/^(ganado|vacas?|pasturas?|becerros?)$/, "ganado"], [/^(ausencias?|incapacidad(es)?|permisos?|festivos?)$/, "ausencia"]];
export { cuantos, juntar };
// Los trabajos y los gastos (o las ventas) que dicen una cosa en unas fechas. Un trabajo puede venir en varios renglones (repartido entre dos siembras).
// («Sembrar» se busca también como «siembra»; «regar», como «riego»; de dos palabras, «sacar estacas», tienen que estar las dos.)
// Una palabra corta («gas», «luz», «hule») se busca entera: recortada, «gas» encontraba el ganado y todo lo que dijera «gastos» (25 dic).
const comoPalabra = (x) => {
  const t = raiz(x).replace(/[^a-z0-9]/g, ""), o = x.replace(/[^a-z0-9]/g, ""); if (t.length > 3) return `\\b${t}`;
  return `\\b(?:${[...new Set([t, o, o.replace(/s$/, ""), o.replace(/es$/, "")])].filter(w => w.length > 2).join("|") || o})(?:e?s)?\\b`;
};
function seBusca(h) {
  const [uno, dos] = normalP(h.otra).split(" "), r = UN_TRABAJO.test(uno) ? uno.slice(0, -2) : ""; if (!r) return new RegExp(comoPalabra(uno));
  const raices = [r.length > 3 ? r : uno, r.replace(/e([^aeiou]+)$/, "ie$1"), r.replace(/o([^aeiou]+)$/, "ue$1")].filter((x, i, l) => (i === 0 || x !== r) && l.indexOf(x) === i);
  return new RegExp(`${dos ? `(?=.*${comoPalabra(dos)})` : ""}.*\\b(?:${raices.join("|")})`);
}
export function loQueLaDice(que, h, p, data, menos = []) {
  const busca = seBusca(h), suya = suelto(h, p, data);
  return { t: que === "gasto" ? porCiclo(data).renglones.filter(x => x.tipo === "costo" && x.fuente && esDe(h, p)(x) && !menos.includes(x) && busca.test(normalP(`${x.actividad} ${maquinaDeTexto(x.escrito) || x.maquina || ""}`))) : [],
    g: vivos(delRancho(que === "gasto" ? gastadoDe(data) : vendidoDe(data))).filter(x => suya(x) && busca.test(normalP([x.concepto, x.categoria, x.proveedor, x.cliente, x.metodo, x.notas || x.nota].filter(Boolean).join(" ").replace(/_/g, " ")))) };
}
// Las líneas de una cosa en unas fechas: [{ dice, monto }].
function lineasDeUnaCosa(que, h, p, { data, costoDe, suyo, r }) {
  const n = normalP(h.otra), dice = `«${h.otra}»`, l = [], busca = seBusca(h), S = (x) => sumarDinero(x.map(y => Number(y.monto) || 0)), pon = (texto, monto) => l.push({ dice: texto, monto });
  if (que === "gasto" && !suyo) {
    const claves = LINEAS.find(([re]) => re.test(n))?.[1]; if (claves) for (const x of r.lineas) if (claves.includes(x.clave) && x.monto) pon(`· ${x.nombre}: ${fmt(x.monto)}`, x.monto);
    if (/^bodegas?$/.test(n)) { const c = costoDe({ desde: p.desde, hasta: p.hasta }), g = (c.generales?.porCategoria || []).filter(x => /bodega/.test(x.categoria)); if (c.bodega?.total > 0) pon(`· Trabajo de bodega: ${fmt(c.bodega.total)}`, c.bodega.total); for (const x of g) if (x.monto > 0) pon(`· ${Alza(nombreDeGasto(x.categoria))}: ${fmt(x.monto)}`, x.monto); }
  }
  if (que === "venta" && !suyo) for (const x of r.lineasIngreso) if (busca.test(normalP(x.nombre))) pon(`· ${x.nombre}: ${fmt(x.monto)}`, x.monto);
  // De un cultivo o una parcela, lo de la gente, los insumos o las máquinas viene en cada renglón (25 dic: decía que nada dice «gente»).
  const parte = que === "gasto" && suyo ? PARTES_DICHAS.find(([re]) => re.test(n)) : null, suyos = parte ? porCiclo(data).renglones.filter(x => x.tipo === "costo" && esDe(h, p)(x) && Number(x.que?.[parte[1]]) > 0) : [];
  if (suyos.length) { const m = sumarDinero(suyos.map(x => Number(x.que[parte[1]]))); pon(`· ${parte[2]}: ${fmt(m)} en ${cuantos(new Set(suyos.map(x => x.id)).size, "registro", "registros")}`, m); return l; }
  const suMomento = que === "gasto" ? MOMENTOS_DICHOS.find(([re]) => re.test(n)) : null;
  if (suMomento) {
    const t = porCiclo(data).renglones.filter(x => x.tipo === "costo" && x.momento === suMomento[1] && esDe(h, p)(x)), por = new Map(); for (const x of t) if (x.actividad) por.set(x.actividad, sumarDinero(por.get(x.actividad) || 0, x.monto));
    const a = [...por].sort((x, y) => y[1] - x[1]).map(([x]) => x); if (t.length) pon(`· ${suMomento[2]}${a.length ? ` (${a.slice(0, 4).join(", ")}${a.length > 4 ? "…" : ""})` : ""}: ${fmt(S(t))}`, S(t));
  }
  const apartado = que === "gasto" && !suyo ? APARTADOS_DICHOS.find(([re]) => re.test(n))?.[1] : null, deEse = apartado ? porCiclo(data).renglones.filter(x => x.tipo === "costo" && !x.ciclo && apartadoDe(x) === apartado && esDe(h, p)(x)) : [];
  if (deEse.length) pon(`· ${APARTADOS[apartado]}: ${fmt(S(deEse))}`, S(deEse));
  const prest = que === "gasto" && !suyo ? PRESTACIONES_DICHAS.find(([re]) => re.test(n)) : null, i = data.indirectos || {}, generado = !prest ? [] : [...(i.partes || []), ...(i.pendientes || []), ...(i.noProduccion || []).flatMap(x => x.detalle || [])].filter(x => x.fuente === "prestaciones" && x.concepto === prest[1] && x.fecha >= p.desde && x.fecha <= p.hasta);
  if (generado.length) pon(`· ${prest[2]}: ${fmt(S(generado))}`, S(generado));
  if (l.length && !deEse.length && !generado.length) return l;
  const { t, g } = loQueLaDice(que, h, p, data, deEse);
  // Unas vacaciones o un festivo que pagó la raya no son un trabajo.
  const pagos = t.filter(x => x.ausencia), hechos = t.filter(x => !x.ausencia);
  if (pagos.length) pon(`· Lo que la raya pagó como ${dice}: ${fmt(S(pagos))} en ${cuantos(new Set(pagos.map(x => x.id)).size, "día", "días")}`, S(pagos));
  if (hechos.length) pon(`· Trabajos de ${dice}: ${fmt(S(hechos))} en ${cuantos(new Set(hechos.map(x => x.id)).size, "registro", "registros")}`, S(hechos));
  if (g.length) pon(que === "gasto" ? `· Gastos que dicen ${dice}: ${fmt(S(g))} en ${cuantos(g.length, "gasto", "gastos")}` : `· Lo vendido que dice ${dice}: ${fmt(S(g))} en ${cuantos(g.length, "venta", "ventas")}`, S(g));
  return l;
}
function loDeOtraCosa(que, h, { q, hoy, data, costoDe }) {
  // De un cultivo sin decir fechas, ciclo por ciclo: el corte del chile de 2025 no es del chile de 2026 (25 dic: los sumaba).
  if (h.cultivos && !h.ciclos && q.deFabrica) {
    const de1 = (c) => ({ ...h, ciclos: [c], diceCiclos: c.nombre }), en1 = (c) => ({ desde: c.desde, hasta: c.hasta, dice: `en ${c.nombre}`, deCiclo: true });
    const cs = ciclosDe(data, { ...h, otra: null }, hoy).map(c => ({ c, l: lineasDeUnaCosa(que, de1(c), en1(c), { data, costoDe, suyo: true, r: { lineas: [], lineasIngreso: [] } }) })).filter(x => x.l.length);
    if (cs.length) { const { texto } = loDeOtraCosa(que, de1(cs[0].c), { q: en1(cs[0].c), hoy, data, costoDe }); return { texto: [texto, ...cs.slice(1, 4).map(({ c, l }) => `En ${c.nombre}${h.parcela ? `, en ${h.parcela.nombre}` : ""}: ${fmt(sumarDinero(l.map(x => x.monto)))}.`)].join("\n") }; }
  }
  const suyo = !deTodo({ ...h, otra: null }), p = q.deFabrica && suyo ? elAnio(hoy) : q, dice = `«${h.otra}»`, de = (x) => { const r = resultadoDe(data, { desde: x.desde, hasta: x.hasta }); return { r, l: lineasDeUnaCosa(que, h, x, { data, costoDe, suyo, r }) }; }, { r, l } = de(p);
  // Sin decir de cuándo se contesta de este mes y, además, de lo que va del año: «¿cuánto pagamos de renta?» decía que nada, y era de marzo.
  const a = q.deFabrica && !suyo ? elAnio(hoy) : null, delAnio = a ? sumarDinero(de(a).l.map(x => x.monto)) : 0, deAntes = delAnio > 0 && Math.abs(delAnio - sumarDinero(l.map(x => x.monto))) > 0.004;
  const enCiclos = h.deCadaCultivo ? sumarDinero(ciclosDe(data, { ...h, otra: null }, hoy).map(c => (que === "gasto" ? c.total : c.ingresoTotal))) : 0;
  const total = h.deCadaCultivo ? `${Alza(h.diceCiclos)} ${/^los/.test(h.diceCiclos) ? "llevan" : "suma"} ${fmt(enCiclos)} de ${que === "gasto" ? "costo directo" : "ventas"}.` : suyo ? (que === "gasto" ? gastadoEn : vendidoEn)({ ...h, otra: null }, { q: p, hoy, data, costoDe }).texto.split("\n")[0]
    : que === "gasto" ? `Todo el rancho, en esas fechas: ${fmt(costoDe({ desde: p.desde, hasta: p.hasta }).rancho)} entre costo y gasto.` : `Todo lo vendido en esas fechas: ${fmt(r.ingresos)}.`;
  // Lo que se compró de eso para el almacén: el dinero ya salió (está en el flujo) y todavía no es gasto (25 dic: se contestaba que nada, sin decirlo).
  const busca = seBusca(h), comprado = que === "gasto" && !suyo ? sumarDinero(dineroDe(data).movs.filter(m => m.clase === "almacen" && m.fecha >= p.desde && m.fecha <= p.hasta && busca.test(normalP(`${m.concepto || ""} ${m.quien || ""}`))).map(m => m.monto)) : 0, almacen = comprado > 0 ? `Para el almacén se compró en esas fechas: ${fmt(comprado)}. Cuenta como gasto cuando se usa.` : "";
  if (!l.length) return { sinDatos: !deAntes && !almacen, texto: [`${Inicio(p, h)} no hay ${que === "gasto" ? "ningún trabajo ni gasto" : "ninguna venta"} que diga ${dice}${a && !deAntes && !(delAnio > 0) ? `, y ${a.dice.replace(/,$/, "")} tampoco` : ""}.`, deAntes ? `${Alza(a.dice)} sí: ${fmt(delAnio)}.` : total, almacen].filter(Boolean).join("\n") };
  return { texto: [`${Inicio(p, h)}, de ${dice}:`.replace(",,", ","), ...l.map(x => x.dice), total, deAntes ? `${Alza(a.dice)}, de ${dice}: ${fmt(delAnio)}.` : "", almacen].filter(Boolean).join("\n") };
}

// ─── A quién ──────────────────────────────────────────────────────────────────────────────────────────────────────
// La persona o el proveedor que se nombra: el que tiene todas sus palabras en la pregunta o, si no, una que sólo es suya («¿cuánto le debemos a Semillas?»).
// Si dos se llaman igual de parecido a lo que se dijo, `null`: no se escoge a uno (25 dic).
export function losQueSeLlaman(frase, nombres = []) {
  const n = new Set(normalP(frase).split(" ")), l = [...new Set(nombres.filter(Boolean))].map(nombre => { const todo = normalP(nombre).split(" "); return { nombre, todo, w: todo.filter(x => x.length > 3), van: todo.filter(y => n.has(y)).length }; }).filter(x => x.w.length);
  const enteros = l.filter(x => x.w.every(y => n.has(y))), mejor = (l1, de) => { const m = Math.max(...l1.map(de)); return l1.filter(x => de(x) === m); };
  if (enteros.length) return mejor(mejor(mejor(enteros, x => x.w.length), x => x.van), x => -x.todo.length).map(x => x.nombre);
  const una = l.filter(x => x.w.some(y => n.has(y) && l.filter(z => z.w.includes(y)).length === 1) && !esOtraPersona(frase, x.nombre)); return una.length === 1 ? [una[0].nombre] : [];
}
export const aQuien = (frase, nombres) => { const l = losQueSeLlaman(frase, nombres); return l.length === 1 ? l[0] : null; };
// EL NOMBRE QUE SE DIJO, ENTERO: a «¿cuánto debe Miguel Fulano?» se contestaba lo de Milagros Fulano, que sólo comparte el apellido (25 dic). ¿Trae la pregunta, pegada a lo
// que coincide, otra palabra con mayúscula que no es de él? Escrito todo con minúsculas, la de antes, si no es un verbo, un artículo ni un título.
const ANTES_DE_UN_NOMBRE = new Set("el la los las de del al con por para que y o le les se nos me lo ya no si debe deben debia debemos debo pago pague pagamos pagaron pagado pagarle presto preste prestamos prestaron prestado abono abonado abonamos toca tocan gana gano ganado cobra cobro vino vinieron falta falto faltado trabaja trabajo trabajado hizo hecho anda anduvo esta estuvo checo llego entro salio dio dimos dieron dado doy damos dar darle vendio vendimos vendido compro compramos comprado comprar trae tiene lleva queda quedan corresponde mando entrego entregamos fue sigue hoy ayer antier ahora ahorita dia dias semana mes ano".split(" "));
export function esOtraPersona(frase, nombre) {
  const suyas = new Set(normalP(nombre).split(" ")), w = String(frase || "").replace(SIGNOS, " ").trim().split(/\s+/), n = w.map(normalP), con = w.slice(1).some(x => /^\p{Lu}/u.test(x)), deNombre = (i) => i > 0 && i < w.length && /^\p{Lu}/u.test(w[i]) && !TITULOS.has(n[i]) && !DE_TODO.has(n[i]);
  for (let i = 0; i < w.length; i++) {
    if (n[i].length < 3 || !suyas.has(n[i])) continue;
    if (!con) { if (i > 0 && /^[a-z]{3,}$/.test(n[i - 1]) && !suyas.has(n[i - 1]) && !ANTES_DE_UN_NOMBRE.has(n[i - 1]) && !TITULOS.has(n[i - 1]) && !DE_TODO.has(n[i - 1])) return true; continue; }
    for (let j = i - 1; deNombre(j); j--) if (!suyas.has(n[j])) return true;
    for (let j = i + 1; deNombre(j); j++) if (!suyas.has(n[j])) return true;
  }
  return false;
}
// «¿Qué debemos hacer hoy?», «¿cuándo debemos fertilizar?»: lo que toca hacer, no una deuda (25 dic: contestaba lo que se le debe a los proveedores).
export const TOCA_HACER = /\bdeb(o|e|en|emos|eria|erian|eriamos) (?!(pagar|abonar|liquidar|saldar|cobrar|entregar|dar)(le|les|se|lo|la)*\b)[a-z]+[aei]r(le|les|se|lo|la|los|las|nos)*\b/;
export const QUE_TOCA = /\bque (se )?(deb(o|e|emos)|hay que|toca|tenemos que) hacer\b/;
// «¿Cuánto gastó Migue?»: quién. Un nombre con mayúscula, o alguien que se sabe quién es (25 dic: se saltaba el nombre y contestaba lo de todo el rancho). No es
// nadie: «el rancho», «hoy», una parcela («¿cuánto gastó Naranjo 1?»), un cultivo ni la empresa; y «se vendió chile» dice qué, no quién.
const NO_ES_NADIE = new RegExp(`^(el|la|los|las|lo|en|de|del|por|para|con|hoy|ayer|antier|mas|menos|todos?|todas?|este|esta|cada|se|su|un|una|al|a|y|usted|${MESES.join("|")})$`);
export function quienDicho(frase, data = {}) {
  const m = /(?:^|[^\p{L}])(se\s+)?(?:gast[oó]|vendi[oó])\s+([\p{L} ]+)/iu.exec(String(frase || "")); if (!m || m[1]) return "";
  const w = m[2].trim().split(/\s+/), con = (x) => /^\p{Lu}/u.test(x || "") && !NO_ES_NADIE.test(normalP(x)), uno = normalP(w[0]); if (!uno || NO_ES_NADIE.test(uno) || deTodos(uno)) return "";
  const h = deQueHabla(frase, data); if ([h.parcela?.nombre, ...(h.varias || []), ...(h.cultivos || [])].some(x => x && normalP(x).split(" ")[0] === uno)) return "";
  if (con(w[0])) return [w[0], ...(con(w[1]) ? [w[1]] : [])].join(" ");
  const sabidos = [...(data.titulares || []), ...(data.trabajadores || []), ...(data.encargados || [])].map(x => normalP(x?.nombre).split(" ")[0]); return w[0].length > 3 && sabidos.some(x => x && x.startsWith(normalP(w[0]))) ? w[0] : "";
}
