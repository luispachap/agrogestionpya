// EL DISEÑADOR DE REPORTES (Luis, 18 dic: «que también sea por actividades… un reporte detallado de cada cultivo o cada
// cosa… un diseñador de reportes para determinar la cantidad de detalle que se necesita y el periodo de tiempo… no
// limitativo, ilustrativo»). La persona escoge:
//   · el PERIODO (desde · hasta; o uno de los de siempre),
//   · QUÉ entra (cultivos, ciclos, parcelas, actividades, momentos; vacío = todo),
//   · CÓMO se agrupa (hasta tres niveles: ciclo, cultivo, parcela, actividad, momento, mes, concepto),
//   · CUÁNTO detalle (sólo totales · con sus grupos · con cada renglón),
//   · y si van columnas por concepto (mano de obra, insumos, maquinaria, gastos).
// Las cifras son las de siempre: cada renglón con su ciclo sale de `renglonesConCiclo` (la misma cuenta de la tarjeta de
// ciclos y del cierre). Aquí sólo se FILTRA y se AGRUPA, en centavos exactos; la suma de los grupos es el total (hay prueba).
// No escribe nada. El diseño se puede guardar en el aparato para volverlo a sacar (`LLAVES` lo guarda la pantalla).
import { sumarDinero, sumarDias } from "./calculos.js";
import { MOMENTOS_DEL_CICLO } from "./ciclosDelRancho.js";
import { mesEnPalabras } from "./reportesPdf.js";

export const DIMENSIONES = {
  ciclo: "Ciclo", cultivo: "Cultivo", parcela: "Parcela o lugar", actividad: "Actividad", momento: "Momento del ciclo", mes: "Mes", semana: "Semana", concepto: "Concepto",
};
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
    tres_meses: { desde: sumarDias(hoy, -90), hasta: hoy, nombre: "Últimos 3 meses" },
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

// El valor de un renglón en una dimensión: { clave, nombre, orden }.
function valorDe(r, dim, { nombreParcela }) {
  switch (dim) {
    case "ciclo": return r.ciclo ? { clave: r.ciclo.clave, nombre: r.ciclo.nombre, orden: `${r.cultivo}|${r.ciclo.orden}` } : { clave: "~", nombre: "Sin cultivo", orden: "\uffff" };
    case "cultivo": return r.cultivo ? { clave: r.cultivo, nombre: r.cultivo, orden: r.cultivo } : { clave: "~", nombre: "Sin cultivo", orden: "\uffff" };
    case "parcela": {
      if (r.parcelaId) { const n = nombreParcela(r.parcelaId); return { clave: r.parcelaId, nombre: n, orden: n }; }
      if (r.general) return { clave: "~general", nombre: "Trabajo general", orden: "~1" };
      if (r.enBodega) return { clave: "~bodega", nombre: "En bodega", orden: "~0" };
      return { clave: "~", nombre: r.tipo === "ingreso" ? "Ventas sin parcela" : "Sin parcela dicha", orden: "~2" };
    }
    case "actividad": { const a = r.tipo === "ingreso" ? "Ventas" : (r.actividad || "Sin actividad dicha"); return { clave: a, nombre: a, orden: a }; }
    case "momento": { if (r.tipo === "ingreso") return { clave: "~venta", nombre: "Ventas", orden: "~" }; const k = MOMENTOS_DEL_CICLO[r.momento] ? r.momento : "cultivo"; return { clave: k, nombre: MOMENTOS_DEL_CICLO[k], orden: String(Object.keys(MOMENTOS_DEL_CICLO).indexOf(k)) }; }
    case "mes": { const m = String(r.fecha).slice(0, 7); return { clave: m, nombre: mesEnPalabras(m), orden: m }; }
    case "semana": { const l = lunesDe(r.fecha); return { clave: l, nombre: `Semana del ${diaCorto(l)}`, orden: l }; }
    default: return { clave: "?", nombre: "?", orden: "?" };
  }
}

// Un renglón con «concepto» como dimensión se parte en sus conceptos (sus partes ya suman exacto el renglón).
function porConcepto(r) {
  if (r.tipo === "ingreso") return [{ ...r, _concepto: { clave: "~venta", nombre: "Ventas", orden: "~" } }];
  const partes = Object.entries(CONCEPTOS).map(([k, n], i) => ({ k, n, i, v: Number(r.que?.[k]) || 0 })).filter(x => x.v);
  if (!partes.length) return [{ ...r, _concepto: { clave: "otros", nombre: "Gastos", orden: "3" } }];
  const suma = sumarDinero(...partes.map(x => x.v)), resto = sumarDinero(r.monto, -suma);
  if (resto) partes[partes.length - 1].v = sumarDinero(partes[partes.length - 1].v, resto);
  return partes.map(x => ({ ...r, monto: x.v, que: { [x.k]: x.v }, _concepto: { clave: x.k, nombre: x.n, orden: String(x.i) } }));
}

export const DISENO_INICIAL = { periodo: "anio", desde: "", hasta: "", agrupar: ["ciclo", "actividad"], detalle: "grupos", conceptos: false, incluir: "todo",
  cultivos: [], ciclos: [], parcelas: [], actividades: [], momentos: [], titulo: "" };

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
  const niveles = (d.agrupar || []).filter(x => DIMENSIONES[x]).slice(0, 3);
  if (niveles.includes("concepto")) rs = rs.flatMap(porConcepto);
  const val = (r, dim) => dim === "concepto" ? r._concepto : valorDe(r, dim, { nombreParcela });
  const vacio = () => ({ costo: 0, ingresos: 0, n: 0, ...(d.conceptos ? Object.fromEntries(Object.keys(CONCEPTOS).map(k => [k, 0])) : {}) });
  const sumar = (t, r) => { if (r.tipo === "ingreso") t.ingresos = sumarDinero(t.ingresos, r.monto); else { t.costo = sumarDinero(t.costo, r.monto); if (d.conceptos) for (const k of Object.keys(CONCEPTOS)) if (r.que?.[k]) t[k] = sumarDinero(t[k], r.que[k]); } t.n++; };
  const armar = (lista, i) => {
    if (i >= niveles.length) return { renglones: d.detalle === "renglones" ? [...lista].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))) : [] };
    const m = new Map();
    for (const r of lista) { const v = val(r, niveles[i]); if (!m.has(v.clave)) m.set(v.clave, { ...v, dim: niveles[i], lista: [] }); m.get(v.clave).lista.push(r); }
    const grupos = [...m.values()].sort((a, b) => String(a.orden).localeCompare(String(b.orden), "es", { numeric: true })).map(g => {
      const t = vacio(); for (const r of g.lista) sumar(t, r);
      const hijos = armar(g.lista, i + 1);
      return { clave: g.clave, nombre: g.nombre, dim: g.dim, ...t, resultado: sumarDinero(t.ingresos, -t.costo), grupos: hijos.grupos || [], renglones: hijos.renglones || [] };
    });
    return { grupos };
  };
  const total = vacio(); for (const r of rs) sumar(total, r); total.resultado = sumarDinero(total.ingresos, -total.costo);
  const arbol = d.detalle === "totales" ? { grupos: [] } : armar(rs, 0);
  const suma = (gs, k) => sumarDinero(...gs.map(g => g[k]));
  const cuadra = !arbol.grupos.length || (suma(arbol.grupos, "costo") === total.costo && suma(arbol.grupos, "ingresos") === total.ingresos);
  const titulo = d.titulo?.trim() || `Reporte por ${niveles.map(n => DIMENSIONES[n].toLowerCase()).join(" y ") || "total"}`;
  return { titulo, periodo: per.nombre, desde: per.desde, hasta: per.hasta, niveles, detalle: d.detalle, conceptos: d.conceptos, incluir: d.incluir, grupos: arbol.grupos, total, cuadra, n: rs.length, filtros: filtrosEnPalabras(d) };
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

// LA HOJA DEL PDF del reporte diseñado: una tabla por grupo del primer nivel, con sus subgrupos y, si se pidió, cada renglón.
export function hojaDelDiseno(rep) {
  const $ = (n) => ({ dinero: Number(n) || 0 });
  const conIng = rep.incluir !== "costos" && (rep.total.ingresos || rep.incluir === "ingresos");
  const cols = [{ t: "" }, ...(rep.conceptos ? Object.values(CONCEPTOS).map(t => ({ t, num: true })) : []), { t: "Costo", num: true }, ...(conIng ? [{ t: "Ingresos", num: true }, { t: "Resultado", num: true }] : [])];
  const cifras = (g) => [...(rep.conceptos ? Object.keys(CONCEPTOS).map(k => $(g[k])) : []), $(g.costo), ...(conIng ? [$(g.ingresos), $(g.resultado)] : [])];
  const filasDe = (g, sangria) => {
    const f = [];
    for (const h of g.grupos) {
      f.push(h.grupos.length || h.renglones.length ? { subtotal: true, celdas: [`${"  ".repeat(sangria)}${h.nombre}`, ...cifras(h)] } : [`${"  ".repeat(sangria)}${h.nombre}`, ...cifras(h)]);
      f.push(...filasDe(h, sangria + 1));
    }
    for (const r of g.renglones) {
      const desc = [diaCorto(r.fecha), r.tipo === "ingreso" ? "Venta" : r.actividad].filter(Boolean).join(" · ");
      f.push([`${"  ".repeat(sangria)}${desc}`, ...(rep.conceptos ? Object.keys(CONCEPTOS).map(k => $(r.tipo === "ingreso" ? 0 : r.que?.[k])) : []), $(r.tipo === "ingreso" ? 0 : r.monto), ...(conIng ? [$(r.tipo === "ingreso" ? r.monto : 0), $(r.tipo === "ingreso" ? r.monto : -r.monto)] : [])]);
    }
    return f;
  };
  const secciones = [];
  if (rep.grupos.length) {
    secciones.push({ titulo: "Resumen", tabla: { columnas: [{ t: DIMENSIONES[rep.niveles[0]] }, ...cols.slice(1)], filas: rep.grupos.map(g => [g.nombre, ...cifras(g)]), total: ["Total", ...cifras(rep.total)] } });
    if (rep.niveles.length > 1 || rep.detalle === "renglones") for (const g of rep.grupos) {
      secciones.push({ titulo: g.nombre, sub: true, tabla: { columnas: [{ t: rep.niveles[1] ? DIMENSIONES[rep.niveles[1]] : "Renglón" }, ...cols.slice(1)], filas: filasDe(g, 0), total: ["Total", ...cifras(g)] } });
    }
  } else secciones.push({ titulo: "Total", tabla: { columnas: [{ t: "" }, ...cols.slice(1)], filas: [], total: ["Total", ...cifras(rep.total)] } });
  return { titulo: rep.titulo, periodo: rep.periodo + (rep.filtros.length ? ` · ${rep.filtros.join(" · ")}` : ""), secciones,
    notas: [`${rep.n} ${rep.n === 1 ? "renglón" : "renglones"} registrados en el periodo. ${rep.cuadra ? "Los grupos suman exacto el total." : "OJO: los grupos no suman el total."}`,
      "Cada costo está en el ciclo que le toca (el ajo de agosto a julio por momento; los demás cultivos una temporada al año). Es el costo directo."] };
}
