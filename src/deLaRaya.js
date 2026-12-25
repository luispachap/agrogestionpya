// LA RAYA DE LA SEMANA, preguntada al asistente (25 dic): «¿a quién le falta pagarle?» contestaba la cifra de todos juntos, y «¿cuánto hay que transferir?»
// no la sabía. Es lo que se pregunta el sábado. No hace otra cuenta: a quién le falta sale de `semanaDePago`, la de Pagos al personal; lo que falta
// por entregar, de `loQueFaltaDeLaSemana`, la de ¿Alcanza?; y lo de transferencia, de lo mismo que propone «Pagar a todos» (`propuestaDePagos`). Puro.
import { fmt, sumarDias, sumarDinero, diasConNombre, Alza } from "./calculos.js";
import { normalP, periodoDicho, cuantos, juntar } from "./deQueSePregunta.js";
import { semanaDePago, loQueFaltaDeLaSemana, personalDeLaSemana, loQueNoVa } from "./semanaDePago.js";
import { propuestaDePagos } from "./pagos.js";
import { comoSePago } from "./dineroMovido.js";

// «Falta POR pagar», sin decir de quién, es todo lo que se debe (lo contesta `cuentas`); y lo de otra cosa (el aguinaldo, un cliente) no es de aquí.
const A_QUIEN = /\bquien(es)? (nos )?(les? )?falt(a|an|o|aron) (de |que )?(les? )?(pagar|pagarles?|cobrar|darles?|sus? (pagos?|raya|sueldo|dinero)|la raya)\b|\ba quien(es)? no (se |les? |hemos |han |ha )+(pagado|dado su (pago|raya))\b|\bquien(es)? no (ha|han) cobrado\b/;
const EN_QUE = /\bcuanto (les? |se )?((va|van|vamos|voy|ha[y]|toca|tengo|tenemos|falta) (a |que |de )?)?(transferir|dispersar|depositar)(les?)?\b|\bcuanto (les? )?(transfiero|disperso|deposito)\b|\bcuanto\b.*\b(ocup|necesit|hace falta|sac[ao]|retir)\w*\b.*\befectivo\b|\bcuanto\b.*\befectivo\b.*\b(ocup|necesit|hace falta|sac[ao]|retir)\w*\b/;
const DE_OTRA_COSA = /\b(aguinaldos?|prestamos?|deudas?|facturas?|bodega|clientes?|proveedor(es)?|renta|luz|vacaciones|primas?|bonos?)\b/;
// «¿Ya se pagó?», «¿ya les pagamos a todos?», sin decir otra cosa: si ya se entregó lo de esta semana y, si no, a quién le falta.
const YA = /^(y )?ya (se )?(les? |nos )?(pag(o|ue|amos|aron|aste)|(he|hemos|han|ha) pagado|(esta|estan|quedo|quedaron) pagad[ao]s?)( (a )?(tod[oa]s?|la gente|el personal|los trabajadores|la raya|la nomina|su raya|los sueldos|(toda )?(la|esta) semana( pasada)?|completo))*$/;
export const preguntaDeLaRaya = (frase) => { const n = normalP(frase); return DE_OTRA_COSA.test(n) ? null : A_QUIEN.test(n) ? "quien" : EN_QUE.test(n) ? "medio" : YA.test(n) ? "ya" : null; };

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
  const p = periodoDicho(/\bpasad[ao]\b/.test(normalP(frase)) ? "la semana pasada" : "esta semana", hoy), sem = { desde: p.desde, hasta: sumarDias(p.desde, 6), hoy, ahora: ahora || new Date().toISOString() }, f = loQueFaltaDeLaSemana(data, sem), s = semanaDePago(data, sem);
  // Un día se sabe si de alguien hay algo; los que vienen, los que nadie registró y los pintados sin marcas, todavía no.
  const seSabe = (d) => !(d > hoy || s.nadie.has(d) || s.sinMarcas.has(d));
  if (que === "medio") {
    if (!(f.falta > 0.004)) return { texto: `De lo que la app sabe, no falta nada por pagar ${p.dice.split(" (")[0]}.` };
    const antes = comoSePago(data, { desde: sumarDias(sem.desde, -7), hasta: sumarDias(sem.hasta, -7) }), por = propuestaDePagos(f.personas.map(x => ({ a: { id: x.id, tipo: x.clase, nombre: x.nombre }, pendiente: x.falta })), { anteriores: antes.pagos }).filter(x => x.transferencia > 0), T = sumarDinero(por.map(x => x.transferencia));
    const inicio = `${Alza(p.dice)} faltan ${fmt(f.falta)} por entregar${f.estimado ? ", contando con los sueldos lo que falta por registrar" : ""}`, sinDecir = antes.sinDecir.filter(x => x.transferencia > 0.004), cuadrillas = f.cuadrillas?.falta > 1 ? `Aparte, a las cuadrillas: ${fmt(f.cuadrillas.falta)}.` : "";
    const nadaDe = f.personas.filter(x => !(x.registrado > 0) && !(x.pagado > 0) && x.falta > 0.004 && x.porRegistrar.some(seSabe)), contados = nadaDe.length ? `Va contado el sueldo de ${juntar(nadaDe.map(x => x.nombre))} (${fmt(sumarDinero(nadaDe.map(x => x.falta)))}): no ${nadaDe.length === 1 ? "tiene" : "tienen"} nada registrado ${p.dice.split(" (")[0]}.` : "";   // puede que no estén viniendo
    const nota = sinDecir.length ? `En la raya de esa semana también se le dispersó a ${juntar(sinDecir.map(x => `${x.nombre} (${fmt(x.transferencia)})`))} y falta decir quién es: va contado en el efectivo.` : "";
    if (!(T > 0)) return { texto: [`${inicio}. La semana pasada no se transfirió nada${sinDecir.length ? " a nadie de la lista" : ""}: en efectivo es todo.`, contados, nota, cuadrillas].filter(Boolean).join("\n") };
    return { texto: [`${inicio}:`, `· Por transferencia, lo mismo que la semana pasada: ${fmt(T)} a ${cuantos(por.length, "persona", "personas")}`, `· En efectivo: ${fmt(sumarDinero(f.falta, -T))}`, contados, nota, cuadrillas].filter(Boolean).join("\n") };
  }
  const cuentas = personalDeLaSemana(data).filter(Boolean).map(x => ({ nombre: x.nombre, id: x.id, c: s.de(x) })), pagados = cuentas.filter(x => x.c.saldo.entregado > 0);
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
