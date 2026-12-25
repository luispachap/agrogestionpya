// LAS FECHAS QUE SE DICEN DE OTRA MANERA, preguntadas al asistente (25 dic). «¿Cuánto se gastó del 1 al 15?», «¿cuánto vendió la bodega el 23?», «la quincena
// pasada», «hace 8 días» y «la semana antepasada» no se entendían y se contestaba lo de TODO el mes; y «desde el lunes», sólo lo del lunes. Aquí se ponen con su
// día y su mes («del 1 al 15 de diciembre»), que es como las leen todas las consultas (`periodoDicho`): se arregla una vez y sirve para todas. Lo demás de la
// pregunta queda como se escribió. Un número es un día sólo cuando no puede ser otra cosa: «en el 4» y «¿cuánto lleva el 4?» son la parcela. Puro.
import { sumarDias, diaDeLaSemana, fechaLocal } from "./calculos.js";

export const SIGNOS = /[¿?¡!.,;:«»"']/g;
const sinAcentos = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const normalP = (t) => sinAcentos(t).replace(SIGNOS, " ").replace(/\s+/g, " ").trim();
export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const LETRAS = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20, treinta: 30 };
export const finDeMes = (mes) => { const [a, m] = mes.split("-").map(Number); return `${mes}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, "0")}`; };

const MES = `(${MESES.join("|")})`, DE_ANIO = "(?: del? (20\\d\\d))?", DIAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"], DIA = "(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)";
const CUANTOS = `(\\d{1,3}|${Object.keys(LETRAS).join("|")})`, dos = (n) => String(n).padStart(2, "0"), R = (t) => new RegExp(t, "giu");
const LO_QUE_VIENE = /\b(ha[y] que|vamos a|voy a|van? a|tengo que|tenemos que|vence[nr]?|por (pagar|cobrar)|proxim[oa]|que viene)\b/;
// Antes de «el 4», lo que habla de una parcela («¿cuánto lleva el 4?») y lo que habla de un día («¿quién vino el 4?»).
const DE_PARCELA = /\b(llevan?|gastado|costado|dio|rindio|rinde|tiene|va|cuesta|costo|sembrado|dejo|deja|dejado|gano|perdio|riega|rego|regado)$/, DE_DIA = /\b(vino|vinieron|falto|faltaron|trabajo|trabajaron|trabajamos|hizo|hicieron|hicimos|paso|pago|pagaron|pagamos|pague|vendio|vendimos|vendieron|gasto|gastamos|gastaron|salio|salieron|entro|entraron|llego|llegaron|checo|checaron|compro|compramos|desde|hasta)$/;
// «El jueves 17» es una fecha; «el jueves 17 personas», no.
const QUE_SE_CUENTA = "(?:personas?|trabajador(?:es|as)?|gentes?|hombres|mujeres|cuadrillas?|horas?|pesos|mil|kilos?|cajas?|bultos?|costal(?:es)?|litros?|arpillas?|rejas?|toneladas?|reguladores|surcos|camas|melgas|hect[aá]reas|viajes?|fletes?|por ciento)";
const DEL_DIA = /\b(rayas?|nominas?|pagos?|ventas?|gastos?|compras?|tickets?|partir|dia)$/;

export function conFechasClaras(frase, hoy = fechaLocal(), parcelas = []) {
  const anio = Number(hoy.slice(0, 4)), hoyD = Number(hoy.slice(8)), mesHoy = hoy.slice(0, 7), dow = diaDeLaSemana(hoy), lunes = sumarDias(hoy, 1 - dow), viene = LO_QUE_VIENE.test(normalP(frase));
  const otroMes = (mes, k) => { const t = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 + k; return `${Math.floor(t / 12)}-${dos((t % 12) + 1)}`; }, tiene = (mes, n) => `${mes}-${dos(n)}` <= finDeMes(mes);
  const D = (f) => Number(f.slice(8)), deMes = (f) => `de ${MESES[Number(f.slice(5, 7)) - 1]}`, deAnio = (f) => (Number(f.slice(0, 4)) === anio ? "" : ` de ${f.slice(0, 4)}`), dia = (f) => `${D(f)} ${deMes(f)}${deAnio(f)}`, enMes = (mes) => `en ${deMes(`${mes}-01`).slice(3)}${deAnio(mes)}`;
  const rango = (a, b) => (a >= b ? `el ${dia(a)}` : a.slice(0, 7) === b.slice(0, 7) ? `del ${D(a)} al ${dia(b)}` : `del ${a.slice(0, 4) === b.slice(0, 4) ? `${D(a)} ${deMes(a)}` : dia(a)} al ${dia(b)}`), antes = (a, b) => (a < b ? a : b);
  // Un mes por su nombre es el más reciente que ya empezó; un día por su número, el más reciente que ya pasó o, si se habla de lo que viene, el que sigue.
  const suMes = (nombre, a) => { const m = dos(MESES.indexOf(normalP(nombre)) + 1); return `${a || (`${anio}-${m}` > mesHoy ? anio - 1 : anio)}-${m}`; };
  const esteDia = (n) => { let mes = viene ? (n >= hoyD ? mesHoy : otroMes(mesHoy, 1)) : n <= hoyD ? mesHoy : otroMes(mesHoy, -1); for (let k = 0; k < 3 && !tiene(mes, n); k++) mes = otroMes(mes, viene ? 1 : -1); return `${mes}-${dos(n)}`; };
  const ultimo = (nombre) => sumarDias(hoy, -((dow - DIAS.indexOf(normalP(nombre)) - 1 + 7) % 7 || 7)), dicho = (t) => { const n = normalP(t); return n === "ayer" ? sumarDias(hoy, -1) : /^(antier|anteayer)$/.test(n) ? sumarDias(hoy, -2) : ultimo(n); }, vale = (n) => n >= 1 && n <= 31;
  const quincena = (mes, segunda) => rango(`${mes}-${segunda ? "16" : "01"}`, antes(segunda ? finDeMes(mes) : `${mes}-15`, mes === mesHoy ? hoy : "9999"));
  let t = String(frase ?? ""); const pon = (re, f) => { t = t.replace(R(re), f); };

  // «En Rancho 4 de enero a marzo»: el 4 es de la parcela, no el 4 de enero.
  const conAcento = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[aeioun]/g, (c) => ({ a: "[aá]", e: "[eé]", i: "[ií]", o: "[oó]", u: "[uúü]", n: "[nñ]" })[c]);
  for (const p of parcelas || []) { const x = normalP(p?.nombre); if (/[a-z]{3,} \d+$/.test(x)) pon(`(${conAcento(x)}) de (?=${MES}\\b)`, (_, q) => `${q} en `); }
  pon(`\\bdel? ${DIA} (\\d{1,2})((?: de ${MES})?) al? ${DIA} (\\d{1,2})\\b`, (_, _d, a, mes, _m, _e, b) => `del ${a}${mes} al ${b}`);
  pon(`\\b(?:el )?${DIA} (\\d{1,2})\\b(?: de ${MES}${DE_ANIO})?(?!\\s*${QUE_SE_CUENTA}\\b|[/:.,]\\d|\\s*%| al? \\d)`, (todo, d, n, mes, a) => { if (!vale(+n)) return todo; const f = mes ? `${suMes(mes, a)}-${dos(n)}` : esteDia(+n); return mes || diaDeLaSemana(f) === DIAS.indexOf(normalP(d)) + 1 ? `el ${dia(f)}` : todo; });
  pon("\\b(raya|n[oó]mina) (?:pasada|anterior)\\b", (_, q) => `${q} de la semana pasada`);
  pon("\\b(?:en|el d[ií]a de) (navidad|nochebuena|a[nñ]o nuevo)\\b", (_, q) => ({ navidad: "el 25 de diciembre", nochebuena: "el 24 de diciembre" }[q.toLowerCase()] || "el 1 de enero"));
  pon(`\\bdesde hace (?:como )?${CUANTOS} (d[ií]as?|semanas?|mes(?:es)?|a[nñ]os?)\\b`, (_, c, de) => `en los últimos ${c} ${de}`);
  // «Hace ocho días» es hoy hace una semana, y «hace quince», hace dos.
  pon(`\\bhace (?:como )?${CUANTOS} (d[ií]as?|semanas?|mes(?:es)?|a[nñ]os?)\\b`, (todo, c, de) => { const n = Number(c) || LETRAS[c.toLowerCase()], q = normalP(de)[0]; return !n ? todo : q === "d" ? `el ${dia(sumarDias(hoy, -(n === 8 ? 7 : n === 15 ? 14 : n)))}` : q === "s" ? rango(sumarDias(lunes, -7 * n), sumarDias(lunes, 6 - 7 * n)) : q === "m" ? enMes(otroMes(mesHoy, -n)) : `en ${anio - n}`; });
  pon("\\b(?:en )?la semana antepasada\\b", () => rango(sumarDias(lunes, -14), sumarDias(lunes, -8)));
  pon("\\b(?:(?:en )?el|del) mes antepasado\\b", () => enMes(otroMes(mesHoy, -2)));
  pon("\\b(?:(?:en )?el|del) a[nñ]o antepasado\\b", () => `en ${anio - 2}`);
  pon(`\\bel ${DIA} antepasado\\b`, (_, d) => `el ${dia(sumarDias(ultimo(d), -7))}`);
  pon(`\\b(?:en |de )?la (primera|segunda) quincena(?: de ${MES}${DE_ANIO})?(?![a-z])`, (_, cual, mes, a) => { const segunda = cual.toLowerCase() === "segunda"; return quincena(mes ? suMes(mes, a) : segunda && hoyD <= 15 ? otroMes(mesHoy, -1) : mesHoy, segunda); });
  pon("\\b(?:en )?esta quincena\\b", () => quincena(mesHoy, hoyD > 15));
  pon("\\b(?:en |de )?la (?:quincena (?:pasada|anterior)|[uú]ltima quincena)\\b", () => (hoyD > 15 ? quincena(mesHoy, false) : quincena(otroMes(mesHoy, -1), true)));
  pon("\\b(?:en )?(?:el|este) (pasado )?fin de semana( pasado)?\\b", (_, a, b) => (dow >= 6 && !a && !b ? rango(sumarDias(hoy, 6 - dow), hoy) : rango(sumarDias(lunes, -2), sumarDias(lunes, -1))));
  pon(`\\bsemana del (\\d{1,2})\\b(?: de ${MES}${DE_ANIO})?(?! al? \\d)`, (todo, n, mes, a) => { if (!vale(+n)) return todo; const f = mes ? `${suMes(mes, a)}-${dos(n)}` : esteDia(+n), l = sumarDias(f, 1 - diaDeLaSemana(f)); return `semana ${rango(l, sumarDias(l, 6))}`; });
  pon(`\\b(?:desde|a partir del?) (?:el )?(?:d[ií]a )?(\\d{1,2})((?: de ${MES}(?: del? 20\\d\\d)?)?) (?:hasta|al?) (?:el )?(?:d[ií]a )?(\\d{1,2})\\b`, (_, a, mes, _m, b) => `del ${a}${mes} al ${b}`);
  pon(`\\bdel (\\d{1,2}) al (\\d{1,2})\\b(?! de ${MES}|\\s*%| por ciento)( de este mes| del mes pasado| del mes)?`, (todo, x, y, _m, cual) => {
    const a = +x, b = +y; if (!vale(a) || !vale(b)) return todo;
    const pasado = /pasado/i.test(cual || ""), fin = pasado ? otroMes(mesHoy, -1) : a <= b ? esteDia(a).slice(0, 7) : esteDia(b).slice(0, 7), ini = a <= b ? fin : otroMes(fin, -1);
    return rango(antes(`${ini}-${dos(a)}`, finDeMes(ini)), antes(`${fin}-${dos(b)}`, finDeMes(fin)));
  });
  const numeros = new Set((parcelas || []).map(p => normalP(p?.nombre).split(" ")).filter(w => w.length <= 2).flat());
  if (!/^(y |oye )?cuando\b/.test(normalP(t))) pon(`\\b(el|del)((?: d[ií]a| pasado)?) (\\d{1,2})\\b(?! de ${MES}| al? \\d|\\s*%| por ciento|[/:.,]\\d)`, (todo, art, como, x, ...mas) => {
    const n = +x, donde = mas.find(v => typeof v === "number"), previo = normalP(t.slice(0, donde)); if (!vale(n) || (!como && /\ben$/.test(previo))) return todo;
    if (!como && (art.toLowerCase() === "del" ? !DEL_DIA.test(previo) : (DE_PARCELA.test(previo) && (!numeros.size || numeros.has(String(n)))) || (numeros.has(String(n)) && !DE_DIA.test(previo)))) return todo;
    return `${art} ${dia(esteDia(n))}`;
  });
  // «Desde» tal día es hasta hoy, y «hasta» tal día, desde que empezó su mes.
  pon(`\\b(?:desde|a partir del?) (?:el )?(\\d{1,2}) de ${MES}${DE_ANIO}`, (todo, n, mes, a) => { const f = `${suMes(mes, a)}-${dos(n)}`; return f <= hoy ? rango(f, hoy) : todo; });
  pon(`\\b(?:desde|a partir del?) (?:el )?(${DIA.slice(1, -1)}|ayer|antier|anteayer)(?: pasado)?\\b`, (_, d) => rango(dicho(d), hoy));
  if (!/\b(desde|del)\b/.test(normalP(t))) { pon(`\\bhasta el (\\d{1,2}) de ${MES}${DE_ANIO}`, (todo, n, mes, a) => { const f = `${suMes(mes, a)}-${dos(n)}`; return f <= hoy ? rango(`${f.slice(0, 7)}-01`, f) : todo; }); pon(`\\bhasta (?:el )?(${DIA.slice(1, -1)}|ayer|antier|anteayer)\\b`, (_, d) => { const f = dicho(d); return rango(`${f.slice(0, 7)}-01`, f); }); }
  return t;
}

// Lo que queda de una pregunta es pura fecha: «¿cuánto entró» el 5 de diciembre, «¿cómo nos fue» la semana pasada. Ya normalizado y con las fechas claras.
const A20 = "(?: del? 20\\d\\d)?", PURA_FECHA = new RegExp(`^(?:(?:en|de|del|la|el|los|las|todo|desde|lo que va del?) )*(?:hoy|ayer|antier|anteayer|est[ea] (?:semana|mes|ano)|(?:semana|mes|ano)(?: (?:pasad[oa]|anterior))?|(?:${DIAS.join("|")})(?: pasado)?|\\d{1,2} (?:de ${MES}${A20} )?al \\d{1,2} de ${MES}${A20}|\\d{1,2} de ${MES}${A20}|${MES}${A20}(?: a ${MES}${A20})?|20\\d\\d|ultim[oa]s? (?:\\w+ )?(?:dias?|semanas?|mes(?:es)?|anos?))$`);
export const esPuraFecha = (t) => PURA_FECHA.test(String(t || "").trim());
// La pregunta es de cuándo fue («¿cuándo se regó?», «la última aplicación», «¿hace cuánto?»), no de lo que hubo en unas fechas.
export const preguntaCuando = (n) => /\b(cuando|hace cuanto|cuanto (tiempo|hace))\b|\bultim[oa]\b(?! (dia|semana|mes|ano)\b)/.test(n);

// EL DÍA DE LO QUE SE REGISTRA HABLANDO (25 dic): «ayer compramos…», «el lunes regaron…», «hace 3 días». { fecha } si se dijo UN día que ya pasó; { cual: true } si fueron varios o
// un tramo («la semana pasada»: se pregunta qué día); {} si no se dijo, y entonces es del día del mensaje; { viene: true } si está por hacer: no lleva día de antes.
const VIENE = /(?<!\b(?:en|de|por) la )\bmanana\b|\b(proxim[oa]|que viene|ha[y] que|tenemos que|tengo que|vamos a|voy a|van? a|falta por|[a-z]{3,}(?:ar|er|ir)(?:le|les|lo|la|los|las))\b/, UN_TRAMO = new RegExp(`\\b(?:del )?\\d{1,2}(?: de ${MES}${DE_ANIO})? al \\d{1,2} de ${MES}|\\b(?:la|el|esta|este) (?:semana|quincena|mes|ano) (?:pasad[oa]|antepasad[oa]|anterior)\\b|\\b(?:del |el |de )?(?:${DIAS.join("|")}) (?:al?|y(?: el)?) (?:${DIAS.join("|")})\\b`);
// «El jueves 16» cuando el 16 fue miércoles: no se escoge cuál de los dos quiso decir.
const NO_CUADRA = new RegExp(`\\b(?:${DIAS.join("|")}) \\d{1,2}\\b(?!\\s*${QUE_SE_CUENTA}\\b| de ${MES})`);
const UN_DIA = new RegExp(`\\b(?:(hoy|ayer|anoche|antier|anteayer)|el (?:pasado )?(${DIAS.join("|")})|(?:el )?(\\d{1,2}) de ${MES}(?: del? (20\\d\\d))?)\\b`, "g");
// PARA CUÁNDO no es de cuándo: «presté 1500 a Fulano, a pagar el sábado» es de hoy, y «compramos urea para el lunes», también.
const PLAZO = R(`\\b(?:a pagar(?:lo|la|los|las|me|nos)?|por pagar|(?:me |nos |se )?(?:lo |la |los |las |les? )?(?:pagan?|pagar[aá]n?|descuentan?|descontar[aá]n?|abonan?|devuelven?)|(?:descontar|cobrar|pagar)(?:le|les|se)?(?:lo|la|los|las)?|para|vencen?|a m[aá]s tardar|antes)\\s+(?:(?:el |la |este |del? )?(?:pr[oó]xim[oa] )?${DIA}(?: que viene)?|(?:el |del )(?:d[ií]a )?\\d{1,2}(?: de ${MES}${DE_ANIO})?|la (?:pr[oó]xima )?(?:semana|quincena)(?: que viene)?|el (?:mes que viene|fin de semana))(?![a-z\\d])`);
const sinPlazo = (t) => String(t ?? "").replace(PLAZO, " ");
export function diaDeLoDicho(frase, hoy = fechaLocal(), parcelas = []) {
  const n = normalP(conFechasClaras(sinPlazo(frase), hoy, parcelas)); if (VIENE.test(n)) return { viene: true };
  if (UN_TRAMO.test(n) || NO_CUADRA.test(n)) return { cual: true };
  const anio = Number(hoy.slice(0, 4)), dias = new Set();
  for (const [, suelto, semana, num, mes, a] of n.matchAll(UN_DIA)) {
    const m = mes && dos(MESES.indexOf(mes) + 1), f = suelto ? sumarDias(hoy, -({ hoy: 0, ayer: 1, anoche: 1 }[suelto] ?? 2)) : semana ? sumarDias(hoy, -((diaDeLaSemana(hoy) - DIAS.indexOf(semana) - 1 + 7) % 7 || 7)) : `${a || (`${anio}-${m}` > hoy.slice(0, 7) ? anio - 1 : anio)}-${m}-${dos(num)}`;
    if (f <= hoy && f <= finDeMes(f.slice(0, 7))) dias.add(f);
  }
  return dias.size === 1 ? { fecha: [...dias][0] } : dias.size ? { cual: true } : {};
}
// Una respuesta que sólo dice el día: «fue ayer», «no, el lunes», «el 23», «viernes». La fecha, o `null` si dice otra cosa.
export function soloDiceElDia(texto, hoy = fechaLocal()) {
  const n = normalP(conFechasClaras(String(texto || "").replace(/^\s*(?:no|si|sí)[,.]?\s+/i, ""), hoy)).replace(/^(?:(?:eso|esto|ese|fue|fueron|es|era|son|del?|lo) )+(?=\S)/, ""), conEl = new RegExp(`^(?:${DIAS.join("|")})\\b`).test(n) || /^\d{1,2}$/.test(n) ? `el ${n}` : n;
  const claro = normalP(conFechasClaras(conEl.replace(/^el (lunes|martes|miercoles|jueves|viernes|sabado|domingo) (\d{1,2})\b/, "el $2"), hoy)); return esPuraFecha(claro) || /^anoche$/.test(claro) ? diaDeLoDicho(claro, hoy).fecha || null : null;
}
// La frase sin su fecha, para leer los números: el 23 de «el 23 compramos 1200» no es el importe. Si no trae fecha, igual que venía.
export function sinElDia(dicha, hoy = fechaLocal(), parcelas = []) {
  const frase = sinPlazo(dicha), t = conFechasClaras(frase, hoy, parcelas), q = t.replace(R(`\\b(?:el |del )?\\d{1,2}(?: de ${MES}${DE_ANIO})? al \\d{1,2} de ${MES}${DE_ANIO}|\\b(?:el |del )?\\d{1,2} de ${MES}${DE_ANIO}|\\b(?:el )?${DIA} \\d{1,2}\\b(?!\\s*${QUE_SE_CUENTA}\\b)`), " ").replace(/\s{2,}/g, " ").trim(); return q === t ? frase : q;
}
