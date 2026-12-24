// El histórico que dejó la importación (eventos `historico_lote`, de 400 renglones cada uno), leído renglón por renglón.
// Vive aparte de importacion.js para que el cálculo de costos no tenga que cargar todo el importador.
import { vigentes } from "./eventos.js";

export const T_HISTORICO = "historico_lote";
export function renglonesDelHistorico(eventos = [], clases = null) {
  // Una semana de raya que volvió a entrar en otro archivo, con algo distinto: vale la última; la de antes se guarda y no cuenta.
  const salen = [], vivos = vigentes(eventos), fuera = new Set();
  for (const e of vivos) if (e.tipo === "doc_incorporado") for (const x of e.datos?.reemplaza || []) fuera.add(`${x.docId}|${x.hoja}`);
  for (const e of vivos) {
    if (e.tipo !== T_HISTORICO) continue;
    (e.datos.renglones || []).forEach((r, i) => { if ((!clases || clases.has(r.clase)) && !(r.hoja && fuera.size && fuera.has(`${e.datos.docId}|${r.hoja}`))) salen.push({ ...r, id: `${e.id}:${i}`, docId: e.datos.docId, documento: e.datos.documento, lote: e.id }); });
  }
  return salen;
}

// Qué tanto le sabe leer la app a un archivo. Sube cuando a uno ya metido se le puede leer algo más: 2 = la caja de la semana y el
// aguinaldo de la bitácora de nómina (23 dic). Lo que se metió antes no lo trae escrito: es 1.
export const LECTOR = 2;
// Los archivos ya metidos a los que les falta eso: las bitácoras que entraron con el lector de antes. Entra sólo lo que no estaba.
export function archivosPorCompletar(eventos = []) {
  const lector = new Map(), bitacoras = new Map();
  for (const e of vigentes(eventos)) {
    const d = e.datos || {};
    if (e.tipo === "doc_incorporado") lector.set(d.docId, Math.max(lector.get(d.docId) || 1, Number(d.lector) || 1));
    else if (e.tipo === T_HISTORICO && !bitacoras.has(d.docId) && (d.renglones || []).some(r => r.clase === "raya_pago" && r.dispersion != null)) bitacoras.set(d.docId, d.documento || "");
  }
  return [...bitacoras].filter(([id]) => (lector.get(id) || 1) < LECTOR).map(([docId, nombre]) => ({ docId, nombre }));
}
