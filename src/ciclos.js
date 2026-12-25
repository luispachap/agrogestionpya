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
import { sumarDias, unico, totalCosecha, cuantaSemilla, semillaEnPie, registrosVivos, delRancho, EN_DESCANSO, fechaLocal, idDeCosecha, unidadDeCosecha, cuantoEn, enOtraUnidad } from "./calculos.js";

const LEJOS = "2999-12-31";
export function rangoDeSiembra(s) { return { ini: s.fechaSiembra || "0000-01-01", fin: s.fechaCosechaReal || s.fechaCosechaEstimada || LEJOS }; }
const cuenta = (s) => s.estado !== "cancelada";
export function siembrasEn(siembras = [], parcelaId, fecha) {
  if (!parcelaId || !fecha) return [];
  return siembras.filter(s => s.parcelaId === parcelaId && cuenta(s) && (() => { const { ini, fin } = rangoDeSiembra(s); return fecha >= ini && fecha <= fin; })());
}
// Las siembras que ocupan la parcela algún día de ese mes (1 a 12), de la que va de salida a la que entra: el mes en que se levanta el ajo y se
// siembra el maíz tiene las dos.
export function siembrasDelMes(siembras = [], parcelaId, anio, mes) {
  const ini = `${anio}-${String(mes).padStart(2, "0")}-01`, fin = sumarDias(`${sumarDias(ini, 31).slice(0, 7)}-01`, -1);
  return siembras.filter(s => s.parcelaId === parcelaId && cuenta(s) && rangoDeSiembra(s).ini <= fin && rangoDeSiembra(s).fin >= ini).sort((a, b) => rangoDeSiembra(a).ini.localeCompare(rangoDeSiembra(b).ini));
}
// ¿Qué cultivo tenía esa parcela ese día?  estado: "uno" | "varios" | "sin_ciclo"
export function cultivoEn(siembras, parcelaId, fecha) {
  const en = siembrasEn(siembras, parcelaId, fecha), cultivos = [...new Set(en.map(s => s.cultivoNombre || "").filter(Boolean))];
  return { estado: en.length === 0 ? "sin_ciclo" : cultivos.length > 1 ? "varios" : "uno", cultivo: cultivos.length === 1 ? cultivos[0] : null, cultivos, siembras: en };
}
// Lo que tiene una parcela ese día, para decirlo junto a su nombre: lo sembrado según el Calendario; si no hay nada, lo anotado en su ficha.
export const cultivoDeParcela = (parcela, siembras = [], fecha = fechaLocal()) => (parcela ? cultivoEn(siembras, parcela.id, fecha).cultivos.join(" y ") || String(parcela.cultivo || "").trim() : "");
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
// ANOTAR UNA COSECHA: dentro de la cosecha de SU parcela (una por parcela, `cos-<parcela>`), con su día, su unidad y un identificador propio, para que se sume, se pueda cancelar y
// no se pierda al juntar lo de dos teléfonos. La usan todas las puertas: las pantallas y lo que se le cuenta al asistente. De qué siembra es, sólo si alguien lo dijo:
// si no, sale de su fecha (`cosechadoDe`). → { nueva, registro }: el registro completo de la parcela.
export function cosechaAnotada({ cosechas = [], siembras = [], parcelas = [] } = {}, { id, parcelaId, cantidad, unidad, fecha, registradoPor, nota = "", actividadId, siembraId, variedadNombre = "", ...mas }) {
  const ya = cosechas.find(c => c.parcelaId === parcelaId), suya = unidadDeCosecha(unidad);
  const uno = { id: id || `cr${unico()}${Math.floor(Math.random() * 999)}`, fecha, cantidad: parseFloat(cantidad) || 0, unidad: suya, registradoPor, nota: nota || "", actividadId, siembraId: siembraId || "", variedadNombre: variedadNombre || "", ...mas };
  if (!ya) return { nueva: true, registro: { id: idDeCosecha(parcelaId), parcelaId, cultivo: cultivoDeLaCosecha({ siembras, parcelas }, parcelaId, fecha), unidad: suya, registros: [uno], ajustes: [], notas: "" } };
  return { nueva: false, registro: { ...ya, unidad: ya.unidad || suya, registros: [...(ya.registros || []).filter(r => r?.id !== uno.id), uno] } };
}
// LAS HECTÁREAS DE UN CULTIVO EN UNA PARCELA: las que dice el Calendario de esas siembras. Dos variedades juntas se suman, sin pasar de la parcela
// (sembrar otra vez la misma tierra no la vuelve el doble). Si a una no se le dijo cuántas, no se supone: las de la parcela. Sin nada, no se sabe.
export function hectareasDe(parcela, siembras = []) {
  const p = parseFloat(parcela?.hectareas) || 0, sup = siembras.filter(cuenta).map(s => parseFloat(s.superficie) || 0), suma = Math.round(sup.reduce((a, b) => a + b, 0) * 1000) / 1000;
  if (sup.length && sup.every(x => x > 0)) return { ha: sup.length > 1 && p > 0 ? Math.min(suma, Math.max(p, ...sup)) : suma, de: "la siembra del Calendario" };
  return p > 0 ? { ha: p, de: "las hectáreas de la parcela" } : { ha: null, de: "" };
}
// A qué ciclos se les carga algo de una parcela en una fecha, y qué parte a cada uno. Las partes suman 1 (o no hay ninguna).
export function partesDe({ parcelaId, fecha, siembraId = null }, siembras = []) {
  if (siembraId && siembraId !== "__repartir__") { const s = siembras.find(x => x.id === siembraId); return s ? [{ siembra: s, parte: 1 }] : []; }
  const en = siembrasEn(siembras, parcelaId, fecha); if (en.length === 0) return [];
  const sup = en.map(s => parseFloat(s.superficie) || 0), total = sup.reduce((a, b) => a + b, 0);
  return en.map((s, i) => ({ siembra: s, parte: total > 0 && sup.every(x => x > 0) ? sup[i] / total : 1 / en.length }));
}
export function parteDe(registro, siembraId, siembras) { return partesDe(registro, siembras).find(p => p.siembra.id === siembraId)?.parte || 0; }

// LO COSECHADO DE UNA SIEMBRA, UNA SOLA CUENTA (25 dic): la leen Cosechas, Comparar variedades y el reporte de la siembra; cada quien la hacía a su modo y no decían lo mismo. Lo que dice de cuál es,
// completo; lo que no lo dice, los ajustes y la semilla apartada, por su fecha: si ese día había dos siembras en la parcela, a cada una su parte, como los costos. Lo ligado a una siembra que ya no está
// cuenta por su fecha. Lo anotado en otra unidad va aparte (`otras`).
export function cosechadoDe(cosecha, siembra, siembras = []) {
  const hay = new Set(siembras.filter(cuenta).map(s => s.id)), r3 = (x) => Math.round(x * 1000) / 1000, otras = {}; let cantidad = 0;
  const parte = (x) => (x.siembraId && hay.has(x.siembraId) ? (x.siembraId === siembra.id ? 1 : 0) : parteDe({ parcelaId: siembra.parcelaId, fecha: x.fecha }, siembra.id, siembras));
  for (const r of registrosVivos(cosecha)) {
    const p = parte(r), n = cuantoEn(r, cosecha.unidad); if (!p) continue;
    if (n !== null) cantidad += n * p; else { const u = unidadDeCosecha(r.unidad); otras[u] = r3((otras[u] || 0) + (parseFloat(r.cantidad) || 0) * p); }
  }
  for (const a of cosecha?.ajustes || []) cantidad += (parseFloat(a.delta) || 0) * parte(a);
  return { cantidad: r3(cantidad), semilla: r3(semillaEnPie(cosecha).reduce((t, u) => t + parseFloat(u.cantidad) * parte(u), 0)), otras };
}

// LA COSECHA POR TEMPORADA (defecto 39). La cosecha de una parcela es un solo registro para siempre; el costo por kilo,
// en cambio, es de UNA temporada: lo que costó la parcela entre su siembra y su cosecha, entre lo cosechado en esas
// fechas (o lo ligado a esa siembra) más los ajustes de esas fechas. La pantalla de Cosechas juntaba todas las temporadas.
//   costoEntre(desde, hasta, siembra) → lo que costó esa temporada (lo pone quien llama: el reporte de esa siembra, para que Cosechas y
//   Variedades digan el mismo costo por kilo; 24 dic: uno iba por fechas y el otro por ciclo).
export function cosechaPorTemporada({ cosecha, siembras = [], parcelaId, costoEntre, hoy }) {
  return (siembras || []).filter(s => s.parcelaId === parcelaId && s.estado !== "cancelada" && s.fechaSiembra).map(s => {
    const { ini, fin } = rangoDeSiembra(s), hasta = fin < hoy ? fin : hoy, { cantidad, semilla } = cosechadoDe(cosecha, s, siembras);
    const costo = costoEntre(ini, hasta, s) || 0, queda = cantidad - semilla;   // lo apartado como semilla ya no carga su costo
    return { id: s.id, cultivo: s.cultivoNombre || "", variedad: s.variedadNombre || "", desde: ini, hasta: s.fechaCosechaReal || s.fechaCosechaEstimada || "", cerrada: !!s.fechaCosechaReal,
      costo, cantidad, costoPorUnidad: queda > 0 ? Math.round(costo / queda * 100) / 100 : null };
  }).sort((a, b) => b.desde.localeCompare(a.desde));
}

// LO COSECHADO DE UNA PARCELA Y LO QUE TODAVÍA HAY (24 dic). Lo que salió por la báscula ya no está: Cosechas decía «vendido 0» con el chile
// ya entregado. Se resta sólo si se puede convertir (kilos o toneladas); si lo cosechado se anota en cajas, se dice cuántos kilos salieron.
// Si salió más de lo anotado no hay «menos tantos»: falta anotar cosecha (`porAnotar`). El rendimiento y el costo por unidad son de la
// última temporada con cosecha: sumar dos temporadas entre las mismas hectáreas daba el doble.
export function inventarioDeCosecha({ cosecha, parcelaId, hectareas = 0, ingresos = [], salidas = [], envios = [], temporadas = [], costoTotal = 0 }) {
  const num = (v) => parseFloat(v) || 0, r3 = (x) => Math.round(x * 1000) / 1000, suma = (l) => r3(l.reduce((a, b) => a + num(b), 0));
  const total = totalCosecha(cosecha), unidad = cosecha?.unidad || "kg", porKilo = /^(kg|kilos?|kilogramos?)$/i.test(unidad) ? 1 : /^t(on(eladas?|s)?)?$/i.test(unidad) ? 0.001 : 0;
  const kg = suma(salidas.filter(s => s.parcelaId === parcelaId).map(s => s.neto)), porBascula = r3(kg * porKilo);
  const vendido = r3(suma(delRancho(ingresos).filter(g => g.parcelaId === parcelaId && (g.categoria === "venta_cosecha" || g.cosechaCantidad)).map(g => g.cosechaCantidad)) + porBascula);
  const usadoSemilla = suma((cosecha?.usosSemilla || []).filter(u => u && !u.cancelado).map(u => u.cantidad)), enviadoBodega = suma(envios.filter(e => e.parcelaId === parcelaId).map(e => e.cantidad)), queda = r3(total - vendido - usadoSemilla - enviadoBodega);
  const vigente = temporadas.find(t => t.cantidad > 0) || null, cuanto = vigente ? vigente.cantidad : total;
  return { total, unidad, porHa: hectareas > 0 ? cuanto / hectareas : 0, costoPorUnidad: vigente ? vigente.costoPorUnidad : total > cuantaSemilla(cosecha) ? costoTotal / (total - cuantaSemilla(cosecha)) : 0, temporadaVigente: vigente,
    vendido, porBascula, kgSinConvertir: porKilo ? 0 : kg, usadoSemilla, enviadoBodega, disponible: Math.max(0, queda), porAnotar: Math.max(0, r3(-queda)), enOtraUnidad: cosecha ? enOtraUnidad(cosecha) : [] };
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
