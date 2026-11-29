// HAY UNA VERSIÓN NUEVA (Luis, 28 nov). La app toma la versión nueva al ABRIRSE; un teléfono que la deja abierta
// días enteros se queda con la vieja sin que nadie lo sepa. Aquí sólo se decide si lo que sirve el sitio es otra
// versión que la que está corriendo. Puro: no toca red (eso lo hace la pantalla).
//
// La versión es el nombre del archivo principal (`index-AbC123`), el mismo que anotan los fallos.

export const CADA_CUANTO_REVISAR_MS = 10 * 60 * 1000;
// Con una pregunta propia: el trabajador de servicio guarda lo que pasa por él, y la portada sólo debe guardarse
// junto con sus piezas (`public/sw.js`). Así esta consulta nunca queda guardada como si fuera la portada.
export const DONDE_PREGUNTAR = "/index.html?solo-version";

export function versionEn(html) {
  const m = /(?:src|href)="\/assets\/(index-[\w-]+)\.js"/.exec(String(html ?? ""));
  return m ? m[1] : "";
}

// Sólo se avisa cuando se SABE que es otra: en desarrollo, sin respuesta o con una portada que no se entiende, no.
export function hayVersionNueva(html, actual) {
  const nueva = versionEn(html);
  if (!nueva || !actual || actual === "desarrollo") return false;
  return nueva !== actual;
}

// ¿Toca preguntar? Con la app a la vista, con señal, y no más seguido que cada diez minutos.
export const tocaRevisarVersion = ({ ahora, ultima, visible, enLinea }) => !!visible && !!enLinea && (!ultima || ahora - ultima >= CADA_CUANTO_REVISAR_MS);
