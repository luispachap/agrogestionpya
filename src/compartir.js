// COMPARTIR CON AGROGESTIÓN (Luis, 6 dic: «le reenvío los mensajes yo mismo»). Desde WhatsApp o la galería, Compartir →
// AgroGestión: el trabajador de servicio (public/sw.js) apunta en el aparato lo que llegó y la app lo recoge con la sesión
// de la persona y lo lleva a «Papeles», uno por uno. Aquí sólo lo que se puede probar sin teléfono: qué de lo que llegó
// sirve, qué texto se queda como nota y hasta cuándo vale lo apuntado. Nada se registra solo: cada papel se revisa.

export const VIGENCIA_MS = 24 * 60 * 60 * 1000;   // lo compartido y nunca abierto se ofrece hasta un día después

// Lo que «Papeles» sabe leer: fotos, PDF y el XML de una factura.
export const sirveComoPapel = ({ nombre = "", tipo = "" } = {}) =>
  /^image\//i.test(tipo) || /pdf$/i.test(tipo) || /xml$/i.test(tipo) || /\.(jpe?g|png|webp|heic|pdf|xml)$/i.test(nombre);

// El texto que traía el mensaje («son unos muelles para la camioneta») se queda como la nota del papel. WhatsApp a veces
// manda el título y el texto repetidos, o una liga suelta: se juntan sin repetir y se recorta lo largo.
export function notaDeLoCompartido({ titulo = "", texto = "", liga = "" } = {}) {
  const partes = [];
  for (const t of [titulo, texto, liga].map(x => String(x || "").replace(/\s+/g, " ").trim()).filter(Boolean)) {
    if (partes.some(p => p.includes(t))) continue;
    for (let i = partes.length - 1; i >= 0; i--) if (t.includes(partes[i])) partes.splice(i, 1);
    partes.push(t);
  }
  const nota = partes.join(" · ");
  return nota.length > 500 ? `${nota.slice(0, 497)}…` : nota;
}

// Qué hacer con lo que llegó: los papeles que sirven, cuántos no, y la nota. Sin papeles pero con texto, el texto se
// manda a la conversación con AgroGestión (ahí se entiende lo dicho).
export function queLlego(meta, archivos = [], ahora = Date.now()) {
  if (!meta || !(ahora - (meta.cuando || 0) < VIGENCIA_MS)) return null;
  const papeles = archivos.filter(sirveComoPapel);
  const nota = notaDeLoCompartido(meta);
  if (!papeles.length && !nota) return null;
  return { papeles, noSirven: archivos.length - papeles.length, nota, destino: papeles.length ? "papeles" : "chat" };
}
