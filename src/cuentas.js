// ════════════════════════════════════════════════════════════════════════
//  LAS CUENTAS DEL RANCHO, de los datos ya normalizados (`normalizeData`) a la cifra que se enseña. Puro: sin pantalla.
//  Vivían en piezas.jsx, donde ninguna prueba podía abrirlas junto con el resto (23 dic); piezas.jsx las sigue dando.
//  `coherencia.test.js` mete un hecho de cada tipo y revisa que cada una lo cuente donde debe y una sola vez.
// ════════════════════════════════════════════════════════════════════════
import { sumarDinero, delRancho, vivos } from "./calculos.js";
import { valorDelInventario, resumenDeAjustes as resumenDeAjustesAlm, costoDeConsumos as costoDeConsumosAlm } from "./movimientos.js";
import { conciliarMaquinaria } from "./vehiculos.js";
import { costoDelMes } from "./cierreMes.js";
import { repartoDeCompras } from "./compras.js";
import { resultadoDelRancho } from "./resultado.js";
import { datosDelDinero, dineroQueSeMovio, flujoDeEfectivo } from "./dineroMovido.js";
import { today } from "./inicial.js";

// El resultado y el flujo del rancho: TODAS las pantallas los sacan de aquí, para que digan lo mismo.
// Cada ajuste de valuación sigue a su consumo: a la parcela, al uso general, o al vehículo (que lo lleva en su propia cuenta).
export const ajustesPorDestino = (lista) => ({ ajustesValuacion: sumarDinero(lista.filter(a => a.destino?.tipo === "parcela").map(a => a.diferencia)), ajustesGenerales: sumarDinero(lista.filter(a => a.destino?.tipo !== "parcela" && a.destino?.tipo !== "vehiculo").map(a => a.diferencia)) });
export const almacenEnDinero = (data, periodo = {}) => {
  const alm = data.almacen; if (!alm) return { consumoGeneral: 0, ajustesValuacion: 0, ajustesGenerales: 0, mermas: 0, valor: 0, sinValor: [] };
  const dentro = enPeriodo(periodo), inv = valorDelInventario(alm, data.inventario || []), aj = resumenDeAjustesAlm(alm, data.inventario || [], periodo);
  return { consumoGeneral: costoDeConsumosAlm(alm, periodo).general, ...ajustesPorDestino((data.ajustesValuacion?.lista || []).filter(a => dentro(a.fecha))), mermas: sumarDinero(aj.faltante, sumarDinero((alm.bajas || []).filter(b => dentro(b.fecha)).map(b => b.valor || 0))), valor: inv.valor, sinValor: inv.sinValor };
};
// Un periodo { desde, hasta } (los dos incluidos); sin fechas, todo.
const enPeriodo = ({ desde = "", hasta = "" } = {}) => (f) => (!desde || (!!f && f >= desde)) && (!hasta || (!!f && f <= hasta));
const indirectosDelPeriodo = (ind, periodo) => {
  if (!ind || !(periodo?.desde || periodo?.hasta)) return ind; const dentro = enPeriodo(periodo);
  return { ...ind, partes: (ind.partes || []).filter(p => dentro(p.fecha)), pendientes: (ind.pendientes || []).filter(p => dentro(p.fecha)),
    noProduccion: (ind.noProduccion || []).map(f => { const detalle = (f.detalle || []).filter(p => dentro(p.fecha)); return { ...f, detalle, monto: sumarDinero(detalle.map(p => p.monto)) }; }) };
};
// LO QUE SE VENDIÓ Y LO QUE SE GASTÓ (src/dineroMovido.js): lo capturado más lo que otras pantallas ya saben (la báscula, la
// bodega, la caja de la raya). Toda cuenta de resultado lee éstas; `data.ingresos` y `data.egresos` son sólo lo capturado.
export const vendidoDe = (data) => data.ingresosContables || data.ingresos || [];
export const gastadoDe = (data) => data.egresosContables || data.egresos || [];
// Lo mismo, como se pagó: con su IVA aunque se recupere, y sin la semilla apartada, que no es dinero. Para decir lo que se gastó un día, no lo que costó.
export const gastosComoSePagaron = (data) => gastadoDe(data).filter(e => e._de !== "semilla").map(e => (e._iva ? { ...e, monto: sumarDinero(e.monto, e._iva) } : e));
// El estado de resultados, de siempre o de un periodo. La suma de los meses es exacta el total (hay prueba).
export const resultadoDe = (data, periodo = {}) => { const dentro = enPeriodo(periodo), del = (l) => (periodo.desde || periodo.hasta ? (l || []).filter(x => dentro(x?.fecha)) : l || []);
  return resultadoDelRancho({ ingresos: del(vendidoDe(data)), egresos: del(gastadoDe(data)), entradas_inv: del(data.entradas_inv), actividades: del(data.actividadesContables || data.actividades), indirectos: indirectosDelPeriodo(data.indirectos, periodo),
    compras: repartoDeCompras(data.compras || [], data.almacen?.recibidas || [], dentro), almacen: almacenEnDinero(data, periodo), ivaRegresado: del(data.ivaRegresado) }); };
// LO QUE ES DEL RANCHO Y NO ENTRA A LOS CICLOS (24 dic): prestaciones, sueldos de los socios, gastos generales, mermas… El resultado por ciclo
// decía «lo que no es de ningún ciclo» sin contar esto, y su total (en la pantalla y en el papel) no era el de Resultados. Los ciclos más esto son
// los costos y gastos de Resultados, de siempre y mes por mes (`coherencia.test.js`).
const LINEAS_DE_LOS_CICLOS = new Set(["mo", "insumos", "gastos_parcela", "insumos_directos", "ajustes_insumos", "semilla_apartada", "maq_cuota"]);
export function fueraDeLosCiclos(data, periodo = {}) {
  const r = resultadoDe(data, periodo), lineas = r.lineas.filter(l => l.monto && !LINEAS_DE_LOS_CICLOS.has(l.clave)).sort((a, b) => b.monto - a.monto);
  return { lineas, monto: sumarDinero(lineas.map(l => l.monto)), total: r.egresos };
}
// Lo que costó un periodo (un mes, una semana, un año, una temporada) con las MISMAS reglas del cierre de mes. «¿Cómo vamos?»,
// el panel del dueño, el resumen semanal y las temporadas leen de aquí: antes sumaban por su lado (las compras para el almacén
// como gasto y otra vez al usarse, la mano de obra cruda) y no cuadraban con Finanzas ni con el cierre.
export const costoDe = (data, { mes = "", desde = "", hasta = "" } = {}) => costoDelMes({ mes, desde, hasta, parcelas: data.parcelas || [], actividades: data.actividadesContables || data.actividades || [], egresos: delRancho(gastadoDe(data)), compras: data.compras || [], indirectos: data.indirectos,
  recibidas: data.almacen?.recibidas || [], consumosGenerales: (data.almacen?.consumos || []).filter(c => !c.enActividad && c.destino?.tipo === "general" && c.costo != null), ajustesValuacion: data.ajustesValuacion?.lista || [],
  mermas: data.almacen ? [...resumenDeAjustesAlm(data.almacen, data.inventario || []).lista.filter(a => a.diferencia < 0), ...(data.almacen.bajas || []).filter(b => b.valor)] : [],
  maquinaria: mes && !desde ? conciliarMaquinaria(data.repartosVehiculos || [], mes) : null });
export const ingresosDe = (data, desde, hasta) => sumarDinero(delRancho(vendidoDe(data)).filter(i => i.fecha && i.fecha >= desde && i.fecha <= hasta).map(i => Number(i.monto) || 0));
// Desde qué día tiene la app lo del rancho: el primer día con trabajo pagado o con algo capturado de dinero.
export const empiezanLosRegistros = (data) => [data.inicioDeCostos, ...vivos([...(data.ingresos || []), ...(data.egresos || [])]).map(x => x?.fecha)].filter(Boolean).sort()[0] || "";
// EL DINERO QUE CAMBIÓ DE MANO: la lista única. El flujo, Movimientos, conciliar el banco y ContPAQi salen de aquí.
export const dineroDe = (data) => dineroQueSeMovio(datosDelDinero(data, today()));
export const flujoDe = (data, periodo = {}) => flujoDeEfectivo(datosDelDinero(data, today()), periodo);

// LAS CIFRAS DEL INICIO, todas del mismo periodo y con la misma cuenta del cierre. `directo` es sólo lo de las parcelas («costo directo de
// campo»): la bodega y lo general van en los egresos. Antes era de toda la vida, con todo, junto a una utilidad del año (24 dic).
export function cifrasDelInicio(data, { desde = "", hasta = "" } = {}) {
  const de = { desde: desde || "2000-01-01", hasta: hasta || "2100-12-31" }, k = costoDe(data, de), ingresos = ingresosDe(data, de.desde, de.hasta);
  return { ingresos, egresos: k.rancho, utilidad: sumarDinero(ingresos, -k.rancho), directo: k.directo,
    trabajos: (data.actividadesContables || data.actividades || []).filter(a => a.parcelaId && a.fecha >= de.desde && a.fecha <= de.hasta).length };
}
