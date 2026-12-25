// LO QUE SE HIZO EN VARIOS DÍAS, UNA SOLA CUENTA (25 dic). El Resumen semanal decía «Encostalar 9 veces» —contaba renglones: cinco personas el lunes y cuatro el
// martes— y el asistente, de la misma semana, «2 días, hasta 5 personas»; y lo pintado el miércoles sin sus horas salía en uno y en el otro no. Sale de la misma
// lista que «Últimas actividades» (`loHecho`, porPersona.js), junto por trabajo y lugar. Puro: no guarda nada.
//   lista     [{ tipo, donde, dias (0: se sabe qué fue y no qué días), mas (personas el día que más), sinHoras (ninguno de sus días tiene entrada y salida) }]
//   dias      en cuántos días hay trabajo      gente    cuántas personas hubo el día que más
//   sinHoras  los días que están en la tabla sin entrada ni salida: salen aquí y su costo todavía no cuenta      sinDias   lo pagado sin decir de qué días
import { loHecho, quienLoHizo } from "./porPersona.js";
import { lugarDeActividad } from "./acomodoRaya.js";
import { catalogoDeClaves } from "./claves.js";
import { sumarDinero } from "./calculos.js";

export function loTrabajado(data = {}, { desde, hasta, hoy = hasta, suyo = null } = {}) {
  const actividades = data.actividadesContables || data.actividades || [], eventos = data.eventos || [], parcela = (id) => (data.parcelas || []).find(x => x.id === id)?.nombre, fichas = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(t => [t.id, t.nombre]));
  const por = new Map(), porDia = new Map(), sinHoras = [];
  for (const x of loHecho({ actividades, eventos, catalogo: catalogoDeClaves(eventos), hasta: hoy, cuantas: Infinity, quien: quienLoHizo(data), nombre: (id) => fichas.get(id) || "" })) {
    const donde = lugarDeActividad(x, parcela); if (x.fecha < desde || x.fecha > hasta || (suyo && !suyo(x, donde))) continue;
    const k = `${x.tipo}|${donde}`, g = por.get(k) || { tipo: x.tipo, donde, fechas: [], mas: 0, total: 0, sinHoras: true }, son = x.personas || 1;
    g.fechas.push(x.fecha); g.mas = Math.max(g.mas, son); g.total += son; g.sinHoras = g.sinHoras && !!x.sinHoras; por.set(k, g);
    // La gente de un día: cada quien una vez, aunque haya andado en dos trabajos; un grupo, por los que eran.
    const d = porDia.get(x.fecha) || { nombres: new Map(), sueltos: 0 }, l = x.quienes || []; l.forEach(q => d.nombres.set(q, Math.max(d.nombres.get(q) || 0, l.length === 1 ? son : 1))); if (!l.length) d.sueltos = Math.max(d.sueltos, son); porDia.set(x.fecha, d);
    if (x.sinHoras) sinHoras.push(x.fecha);
  }
  // Lo que la raya paga sin decir de qué días: si alguien ya dijo qué fue, sale sin inventarle días; si no, se dice aparte cuánto.
  const sin = actividades.filter(a => a?._deRaya?.sinDias && a.fecha >= desde && a.fecha <= hasta && !a.cancelado && !a._deRaya.ausencia);
  for (const a of sin) if (a._deRaya.dicho) { const donde = lugarDeActividad(a, parcela), k = `${a.tipo}|${donde}`; if (suyo && !suyo(a, donde)) continue; const g = por.get(k) || { tipo: a.tipo, donde, fechas: [], mas: 0, total: 0 }; por.set(k, { ...g, total: g.total + 1, sinHoras: false }); }
  const nadieDijo = sin.filter(a => !a._deRaya.dicho);
  const lista = [...por.values()].map(({ fechas, ...g }) => ({ ...g, dias: new Set(fechas).size })).sort((a, b) => b.total - a.total || b.dias - a.dias).map(({ total, ...g }) => g);
  return { lista, dias: porDia.size, gente: Math.max(0, ...[...porDia.values()].map(d => Math.max(d.sueltos, [...d.nombres.values()].reduce((s, n) => s + n, 0)))), sinHoras: [...new Set(sinHoras)].sort(), sinDias: { cuantos: nadieDijo.length, monto: sumarDinero(nadieDijo.map(a => a.costoTotal || 0)) } };
}
