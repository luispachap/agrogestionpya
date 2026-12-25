// EL DISEÑADOR DE REPORTES (Luis, 18 dic: «que también sea por actividades… un reporte detallado de cada cultivo o cada
// cosa… un diseñador de reportes para determinar la cantidad de detalle que se necesita y el periodo de tiempo… no
// limitativo, ilustrativo»). La persona escoge:
//   · el PERIODO (desde · hasta; o uno de los de siempre),
//   · QUÉ entra (cultivos, ciclos, parcelas, actividades, momentos; vacío = todo),
//   · CÓMO se agrupa (hasta cuatro niveles: ciclo, cultivo, parcela, actividad, momento, mes, concepto),
//   · CUÁNTO detalle (sólo totales · con sus grupos · con cada renglón),
//   · y si van columnas por concepto (mano de obra, insumos, maquinaria, gastos).
// Las cifras son las de siempre: cada renglón con su ciclo sale de `renglonesConCiclo` (la misma cuenta de la tarjeta de
// ciclos y del cierre). Aquí sólo se FILTRA y se AGRUPA, en centavos exactos; la suma de los grupos es el total (hay prueba).
// No escribe nada. El diseño se puede guardar en el aparato para volverlo a sacar (`LLAVES` lo guarda la pantalla).
import { sumarDinero, sumarDias, fmt } from "./calculos.js";
import { ultimosMeses } from "./periodos.js";
import { MOMENTOS_DEL_CICLO, APARTADOS, apartadoDe } from "./ciclosDelRancho.js";
import { mesEnPalabras } from "./reportesPdf.js";
import { nombreDeBodega } from "./cuadrillas.js";

export const DIMENSIONES = {
  ciclo: "Ciclo", cultivo: "Cultivo", parcela: "Parcela o lugar", actividad: "Actividad", momento: "Momento del ciclo", mes: "Mes", semana: "Semana", concepto: "Concepto", persona: "Persona",
};
// Lo que se puede AGREGAR a un reporte (Luis, 18 dic: «tan completo como para decir qué se hizo en cada parcela y cuánto
// costó cada actividad, qué se aplicó en qué cantidad y cuánto costó… un renglón de jornadas… opcionales»).
export const EXTRAS = { jornadas: "Jornadas (días de una persona)", porJornada: "Costo por jornada", insumos: "Lo aplicado: producto, cantidad y costo", quien: "Quién lo hizo (en cada renglón)", escrito: "Cómo venía escrito (en cada renglón)" };
export const DETALLES = { totales: "Sólo los totales", grupos: "Con sus grupos", renglones: "Con cada renglón" };
export const CONCEPTOS = { manoDeObra: "Mano de obra", insumos: "Insumos", maquinaria: "Maquinaria", otros: "Gastos" };
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Los periodos de siempre, con sus fechas. `hoy` = «AAAA-MM-DD».
export function periodoDe(clave, hoy) {
  const a = Number(hoy.slice(0, 4)), m = hoy.slice(0, 7), mesAnt = sumarDias(`${m}-01`, -1).slice(0, 7);
  const finMes = (x) => sumarDias(`${sumarDias(`${x}-28`, 5).slice(0, 7)}-01`, -1);
  const lunes = sumarDias(hoy, -((new Date(`${hoy}T12:00:00`).getDay() + 6) % 7));
  const P = {
    semana: { desde: lunes, hasta: hoy, nombre: "Esta semana" },
    mes: { desde: `${m}-01`, hasta: hoy, nombre: `Este mes (${mesEnPalabras(m)})` },
    mes_pasado: { desde: `${mesAnt}-01`, hasta: finMes(mesAnt), nombre: mesEnPalabras(mesAnt) },
    tres_meses: { ...ultimosMeses(hoy, 3), nombre: "Últimos 3 meses" },
    anio: { desde: `${a}-01-01`, hasta: hoy, nombre: `Este año (${a})` },
    anio_pasado: { desde: `${a - 1}-01-01`, hasta: `${a - 1}-12-31`, nombre: `El año pasado (${a - 1})` },
    agricola: (() => { const fin = Number(hoy.slice(5, 7)) >= 8 ? a + 1 : a; return { desde: `${fin - 1}-08-01`, hasta: `${fin}-07-31`, nombre: `Año agrícola ${fin - 1}-${fin} (agosto a julio)` }; })(),
    todo: { desde: "", hasta: "", nombre: "Todo lo registrado" },
  };
  return P[clave] || null;
}
export const PERIODOS = ["semana", "mes", "mes_pasado", "tres_meses", "anio", "anio_pasado", "agricola", "todo", "otro"];

const diaCorto = (f) => { const [y, m, d] = String(f || "").split("-"); return d ? `${Number(d)} ${MESES[Number(m) - 1]} ${y}` : ""; };
const lunesDe = (f) => sumarDias(f, -((new Date(`${f}T12:00:00`).getDay() + 6) % 7));

// El valor de un renglón en una dimensión: { clave, nombre, orden }. La clave junta EXACTAMENTE lo que dice el nombre: si el nombre trae el cultivo, la clave
// también (24 dic: el «Reporte completo por parcela» decía «Bodega · Frijol» con lo de todos los cultivos, porque así se llamaba el primer renglón).
function valorDe(r, dim, { nombreParcela }) {
  switch (dim) {
    case "ciclo": return r.ciclo ? { clave: r.ciclo.clave, nombre: r.ciclo.nombre, orden: `${r.cultivo}|${r.ciclo.orden}` } : sinCultivo(r);
    case "cultivo": return r.cultivo && r.ciclo ? { clave: r.cultivo, nombre: r.cultivo, orden: r.cultivo } : sinCultivo(r);
    case "persona": { const n = String(r.persona || "").trim(); return n ? { clave: n.toUpperCase(), nombre: n === n.toUpperCase() ? n.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase()) : n, orden: n.toUpperCase() } : r.tipo === "ingreso" ? { clave: "~v", nombre: "Ventas", orden: "\uffffv" } : { clave: "~", nombre: "Sin persona dicha", orden: "\uffff" }; }
    case "parcela": {
      if (r.parcelaId) { const n = nombreParcela(r.parcelaId); return { clave: r.parcelaId, nombre: n, orden: n }; }
      if (r.enBodega && !r.general) return { clave: `~bodega|${r.cultivo || ""}`, nombre: nombreDeBodega(r.cultivo), orden: `\uffff0${r.cultivo || ""}` };
      if (r.general || r.ausencia || r.sinDias) { const a = apartadoDe(r); return { clave: `~${a}`, nombre: APARTADOS[a], orden: `\uffff1${a}` }; }
      return r.tipo === "ingreso" ? { clave: "~v", nombre: "Ventas sin parcela", orden: "\uffff3" } : { clave: `~|${r.cultivo || ""}`, nombre: r.cultivo ? `Sin parcela dicha · ${r.cultivo}` : "Sin parcela dicha", orden: `\uffff2${r.cultivo || ""}` };
    }
    case "actividad": { const a = r.tipo === "ingreso" ? "Ventas" : (r.actividad || "Sin actividad dicha"); return { clave: a, nombre: a, orden: a }; }
    case "momento": { if (r.tipo === "ingreso") return { clave: "~venta", nombre: "Ventas", orden: "~" }; const k = MOMENTOS_DEL_CICLO[r.momento] ? r.momento : "cultivo"; return { clave: k, nombre: MOMENTOS_DEL_CICLO[k], orden: String(Object.keys(MOMENTOS_DEL_CICLO).indexOf(k)) }; }
    case "mes": { const m = String(r.fecha).slice(0, 7); return { clave: m, nombre: mesEnPalabras(m), orden: m }; }
    case "semana": { const l = lunesDe(r.fecha); return { clave: l, nombre: `Semana del ${diaCorto(l)}`, orden: l }; }
    default: return { clave: "?", nombre: "?", orden: "?" };
  }
}

// Lo que no tiene ciclo, por su porqué (mantenimiento, ausencias…): nunca un «sin cultivo» a secas.
const sinCultivo = (r) => { const a = apartadoDe(r); return { clave: "~", sub: a, nombre: APARTADOS[a], orden: `\uffff${a}`, _clave: `~${a}` }; };

// Un renglón con «concepto» como dimensión se parte en sus conceptos (sus partes ya suman exacto el renglón).
function porConcepto(r) {
  if (r.tipo === "ingreso") return [{ ...r, _concepto: { clave: "~venta", nombre: "Ventas", orden: "~" } }];
  const partes = Object.entries(CONCEPTOS).map(([k, n], i) => ({ k, n, i, v: Number(r.que?.[k]) || 0 })).filter(x => x.v);
  if (!partes.length) return [{ ...r, _concepto: { clave: "otros", nombre: "Gastos", orden: "3" } }];
  const suma = sumarDinero(...partes.map(x => x.v)), resto = sumarDinero(r.monto, -suma);
  if (resto) partes[partes.length - 1].v = sumarDinero(partes[partes.length - 1].v, resto);
  // Las jornadas van con la mano de obra y lo aplicado con los insumos, UNA vez: si cada parte los llevara, saldrían dobles.
  const conJ = partes.some(x => x.k === "manoDeObra") ? "manoDeObra" : partes[0].k, conI = partes.some(x => x.k === "insumos") ? "insumos" : partes[0].k;
  return partes.map(x => ({ ...r, monto: x.v, que: { [x.k]: x.v }, jornadas: x.k === conJ ? r.jornadas : 0, insumos: x.k === conI ? r.insumos : [], _concepto: { clave: x.k, nombre: x.n, orden: String(x.i) } }));
}

export const DISENO_INICIAL = { periodo: "anio", desde: "", hasta: "", agrupar: ["ciclo", "actividad"], detalle: "grupos", conceptos: false, incluir: "todo",
  cultivos: [], ciclos: [], parcelas: [], actividades: [], momentos: [], titulo: "", extras: [] };

// ARMAR EL REPORTE. `renglones` = renglonesConCiclo(...). Devuelve { titulo, periodo, grupos (árbol), total, renglones, cuadra }.
export function armarReporte(renglones = [], diseno = DISENO_INICIAL, { hoy, nombreParcela = (id) => id } = {}) {
  const d = { ...DISENO_INICIAL, ...diseno };
  const per = d.periodo === "otro" ? { desde: d.desde || "", hasta: d.hasta || "", nombre: d.desde || d.hasta ? `${d.desde ? diaCorto(d.desde) : "el principio"} a ${d.hasta ? diaCorto(d.hasta) : "hoy"}` : "Todo lo registrado" } : periodoDe(d.periodo, hoy) || periodoDe("todo", hoy);
  const entra = (r) => (!per.desde || r.fecha >= per.desde) && (!per.hasta || r.fecha <= per.hasta)
    && (d.incluir !== "costos" || r.tipo === "costo") && (d.incluir !== "ingresos" || r.tipo === "ingreso")
    && (!d.cultivos.length || d.cultivos.includes(r.cultivo || "~"))
    && (!d.ciclos.length || d.ciclos.includes(r.ciclo?.clave || "~"))
    && (!d.parcelas.length || d.parcelas.includes(r.parcelaId || "~"))
    && (!d.actividades.length || d.actividades.includes(r.actividad || ""))
    && (!d.momentos.length || d.momentos.includes(r.momento || "cultivo"));
  let rs = renglones.filter(entra);
  const niveles = (d.agrupar || []).filter(x => DIMENSIONES[x]).slice(0, 4);
  if (niveles.includes("concepto")) rs = rs.flatMap(porConcepto);
  const val = (r, dim) => dim === "concepto" ? r._concepto : valorDe(r, dim, { nombreParcela });
  const ex = new Set(d.extras || []);
  const vacio = () => ({ costo: 0, ingresos: 0, n: 0, jornadas: 0, manoDeObraJ: 0, sinJornadas: 0, _aplicado: new Map(), ...(d.conceptos ? Object.fromEntries(Object.keys(CONCEPTOS).map(k => [k, 0])) : {}) });
  const sumar = (t, r) => {
    if (r.tipo === "ingreso") t.ingresos = sumarDinero(t.ingresos, r.monto);
    else {
      t.costo = sumarDinero(t.costo, r.monto); if (d.conceptos) for (const k of Object.keys(CONCEPTOS)) if (r.que?.[k]) t[k] = sumarDinero(t[k], r.que[k]);
      if (r.jornadas) { t.jornadas = Math.round((t.jornadas + r.jornadas) * 1e6) / 1e6; t.manoDeObraJ = sumarDinero(t.manoDeObraJ, r.que?.manoDeObra || 0); }
      else if (r.que?.manoDeObra && !r.ausencia && !r.sinDias) t.sinJornadas = sumarDinero(t.sinJornadas, r.que.manoDeObra);
      for (const z of r.insumos || []) { const k = `${z.nombre.toUpperCase()}|${z.unidad}`, y = t._aplicado.get(k) || { nombre: z.nombre, unidad: z.unidad, cantidad: 0, costo: 0, sinPrecio: 0 };
        y.cantidad = Math.round((y.cantidad + z.cantidad) * 1000) / 1000; if (z.costo == null) y.sinPrecio++; else y.costo = sumarDinero(y.costo, z.costo); t._aplicado.set(k, y); }
    }
    t.n++;
  };
  // (Se suman enteras y se redondean al final: un corte es un tercio de jornada, y redondeando cada uno tres sumaban 0.99.)
  const cerrar = ({ _aplicado, ...t }) => ({ ...t, jornadas: Math.round(t.jornadas * 100) / 100, aplicado: [..._aplicado.values()].sort((a, b) => b.costo - a.costo || a.nombre.localeCompare(b.nombre, "es")), porJornada: t.jornadas ? Math.round((t.manoDeObraJ / t.jornadas) * 100) / 100 : null });
  const armar = (lista, i) => {
    if (i >= niveles.length) return { renglones: d.detalle === "renglones" ? [...lista].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))) : [] };
    const m = new Map();
    for (const r of lista) { const v = val(r, niveles[i]), k = v._clave || v.clave; if (!m.has(k)) m.set(k, { ...v, clave: k, dim: niveles[i], lista: [] }); m.get(k).lista.push(r); }
    const grupos = [...m.values()].sort((a, b) => String(a.orden).localeCompare(String(b.orden), "es", { numeric: true })).map(g => {
      const t0 = vacio(); for (const r of g.lista) sumar(t0, r); const t = cerrar(t0);
      const hijos = armar(g.lista, i + 1);
      // Luis, 18 dic: «una parte con todas las actividades de cada cultivo sin dividirlas en parcela; luego el reporte por
      // parcela». Con tres niveles o más, cada grupo del segundo nivel (el ciclo) trae también lo del ÚLTIMO nivel junto.
      const juntas = niveles.length >= 3 && i === niveles.length - 3 ? (() => { const dim = niveles.at(-1), mm = new Map();
        for (const r of g.lista) { const v = val(r, dim), k = v._clave || v.clave; if (!mm.has(k)) mm.set(k, { ...v, clave: k, t: vacio() }); sumar(mm.get(k).t, r); }
        return [...mm.values()].sort((a, b) => String(a.orden).localeCompare(String(b.orden), "es", { numeric: true })).map(x => { const tt = cerrar(x.t); return { clave: x.clave, nombre: x.nombre, ...tt, resultado: sumarDinero(tt.ingresos, -tt.costo) }; }); })() : null;
      return { clave: g.clave, nombre: g.nombre, dim: g.dim, ...(juntas ? { juntas, juntasPor: niveles.at(-1) } : {}), ...t, resultado: sumarDinero(t.ingresos, -t.costo), grupos: hijos.grupos || [], renglones: hijos.renglones || [] };
    });
    return { grupos };
  };
  const t0 = vacio(); for (const r of rs) sumar(t0, r); const total = cerrar(t0); total.resultado = sumarDinero(total.ingresos, -total.costo);
  const arbol = d.detalle === "totales" ? { grupos: [] } : armar(rs, 0);
  const suma = (gs, k) => sumarDinero(...gs.map(g => g[k]));
  const cuadra = !arbol.grupos.length || (suma(arbol.grupos, "costo") === total.costo && suma(arbol.grupos, "ingresos") === total.ingresos);
  const titulo = d.titulo?.trim() || `Reporte por ${niveles.map(n => DIMENSIONES[n].toLowerCase()).join(" y ") || "total"}`;
  return { titulo, periodo: per.nombre, desde: per.desde, hasta: per.hasta, niveles, detalle: d.detalle, conceptos: d.conceptos, extras: [...ex], incluir: d.incluir, grupos: arbol.grupos, total, cuadra, n: rs.length, filtros: filtrosEnPalabras(d),
    // Todo el rancho: entonces se dice cuánto es lo general, que no está aquí (`fueraDeLosCiclos`).
    sinFiltro: d.incluir !== "ingresos" && [d.cultivos, d.ciclos, d.parcelas, d.actividades, d.momentos].every(x => !x.length) };
}

function filtrosEnPalabras(d) {
  const f = [];
  if (d.incluir === "costos") f.push("sólo costos"); if (d.incluir === "ingresos") f.push("sólo ingresos");
  if (d.cultivos.length) f.push(`cultivos: ${d.cultivos.map(c => c === "~" ? "sin cultivo" : c).join(", ")}`);
  if (d.ciclos.length) f.push(`${d.ciclos.length} ${d.ciclos.length === 1 ? "ciclo" : "ciclos"}`);
  if (d.parcelas.length) f.push(`${d.parcelas.length} ${d.parcelas.length === 1 ? "parcela" : "parcelas"}`);
  if (d.actividades.length) f.push(`actividades: ${d.actividades.join(", ")}`);
  if (d.momentos.length) f.push(`momento: ${d.momentos.map(m => MOMENTOS_DEL_CICLO[m]).join(", ")}`);
  return f;
}

// Lo que hay para escoger en los filtros (de lo ya registrado, no inventado).
export function opcionesDe(renglones = [], { nombreParcela = (id) => id } = {}) {
  const cultivos = new Map(), ciclos = new Map(), parcelas = new Map(), actividades = new Map();
  for (const r of renglones) {
    cultivos.set(r.cultivo || "~", r.cultivo || "Sin cultivo");
    if (r.ciclo) ciclos.set(r.ciclo.clave, { clave: r.ciclo.clave, nombre: r.ciclo.nombre, cultivo: r.cultivo, orden: r.ciclo.orden });
    if (r.parcelaId) parcelas.set(r.parcelaId, nombreParcela(r.parcelaId));
    if (r.tipo === "costo" && r.actividad) actividades.set(r.actividad, (actividades.get(r.actividad) || 0) + Math.abs(r.monto));
  }
  const orden = (m) => [...m.entries()].map(([clave, nombre]) => ({ clave, nombre })).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));
  return { cultivos: orden(cultivos), ciclos: [...ciclos.values()].sort((a, b) => a.cultivo.localeCompare(b.cultivo, "es") || a.orden.localeCompare(b.orden)), parcelas: orden(parcelas),
    actividades: [...actividades.entries()].sort((a, b) => b[1] - a[1]).map(([clave]) => ({ clave, nombre: clave })) };
}

// LA HOJA DEL PDF del reporte diseñado: una tabla por grupo del primer nivel, con sus subgrupos y, si se pidió, cada renglón;
// con jornadas y lo aplicado si se pidieron.
const numero = (n, dec = 2) => Number(n || 0).toLocaleString("es-MX", { maximumFractionDigits: dec });
export function columnasDe(rep) {
  const ex = new Set(rep.extras || []), conIng = rep.incluir !== "costos" && (rep.total.ingresos || rep.incluir === "ingresos");
  return [...(rep.conceptos ? Object.entries(CONCEPTOS).map(([k, t]) => ({ k, t, num: true })) : []), ...(ex.has("jornadas") ? [{ k: "jornadas", t: "Jornadas", num: true, cuenta: true }] : []),
    ...(ex.has("porJornada") ? [{ k: "porJornada", t: "Mano de obra por jornada", num: true }] : []), { k: "costo", t: "Costo", num: true }, ...(conIng ? [{ k: "ingresos", t: "Ingresos", num: true }, { k: "resultado", t: "Resultado", num: true }] : [])];
}
export function renglonEnPalabras(r, rep) {
  const ex = new Set(rep.extras || []);
  return [diaCorto(r.fecha), r.tipo === "ingreso" ? "Venta" : r.actividad, ex.has("quien") && r.persona ? r.persona : "", ex.has("escrito") && r.escrito && r.escrito.toUpperCase() !== String(r.actividad).toUpperCase() ? `escrito: ${r.escrito}` : "",
    ex.has("insumos") && r.insumos?.length ? r.insumos.map(z => `${z.nombre} ${numero(z.cantidad, 3)} ${z.unidad}`.trim()).join(", ") : ""].filter(Boolean).join(" · ");
}
export const decirLoGeneral = (rep, general) => (rep.sinFiltro && general > 0 ? `Aparte, y sin repartir, está lo general del rancho en esas fechas (prestaciones, gastos chicos, lo que no es de campo): ${fmt(general)}. Con eso son ${fmt(sumarDinero(rep.total.costo, general))} de costos y gastos, como en Finanzas.` : "");
export function hojaDelDiseno(rep, { general = 0 } = {}) {
  const $ = (n) => ({ dinero: Number(n) || 0 }), ex = new Set(rep.extras || []);
  const cols = columnasDe(rep);
  const celda = (c, g) => c.cuenta ? numero(g[c.k]) : g[c.k] == null ? "—" : $(g[c.k]);
  const cifras = (g) => cols.map(c => celda(c, g));
  const deRenglon = (r) => { const ing = r.tipo === "ingreso"; const g = { ...Object.fromEntries(Object.keys(CONCEPTOS).map(k => [k, ing ? 0 : r.que?.[k] || 0])), jornadas: Math.round((r.jornadas || 0) * 100) / 100,
    porJornada: r.jornadas ? Math.round(((r.que?.manoDeObra || 0) / r.jornadas) * 100) / 100 : null, costo: ing ? 0 : r.monto, ingresos: ing ? r.monto : 0, resultado: ing ? r.monto : -r.monto }; return cifras(g); };
  const filasDe = (g, sangria) => {
    const f = [];
    for (const h of g.grupos) {
      f.push(h.grupos.length || h.renglones.length ? { subtotal: true, celdas: [`${"\u00a0\u00a0\u00a0".repeat(sangria)}${h.nombre}`, ...cifras(h)] } : [`${"\u00a0\u00a0\u00a0".repeat(sangria)}${h.nombre}`, ...cifras(h)]);
      f.push(...filasDe(h, sangria + 1));
    }
    for (const r of g.renglones) f.push([`${"\u00a0\u00a0\u00a0".repeat(sangria)}${renglonEnPalabras(r, rep)}`, ...deRenglon(r)]);
    return f;
  };
  const tablaInsumos = (g, titulo) => g.aplicado?.length ? [{ titulo, sub: true, tabla: { columnas: [{ t: "Producto" }, { t: "Cantidad", num: true }, { t: "Unidad" }, { t: "Costo", num: true }],
    filas: g.aplicado.map(z => [z.nombre, numero(z.cantidad, 3), z.unidad, z.sinPrecio && !z.costo ? "sin precio" : $(z.costo)]), total: ["Total", "", "", $(sumarDinero(...g.aplicado.map(z => z.costo)))] } }] : [];
  const secciones = [], cab = cols.map(c => ({ t: c.t, num: c.num }));
  if (rep.grupos.length) {
    secciones.push({ titulo: "Resumen", tabla: { columnas: [{ t: DIMENSIONES[rep.niveles[0]] }, ...cab], filas: rep.grupos.map(g => [g.nombre, ...cifras(g)]), total: ["Total", ...cifras(rep.total)] } });
    if (ex.has("insumos")) secciones.push(...tablaInsumos(rep.total, "Lo aplicado en todo el periodo"));
    // Con tres niveles o más, una tabla por cada grupo del SEGUNDO nivel («Ajo 2025-2026»: sus parcelas y en cada una sus
    // actividades); así la tabla no revuelve ciclos, parcelas y actividades en la misma columna.
    if (rep.niveles.length >= 3) for (const g of rep.grupos) {
      secciones.push({ titulo: g.nombre, tabla: { columnas: [{ t: DIMENSIONES[rep.niveles[1]] }, ...cab], filas: g.grupos.map(h => [h.nombre, ...cifras(h)]), total: ["Total", ...cifras(g)] } });
      if (g.juntas) secciones.push({ titulo: `${g.nombre} · todas las ${g.juntasPor === "actividad" ? "actividades" : DIMENSIONES[g.juntasPor].toLowerCase()} juntas`, sub: true, tabla: { columnas: [{ t: DIMENSIONES[g.juntasPor] }, ...cab], filas: g.juntas.map(x => [x.nombre, ...cifras(x)]), total: ["Total", ...cifras(g)] } });
      for (const h of g.grupos) {
        const t = String(h.nombre).startsWith(g.nombre) ? h.nombre : `${g.nombre} · ${h.nombre}`;
        if (h.juntas) secciones.push({ titulo: `${t} · todas las ${h.juntasPor === "actividad" ? "actividades" : DIMENSIONES[h.juntasPor].toLowerCase()} juntas`, sub: true, tabla: { columnas: [{ t: DIMENSIONES[h.juntasPor] }, ...cab], filas: h.juntas.map(x => [x.nombre, ...cifras(x)]), total: ["Total", ...cifras(h)] } });
        secciones.push({ titulo: `${t} · por ${DIMENSIONES[rep.niveles[2]].toLowerCase()}`, sub: true, tabla: { columnas: [{ t: DIMENSIONES[rep.niveles[2]] }, ...cab], filas: filasDe(h, 0), total: ["Total", ...cifras(h)] } });
        if (ex.has("insumos")) secciones.push(...tablaInsumos(h, `${t} · lo aplicado`));
      }
    }
    else if (rep.niveles.length > 1 || rep.detalle === "renglones" || ex.has("insumos")) for (const g of rep.grupos) {
      if (rep.niveles.length > 1 || rep.detalle === "renglones") secciones.push({ titulo: g.nombre, sub: true, tabla: { columnas: [{ t: rep.niveles[1] ? DIMENSIONES[rep.niveles[1]] : "Renglón" }, ...cab], filas: filasDe(g, 0), total: ["Total", ...cifras(g)] } });
      if (ex.has("insumos")) secciones.push(...tablaInsumos(g, `${g.nombre} · lo aplicado`));
    }
  } else { secciones.push({ titulo: "Total", tabla: { columnas: [{ t: "" }, ...cab], filas: [], total: ["Total", ...cifras(rep.total)] } }); if (ex.has("insumos")) secciones.push(...tablaInsumos(rep.total, "Lo aplicado")); }
  const notas = [`${rep.n} ${rep.n === 1 ? "renglón" : "renglones"} registrados en el periodo. ${rep.cuadra ? "Los grupos suman exacto el total." : "OJO: los grupos no suman el total."}`,
    "Cada costo está en el ciclo que le toca (el ajo de agosto a julio por momento; los demás cultivos una temporada al año). Es el costo directo."];
  if (decirLoGeneral(rep, general)) notas.push(decirLoGeneral(rep, general));
  if (ex.has("jornadas") || ex.has("porJornada")) {
    notas.push("Una jornada es el día de una persona: cada día de la raya es una; los cortes de un mismo día suman una; una cuadrilla escrita «17X350» son 17; lo registrado con horas, ocho horas son una. Las ausencias pagadas no son jornadas.");
    if (rep.total.sinJornadas > 0) notas.push(`${fmt(rep.total.sinJornadas)} de mano de obra se pagaron a destajo, por flete o a un grupo sin decir cuántos eran: no suman jornadas.`);
  }
  if (ex.has("insumos")) notas.push("Lo aplicado sale de las aplicaciones y actividades con producto del almacén, con el costo con que salió ese día. «Sin precio» es que el producto no tenía costo: no vale cero.");
  return { titulo: rep.titulo, periodo: rep.periodo + (rep.filtros.length ? ` · ${rep.filtros.join(" · ")}` : ""), secciones, notas };
}
