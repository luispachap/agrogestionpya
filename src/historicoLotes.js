// El histórico que dejó la importación (eventos `historico_lote`, de 400 renglones cada uno), leído renglón por renglón.
// Vive aparte de importacion.js para que el cálculo de costos no tenga que cargar todo el importador.
import { vigentes } from "./eventos.js";

export const T_HISTORICO = "historico_lote";
export function renglonesDelHistorico(eventos = [], clases = null) {
  const salen = [];
  for (const e of vigentes(eventos)) {
    if (e.tipo !== T_HISTORICO) continue;
    (e.datos.renglones || []).forEach((r, i) => { if (!clases || clases.has(r.clase)) salen.push({ ...r, id: `${e.id}:${i}`, docId: e.datos.docId, documento: e.datos.documento, lote: e.id }); });
  }
  return salen;
}
