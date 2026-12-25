// QUÉ SE SABE DEL DÍA DE CADA PERSONA (23 dic), junto, para el Pase de lista, su aviso y Jornadas. Cada pantalla miraba una sola
// cosa: el Pase de lista sólo lo tecleado y las parcelas (de quien trabajó en la bodega decía «su día no está registrado» y ofrecía
// capturarlo otra vez) y Jornadas sólo las marcas (de veintidós personas con su día en la tabla o de vacaciones decía «sin marca» y ya).
// No guarda nada ni decide un pago: junta lo que ya está registrado.
//
//   ok              vino y se sabe en qué trabajó (tecleado, en la tabla, con su cuadrilla)
//   por-decir       checó y nadie ha dicho en qué trabajó: su día sí cuenta; se dice en la tabla
//   en-tabla        está en la tabla del día y le falta su entrada y su salida: su día todavía no cuenta
//   dicho           no trabajó y ya se dijo por qué (vacaciones, permiso, falta…)
//   sin-actividad   sólo está palomeado: falta decir en qué trabajó
//   falta           se marcó que no vino
//   vacio           no hay nada
// `raya`: lo que trae la raya de Excel (`costoRaya.actividades`). De quien ya se ligó, su día dice en qué trabajó, o que se le pagó sin trabajar; los nombres que
// nadie ha ligado van en `sinLigar`. (25 dic: la semana pasada, con su raya completa adentro, salía en blanco.)
import { celdasDelDia } from "./cortes.js";
import { presenciasDe } from "./checador.js";
import { ausenciasDe, CLASES_AUSENCIA } from "./pagos.js";
import { llaveDeNombre, personasDeRayaLigadas } from "./costoRaya.js";
import { esCuadrilla, esPagoDeGrupo } from "./porPersona.js";

const CLASE_EN_RAYA = { Vacaciones: "vacaciones", "Día festivo": "festivo", Permiso: "permiso" };   // lo demás (una incapacidad) es una ausencia justificada

export function diaDeCadaQuien({ asistencia = [], actividades = [], partes = [], eventos = [], raya = [], dias = [] } = {}) {
  const de = new Set(dias), palomeado = new Map(), checo = new Map(), conTrabajo = new Set(), dicho = new Map(), tabla = new Map(), k = (id, f) => `${id}|${f}`;
  for (const a of asistencia || []) if (a && de.has(a.fecha)) palomeado.set(k(a.trabajadorId, a.fecha), a);
  presenciasDe(eventos).forEach((ev, x) => { if (de.has(x.split("|")[1])) checo.set(x, ev); });
  for (const a of actividades || []) if (a && de.has(a.fecha) && a.registradoPor?.id && !a.cancelado && a.estado !== "rechazado") conTrabajo.add(k(a.registradoPor.id, a.fecha));
  for (const p of partes || []) if (de.has(p.fecha) && (p.parcelaId || p.bodega || p.vehiculoId || p.actividad)) conTrabajo.add(k(p.trabajadorId, p.fecha));
  const orden = [...dias].sort();
  if (orden.length) for (const e of ausenciasDe(eventos, { desde: orden[0], hasta: orden.at(-1) })) if (de.has(e.fecha)) dicho.set(k(e.datos?.trabajadorId, e.fecha), e.datos.clase);
  for (const f of dias) for (const [x, c] of celdasDelDia(eventos, { fecha: f })) if (c.valor) { const id = x.split("|")[0], y = tabla.get(k(id, f)) || []; y.push(c.valor); tabla.set(k(id, f), y); }
  const deRaya = new Map(), pagado = new Map(), sinLigar = new Map(), suyas = (raya || []).filter(a => a && de.has(a.fecha) && a._deRaya && !a._deRaya.sinDias), ligadas = suyas.length ? personasDeRayaLigadas(eventos) : new Map();
  for (const a of suyas) {
    const llave = llaveDeNombre(a.trabajadorNombre), id = ligadas.get(llave)?.trabajadorId, x = k(id, a.fecha);
    if (!id) { if (!esPagoDeGrupo(a) && !esCuadrilla(a.trabajadorNombre)) sinLigar.set(llave, a.trabajadorNombre); }
    else if (a._deRaya.ausencia) pagado.set(x, a._deRaya.ausencia); else { deRaya.set(x, [...(deRaya.get(x) || []), a]); conTrabajo.add(x); }
  }
  const estado = (id, f) => {
    const x = k(id, f), a = palomeado.get(x);
    if (checo.has(x) || a?.presente) return conTrabajo.has(x) ? "ok" : checo.has(x) ? "por-decir" : tabla.has(x) ? "en-tabla" : "sin-actividad";
    if (dicho.has(x)) return "dicho";
    if (deRaya.has(x)) return "ok";
    if (pagado.has(x)) return "dicho";
    if (tabla.has(x)) return "en-tabla";
    return a && a.presente === false ? "falta" : conTrabajo.has(x) ? "ok" : "vacio";
  };
  const claseDe = (x) => dicho.get(x) || (pagado.has(x) ? CLASE_EN_RAYA[pagado.get(x)] || "justificada" : null);
  return { estado, clase: (id, f) => claseDe(k(id, f)), nombreDeClase: (id, f) => CLASES_AUSENCIA[dicho.get(k(id, f))]?.nombre || pagado.get(k(id, f)) || "", enRaya: (id, f) => deRaya.get(k(id, f)) || [], sinLigar: [...sinLigar.values()], enLaTabla: (id, f) => tabla.get(k(id, f)) || [], palomeado: (id, f) => palomeado.get(k(id, f)) || null, checo: (id, f) => checo.get(k(id, f)) || null, clases: [...new Set([...dicho.keys(), ...pagado.keys()].map(claseDe))] };
}
// Los días palomeados de los que nadie ha dicho en qué trabajó: lo que cuenta el aviso y lo que se captura en Pase de lista.
export const diasSinDecir = (d, personas, dias) => (personas || []).flatMap(t => dias.filter(f => d.estado(t.id, f) === "sin-actividad").map(fecha => ({ t, fecha })));
