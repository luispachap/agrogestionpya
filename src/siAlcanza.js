// ¿ALCANZA?, preguntado al asistente (25 dic): hay una pantalla que se llama así y él no sabía contestarlo, ni cuánto dinero hay. No hace otra cuenta: los
// saldos y la respuesta son los de esa pantalla (`saldosDeBolsas`, `alcanzaPara`) y lo que falta por pagar, lo de esta semana (`loDeEstaSemana`, que se le
// pasa). Nunca contesta «alcanza» sin saber el saldo, ni con uno viejo: dice que no se sabe y qué falta. Puro.
import { fmt, Alza } from "./calculos.js";
import { normalP } from "./deQueSePregunta.js";
import { alcanzaPara, saldosDeBolsas } from "./vigilancia.js";

// De dinero y de pagarle a la gente: «¿alcanza la urea?» y «¿completamos la siembra?» son otra cosa.
const DE_PAGAR = "(la |el |lo |de |del |esta |los |toda |a |que |se )*(raya|sabado|semana|nomina|gente|pag\\w+|sueldos?|aguinaldos?|todo|falta|deb\\w+)\\b.*", ANTES = "^(y |oye |pero |entonces )?(si |ya |crees que )*(me |nos )?(va a |vamos a )?";
const SI_ALCANZA = new RegExp(`${ANTES}(alcanza(n|ra|mos|r)?|ajusta(mos|r)?)( (el |la |lo )?(dinero|efectivo|lana|feria|saldo|que ha[y]|que tenemos))?( para ${DE_PAGAR})?$`), COMPLETAMOS = new RegExp(`${ANTES}complet(amos|ar|a|o) (para )?${DE_PAGAR}$`);
const DINERO = "(dinero|efectivo|saldos?|lana|feria)", DONDE = "( (en|del?) (el |la |las |los |todas las )?(bancos?|cuentas?|bolsas?|caja|total))", TENEMOS = "(ha[y]|tenemos|tengo|queda|nos queda|traemos)";
const CUANTO_HAY = new RegExp(`^(y |oye )?((cuanto|cuanta|que|cual es el) ${DINERO}( ${TENEMOS})?${DONDE}?|(cuanto|que) ${TENEMOS}( de ${DINERO}|${DONDE}))$`);
export const NOMBRA_EL_SALDO = /^((el |los )?(saldos?|dinero) (en|del?) (el |la |las |los )?(bancos?|cuentas?|bolsas?)|(me |nos )?alcanza(ra)?( el dinero)? para (la raya|el sabado|la semana|pagar))\b/;
export const preguntaSiAlcanza = (frase) => { const n = normalP(frase); return SI_ALCANZA.test(n) || COMPLETAMOS.test(n) ? "alcanza" : CUANTO_HAY.test(n) || (NOMBRA_EL_SALDO.test(n) && !/alcanza/.test(n)) ? "hay" : null; };

export function loDeSiAlcanza(frase, { data, hoy, porPagar = [] }) {
  const pagar = porPagar.map(x => ({ concepto: x.concepto, monto: Number(x.monto) || 0 })).filter(x => x.monto > 0), r = alcanzaPara({ bolsas: saldosDeBolsas(data), compromisos: pagar, hoy }), saldos = r.detalle.map(d => `· ${d.dice}`);
  const falta = r.detalle.some(d => d.sinSaldo), sabe = r.detalle.some(d => !d.sinSaldo);
  if (preguntaSiAlcanza(frase) === "hay") return { sinDatos: !sabe, texto: r.detalle.length ? [sabe ? `${falta ? "De lo que se sabe hay" : "Hay"} ${fmt(r.hay)}:` : "No se sabe cuánto dinero hay:", ...saldos].join("\n") : r.dice };
  return { sinDatos: !["alcanza", "falta"].includes(r.respuesta), texto: [`${Alza(r.respuesta)}. ${r.dice}`, ...(saldos.length ? ["Lo que hay:", ...saldos] : []), ...(pagar.length ? ["Por pagar esta semana:", ...pagar.map(x => `· ${x.concepto}: ${fmt(x.monto)}`)] : ["De lo que la app sabe, no falta nada por pagar esta semana."])].join("\n") };
}
