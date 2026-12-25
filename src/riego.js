// EL RIEGO CON SUS POZOS (Luis, 8 dic: «identificar el pozo de cada rancho o parcela y sus especificaciones… regaron R50
// y ése se riega con el pozo X… fueron 5 horas, entonces debieron ser tantos litros, tal consumo de electricidad»).
//
// Tres hechos, cada uno un evento:
//   · `pozo_ficha`: el pozo y lo que se sabe de él — qué parcelas riega, cuánta agua da (litros por segundo, MEDIDA con
//     un aforo o dicha por quien instaló la bomba) y la potencia de la bomba. Cambiarla es `corregirEvento`.
//   · `riego`: se regó tal parcela con tal pozo tantas horas de bomba (no son las horas de la persona).
//   · `recibo_cfe`: lo que cobró CFE por ese pozo en un periodo (kWh e importe), para cruzarlo.
// Lo demás se CALCULA: litros, lámina (mm sobre la superficie de la parcela), kWh, costo de luz y días desde el último
// riego. El diámetro del tubo NO dice el gasto: sin aforo, «litros: no se sabe» — nunca un número supuesto.
// El cruce con CFE avisa, no acusa: si lo calculado con las horas no se acerca a lo cobrado, puede haber horas sin
// anotar, una bomba que gasta de más o un riego no registrado. No corrige nada.
import { nuevoEvento, vigentes } from "./eventos.js";
import { sumarDinero, multiplicarDinero, vivos, periodoCorto } from "./calculos.js";
import { pintadoSinHoras } from "./porPersona.js";

export const T_POZO = "pozo_ficha", T_RIEGO = "riego", T_RECIBO_CFE = "recibo_cfe";
// Lo que se aparta lo calculado de lo cobrado antes de avisar (PROVISIONAL: la bomba no siempre trabaja a su potencia).
export const TOLERANCIA_CFE = 0.2;

const num = (v) => { if (v === null || v === undefined || v === "") return null; const x = Number(String(v).replace(",", ".")); return Number.isFinite(x) ? x : null; };
const texto = (s) => String(s ?? "").trim();
const r1 = (x) => Math.round(x * 10) / 10;

export function fichaDePozo({ id = null, nombre, parcelaIds = [], lps, lpsDe = "", kw, tarifaKwh, nota = "", quien, cuando, fecha, azar }) {
  if (!texto(nombre)) return { ok: false, dice: "Falta el nombre del pozo." };
  const g = num(lps), k = num(kw), t = num(tarifaKwh);
  if (g !== null && !(g > 0)) return { ok: false, dice: "El gasto del pozo tiene que ser mayor que cero (o dejarlo en blanco si no se sabe)." };
  if (g !== null && !["aforo", "instalador"].includes(lpsDe)) return { ok: false, dice: "Falta decir de dónde salió el gasto: de un aforo o de quien instaló la bomba." };
  const datos = { nombre: texto(nombre), parcelaIds: [...new Set(parcelaIds)].filter(Boolean), lps: g, lpsDe: g !== null ? lpsDe : "", kw: k > 0 ? k : null, tarifaKwh: t > 0 ? t : null, nota: texto(nota) };
  const e = nuevoEvento({ id, tipo: T_POZO, cuando, fecha, quien, azar, datos });
  // El pozo conserva su identificador aunque su ficha se corrija (la corrección es otro evento): los riegos lo apuntan.
  return { ok: true, evento: { ...e, datos: { ...e.datos, pozoId: e.datos.pozoId || e.id } } };
}
// Cambiar la ficha: los mismos datos de antes con lo nuevo, y el mismo `pozoId`.
export const datosDeFicha = (anterior, cambios) => ({ ...anterior.datos, ...cambios, pozoId: anterior.datos.pozoId || anterior.id });
export const pozosDe = (eventos = []) => vigentes(eventos).filter(e => e.tipo === T_POZO).map(e => ({ ...e.datos, id: e.datos.pozoId || e.id, evento: e.id }));
export const pozoDeParcela = (pozos, parcelaId) => (pozos || []).find(p => (p.parcelaIds || []).includes(parcelaId)) || null;

export function nuevoRiego({ parcelaId, pozoId, horas, nota = "", quien, cuando, fecha, azar }) {
  const h = num(horas);
  if (!parcelaId) return { ok: false, dice: "Falta qué parcela se regó." };
  if (!pozoId) return { ok: false, dice: "Falta con qué pozo." };
  if (!(h > 0) || h > 24) return { ok: false, dice: "Las horas de bomba van de más de cero a 24." };
  return { ok: true, evento: nuevoEvento({ tipo: T_RIEGO, cuando, fecha, quien, azar, datos: { parcelaId, pozoId, horas: h, nota: texto(nota) } }) };
}

export function nuevoReciboCFE({ pozoId, desde, hasta, kwh, importe, archivo = "", quien, cuando, fecha, azar }) {
  const k = num(kwh), i = num(importe);
  if (!pozoId) return { ok: false, dice: "Falta de qué pozo es el recibo." };
  if (!desde || !hasta || hasta < desde) return { ok: false, dice: "Falta el periodo del recibo (del … al …)." };
  if (!(k > 0)) return { ok: false, dice: "Faltan los kWh del recibo." };
  return { ok: true, evento: nuevoEvento({ tipo: T_RECIBO_CFE, cuando, fecha, quien, azar, datos: { pozoId, desde, hasta, kwh: k, importe: i > 0 ? i : null, archivo } }) };
}

// Un riego, leído: litros, lámina, kWh y costo. Lo que no se puede saber sale null con su porqué.
export function leerRiego(e, { pozos = [], parcelas = [] } = {}) {
  const d = e.datos || {}, pozo = pozos.find(p => p.id === d.pozoId) || null, parcela = parcelas.find(p => p.id === d.parcelaId) || null;
  const ha = num(parcela?.hectareas);
  const litros = pozo?.lps ? Math.round(pozo.lps * 3600 * d.horas) : null;
  const lamina = litros !== null && ha > 0 ? r1(litros / (ha * 10000)) : null;
  const kwh = pozo?.kw ? r1(pozo.kw * d.horas) : null;
  const costo = kwh !== null && pozo?.tarifaKwh ? multiplicarDinero(pozo.tarifaKwh, kwh) : null;
  const faltan = [];
  if (!pozo) faltan.push("el pozo ya no está en el catálogo");
  else {
    if (!pozo.lps) faltan.push("cuánta agua da el pozo (un aforo)");
    if (!pozo.kw) faltan.push("la potencia de la bomba");
    else if (!pozo.tarifaKwh) faltan.push("el precio del kWh");
  }
  if (litros !== null && !(ha > 0)) faltan.push("las hectáreas de la parcela");
  return { id: e.id, fecha: e.fecha, parcelaId: d.parcelaId, parcela: parcela?.nombre || "", pozoId: d.pozoId, pozo: pozo?.nombre || "", horas: d.horas, litros, lamina, kwh, costo, faltan, quien: e.quien?.nombre || "" };
}
export const riegosDe = (eventos = [], ctx) => vigentes(eventos).filter(e => e.tipo === T_RIEGO).map(e => leerRiego(e, ctx)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));

// REGAR TAMBIÉN ES UN TRABAJO (25 dic): la raya y la tabla del día traen quién regó y en qué parcela, sin las horas de la bomba. Con un año de riegos así, la
// app contestaba «no hay ningún riego registrado» y ponía todas las parcelas sin riego. Para saber CUÁNDO se regó cuenta igual; para el agua, la luz y el
// recibo de CFE, no: ahí sólo lo anotado en Riego, que sí dice las horas. Un renglón por parcela y día.
const REGAR = /^(riego|regar|fertirriego)\b/i;
export function trabajosDeRiego({ actividades = [], eventos = [] } = {}) {
  const m = new Map(), pon = (parcelaId, fecha) => { if (parcelaId && fecha) m.set(`${fecha}|${parcelaId}`, { parcelaId, fecha }); };
  for (const a of actividades || []) if (a && !a.cancelado && a.estado !== "rechazado" && REGAR.test(a.tipo || "")) pon(a.parcelaId, a.fecha);
  for (const x of pintadoSinHoras({ actividades, eventos })) if (REGAR.test(x.actividad)) pon(x.parcelaId, x.fecha);
  return [...m.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}
// Los días de regar que no dicen en qué parcela (la raya de quien riega varias): pudieron ser en cualquiera, y por eso se dicen junto a los días sin riego.
export function riegosSinParcela({ actividades = [], despuesDe = "" } = {}) {
  const dias = [...new Set((actividades || []).filter(a => a && !a.parcelaId && !a.esBodega && a.fecha > despuesDe && !a.cancelado && a.estado !== "rechazado" && REGAR.test(a.tipo || "")).map(a => a.fecha))].sort();
  return { dias: dias.length, ultimo: dias.at(-1) || "" };
}

// De cada parcela: cuándo se regó por última vez y hace cuántos días. Una parcela que nunca se ha regado lo dice. `trabajos`: los de `trabajosDeRiego`; si lo
// último fue eso (`deTrabajo`), no se sabe cuánta agua fue.
export function ultimoRiego(riegos = [], parcelas = [], hoy, trabajos = []) {
  const delTrabajo = new Map(); for (const t of trabajos) if (!(delTrabajo.get(t.parcelaId) >= t.fecha)) delTrabajo.set(t.parcelaId, t.fecha);
  return (parcelas || []).map(p => {
    const r = riegos.filter(x => x.parcelaId === p.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))[0], t = delTrabajo.get(p.id) || "", deTrabajo = !!t && t > (r?.fecha || ""), ultimo = deTrabajo ? t : r?.fecha || null;
    const dias = ultimo ? Math.round((new Date(hoy + "T12:00:00Z") - new Date(ultimo + "T12:00:00Z")) / 86400000) : null;
    return { parcelaId: p.id, parcela: p.nombre, ultimo, dias, lamina: deTrabajo ? null : r?.lamina ?? null, deTrabajo };
  }).sort((a, b) => (b.dias ?? 9999) - (a.dias ?? 9999));
}

// El cruce con el recibo: lo calculado con las horas de riego en ese periodo contra lo que cobró CFE.
export function cruzarConCFE(recibo, riegos = [], pozos = []) {
  const d = recibo.datos || recibo, pozo = pozos.find(p => p.id === d.pozoId) || null;
  const del = riegos.filter(r => r.pozoId === d.pozoId && r.fecha >= d.desde && r.fecha <= d.hasta);
  const horas = r1(del.reduce((s, r) => s + r.horas, 0));
  if (!pozo?.kw) return { pozo: pozo?.nombre || "", desde: d.desde, hasta: d.hasta, kwhCFE: d.kwh, importe: d.importe ?? null, horas, kwhCalculado: null, dice: "No se puede cruzar: falta la potencia de la bomba en la ficha del pozo." };
  const kwhCalculado = r1(pozo.kw * horas);
  const dif = d.kwh ? (d.kwh - kwhCalculado) / d.kwh : null;
  const cuadra = dif !== null && Math.abs(dif) <= TOLERANCIA_CFE;
  const dice = !horas ? `CFE cobró ${d.kwh} kWh y en ese periodo no hay ningún riego registrado con este pozo.`
    : cuadra ? `Se acerca: con las ${horas} horas registradas da ${kwhCalculado} kWh y CFE cobró ${d.kwh}.`
    : dif > 0 ? `CFE cobró ${d.kwh} kWh y con las ${horas} horas registradas da ${kwhCalculado}: faltan unas ${r1((d.kwh - kwhCalculado) / pozo.kw)} horas de bomba. Puede haber riegos sin anotar o la bomba gasta más que su potencia.`
    : `Con las ${horas} horas registradas da ${kwhCalculado} kWh y CFE cobró ${d.kwh}: menos de lo calculado. Revisa las horas anotadas o la potencia de la bomba.`;
  return { pozo: pozo.nombre, desde: d.desde, hasta: d.hasta, kwhCFE: d.kwh, importe: d.importe ?? null, horas, kwhCalculado, diferencia: dif === null ? null : Math.round(dif * 1000) / 10, cuadra, dice };
}
export const recibosDe = (eventos = []) => vigentes(eventos).filter(e => e.tipo === T_RECIBO_CFE);
// EL RECIBO Y SU GASTO (23 dic). El recibo se captura para cruzarlo con las horas de bomba; lo que se le pagó a CFE es un gasto
// aparte, y nada decía si estaba o no: la luz de los pozos podía faltar en los costos sin que nadie lo viera. Se busca su
// gasto (el ligado, o uno por el mismo importe a 45 días o menos); si no hay, se dice y se registra de un toque.
export function gastoDelRecibo(recibo, egresos = []) {
  const m = Number(recibo?.datos?.importe) || 0, vivo = vivos(egresos), dias = (f) => Math.abs(Date.parse(`${f}T12:00:00Z`) - Date.parse(`${recibo.datos.hasta}T12:00:00Z`)) / 864e5;
  return vivo.find(e => e.reciboCfeId === recibo.id) || (m > 0 ? vivo.find(e => !e.reciboCfeId && Math.abs((Number(e.monto) || 0) - m) < 0.005 && e.fecha && dias(e.fecha) <= 45) : null) || null;
}
export const egresoDelRecibo = (recibo, pozo, { fecha, quien = null } = {}) => ({ id: `eg-cfe-${recibo.id}`, fecha, concepto: `Luz del pozo ${pozo || ""} (CFE), ${periodoCorto(recibo.datos.desde, recibo.datos.hasta)}`.replace(/\s+/g, " "), categoria: "servicios", parcelaId: null, monto: Number(recibo.datos.importe) || 0, proveedor: "CFE", metodo: "transferencia", reciboCfeId: recibo.id, ...(quien ? { registradoPor: quien } : {}) });
export const totalLuz = (riegos) => sumarDinero(riegos.map(r => r.costo || 0));
