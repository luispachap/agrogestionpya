// LO QUE SE HIZO EN VARIOS DÍAS, UNA SOLA CUENTA (25 dic). El Resumen semanal decía «Encostalar 9 veces» —contaba renglones: cinco personas el lunes y cuatro el
// martes— y el asistente, de la misma semana, «2 días, hasta 5 personas»; y lo pintado el miércoles sin sus horas salía en uno y en el otro no. Sale de la misma
// lista que «Últimas actividades» (`loHecho`, porPersona.js), junto por trabajo y lugar. Puro: no guarda nada.
//   lista     [{ tipo, donde, dias (0: se sabe qué fue y no qué días), mas (personas el día que más), sinHoras (ninguno de sus días tiene entrada y salida) }]
//   dias      en cuántos días hay trabajo      gente    cuántas personas hubo el día que más
//   sinHoras  los días que están en la tabla sin entrada ni salida: salen aquí y su costo todavía no cuenta      sinDias   lo pagado sin decir de qué días
import { esCuadrilla, esPagoDeGrupo, loHecho, quienLoHizo } from "./porPersona.js";
import { lugarDeActividad } from "./acomodoRaya.js";
import { catalogoDeClaves } from "./claves.js";
import { sumarDinero } from "./calculos.js";
import { BODEGA_GENERAL, NOMBRE_DE_LO_GENERAL, nombreDeBodega, queGeneralEs } from "./cuadrillas.js";

// `cuadrillas`: sólo lo de ellas (los grupos de la raya y los eventuales), no lo de toda la gente.
export const esDeCuadrilla = (a) => esCuadrilla(a?.trabajadorNombre) || esPagoDeGrupo(a) || Number(a?.cuadrilla_personas) > 1 || Number(a?._deRaya?.cuenta?.personas) > 1;
// `porLugar: false`: por trabajo, sin separar en dónde (el mismo día en dos parcelas es un día).
export function loTrabajado(data = {}, { desde, hasta, hoy = hasta, suyo = null, cuadrillas = false, porLugar = true } = {}) {
  const todas = data.actividadesContables || data.actividades || [], actividades = cuadrillas ? todas.filter(esDeCuadrilla) : todas, eventos = data.eventos || [], parcela = (id) => (data.parcelas || []).find(x => x.id === id)?.nombre, fichas = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(t => [t.id, t.nombre]));
  const por = new Map(), porDia = new Map(), sinHoras = [];
  for (const x of loHecho({ actividades, eventos: cuadrillas ? [] : eventos, catalogo: catalogoDeClaves(eventos), hasta: hoy, cuantas: Infinity, quien: quienLoHizo(data), nombre: (id) => fichas.get(id) || "" })) {
    const donde = lugarDeActividad(x, parcela); if (x.fecha < desde || x.fecha > hasta || (suyo && !suyo(x, donde))) continue;
    const k = porLugar ? `${x.tipo}|${donde}` : x.tipo, g = por.get(k) || { tipo: x.tipo, donde: porLugar ? donde : "", fechas: [], mas: 0, total: 0, sinHoras: true }, son = x.personas || 1;
    g.fechas.push(x.fecha); g.mas = Math.max(g.mas, son); g.total += son; g.sinHoras = g.sinHoras && !!x.sinHoras; por.set(k, g);
    // La gente de un día: cada quien una vez, aunque haya andado en dos trabajos; un grupo, por los que eran.
    const d = porDia.get(x.fecha) || { nombres: new Map(), sueltos: 0 }, l = x.quienes || []; l.forEach(q => d.nombres.set(q, Math.max(d.nombres.get(q) || 0, l.length === 1 ? son : 1))); if (!l.length) d.sueltos = Math.max(d.sueltos, son); porDia.set(x.fecha, d);
    if (x.sinHoras) sinHoras.push(x.fecha);
  }
  // Lo que la raya paga sin decir de qué días: si alguien ya dijo qué fue, sale sin inventarle días; si no, se dice aparte cuánto.
  const sin = actividades.filter(a => a?._deRaya?.sinDias && a.fecha >= desde && a.fecha <= hasta && !a.cancelado && !a._deRaya.ausencia);
  for (const a of sin) if (a._deRaya.dicho) { const donde = lugarDeActividad(a, parcela), k = porLugar ? `${a.tipo}|${donde}` : a.tipo; if (suyo && !suyo(a, donde)) continue; const g = por.get(k) || { tipo: a.tipo, donde: porLugar ? donde : "", fechas: [], mas: 0, total: 0 }; por.set(k, { ...g, total: g.total + 1, sinHoras: false }); }
  const nadieDijo = sin.filter(a => !a._deRaya.dicho);
  const lista = [...por.values()].map(({ fechas, ...g }) => ({ ...g, dias: new Set(fechas).size })).sort((a, b) => b.total - a.total || b.dias - a.dias).map(({ total, ...g }) => g);
  return { lista, dias: porDia.size, gente: Math.max(0, ...[...porDia.values()].map(d => Math.max(d.sueltos, [...d.nombres.values()].reduce((s, n) => s + n, 0)))), sinHoras: [...new Set(sinHoras)].sort(), sinDias: { cuantos: nadieDijo.length, monto: sumarDinero(nadieDijo.map(a => a.costoTotal || 0)) } };
}

// DÓNDE FUE LA MANO DE OBRA de unas actividades (la pantalla «Mano de obra»). Lo general del rancho —supervisar, el chofer, el taller, el ganado— no es la
// bodega, y lo que se pagó sin trabajarse va en su renglón. Las partes suman exacto el total; `resto` es lo que no dice en dónde.
export const LO_QUE_PAGO_SIN_TRABAJARSE = "Vacaciones, incapacidades y festivos que pagó la raya";
const suGeneral = (a) => { const que = queGeneralEs(a); return que && que !== "bodega" ? que : ""; };
export const llaveDeLugar = (a) => a.parcelaId || (a.esBodega ? (suGeneral(a) ? `g:${suGeneral(a)}` : `b:${a.cultivoBodega || BODEGA_GENERAL}`) : a._deRaya?.ausencia ? "x:ausencia" : null);
export const nombreDeLugar = (k) => { const [cual, x] = [String(k || "").slice(0, 2), String(k || "").slice(2)]; return cual === "b:" ? nombreDeBodega(x) : cual === "g:" ? NOMBRE_DE_LO_GENERAL[x] || "General" : cual === "x:" ? LO_QUE_PAGO_SIN_TRABAJARSE : null; };
export function dondeSeTrabajo(actividades = []) {
  const S = (l) => sumarDinero(l.map(a => Number(a.costoMO) || 0)), de = (f) => S(actividades.filter(f)), total = S(actividades), parcelas = de(a => a.parcelaId), bodega = de(a => !a.parcelaId && a.esBodega && !suGeneral(a)), ausencias = de(a => !a.parcelaId && !a.esBodega && a._deRaya?.ausencia);
  const general = Object.keys(NOMBRE_DE_LO_GENERAL).map(que => ({ que, nombre: NOMBRE_DE_LO_GENERAL[que], monto: de(a => !a.parcelaId && suGeneral(a) === que) })).filter(x => x.monto);
  return { total, parcelas, bodega, general, ausencias, resto: sumarDinero(total, -parcelas, -bodega, -ausencias, ...general.map(x => -x.monto)) };
}
