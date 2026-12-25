// EL CLIMA DE ENTONCES (Fito, 8 dic: «checar qué clima había cada tiempo… y con tus registros retroactivos lo
// relacionamos: así estuvo esta fecha, y aplicaste»).
//
// Para las fechas que ya están en la app (su bitácora de años pasados) se trae cómo estuvo el tiempo en ese lugar:
// máxima, mínima, lluvia, humedad y viento de cada día. Sale del archivo histórico de Open-Meteo (reanálisis ERA5:
// un modelo que reconstruye el tiempo de cada lugar con las mediciones de entonces). NO es una estación del rancho ni
// el registro del INIFAP: es una estimación para ese punto, y se dice. Tiene unos cinco días de atraso.
// Reglas: sin lugar no se pide; un dato que no vino es «no se sabe», no cero; sólo DICE cómo estuvo — nunca por qué
// pasó algo en el cultivo (eso lo decide quien sabe, viendo las dos cosas juntas). No guarda nada.
import { sumarDias, fechaDicha } from "./calculos.js";

export const FUENTE_HISTORICO = "Open-Meteo, archivo histórico (reanálisis ERA5)";
export const ATRASO_DIAS = 5;
export const UMBRAL_HELADA = 0, UMBRAL_CALOR = 32, LLUVIA_QUE_CUENTA = 1;
const DIARIAS = ["temperature_2m_max", "temperature_2m_min", "precipitation_sum", "wind_speed_10m_max"];
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(String(f || ""));
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const r1 = (x) => Math.round(x * 10) / 10;

// La dirección de la petición. `hoy` recorta lo que el archivo todavía no tiene. Sin lugar o sin fechas: null.
export function urlDeHistorico({ lat, lon, desde, hasta, hoy = null, conHumedad = true } = {}) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon)) || lat === null || lon === null || lat === "" || lon === "") return null;
  if (!esFecha(desde) || !esFecha(hasta) || desde > hasta) return null;
  const tope = hoy && esFecha(hoy) ? sumarDias(hoy, -ATRASO_DIAS) : null;
  const fin = tope && hasta > tope ? tope : hasta;
  if (fin < desde) return null;
  const q = new URLSearchParams({ latitude: String(Number(lat)), longitude: String(Number(lon)), start_date: desde, end_date: fin,
    daily: [...DIARIAS, ...(conHumedad ? ["relative_humidity_2m_mean"] : [])].join(","), timezone: "America/Mexico_City" });
  return `https://archive-api.open-meteo.com/v1/archive?${q.toString()}`;
}

// Lo que contestó el servicio, día por día. Lo que no vino queda en null.
export function interpretarHistorico(datos) {
  const d = datos?.daily, t = d?.time;
  if (!Array.isArray(t) || !t.length) return { ok: false, dice: "El archivo histórico no trajo ningún día.", dias: [] };
  const de = (k, i) => num(d?.[k]?.[i]);
  const dias = t.map((dia, i) => ({ dia: String(dia).slice(0, 10), max: de("temperature_2m_max", i), min: de("temperature_2m_min", i), mm: de("precipitation_sum", i), humedad: de("relative_humidity_2m_mean", i), viento: de("wind_speed_10m_max", i) }));
  return { ok: true, dias };
}

// El resumen de un periodo: lluvia, heladas y calor. Los días sin dato se dicen, no se cuentan como cero.
export function resumenDelPeriodo(dias = [], { desde = null, hasta = null } = {}) {
  const en = dias.filter(d => (!desde || d.dia >= desde) && (!hasta || d.dia <= hasta));
  const conT = en.filter(d => d.min !== null && d.max !== null), conLl = en.filter(d => d.mm !== null);
  if (!en.length) return { dias: 0, sinDato: 0, lluviaMm: null, diasConLluvia: null, heladas: null, diasDeCalor: null, minima: null, maxima: null };
  const masFrio = conT.reduce((a, d) => (a === null || d.min < a.min ? d : a), null), masCalor = conT.reduce((a, d) => (a === null || d.max > a.max ? d : a), null);
  return {
    dias: en.length, sinDato: en.length - Math.min(conT.length, conLl.length),
    lluviaMm: conLl.length ? r1(conLl.reduce((s, d) => s + d.mm, 0)) : null, diasConLluvia: conLl.length ? conLl.filter(d => d.mm >= LLUVIA_QUE_CUENTA).length : null,
    heladas: conT.length ? conT.filter(d => d.min <= UMBRAL_HELADA).length : null, diasDeCalor: conT.length ? conT.filter(d => d.max >= UMBRAL_CALOR).length : null,
    minima: masFrio ? { grados: masFrio.min, dia: masFrio.dia } : null, maxima: masCalor ? { grados: masCalor.max, dia: masCalor.dia } : null,
  };
}

// Para una fecha en que se hizo algo: cómo estuvo ese día y cuánto llovió en los días que siguieron.
export function climaDeLaFecha(dias = [], fecha, { despues = 3 } = {}) {
  const hoy = dias.find(d => d.dia === fecha);
  if (!hoy) return null;
  const sig = dias.filter(d => d.dia > fecha && d.dia <= sumarDias(fecha, despues));
  const conLl = sig.filter(d => d.mm !== null), conMin = sig.filter(d => d.min !== null);
  return { ...hoy, despues: { dias: sig.length, lluviaMm: sig.length && conLl.length === sig.length ? r1(conLl.reduce((s, d) => s + d.mm, 0)) : null, minima: conMin.length ? Math.min(...conMin.map(d => d.min)) : null } };
}

const g0 = (v) => (v === null || v === undefined ? "—" : `${Math.round(v)}°`);
export function fechaEnPalabras(c) {
  if (!c) return "";
  const partes = [`${g0(c.min)} a ${g0(c.max)}`];
  if (c.mm !== null) partes.push(c.mm >= 0.1 ? `llovió ${r1(c.mm)} mm` : "sin lluvia");
  if (c.humedad !== null) partes.push(`humedad ${Math.round(c.humedad)} %`);
  if (c.viento !== null) partes.push(`viento hasta ${Math.round(c.viento)} km/h`);
  if (c.despues?.dias) { const d = c.despues; partes.push(d.lluviaMm === null ? `los ${d.dias} días siguientes: no se sabe la lluvia` : d.lluviaMm >= 0.1 ? `en los ${d.dias} días siguientes llovió ${d.lluviaMm} mm` : `los ${d.dias} días siguientes, sin lluvia`); if (d.minima !== null && d.minima <= UMBRAL_HELADA) partes.push(`y heló (${g0(d.minima)})`); }
  return partes.join(" · ");
}
export function resumenEnPalabras(r) {
  if (!r || !r.dias) return "No hay días de ese periodo en el archivo.";
  const p = [];
  p.push(r.lluviaMm === null ? "lluvia: no se sabe" : `${r.lluviaMm} mm de lluvia en ${r.diasConLluvia} día${r.diasConLluvia === 1 ? "" : "s"}`);
  if (r.heladas !== null) p.push(r.heladas ? `${r.heladas} día${r.heladas === 1 ? "" : "s"} con helada` : "sin heladas");
  if (r.diasDeCalor !== null && r.diasDeCalor) p.push(`${r.diasDeCalor} día${r.diasDeCalor === 1 ? "" : "s"} de ${UMBRAL_CALOR}° o más`);
  if (r.minima) p.push(`lo más frío ${g0(r.minima.grados)} el ${fechaDicha(r.minima.dia)}`);
  if (r.maxima) p.push(`lo más caliente ${g0(r.maxima.grados)} el ${fechaDicha(r.maxima.dia)}`);
  if (r.sinDato) p.push(`${r.sinDato} día${r.sinDato === 1 ? "" : "s"} sin dato`);
  return p.join(" · ");
}

// La petición de verdad. Lo ya pedido en esta sesión no se vuelve a pedir. Nunca truena: dice qué pasó.
const yaPedido = new Map();
export async function traerHistorico({ lat, lon, desde, hasta, hoy = null, segundos = 15, pedir = (typeof fetch === "function" ? fetch : null) } = {}) {
  const url = urlDeHistorico({ lat, lon, desde, hasta, hoy });
  if (!url) return { ok: false, dias: [], dice: !esFecha(desde) || !esFecha(hasta) ? "Faltan las fechas del periodo." : (hoy && desde > sumarDias(hoy, -ATRASO_DIAS)) ? `El archivo histórico va unos ${ATRASO_DIAS} días atrás: de esas fechas todavía no hay.` : "No se sabe de qué lugar pedirlo: falta ubicar el rancho (en el inicio, «Ubicar aquí», estando en el rancho) o dibujar un límite en el Mapa." };
  if (yaPedido.has(url)) return yaPedido.get(url);
  if (!pedir) return { ok: false, dias: [], dice: "Este aparato no puede pedir por internet." };
  const una = async (u) => {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null, reloj = ctrl ? setTimeout(() => ctrl.abort(), segundos * 1000) : null;
    try { return await pedir(u, ctrl ? { signal: ctrl.signal } : undefined); } finally { if (reloj) clearTimeout(reloj); }
  };
  try {
    let r = await una(url);
    // Si el servicio no conoce la humedad del día, se pide lo demás: mejor sin humedad que sin nada.
    if (r.status === 400) r = await una(urlDeHistorico({ lat, lon, desde, hasta, hoy, conHumedad: false }));
    if (!r.ok) throw new Error(`el servicio contestó ${r.status}`);
    const i = interpretarHistorico(await r.json());
    if (!i.ok) return { ok: false, dias: [], dice: i.dice };
    const sale = { ok: true, dias: i.dias, dice: "", fuente: FUENTE_HISTORICO };
    yaPedido.set(url, sale); return sale;
  } catch (e) { return { ok: false, dias: [], dice: `No se pudo traer el clima de entonces (${e?.name === "AbortError" ? "tardó demasiado" : e?.message || "sin señal"}). No cambia nada de lo guardado.` }; }
}
export const olvidarHistorico = () => yaPedido.clear();
