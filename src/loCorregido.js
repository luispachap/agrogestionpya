// LO QUE SE CANCELÓ O SE CORRIGIÓ, de donde haya quedado escrito (23 dic). La pantalla Bitácora sólo leía la tabla `auditoria` (lo que
// se cancela o se borra de los registros de antes) y decía «todavía no hay nada anotado»: una entrada cancelada, unas vacaciones que se
// quitaron o un pago corregido llevan su porqué en el mismo hecho y no salían en ningún lado. Aquí se juntan; no se escribe nada.
import { fechaDicha } from "./calculos.js";
import { NOMBRE_DE_HECHO, nombreDeHecho } from "./nombresDeHechos.js";

// Lo que trae dinero de la gente o de la bodega: a quien no lleva los pagos no se le enseña aquí tampoco.
const DE_DINERO = /^(pago_|abono_|prestamo_|prestacion_|bono_|baja_|recibo_|socio_|bod_|lista_|confirmacion_|cierre_mes|reapertura_mes|cierre_semana|reapertura_semana|salario_|caja_raya|dispersion_|rancho_costo|salida_bascula)/;
const AVISOS = new Set(["conversacion", "conversacion_cambio", "copia_descargada", "opinion_proceso"]);   // no son del rancho

export function loCanceladoOCorregido({ auditoria = [], eventos = [], conDinero = true, nombreDe = () => "" } = {}) {
  const quienes = (d) => [d?.trabajadorId, ...(d?.trabajadorIds || []), d?.personaId, d?.a?.id].filter(Boolean).map(nombreDe).filter(Boolean), sale = (auditoria || []).map(r => ({ ...r, _de: "auditoria" }));
  const de = (e) => [nombreDeHecho(e.tipo), e.tipo === "marca" ? e.datos?.sentido : "", e.datos?.clase && e.tipo === "ausencia" ? e.datos.clase : "", quienes(e.datos).slice(0, 3).join(", ") || e.datos?.a?.nombre || e.datos?.cliente || e.datos?.nombre || "", fechaDicha(e.fecha)].filter(Boolean).join(" · ");
  for (const e of eventos || []) {
    if (!e?.tipo || AVISOS.has(e.tipo) || (!conDinero && DE_DINERO.test(e.tipo))) continue;
    const monto = conDinero && Number(e.datos?.monto) > 0 ? Number(e.datos.monto) : null;
    if (e.estado === "cancelado" && e.cancelado) sale.push({ id: `ev:${e.id}`, _de: "evento", accion: "cancelo", quien: e.cancelado.por?.nombre || "Alguien", que: de(e), monto, motivo: e.cancelado.motivo || "", cuando: e.cancelado.cuando || "" });
    if (e.relacion === "corrige") sale.push({ id: `co:${e.id}`, _de: "evento", accion: "corrigio", quien: e.quien?.nombre || "Alguien", que: de(e), monto, motivo: e.datos?.motivoCorreccion || "", cuando: e.capturado || e.cuando || "" });
  }
  return sale.sort((a, b) => String(b.cuando || b.fecha || "").localeCompare(String(a.cuando || a.fecha || "")));
}
export { NOMBRE_DE_HECHO };
