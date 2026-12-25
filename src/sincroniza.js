// ════════════════════════════════════════════════════════════════════════
//  SINCRONIZA — mezclar lo del teléfono con lo de la nube
//
//  Salió de App.jsx para poder probarlo. Reglas:
//   · Sólo en la nube → se agrega.
//   · Sólo en el teléfono (aún sin subir) → se conserva.
//   · En los dos → gana el más reciente; en empate, lo local.
//   · Con LÁPIDA en la nube (alguien lo borró) → se quita del teléfono.
//     Antes no había lápidas: un teléfono con la copia vieja la volvía a
//     subir y lo borrado revivía.
//   · Si la nube trae una tabla VACÍA, lo local no se toca (precaución).
//   · Un crédito no se escoge: se UNE (los abonos de los dos lados), y si a la nube le faltaba algo se vuelve a subir.
//   · Lo de dinero que alguien canceló sigue cancelado aunque otro lo haya corregido después sin saberlo (`unirCancelado`), y si dos
//     personas le cambiaron datos distintos quedan los dos (`unirCampos`, campos.js).
// ════════════════════════════════════════════════════════════════════════
import { ganaAlSincronizar, UNIONES_DE_REGISTROS, volvioPorUnAbono, estaCancelado, enPlural } from "./calculos.js";
import { reactivado, POR_LA_OTRA } from "./deudas.js";

// Tablas donde dos versiones del mismo registro no se escogen: se UNEN, porque cada una puede traer algo que la otra
// no (los abonos de un crédito capturados en dos aparatos). `falta(a, b)` dice si a `a` le falta algo de `b`.
const UNIONES = UNIONES_DE_REGISTROS;

// Dos registros DISTINTOS con el mismo identificador (cada uno con su marca de nacimiento, `_nace`). La base ya no dejó
// que el de este teléfono pisara al de la nube (hoja 56); aquí se termina de resolver sin perder ninguno: el de la nube
// se queda con el identificador, y el de este teléfono se REUBICA con uno nuevo (anotando de cuál venía) y se sube.
const sonDistintos = (a, b) => !!(a && b && a._nace && b._nace && a._nace !== b._nace);
// El identificador nuevo sale del registro mismo (su marca de nacimiento), NO del azar: React puede llamar dos veces la
// función que mezcla (al rehacer un render con la máquina cargada), y con azar salían DOS reubicados del mismo gasto y
// los dos subían: un gasto duplicado. Así, mezclar dos veces lo mismo da el mismo identificador (7 dic,
// auditoria_identidad con la máquina cargada).
const huellaCorta = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36).padStart(7, "0").slice(-7); };
const otroIdentificador = (id, registro) => `${id}r${huellaCorta(`${id}|${registro?._nace || ""}`)}`;
// La deuda que volvió a contar porque le llegó un abono (`unirDeuda`) trae de regreso su gasto, si se había ido con ella.
function traerSuGasto(next, porSubir) {
  const vueltas = new Map((Array.isArray(next.creditos) ? next.creditos : []).map(c => [c.id, volvioPorUnAbono(c)]).filter(([, h]) => h)); if (!vueltas.size || !Array.isArray(next.egresos)) return;
  next.egresos = next.egresos.map(e => {
    const h = estaCancelado(e) && String(e.motivoCancelacion || "").startsWith(POR_LA_OTRA.creditos) && vueltas.get(e.creditoId); if (!h) return e;
    const r = reactivado(e, { quien: h.reactivadoPor, cuando: h.reactivadoEn }); porSubir.push({ tabla: "egresos", registro: r, union: true }); return r;
  });
}
// `pendiente(tabla, id)`: lo que este teléfono guardó y todavía no sube (en la cola o en camino). Vale lo de aquí: ya va para allá, y lo
// que se ve no se regresa a lo de antes mientras llega. De una deuda sí se toma el abono de otro.
export function mezclarConNube(local, nube, { nuevoId = otroIdentificador, pendiente = () => false } = {}) {
  const next = { ...(local || {}) };
  let quitados = 0;
  const porSubir = [], reubicados = [];
  for (const [tabla, filasNube] of Object.entries(nube || {})) {
    if (!Array.isArray(filasNube)) continue;          // _fallas, _topes
    if (filasNube.length === 0) continue;             // nube vacía: no tocar lo local
    const porId = {};
    for (const r of Array.isArray(next[tabla]) ? next[tabla] : []) if (r && r.id != null) porId[r.id] = r;
    for (const rn of filasNube) {
      if (!rn || rn.id == null) continue;
      if (rn._borrado) {                              // la lápida manda
        if (porId[rn.id]) { delete porId[rn.id]; quitados++; }
        continue;
      }
      const rl = porId[rn.id];
      if (sonDistintos(rl, rn)) {
        const movido = { ...rl, id: nuevoId(rl.id, rl), _reubicadoDe: rl.id };
        porId[rn.id] = rn; porId[movido.id] = movido;
        porSubir.push({ tabla, registro: movido }); reubicados.push({ tabla, de: rl.id, a: movido.id });
        continue;
      }
      const u = UNIONES[tabla];
      if (rl && pendiente(tabla, rn.id)) { if (u) porId[rn.id] = u.unir(rl, rn); continue; }
      if (rl && u) {
        const gana = ganaAlSincronizar(rl, rn);
        const unido = u.unir(gana, gana === rl ? rn : rl);
        porId[rn.id] = unido;
        // Si a la nube le falta algo que este aparato sí tiene, hay que volver a subir el registro ya unido.
        if (u.falta(rn, unido)) porSubir.push({ tabla, registro: unido, union: true });
        continue;
      }
      porId[rn.id] = rl ? ganaAlSincronizar(rl, rn) : rn;
    }
    next[tabla] = Object.values(porId);
  }
  traerSuGasto(next, porSubir);
  return { datos: next, quitados, porSubir, reubicados };
}

// ¿Toca volver a bajar los catálogos y registros de la nube? Antes sólo se bajaban al ENTRAR: lo que otro aparato
// capturaba después (el plan del día, una persona recién dada de alta, una aplicación) no llegaba hasta salir y volver
// a entrar. Ahora se vuelve a bajar cada cierto rato mientras la app está a la vista y con señal, y al regresar a ella.
export const CADA_CUANTO_BAJAR_MS = 5 * 60 * 1000;
export function tocaBajar({ ahora, ultima, visible = true, enLinea = true, cada = CADA_CUANTO_BAJAR_MS }) {
  if (!enLinea || !visible) return false;      // sin señal no hay de dónde; escondida, no gasta datos
  if (!ultima) return true;
  return ahora - ultima >= cada;
}

// LOS MENSAJES LLEGAN EN SEGUNDOS, no con la bajada de cada 5 minutos: con Mensajes abierto se pregunta cada 5 s; en
// cualquier otra pantalla, cada 30 s (para el contador de «sin leer» y la palomita de recibido). Escondida o sin
// señal no se pregunta. Y de lo que llega sólo cuenta lo que este teléfono no tenía o tenía más viejo.
export const MENSAJES_CADA_MS = { enMensajes: 5000, fuera: 30000 };
export function tocaBajarMensajes({ ahora, ultima, enMensajes = false, visible = true, enLinea = true }) {
  if (!enLinea || !visible) return false;
  return !ultima || ahora - ultima >= (enMensajes ? MENSAJES_CADA_MS.enMensajes : MENSAJES_CADA_MS.fuera);
}
export function mensajesQueFaltan(locales = [], llegados = []) {
  const tengo = new Map((locales || []).map(m => [m.id, m]));
  const sinHora = (m) => { const { _actualizado, ...resto } = m || {}; return JSON.stringify(resto, Object.keys(resto).sort()); };
  return (llegados || []).filter(f => {
    const l = tengo.get(f.id);
    if (!l) return !f._borrado;                              // lo que nunca tuve y ya está borrado no me hace falta
    if (!!f._borrado !== !!l._borrado) return true;
    if (sinHora(f) === sinHora(l)) return false;             // es el mismo: la última fila siempre vuelve a venir
    return String(f._actualizado || "") > String(l._actualizado || "");
  });
}

// ¿Falló por la RED (no hubo respuesta) o porque la base lo RECHAZÓ? Sin respuesta no es culpa del registro: con mala
// señal cinco intentos se queman en un minuto y el registro se apartaba hasta que alguien picara «reintentar». Una
// falla de red no gasta intentos: se vuelve a intentar sola. Un rechazo de la base (trae código) sí cuenta.
export function esFallaDeRed(e) {
  if (!e) return false;
  if (e.code || e.status || e.statusCode) return false;                       // la base contestó: es un rechazo
  const m = String(e.message || e || "").toLowerCase();
  return e.name === "TypeError" || e.name === "AbortError" || /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|timed out|err_|conexi/.test(m);
}
export const CADA_CUANTO_REINTENTAR_MS = 30 * 1000;

// CÓMO ESTÁ LA CUENTA DE ESTE TELÉFONO (25 dic). «lista»: hay cuenta y su entrada vale. «sin_respuesta»: la cuenta sigue en este teléfono pero no se alcanzó a renovar su entrada (mala señal al
// despertar); no falta nada, se reintenta sola. «ninguna»: aquí no hay cuenta, y eso sí se le pide a alguien.
export const comoEstaLaCuenta = ({ conSesion, guardada }) => (conSesion ? "lista" : guardada ? "sin_respuesta" : "ninguna");

// ¿Se intenta subir ahora? Subir sin cuenta ligada sólo sirve para que la
// base lo rechace y la app lo cuente como "falló": cinco rechazos y el
// registro se apartaba. Ahora, sin cuenta, la cola ESPERA sin gastar intentos.
export function planDeSubida({ nubeConfigurada, enLinea, hayCuenta, pendientes }) {
  const n = pendientes || 0;
  if (!nubeConfigurada) return { subir: false, motivo: "sin_nube", dice: "" };
  if (n === 0) return { subir: false, motivo: "nada", dice: "" };
  if (!enLinea) return { subir: false, motivo: "sin_senal", dice: enPlural(`${n} captura(s) esperando señal para subir.`) };
  if (!hayCuenta) {
    return {
      subir: false, motivo: "sin_cuenta",
      dice: enPlural(`${n} captura(s) guardada(s) en este teléfono SIN subir: ninguna cuenta está ligada aquí. [Sube sola|Suben solas] cuando un encargado entre con su cuenta.`),
    };
  }
  return { subir: true, motivo: "", dice: "" };
}

/* ──── El teléfono de campo ──── */
// Un encargado deja su cuenta ligada al teléfono para que su gente capture con
// PIN y lo capturado suba. Sólo encargados: dejar ligada una cuenta de
// superadministrador en un teléfono que pasa de mano en mano sería dejar la
// llave de todo el rancho en el campo.
export function puedeLigarTelefono(sesion) {
  return !!(sesion && sesion.cuenta && sesion.role === "encargado" && sesion.id);
}
export function vinculoDe(sesion, ahora = new Date().toISOString()) {
  return puedeLigarTelefono(sesion) ? { cuentaId: sesion.id, nombre: sesion.nombre || "", desde: ahora } : null;
}
// Con el teléfono ligado, la cuenta sirve para SUBIR, no para abrir pantallas:
// quien tome el teléfono no entra como el encargado sin su contraseña.
export function abrePantallasSola(vinculo) {
  return !vinculo;
}
