// LA COPIA DE LO CAPTURADO (23 dic). Mientras el respaldo automático no esté puesto (docs/RESPALDO-AUTOMATICO.md), la única
// copia fuera de la nube es el archivo que alguien baja en Respaldo, y nada lo recordaba. Cada descarga deja un hecho (quién,
// cuándo y cuántos registros llevaba), y el inicio de la administración recuerda bajarla cuando hay algo nuevo y ya pasó una
// semana. Es sólo un recordatorio: no baja nada solo ni dice que la copia esté bien guardada.
import { nuevoEvento, vigentes } from "./eventos.js";
import { diaConNombre, diasEntre, fechaLocal } from "./calculos.js";

export const T_COPIA = "copia_descargada", CADA_DIAS = 7;

export function registrarCopia({ registros = 0, porSubir = 0, quien, cuando, fecha, azar }) {
  if (!quien?.id) return { ok: false, dice: "Falta quién la bajó." };
  return { ok: true, evento: nuevoEvento({ tipo: T_COPIA, cuando, fecha, quien, azar, datos: { registros, ...(porSubir ? { porSubir } : {}) } }) };
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const enPalabras = (f) => `${diaConNombre(f)} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
const desdeHace = (n) => (n === 0 ? "de hoy" : n === 1 ? "de ayer" : `de hace ${n} días`);
// Cuándo entró cada registro: los hechos dicen cuándo se capturaron; lo demás, cuándo se guardó la última vez.
const selloDe = (x) => (x && x.tipo !== T_COPIA && (x._actualizado || x.capturado)) || "";

export function estadoDeLaCopia(data = {}, { hoy, cada = CADA_DIAS } = {}) {
  const copias = vigentes(data.eventos || []).filter(e => e.tipo === T_COPIA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)));
  const u = copias[copias.length - 1] || null, corte = u?.cuando || "";
  let primero = "", nuevo = false;
  for (const l of Object.values(data)) if (Array.isArray(l)) for (const x of l) { const s = selloDe(x); if (!s) continue; if (!primero || s < primero) primero = s; if (s > corte) nuevo = true; }
  if (!u) {
    // Al arrancar no se pide: hasta que lo capturado ya lleve una semana.
    const lleva = primero ? diasEntre(fechaLocal(new Date(primero)), hoy) : 0;
    return { ultima: null, dias: null, toca: lleva >= cada, dice: "Todavía no se ha guardado ninguna copia de lo capturado." };
  }
  const dias = Math.max(0, diasEntre(u.fecha, hoy));
  return { ultima: { fecha: u.fecha, quien: u.quien?.nombre || "", registros: u.datos?.registros || 0 }, dias, toca: nuevo && dias >= cada, dice: `La última copia de lo capturado es ${desdeHace(dias)} (${enPalabras(u.fecha)}${u.quien?.nombre ? `, la bajó ${u.quien.nombre}` : ""}).` };
}
