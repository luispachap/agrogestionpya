// LO QUE LA APP TIENE QUE DECIR SE DICE EN LA PANTALLA, no en una ventana del navegador (Luis, lista del 8 dic). Una
// ventana del navegador detiene todo, tapa la pantalla, en el teléfono dice «app.agroselectos.com dice…» y, si la
// persona marca «no volver a mostrar», la app se queda muda. `avisar(texto)` lo enseña arriba, dentro de la app
// (`<AvisosDeLaApp>`), sin detener nada: se quita solo o con su ✕. Preguntar («¿seguro?») y pedir un motivo siguen
// siendo ventanas mientras no se cambien una por una: ésas sí necesitan la respuesta antes de seguir.
export const AVISO = "agro:aviso";
// Cuánto dura a la vista: lo que se tarda en leerlo, entre 5 y 12 segundos. Una explicación larga (más de 200 letras)
// no se quita sola: se queda hasta que la persona toca su ✕.
export const LARGO = 200, HASTA_QUE_LO_QUITEN = 10 * 60 * 1000;
export const duracionDe = (texto) => { const n = String(texto || "").length; return n > LARGO ? HASTA_QUE_LO_QUITEN : Math.max(5000, Math.min(12000, n * 70)); };
export function avisar(texto) {
  const dice = String(texto ?? "").trim();
  if (!dice) return;
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  window.dispatchEvent(new CustomEvent(AVISO, { detail: dice }));
}
// La pila que se enseña: lo mismo dicho dos veces seguidas es un aviso (con su hora nueva), y no más de tres a la vez.
export function agregarAviso(pila, dice, ahora, id) {
  const sin = pila.filter(a => a.dice !== dice);
  return [...sin, { id, dice, hasta: ahora + duracionDe(dice) }].slice(-3);
}
export const vigentesDe = (pila, ahora) => pila.filter(a => a.hasta > ahora);
