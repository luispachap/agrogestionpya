// Por qué dirección se abrió la app. Mismo sitio, misma base y mismos permisos:
// pos.agroselectos.com sólo cambia con qué pantalla abre y cómo se llama al instalarla.
// Nunca da ni quita nada: quien no puede abrir el punto de venta sigue en su inicio.
export function puertaDe(hostname = "") {
  const h = String(hostname || "").toLowerCase();
  return h.startsWith("pos.") ? "pos" : null;
}

export function abreEn(puerta, pantallasDelPerfil = []) {
  return puerta === "pos" && pantallasDelPerfil.includes("pos") ? "pos" : null;
}
