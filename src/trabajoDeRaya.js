// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  DÓNDE TRABAJÓ LO QUE LA RAYA NO DICE (Luis, 24 dic: «¿qué es lo que dice cuadrilla?»). Puro.
//
//  Hay renglones pagados que la hoja no dice en qué se trabajó ni dónde: una cuadrilla («CUADRILLA 9X350»: cuántos y a cuánto,
//  nada más), quien cobró sin tener sus días escritos, un «deshierbe» sin lugar. Eso cuenta en el costo del rancho pero no llega a
//  ningún cultivo. Aquí una persona lo DICE, y el costo se acomoda solo.
//
//   · Un hecho `trabajo_de_raya`: de quién, de qué día a qué día, qué hicieron y dónde (una parcela, un cultivo sin saber en qué
//     parcela, la bodega o general). No trae dinero y no cambia un peso: sólo dice a dónde va lo que ya se pagó.
//   · SÓLO llena lo que la hoja no dice. Un día que trae su lugar se queda con el suyo (aunque falte decir qué parcela es: eso se
//     contesta en «¿Qué parcela es cada lugar?»), y una actividad escrita también.
//   · Lo de una cuadrilla se lleva a su supervisor y su flete (`Cuadrilla X · flete`): son de lo mismo.
//   · Sin nombre (`nombre: ""`) es «los que cobraron sin días escritos» en esas fechas; lo dicho de alguien manda sobre eso.
//   · Vale lo último que se dijo. Cancelarlo lo regresa a como venía.
//  La cuenta la hace `costoDeLaRaya` (costoRaya.js), que recibe `trabajoDicho`.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { nuevoEvento, vigentes } from "./eventos.js";
import { sumarDinero } from "./calculos.js";
import { mismoCultivo, elMasPreciso } from "./cultivos.js";

export const T_TRABAJO_RAYA = "trabajo_de_raya";
export const DONDE_FUE = { parcela: "En una parcela", cultivo: "De un cultivo, sin saber en qué parcela", bodega: "En la bodega", general: "General del rancho" };
const limpio = (v) => String(v ?? "").trim().replace(/\s+/g, " "), llave = (v) => limpio(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const deQuien = (nombre) => llave(String(nombre ?? "").split("·")[0]), esAparte = (nombre) => /·/.test(String(nombre ?? "")), esDia = (f) => /^\d{4}-\d{2}-\d{2}$/.test(String(f || ""));

export function decirTrabajoDeRaya({ nombre = "", desde, hasta, actividad = "", donde, parcelaId = "", cultivo = "", quien, cuando, fecha, azar } = {}) {
  const no = (dice) => ({ ok: false, dice });
  if (!quien?.id) return no("Falta quién lo dice."); if (!esDia(desde) || !esDia(hasta) || desde > hasta) return no("Revisa las fechas: de qué día a qué día.");
  if (!DONDE_FUE[donde]) return no("Falta decir dónde fue."); if (donde === "parcela" && !parcelaId) return no("Falta decir en qué parcela."); if (donde === "cultivo" && !limpio(cultivo)) return no("Falta decir de qué cultivo.");
  return { ok: true, evento: nuevoEvento({ tipo: T_TRABAJO_RAYA, cuando, fecha, quien, azar, datos: { nombre: deQuien(nombre), escrito: limpio(nombre), desde, hasta, actividad: limpio(actividad), donde, parcelaId: donde === "parcela" ? parcelaId : "", cultivo: donde === "general" ? "" : limpio(cultivo) } }) };
}
export const trabajosDichos = (eventos = []) => vigentes(eventos).filter(e => e.tipo === T_TRABAJO_RAYA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id))).map(e => ({ id: e.id, ...e.datos, quien: e.quien?.nombre || "", cuando: e.cuando }));
// Lo que se dijo de ese renglón ese día. `sinDias`: la hoja no trae los días de esa persona.
export function trabajoDichoDe(dichos = [], nombre, fecha, sinDias = false) {
  const k = deQuien(nombre), son = dichos.filter(x => x.desde <= fecha && fecha <= x.hasta);
  return son.filter(x => x.nombre && x.nombre === k).at(-1) || (sinDias ? son.filter(x => !x.nombre).at(-1) : null) || null;
}
// A dónde lo manda, con la forma que usa el costo de la raya. El cultivo que la hoja sí escribió se respeta.
export function destinoDicho(x, escrito = "") {
  const es = mismoCultivo(escrito, x.cultivo), c = es ? elMasPreciso(x.cultivo, escrito) : escrito || x.cultivo;
  if (x.donde === "parcela" && escrito && x.cultivo && !es) return { parcelaId: null, cultivo: escrito };   // la hoja dice otro cultivo: ese día no fue ahí
  if (x.donde === "general" && escrito) return { parcelaId: null, cultivo: escrito };   // «general» es para lo que no dice nada: el día que trae su cultivo se queda con él
  if (x.donde === "parcela") return { parcelaId: x.parcelaId, ...(c ? { cultivo: c } : {}) }; if (x.donde === "cultivo") return { parcelaId: null, cultivo: c };
  return { parcelaId: null, esBodega: true, cultivoBodega: (x.donde === "bodega" && c) || "__general__", ...(x.donde === "general" || !c ? { _general: { que: x.donde === "bodega" ? "bodega" : "general" } } : {}) };
}
// Lo que la hoja escribió no era una actividad: ésa la pone quien lo dice.
export const SIN_ACTIVIDAD = new Set(["Cuadrilla", "Pago sin días escritos", "Trabajo"]);

/* ════════════ LO QUE FALTA POR DECIR ════════════ */
// Por quién y semana, de más dinero a menos. Lo pagado sin trabajar (vacaciones, incapacidad, festivo, aguinaldo) no se pregunta;
// lo que ya va a un cultivo aunque no diga parcela, tampoco. Los que cobraron sin días escritos la misma semana van juntos.
// Con `de` es sólo lo de esa persona o cuadrilla (aunque no traiga sus días); con `desde` y `hasta`, sólo lo de esos días.
export function porDecirTrabajo(actividades = [], { de = "", desde = "", hasta = "" } = {}) {
  const m = new Map(), aparte = new Map(), solo = deQuien(de);
  for (const a of actividades) {
    const r = a._deRaya; if (!r?.sinLugar || a.parcelaId || r.dicho) continue;
    const quien = deQuien(a.trabajadorNombre), semana = r.semana?.hasta || a.fecha; if ((solo && quien !== solo) || (desde && a.fecha < desde) || (hasta && a.fecha > hasta)) continue;
    if (esAparte(a.trabajadorNombre)) { const k = `${quien}|${semana}`; aparte.set(k, sumarDinero(aparte.get(k) || 0, a.costoTotal)); continue; }
    if (a.esBodega || a.cultivo) continue;
    const k = r.sinDias ? `|${semana}` : `${quien}|${semana}`; if (!m.has(k)) m.set(k, { clave: k, quien, nombre: r.sinDias ? "" : limpio(a.trabajadorNombre), semana: r.semana || { desde: a.fecha, hasta: a.fecha }, desde: a.fecha, hasta: a.fecha, dias: 0, monto: 0, escrito: [], personas: [], actividad: "", porque: r.porque || "" });
    const x = m.get(k); x.dias++; x.monto = sumarDinero(x.monto, a.costoTotal); if (a.fecha < x.desde) x.desde = a.fecha; if (a.fecha > x.hasta) x.hasta = a.fecha;
    if (r.escrito && !x.escrito.includes(r.escrito)) x.escrito.push(r.escrito); if (r.sinDias && !x.personas.includes(limpio(a.trabajadorNombre))) x.personas.push(limpio(a.trabajadorNombre)); if (!SIN_ACTIVIDAD.has(a.tipo)) x.actividad = x.actividad && x.actividad !== a.tipo ? "varias" : a.tipo;
  }
  return [...m.values()].map(x => ({ ...x, ...(x.nombre ? {} : { desde: x.semana.desde, hasta: x.semana.hasta }), aparte: x.nombre ? aparte.get(x.clave) || 0 : 0 })).sort((a, b) => b.monto - a.monto);
}
// Lo que más hizo la gente de la raya esa semana (Luis, 18 dic: «ponle lo que más se haya hecho esa semana»): sólo se PROPONE, con
// cuántos de sus días fueron. Cuenta lo que sí dice dónde fue. De quien ya dice QUÉ hizo («RIEGO»), sólo dónde se hizo eso.
export function loMasHechoEsaSemana(actividades = [], semana, actividad = "") {
  const m = new Map(); let de = 0;
  for (const a of actividades) {
    const r = a._deRaya; if (!r || r.ausencia || r.dicho || a.fecha < semana.desde || a.fecha > semana.hasta || SIN_ACTIVIDAD.has(a.tipo) || esAparte(a.trabajadorNombre) || (actividad && a.tipo !== actividad)) continue;
    const enBodega = a.esBodega && a.cultivoBodega && a.cultivoBodega !== "__general__"; if (!a.parcelaId && !enBodega) continue; de++;
    const cultivo = enBodega ? a.cultivoBodega : a.cultivo || "", k = `${a.tipo}|${a.parcelaId || ""}|${cultivo}`, x = m.get(k) || { actividad: a.tipo, donde: enBodega ? "bodega" : "parcela", parcelaId: a.parcelaId || "", cultivo, dias: 0 }; x.dias++; m.set(k, x);
  }
  const top = [...m.values()].sort((a, b) => b.dias - a.dias)[0]; return top ? { ...top, de } : null;
}
