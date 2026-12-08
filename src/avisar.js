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

// PREGUNTAR Y PEDIR UN TEXTO, también dentro de la app (antes: confirm y prompt del navegador). Las dos ESPERAN la
// respuesta: `await preguntar("¿Eliminar?")` da true o false; `await pedirTexto("¿Por qué?", "")` da el texto o null si
// la persona se arrepintió — lo mismo que daban las ventanas, así que un motivo vacío sigue sin valer donde no valía.
// El cuadro lo pinta `<DialogosDeLaApp>`; si no hay quién lo pinte (o a los 10 minutos), cuenta como «no».
export const DIALOGO = "agro:dialogo";
function abrir(tipo, mensaje, defecto) {
  return new Promise((resolver) => {
    if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") { resolver(tipo === "prompt" ? null : false); return; }
    let listo = false, reloj = null;
    const detalle = { tipo, mensaje: String(mensaje ?? ""), defecto: String(defecto ?? ""), atendido: false, alResolver: null };
    detalle.responder = (valor) => {
      if (listo) return; listo = true; if (reloj) clearTimeout(reloj);
      resolver(tipo === "prompt" ? (valor === null || valor === undefined || valor === false ? null : String(valor)) : valor === true);
      if (detalle.alResolver) detalle.alResolver();
    };
    window.dispatchEvent(new CustomEvent(DIALOGO, { detail: detalle }));
    if (!detalle.atendido) detalle.responder(null);
    else if (!listo) reloj = setTimeout(() => detalle.responder(null), 10 * 60 * 1000);
  });
}
export const preguntar = (mensaje) => abrir("confirm", mensaje, "");
export const pedirTexto = (mensaje, defecto = "") => abrir("prompt", mensaje, defecto);
