// La parte de los fallos que toca el aparato y la red: guardarlos aquí, y mandarlos cuando haya cuenta y señal.
// Regla de esta pieza: NUNCA truena y nunca estorba. Si no se puede anotar o mandar un fallo, no pasa nada —
// anotar que falló anotar un fallo es cómo se hace un ciclo.
import { supabase, supabaseListo, LLAVES } from "./supabase.js";
import { fichaDeFallo, anotar, porMandar, renglonDe, marcarMandados } from "./fallos.js";

let contexto = { pagina: "", perfil: "" };
let mandando = false;
let vigilando = false;

// La pantalla y el perfil del momento: la app lo va diciendo; no lleva quién es la persona.
export function contextoDeFallos(c) { contexto = { ...contexto, ...c }; }

const leer = () => { try { const l = JSON.parse(localStorage.getItem(LLAVES.fallos) || "[]"); return Array.isArray(l) ? l : []; } catch { return []; } };
const guardar = (l) => { try { localStorage.setItem(LLAVES.fallos, JSON.stringify(l)); } catch { /* sin espacio: se pierde la ficha, no la captura */ } };

// La versión es el nombre del archivo principal que sirvió el sitio (lleva la huella de su contenido).
export function versionDeLaApp() {
  try {
    const s = [...document.querySelectorAll("script[src]")].map(x => x.getAttribute("src")).find(x => /assets\/index-/.test(x || ""));
    return s ? s.replace(/^.*assets\//, "").replace(/\.js.*$/, "") : "desarrollo";
  } catch { return ""; }
}
const aparato = () => { try { return `${navigator.userAgent} · ${window.innerWidth}x${window.innerHeight}${navigator.onLine ? "" : " · sin señal"}`; } catch { return ""; } };

// Ruido que no es un fallo de la app: extensiones del navegador, el aviso de ResizeObserver, una descarga cortada.
const esRuido = (texto) => /ResizeObserver loop|chrome-extension:|moz-extension:|Script error\.?$|Load failed|Failed to fetch|NetworkError|AbortError|The operation was aborted/i.test(String(texto || ""));

export function registrarFallo(clase, error, donde = "") {
  try {
    const texto = error && typeof error === "object" ? (error.message || error.reason || "") : String(error ?? "");
    if (clase !== "base" && clase !== "ocupado" && esRuido(texto)) return null;
    const ficha = fichaDeFallo({ clase, error, donde, pagina: contexto.pagina, perfil: contexto.perfil, version: versionDeLaApp(), aparato: aparato() });
    guardar(anotar(leer(), ficha));
    return ficha;
  } catch { return null; }
}

export const fallosDeEsteAparato = () => leer();

// Manda lo pendiente. Devuelve cuántas fichas subieron. Sin cuenta o sin señal, espera a la siguiente vuelta.
export async function mandarFallos() {
  if (!supabaseListo || mandando) return 0;
  mandando = true;
  try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return 0;
    const pend = porMandar(leer()).slice(0, 20);
    if (!pend.length) return 0;
    const { data } = await supabase.auth.getSession();
    if (!data?.session) return 0;
    const renglones = pend.map(f => renglonDe(f, crypto.randomUUID()));
    const { error } = await supabase.from("fallos").insert(renglones);
    if (error) return 0;
    guardar(marcarMandados(leer(), new Set(pend.map(f => f.huella + "|" + f.version))));
    return renglones.length;
  } catch { return 0; } finally { mandando = false; }
}

// Lo que nadie atrapó: errores del programa y promesas que fallaron sin que nadie las esperara.
export function vigilarFallos() {
  if (vigilando || typeof window === "undefined") return;
  vigilando = true;
  window.addEventListener("error", (e) => { if (e && (e.error || e.message)) registrarFallo("codigo", e.error || e.message, e.filename ? String(e.filename).replace(/^.*\//, "").replace(/[?#].*$/, "") : ""); });
  window.addEventListener("unhandledrejection", (e) => { registrarFallo("promesa", e && e.reason); });
}

// Para la pantalla del administrador: los últimos que llegaron a la base.
export async function leerFallos(limite = 300) {
  if (!supabaseListo) return { ok: false, filas: [] };
  try {
    const { data, error } = await supabase.from("fallos").select("*").order("recibido", { ascending: false }).limit(limite);
    return error ? { ok: false, filas: [], dice: error.message } : { ok: true, filas: data || [] };
  } catch { return { ok: false, filas: [] }; }
}
