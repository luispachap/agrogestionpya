// INSTALAR AGROGESTIÓN EN EL TELÉFONO (Luis, 8 dic: «ponerle un acceso directo no es instalarla»).
//
// En Android, Chrome ofrece dos cosas que se parecen: «Agregar a pantalla principal» (un acceso directo) e
// «Instalar aplicación» (una app de verdad: sale entre las aplicaciones, abre a pantalla completa, recibe avisos).
// La segunda se puede pedir desde un botón propio, pero SÓLO cuando el navegador avisa que se puede
// (`beforeinstallprompt`); aquí se guarda ese aviso para usarlo cuando la persona toque el botón.
// En iPhone no existe la instalación de un toque: Apple sólo deja «Agregar a inicio» desde Compartir, y eso ES
// instalarla (pantalla completa y avisos). Ahí el botón enseña los pasos.
//
// No se ofrece lo que no se puede: sin el aviso del navegador en Android no hay botón, e instalada no sale nada.

const ES_IPHONE = /iPhone|iPad|iPod/;

export function estaInstalada(g = globalThis) {
  const nav = g.navigator || {};
  return !!(g.matchMedia && g.matchMedia("(display-mode: standalone)").matches) || nav.standalone === true;
}

// Cómo se instala AQUÍ: `clase` = instalada · android (hay con qué pedirla) · iphone (se enseñan los pasos) · nada.
export function comoSeInstala(g = globalThis, { hayAviso = false } = {}) {
  if (estaInstalada(g)) return { clase: "instalada" };
  const ua = String((g.navigator || {}).userAgent || "");
  if (ES_IPHONE.test(ua)) return { clase: "iphone", pasos: PASOS_IPHONE };
  if (hayAviso) return { clase: "android" };
  return { clase: "nada" };
}

export const PASOS_IPHONE = [
  "Abre esta página en Safari (si la abriste desde WhatsApp u otra app, no deja instalar).",
  "Toca Compartir: el cuadro con una flecha hacia arriba, abajo en la pantalla.",
  "Baja en la lista y toca «Agregar a inicio».",
  "Toca «Agregar». AgroGestión queda con su icono, como cualquier aplicación.",
];

// Lo que se sabe del navegador vive fuera de la pantalla: el aviso llega una vez, casi siempre antes de pintar.
let aviso = null;
const oyentes = new Set();
const decir = () => oyentes.forEach((f) => { try { f(); } catch { /* una pantalla que ya no está */ } });

export function escucharInstalacion(g = globalThis) {
  if (!g.addEventListener) return;
  g.addEventListener("beforeinstallprompt", (e) => { try { e.preventDefault(); } catch { /* sin eso también sirve */ } aviso = e; decir(); });
  g.addEventListener("appinstalled", () => { aviso = null; decir(); });
}
export const hayAvisoDeInstalar = () => !!aviso;
export function alCambiarInstalacion(f) { oyentes.add(f); return () => oyentes.delete(f); }

// Pide la instalación. Devuelve "aceptada" · "rechazada" · "no_se_pudo". El aviso del navegador sirve una sola vez.
export async function pedirInstalacion() {
  const e = aviso; if (!e) return "no_se_pudo";
  try {
    await e.prompt();
    const r = await e.userChoice;
    aviso = null; decir();
    return r && r.outcome === "accepted" ? "aceptada" : "rechazada";
  } catch { return "no_se_pudo"; }
}

// LA BARRA DE ARRIBA, SÓLO INSTALADA (Luis, 8 dic: «la siento pelona de arriba»). Al instalarla se va la barra del
// navegador y arriba no queda nada. Esta barrita dice de qué app es, quién está dentro y si lo capturado ya subió.
// El estado se dice con lo que el aparato SABE: sin señal · cuántos por subir · al día. No inventa «sincronizado».
export const PERFIL_EN_LA_BARRA = { admin: "Administración", superadmin: "Administración", encargado: "Encargado", agronomo: "Agronomía", dueno: "Dirección", finanzas: "Finanzas", cuadrilla: "Cuadrilla", externo: "Externo" };
export function estadoEnLaBarra({ enLinea = true, porSubir = 0, noSubieron = 0 } = {}) {
  if (noSubieron > 0) return { tono: "mal", dice: noSubieron === 1 ? "1 no subió" : `${noSubieron} no subieron` };
  if (!enLinea) return { tono: "aviso", dice: porSubir > 0 ? `Sin señal · ${porSubir} por subir` : "Sin señal" };
  if (porSubir > 0) return { tono: "aviso", dice: `${porSubir} por subir` };
  return { tono: "bien", dice: "Al día" };
}
