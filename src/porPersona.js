// LO QUE HA TRABAJADO CADA PERSONA, de donde esté registrado (23 dic). La ficha del personal sólo leía lo capturado en la app: de
// gente con el año entero en las rayas decía «0 actividades · $0». Sale de la misma lista de los costos: lo de la app va por su
// ficha; lo de las rayas, por su nombre, cuando alguien ya dijo quién es (`persona_de_raya`). No guarda nada ni cambia un pago.
import { sumarDinero } from "./calculos.js";
import { llaveDeNombre, personasDeRayaLigadas } from "./costoRaya.js";

// Lo que se le pagó a uno por su GRUPO («17X350», o un renglón de cincuenta mil pesos a nombre del responsable) es costo del rancho,
// pero no es lo que esa persona ganó ni un día suyo. Más de esto en un solo día no es el sueldo de una persona.
export const TOPE_DE_UN_DIA = 1500;
export const esPagoDeGrupo = (a) => !!a?._cuenta || (!!a?._deRaya && !a._deRaya.sinDias && Number(a.costoMO) > TOPE_DE_UN_DIA);

export function trabajoPorPersona({ actividades = [], eventos = [], desde = "", hasta = "" } = {}) {
  const ligadas = personasDeRayaLigadas(eventos), m = new Map();
  for (const a of actividades || []) {
    if (!a || a.cancelado || a.estado === "rechazado" || !(Number(a.costoMO) > 0) || esPagoDeGrupo(a) || (desde && a.fecha < desde) || (hasta && a.fecha > hasta)) continue;
    const id = a._deRaya ? ligadas.get(llaveDeNombre(a.trabajadorNombre))?.trabajadorId : a.registradoPor?.id || a.trabajadorId;
    if (!id) continue;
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
