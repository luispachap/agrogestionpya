// LOS FALLOS DE LA APP QUEDAN ANOTADOS (Luis, 28 nov: «que queden registrados para que los puedas solucionar»).
// Antes, cuando una pantalla tronaba o la base rechazaba un registro, sólo lo sabía el teléfono donde pasó.
// Aquí se arma la FICHA de cada fallo: qué pasó, en qué pantalla, con qué perfil y en qué versión. Puro: no toca
// red ni almacenamiento (eso es `fallosRed.js`).
//
// Lo que NO lleva una ficha: lo que la persona capturó. Ni el registro que no subió, ni nombres, ni importes.
// Sólo el mensaje del error (recortado y sin correos ni números largos), en qué tabla fue y el rastro del código.

export const CLASES = {
  pantalla: "Una pantalla tronó",
  codigo: "Error del programa",
  promesa: "Algo falló sin avisar",
  base: "La base rechazó un registro",
  ocupado: "Identificador ocupado",
};
export const TOPE_EN_EL_APARATO = 40;      // fichas distintas que guarda un teléfono
export const TOPE_DE_VECES = 999;

// Quita lo que no hace falta para arreglar y sí podría decir algo de alguien.
export function limpiar(texto, largo = 400) {
  let t = String(texto ?? "").replace(/\s+/g, " ").trim();
  t = t.replace(/Failing row contains.*$/i, "Failing row contains (…)");     // Postgres pega el renglón entero
  t = t.replace(/\(([^()]*)\)=\(([^()]*)\)/g, "($1)=(…)");                    // Key (id)=(valor)
  t = t.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "‹correo›");
  t = t.replace(/eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}/g, "‹llave›").replace(/sb_(secret|publishable)_[\w-]+/g, "‹llave›");
  t = t.replace(/\d{5,}/g, "#");
  return t.length > largo ? t.slice(0, largo - 1) + "…" : t;
}

// El rastro: los primeros renglones, sin la dirección completa del sitio (sólo archivo:renglón:columna).
export function rastroDe(pila, renglones = 8) {
  return String(pila ?? "").split("\n").map(r => r.trim()).filter(Boolean).slice(0, renglones)
    .map(r => r.replace(/https?:\/\/[^/\s)]+\//g, "").replace(/\?[^:)\s]*/g, ""))
    .map(r => limpiar(r, 160)).join("\n");   // el primer renglón repite el mensaje: se limpia igual
}

// Una huella corta: el mismo fallo, en cualquier teléfono, da la misma.
export function huellaDe(...partes) {
  let h = 5381;
  for (const c of partes.map(p => String(p ?? "")).join("|")) h = ((h * 33) ^ c.codePointAt(0)) >>> 0;
  return h.toString(36).padStart(7, "0");
}

// La función donde fue (el primer renglón del rastro), sin archivo, renglón ni columna: ésos cambian con cada versión.
const lugarDe = (pila) => {
  const r = String(pila ?? "").split("\n").map(x => x.trim()).find(x => /^at /.test(x) || /^[\w$.<>/]*@\S+:\d+/.test(x)) || "";
  const nombre = r.startsWith("at ") ? (r.includes(" (") ? r.slice(3, r.indexOf(" (")) : "") : r.split("@")[0];
  return /^(eval|<anonymous>|Object\.<anonymous>|new )?$/.test(nombre) ? "" : nombre.slice(0, 60);
};

// De cualquier cosa que se pueda atrapar (un Error, un rechazo de la base, un texto) sale una ficha.
export function fichaDeFallo({ clase, error, donde = "", pagina = "", perfil = "", version = "", aparato = "", cuando } = {}) {
  const c = CLASES[clase] ? clase : "codigo";
  const codigo = error && typeof error === "object" && error.code ? String(error.code).slice(0, 20) : "";
  const crudo = error && typeof error === "object" ? (error.message || error.reason || error.details || String(error)) : String(error ?? "");
  const mensaje = ((codigo ? `[${codigo}] ` : "") + limpiar(crudo)) || "(sin mensaje)";   // el código de la base (42501) no es un dato de nadie: se queda
  const pila = rastroDe(error && typeof error === "object" ? error.stack : "");
  const sitio = limpiar(donde, 80);
  return {
    clase: c, mensaje, pila, donde: sitio,
    pagina: String(pagina || "").slice(0, 40), perfil: String(perfil || "").slice(0, 20),
    version: String(version || "").slice(0, 40), aparato: limpiar(aparato, 120),
    huella: huellaDe(c, mensaje.replace(/#/g, ""), sitio, lugarDe(error && error.stack)),
    cuando: cuando || new Date().toISOString(), veces: 1, mandadas: 0,
  };
}

// Anotar en la lista del aparato: el mismo fallo en la misma versión no hace otro renglón, suma una vez más.
export function anotar(lista, ficha, tope = TOPE_EN_EL_APARATO) {
  const ya = (lista || []).findIndex(f => f.huella === ficha.huella && f.version === ficha.version);
  if (ya >= 0) {
    const f = lista[ya];
    const junto = { ...f, veces: Math.min(TOPE_DE_VECES, (f.veces || 1) + 1), ultima: ficha.cuando, pagina: ficha.pagina || f.pagina };
    return [...lista.slice(0, ya), junto, ...lista.slice(ya + 1)];
  }
  const nueva = [...(lista || []), ficha];
  // Si no cabe, se van primero las que ya se mandaron; lo que nadie ha visto se conserva.
  if (nueva.length <= tope) return nueva;
  const sobra = nueva.length - tope;
  const viejasMandadas = nueva.map((f, i) => ({ f, i })).filter(x => (x.f.mandadas || 0) >= (x.f.veces || 1)).slice(0, sobra).map(x => x.i);
  const quitar = new Set(viejasMandadas.length >= sobra ? viejasMandadas : [...viejasMandadas, ...nueva.map((_, i) => i).filter(i => !viejasMandadas.includes(i)).slice(0, sobra - viejasMandadas.length)]);
  return nueva.filter((_, i) => !quitar.has(i));
}

// Lo que falta mandar: fichas con veces que la base todavía no conoce.
export const porMandar = (lista) => (lista || []).filter(f => (f.veces || 1) > (f.mandadas || 0));

// El renglón que se manda: sólo las veces NUEVAS desde el último envío.
export function renglonDe(f, id) {
  return {
    id, clase: f.clase, mensaje: f.mensaje, pila: f.pila || "", donde: f.donde || "", pagina: f.pagina || "", perfil: f.perfil || "",
    version: f.version || "", aparato: f.aparato || "", huella: f.huella, veces: (f.veces || 1) - (f.mandadas || 0), cuando: f.ultima || f.cuando,
  };
}
export const marcarMandados = (lista, huellas) => (lista || []).map(f => (huellas.has(f.huella + "|" + f.version) ? { ...f, mandadas: f.veces || 1 } : f));

// Para leerlos: un renglón por fallo distinto, con cuántas veces, en cuántos aparatos, desde cuándo y hasta cuándo.
export function resumenDeFallos(filas) {
  const m = new Map();
  for (const f of filas || []) {
    const k = f.huella;
    const g = m.get(k) || { huella: k, clase: f.clase, mensaje: f.mensaje, pila: f.pila, donde: f.donde, veces: 0, cuentas: new Set(), paginas: new Set(), perfiles: new Set(), versiones: new Set(), primera: f.cuando, ultima: f.cuando };
    g.veces += Number(f.veces) || 1;
    if (f.cuenta) g.cuentas.add(f.cuenta);
    if (f.pagina) g.paginas.add(f.pagina);
    if (f.perfil) g.perfiles.add(f.perfil);
    if (f.version) g.versiones.add(f.version);
    if (f.cuando < g.primera) g.primera = f.cuando;
    if (f.cuando > g.ultima) { g.ultima = f.cuando; g.pila = f.pila || g.pila; }
    m.set(k, g);
  }
  return [...m.values()].map(g => ({ ...g, cuentas: g.cuentas.size, paginas: [...g.paginas], perfiles: [...g.perfiles], versiones: [...g.versiones] }))
    .sort((a, b) => (a.ultima < b.ultima ? 1 : a.ultima > b.ultima ? -1 : 0));
}
