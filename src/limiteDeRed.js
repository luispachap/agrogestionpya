// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  UNA SUBIDA NO ESPERA PARA SIEMPRE (24 dic).
//
//  Cuando la señal se cae a media petición, el teléfono puede quedarse esperando una respuesta que ya no va a llegar. Como lo de un mismo
//  registro sube en orden (src/enFila.js), lo que se guardó después de él se quedaba esperando también, y la barra decía «Al día».
//  A los 40 segundos se corta y cuenta como mala señal: pasa a la cola, se reintenta sola y la barra lo dice. Cortarla además asegura que
//  no llegue tarde, encima de lo que se dijo después.
//
//  Sólo para guardar o borrar un registro. Bajar datos, las fotos, restaurar un respaldo y leer papeles tienen su propio ritmo; y un envío
//  que pesa (muchos renglones juntos) tiene más tiempo, según su tamaño.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
export const TOPE_DE_SUBIDA_MS = 40000, LETRAS_POR_MS = 4;   // cuatro letras por milisegundo: unos 4 KB por segundo, señal muy mala
const esGuardar = (url, metodo) => (/\/rest\/v1\/(?!rpc\/)/.test(url) && ["POST", "PATCH"].includes(metodo)) || /\/rest\/v1\/rpc\/borrar_registro\b/.test(url);
export function conTope(pedir, tope = TOPE_DE_SUBIDA_MS) {
  return async (entrada, opciones = {}) => {
    const url = String(entrada?.url || entrada), metodo = String(opciones.method || entrada?.method || "GET").toUpperCase(); if (!esGuardar(url, metodo)) return pedir(entrada, opciones);
    const corte = new AbortController(), pesa = typeof opciones.body === "string" ? opciones.body.length : 0; let vencio = false;
    const reloj = setTimeout(() => { vencio = true; corte.abort(); }, tope + Math.round(pesa / LETRAS_POR_MS));
    if (opciones.signal?.aborted) corte.abort(); else opciones.signal?.addEventListener("abort", () => corte.abort(), { once: true });
    try { return await pedir(entrada, { ...opciones, signal: corte.signal }); } catch (e) { if (vencio) throw new TypeError("Failed to fetch: la nube no contestó a tiempo"); throw e; } finally { clearTimeout(reloj); }
  };
}
