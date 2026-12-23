// ════════════════════════════════════════════════════════════════════════
//  LOS DÍAS DE DESCANSO OBLIGATORIO (Ley Federal del Trabajo, artículo 74)
//
//  Hasta el 23 dic 2026 la app no sabía que el 25 es Navidad: el viernes salía
//  como que no había venido nadie y a cada quien le faltaba un día de pago.
//
//  Se CALCULAN (nadie los captura cada año). Fuente: LFT, art. 74, texto vigente
//  a diciembre de 2026; la fracción VII es la del DOF del 30 de septiembre de 2024
//  (el 1 de octubre, cada seis años). La fracción IX es el día que fijen las leyes
//  electorales: aquí va sólo la elección federal ordinaria (primer domingo de
//  junio, cada tres años). Una elección local o extraordinaria no sale de aquí.
//
//  Este archivo es sólo el calendario: no escribe nada y no paga nada. Qué se hace
//  con ese día lo dice una persona (`diaFestivo.js`): que se descansó (art. 74: se
//  les paga igual) o que alguien trabajó (art. 75: su día y además el doble).
// ════════════════════════════════════════════════════════════════════════
const dos = (n) => String(n).padStart(2, "0");
const dia = (anio, mes, d) => `${anio}-${dos(mes)}-${dos(d)}`;
const queDiaEs = (anio, mes) => new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay();   // 0 = domingo
const lunes = (anio, mes, cual) => dia(anio, mes, 1 + ((8 - queDiaEs(anio, mes)) % 7) + 7 * (cual - 1));
const primerDomingo = (anio, mes) => dia(anio, mes, 1 + ((7 - queDiaEs(anio, mes)) % 7));

const YA = new Map();
export function festivosDe(anio) {
  const a = Number(anio); if (!Number.isInteger(a) || a < 2020 || a > 2100) return [];
  if (!YA.has(a)) YA.set(a, [
    { fecha: dia(a, 1, 1), nombre: "Año Nuevo" },
    { fecha: lunes(a, 2, 1), nombre: "Día de la Constitución" },
    { fecha: lunes(a, 3, 3), nombre: "Natalicio de Benito Juárez" },
    { fecha: dia(a, 5, 1), nombre: "Día del Trabajo" },
    ...((a - 2024) % 3 === 0 && a >= 2024 ? [{ fecha: primerDomingo(a, 6), nombre: "Elecciones federales" }] : []),
    { fecha: dia(a, 9, 16), nombre: "Día de la Independencia" },
    ...((a - 2024) % 6 === 0 && a >= 2024 ? [{ fecha: dia(a, 10, 1), nombre: "Cambio de gobierno federal" }] : []),
    { fecha: lunes(a, 11, 3), nombre: "Día de la Revolución" },
    { fecha: dia(a, 12, 25), nombre: "Navidad" },
  ]);
  return YA.get(a);
}
// El festivo de ese día, o null.
export const festivoEn = (fecha) => (/^\d{4}-\d{2}-\d{2}$/.test(String(fecha || "")) ? festivosDe(Number(String(fecha).slice(0, 4))).find(f => f.fecha === fecha) || null : null);
// Los festivos entre dos fechas (las dos incluidas), del más viejo al más nuevo.
export function festivosEntre(desde, hasta) {
  if (!desde || !hasta || hasta < desde) return [];
  const l = []; for (let a = Number(desde.slice(0, 4)); a <= Number(hasta.slice(0, 4)); a++) l.push(...festivosDe(a).filter(f => f.fecha >= desde && f.fecha <= hasta));
  return l;
}
