// EL IVA DE LAS FACTURAS (24 dic). Si el rancho lo recupera (lo pide en devolución), no es costo: es dinero que salió y va a regresar. Si no lo pide, es
// parte de lo que costó. No lo decide la app: lo dice el rancho UNA vez, en sus reglas (`iva_facturas`). De fábrica cuenta el total, como siempre.
//   · Sólo el de una factura con folio fiscal y a nombre de un titular del rancho: de lo demás no hay qué pedir.
//   · Lo capturado no se toca y el dinero no cambia: el flujo, las deudas, el banco y Movimientos siguen diciendo lo que se pagó. Cambia el COSTO, y en todos
//     lados igual, porque sale de una sola lista (`gastosAlCosto`, que lee normalizar.js para Resultados, el cierre, los ciclos y las máquinas).
//   · Lo que venía retenido no va aquí: se le paga al SAT aparte y ese pago es su propio gasto.
//   · Cuando el SAT lo regresa, ese dinero entra y no es ingreso: le baja a lo que falta por recuperar (`ingresosAlResultado`).
import { sumarDinero, estaCancelado, fmt } from "./calculos.js";
import { ajusteVigente } from "./cuadrillas.js";

const RFC = (x) => String(x || "").trim().toUpperCase();
export const DEVOLUCION_DE_IVA = "devolucion_iva";
export const seRecuperaElIva = (eventos = []) => ajusteVigente(eventos, "iva_facturas").valor === "recupera";
export function gastosAlCosto(egresos = [], eventos = [], titulares = []) {
  if (!seRecuperaElIva(eventos)) return egresos || [];
  const propios = new Set((titulares || []).map(t => RFC(t?.rfc)).filter(Boolean)), delRancho = (e) => !propios.size || !e.aNombreDe || propios.has(RFC(e.aNombreDe));
  // Un IVA de más del 16% de lo demás no es de ese importe (se lo corrigieron a mano, o se leyó mal): no se resta nada.
  const cabe = (e, iva) => iva <= 0.16 * ((Number(e.monto) || 0) + (Number(e.retenido) || 0) - iva) + 1;
  return (egresos || []).map(e => { const iva = Number(e?.iva) || 0; return iva > 0 && e.uuid && !estaCancelado(e) && cabe(e, iva) && delRancho(e) ? { ...e, monto: sumarDinero(e.monto, -iva), _iva: iva } : e; });
}
// Lo que entró, partido: lo que es ingreso y lo que el SAT regresó del IVA que nunca fue costo.
export function ingresosAlResultado(ingresos = [], eventos = []) {
  if (!seRecuperaElIva(eventos)) return { cuentan: ingresos || [], regresaron: [] };
  const es = (g) => g?.categoria === DEVOLUCION_DE_IVA; return { cuentan: (ingresos || []).filter(g => !es(g)), regresaron: (ingresos || []).filter(g => es(g) && !estaCancelado(g)) };
}
// Cuánto IVA se apartó de una lista de gastos ya pasada por aquí, cuánto ha regresado y cuánto falta.
export function ivaApartado(gastos = [], regresaron = []) {
  const l = gastos.filter(e => e?._iva > 0), monto = sumarDinero(l.map(e => e._iva)), regreso = sumarDinero(regresaron.map(g => Number(g.monto) || 0)); return { monto, n: l.length, regreso, falta: sumarDinero(monto, -regreso) };
}
// Lo que una nota de crédito le bajó a su factura (`notas` y `totalFactura` en el gasto; facturasDeUnJalon.js), dicho igual en todas las pantallas.
export const dichoDeSusNotas = (notas = [], era = 0) => (notas.length ? `era de ${fmt(era)}; ${notas.length === 1 ? "su nota de crédito le bajó" : `sus ${notas.length} notas de crédito le bajaron`} ${fmt(sumarDinero(notas.map(q => q.monto)))}` : "");
