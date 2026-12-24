// ============================================================
//  AgroGestión — El cultivo de una parcela DEPENDE DE LA FECHA (puro)
//
//  Una parcela no «es de ajo»: tuvo ajo de octubre a mayo y maíz después.
//  Cada ciclo es una SIEMBRA (colección `siembras`: parcela, cultivo, fecha de
//  siembra y de cosecha). El cultivo al que se le carga un trabajo, un gasto o
//  un ingreso sale de la fecha en que pasó, no de la etiqueta de la parcela.
//
//  POR QUÉ: el Excel de rayas tenía «una ubicación = un cultivo» fijo en su
//  catálogo. Al cambiar el cultivo de una ubicación, todo lo anterior cambiaba
//  de cultivo con él. Aquí no puede pasar.
//
//  REGLAS
//  · Un ciclo TERMINADO sigue contando en sus fechas (sólo el cancelado no).
//  · Si en la fecha había DOS ciclos en la parcela (dos variedades), el costo se
//    reparte entre ellos —por superficie, o parejo si no la tienen— y la suma
//    es exacta: nunca se le carga entero a los dos.
//  · Si en la fecha NO había ningún ciclo, no se le carga a ningún cultivo:
//    queda «sin ciclo», a la vista, con su parcela y sus fechas.
//  · El trabajo de bodega de un cultivo es de ese cultivo pero no de una
//    parcela; el general de bodega y lo que no tiene parcela van aparte.
//    Nada de eso se reparte para que «cuadre».
// ============================================================
import { sumarDias, unico, EN_DESCANSO } from "./calculos.js";

const LEJOS = "2999-12-31";
export function rangoDeSiembra(s) { return { ini: s.fechaSiembra || "0000-01-01", fin: s.fechaCosechaReal || s.fechaCosechaEstimada || LEJOS }; }
const cuenta = (s) => s.estado !== "cancelada";
export function siembrasEn(siembras = [], parcelaId, fecha) {
  if (!parcelaId || !fecha) return [];
  return siembras.filter(s => s.parcelaId === parcelaId && cuenta(s) && (() => { const { ini, fin } = rangoDeSiembra(s); return fecha >= ini && fecha <= fin; })());
}
// ¿Qué cultivo tenía esa parcela ese día?  estado: "uno" | "varios" | "sin_ciclo"
export function cultivoEn(siembras, parcelaId, fecha) {
  const en = siembrasEn(siembras, parcelaId, fecha), cultivos = [...new Set(en.map(s => s.cultivoNombre || "").filter(Boolean))];
  return { estado: en.length === 0 ? "sin_ciclo" : cultivos.length > 1 ? "varios" : "uno", cultivo: cultivos.length === 1 ? cultivos[0] : null, cultivos, siembras: en };
}
// DE QUÉ CULTIVO ES LO QUE SALIÓ DE ESA PARCELA (una venta, una cosecha, un envío): el que tenía ese día en el Calendario —si había dos, el que
// ya estaba—; si ya había terminado, el último de ahí (hasta 90 días, la cola de la cosecha); si no, el anotado en la parcela. Nunca
// «En descanso», que no es un cultivo: así se guardaba la venta del chile de una parcela que ya descansa (24 dic). Si no se sabe, vacío.
export const COLA_DE_COSECHA_DIAS = 90;
export function cultivoDeLaCosecha({ siembras = [], parcelas = [] } = {}, parcelaId, fecha) {
  if (!parcelaId) return "";
  const en = siembrasEn(siembras, parcelaId, fecha).filter(s => s.cultivoNombre).sort((a, b) => rangoDeSiembra(a).ini.localeCompare(rangoDeSiembra(b).ini))[0]; if (en) return en.cultivoNombre;
  const fue = !fecha ? null : siembras.filter(s => s.parcelaId === parcelaId && cuenta(s) && s.cultivoNombre && rangoDeSiembra(s).fin < fecha && sumarDias(rangoDeSiembra(s).fin, COLA_DE_COSECHA_DIAS) >= fecha).sort((a, b) => rangoDeSiembra(b).fin.localeCompare(rangoDeSiembra(a).fin))[0]; if (fue) return fue.cultivoNombre;
  const anotado = parcelas.find(p => p.id === parcelaId)?.cultivo || ""; return anotado === EN_DESCANSO ? "" : anotado;
}
// A qué ciclos se les carga algo de una parcela en una fecha, y qué parte a cada uno. Las partes suman 1 (o no hay ninguna).
export function partesDe({ parcelaId, fecha, siembraId = null }, siembras = []) {
  if (siembraId && siembraId !== "__repartir__") { const s = siembras.find(x => x.id === siembraId); return s ? [{ siembra: s, parte: 1 }] : []; }
  const en = siembrasEn(siembras, parcelaId, fecha); if (en.length === 0) return [];
  const sup = en.map(s => parseFloat(s.superficie) || 0), total = sup.reduce((a, b) => a + b, 0);
  return en.map((s, i) => ({ siembra: s, parte: total > 0 && sup.every(x => x > 0) ? sup[i] / total : 1 / en.length }));
}
export function parteDe(registro, siembraId, siembras) { return partesDe(registro, siembras).find(p => p.siembra.id === siembraId)?.parte || 0; }

// LA COSECHA POR TEMPORADA (defecto 39). La cosecha de una parcela es un solo registro para siempre; el costo por kilo,
// en cambio, es de UNA temporada: lo que costó la parcela entre su siembra y su cosecha, entre lo cosechado en esas
// fechas (o lo ligado a esa siembra) más los ajustes de esas fechas. La pantalla de Cosechas juntaba todas las temporadas.
//   costoEntre(desde, hasta) → el costo de ESA parcela en esas fechas (lo pone quien llama: el cierre de mes).
export function cosechaPorTemporada({ cosecha, siembras = [], parcelaId, costoEntre, hoy }) {
  const vivos = (cosecha?.registros || []).filter(r => r && !r.cancelado), ajustes = cosecha?.ajustes || [];
  return (siembras || []).filter(s => s.parcelaId === parcelaId && s.estado !== "cancelada" && s.fechaSiembra).map(s => {
    const { ini, fin } = rangoDeSiembra(s), hasta = fin < hoy ? fin : hoy;
    const dentro = (f) => !!f && f >= ini && f <= fin;
    const cantidad = vivos.filter(r => (r.siembraId ? r.siembraId === s.id : dentro(r.fecha))).reduce((a, r) => a + (parseFloat(r.cantidad) || 0), 0)
      + ajustes.filter(a => dentro(a.fecha)).reduce((x, a) => x + (parseFloat(a.delta) || 0), 0);
    const costo = costoEntre(ini, hasta) || 0;
    return { id: s.id, cultivo: s.cultivoNombre || "", variedad: s.variedadNombre || "", desde: ini, hasta: s.fechaCosechaReal || s.fechaCosechaEstimada || "", cerrada: !!s.fechaCosechaReal,
      costo, cantidad, costoPorUnidad: cantidad > 0 ? Math.round(costo / cantidad * 100) / 100 : null };
  }).sort((a, b) => b.desde.localeCompare(a.desde));
}

// UNA SIEMBRA NUEVA, con la forma de siempre. La arman el Calendario y la respuesta a «¿qué hay sembrado?» (preguntas.js):
// una sola forma, para que un ciclo dicho por un lado sea igual al dicho por el otro. La cosecha estimada sale de los
// días del cultivo. El presupuesto sólo va si se manda (es de la administración; el agrónomo no lo pone: hoja 60).
export function siembraNueva({ id, parcelaId, cultivo, fechaSiembra, variedadId = "", semilla = null, superficie = 0, presupuesto, notas = "", quien = null }) {
  const variedad = (cultivo?.variedades || []).find(v => v.id === variedadId);
  return {
    id: id || `si${unico()}`, parcelaId, cultivoId: cultivo?.id || "", cultivoNombre: cultivo?.nombre || "Cultivo", fechaSiembra,
    fechaCosechaEstimada: fechaSiembra ? sumarDias(fechaSiembra, cultivo?.duracionDias || 120) : "", fechaCosechaReal: "", estado: "activa",
    ...(presupuesto !== undefined ? { presupuesto: Number(presupuesto) || 0 } : {}), notas: notas || "",
    superficie: Number(superficie) || 0,
    variedadId: variedad ? variedadId : "", variedadNombre: variedad?.nombre || "",
    semilla: { origen: semilla?.origen || "", cosechaId: semilla?.cosechaId || "", siembraId: semilla?.siembraId || "", proveedor: semilla?.proveedor || "", lote: semilla?.lote || "", anio: semilla?.anio || "" },
    ...(quien?.id ? { registradoPor: { rol: quien.rol || "", id: quien.id, nombre: quien.nombre || "" } } : {}),
  };
}
