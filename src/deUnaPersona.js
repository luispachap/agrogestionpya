// LO DE UNA SOLA PERSONA, preguntado al asistente (25 dic): «¿cuánto le toca a Fulano?», «¿qué hizo ayer?», «¿vino?». Es lo que se pregunta el sábado
// y de una persona sólo sabía lo que se le pagó y lo que debe. No hace cuentas suyas: lo que le toca sale de `semanaDePago`, la de Pagos al personal,
// y lo que hizo, de `trabajosDe`, lo mismo que ve ella en «Mis días». De quien no hay nada registrado no se dice que faltó: no se sabe. Puro.
import { fmt, sumarDias, sumarDinero, diaConNombre, diasConNombre, diaDeLaSemana, sueldoVigente, Alza, fechaDicha, vivos } from "./calculos.js";
import { normalP, parcelaDicha, periodoDicho, juntar, cuantos, MESES, esOtraPersona } from "./deQueSePregunta.js";
import { semanaDePago, personalDeLaSemana } from "./semanaDePago.js";
import { CLASES_AUSENCIA, ausenciasDe } from "./pagos.js";
import { festivoEn } from "./festivos.js";
import { trabajosDe, loHecho } from "./porPersona.js";
import { lugarDeActividad } from "./acomodoRaya.js";
import { catalogoDeClaves } from "./claves.js";
import { jornadasDe } from "./checador.js";
import { diasQueLeTocan } from "./prestaciones.js";
import { acuerdoDe } from "./prestamos.js";

// LE_DOY es la raya que viene, en presente («¿cuánto le pago el sábado?», «¿cuánto va a cobrar?»): el día que se dice es el del pago, no el de su trabajo. GANO, lo de unos días.
const CUANDO = "(?: (?:hoy|manana|(?:el|este) sabado|esta semana))?", LE_DOY = new RegExp(`\\bcuanto (?:le |se le )(?:toca|tocan|corresponde|falta)\\b|\\bcuanto (?:les? )?(?:pago|pagare|pagaremos|doy|damos|(?:voy|vamos|van|va) a (?:dar|pagar)(?:les?)?)${CUANDO} a\\b|\\bcuanto (?:ha[y]|tengo|tenemos) que (?:darle|pagarle)${CUANDO} a\\b|\\bcuanto (?:se )?les? pagan?${CUANDO} a\\b|\\bcuanto (?:recibe|se lleva|va a (?:cobrar|recibir|ganar|tocarle))\\b|\\bcuanto (?:es|son|va a ser|sale) (?:lo |(?:la )?raya |el pago )?de\\b|\\bde cuanto (?:es|sera|va a ser) (?:la raya|el pago) de\\b`), SU_RAYA = /\bcuanto (es|va a ser|sera) (la raya|el pago) de\b/;
const GANO = /\bcuanto (gano|ha ganado|lleva ganado|va ganando|le toco|le tocaron|le correspondio)\b/, LE_TOCA = { test: (n) => LE_DOY.test(n) || GANO.test(n) }, SU_SUELDO = /\bsueldo de\b|\bcuanto (gana|cobra)\b|\bcuanto (se )?(les? )?(pago|pagan?|pagamos)\b.*\b(por (el |un |la )?(dia|semana)|al dia|a la semana)\b/;
const QUE_HIZO = /\b(que|en que|donde) (hizo|ha hecho|anduvo|anda|estuvo|trabajo|ha trabajado|andaba)\b|\bdonde esta\b|\bcuanto (trabajo|ha trabajado)\b|\bcuant[oa]s dias (trabajo|ha trabajado|lleva|vino|falto|ha faltado|ha venido)\b/, SI_VINO = /^(y )?(ya |si )?(?!(quien|quienes|cuant\w+|que|en|cuando|donde|como|a)\b)(\w+ ){0,3}(vino|falto|trabajo|checo|llego)\b/;
// (25 dic: «¿desde cuándo trabaja Fulano?» contestaba el último día de «Trabajo general», y «¿cuántos días de vacaciones le quedan?», quién estaba de vacaciones.)
const DESDE_CUANDO = /\bdesde cuando (trabaja|chambea|esta|anda|viene)\b|\bcuando (entro|empezo|comenzo) (a (trabajar|chambear)|al rancho|aqui|con nosotros)\b|\bcuant[oa]s? (anos|tiempo|meses) (tiene|lleva)\b|\bcuanto (tiene|lleva) (\w+ ){0,3}(trabajando|chambeando|aqui|en el rancho|con nosotros)\b|\bantiguedad\b|\bfecha de ingreso\b/, A_QUE_HORA = /\ba que horas? (llego|entro|salio|se fue|checo|empezo|termino)\b/;
const SUS_VACACIONES = /\bvacaciones\b/, ESTA_DE_VACACIONES = /\b(esta|anda|sigue|salio)\b.*\bvacaciones\b/;
// SU PRÉSTAMO: lo que se le prestó, lo que lleva abonado, lo que debe y en qué se quedó. «Falta por pagarLE a Fulano» es lo que se le debe a él.
const SU_PRESTAMO = /\ble falt(a|an) (a .+ )?(por |de )?pagar\b|\bles? (he |hemos |han |ha )?prest(e|amos|aron|o|ado)\b|\bcuando (empieza|empezara|comienza|va) a pagar\b|\bpag(o|a|ado)\b.*\bsus? prestamos?\b|\bcuanto (ha|lleva) abonado\b|\bcuanto (se )?les? (descuento|descuentan?|descontamos|rebajo|rebajan?|rebajamos)\b|\bcuanto (ha[y]|tengo|tenemos) que (descontar|rebajar)(les?)?\b|^(el |los )?prestamos? del? [a-z]/;
export const suPrestamo = (n) => SU_PRESTAMO.test(n);
export const suSueldo = (n) => SU_SUELDO.test(n), suRaya = (n) => SU_RAYA.test(n);
// «¿Ya le pagué a Fulano?», «¿ya cobró Fulano?» (25 dic: contestaba cuánto se le pagó en todo el mes): lo de su semana, y arriba si ya, si falta o si fue una parte.
const YA_SE_LE_PAGO = /\bya (?:se )?(?:les? |nos )?(?:pag(?:o|ue|amos|aron|aste)|(?:he|hemos|han|ha) pagado)\b.* a \w|\bya (?:cobr(?:o|aron)|(?:ha|han) cobrado)\b/;
export const yaSeLePago = (n) => YA_SE_LE_PAGO.test(n) && !SU_PRESTAMO.test(n);
export const deDinero = (n) => LE_TOCA.test(n) || yaSeLePago(n) || SU_PRESTAMO.test(n) || SU_SUELDO.test(n) || (SUS_VACACIONES.test(n) && !ESTA_DE_VACACIONES.test(n));   // esto sólo a quien ve los pagos
export const sobreUno = (n) => deDinero(n) || QUE_HIZO.test(n) || SI_VINO.test(n) || DESDE_CUANDO.test(n) || A_QUE_HORA.test(n) || ESTA_DE_VACACIONES.test(n);

// LOS DÍAS DE CADA QUIEN ENTRE DOS FECHAS CUALESQUIERA. `semanaDePago` cuenta una semana de pago, con su raya entera; pedirle un mes dejaba fuera los días de la
// raya que queda a caballo: el lunes 30 de noviembre, que se pagó el 5 de diciembre, salía «nadie tiene nada registrado». Se cuenta semana por semana y de cada
// una se toman sólo sus días. Lo que la raya pagó sin decir de qué días es del mes donde cae la mitad de esa semana.
export function diasDeCadaQuien(data, { desde, hasta, hoy, ahora }) {
  const lunes = sumarDias(desde, 1 - diaDeLaSemana(desde)), ss = [], en = (f) => f >= desde && f <= hasta;
  for (let d = lunes; d <= hasta && d <= hoy; d = sumarDias(d, 7)) ss.push({ medio: sumarDias(d, 3), s: semanaDePago(data, { desde: d, hasta: sumarDias(d, 6), hoy, ahora }) });
  return { nadie: ss.flatMap(({ s }) => [...s.nadie]).filter(en).sort(), de: (p) => {
    const cs = ss.map(({ medio, s }) => ({ suya: en(medio) || ss.length === 1, c: s.de(p) })), dias = cs.flatMap(({ c }) => c.sem.dias).filter(d => en(d.fecha)), enSuRaya = cs.flatMap(({ c }) => [...c.enSuRaya]).filter(en), junta = (k) => cs.flatMap(({ c }) => c[k]).filter(en);
    return { p, sem: { dias }, dias: dias.filter(d => d.estado === "trabajo").length + enSuRaya.length, sinExplicar: junta("sinExplicar"), faltanMarcas: junta("faltanMarcas"), restoDeLaHoja: sumarDinero(cs.filter(x => x.suya).map(({ c }) => c.restoDeLaHoja)), quizaEnLaHoja: cs.find(({ c }) => c.quizaEnLaHoja)?.c.quizaEnLaHoja || null, semana: cs.length === 1 ? cs[0].c : null };
  } };
}

// Los días que nadie registró, en una frase. Un festivo de ley no es un olvido: se dice que lo es, como en el inicio.
export const decirNadie = (nadie) => { const l = nadie.filter(f => !festivoEn(f)); return [l.length ? `${l.length > 6 ? cuantos(l.length, "día", "días") : `El ${diasConNombre(l)}`} nadie tiene nada registrado.` : "", ...nadie.filter(f => festivoEn(f)).map(f => `El ${diaConNombre(f)} es festivo: ${festivoEn(f).nombre}.`)].filter(Boolean).join(" "); };

// A quién se nombra, de los que cobran sueldo: { persona } · { varias } si a dos les queda el nombre · {} si a nadie.
export function quienDelPersonal(frase, data = {}) {
  const p = parcelaDicha(frase, data.parcelas).parcela, w = new Set(normalP(frase).split(" ")); for (const x of p ? normalP(p.nombre).split(" ") : []) w.delete(x);   // «Don José 1» es la parcela
  // Dicho completo, es ése («M de Zutano» y no «Zutano Dos»): si no, se volvía a preguntar cuál.
  const gente = personalDeLaSemana(data).filter(x => x?.nombre), f = ` ${normalP(frase)} `, enteros = gente.filter(x => f.includes(` ${normalP(x.nombre)} `)).sort((a, b) => b.nombre.length - a.nombre.length || (a.activo === false) - (b.activo === false)); if (enteros.length) return { persona: enteros[0] };
  const l = gente.map(x => ({ x, suyas: normalP(x.nombre).split(" ").filter(y => y.length > 2 && !/^(don|dona|del|las|los)$/.test(y)) })).map(o => ({ ...o, van: o.suyas.filter(y => w.has(y)).length })).filter(o => o.van && !esOtraPersona(frase, o.x.nombre));
  const max = Math.max(0, ...l.map(o => o.van)), mejores = l.filter(o => o.van === max), activos = mejores.filter(o => o.x.activo !== false && !o.x._porBaja), son = activos.length ? activos : mejores;
  return son.length === 1 ? { persona: son[0].x } : son.length ? { varias: son.map(o => o.x.nombre) } : {};
}
// El nombre que se dijo, como se escribió, cuando no es de nadie del personal. (La mayúscula con que empieza la frase no es de un nombre: «¿Vino Fulano?».)
export const nombreDicho = (frase) => /(?:^|\s)(?:a|vino|falt[oó]|trabaj[oó]|hizo|estuvo|anduvo|anda|gan[oó]|gana|ganado|ganando|checó|lleg[oó]|hecho|cobra)\s+((?:don |doña )?\p{Lu}\p{L}+(?: \p{Lu}\p{L}+)?)/u.exec(String(frase || "").replace(/[¿?¡!.,;:«»"']/g, " ").trim().replace(/^\p{Lu}/u, c => c.toLowerCase()))?.[1] || "";

// ¿QUIÉN ESTÁ DE VACACIONES? Hoy, o en las fechas que se digan; si hoy no hay nadie, cuándo fueron las últimas registradas (así se ve si faltó ponerle más días).
export const pideVacaciones = (n) => /\b(quien(es)?|cuant[oa]s( personas)? (estan|andan|hay|salieron|salen)|alguien)\b.*\b(de|sus?|en) vacaciones\b/.test(n);
export function quienDeVacaciones(frase, { data, hoy }) {
  const dicho = periodoDicho(frase, hoy), p = dicho.deFabrica ? periodoDicho("hoy", hoy) : dicho, gente = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(x => [x.id, x.nombre]));
  const todas = ausenciasDe(data.eventos || [], { hasta: p.hasta }).filter(e => e.datos?.clase === "vacaciones" && gente.has(e.datos.trabajadorId)), son = todas.filter(e => e.fecha >= p.desde), nombres = (l) => juntar([...new Set(l.map(e => gente.get(e.datos.trabajadorId)))].sort((a, b) => a.localeCompare(b, "es")));
  if (!son.length) { const u = todas.reduce((m, e) => (e.fecha > m ? e.fecha : m), ""); return { sinDatos: true, texto: u ? `${Alza(p.dice)} no hay vacaciones registradas de nadie. Las últimas, el ${diaConNombre(u)}: ${nombres(todas.filter(e => e.fecha === u))}.` : ausenciasDe(data.eventos || []).some(e => e.datos?.clase === "vacaciones" && gente.has(e.datos.trabajadorId)) ? `${Alza(p.dice)} no hay vacaciones registradas de nadie.` : "No hay vacaciones registradas de nadie." }; }
  if (p.desde === p.hasta) return { texto: `De vacaciones ${p.dice}: ${nombres(son)}.` };
  const por = new Map(); for (const e of son) por.set(e.datos.trabajadorId, [...(por.get(e.datos.trabajadorId) || []), e.fecha]);
  return { texto: [`De vacaciones ${p.dice}:`, ...[...por].map(([id, f]) => [gente.get(id), f]).sort((a, b) => a[0].localeCompare(b[0], "es")).map(([nombre, f]) => `· ${nombre}: ${f.length > 6 ? cuantos(new Set(f).size, "día", "días") : diasConNombre([...new Set(f)].sort())}`)].join("\n") };
}

// DESDE CUÁNDO TRABAJA AQUÍ: su fecha de ingreso, con lo que lleva.
function desdeCuando(p, hoy) {
  const f = p.fechaIngreso; if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f || ""))) return { sinDatos: true, irA: "personal", texto: `De ${p.nombre} falta decir su fecha de ingreso: se pone en su ficha, en Personal.` };
  const [a, m, d] = f.split("-").map(Number), [ha, hm, hd] = hoy.split("-").map(Number), meses = (ha - a) * 12 + hm - m - (hd < d ? 1 : 0), dias = Math.round((Date.parse(hoy) - Date.parse(f)) / 864e5);
  const lleva = juntar([meses >= 12 ? cuantos(Math.floor(meses / 12), "año", "años") : "", meses % 12 > 0 ? cuantos(meses % 12, "mes", "meses") : ""].filter(Boolean)) || cuantos(Math.max(0, dias), "día", "días");
  return { irA: "personal", texto: `${p.nombre} entró el ${diaConNombre(f)} de ${MESES[m - 1]} de ${a}${p.fechaBaja ? ` y dejó de trabajar aquí el ${fechaDicha(p.fechaBaja)}` : dias >= 0 ? `: lleva ${lleva}` : ""}.` };
}
// SUS VACACIONES: los días que le tocan, los que ha tomado y los que le quedan, de la cuenta de Pagos al personal. Si está de vacaciones lo puede saber cualquiera que
// vea el día; su cuenta, sólo quien ve los pagos.
function susVacaciones(p, n, { data, hoy, veLosPagos }) {
  const tomadas = [...new Set([...ausenciasDe(data.eventos || [], {}).filter(e => e.datos?.clase === "vacaciones" && e.datos.trabajadorId === p.id).map(e => e.fecha), ...(data.costoRaya?.vacaciones || []).filter(v => v.trabajadorId === p.id).map(v => v.fecha)])].sort(), hasta = tomadas.filter(f => f <= hoy), l = [];
  if (ESTA_DE_VACACIONES.test(n)) l.push(tomadas.includes(hoy) ? `Sí: hoy ${p.nombre} está de vacaciones.` : `No: hoy ${p.nombre} no tiene vacaciones registradas.${hasta.length ? ` Las últimas, el ${hasta.at(-1).slice(0, 7) === hoy.slice(0, 7) ? diaConNombre(hasta.at(-1)) : fechaDicha(hasta.at(-1))}.` : ""}`);
  if (!veLosPagos) return { texto: l.join("\n") };
  const c = (data.prestaciones?.cuentas || []).find(x => x.personaId === p.id)?.dias;
  if (!c) return { sinDatos: !l.length, irA: "personal", texto: [...l, p.fechaIngreso ? `De ${p.nombre} no se lleva cuenta de vacaciones: falta algún dato de sus prestaciones, en Personal.` : `De ${p.nombre} falta decir su fecha de ingreso: sin ella no se sabe cuántos días de vacaciones le tocan.`].join("\n") };
  const cuales = !tomadas.length ? "" : tomadas.length <= 6 && tomadas.every(f => f.slice(0, 7) === hoy.slice(0, 7)) ? `: ${diasConNombre(tomadas)}` : `; el último, el ${fechaDicha(tomadas.at(-1))}`;
  return { irA: "nomina", texto: [...l, `Vacaciones de ${p.nombre}: ${diasQueLeTocan(c).replace(/^C/, "c")}`, c.tomados > 0 ? `· Ha tomado ${cuantos(c.tomados, "día", "días")}${cuales}` : "· No tiene ninguno registrado",
    c.pendientes == null ? "· No se sabe cuántos traía pendientes de antes: se capturan como saldo inicial de vacaciones, en Pagos al personal." : `· ${c.pendientes === 1 ? "Le queda" : "Le quedan"} ${cuantos(c.pendientes, "día", "días")} por disfrutar`].join("\n") };
}
// A QUÉ HORA CHECÓ: sus entradas y salidas de ese día, como quedaron en el checador. Lo que no se checó no se inventa.
function aQueHora(p, frase, { data, hoy, ahora }) {
  const dicho = periodoDicho(frase, hoy), en = dicho.deFabrica ? periodoDicho("hoy", hoy) : dicho, hora = (m) => new Date(m.cuando).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" }).replace(/\s/g, " ");
  const js = jornadasDe(data.eventos || [], { hoy, ahora }).filter(j => j.trabajadorId === p.id && j.fecha >= en.desde && j.fecha <= en.hasta), cuando = en.dice.replace(/^(hoy|ayer|antier), /, "$1, ");
  if (!js.length) return { sinDatos: true, texto: `De ${p.nombre} no hay ninguna entrada checada ${cuando}.` };
  const una = (j) => j.tramos.map((t, i) => (t.entrada ? `${i ? "volvió a entrar" : "entró"} a las ${hora(t.entrada)} y ${t.salida ? `salió a las ${hora(t.salida)}` : j.adentro ? "todavía no checa salida" : "no checó salida"}` : `checó salida a las ${hora(t.salida)} sin entrada`)).join("; ");
  return { texto: js.length === 1 && en.desde === en.hasta ? `${p.nombre}, ${cuando}: ${una(js[0])}.`.replace(/\.\.$/, ".") : [`${p.nombre}, ${cuando}:`, ...js.slice(-7).map(j => `· ${Alza(diaConNombre(j.fecha))}: ${una(j)}`)].join("\n") };
}

function loPrestado(p, data) {
  const suyos = vivos(data.prestamos).filter(x => x.trabajadorId === p.id && ["activo", "pagado"].includes(x.estado)), S = (l, de) => sumarDinero(l.map(x => Number(x[de]) || 0)), siguen = suyos.filter(x => x.estado === "activo" && sumarDinero(Number(x.monto) || 0, -(Number(x.abonado) || 0)) > 0.004);
  if (!suyos.length) return { sinDatos: true, irA: "nomina", texto: `A ${p.nombre} no se le ha prestado nada, de lo registrado.` };
  if (!siguen.length) return { irA: "nomina", texto: `${p.nombre} no debe nada: ya abonó los ${fmt(S(suyos, "monto"))} que se le prestaron.` };
  const monto = S(siguen, "monto"), abonado = S(siguen, "abonado"), quedo = acuerdoDe(siguen);
  return { irA: "nomina", texto: [`${p.nombre} debe ${fmt(sumarDinero(monto, -abonado))}${abonado > 0.004 ? ` de ${fmt(monto)} que se le prestaron. Ha abonado ${fmt(abonado)}` : " que se le prestaron; todavía no ha abonado"}.`, `${quedo ? `Se quedó en: ${quedo.replace(/\.$/, "")}. ` : ""}No se le descuenta solo.`].join("\n") };
}

export function loDeUnaPersona(frase, { data, hoy, ahora, veLosPagos = true }) {
  const n = normalP(frase), q = quienDelPersonal(frase, data); if (q.varias) return { texto: `¿De quién: ${q.varias.join(" o ")}? Pregúntalo con su nombre completo.` };
  if (!q.persona) return { sinDatos: true, texto: `En el personal no hay nadie que se llame «${nombreDicho(frase)}».` };
  if (SU_PRESTAMO.test(n)) return loPrestado(q.persona, data);
  if (A_QUE_HORA.test(n)) return aQueHora(q.persona, frase, { data, hoy, ahora });
  if (SUS_VACACIONES.test(n)) return susVacaciones(q.persona, n, { data, hoy, veLosPagos });
  if (DESDE_CUANDO.test(n) && !LE_TOCA.test(n) && !QUE_HIZO.test(n)) return desdeCuando(q.persona, hoy);
  if (SU_SUELDO.test(n)) { const v = sueldoVigente(q.persona, hoy); return v.sueldo > 0 ? { irA: "nomina", texto: `${q.persona.nombre} gana ${v.semana ? `${fmt(v.semana)} por semana (${fmt(v.promedio)} al día)` : `${fmt(v.sueldo)} al día`}.` } : { sinDatos: true, texto: `De ${q.persona.nombre} falta decir su sueldo.` }; }
  // Sin decir de cuándo: si vino, hoy; lo demás, esta semana. Una semana se cuenta entera, como se paga.
  // La raya es de la semana y se paga el sábado: «¿cuánto le pago el sábado?», «¿cuánto le toca hoy?» (en sábado) y «¿ya le pagué ayer?» no son de ese día (25 dic:
  // contestaba lo ganado el sábado PASADO, y en sábado, que no le tocaba nada).
  const dicho = periodoDicho(frase, hoy), lunes = sumarDias(hoy, 1 - diaDeLaSemana(hoy)), elDia = !dicho.deFabrica && dicho.desde === dicho.hasta ? dicho.desde : "";
  const delPago = !elDia ? "" : yaSeLePago(n) ? (elDia >= lunes ? "esta semana" : elDia >= sumarDias(lunes, -7) ? "la semana pasada" : "") : LE_DOY.test(n) && !/\bpasado\b/.test(n) && (/\b(el|este) sabado\b/.test(n) || (/\bhoy\b/.test(n) && (diaDeLaSemana(hoy) === 6 || !/\b(tocan?|corresponde|falta)\b/.test(n)))) ? "esta semana" : "";
  const p = delPago ? periodoDicho(delPago, hoy) : dicho.deFabrica ? periodoDicho(SI_VINO.test(n) ? "hoy" : "esta semana", hoy) : dicho, deSemana = /\bsemana\b/.test(p.dice), unDia = p.desde === p.hasta && !deSemana, semana = deSemana || (diaDeLaSemana(p.desde) === 1 && p.hasta <= sumarDias(p.desde, 6) && !unDia), largo = p.hasta > sumarDias(p.desde, 100);
  const s = diasDeCadaQuien(data, { desde: largo ? sumarDias(hoy, 1) : p.desde, hasta: p.hasta, hoy, ahora: ahora || new Date().toISOString() }), c = s.de(q.persona), nombre = q.persona.nombre, parcela = (id) => (data.parcelas || []).find(x => x.id === id)?.nombre;   // (de medio año no se dice día por día quién no tiene registro)
  const suyas = trabajosDe(q.persona.id, { actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [] }).filter(a => a.fecha >= p.desde && a.fecha <= p.hasta && a.fecha <= hoy);
  const hechos = loHecho({ actividades: suyas, catalogo: catalogoDeClaves(data.eventos || []), hasta: hoy, cuantas: Infinity }).map(x => ({ ...x, donde: lugarDeActividad(x, parcela) }));
  const cuales = (l) => (l.length > 6 ? cuantos(l.length, "día", "días") : diasConNombre([...l].sort())), nadie = s.nadie, nadieDice = nadie.length ? `· ${decirNadie(nadie)}` : "";
  const ausentes = c.sem.dias.filter(d => d.estado.startsWith("ausencia") && d.fecha <= p.hasta), clases = [...new Set(ausentes.map(d => d.clase))].map(k => `· ${CLASES_AUSENCIA[k]?.nombre || "Ausencia"}: ${cuales(ausentes.filter(d => d.clase === k).map(d => d.fecha))}`);
  const dudas = [c.faltanMarcas.length ? `· En la tabla, sin entrada ni salida: ${cuales(c.faltanMarcas)}. Todavía no ${c.faltanMarcas.length === 1 ? "le cuenta" : "le cuentan"}.` : "", c.sinExplicar.length && !(c.restoDeLaHoja > 0) ? `· Sin ningún registro: ${cuales(c.sinExplicar)}. No se sabe si vino.` : "", nadieDice];

  const loSuyo = LE_TOCA.test(n) || yaSeLePago(n);
  if (unDia && !loSuyo) {
    const en = (x) => `${x.tipo}${x.donde === "Sin parcela" ? "" : ` (${x.donde})`}`, d = c.sem.dias.find(x => x.fecha === p.desde), siNo = SI_VINO.test(n), falto = /\bfalto\b/.test(n), con = (vino, texto) => ({ texto: siNo ? `${vino !== falto ? "Sí" : "No"}: ${texto}` : Alza(texto) });
    if (hechos.length) return con(true, `${p.dice}, ${nombre} trabajó en ${juntar([...new Set(hechos.map(en))])}.`);
    if (d?.estado.startsWith("ausencia")) return con(false, `${p.dice}, ${nombre} tiene ${(CLASES_AUSENCIA[d.clase]?.nombre || "una ausencia").toLowerCase()}.`);
    if (d?.estado === "trabajo" || d?.estado === "calendario") return con(true, `${p.dice}, ${nombre} tiene su día contado${d.estado === "calendario" ? " por su calendario" : ""}, sin decir en qué trabajó.`);
    if (c.faltanMarcas.length) return { texto: `${Alza(p.dice)}, ${nombre} está en la tabla del día, sin entrada ni salida.` };
    if (nadie.length) return { sinDatos: true, texto: `${Alza(p.dice)} nadie tiene nada registrado. No se sabe si ${nombre} vino.` };
    if (d?.estado === "no_le_toca") return { sinDatos: true, texto: p.hasta < hoy ? `${Alza(p.dice)}, a ${nombre} no le tocaba trabajar, y no hay nada registrado ese día.` : `Hoy a ${nombre} no le toca trabajar, y no hay nada registrado.` };
    return { sinDatos: true, texto: `De ${nombre} no hay nada registrado ${p.dice}. No se sabe si vino.` };
  }
  const inicio = `${nombre}, ${p.dice}:`, resto = c.restoDeLaHoja > 0 ? loSuyo ? `· De eso, la raya le pagó ${fmt(c.restoDeLaHoja)} sin decir de qué días.` : "· La raya le pagó algo sin decir de qué días." : "", quiza = c.quizaEnLaHoja ? "· La raya trae un pago a ese nombre y falta decir si es la misma persona." : "";
  if (loSuyo) {
    // Una semana, como se paga: lo que le toca, lo que ya recibió y lo que falta. De otras fechas, lo que ganó en esos días, igual que en Mano de obra → Por persona.
    const k = semana ? c.semana : null, gano = k ? k.mo : sumarDinero(suyas.map(a => Number(a.costoMO) || 0)), dias = k ? k.dias : new Set(suyas.filter(a => !a._ausencia && !a._deRaya?.sinDias && Number(a.costoMO) > 0).map(a => a.fecha)).size, x = k?.saldo;
    const l = k ? [x.entregado > 0 ? `· Ya se le entregaron ${fmt(x.entregado)}` : "", k.yaDescontado > 0 ? `· Abonó ${fmt(k.yaDescontado)} a su préstamo` : "", k.retencion > 0 ? `· Se le retuvieron ${fmt(k.retencion)}` : "", x.pendiente > 0.004 ? `· Le faltan por recibir ${fmt(x.pendiente)}` : x.entregado > 0 ? "· No le falta nada de lo registrado" : ""] : [];
    const suyos = vivos(data.prestamos).filter(x => x.trabajadorId === q.persona.id && x.estado === "activo"), debe = sumarDinero(suyos.map(x => Math.max(0, sumarDinero(x.monto || 0, -(x.abonado || 0))))), quedo = acuerdoDe(suyos);   // se dice; no se descuenta solo
    const bonos = sumarDinero((data.bonos || []).filter(b => b.personaId === q.persona.id && b.pendiente > 0.004).map(b => b.pendiente));
    const ya = !yaSeLePago(n) || !x || !(gano > 0 || x.entregado > 0) ? "" : !(x.entregado > 0) ? "Todavía no hay ningún pago suyo registrado." : x.pendiente > 0.004 ? "Una parte." : "Sí.";
    return { sinDatos: !(gano > 0), irA: "nomina", texto: [ya, gano > 0 ? `${inicio} ${k ? (p.hasta < hoy ? "le tocaron" : "le tocan") : "ganó"} ${fmt(gano)}${dias ? ` por ${cuantos(dias, "día", "días")}` : ""}.` : `${inicio} no hay nada registrado que le toque.`, ...l, debe > 0.004 ? `· Debe ${fmt(debe)} de préstamo${quedo ? ` (${quedo})` : ""}. No se le descuenta solo.` : "", bonos > 0 ? `· De bonos se le deben ${fmt(bonos)}` : "", ...clases, resto, quiza, ...dudas].filter(Boolean).join("\n") };
  }
  const por = new Map(); for (const x of hechos) { const k = `${x.tipo}${x.donde === "Sin parcela" ? "" : ` en ${x.donde}`}`; por.set(k, new Set([...(por.get(k) || []), x.fecha])); }
  const dias = largo ? new Set(hechos.map(x => x.fecha)).size : c.dias;
  return { sinDatos: !hechos.length && !dias, texto: [`${inicio} ${dias ? `${cuantos(dias, "día", "días")} de trabajo` : "ningún día de trabajo registrado"}.`, ...[...por].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0], "es")).slice(0, 8).map(([k, d]) => `· ${k}: ${cuales([...d])}`), por.size > 8 ? `· Y ${por.size - 8} más` : "", ...clases, resto, quiza, ...dudas].filter(Boolean).join("\n") };
}
