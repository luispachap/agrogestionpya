// LO QUE HA TRABAJADO CADA PERSONA, de donde esté registrado (23 dic). La ficha del personal sólo leía lo capturado en la app: de
// gente con el año entero en las rayas decía «0 actividades · $0». Sale de la misma lista de los costos: lo de la app va por su
// ficha; lo de las rayas, por su nombre, cuando alguien ya dijo quién es (`persona_de_raya`). No guarda nada ni cambia un pago.
import { sumarDinero } from "./calculos.js";
import { llaveDeNombre, personasDeRayaLigadas } from "./costoRaya.js";
import { esSoloConsumo } from "./movimientos.js";
import { celdasDelDia } from "./cortes.js";
import { vigentes } from "./eventos.js";
import { ultimasActividades } from "./acomodoRaya.js";

// De quién es ese trabajo: lo de la app, por su ficha; lo de la raya, por su nombre si alguien ya dijo quién es.
const deQuien = (a, ligadas) => (a._deRaya ? ligadas.get(llaveDeNombre(a.trabajadorNombre))?.trabajadorId : a.registradoPor?.id || a.trabajadorId) || null;
// Con qué nombre se dice, el mismo en todos los reportes: el de su ficha si se sabe quién es, aunque la raya lo escriba de otro modo; si no, como está escrito.
// (24 dic: en el diseñador de reportes, por persona, la misma salía dos veces: la de la raya con su apellido y la de la app con su apodo.)
// Un nombre de la raya y una ficha que se llama igual: puede ser o no la misma. No se juntan solas, y se dice por qué salen dos.
export const FALTA_DECIR_QUIEN = " (raya, falta decir quién es)";
export const nombreEnLaRaya = (escrito, suyo, fichas) => suyo || (escrito && fichas?.has(llaveDeNombre(escrito)) ? `${escrito}${FALTA_DECIR_QUIEN}` : escrito || "");
export const nombresDeFichas = (gente = []) => new Set((gente || []).map(t => llaveDeNombre(t?.nombre)).filter(Boolean));
export function quienLoHizo({ trabajadores = [], encargados = [], cuadrillas = [], externos = [], eventos = [] } = {}) {
  const ligadas = personasDeRayaLigadas(eventos || []), ficha = new Map([...(cuadrillas || []), ...(externos || []), ...(encargados || []), ...(trabajadores || [])].filter(t => t?.id).map(t => [t.id, t.nombre])), fichas = nombresDeFichas([...(encargados || []), ...(trabajadores || [])]);
  return (a) => {
    if (a?.registradoPor?.tipo === "almacen") return "";
    return nombreEnLaRaya(a.trabajadorNombre || a.trabajador || a.registradoPor?.nombre || "", ficha.get(deQuien(a, ligadas)), a._deRaya ? fichas : null);
  };
}
const cuenta = (a) => !!a && !a.cancelado && a.estado !== "rechazado" && !esSoloConsumo(a);
// Lo que hizo UNA persona, lo más nuevo primero (su pantalla «Mis días»: decía «aún no tienes actividades» de quien estaba en la tabla
// del día toda la semana, porque sólo miraba lo que él mismo tecleó).
export function trabajosDe(id, { actividades = [], eventos = [] } = {}) {
  if (!id) return [];
  const ligadas = personasDeRayaLigadas(eventos);
  return (actividades || []).filter(a => cuenta(a) && !esPagoDeGrupo(a) && deQuien(a, ligadas) === id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}
// Lo de la tabla del día, junto por fecha: con un año de tablas, buscar cada día en todos los eventos no acababa.
const tablaPorDia = (eventos) => { const m = new Map(); for (const e of vigentes(eventos)) if (e.datos?.corte && e.fecha) { if (!m.has(e.fecha)) m.set(e.fecha, []); m.get(e.fecha).push(e); } return m; };
// El último día que se trabajó en cada parcela, de donde esté registrado (el aviso «sin actividad reciente»).
export function ultimoDiaPorParcela({ actividades = [], eventos = [] } = {}) {
  const m = new Map(), pon = (id, f) => { if (id && f && (!m.has(id) || f > m.get(id))) m.set(id, f); };
  for (const a of actividades || []) if (cuenta(a)) pon(a.parcelaId, a.fecha);
  // Lo pintado en la tabla del día que todavía no tiene su entrada y su salida (lo pintado por error y borrado no cuenta).
  for (const [fecha, suyos] of tablaPorDia(eventos)) for (const c of celdasDelDia(suyos, { fecha }).values()) pon(c.valor?.parcelaId, fecha);
  return m;
}
// LO QUE ESTÁ EN LA TABLA DEL DÍA Y TODAVÍA NO TIENE HORAS, por parcela: qué día, en qué y cuántos son, lo más nuevo primero. Sin su entrada y su salida no
// hay costo y no sale en lo trabajado, pero la gente sí se puso ahí. Quien ese día ya tiene su trabajo contado sale por él; el día que trae la raya lo dice la raya.
// `conBodega`: también lo de la bodega y las máquinas, que no son de una parcela. `nombre(id)`: con él, además, quiénes son.
export function pintadoSinHoras({ actividades = [], eventos = [], conBodega = false, nombre = null } = {}) {
  const porDia = tablaPorDia(eventos), ya = new Set(), conRaya = new Set(), g = new Map();
  for (const a of actividades || []) if (porDia.has(a?.fecha) && cuenta(a)) { if (!a._deRaya) ya.add(`${a.fecha}|${a.registradoPor?.id || a.trabajadorId || ""}`); else if (!a._deRaya.sinDias) conRaya.add(a.fecha); }
  for (const [fecha, suyos] of porDia) if (!conRaya.has(fecha)) for (const [celda, c] of celdasDelDia(suyos, { fecha })) {
    const id = celda.split("|")[0], { parcelaId, bodega = "", actividad = "Sin decir" } = c.valor || {}; if (!c.valor || (!parcelaId && !conBodega) || ya.has(`${fecha}|${id}`)) continue;
    const k = `${fecha}|${parcelaId || `bodega:${bodega}`}|${actividad}`; if (!g.has(k)) g.set(k, { fecha, parcelaId, actividad, ...(parcelaId ? {} : { esBodega: !!bodega, cultivoBodega: bodega }), quienes: new Set() }); g.get(k).quienes.add(id);
  }
  return [...g.values()].map(({ quienes, ...x }) => ({ ...x, personas: quienes.size, ...(nombre ? { quienes: [...quienes].map(nombre).filter(Boolean) } : {}) })).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.personas - a.personas);
}
// LO ÚLTIMO QUE SE HIZO, de donde esté registrado y lo más nuevo primero: «Últimas actividades» del inicio y Personal → Actividades. Lo que ya cuenta
// (`ultimasActividades`) y lo que está en la tabla del día y todavía no tiene su entrada y su salida (`sinHoras`, sin costo), hasta el día `hasta`: lo pintado para mañana no se ha hecho.
// Unas vacaciones, un festivo, un pago sin días escritos o el aguinaldo cuestan (están en Movimientos y en los reportes), pero no son algo que se hizo.
const seHizo = (a) => !!a && !esSoloConsumo(a) && !a._ausencia && !a._deRaya?.sinDias && !/^aguinaldo$/i.test(a.tipo || "");
export function loHecho({ actividades = [], eventos = [], catalogo = new Map(), hasta = "", cuantas = 4, quien = null, nombre = null } = {}) {
  const pintado = pintadoSinHoras({ actividades, eventos, conBodega: true, nombre }).filter(x => !hasta || x.fecha <= hasta);
  const l = [...pintado.map(({ actividad, ...x }) => ({ ...x, id: `tab:${x.fecha}|${x.parcelaId || x.cultivoBodega}|${actividad}`, tipo: actividad, costoTotal: 0, sinHoras: true })), ...ultimasActividades(actividades.filter(seHizo), { catalogo, cuantas: Infinity, quien })];
  return l.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, cuantas);
}
// FUMIGAR O FERTILIZAR EN EL TRABAJO REGISTRADO, SIN DECIR CON QUÉ: la raya y la tabla del día traen el día, la parcela y quiénes, no el producto. Un renglón por día y
// parcela, lo más nuevo primero. El que ya tiene su aplicación registrada ese día en esa parcela no sale.
export const ES_APLICAR = /^(fumig|asperj|fertiliz|fertirrig|abonar|aplicar)/i;
export function aplicadoSinDecirConQue({ aplicaciones = [], hoy = "", ...registros } = {}) {
  const dichas = new Set((aplicaciones || []).filter(a => a?.fecha && !a.cancelado).map(a => `${a.fecha}|${a.parcelaId}`));
  return loHecho({ ...registros, hasta: hoy, cuantas: Infinity }).filter(x => x.parcelaId && ES_APLICAR.test(x.tipo) && !dichas.has(`${x.fecha}|${x.parcelaId}`));
}

// Lo que se le pagó a uno por su GRUPO («17X350», o un renglón de cincuenta mil pesos a nombre del responsable) es costo del rancho,
// pero no es lo que esa persona ganó ni un día suyo. Más de esto en un solo día no es el sueldo de una persona.
export const TOPE_DE_UN_DIA = 1500;
export const esPagoDeGrupo = (a) => !!a?._cuenta || (!!a?._deRaya && !a._deRaya.sinDias && Number(a.costoMO) > TOPE_DE_UN_DIA);

export function trabajoPorPersona({ actividades = [], eventos = [], desde = "", hasta = "" } = {}) {
  const ligadas = personasDeRayaLigadas(eventos), m = new Map();
  for (const a of actividades || []) {
    if (!a || a.cancelado || a.estado === "rechazado" || !(Number(a.costoMO) > 0) || esPagoDeGrupo(a) || (desde && a.fecha < desde) || (hasta && a.fecha > hasta)) continue;
    const id = deQuien(a, ligadas); if (!id) continue;
    const x = m.get(id) || { dias: new Set(), monto: 0, deRaya: false, primero: a.fecha, ultimo: a.fecha }; x.dias.add(a.fecha); if (a.fecha < x.primero) x.primero = a.fecha; if (a.fecha > x.ultimo) x.ultimo = a.fecha; x.monto = sumarDinero(x.monto, Number(a.costoMO)); if (a._deRaya) x.deRaya = true; m.set(id, x);
  }
  return new Map([...m].map(([id, x]) => [id, { ...x, dias: x.dias.size }]));
}
export const esCuadrilla = (nombre) => /^cuadrilla /i.test(String(nombre || "").trim());
// Los nombres de las rayas de los que nadie ha dicho quiénes son: sus días no salen en ninguna ficha. (Las cuadrillas no son personas.)
export function nombresSinDueno({ actividades = [], eventos = [] } = {}) {
  const ligadas = personasDeRayaLigadas(eventos), m = new Set();
  for (const a of actividades || []) if (a?._deRaya && Number(a.costoMO) > 0 && !esPagoDeGrupo(a) && !esCuadrilla(a.trabajadorNombre)) { const k = llaveDeNombre(a.trabajadorNombre); if (k && !ligadas.has(k)) m.add(k); }
  return [...m];
}
