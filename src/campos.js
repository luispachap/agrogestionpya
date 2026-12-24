// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  QUIÉN CAMBIÓ QUÉ DATO, Y CUÁNDO (24 dic, lo encontró la revisión antes de publicar).
//
//  Un registro se guarda entero. Si dos teléfonos tocaban el mismo —uno corregía el monto de una deuda y el otro, que todavía no lo
//  bajaba, le anotaba un abono— ganaba el último completo: el monto corregido regresaba al de antes sin que nadie lo dijera, o la deuda
//  soltaba a su gasto y contaba como dinero que había entrado.
//
//  En lo de dinero, cada registro lleva anotado cuándo se cambió cada dato (`_campos`: { monto: "2026-12-24T…" }); sólo de los que
//  cambiaron. Al juntar dos versiones, cada dato es el último que alguien dijo de ÉL. Lo que nadie ha cambiado no lleva nada, y lo
//  guardado por una versión de antes de la app se junta como siempre: gana la más nueva.
//  Los abonos y lo cancelado no van aquí: tienen su propia manera de unirse (`unirAbonos`, `unirCancelado`, calculos.js).
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
export const CON_SUS_CAMPOS = new Set(["ingresos", "egresos", "prestamos", "cajachica", "aplicaciones", "creditos"]);
const APARTE = new Set(["id", "cancelado", "motivoCancelacion", "canceladoPor", "canceladoEn", "historialCancelacion"]), DE_CREDITO = new Set(["abonos", "estado"]);
const vacio = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length), enOrden = (v) => (Array.isArray(v) ? v.map(enOrden) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, enOrden(v[k])])) : v);
const igual = (a, b) => a === b || (vacio(a) && vacio(b)) || (!!a && !!b && typeof a === "object" && typeof b === "object" && JSON.stringify(enOrden(a)) === JSON.stringify(enOrden(b)));

// `antes`: lo que el teléfono tenía. `item`: lo que se va a guardar. `hora`: cuándo lo tocó la persona.
export function conSusCampos(tabla, antes, item, hora) {
  if (!antes || !antes.id || !item || !CON_SUS_CAMPOS.has(tabla)) return item;
  const cambio = [...new Set([...Object.keys(antes), ...Object.keys(item)])].filter(k => k[0] !== "_" && !APARTE.has(k) && !(tabla === "creditos" && DE_CREDITO.has(k)) && !igual(antes[k], item[k]));
  return cambio.length ? { ...item, _campos: { ...(antes._campos || {}), ...(item._campos || {}), ...Object.fromEntries(cambio.map(k => [k, hora])) } } : item;
}
// Lo de `gana`, con cada dato que en `otro` se cambió después.
export function unirCampos(gana, otro) {
  const g = gana?._campos || {}, nuevos = Object.entries(otro?._campos || {}).filter(([k, t]) => t > (g[k] || "")); if (!nuevos.length) return gana;
  const sale = { ...gana, _campos: { ...g, ...Object.fromEntries(nuevos) } }; for (const [k] of nuevos) if (otro[k] === undefined) delete sale[k]; else sale[k] = otro[k];
  return sale;
}
// ¿A `a` le falta un cambio que `b` sí trae?
export const leFaltanCampos = (a, b) => Object.entries(b?._campos || {}).some(([k, t]) => t > (a?._campos?.[k] || ""));
