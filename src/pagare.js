// ─────────────────────────────────────────────────────────────────────────────
//  AgroGestión — El pagaré de un préstamo (Migue, 22 dic: «y quizá hasta un pagaré para los que piden prestado»).
//
//  Puro: arma lo que dice el papel con lo que ya está registrado del préstamo y lo que la persona escribe al imprimirlo
//  (a la orden de quién, dónde se paga, cuándo vence). NO guarda nada, no mueve dinero y no cambia el préstamo: es un
//  papel para firmar. El importe es lo que se le entregó (o, si se pide, lo que falta por pagar hoy).
//
//  Lleva lo que la ley pide de un pagaré (art. 170 de la Ley General de Títulos y Operaciones de Crédito): la palabra
//  «pagaré» en el texto, la promesa incondicional de pagar una suma, a quién, cuándo y dónde se paga, cuándo y dónde se
//  firma, y la firma de quien lo suscribe. Sin fecha de vencimiento es «a la vista» (art. 171). No lleva intereses: si
//  el rancho los quisiera, los decide una persona, no la app. Lo del abono por semana va APARTE, abajo de la línea de
//  corte: dentro del pagaré lo volvería una promesa con condiciones.
// ─────────────────────────────────────────────────────────────────────────────
import { numeroALetras, fmt } from "./calculos.js";

const limpio = (s) => String(s ?? "").trim().replace(/\s+/g, " ");
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const fechaEnPalabras = (f) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(f || "")); return m ? `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}` : ""; };

// `importe`: "entregado" (lo que se le dio) o "saldo" (lo que falta hoy). `vence` vacío = a la vista.
// CON QUÉ EMPIEZA EL PAPEL (Migue, 23 dic: «que el lugar y a quién se le debe se pongan en automático, y si se quiere
// cambiar se cambie»). Los nombres salen de los titulares de Socios, en el orden en que se registraron (el primero es el
// de siempre), más lo que se haya escrito a mano en este aparato (p. ej. la sociedad). El último titular usado se repite;
// un nombre escrito a mano queda de opción, pero no se vuelve el de siempre. El lugar empieza siempre en el habitual.
export const LUGAR_HABITUAL = "Palmira, Fresnillo, Zacatecas";
export function inicioDelPagare({ titulares = [], recordado = {} } = {}) {
  const alta = (t) => Number(/\d{13}/.exec(t.id || "")?.[0] || 0);
  const nombres = [...titulares].filter(t => t && !t.cancelado && limpio(t.nombre)).sort((a, b) => alta(a) - alta(b)).map(t => limpio(t.nombre));
  const usado = limpio(recordado.beneficiario), escritos = [...new Set([usado, ...(recordado.escritos || []).map(limpio)])].filter(n => n && !nombres.includes(n)).slice(0, 3);
  return { opciones: [...new Set([...nombres, ...escritos])], escritos, beneficiario: nombres.includes(usado) ? usado : nombres[0] || usado, lugar: LUGAR_HABITUAL };
}
export function pagareDe({ prestamo, persona, beneficiario, lugar, vence = "", domicilio = "", importe = "entregado", hoy } = {}) {
  if (!prestamo) return { ok: false, dice: "Falta decir de qué préstamo." };
  const monto = importe === "saldo" ? Math.max(0, Math.round(((Number(prestamo.monto) || 0) - (Number(prestamo.abonado) || 0)) * 100) / 100) : Number(prestamo.monto) || 0;
  if (!(monto > 0)) return { ok: false, dice: importe === "saldo" ? "Ese préstamo ya no debe nada: no hay de qué hacer un pagaré." : "Ese préstamo todavía no tiene dinero entregado: el pagaré se hace cuando se entrega." };
  if (!limpio(beneficiario)) return { ok: false, dice: "Falta decir a la orden de quién se paga (la persona o la razón social que prestó)." };
  if (!limpio(lugar)) return { ok: false, dice: "Falta el lugar donde se firma y se paga." };
  if (vence && !fechaEnPalabras(vence)) return { ok: false, dice: "La fecha de vencimiento no se entiende." };
  if (vence && hoy && vence < hoy) return { ok: false, dice: "La fecha de vencimiento ya pasó." };
  const nombre = limpio(persona?.nombreCompleto) || limpio(persona?.nombre);
  if (!nombre) return { ok: false, dice: "Falta el nombre de quien lo firma." };
  const avisos = [];
  if (!limpio(persona?.nombreCompleto)) avisos.push(`En la ficha de ${nombre} no está su nombre completo: el pagaré sale con «${nombre}». Ponlo en Fichas del personal o corrígelo a mano antes de que firme.`);
  const abono = Number(prestamo.autorizacion?.abonoSemanal) || Number(prestamo.abonoSemanal) || 0;
  return { ok: true, avisos, pagare: {
    numero: String(prestamo.id || "").slice(-6).toUpperCase(), monto, bueno: fmt(monto), letra: numeroALetras(monto),
    suscriptor: nombre, domicilio: limpio(domicilio), beneficiario: limpio(beneficiario), lugar: limpio(lugar),
    fecha: fechaEnPalabras(hoy), vence: vence ? `el día ${fechaEnPalabras(vence)}` : "a la vista",
    texto: `Debo y pagaré incondicionalmente por este pagaré a la orden de ${limpio(beneficiario)}, en ${limpio(lugar)}, ${vence ? `el día ${fechaEnPalabras(vence)}` : "a la vista"}, la cantidad de ${fmt(monto)} (${numeroALetras(monto)}), valor recibido a mi entera satisfacción.`,
    // Lo de control interno, fuera del pagaré.
    control: { prestamo: prestamo.id || "", entregado: Number(prestamo.monto) || 0, abonado: Number(prestamo.abonado) || 0, abonoSemanal: abono > 0 ? abono : null, motivo: limpio(prestamo.motivo) },
  } };
}
