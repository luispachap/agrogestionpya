// EL RESUMEN DE LA BODEGA (15 dic, del video del programa anterior: «alertas inteligentes», «calendario inteligente»,
// «hoy», gráficas y conteo rápido). Todo SALE de lo ya registrado: no guarda nada ni decide nada.
// Reglas: un pronóstico se dice como pronóstico (con en qué se basa y cuántos días hubo); sin datos suficientes no hay
// pronóstico. Las alertas dicen el hecho y desde cuándo, no qué hacer. Los umbrales son PROVISIONALES (los dice la bodega).
import { sumarDinero, sumarDias, diaDeLaSemana } from "./calculos.js";
import { ventasDe, cuentasPorCobrar, existenciasDeBodega, margenDe, clientesParaVender, catalogoDeBodega, ventasPorCobrar,
  CLIENTE_GENERAL, T_DIA_ANTES, T_HISTORICO, FRECUENTE_DESDE } from "./bodega.js";
import { diasDeExcel } from "./reporteMensualBodega.js";
import { vigentes } from "./eventos.js";

export const UMBRALES = { ausenteMinimo: 14, semanasPronostico: 8, minimoParaPronostico: 3 };

const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5);

// Lo vendido cada día: lo de aquí (vivo) y, para los días de antes del cambio, lo del programa anterior. Un día que ya
// tiene ventas aquí no se suma dos veces con el de antes.
export function ventasPorDia(eventos = [], { desde = "", hasta = "" } = {}) {
  const m = new Map();
  for (const v of ventasDe(eventos, { desde, hasta })) {
    if (v.cancelada) continue;
    const x = m.get(v.fecha) || { fecha: v.fecha, ventas: 0, tickets: 0, clientes: new Set(), deAntes: false };
    x.ventas = sumarDinero(x.ventas, v.total); x.tickets++; if (v.clienteId && v.clienteId !== CLIENTE_GENERAL.id) x.clientes.add(v.clienteId); m.set(v.fecha, x);
  }
  for (const e of vigentes(eventos)) {
    if (e.tipo !== T_DIA_ANTES) continue; const d = e.datos;
    if ((desde && d.fecha < desde) || (hasta && d.fecha > hasta) || m.has(d.fecha)) continue;
    m.set(d.fecha, { fecha: d.fecha, ventas: d.ventas, tickets: d.tickets, clientes: new Set(d.clientes || []), deAntes: true });
  }
  // Y donde no hay ni lo uno ni lo otro, el reporte mensual de Excel de la bodega (sólo trae lo vendido del día).
  for (const d of diasDeExcel(eventos, { desde, hasta })) if (!m.has(d.fecha)) m.set(d.fecha, { fecha: d.fecha, ventas: d.ventas, tickets: 0, clientes: new Set(), deAntes: true, deExcel: true });
  return [...m.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// EL DÍA EN QUE SE SACÓ EL RESPALDO. Por día no se guarda (va a medias y echaría a perder el pronóstico), pero su venta sí está en el
// total del mes: el calendario enseñaba ese día en blanco y la suma de los días no daba lo del mes (23 dic). Es la diferencia entre
// el mes, según el programa, y sus días ya cerrados. Se dice «hasta la hora del respaldo» y no entra a ningún promedio.
export function diaDelRespaldo(eventos = []) {
  const vivos_ = vigentes(eventos), h = vivos_.filter(e => e.tipo === T_HISTORICO && String(e.datos?.origen?.hasta || "").slice(0, 7) === e.datos?.mes).sort((a, b) => String(a.datos.origen.hasta).localeCompare(String(b.datos.origen.hasta)) || String(a.cuando).localeCompare(String(b.cuando))).at(-1)?.datos;
  if (!h) return null;
  const fecha = h.origen.hasta, dias = vivos_.filter(e => e.tipo === T_DIA_ANTES && e.datos.fecha.startsWith(h.mes)); if (!dias.length || dias.some(e => e.datos.fecha >= fecha)) return null;
  const ventas = sumarDinero(h.ventas || 0, ...dias.map(e => -(e.datos.ventas || 0))), tickets = (h.tickets || 0) - dias.reduce((s, e) => s + (e.datos.tickets || 0), 0);
  return ventas > 0.5 ? { fecha, ventas, tickets: tickets > 0 ? tickets : null } : null;
}

// PRONÓSTICO de un día: el promedio de los mismos días de la semana de las últimas semanas con ventas. Con menos de
// `minimoParaPronostico` días así, no hay pronóstico. Dice el rango (el peor y el mejor) y cuántos días lo sostienen.
// El día que el año pasado no se abrió no se pronostica (25 dic: de Navidad decía «$33,159» y a quién esperar): ese día no hubo venta y los tres de antes y los tres
// de después sí. Con un año pasado a medias no se supone nada.
const cerroElAnioPasado = (dias, fecha) => {
  const antes = `${Number(fecha.slice(0, 4)) - 1}${fecha.slice(4)}`; if (fecha.endsWith("-02-29")) return ""; const con = new Set(); for (const x of dias) if (x.ventas > 0) con.add(x.fecha);
  return !con.has(antes) && [-3, -2, -1, 1, 2, 3].every(k => con.has(sumarDias(antes, k))) ? antes : "";
};
export function pronosticoDe(dias = [], fecha, u = UMBRALES) {
  const cerro = cerroElAnioPasado(dias, fecha); if (cerro) return { hay: false, base: 0, cerro };
  const dSem = diaDeLaSemana(fecha), desde = sumarDias(fecha, -7 * u.semanasPronostico);
  const iguales = dias.filter(x => x.fecha < fecha && x.fecha >= desde && diaDeLaSemana(x.fecha) === dSem && x.ventas > 0);
  if (iguales.length < u.minimoParaPronostico) return { hay: false, base: iguales.length };
  const vs = iguales.map(x => x.ventas), prom = Math.round(vs.reduce((s, n) => s + n, 0) / vs.length * 100) / 100;
  // Quién suele venir ese día: compró en la mitad o más de esos días.
  // Los días que sólo vienen del libro de Excel traen lo vendido, no los tickets ni quién vino: para eso no cuentan.
  const conDetalle = iguales.filter(x => !x.deExcel);
  const veces = new Map(); for (const x of conDetalle) for (const c of x.clientes) veces.set(c, (veces.get(c) || 0) + 1);
  const suelen = [...veces.entries()].filter(([, n]) => n >= Math.ceil(Math.max(1, conDetalle.length) / 2)).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ clienteId: id, veces: n }));
  return { hay: true, base: iguales.length, ventas: prom, minimo: Math.min(...vs), maximo: Math.max(...vs), tickets: conDetalle.length ? Math.round(conDetalle.reduce((s, x) => s + x.tickets, 0) / conDetalle.length) : null, suelen };
}

// EL CALENDARIO del mes: cada día con lo vendido (los que ya pasaron) o su pronóstico (hoy y lo que viene).
export function calendarioDelMes(eventos = [], mes, hoy) {
  const desde = `${mes}-01`, ult = sumarDias(sumarDias(`${mes}-01`, 32).slice(0, 7) + "-01", -1);
  const dias = ventasPorDia(eventos, { desde: sumarDias(desde, -7 * UMBRALES.semanasPronostico - 7), hasta: ult }), por = new Map(dias.map(x => [x.fecha, x])), medio = diaDelRespaldo(eventos), alAnio = (f) => `${Number(f.slice(0, 4)) - 1}${f.slice(4)}`;
  const elAnioPasado = ult >= hoy ? ventasPorDia(eventos, { desde: sumarDias(alAnio(desde), -4), hasta: sumarDias(alAnio(`${mes}-28`), 7) }) : [];
  if (medio && !por.has(medio.fecha)) por.set(medio.fecha, { ...medio, deAntes: true, parcial: true });
  const out = [];
  for (let f = desde; f <= ult; f = sumarDias(f, 1)) {
    const real = por.get(f) || null, p = f >= hoy ? pronosticoDe([...elAnioPasado, ...dias.filter(x => x.fecha < hoy)], f) : null;
    out.push({ fecha: f, diaSemana: diaDeLaSemana(f), real: real && f <= hoy ? { ventas: real.ventas, tickets: real.tickets, deAntes: real.deAntes, deExcel: !!real.deExcel, ...(real.parcial ? { parcial: true } : {}) } : null, pronostico: p && p.hay ? p : null, sinBase: p && !p.hay ? p.base : null });
  }
  return out;
}

// HOY: lo vendido, cuántos tickets, lo que quedó por cobrar de hoy, qué productos y qué clientes.
export function elDiaDeHoy(eventos = [], hoy) {
  const vs = ventasDe(eventos, { desde: hoy, hasta: hoy }).filter(v => !v.cancelada), prod = new Map(), cli = new Map();
  for (const v of vs) {
    for (const r of v.renglones || []) { const x = prod.get(r.productoId) || { nombre: r.nombre, kilos: 0, importe: 0 }; x.kilos = Math.round((x.kilos + r.kilos) * 1000) / 1000; x.importe = sumarDinero(x.importe, r.importe); prod.set(r.productoId, x); }
    const c = cli.get(v.clienteId) || { cliente: v.cliente, tickets: 0, total: 0, formas: new Set() }; c.tickets++; c.total = sumarDinero(c.total, v.total); c.formas.add(v.formaPago); cli.set(v.clienteId, c);
  }
  const porCobrar = ventasPorCobrar(eventos, hoy).filter(v => v.fecha === hoy).reduce((s, v) => sumarDinero(s, v.falta), 0);
  return { ventas: vs.reduce((s, v) => sumarDinero(s, v.total), 0), tickets: vs.length, porCobrar,
    productos: [...prod.values()].sort((a, b) => b.importe - a.importe), clientes: [...cli.values()].map(c => ({ ...c, formas: [...c.formas] })).sort((a, b) => b.total - a.total) };
}

// LOS AVISOS. Luis, 15 dic: «no hay límites de crédito ni periodos… sólo enseñar cuánto ha sido y cuánto tiempo ha
// tenido el crédito cada cliente e irlos moviendo dependiendo de eso». Por eso la cobranza es TODO lo que se debe, de la
// nota más vieja a la más nueva (sin días de corte), y del margen sólo se avisa lo que se vende abajo de su costo.
export function avisosDeBodega(eventos = [], hoy, u = UMBRALES) {
  const cobranza = ordenDeCobranza(cuentasPorCobrar(eventos, hoy)).map(c => ({ clienteId: c.clienteId, cliente: c.cliente, debe: c.debe, dias: c.dias, notas: c.notas.length, masVieja: c.masVieja }));
  const cat = catalogoDeBodega(eventos).filter(p => p.activo), margen = [];
  for (const p of cat) {
    const m = margenDe(eventos, p.id, hoy); if (!m) continue;
    const pct = m.precio > 0 ? m.porKilo / m.precio : 0;
    if (m.abajoDelCosto) margen.push({ productoId: p.id, nombre: p.nombre, precio: m.precio, costo: m.costo, porKilo: m.porKilo, porcentaje: Math.round(pct * 1000) / 10, abajoDelCosto: m.abajoDelCosto });
  }
  margen.sort((a, b) => a.porcentaje - b.porcentaje);
  const seAcaban = existenciasDeBodega(eventos, hoy).filter(x => x.activo !== false && x.seSabe && (x.seAcaba || x.negativo)).map(x => ({ productoId: x.productoId, nombre: x.nombre, kilos: x.kilos, semanas: x.semanasQueAlcanza, negativo: x.negativo }));
  // Ausente: compraba seguido y ya pasó más del doble de su tiempo de siempre entre compras (y al menos dos semanas).
  const dias = ventasPorDia(eventos, { desde: sumarDias(hoy, -180), hasta: hoy }), fechas = new Map();
  for (const d of dias) for (const c of d.clientes) { const l = fechas.get(c) || []; l.push(d.fecha); fechas.set(c, l); }
  const ausentes = [];
  for (const c of clientesParaVender(eventos, hoy, 180)) {
    const f = (fechas.get(c.id) || []).sort(); if (f.length < FRECUENTE_DESDE) continue;
    const cada = (diasEntre(f[0], f[f.length - 1])) / (f.length - 1), ultima = f[f.length - 1], sin = diasEntre(ultima, hoy);
    if (sin >= Math.max(u.ausenteMinimo, Math.round(cada * 2))) ausentes.push({ clienteId: c.id, cliente: c.nombre, telefono: c.telefono || "", ultima, sinVenir: sin, cadaCuanto: Math.max(1, Math.round(cada)), compras: f.length });
  }
  ausentes.sort((a, b) => b.compras - a.compras);
  return { cobranza, margen, seAcaban, ausentes, total: cobranza.length + margen.length + seAcaban.length + ausentes.length };
}

// El orden de la cobranza: la deuda más vieja primero; a igual antigüedad, la más grande. (Pedido de Luis.)
export const ordenDeCobranza = (cuentas = [], por = "antiguedad") => [...cuentas].sort(por === "importe" ? (a, b) => b.debe - a.debe || b.dias - a.dias : (a, b) => b.dias - a.dias || b.debe - a.debe);

// Para las gráficas del periodo: venta por día, por producto y los mejores clientes (el cliente general aparte).
export function rankingsDelPeriodo(eventos = [], desde, hasta) {
  const prod = new Map(), cli = new Map(); let general = 0;
  for (const v of ventasDe(eventos, { desde, hasta })) {
    if (v.cancelada) continue;
    for (const r of v.renglones || []) prod.set(r.nombre, sumarDinero(prod.get(r.nombre) || 0, r.importe));
    if (!v.clienteId || v.clienteId === CLIENTE_GENERAL.id) general = sumarDinero(general, v.total); else cli.set(v.cliente, sumarDinero(cli.get(v.cliente) || 0, v.total));
  }
  const lista = (m) => [...m.entries()].map(([label, valor]) => ({ label, valor })).sort((a, b) => b.valor - a.valor);
  return { porDia: ventasPorDia(eventos, { desde, hasta }).map(x => ({ label: x.fecha.slice(8) + "/" + x.fecha.slice(5, 7), fecha: x.fecha, valor: x.ventas, deAntes: x.deAntes })), porProducto: lista(prod), clientes: lista(cli), general };
}
