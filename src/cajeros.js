// QUIÉN COBRA EN LA CAJA DE LA BODEGA (Luis, 16 dic). Una sola computadora, una sola caja y unas cinco personas que
// cobran. Cada quien tiene su PIN y cambia de persona en un toque, sin salir de la cuenta; cada ticket queda a nombre
// de quien lo cobró.
//
//   bod_cajero            una persona que cobra (nombre). No es un trabajador del rancho: le paga la bodega.
//   bod_cajero_cambio     darla de baja o volverla a activar, con su porqué. No se borra.
//   bod_cajero_pin        su PIN, guardado SÓLO como huella (PBKDF2 con su propio identificador). Lo pone la misma
//                         persona la primera vez; para cambiarlo pide el de antes.
//   bod_cajero_pin_borrar quien administra la bodega le quita el PIN a alguien que lo olvidó, con su porqué; la
//                         siguiente vez esa persona pone uno nuevo. Nadie sabe el PIN de nadie.
//
// El PIN sólo sirve en la computadora LIGADA como caja (la liga la cuenta de la bodega, y sólo vale para esa cuenta).
// Fuera de ahí no abre nada: nadie vende con su PIN desde su teléfono o su casa. Desligar cierra la sesión: para volver
// hace falta la contraseña de la cuenta.
//
// Un PIN de caja NO es la contraseña de un banco: dice quién está cobrando, en una máquina que ya abrió la cuenta de la
// bodega. Por eso basta una huella lenta y un freno a los intentos; la puerta de verdad es la cuenta.
import { nuevoEvento, vigentes } from "./eventos.js";
import { ventasDe } from "./bodega.js";
import { sumarDinero } from "./calculos.js";

export const T_CAJERO = "bod_cajero", T_CAJERO_CAMBIO = "bod_cajero_cambio", T_CAJERO_PIN = "bod_cajero_pin", T_CAJERO_PIN_BORRAR = "bod_cajero_pin_borrar";
export const MINUTOS_SIN_TOCAR = 15;      // después de esto, la caja vuelve a preguntar quién cobra
export const INTENTOS = 5, MINUTOS_BLOQUEO = 5;

const limpio = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const normal = (s) => limpio(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const orden = (a, b) => String(a.cuando || "").localeCompare(String(b.cuando || "")) || String(a.id).localeCompare(String(b.id));
const deTipo = (eventos, t) => vigentes(eventos).filter(e => e.tipo === t).sort(orden);

// El personal de la caja, con lo que se sabe de cada quien. Nunca trae la huella.
export function cajerosDe(eventos = []) {
  const m = new Map();
  for (const e of deTipo(eventos, T_CAJERO)) m.set(e.id, { id: e.id, nombre: limpio(e.datos?.nombre), activo: true, tienePin: false, alta: e.cuando, altaPor: e.quien?.nombre || "", pinDesde: "", baja: null });
  const hechos = [...deTipo(eventos, T_CAJERO_CAMBIO), ...deTipo(eventos, T_CAJERO_PIN), ...deTipo(eventos, T_CAJERO_PIN_BORRAR)].sort(orden);
  for (const e of hechos) {
    const c = m.get(e.datos?.cajeroId); if (!c) continue;
    if (e.tipo === T_CAJERO_CAMBIO) { c.activo = !!e.datos.activo; c.baja = c.activo ? null : { motivo: e.datos.motivo || "", quien: e.quien?.nombre || "", cuando: e.cuando }; }
    if (e.tipo === T_CAJERO_PIN) { c.tienePin = true; c.pinDesde = e.cuando; }
    if (e.tipo === T_CAJERO_PIN_BORRAR) { c.tienePin = false; c.pinDesde = ""; }
  }
  return [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
// La huella vigente de una persona (sólo para comprobar; nunca se enseña).
function huellaVigente(eventos, cajeroId) {
  let h = null;
  for (const e of [...deTipo(eventos, T_CAJERO_PIN), ...deTipo(eventos, T_CAJERO_PIN_BORRAR)].sort(orden)) {
    if (e.datos?.cajeroId !== cajeroId) continue;
    h = e.tipo === T_CAJERO_PIN ? e.datos.huella : null;
  }
  return h;
}

export function altaCajero({ eventos = [], nombre, quien, cuando, fecha, azar }) {
  const n = limpio(nombre);
  if (n.length < 2) return { ok: false, dice: "Falta el nombre." };
  if (cajerosDe(eventos).some(c => c.activo && normal(c.nombre) === normal(n))) return { ok: false, dice: `Ya hay alguien que se llama ${n}. Si son dos personas, ponle su apellido.` };
  return { ok: true, evento: nuevoEvento({ tipo: T_CAJERO, cuando, fecha, quien, azar, datos: { nombre: n } }) };
}
export function cambiarCajero({ eventos = [], cajeroId, activo, motivo = "", quien, cuando, fecha, azar }) {
  const c = cajerosDe(eventos).find(x => x.id === cajeroId);
  if (!c) return { ok: false, dice: "Esa persona ya no está." };
  if (c.activo === !!activo) return { ok: false, dice: activo ? "Ya está activa." : "Ya estaba dada de baja." };
  if (!activo && limpio(motivo).length < 3) return { ok: false, dice: "Falta por qué ya no cobra." };
  return { ok: true, evento: nuevoEvento({ tipo: T_CAJERO_CAMBIO, cuando, fecha, quien, azar, datos: { cajeroId, activo: !!activo, motivo: limpio(motivo) } }) };
}

// PBKDF2 con el identificador de la persona como sal: el mismo PIN en dos personas da huellas distintas.
export async function huellaDePin(cajeroId, pin) {
  const sub = globalThis.crypto?.subtle; if (!sub) return null;
  const llave = await sub.importKey("raw", new TextEncoder().encode(String(pin).trim()), "PBKDF2", false, ["deriveBits"]);
  const bits = await sub.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(`agroselectos|caja|${cajeroId}`), iterations: 100000 }, llave, 256);
  return Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, "0")).join("");
}
const esPin = (p) => /^\d{4,8}$/.test(String(p ?? "").trim());
// Seguidos o repetidos (1234, 0000, 4321) se adivinan solos.
export function pinFacil(p) {
  const s = String(p).trim(); if (/^(\d)\1+$/.test(s)) return true;
  const d = [...s].map(Number), sube = d.every((x, i) => i === 0 || x === (d[i - 1] + 1) % 10), baja = d.every((x, i) => i === 0 || x === (d[i - 1] + 9) % 10);
  return sube || baja;
}

// Poner o cambiar el PIN. La primera vez (o después de que se lo quitaron) lo pone la persona sin más; para cambiarlo
// pide el de antes.
export async function ponerPin({ eventos = [], cajeroId, pin, otraVez, anterior = "", quien, cuando, fecha, azar }) {
  const c = cajerosDe(eventos).find(x => x.id === cajeroId);
  if (!c || !c.activo) return { ok: false, dice: "Esa persona no está activa en la caja." };
  if (!esPin(pin)) return { ok: false, dice: "El PIN es de 4 a 8 números." };
  if (pinFacil(pin)) return { ok: false, dice: "Ese PIN se adivina solo (seguidos o repetidos). Escoge otro." };
  if (String(pin).trim() !== String(otraVez ?? "").trim()) return { ok: false, dice: "Los dos PIN no son iguales." };
  const antes = huellaVigente(eventos, cajeroId);
  if (antes && (await huellaDePin(cajeroId, anterior)) !== antes) return { ok: false, dice: "El PIN de antes no es ése." };
  const huella = await huellaDePin(cajeroId, pin);
  if (!huella) return { ok: false, dice: "Este navegador no puede guardar el PIN con seguridad." };
  return { ok: true, evento: nuevoEvento({ tipo: T_CAJERO_PIN, cuando, fecha, quien, azar, datos: { cajeroId, nombre: c.nombre, huella, cambio: !!antes } }) };
}
export function borrarPin({ eventos = [], cajeroId, motivo = "", quien, cuando, fecha, azar }) {
  const c = cajerosDe(eventos).find(x => x.id === cajeroId);
  if (!c) return { ok: false, dice: "Esa persona ya no está." };
  if (!c.tienePin) return { ok: false, dice: `${c.nombre} todavía no tiene PIN.` };
  if (limpio(motivo).length < 3) return { ok: false, dice: "Falta por qué se le quita el PIN." };
  return { ok: true, evento: nuevoEvento({ tipo: T_CAJERO_PIN_BORRAR, cuando, fecha, quien, azar, datos: { cajeroId, nombre: c.nombre, motivo: limpio(motivo) } }) };
}

// El freno a los intentos: cinco PIN mal seguidos detienen a esa persona cinco minutos (en este aparato).
export function bloqueadoHasta(fallas = [], ahora = Date.now()) {
  const recientes = fallas.filter(t => ahora - t < MINUTOS_BLOQUEO * 60000);
  return recientes.length >= INTENTOS ? Math.max(...recientes) + MINUTOS_BLOQUEO * 60000 : null;
}
export async function entrarComo({ eventos = [], cajeroId, pin, fallas = [], ahora = Date.now() }) {
  const c = cajerosDe(eventos).find(x => x.id === cajeroId);
  if (!c || !c.activo) return { ok: false, motivo: "no_esta", dice: "Esa persona no está activa en la caja." };
  if (!c.tienePin) return { ok: false, motivo: "sin_pin", cajero: c, dice: `${c.nombre} todavía no tiene PIN: que lo ponga.` };
  const hasta = bloqueadoHasta(fallas, ahora);
  if (hasta) return { ok: false, motivo: "bloqueado", dice: `Demasiados intentos. Espera ${Math.ceil((hasta - ahora) / 60000)} min.` };
  if ((await huellaDePin(cajeroId, pin)) !== huellaVigente(eventos, cajeroId)) return { ok: false, motivo: "incorrecto", dice: "Ese no es tu PIN." };
  return { ok: true, cajero: { id: c.id, nombre: c.nombre } };
}

// La computadora ligada como caja: vale sólo para la cuenta que la ligó.
export const cajaLigada = (registro, session) => !!(registro && session && registro.cuenta === session.id);
export const ligarCaja = (session, cuando) => ({ cuenta: session.id, nombre: session.nombre || "", cuando });
// Quien cobraba sigue cobrando mientras se use la caja; tras 15 minutos sin tocar vuelve a preguntar.
export const sigueCobrando = (activo, ahora = Date.now(), minutos = MINUTOS_SIN_TOCAR) => !!(activo?.cajero && ahora - (activo.ultimo || 0) < minutos * 60000);
// La sesión con la que se firma lo que hace la caja: la persona que cobra, a cuenta de la cuenta de la bodega.
export const conCajero = (session, cajero) => (cajero ? { ...session, cajero } : session);

// El corte por persona: de referencia. La caja es una sola; esto dice quién cobró qué y quién canceló.
export function porCajero(eventos = [], fecha) {
  const m = new Map(), de = (q) => { const k = q?.id || "?"; if (!m.has(k)) m.set(k, { id: k, nombre: q?.nombre || "Sin nombre", tickets: 0, total: 0, efectivo: 0, canceladas: 0, cancelo: 0 }); return m.get(k); };
  for (const v of ventasDe(eventos, { desde: fecha, hasta: fecha })) {
    const x = de(v._evento?.quien);
    if (v.cancelada) { x.canceladas += 1; const c = v._evento?.cancelado?.por; if (c) de(c).cancelo += 1; continue; }
    x.tickets += 1; x.total = sumarDinero(x.total, v.total || 0); if (v.formaPago === "efectivo") x.efectivo = sumarDinero(x.efectivo, v.total || 0);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es"));
}
