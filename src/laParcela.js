// LA PÁGINA DE CADA PARCELA (Luis, 17 dic: «haz lo mejor por la navegabilidad, intuitividad y la cohesión»). Lo de una
// parcela vivía regado en unas diez pantallas (Estado, Riego, Visitas, Aplicaciones, Calendario, Mapa, costos). Aquí se
// JUNTA, sin calcular nada nuevo: cada cosa sale de la función que su pantalla ya usa. No guarda nada.
import { EN_DESCANSO } from "./calculos.js";
import { cultivoEn } from "./ciclos.js";
import { sembradoEl } from "./siembras.js";
import { ultimasActividades } from "./acomodoRaya.js";
import { riegosDe, pozosDe } from "./riego.js";
import { visitasDe } from "./visitas.js";
import { pintadoSinHoras } from "./porPersona.js";

// Las clases de lo que pasó en una parcela, en el orden en que se ofrecen para filtrar.
export const CLASES = [
  { id: "actividad", nombre: "Trabajo" },
  { id: "aplicacion", nombre: "Aplicaciones" },
  { id: "riego", nombre: "Riegos" },
  { id: "revision", nombre: "Revisiones" },
  { id: "nota", nombre: "Notas" },
];

// Cómo se dice cada tipo de nota de la bitácora (los mismos de su pantalla).
const TIPO_DE_NOTA = { observacion: "observación", problema: "problema", aplicacion: "aplicación", decision: "decisión", clima: "clima", otro: "otro" };
const vivo = (x) => x && !x.cancelado && !x._cancelado && x.estado !== "cancelado";
const n = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

// Lo que pasó en la parcela, lo más nuevo primero. Un día de trabajo de varias personas es UN renglón (como en el inicio).
// Una nota escrita en la parcela lleva `texto`; la dicha al asistente, `nota`: salía en blanco (24 dic).
export const textoDeNota = (b) => b?.texto || b?.nota || "";
export function loQuePaso({ parcelaId, actividades = [], aplicaciones = [], eventos = [], parcelas = [], bitacora = [], catalogo } = {}) {
  const sale = [];
  const acts = actividades.filter(a => a.parcelaId === parcelaId);
  for (const a of ultimasActividades(acts, { catalogo, cuantas: Infinity })) {
    sale.push({ id: `act:${a.id}`, clase: "actividad", fecha: a.fecha, que: a.tipo || "Trabajo",
      detalle: a.personas > 1 ? `${a.personas} personas` : (a.trabajadorNombre || a.registradoPor?.nombre || ""), costo: n(a.costoTotal) });
  }
  for (const x of pintadoSinHoras({ actividades, eventos }).filter(x => x.parcelaId === parcelaId)) {
    sale.push({ id: `tab:${x.fecha}|${x.actividad}`, clase: "actividad", fecha: x.fecha, que: x.actividad, detalle: `${x.personas} ${x.personas === 1 ? "persona" : "personas"} · falta su entrada y su salida`, costo: null });
  }
  for (const x of aplicaciones.filter(x => x.parcelaId === parcelaId && vivo(x))) {
    const prods = (x.productos || []).map(p => p.nombre).filter(Boolean);
    sale.push({ id: `apl:${x.id}`, clase: "aplicacion", fecha: x.fecha, que: x.tipo || "Aplicación", detalle: prods.join(", "), costo: null });
  }
  const pozos = pozosDe(eventos);
  for (const r of riegosDe(eventos, { parcelas, pozos }).filter(r => r.parcelaId === parcelaId)) {
    sale.push({ id: `rie:${r.id}`, clase: "riego", fecha: r.fecha, que: "Riego", detalle: [r.horas ? `${r.horas} h de bomba` : "", r.pozo ? `pozo ${r.pozo}` : "", r.lamina != null ? `${r.lamina} mm` : ""].filter(Boolean).join(" · "), costo: null });
  }
  for (const v of visitasDe(eventos).filter(v => v.parcelaId === parcelaId)) {
    const vistas = v.puntos.flatMap(p => p.muestras);
    if (!vistas.length) continue;
    const fecha = vistas.map(m => m.fecha).sort().pop();
    const raro = vistas.some(m => (m.vio || []).some(k => k !== "nada"));
    sale.push({ id: `rev:${v.id}`, clase: "revision", fecha, que: v.clase === "rutina" ? "Revisión de rutina" : "Revisión de un punto del satélite",
      detalle: v.diagnostico ? `Diagnóstico: ${v.diagnostico.dice}` : raro ? "Se vio algo: falta que lo vea el agrónomo" : "Sin novedad", costo: null });
  }
  for (const b of bitacora.filter(b => b.parcelaId === parcelaId && vivo(b))) {
    sale.push({ id: `not:${b.id}`, clase: "nota", fecha: b.fecha, que: TIPO_DE_NOTA[b.tipo] ? `Nota · ${TIPO_DE_NOTA[b.tipo]}` : "Nota", detalle: textoDeNota(b), costo: null });
  }
  return sale.filter(x => x.fecha).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || a.id.localeCompare(b.id));
}

// LO ÚLTIMO QUE SE TRABAJÓ EN CADA PARCELA (la lista de Parcelas): parcelaId → { que, fecha, sinHoras, ciclo }. Si lo último fue de su ciclo, `que` va vacío y lo
// dice el ciclo. Si después se trabajó en algo que nadie ha dicho de qué cultivo era, o se puso gente en la tabla del día y todavía no tiene sus horas, eso.
export function loUltimoAqui({ parcelas = [], ciclos = new Map(), actividades = [], eventos = [] } = {}) {
  const de = new Map(), pon = (id, x) => { if (id && x) de.set(id, [...(de.get(id) || []), x]); };
  for (const a of actividades) pon(a?.parcelaId, a);
  const pintado = pintadoSinHoras({ actividades, eventos }).map(x => ({ ...x, sinHoras: true }));
  return new Map(parcelas.map(({ id }) => {
    const l = [...ultimasActividades(de.get(id) || [], { cuantas: Infinity }).map(a => ({ fecha: a.fecha, actividad: a.tipo || "Trabajo", personas: a.personas || 1, sinHoras: false })), ...pintado.filter(x => x.parcelaId === id)];
    const fecha = l.reduce((f, x) => (x.fecha > f ? x.fecha : f), ""), ciclo = ciclos.get(id) || null;
    if (!fecha && !ciclo) return [id, null];
    if (ciclo && ciclo.hasta >= fecha) return [id, { que: "", fecha: ciclo.hasta, sinHoras: false, ciclo }];
    const esos = l.filter(x => x.fecha === fecha);
    return [id, { que: esos.map(x => `${x.actividad} (${x.personas} ${x.personas === 1 ? "persona" : "personas"})`).join(" y "), fecha, sinHoras: esos.every(x => x.sinHoras), ciclo }];
  }));
}

// La cabeza de la página: qué es, de qué rancho, qué tiene sembrado HOY (del Calendario; si no, lo anotado) y sus días.
export function cabezaDeParcela({ parcela, ranchos = [], siembras = [], hoy }) {
  if (!parcela) return null;
  const rancho = ranchos.find(r => r.id === parcela.ranchoId) || null;
  const c = cultivoEn(siembras, parcela.id, hoy);
  const activa = c.siembras[0] || null;
  const sembrado = sembradoEl(activa), dias = sembrado ? Math.max(0, Math.round((new Date(hoy + "T12:00:00Z") - new Date(sembrado + "T12:00:00Z")) / 86400000)) : null;
  const anotado = String(parcela.cultivo || "").trim();
  return {
    nombre: parcela.nombre || "", rancho: rancho?.nombre || "",
    hectareas: n(parcela.hectareas) > 0 ? n(parcela.hectareas) : null,
    cultivo: c.estado !== "sin_ciclo" ? c.cultivos.join(" y ") : anotado || null,
    deDonde: c.estado !== "sin_ciclo" ? "calendario" : anotado === EN_DESCANSO ? "descanso" : anotado ? "anotado" : "nadie",
    siembra: activa, dias,
  };
}

// Cuántos hay de cada clase (para los filtros: una clase sin nada no se ofrece).
export const cuantosPorClase = (linea = []) => Object.fromEntries(CLASES.map(c => [c.id, linea.filter(x => x.clase === c.id).length]));
