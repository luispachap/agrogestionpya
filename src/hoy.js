// HOY EN EL RANCHO, EN UNA PANTALLA (para Dirección). No calcula nada nuevo ni decide nada: JUNTA lo que hoy ya se
// registró —quién checó, en qué se trabajó, qué se gastó, qué se vendió, qué se aplicó y qué incidencias hay— y lo
// dice tal cual. Lo que no se registró no es un cero: es «no hay nada registrado hoy». De quien no checó no se dice
// «no vino»: se dice «sin registro de entrada».
import { resumenDelDia } from "./checador.js";
import { vivos, sumarDinero } from "./calculos.js";

const nombreDe = (lista, id) => (lista || []).find(x => x.id === id)?.nombre || "";

export function hoyEnElRancho({ eventos = [], trabajadores = [], encargados = [], actividades = [], parcelas = [], egresos = [], ingresos = [], incidencias = [], aplicaciones = [], hoy, ahora } = {}) {
  const dia = resumenDelDia(eventos, trabajadores, { fecha: hoy, hoy, ahora });
  const checaron = new Set(dia.jornadas.map(j => j.trabajadorId));
  const deHoy = (actividades || []).filter(a => a && a.fecha === hoy && !a.cancelado && a.estado !== "rechazado");
  const grupos = new Map();
  const conActividad = new Set();
  for (const a of deHoy) {
    const quien = a.trabajadorId || a.registradoPor?.id || null;
    if (quien) conActividad.add(quien);
    const k = `${a.parcelaId || ""}|${a.tipo || a.actividad || ""}`;
    const g = grupos.get(k) || { parcelaId: a.parcelaId || null, parcela: nombreDe(parcelas, a.parcelaId) || (a.parcelaId ? "Parcela que no está en este aparato" : "Sin parcela"), actividad: a.tipo || a.actividad || "Sin decir", personas: new Set(), registros: 0 };
    if (quien) g.personas.add(quien); g.registros++; grupos.set(k, g);
  }
  const trabajos = [...grupos.values()].map(g => ({ parcelaId: g.parcelaId, parcela: g.parcela, actividad: g.actividad, personas: g.personas.size, registros: g.registros }))
    .sort((a, b) => b.personas - a.personas || a.parcela.localeCompare(b.parcela));
  const dinero = (lista) => { const l = vivos(lista).filter(x => x.fecha === hoy); return { cuantos: l.length, total: sumarDinero(l.map(x => x.monto || 0)), lista: l.map(x => ({ id: x.id, concepto: x.concepto || x.categoria || "", monto: x.monto || 0 })).sort((a, b) => b.monto - a.monto) }; };
  const apl = (aplicaciones || []).filter(a => a && a.fecha === hoy && !a.cancelado);
  const inc = (incidencias || []).filter(i => i && !i.cancelado && (i.fecha === hoy || i.estado === "pendiente"));
  const gente = [...trabajadores, ...encargados];
  return {
    gente: {
      adentro: dia.adentro.length, salieron: dia.salieron.length, porRevisar: dia.porRevisar.length, checaron: checaron.size,
      sinChecarConActividad: [...conActividad].filter(id => !checaron.has(id)).length,
      sinRegistro: dia.sinLlegar.filter(t => !conActividad.has(t.id)).length,
    },
    trabajos,
    gastos: dinero(egresos), ventas: dinero(ingresos),
    aplicaciones: apl.map(a => ({ id: a.id, parcela: nombreDe(parcelas, a.parcelaId) || "Sin parcela", productos: (a.productos || []).map(p => p.nombre).filter(Boolean) })),
    incidencias: { deHoy: inc.filter(i => i.fecha === hoy).length, pendientes: inc.filter(i => i.estado === "pendiente").map(i => ({ id: i.id, dice: i.desc || i.descripcion || i.tipo || "", prioridad: i.prioridad || "", quien: nombreDe(gente, i.trabajadorId), fecha: i.fecha || "" })) },
    hayAlgo: checaron.size + deHoy.length + apl.length > 0,
  };
}
