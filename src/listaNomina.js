// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  LA LISTA DE NÓMINA FIRMADA (Luis, 17 dic: «Migue me mandó esto… lo metí y no me lo leyó bien»; «que aprenda el
//  formato»). Es la hoja impresa de cada sábado: Empleado · Sueldo · Disperso · FAL · HOR · Préstamo · Efectivo ·
//  Nuevo préstamo · Firma, con lo que se corrige a mano encima.
//
//  Qué se saca de ella (lo pidió Luis):
//   · lo DISPERSADO de cada persona esa semana → el costo de la raya deja de estimarlo (costoRaya.js lo usa EXACTO);
//   · los préstamos y abonos de la semana → se enseñan en Préstamos para decir lo que ya debía cada quien;
//   · faltas y horas → de referencia, por semana;
//   · la foto → la lista firmada de esa semana en Pagos al personal.
//
//  Reglas: la IA copia lo IMPRESO y aparte lo corregido a mano; la app NO escoge entre los dos: una persona revisa la
//  tabla (lo que no cuadra o trae algo a mano va marcado) y la mete. Nada de esto es un pago, un abono ni una deuda:
//  no mueve dinero ni crea préstamos (para eso están sus pantallas). Una semana se puede volver a meter (otra foto u
//  otra revisión): vale la última y la de antes se queda.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { sumarDinero } from "./calculos.js";
import { nuevoEvento, vigentes } from "./eventos.js";
import { llaveDeNombre, quienPodriaSer, personasDeRayaLigadas } from "./costoRaya.js";

export const T_LISTA_NOMINA = "lista_nomina";
export const CAMPOS = ["sueldo", "disperso", "faltas", "horas", "prestamo", "efectivo", "nuevoPrestamo"];

const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 };
const dos = (n) => String(n).padStart(2, "0");
const sinAcentos = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fechaValida = (a, m, d) => { const f = new Date(Date.UTC(a, m - 1, d)); return f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? `${a}-${dos(m)}-${dos(d)}` : ""; };

// «16 al 21 de noviembre 2026», «30 Nov al 5 de Dic 26», «7 al 12 de Dic» (sin año: el más cercano antes de `hoy`).
export function leerPeriodo(texto, hoy = "") {
  const t = sinAcentos(texto).replace(/\s+/g, " ");
  const m = t.match(/(\d{1,2})\s*(?:de\s*)?([a-z]{3,})?\.?\s*(?:al|a|-)\s*(\d{1,2})\s*(?:de\s*)?([a-z]{3,})\.?\s*(?:de\s*)?(\d{2,4})?/);
  if (!m) return { ok: false, escrito: String(texto || "").trim() };
  const mesA = MESES[(m[2] || m[4] || "").slice(0, 3)], mesB = MESES[(m[4] || "").slice(0, 3)];
  if (!mesA || !mesB) return { ok: false, escrito: String(texto || "").trim() };
  let anio = m[5] ? Number(m[5].length === 2 ? `20${m[5]}` : m[5]) : null, sinAnio = !anio;
  if (!anio) { const h = /^\d{4}-\d{2}-\d{2}$/.test(hoy) ? hoy : new Date().toISOString().slice(0, 10); anio = Number(h.slice(0, 4)); if (fechaValida(anio, mesB, Number(m[3])) > h) anio -= 1; }
  const desde = fechaValida(mesA > mesB ? anio - 1 : anio, mesA, Number(m[1])), hasta = fechaValida(anio, mesB, Number(m[3]));
  if (!desde || !hasta || desde > hasta) return { ok: false, escrito: String(texto || "").trim() };
  return { ok: true, desde, hasta, sinAnio, escrito: String(texto || "").trim() };
}

// Un importe de la lista: «$4,231.60», «$ -» (= 0), «-$400.00». Vacío o ilegible = null (no es un cero).
export function importe(s) {
  if (s == null) return null;
  if (typeof s === "number") return Number.isFinite(s) ? s : null;
  const t = String(s).replace(/\s/g, "");
  if (!t) return null;
  if (/^\$?-+$/.test(t)) return 0;
  const neg = /^-|^\$-/.test(t), n = Number(t.replace(/[^0-9.]/g, ""));
  if (!/\d/.test(t) || !Number.isFinite(n)) return null;
  return neg ? -n : n;
}
const entero = (s) => { const n = importe(s); return n == null ? null : Math.round(n); };

// Lo que contestó la IA → la lista, renglón por renglón, con lo que hay que mirar.
export function listaDeLectura(lectura, { hoy } = {}) {
  const l = lectura?.lista_nomina || {}, periodo = leerPeriodo(l.periodo, hoy);
  const renglones = (Array.isArray(l.renglones) ? l.renglones : []).filter(r => String(r?.nombre || "").trim() || CAMPOS.some(c => importe(r?.[c === "nuevoPrestamo" ? "nuevo_prestamo" : c]) != null)).map((r, i) => revisarRenglon({
    i, nombre: String(r.nombre || "").trim(),
    sueldo: importe(r.sueldo), disperso: importe(r.disperso), faltas: entero(r.faltas), horas: entero(r.horas),
    prestamo: importe(r.prestamo), efectivo: importe(r.efectivo), nuevoPrestamo: importe(r.nuevo_prestamo),
    aMano: String(r.a_mano || "").trim(), firmo: String(r.firmo || "").trim().toLowerCase() === "si",
  }));
  return { periodo, renglones, notas: (Array.isArray(l.notas) ? l.notas : []).map(x => String(x).trim()).filter(Boolean) };
}

// ¿Cuadra el renglón? Sueldo − disperso − préstamo = efectivo. No corrige: dice cuánto no cuadra y por qué mirarlo.
export function revisarRenglon(r) {
  const mirar = [];
  if (!r.nombre) mirar.push("sin nombre");
  if (r.sueldo == null) mirar.push("sin sueldo");
  if (r.efectivo == null) mirar.push("sin efectivo");
  let diferencia = null;
  if (r.sueldo != null && r.efectivo != null) {
    diferencia = sumarDinero(r.sueldo, -(r.disperso || 0), -(r.prestamo || 0), -r.efectivo);
    if (Math.abs(diferencia) >= 1) mirar.push(`no cuadra por ${diferencia > 0 ? "" : "−"}$${Math.abs(diferencia).toLocaleString("es-MX", { maximumFractionDigits: 2 })}${r.faltas ? ` (trae ${r.faltas} falta${r.faltas === 1 ? "" : "s"})` : ""}`);
    else diferencia = 0;
  }
  if (r.efectivo != null && r.efectivo < 0) mirar.push("efectivo en negativo");
  if (r.aMano) mirar.push("corregido o anotado a mano");
  return { ...r, diferencia, mirar };
}

// Quién es cada nombre de la lista: lo que ya se dijo en la raya (persona_de_raya), lo que se dijo en una lista
// anterior, y si no, el único del catálogo que se llama así. Dos posibles = ninguno: lo dice una persona.
export function quienEsDeLaLista(nombre, { ligas = new Map(), trabajadores = [], anteriores = new Map() } = {}) {
  const k = llaveDeNombre(nombre); if (!k) return { trabajadorId: "", por: "" };
  const deRaya = ligas.get(k)?.trabajadorId; if (deRaya && trabajadores.some(t => t.id === deRaya)) return { trabajadorId: deRaya, por: "raya" };
  const antes = anteriores.get(k); if (antes && trabajadores.some(t => t.id === antes)) return { trabajadorId: antes, por: "lista" };
  const ids = quienPodriaSer(nombre, trabajadores); if (ids.length === 1) return { trabajadorId: ids[0], por: "nombre" };
  return { trabajadorId: "", por: ids.length > 1 ? "varios" : "" };
}

// Meter la semana: UN hecho con la tabla revisada, la foto como lista firmada, y el documento como incorporado.
export function meterLista({ lista, doc = null, foto = "", quien, cuando, fecha, azar = Math.random }) {
  const p = lista?.periodo;
  if (!p?.ok) return { ok: false, dice: "Falta la semana: escribe de qué fecha a qué fecha es la lista." };
  const renglones = (lista.renglones || []).filter(r => r.nombre);
  if (!renglones.length) return { ok: false, dice: "La lista no trae ningún renglón con nombre." };
  const a = () => (typeof azar === "function" ? azar() : azar);
  const datos = {
    desde: p.desde, hasta: p.hasta, escrito: p.escrito || "", foto: foto || "", docId: doc?.id || "", documento: doc?.nombre || "",
    renglones: renglones.map(r => ({ nombre: r.nombre, llave: llaveDeNombre(r.nombre), trabajadorId: r.trabajadorId || "", ...Object.fromEntries(CAMPOS.map(c => [c, r[c] ?? null])), aMano: r.aMano || "", firmo: !!r.firmo, editado: !!r.editado })),
    notas: (lista.notas || []).slice(0, 20),
    totales: { sueldo: sumarDinero(...renglones.map(r => r.sueldo || 0)), disperso: sumarDinero(...renglones.map(r => r.disperso || 0)), efectivo: sumarDinero(...renglones.map(r => r.efectivo || 0)), prestamo: sumarDinero(...renglones.map(r => r.prestamo || 0)) },
  };
  const eventos = [nuevoEvento({ tipo: T_LISTA_NOMINA, cuando, fecha, quien, azar: a(), datos })];
  if (foto) eventos.push(nuevoEvento({ tipo: "lista_firmada", cuando, fecha, quien, azar: a(), datos: { desde: p.desde, hasta: p.hasta, foto, nota: "Lista de nómina leída en Importar documentos" } }));
  if (doc?.id) eventos.push(nuevoEvento({ tipo: "doc_incorporado", cuando, fecha, quien, azar: a(), datos: { docId: doc.id, cuenta: { lista_nomina: renglones.length }, renglones: renglones.length, registros: [] } }));
  return { ok: true, eventos };
}

// Las listas metidas: la última de cada semana (otra foto u otra revisión de la misma semana la reemplaza).
export function listasDeNomina(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_LISTA_NOMINA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)))) m.set(e.datos.desde, { ...e.datos, id: e.id, quien: e.quien?.nombre || "", cuando: e.cuando });
  return [...m.values()].sort((a, b) => a.desde.localeCompare(b.desde));
}

// Lo DISPERSADO exacto, por persona y semana (para el costo de la raya). Se busca por quién es (trabajadorId) y, si no
// se sabe, por cómo se escribe el nombre.
export function dispersionesExactas(eventos = []) {
  const porId = new Map(), porNombre = new Map();
  for (const l of listasDeNomina(eventos)) for (const r of l.renglones || []) {
    if (r.disperso == null) continue;
    const x = { desde: l.desde, hasta: l.hasta, monto: r.disperso, lista: l.id };
    if (r.trabajadorId) { if (!porId.has(r.trabajadorId)) porId.set(r.trabajadorId, []); porId.get(r.trabajadorId).push(x); }
    if (r.llave) { if (!porNombre.has(r.llave)) porNombre.set(r.llave, []); porNombre.get(r.llave).push(x); }
  }
  return { porId, porNombre };
}
// La semana de una lista cubre de su primer día al domingo (la lista es de lunes a sábado; la raya puede cerrar el domingo).
const domingoDe = (f) => { const d = new Date(`${f}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7)); return d.toISOString().slice(0, 10); };
export function dispersadoEnSemana({ trabajadorId = "", nombre = "", dia = "" }, exactas) {
  if (!exactas || !dia) return null;
  const lista = (trabajadorId && exactas.porId.get(trabajadorId)) || exactas.porNombre.get(llaveDeNombre(nombre)) || [];
  const r = lista.find(x => x.desde <= dia && dia <= domingoDe(x.hasta));
  return r ? r.monto : null;
}

// Para el costo de la raya: dado un pago de la raya, lo dispersado según la lista de esa semana (o null si no hay lista
// o esa persona no viene en ella). Une la raya con la lista por quién es cada nombre (persona_de_raya) o por el nombre.
export function dispersadoDeLaLista(eventos = []) {
  const exactas = dispersionesExactas(eventos);
  if (!exactas.porId.size && !exactas.porNombre.size) return null;
  const personas = personasDeRayaLigadas(eventos);
  return (p) => dispersadoEnSemana({ trabajadorId: personas.get(llaveDeNombre(p.contraparte))?.trabajadorId || "", nombre: p.contraparte, dia: p.semana?.hasta || p.fecha }, exactas);
}

// Préstamos y abonos según las listas, por persona: qué se le descontó cada semana, qué préstamo nuevo se anotó y lo
// escrito a mano (Debo 31…). Sólo se ENSEÑA: lo que ya debía cada quien lo dice una persona en Préstamos.
export function prestamosDeListas(eventos = [], trabajadores = []) {
  const nombreDe = new Map(trabajadores.map(t => [t.id, t.nombre])), m = new Map();
  for (const l of listasDeNomina(eventos)) for (const r of l.renglones || []) {
    if (!(r.prestamo || r.nuevoPrestamo || r.aMano)) continue;
    const k = r.trabajadorId || `n:${r.llave}`;
    if (!m.has(k)) m.set(k, { trabajadorId: r.trabajadorId || "", nombre: nombreDe.get(r.trabajadorId) || r.nombre, semanas: [] });
    m.get(k).semanas.push({ desde: l.desde, hasta: l.hasta, abono: r.prestamo, nuevo: r.nuevoPrestamo, aMano: r.aMano, foto: l.foto, lista: l.id });
  }
  return [...m.values()].map(x => ({ ...x, abonado: sumarDinero(...x.semanas.map(s => (s.abono > 0 ? s.abono : 0))), ultima: x.semanas[x.semanas.length - 1] })).sort((a, b) => a.nombre.localeCompare(b.nombre));
}

// Faltas y horas de una persona, semana por semana (de referencia: no cambian ningún pago).
export function faltasYHoras(eventos = [], { trabajadorId = "", nombre = "" } = {}) {
  const k = llaveDeNombre(nombre);
  return listasDeNomina(eventos).map(l => { const r = (l.renglones || []).find(x => (trabajadorId && x.trabajadorId === trabajadorId) || (!trabajadorId && x.llave === k)); return r ? { desde: l.desde, hasta: l.hasta, faltas: r.faltas, horas: r.horas } : null; }).filter(Boolean);
}
