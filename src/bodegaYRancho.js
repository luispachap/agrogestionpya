// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  LO QUE LA BODEGA LE COMPRÓ, LE ENTREGÓ Y LE DEBE AL RANCHO, PARA LAS CUENTAS DEL RANCHO (Luis, 23 dic: «errores de
//  coherencia o de relación»).
//
//  El modelo es el que decidió Luis el 12 de diciembre (docs/POS.md): la utilidad del rancho va por canal —lo vendido
//  desde el rancho y lo vendido a través de la bodega—. La bodega ya decía, día por día, lo que le compró y lo que le
//  entregó al rancho; las cuentas del rancho no lo leían y el ajo salía como puro costo, sin una sola venta. Éste es el
//  ÚNICO camino por el que lo de la bodega llega a las cuentas del rancho (hay prueba), y sólo trae tres cosas:
//
//    vendido    producto del rancho que tomó la bodega          → ingreso del rancho (no es dinero todavía)
//    entrego    dinero de la bodega que ya tiene el rancho      → dinero que entró (no es otro ingreso)
//    presto     dinero que el rancho le puso a la bodega        → dinero que salió (no es gasto)
//
//  DE DÓNDE SALE, UN DÍA = UNA FUENTE:
//   · Los libros de Excel de la bodega (`bod_mes_excel`): columnas «COMPRA», «ABONO» y «PRESTAMOS A BODEGA» del rancho. En
//     esos libros la bodega SÍ le compraba al rancho a un precio: se toma ése, tal cual.
//   · El punto de venta de la app, desde el primer día en que la bodega vende ahí (`corte`): el producto del rancho está en
//     consignación, no hay compra; lo vendido es lo que se cobró al cliente por él, y el dinero, lo de `cuentaConElRancho`.
//     Desde ese día los libros ya no cuentan para esto, aunque alguien los siga subiendo.
//  Lo que la bodega le compra a otros, sus gastos y sus sueldos NO entran aquí: son de la bodega. Juntar bodega y rancho
//  en una sola cifra de Agroselectos sigue siendo decisión de Luis; ahí esta venta y esta compra se quitan una con la otra.
//  Quien no recibe los hechos de la bodega (agrónomo, encargado, finanzas: hoja 65) ve cero aquí: la pantalla lo dice.
//
//  DESDE CUÁNDO CUENTA (`desde`): desde el primer día en que la app tiene la nómina del rancho. Los libros de la bodega
//  empiezan un año antes que la raya: contar esas ventas sin los costos de ese año daba una utilidad enorme que no
//  existe. Un dato que falta no es un cero: lo de antes queda en `antes`, se enseña y no entra a ninguna cuenta.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { sumarDinero } from "./calculos.js";
import { cultivoDeRaya } from "./cultivos.js";
import { mesesDeExcel } from "./reporteMensualBodega.js";
import { ventasDe } from "./bodega.js";
import { cuentaConElRancho } from "./cuentaBodega.js";

const n = (x) => Number(x) || 0;
// A estos perfiles la base no les manda lo de la bodega (hoja 65): su resultado sale sin lo que la bodega le tomó al rancho, y se
// les dice (23 dic: al agrónomo le salía una pérdida de seis millones y a la administración una de dos, sin una palabra).
const SIN_LO_DE_LA_BODEGA = new Set(["finanzas", "agronomo", "encargado"]);
export const DICE_SIN_LA_BODEGA = "Aquí no está lo que se vende por la bodega: ese dato no le llega a tu perfil.";
export const faltaLaBodega = (data, rol) => !data?.conLaBodega?.hay && SIN_LO_DE_LA_BODEGA.has(rol);

export function dineroConLaBodega(eventos = [], { desde = null } = {}) {
  const deBodega = (eventos || []).filter(e => typeof e?.tipo === "string" && e.tipo.startsWith("bod_"));
  const vendido = [], entrego = [], presto = [];
  const nada = { vendido: 0, entrego: 0, presto: 0, desde: "", hasta: "" };
  if (!deBodega.length) return { vendido, entrego, presto, corte: "", hay: false, desde: desde || "", antes: nada };
  const ventas = ventasDe(deBodega).filter(v => !v.cancelada), corte = ventas.reduce((m, v) => (!m || v.fecha < m ? v.fecha : m), "");
  for (const m of mesesDeExcel(deBodega)) for (const d of m.dias || []) {
    if (!d?.fecha || (corte && d.fecha >= corte)) continue;
    if (n(d.ranchoCompra) > 0) vendido.push({ id: `bodega-libro:${d.fecha}:compra`, fecha: d.fecha, monto: n(d.ranchoCompra), de: "libro" });
    if (n(d.ranchoAbono) > 0) entrego.push({ id: `bodega-libro:${d.fecha}:abono`, fecha: d.fecha, monto: n(d.ranchoAbono), de: "libro", porTransferencia: Math.min(n(d.transferencia), n(d.ranchoAbono)) });
    if (n(d.ranchoPrestamo) > 0) presto.push({ id: `bodega-libro:${d.fecha}:prestamo`, fecha: d.fecha, monto: n(d.ranchoPrestamo), de: "libro" });
  }
  if (corte) {
    // Cada día, por cultivo: el producto dice cuál es («AJO #10», «CHILE GUAJILLO»), y así lo vendido llega a su ciclo (24 dic). El libro de Excel no lo dice.
    const porDia = new Map();
    for (const v of ventas) for (const r of v.renglones || []) if (r.clase === "rancho") { const cultivo = cultivoDeRaya(r.nombre) || cultivoDeRaya(r.categoria), k = `${v.fecha}|${cultivo}`, x = porDia.get(k) || { fecha: v.fecha, cultivo, monto: 0 }; x.monto = sumarDinero(x.monto, r.importe); porDia.set(k, x); }
    for (const { fecha, cultivo, monto } of porDia.values()) if (monto > 0) vendido.push({ id: `bodega-app:${fecha}:venta${cultivo ? `:${cultivo}` : ""}`, fecha, monto, de: "app", ...(cultivo ? { cultivo } : {}) });
    for (const m of cuentaConElRancho(deBodega).movimientos) {
      if (m.clase === "transferencia" || m.clase === "efectivo") entrego.push({ id: `bodega-app:${m.id}:entrego`, fecha: m.fecha, monto: -m.monto, de: "app", dice: m.dice, ...(m.clase === "transferencia" ? { porTransferencia: -m.monto } : {}) });
      else if (m.clase === "pagado") presto.push({ id: `bodega-app:${m.id}:presto`, fecha: m.fecha, monto: m.monto, de: "app", dice: m.dice });
    }
  }
  const orden = (a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id), cuenta = (x) => desde === null || (!!desde && x.fecha >= desde), S = (l) => sumarDinero(l.map(x => x.monto));
  const viejos = [vendido, entrego, presto].map(l => l.filter(x => !cuenta(x))), fechas = viejos.flat().map(x => x.fecha).sort();
  return { vendido: vendido.filter(cuenta).sort(orden), entrego: entrego.filter(cuenta).sort(orden), presto: presto.filter(cuenta).sort(orden), corte, hay: true, desde: desde || "",
    antes: { vendido: S(viejos[0]), entrego: S(viejos[1]), presto: S(viejos[2]), desde: fechas[0] || "", hasta: fechas[fechas.length - 1] || "" } };
}
