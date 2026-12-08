// LOS REPORTES DE CAJA DE LA BODEGA DE AGUASCALIENTES (Luis, 7 dic). El punto de venta de la bodega manda cada día un
// PDF «Reporte de caja». Aquí se lee (es PDF con texto: gratis, sin IA) y se COMPRUEBA con su propia aritmética, para
// llevar el día a día de la bodega mientras se cambia de sistema y para tener a la vista dónde el sistema actual no
// cuadra consigo mismo (en los reportes del 6 y 7 de dic, y en el del 18 de mayo, la tarjeta de «Crédito» no coincide
// con el crédito del detalle). No acusa a nadie: dice qué cuenta no cuadra y por cuánto.
// Lo leído entra como un evento `corte_bodega` con lo que DECÍA el reporte, tal cual. No crea ventas, ingresos ni
// cuentas por cobrar: eso lo hará el punto de venta nuevo.
import { nuevoEvento, vigentes } from "./eventos.js";
import { sumarDinero } from "./calculos.js";

export const T_CORTE_BODEGA = "corte_bodega";
const sinAcentos = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const dinero = (s) => { const m = /(-?)\$\s?([\d,]+(?:\.\d+)?)/.exec(s); return m ? Number(m[2].replace(/,/g, "")) * (m[1] ? -1 : 1) : null; };
const dineros = (s) => [...String(s).matchAll(/-?\$\s?[\d,]+(?:\.\d+)?/g)].map(m => dinero(m[0]));

// Los renglones «Concepto ... $monto» de las tablas, y las tarjetas de arriba (títulos en un renglón, cifras en el siguiente).
const CONCEPTOS = {
  "fondo inicial": "fondoInicial", "ventas efectivo": "ventasEfectivo", "abonos efectivo": "abonosEfectivo", "entradas extra": "entradasExtra",
  "gastos / salidas": "gastos", "pagos proveedores efectivo": "pagosProveedoresEfectivo", "salidas extra": "salidasExtra",
  "efectivo esperado": "efectivoEsperado", "efectivo contado": "efectivoContado", "diferencia": "diferencia",
  "ventas transferencia": "ventasTransferencia", "abonos transferencia": "abonosTransferencia", "pagos proveedores transferencia": "pagosProveedoresTransferencia",
  "neto transferencia": "netoTransferencia", "pendiente de pago": "pendienteDePago", "credito": "creditoDetalle", "ajustes sin caja": "ajustesSinCaja",
  "ventas brutas": "ventasBrutas", "costo estimado": "costoEstimado", "utilidad propia": "utilidadPropia",
};
const TARJETAS = { "ventas brutas": "ventasBrutas", "efectivo esperado": "efectivoEsperadoTarjeta", "efectivo contado": "efectivoContadoTarjeta", "diferencia": "diferenciaTarjeta",
  "neto transferencia": "netoTransferenciaTarjeta", "credito": "creditoTarjeta", "tickets": "tickets", "cuentas por cobrar": "cuentasPorCobrar", "saldo proveedores": "saldoProveedores" };

export function esReporteDeCaja(renglones = []) { const t = sinAcentos(renglones.join(" ")); return t.includes("reporte de caja") && t.includes("cierre de caja") && t.includes("ventas brutas"); }

export function leerReporteDeCaja(renglones = []) {
  if (!esReporteDeCaja(renglones)) return { ok: false, dice: "No parece un reporte de caja del punto de venta de la bodega." };
  const r = {}, dudas = [];
  const p = /periodo:\s*(\d{4}-\d{2}-\d{2})\s*a\s*(\d{4}-\d{2}-\d{2})/i.exec(renglones.join(" "));
  if (!p) return { ok: false, dice: "El reporte no dice de qué día es." };
  r.desde = p[1]; r.hasta = p[2];
  for (let i = 0; i < renglones.length; i++) {
    const l = String(renglones[i]), s = sinAcentos(l), cifras = dineros(l);
    // Tarjetas: un renglón sólo de títulos y el siguiente con las cifras (la de Tickets no lleva $).
    const titulos = Object.keys(TARJETAS).filter(t => s.includes(t));
    if (titulos.length >= 1 && !cifras.length && i + 1 < renglones.length && !/[a-záéíóúñ]/i.test(String(renglones[i + 1]))) {
      const sig = String(renglones[i + 1]), valores = [...sig.matchAll(/-?\$\s?[\d,]+(?:\.\d+)?|\b\d+\b/g)].map(m => m[0]);
      const orden = titulos.map(t => ({ t, pos: s.indexOf(t) })).sort((a, b) => a.pos - b.pos);
      // «Efectivo esperado» contiene «diferencia»? no; pero «Neto transferencia» sí contiene «transferencia»: por eso se ordena por posición y se quita lo contenido.
      const limpios = orden.filter((x, k) => !orden.some((y, j) => j !== k && y.t.length > x.t.length && y.t.includes(x.t) && y.pos <= x.pos && x.pos < y.pos + y.t.length));
      if (valores.length === limpios.length) { limpios.forEach((x, k) => { const v = valores[k]; r[TARJETAS[x.t]] = v.includes("$") ? dinero(v) : Number(v); }); i++; continue; }
    }
    if (cifras.length === 1) {
      const conc = Object.keys(CONCEPTOS).sort((a, b) => b.length - a.length).find(c => s.startsWith(c));
      if (conc && r[CONCEPTOS[conc]] === undefined) r[CONCEPTOS[conc]] = cifras[0];
    }
  }
  for (const k of ["ventasBrutas", "ventasEfectivo", "creditoDetalle", "efectivoEsperado"]) if (r[k] === undefined) dudas.push(`No se encontró «${k}».`);
  return { ok: dudas.length === 0, dice: dudas[0] || "", reporte: r, dudas };
}

// Las cuentas que el reporte debería cumplir consigo mismo. Cada una: qué se esperaba, qué decía y la diferencia.
export function revisarReporte(r) {
  const n = (x) => Number(x) || 0, cuentas = [];
  const ve = (que, esperado, dice, explica) => { const dif = sumarDinero(dice, -esperado); cuentas.push({ que, esperado, dice, diferencia: dif, cuadra: Math.abs(dif) < 0.5, explica }); };
  if (r.creditoTarjeta !== undefined && r.creditoDetalle !== undefined) ve("La tarjeta de crédito contra el crédito del detalle", n(r.creditoDetalle), n(r.creditoTarjeta), "Las dos cifras dicen lo mismo, el crédito del día.");
  if (r.ventasBrutas !== undefined) ve("Ventas brutas contra efectivo + transferencia + crédito + pendiente", sumarDinero(n(r.ventasEfectivo), n(r.ventasTransferencia), n(r.creditoDetalle), n(r.pendienteDePago)), n(r.ventasBrutas), "Toda venta se cobra en efectivo, por transferencia, a crédito o queda pendiente.");
  if (r.efectivoEsperado !== undefined) ve("El efectivo esperado contra el corte", sumarDinero(n(r.fondoInicial), n(r.ventasEfectivo), n(r.abonosEfectivo), n(r.entradasExtra), n(r.gastos), n(r.pagosProveedoresEfectivo), n(r.salidasExtra)), n(r.efectivoEsperado), "Fondo + ventas y abonos en efectivo + entradas − gastos − pagos − salidas.");
  if (r.efectivoContado !== undefined) ve("Lo contado contra lo esperado", n(r.efectivoEsperado), n(r.efectivoContado), "Lo que había en la caja al cerrar.");
  return cuentas;
}

// Entre dos días seguidos: lo que se debe hoy = lo de ayer + el crédito de hoy − los abonos de hoy.
export function revisarCuentasPorCobrar(ayer, hoy) {
  if (ayer?.cuentasPorCobrar === undefined || hoy?.cuentasPorCobrar === undefined) return null;
  const esperado = sumarDinero(ayer.cuentasPorCobrar, Number(hoy.creditoDetalle) || 0, -(Number(hoy.abonosEfectivo) || 0), -(Number(hoy.abonosTransferencia) || 0));
  const dif = sumarDinero(hoy.cuentasPorCobrar, -esperado);
  return { esperado, dice: hoy.cuentasPorCobrar, diferencia: dif, cuadra: Math.abs(dif) < 0.5 };
}

export function nuevoCorte({ reporte, archivo = "", quien, cuando, fecha, azar }) {
  if (!reporte?.desde) return { ok: false, dice: "Falta el reporte leído." };
  // Un reporte por día: el mismo día dos veces es el mismo hecho (id fijo).
  return { ok: true, evento: nuevoEvento({ id: `corte_bodega-${reporte.desde}-${reporte.hasta}`, tipo: T_CORTE_BODEGA, cuando, fecha, quien, azar, datos: { ...reporte, archivo } }) };
}
export function cortesDe(eventos = []) {
  const l = vigentes(eventos).filter(e => e.tipo === T_CORTE_BODEGA).map(e => ({ id: e.id, ...e.datos })).sort((a, b) => String(a.desde).localeCompare(String(b.desde)));
  return l.map((c, i) => ({ ...c, cuentas: revisarReporte(c), cxc: i > 0 && l[i - 1].hasta < c.desde ? revisarCuentasPorCobrar(l[i - 1], c) : null })).reverse();
}
