// ════════════════════════════════════════════════════════════════════════
//  TODO POR SU CICLO, CON UNA SOLA CUENTA (Luis, 23 dic: «checa ese tipo de errores en toda la aplicación, errores de
//  coherencia o de relación»)
//
//  Cuánto costó el frijol de una parcela lo contestaban dos cuentas: Finanzas, por el ciclo de cada renglón; y el reporte de
//  la siembra, por lo que cayó entre sus dos fechas. La trilla (después de la última fecha) salía en una y no en la otra; el
//  chile trabajado en las fechas de un tomatillo se le cargaba al tomatillo; y en Para decidir el chile salía con cero kilos
//  teniendo ya sus salidas por báscula. Aquí se arma UNA vez y de aquí lo toman Finanzas, Reportes, ¿Cómo vamos?, el mapa y
//  el reporte de cada siembra.
//
//    · Cada renglón trae su ciclo de `ciclosDelRancho.js` (el único que decide de qué cultivo y de qué temporada es algo).
//    · Una siembra del Calendario es de UN ciclo (`cicloDeCadaSiembra`).
//    · Lo de cada siembra (`renglonesPorSiembra`): lo que la nombra; y si no, lo de su ciclo en su parcela. Si en esa parcela
//      hay varias siembras del mismo ciclo (dos variedades), se reparte entre las que estaban ese día, por su superficie; lo
//      de antes o después de todas es de la más cercana. La suma de las siembras de un ciclo es exacta la del ciclo ahí.
//
//  Sólo agrupa lo que ya se cuenta: no escribe nada ni cambia importes.
// ════════════════════════════════════════════════════════════════════════
import { sumarDinero, repartirDinero, registrosVivos, cuantoEn, unidadDeCosecha, fmtN, EN_DESCANSO } from "./calculos.js";
import { recordarUltimo } from "./recordar.js";
import { registrosDe, renglonesConCiclo, ciclosDelRancho, nombreDelCultivo } from "./ciclosDelRancho.js";
import { rangoDeSiembra, partesDe, parteDe, cosechadoDe } from "./ciclos.js";
import { anioSiembra, nombreSiembra } from "./siembras.js";
import { catalogoDeClaves } from "./claves.js";
import { salidasDe } from "./salidas.js";
import { ventasPorBascula } from "./dineroMovido.js";
import { analisisDelRancho, renglonDeSalida } from "./analisis.js";
import { indirectoDe, costoCompleto } from "./indirectos.js";

const dias = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
const cuentaLaSiembra = (s) => !!s && !s.cancelado && s.estado !== "cancelada";
const agregar = (m, k, x) => { if (!m.has(k)) m.set(k, []); m.get(k).push(x); };

// De qué ciclo es cada siembra: el ajo, por su ciclo de agosto a julio; lo demás, el ciclo donde cayó lo que se trabajó de ese
// cultivo entre sus fechas (primero en su parcela; si ahí todavía no hay nada, en el rancho). La que no tiene nada, sin ciclo.
export function cicloDeCadaSiembra(renglones = [], siembras = []) {
  const enParcela = new Map(), enRancho = new Map(), m = new Map();
  for (const r of renglones) if (r.ciclo && r.fecha) { agregar(enRancho, r.cultivo, r); if (r.parcelaId) agregar(enParcela, `${r.parcelaId}|${r.cultivo}`, r); }
  const elDe = (lista, s) => {
    const { ini, fin } = rangoDeSiembra(s), peso = new Map();
    for (const r of lista || []) if (r.fecha >= ini && r.fecha <= fin) { const x = peso.get(r.ciclo.clave) || { ciclo: r.ciclo, de: 0 }; x.de += Math.abs(Number(r.monto) || 0) + 0.01; peso.set(r.ciclo.clave, x); }
    if (peso.size) return [...peso.values()].sort((a, b) => b.de - a.de)[0].ciclo;
    // Nada entre sus fechas: lo que se le hizo poco antes (preparar la tierra) o poco después (levantar la cosecha).
    const cerca = (lista || []).map(r => ({ r, lejos: r.fecha < ini ? dias(r.fecha, ini) : dias(fin, r.fecha) })).filter(x => x.lejos <= 90).sort((a, b) => a.lejos - b.lejos)[0];
    return cerca ? cerca.r.ciclo : null;
  };
  for (const s of siembras) {
    const cultivo = nombreDelCultivo(s.cultivoNombre), anio = anioSiembra(s);
    if (cultivo === "Ajo") { if (anio) m.set(s.id, { clave: `Ajo|${anio.slice(-4)}`, nombre: `Ajo ${anio}` }); continue; }
    const c = elDe(enParcela.get(`${s.parcelaId}|${cultivo}`), s) || elDe(enRancho.get(cultivo), s);
    if (c) m.set(s.id, { clave: c.clave, nombre: c.nombre });
  }
  return m;
}

function repartirRenglon(r, pesos) {
  const que = Object.entries(r.que || {}).map(([k, v]) => [k, repartirDinero(v, pesos)]), suma = pesos.reduce((a, b) => a + b, 0) || 1;
  const exacto = que.length && sumarDinero(Object.values(r.que).map(v => Number(v) || 0)) === r.monto;
  const montos = exacto ? pesos.map((_, i) => sumarDinero(que.map(([, v]) => v[i]))) : repartirDinero(r.monto, pesos);
  const parte = (n, i, mil) => Math.round((Number(n) || 0) * pesos[i] / suma * mil) / mil;
  return pesos.map((_, i) => ({ ...r, monto: montos[i], que: Object.fromEntries(que.map(([k, v]) => [k, v[i]])), repartido: true, jornadas: parte(r.jornadas, i, 100), ...(r.kg != null ? { kg: parte(r.kg, i, 1000) } : {}),
    insumos: (r.insumos || []).map(z => ({ ...z, cantidad: parte(z.cantidad, i, 1000), costo: z.costo == null ? null : repartirDinero(z.costo, pesos)[i] })) }));
}
export function renglonesPorSiembra(renglones = [], siembras = [], cicloDe = cicloDeCadaSiembra(renglones, siembras)) {
  const m = new Map(siembras.map(s => [s.id, []])), suyasDe = new Map();
  for (const s of siembras) { const c = cicloDe.get(s.id); if (c && s.parcelaId) agregar(suyasDe, `${s.parcelaId}|${c.clave}`, s); }
  const lejos = (s, f) => { const { ini, fin } = rangoDeSiembra(s); return f < ini ? dias(f, ini) : f > fin ? dias(fin, f) : 0; };
  for (const r of renglones) {
    if (r.siembraId && m.has(r.siembraId)) { m.get(r.siembraId).push(r); continue; }
    const suyas = r.parcelaId && r.ciclo ? suyasDe.get(`${r.parcelaId}|${r.ciclo.clave}`) : null;
    if (!suyas) continue;
    const partes = suyas.length === 1 ? [{ siembra: suyas[0], parte: 1 }] : partesDe({ parcelaId: r.parcelaId, fecha: r.fecha }, suyas);
    if (partes.length > 1) repartirRenglon(r, partes.map(p => p.parte)).forEach((x, i) => m.get(partes[i].siembra.id).push(x));
    else m.get((partes[0]?.siembra || [...suyas].sort((a, b) => lejos(a, r.fecha) - lejos(b, r.fecha))[0]).id).push(r);
  }
  return m;
}

// Un montón de renglones hecho cuentas: cuánto costó, en qué concepto, en qué actividad, con qué insumos, y cuánto se vendió.
export function cuentasDe(renglones = []) {
  const t = { total: 0, mo: 0, ins: 0, maq: 0, gastos: 0, ingresoTotal: 0, repartido: 0, kg: 0, costos: [], ventas: [] }, acts = new Map(), insumos = new Map();
  for (const r of renglones) {
    if (r.kilos) { t.kg = Math.round((t.kg + (Number(r.kg) || 0)) * 1000) / 1000; continue; }
    if (r.tipo === "ingreso") { t.ingresoTotal = sumarDinero(t.ingresoTotal, r.monto); t.ventas.push(r); continue; }
    const mo = Number(r.que?.manoDeObra) || 0, ins = Number(r.que?.insumos) || 0, maq = Number(r.que?.maquinaria) || 0, gastos = sumarDinero(r.monto, -mo, -ins, -maq);
    const k = r.actividad || "Sin actividad dicha", a = acts.get(k) || { tipo: k, total: 0, mo: 0, ins: 0, maq: 0, gastos: 0, count: 0 }; acts.set(k, a);
    for (const x of [t, a]) { x.total = sumarDinero(x.total, r.monto); x.mo = sumarDinero(x.mo, mo); x.ins = sumarDinero(x.ins, ins); x.maq = sumarDinero(x.maq, maq); x.gastos = sumarDinero(x.gastos, gastos); }
    if (!r.ajuste) a.count++; t.costos.push(r); if (r.repartido || r.partes > 1) t.repartido = sumarDinero(t.repartido, r.monto);
    for (const i of r.insumos || []) { const y = insumos.get(i.nombre) || { nombre: i.nombre, emoji: i.emoji, unidad: i.unidad, cantidad: 0, costo: 0 }; insumos.set(i.nombre, y); y.cantidad = Math.round((y.cantidad + (Number(i.cantidad) || 0)) * 1000) / 1000; y.costo = sumarDinero(y.costo, i.costo || 0); }
  }
  return { ...t, porActividad: [...acts.values()].sort((a, b) => b.total - a.total), porInsumo: [...insumos.values()].sort((a, b) => b.costo - a.costo) };
}

// De un montón de costos, lo que se cargó derecho y lo que se supo después (los ajustes de precio), para enseñarlos aparte sin sumarlos dos veces.
export function directoYAjustes(q) { const ajustes = q.costos.filter(r => r.ajuste).map(r => ({ ...r.ajuste, diferencia: r.monto })); return { directo: sumarDinero(q.total, ...ajustes.map(a => -a.diferencia)), ajustes }; }

// LO DE TODO EL RANCHO, armado una vez por cada juego de datos. Una parcela sin ningún ciclo registrado usa su cultivo anotado
// (nunca «En descanso», que no es un cultivo) para todas sus fechas, como siempre; `fijas` dice cuáles.
export const porCiclo = recordarUltimo((d) => [d.actividadesContables, d.actividades, d.egresosContables, d.egresos, d.compras, d.almacen, d.aplicaciones, d.ingresosContables, d.ingresos, d.siembras, d.parcelas, d.eventos], (data) => {
  const siembras = (data.siembras || []).filter(cuentaLaSiembra), conCiclo = new Set(siembras.map(s => s.parcelaId)), catalogo = catalogoDeClaves(data.eventos || []);
  const fijas = (data.parcelas || []).filter(p => !conCiclo.has(p.id) && p.cultivo && p.cultivo !== EN_DESCANSO);
  const salidas = salidasDe(data.eventos || []);
  // Las salidas por báscula van junto con los costos: su ciclo es la temporada en la que cayeron, y sin los costos no hay temporada.
  const todos = renglonesConCiclo([...registrosDe(data, { catalogo }), ...salidas.map(renglonDeSalida)], { siembras: [...siembras, ...fijas.map(p => ({ id: `_fijo_${p.id}`, parcelaId: p.id, cultivoNombre: p.cultivo, fechaSiembra: "0000-01-01" }))] });
  const renglones = todos.filter(r => !r.kilos), kilos = new Map(todos.filter(r => r.kilos).map(r => [r.id, r]));
  const cicloDe = cicloDeCadaSiembra(renglones, siembras);
  return { siembras, fijas, renglones, salidas, renglonesDeSalidas: salidas.map(s => kilos.get(renglonDeSalida(s).id) || null), cicloDe, porSiembra: renglonesPorSiembra(todos, siembras, cicloDe) };
});
// Cómo se llama una siembra: como el ciclo en el que cuenta. (La raya dejó un «Tomate rojo 2026» que era levantar la cosecha del
// jitomate de 2025: en el calendario decía una cosa y en Finanzas otra.) La que todavía no tiene nada, por su año de siembra.
export const nombreDeSiembra = (data, s) => (s && porCiclo(data).cicloDe.get(s.id)?.nombre) || nombreSiembra(s);
export const ciclosDe = (data, { mes = null } = {}) => { const P = porCiclo(data); return { ...ciclosDelRancho([], { renglones: P.renglones, mes }), fijas: P.fijas }; };
export function analisisDe(data, { hoy, sinNombre = "Parcela que ya no está en el catálogo" } = {}) {
  const P = porCiclo(data), nombre = new Map((data.parcelas || []).map(p => [p.id, p.nombre]));
  // Lo que valió cada salida es lo que cuenta en Finanzas: si el cliente la liquidó por otro total, ése (24 dic).
  const salidas = ventasPorBascula(P.salidas, data.ingresos || []).map(v => (v.liquidada ? { ...v.salida, importe: v.venta, sinPrecioKg: 0 } : v.salida));
  return analisisDelRancho(P.renglones, { siembras: P.siembras, parcelas: data.parcelas || [], salidas, renglonesDeSalidas: P.renglonesDeSalidas, nombreParcela: (id) => nombre.get(id) || sinNombre, hoy,
    enLaTierra: new Set(P.siembras.filter(s => s.estado === "activa" && P.cicloDe.has(s.id)).map(s => `${P.cicloDe.get(s.id).clave}|${s.parcelaId}`)) });
}

export const porUnidad = (costo, cosechado, semilla = 0) => (cosechado - semilla > 0 ? costo / (cosechado - semilla) : 0);
// EL REPORTE DE UNA SIEMBRA del Calendario: lo que costó, lo que se vendió y lo que rindió.
export function reporteSiembra(data, siembraId) {
  const si = (data.siembras || []).find(s => s.id === siembraId); if (!si) return null;
  const P = porCiclo(data), q = cuentasDe(P.porSiembra.get(si.id) || []), p = (data.parcelas || []).find(x => x.id === si.parcelaId);
  const { ini, fin } = rangoDeSiembra(si);
  // Lo indirecto de un día es de la siembra que estaba ese día; y si no había ninguna, de la que se preparaba o se levantaba (24 dic: el
  // costo directo traía la preparación y el completo no traía lo indirecto de esos días). Si eran dos, a medias.
  const tramo = (s) => { const x = rangoDeSiembra(s), f = (P.porSiembra.get(s.id) || []).filter(r => r.tipo === "costo").map(r => r.fecha).sort(); return { ini: f[0] < x.ini ? f[0] : x.ini, fin: f.at(-1) > x.fin ? f.at(-1) : x.fin }; };
  const tramos = P.siembras.filter(s => s.parcelaId === si.parcelaId).map(s => ({ id: s.id, ...tramo(s) })), suyo = tramos.find(t => t.id === si.id) || { ini, fin };
  const leToca = (fecha) => { if (partesDe({ parcelaId: si.parcelaId, fecha }, data.siembras || []).length) return parteDe({ parcelaId: si.parcelaId, fecha }, si.id, data.siembras || []); const l = tramos.filter(t => fecha >= t.ini && fecha <= t.fin); return l.some(t => t.id === si.id) ? 1 / l.length : 0; };
  // Lo cosechado y lo apartado como semilla: la misma cuenta que Cosechas (`cosechadoDe`). Si no se registró cosecha pero ya salió por la báscula, esos kilos (son otra medida de lo mismo: nunca se suman las dos).
  let cosechaTotal = 0, cosechaUnidad = "kg", semilla = 0; const rendimiento = {}, mas = (u, n) => { cosechaTotal += n; rendimiento[u] = (rendimiento[u] || 0) + n; };
  for (const c of (data.cosechas || []).filter(x => x.parcelaId === si.parcelaId)) {
    const x = cosechadoDe(c, si, data.siembras || []); cosechaUnidad = c.unidad || cosechaUnidad; semilla += x.semilla; if (x.cantidad) mas(c.unidad || "kg", x.cantidad);
    for (const [u, n] of Object.entries(x.otras)) rendimiento[u] = (rendimiento[u] || 0) + n;
  }
  const porBascula = !cosechaTotal && q.kg > 0; if (porBascula) { cosechaUnidad = "kg"; semilla = 0; mas("kg", q.kg); }
  const superficie = parseFloat(si.superficie) || (p ? p.hectareas : 0) || 0;
  // Lo apartado como semilla ya no carga su costo aquí: el costo por kilo es de lo que queda (y sale igual que antes de apartarla).
  return {
    si, p, parcela: p, ciclo: P.cicloDe.get(si.id) || null, total: q.total, mo: q.mo, ins: q.ins, maq: q.maq, gastos: q.gastos, costoRepartido: q.repartido, superficie,
    completo: costoCompleto({ ...directoYAjustes(q),
      indirecto: indirectoDe(data.indirectos, { parcelaIds: [si.parcelaId], desde: suyo.ini, hasta: suyo.fin, fraccion: (x) => leToca(x.fecha) }) }),
    ingresoTotal: q.ingresoTotal, utilidad: sumarDinero(q.ingresoTotal, -q.total), porHa: superficie ? q.total / superficie : 0,
    porActividad: q.porActividad, porInsumo: q.porInsumo, trabajos: q.costos.filter(r => !r.ajuste).length,
    cosechaTotal, cosechaUnidad, rendimiento, porBascula, semilla, costoPorUnidad: porUnidad(q.total, cosechaTotal, semilla), rendimientoHa: superficie ? cosechaTotal / superficie : 0,
    presupuesto: si.presupuesto || 0, avancePresupuesto: si.presupuesto > 0 ? (q.total / si.presupuesto) * 100 : 0,
    cultivo: si.cultivoNombre, variedad: si.variedadNombre || "(sin variedad)",
  };
}

// Las siembras del mismo ciclo, en la misma parcela y de la misma variedad, en un solo renglón: la raya dejó el frijol de una parcela en
// dos tramos (lo que se trabajó y, dos meses después, la desgranada) y el reporte de variedades lo enseñaba dos veces (23 dic).
// Las siembras juntas por cultivo, con el nombre de su ciclo («Tomate rojo» es Jitomate). `cual`: el de la familia, si el catálogo lo dice («Chile mirasol»).
export function siembrasPorCultivo(siembras = []) {
  const m = new Map(), llano = (t) => String(t || "").trim().toLowerCase(); for (const s of siembras || []) if (cuentaLaSiembra(s)) agregar(m, nombreDelCultivo(s.cultivoNombre) || "Sin cultivo", s);
  return [...m].map(([cultivo, l]) => ({ cultivo, siembras: l, cual: (s) => (!s.variedadNombre && llano(s.cultivoNombre).startsWith(`${llano(cultivo)} `) ? s.cultivoNombre : "") })).sort((a, b) => a.cultivo.localeCompare(b.cultivo, "es"));
}
export function reportesPorVariedad(data, siembras = []) {
  const m = new Map();
  for (const s of siembras) {
    const r = reporteSiembra(data, s.id); if (!r) continue;
    const k = `${r.ciclo?.clave || s.id}|${s.parcelaId}|${r.variedad}`, x = m.get(k);
    if (!x) { m.set(k, { ...r, rendimiento: { ...r.rendimiento }, siembras: 1 }); continue; }
    x.siembras += 1; x.total = sumarDinero(x.total, r.total); x.costoRepartido = sumarDinero(x.costoRepartido, r.costoRepartido); x.ingresoTotal = sumarDinero(x.ingresoTotal, r.ingresoTotal); x.utilidad = sumarDinero(x.ingresoTotal, -x.total);
    x.trabajos += r.trabajos; x.superficie = Math.max(x.superficie, r.superficie); x.cosechaTotal += r.cosechaTotal; x.porBascula = x.porBascula || r.porBascula; if (r.cosechaTotal) x.cosechaUnidad = r.cosechaUnidad;
    for (const [u, n] of Object.entries(r.rendimiento)) x.rendimiento[u] = (x.rendimiento[u] || 0) + n;
    x.porHa = x.superficie ? x.total / x.superficie : 0; x.rendimientoHa = x.superficie ? x.cosechaTotal / x.superficie : 0; x.semilla += r.semilla; x.costoPorUnidad = porUnidad(x.total, x.cosechaTotal, x.semilla);
  }
  return [...m.values()];
}

// LO COSECHADO ENTRE DOS FECHAS (la semana, una temporada): lo anotado en Cosechas, cada cosa en su unidad, y los kilos que pesó la
// báscula. Son dos medidas de lo mismo y nunca se suman. (23 dic: decía «Cosechado 0» en la semana en que salieron los camiones de
// chile: sólo leía lo anotado a mano, y sumaba cajas con kilos.) Lo que se ajustó en esos días también va, y se dice (25 dic).
export function cosechadoEntre(data, desde, hasta) {
  const dentro = (f) => !!f && (!desde || f >= desde) && (!hasta || f <= hasta), por = new Map(), ajustado = new Map();
  for (const c of data.cosechas || []) for (const r of registrosVivos(c)) if (dentro(r.fecha)) { const n = cuantoEn(r, c.unidad), u = unidadDeCosecha(n === null ? r.unidad : c.unidad); por.set(u, (por.get(u) || 0) + (n ?? (parseFloat(r.cantidad) || 0))); }
  const salidas = salidasDe(data.eventos || []).filter(s => dentro(s.fecha)), kg = salidas.reduce((t, s) => t + (s.neto || 0), 0);
  for (const c of data.cosechas || []) for (const a of c.ajustes || []) if (dentro(a.fecha) && parseFloat(a.delta)) { const u = unidadDeCosecha(c.unidad); ajustado.set(u, (ajustado.get(u) || 0) + parseFloat(a.delta)); if (por.has(u)) por.set(u, por.get(u) + parseFloat(a.delta)); }
  const anotado = [...por].filter(([, n]) => n > 0).map(([unidad, cantidad]) => `${fmtN(cantidad)} ${unidad}`).join(" · "), pesado = kg > 0 ? `${fmtN(kg)} kg` : "", con = [...ajustado].filter(([u, n]) => n && por.get(u) > 0).map(([u, n]) => `${n < 0 ? "−" : "+"}${fmtN(Math.abs(n))} ${u}`).join(" y ");
  return { hay: !!(anotado || pesado), dice: anotado || pesado || "Nada anotado", de: anotado ? [con ? `Ya con el ajuste de ${con}` : "", pesado ? `Por báscula salieron ${pesado}` : ""].filter(Boolean).join(". ") : pesado ? `por báscula, en ${salidas.length} ${salidas.length === 1 ? "salida" : "salidas"}` : "", kg, salidas: salidas.length };
}

// DE QUÉ CICLO FUE LO ÚLTIMO QUE SE TRABAJÓ EN CADA PARCELA (parcelaId → { nombre, cultivo, hasta }). Una parcela que ya se cosechó
// decía «falta decir qué hay sembrado aquí», como si no se supiera nada de ella.
export function ultimoCicloPorParcela(data) {
  const m = new Map();
  for (const r of porCiclo(data).renglones) if (r.parcelaId && r.ciclo && r.tipo !== "ingreso" && r.fecha) { const x = m.get(r.parcelaId); if (!x || r.fecha > x.hasta) m.set(r.parcelaId, { nombre: r.ciclo.nombre, cultivo: r.cultivo || "", hasta: r.fecha }); }
  return m;
}

// LO VENDIDO QUE NO DICE DE QUÉ CULTIVO FUE, y cuánto de eso es lo que tomó la bodega (su libro no lo dice). `p`: { desde, hasta }; sin él, todo. Mientras haya, de
// un ciclo sin ventas no se puede decir que perdió lo que costó: no se sabe.
export function vendidoSinCultivo(data, p = null) {
  const l = porCiclo(data).renglones.filter(r => r.tipo === "ingreso" && !r.cultivo && (!p || (r.fecha >= p.desde && r.fecha <= p.hasta))), S = (x) => sumarDinero(x.map(r => r.monto));
  return { total: S(l), bodega: S(l.filter(r => String(r.id).startsWith("bodega-"))) };
}
