// LA RAYA DE LA SEMANA, preguntada al asistente (25 dic): «¿a quién le falta pagarle?» contestaba la cifra de todos juntos, y «¿cuánto hay que transferir?»
// no la sabía. Es lo que se pregunta el sábado. No hace otra cuenta: a quién le falta sale de `semanaDePago`, la de Pagos al personal; lo que falta
// por entregar, de `loQueFaltaDeLaSemana`, la de ¿Alcanza?; y lo de transferencia, de lo mismo que propone «Pagar a todos» (`propuestaDePagos`). Puro.
import { fmt, sumarDias, sumarDinero, diasConNombre, Alza, vivos } from "./calculos.js";
import { normalP, periodoDicho, cuantos, juntar, MESES } from "./deQueSePregunta.js";
import { semanaDePago, loQueFaltaDeLaSemana, personalDeLaSemana, loQueNoVa } from "./semanaDePago.js";
import { propuestaDePagos } from "./pagos.js";
import { comoSePago, dineroQueSeMovio, datosDelDinero } from "./dineroMovido.js";
import { acuerdoDe } from "./prestamos.js";
import { quienDelPersonal, nombreDicho } from "./deUnaPersona.js";

// «Falta POR pagar», sin decir de quién, es todo lo que se debe (lo contesta `cuentas`); y lo de otra cosa (el aguinaldo, un cliente) no es de aquí.
const A_QUIEN = /\bquien(es)? (nos )?(les? )?falt(a|an|o|aron) (de |que )?(les? )?(pagar|pagarles?|cobrar|darles?|sus? (pagos?|raya|sueldo|dinero)|la raya)\b|\ba quien(es)? no (se |les? |hemos |han |ha )+(pagado|dado su (pago|raya))\b|\bquien(es)? no (ha|han) cobrado\b/;
const EN_QUE = /\bcuanto (les? |se )?((va|van|vamos|voy|ha[y]|toca|tengo|tenemos|falta) (a |que |de )?)?(transferir|dispersar|depositar)(les?)?\b|\bcuanto (se )?(les? )?(transfier[oe]|dispers[oa]|deposit[oa])\b|\bcuanto\b.*\b(ocup|necesit|hace falta|sac[ao]|retir)\w*\b.*\befectivo\b|\bcuanto\b.*\befectivo\b.*\b(ocup|necesit|hace falta|sac[ao]|retir)\w*\b|\bcuanto efectivo (se )?les? (tocan?|doy|damos|pago)\b|\bcuanto (se )?les? (tocan?|doy|damos|pago) (en efectivo|por transferencia)\b/;
const DE_OTRA_COSA = /\b(aguinaldos?|prestamos?|deudas?|facturas?|bodega|clientes?|proveedor(es)?|renta|luz|vacaciones|primas?|bonos?)\b/;
// «¿Ya se pagó?», «¿ya les pagamos a todos?», sin decir otra cosa: si ya se entregó lo de esta semana y, si no, a quién le falta.
const YA = /^(y )?ya (se )?(les? |nos )?(pag(o|ue|amos|aron|aste)|(he|hemos|han|ha) pagado|(esta|estan|quedo|quedaron) pagad[ao]s?)( (a )?(tod[oa]s?|la gente|el personal|los trabajadores|la raya|la nomina|su raya|los sueldos|(toda )?(la|esta) semana( pasada)?|completo))*$/;
// «¿Cuánto le toca a cada quien?», «¿cuánto le pago a cada uno?»: los nombres. «¿A quién le descuento?»: quién debe de préstamo y en qué se quedó.
const CADA_QUIEN = /\bcuanto (se )?les? (tocan?|corresponde|pago|doy|damos|debo|debemos|falta|(voy|vamos) a (pagar|dar))( a)? cada (quien|un[oa]|persona|trabajador)\b|\bcuanto (se )?les? (tocan?|corresponde)( a tod[oa]s)?( esta semana| hoy| manana| (el|este) sabado)?$/;
// «¿A quién ya le pagué?», «¿quién ya cobró?»: los nombres de los que ya recibieron. «¿A quién se le transfiere?»: los mismos que propone «Pagar a todos».
const DE_ESTA = "(?: (?:hoy|ayer|esta semana|la semana pasada|(?:el|este) sabado(?: pasado)?|la raya(?: de la semana)?(?: pasada)?))*$", YA_PAGADOS = new RegExp(`\\ba quien(?:es)? (?:ya )?(?:se )?(?:les? |nos )?(?:ya )?(?:pague|pagamos|pagaron|pago|(?:he|hemos|han|ha) pagado)${DE_ESTA}|\\bquien(?:es)? ya (?:cobr(?:o|aron)|(?:ha|han) cobrado|(?:esta|estan|quedo|quedaron) pagad[oa]s?)${DE_ESTA}`);
const A_QUIEN_TRANSFIERO = /\ba quien(es)? (ha[y] que |se |les? |nos |tengo que |tenemos que |vamos a |voy a |va a |toca |ya )*(transfer|transfier|dispers|deposit)\w*\b/;
const DESCUENTO = /\bquien(es)?\b.*\b(descuent\w*|descontar\w*|descontamos|rebaj(o|ar\w*|amos|an?)|abonar|abonan?)\b/;
export const preguntaDeLaRaya = (frase) => { const n = normalP(frase); return DE_OTRA_COSA.test(n) ? null : A_QUIEN.test(n) || CADA_QUIEN.test(n) ? "quien" : YA_PAGADOS.test(n) ? "pagados" : A_QUIEN_TRANSFIERO.test(n) ? "transferencias" : EN_QUE.test(n) ? "medio" : YA.test(n) ? "ya" : DESCUENTO.test(n) ? "descuento" : null; };

// EN PRESENTE ES LA RAYA QUE VIENE (25 dic): «¿cuánto le pago a Fulano?», «¿cuánto les pago el sábado?» contestaban lo que YA se pagó. «Pagó», con acento, «se le pago»
// y lo que lleva fecha de antes («la semana pasada», «en noviembre») son de lo que ya pasó.
const PAGO_YO = /\bcuanto (dinero )?(les? )?(pago|pagare|pagaremos|doy|damos|(voy|vamos|va|van) a (pagar|dar)(les?)?|(ha[y]|tengo|tenemos) que (pagar|dar)(les?)?|toca (pagar|dar)(les?)?)\b/, DE_ANTES = new RegExp(`\\b(ayer|antier|anteayer|pasad[oa]s?|anterior|ultim[oa]s?|mes|ano|20\\d\\d|${MESES.join("|")})\\b`);
export const delPagoQueViene = (frase) => { const n = normalP(frase); return PAGO_YO.test(n) && !DE_ANTES.test(n) && !/(^|[^\p{L}])pag[óÓ](?!\p{L})/u.test(String(frase)); };
// «¿Cuánto les pago?», «¿cuánto pago mañana?»: lo de todos. Sin «les» se dice de cuándo o a quién.
const DE_TODOS = "(?: (?:a (?:la gente|tod[oa]s|ell[oa]s|los trabajadores|tod[oa] (?:la gente|el personal))|al personal|hoy|manana|(?:el|este) sabado|esta semana|en total|de (?:la )?(?:raya|nomina)|de sueldos))", DAR = "(?:pago|pagare|pagaremos|doy|damos|(?:voy|vamos) a (?:pagar|dar)|(?:ha[y]|tengo|tenemos) que (?:pagar|dar))";
const LES_PAGO = new RegExp(`\\bcuanto (?:dinero )?(?:les ${DAR}${DE_TODOS}*|(?:voy a|vamos a|(?:ha[y]|tengo|tenemos) que|toca) (?:pagar|dar)les${DE_TODOS}*|(?:le )?${DAR}${DE_TODOS}+)$`);
export const cuantoLesPago = (frase) => LES_PAGO.test(normalP(frase));

// QUÉ FALTA POR REGISTRAR DE LA SEMANA (25 dic): lo primero que se ocupa saber antes de pagar. Es lo que dice Pagos al personal (`loQueNoVa`); no lleva dinero,
// así que también se le contesta a quien lleva el día.
const REG = "(registr|captur|anot|apunt)\\w*", QUE_FALTA = new RegExp(`\\bque (cosas? |dias? )?(me |nos )?faltan? (por |de |que )?${REG}\\b|\\bfaltan? (algo|nada|dias?|algun dia) (por |de |que )?${REG}\\b|\\bque (me |nos )?falta para (poder )?(pagar|pagarles?|la raya|cerrar la semana)\\b|\\bque dias? no (se |se ha |se han |hemos |han )?${REG}\\b`);
export const preguntaQueFalta = (frase) => QUE_FALTA.test(normalP(frase));
export function loQueFaltaRegistrar(frase, { data, hoy, ahora }) {
  const p = periodoDicho(/\bpasad[ao]\b/.test(normalP(frase)) ? "la semana pasada" : "esta semana", hoy), s = semanaDePago(data, { desde: p.desde, hasta: sumarDias(p.desde, 6), hoy, ahora: ahora || new Date().toISOString() });
  if (s.raya.personas > 0) return { texto: `${Alza(p.dice)} ya se pagó con la raya de Excel.` };
  const x = loQueNoVa(s, personalDeLaSemana(data).filter(q => q && q.activo !== false && !q._porBaja).map(q => s.de(q)), { hoy }), l = [...x.deTodos, ...x.dePersonas];
  return { sinDatos: false, texto: l.length ? [`${Alza(p.dice)} falta:`, ...l.map(t => `· ${t}`)].join("\n") : `${Alza(p.dice)} no falta nada por registrar.` };
}

export function loDeLaRaya(frase, { data, hoy, ahora }) {
  const que = preguntaDeLaRaya(frase); if (!que) return null;
  if (que === "descuento") {
    const de = new Map(); for (const x of vivos(data.prestamos)) if (x.estado === "activo" && sumarDinero(Number(x.monto) || 0, -(Number(x.abonado) || 0)) > 0.004) de.set(x.trabajadorId, [...(de.get(x.trabajadorId) || []), x]);
    const gente = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(x => [x.id, x.nombre])), l = [...de].map(([id, xs]) => ({ nombre: gente.get(id) || xs[0].nombre || "Sin nombre", debe: sumarDinero(xs.map(x => sumarDinero(Number(x.monto) || 0, -(Number(x.abonado) || 0)))), quedo: acuerdoDe(xs) })).sort((a, b) => b.debe - a.debe || a.nombre.localeCompare(b.nombre, "es"));
    return { texto: l.length ? ["Nada se descuenta solo: se pone al pagar, en «Abonar a préstamo». Deben:", ...l.map(x => `· ${x.nombre}: ${fmt(x.debe)}${x.quedo ? ` (${x.quedo.replace(/\.$/, "")})` : ", sin decir en qué se quedó"}`)].join("\n") : "Nadie debe nada de préstamos: no hay nada que descontar." };
  }
  const p = periodoDicho(/\bpasad[ao]\b/.test(normalP(frase)) ? "la semana pasada" : "esta semana", hoy), sem = { desde: p.desde, hasta: sumarDias(p.desde, 6), hoy, ahora: ahora || new Date().toISOString() }, f = loQueFaltaDeLaSemana(data, sem), s = semanaDePago(data, sem);
  // Un día se sabe si de alguien hay algo; los que vienen, los que nadie registró y los pintados sin marcas, todavía no.
  const seSabe = (d) => !(d > hoy || s.nadie.has(d) || s.sinMarcas.has(d));
  const cuentas = personalDeLaSemana(data).filter(Boolean).map(x => ({ nombre: x.nombre, id: x.id, c: s.de(x) })), pagados = cuentas.filter(x => x.c.saldo.entregado > 0), porNombre = (a, b) => b.monto - a.monto || a.nombre.localeCompare(b.nombre, "es"), S = (l) => sumarDinero(l.map(x => x.monto));
  // De una semana que ya pasó, el dinero que salió esos días, por persona: lo mismo que suma «¿cuánto le pagamos a la gente la semana pasada?».
  const deEntonces = (son = () => true) => { const por = new Map(); for (const m of dineroQueSeMovio(datosDelDinero(data, hoy)).movs) if (m.grupo === "nomina" && m.lado === "sale" && m.fecha >= p.desde && m.fecha <= p.hasta && son(m)) { const k = String(m.quien || "Sin nombre").split(" · ")[0]; por.set(k, sumarDinero(por.get(k) || 0, m.monto)); } return [...por].map(([nombre, monto]) => ({ nombre, monto })).sort(porNombre); };
  const yaPaso = p.hasta < hoy, renglones = (l) => l.map(x => `· ${x.nombre}: ${fmt(x.monto)}`);
  if (que === "pagados") {
    if (yaPaso) { const l = deEntonces(); return l.length ? { texto: [`${Alza(p.dice)} se le pagó a ${cuantos(l.length, "persona", "personas")}, ${fmt(S(l))}:`, ...renglones(l)].join("\n") } : { sinDatos: true, texto: `${Alza(p.dice)} no hay ningún pago a la gente registrado.` }; }
    const l = pagados.map(x => ({ nombre: x.nombre, monto: x.c.saldo.entregado, falta: x.c.saldo.pendiente })).sort(porNombre), faltan = cuentas.filter(x => !(x.c.saldo.entregado > 0) && x.c.saldo.pendiente > 0.004).map(x => x.nombre);
    if (!l.length) return { sinDatos: true, texto: `${Alza(p.dice)} todavía no está registrado el pago de nadie.` };
    return { texto: [`${Alza(p.dice)} se le ha pagado a ${l.length} de ${cuantos(l.length + faltan.length, "persona", "personas")}, ${fmt(S(l))}:`, ...l.map(x => `· ${x.nombre}: ${fmt(x.monto)}${x.falta > 0.004 ? `, y le faltan ${fmt(x.falta)}` : ""}`), faltan.length ? `${faltan.length === 1 ? "Falta" : "Faltan"} ${juntar(faltan)}.` : ""].filter(Boolean).join("\n") };
  }
  if (que === "transferencias" && yaPaso) { const l = deEntonces(m => /transfer|spei|dep[oó]sito/i.test(`${m.medio || ""} ${m.concepto || ""}`)); return l.length ? { texto: [`${Alza(p.dice)} se transfirieron ${fmt(S(l))} a ${cuantos(l.length, "persona", "personas")}:`, ...renglones(l)].join("\n") } : { sinDatos: true, texto: `${Alza(p.dice)} no hay ninguna transferencia a la gente registrada.` }; }
  if (que === "medio" || que === "transferencias") {
    if (!(f.falta > 0.004)) return { texto: `De lo que la app sabe, no falta nada por pagar ${p.dice.split(" (")[0]}.` };
    const antes = comoSePago(data, { desde: sumarDias(sem.desde, -7), hasta: sumarDias(sem.hasta, -7) }), por = propuestaDePagos(f.personas.map(x => ({ a: { id: x.id, tipo: x.clase, nombre: x.nombre }, pendiente: x.falta })), { anteriores: antes.pagos }).filter(x => x.transferencia > 0), T = sumarDinero(por.map(x => x.transferencia));
    const inicio = `${Alza(p.dice)} faltan ${fmt(f.falta)} por entregar${f.estimado ? ", contando con los sueldos lo que falta por registrar" : ""}`, sinDecir = antes.sinDecir.filter(x => x.transferencia > 0.004), cuadrillas = f.cuadrillas?.falta > 1 ? `Aparte, a las cuadrillas: ${fmt(f.cuadrillas.falta)}.` : "";
    const nadaDe = f.personas.filter(x => !(x.registrado > 0) && !(x.pagado > 0) && x.falta > 0.004 && x.porRegistrar.some(seSabe)), contados = nadaDe.length ? `Va contado el sueldo de ${juntar(nadaDe.map(x => x.nombre))} (${fmt(sumarDinero(nadaDe.map(x => x.falta)))}): no ${nadaDe.length === 1 ? "tiene" : "tienen"} nada registrado ${p.dice.split(" (")[0]}.` : "";   // puede que no estén viniendo
    const nota = sinDecir.length ? `En la raya de esa semana también se le dispersó a ${juntar(sinDecir.map(x => `${x.nombre} (${fmt(x.transferencia)})`))} y falta decir quién es: va contado en el efectivo.` : "";
    // «¿Cuánto le transfiero a Fulano?»: lo suyo (contestaba lo de todos).
    const q = que === "medio" ? quienDelPersonal(frase, data) : {}; if (q.varias) return { texto: `¿De quién: ${q.varias.join(" o ")}? Pregúntalo con su nombre completo.` };
    if (que === "medio" && !q.persona && nombreDicho(frase)) return { sinDatos: true, texto: `En el personal no hay nadie que se llame «${nombreDicho(frase)}».` };
    if (q.persona) {
      const x = f.personas.find(y => y.id === q.persona.id), t = por.find(y => y.a.id === q.persona.id)?.transferencia || 0, suya = `${q.persona.nombre}, ${p.dice}`, otro = sinDecir.find(y => normalP(y.nombre) === normalP(q.persona.nombre)); if (!(x?.falta > 0.004)) return { texto: `${suya}: de lo que la app sabe, no le falta nada.` };
      const le = `${suya}: le faltan ${fmt(x.falta)}${x.estimado > 0.004 ? ", contando con su sueldo lo que falta por registrar" : ""}.`;
      return { texto: t > 0 ? [le, `· Por transferencia, lo mismo que la semana pasada: ${fmt(t)}`, `· En efectivo: ${fmt(sumarDinero(x.falta, -t))}`].join("\n") : otro ? `${le} En la raya de la semana pasada se dispersaron ${fmt(otro.transferencia)} a nombre de «${otro.nombre}» y falta decir si es la misma persona.` : `${le} La semana pasada no se le transfirió nada: en efectivo es todo.` };
    }
    if (que === "transferencias") return { texto: T > 0 ? [`${Alza(p.dice)}, por transferencia, lo mismo que la semana pasada, ${fmt(T)} a ${cuantos(por.length, "persona", "personas")}:`, ...por.map(x => ({ nombre: x.a.nombre, monto: x.transferencia })).sort(porNombre).map(x => `· ${x.nombre}: ${fmt(x.monto)}`), `Lo demás, en efectivo: ${fmt(sumarDinero(f.falta, -T))}.`, nota].filter(Boolean).join("\n") : [`La semana pasada no se le transfirió a nadie de la lista: ${p.dice.split(" (")[0]} en efectivo es todo, ${fmt(f.falta)}.`, nota].filter(Boolean).join("\n") };
    if (!(T > 0)) return { texto: [`${inicio}. La semana pasada no se transfirió nada${sinDecir.length ? " a nadie de la lista" : ""}: en efectivo es todo.`, contados, nota, cuadrillas].filter(Boolean).join("\n") };
    return { texto: [`${inicio}:`, `· Por transferencia, lo mismo que la semana pasada: ${fmt(T)} a ${cuantos(por.length, "persona", "personas")}`, `· En efectivo: ${fmt(sumarDinero(f.falta, -T))}`, contados, nota, cuadrillas].filter(Boolean).join("\n") };
  }
  const deben = cuentas.filter(x => x.c.saldo.pendiente > (x.c.enRaya ? 1 : 0.004) && !x.c.quizaEnLaHoja).map(x => ({ nombre: x.nombre, falta: x.c.saldo.pendiente })).sort((a, b) => b.falta - a.falta || a.nombre.localeCompare(b.nombre, "es")), total = sumarDinero(deben.map(x => x.falta)), todos = new Set([...pagados, ...cuentas.filter(x => x.c.saldo.pendiente > 0.004)].map(x => x.id)).size;
  // Lo que falta registrar no se le debe a nadie todavía: se dice aparte, con los sueldos.
  const dias = f.porRegistrar.filter(d => !seSabe(d)), deQuien = f.personas.filter(x => x.porRegistrar.some(seSabe)).map(x => x.nombre), mas = sumarDinero(f.personas.map(x => x.estimado));
  const faltaRegistrar = mas > 0.004 ? `${[dias.length ? `Falta registrar el ${diasConNombre(dias)}` : "", deQuien.length ? `${dias.length ? "y" : "De"} ${dias.length ? "de " : ""}${juntar(deQuien)} no hay nada registrado algunos días` : ""].filter(Boolean).join(", ")}: con los sueldos son ${fmt(mas)}${total > 0 || pagados.length ? " más" : ""}.` : "";
  const lista = deben.map(x => `· ${x.nombre}: ${fmt(x.falta)}`);   // todos: se pregunta a quién
  const ya = que === "ya", No = (t) => (ya ? `Todavía no: ${t}` : Alza(t));
  if (!deben.length) return { sinDatos: !pagados.length, texto: [pagados.length ? `${ya ? "Sí" : "A nadie"}: de lo registrado ${p.dice} ya se entregó todo, ${fmt(sumarDinero(pagados.map(x => x.c.saldo.entregado)))} a ${cuantos(pagados.length, "persona", "personas")}.` : `${Alza(p.dice)} no hay nada registrado que pagar.`, faltaRegistrar].filter(Boolean).join("\n") };
  const encabezado = pagados.length ? `${No(p.dice)} ${deben.length === 1 ? "falta 1" : `faltan ${deben.length}`} de ${cuantos(todos, "persona", "personas")}, ${fmt(total)}:` : `${No(p.dice)} ${ya ? "" : "todavía "}no está registrado el pago de nadie. De lo registrado ${deben.length === 1 ? "le tocan" : "les tocan"} ${fmt(total)} a ${cuantos(deben.length, "persona", "personas")}:`;
  return { texto: [encabezado, ...lista, faltaRegistrar].filter(Boolean).join("\n") };
}
