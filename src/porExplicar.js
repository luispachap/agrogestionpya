// LO QUE NADIE HA EXPLICADO, EN UN SOLO LUGAR (lista de ideas del 8 dic). Cada pantalla ya dice lo suyo —la caja lo que
// no se ha clasificado, el almacén lo que faltó, la mano de obra el tiempo por aclarar…—, pero repartido en ocho lados.
// Aquí se junta, con cuánto es y dónde se resuelve. No resuelve nada ni cambia ningún número: dice qué falta explicar.
// «Sin explicación» quiere decir que falta información, NO que falte dinero.
import { pendientesDeCaja } from "./caja.js";
import { porRevisar } from "./movimientos.js";
import { claseDeInsumo } from "./resultado.js";
import { quizaRepetidos } from "./repetidos.js";
import { vivos, sumarDinero } from "./calculos.js";
import { ingresosQuizaDobles } from "./dineroMovido.js";
import { salidasDe } from "./salidas.js";
import { porDecirTrabajo } from "./trabajoDeRaya.js";

export function porExplicar(data = {}) {
  const sale = [];
  const caja = pendientesDeCaja(data.cajachica || [], { egresos: data.egresos || [], eventos: data.eventos || [] });
  if (caja.porClasificar.length) sale.push({ id: "caja", que: "Salidas de caja chica sin decir qué fueron", cuantas: caja.porClasificar.length, monto: caja.montoPorClasificar, donde: "caja", dondeDice: "Caja chica" });
  if (caja.porLigar.length) sale.push({ id: "caja_ligar", que: "Préstamos o pagos que salieron de la caja sin ligar a su registro", cuantas: caja.porLigar.length, monto: caja.montoPorLigar, donde: "caja", dondeDice: "Caja chica" });
  const insumos = vivos(data.egresos || []).filter(e => claseDeInsumo(e) === "por_clasificar");
  if (insumos.length) sale.push({ id: "insumos", que: "Gastos de insumos sin decir si fueron al almacén o a una parcela", cuantas: insumos.length, monto: sumarDinero(insumos.map(e => e.monto || 0)), donde: "contabilidad", dondeDice: "Finanzas → Resultados" });
  const entro = (data.cajaRaya?.porDecir || []).filter(x => !x.sinLado);
  if (entro.length) sale.push({ id: "caja_raya", que: "Dinero que entró a la caja de la raya sin decir qué fue", cuantas: entro.length, monto: sumarDinero(entro.map(x => x.monto)), donde: "contabilidad", dondeDice: "Finanzas → Resultados" });
  const trabajo = porDecirTrabajo(data.costoRaya?.actividades || []);
  if (trabajo.length) sale.push({ id: "raya_trabajo", que: "Trabajo pagado en la raya que no dice qué se hizo o en dónde", cuantas: trabajo.length, monto: sumarDinero(trabajo.map(x => x.monto)), donde: "importar", param: { tab: "trabajo" }, dondeDice: "Importar documentos → De la raya al costo" });
  const dobles = ingresosQuizaDobles({ ingresos: data.ingresos || [], salidas: salidasDe(data.eventos || []), bodega: data.conLaBodega });
  if (dobles.length) sale.push({ id: "ingresos_dobles", que: "Ingresos capturados que quizá ya están contados por la báscula o por la bodega", cuantas: dobles.length, monto: sumarDinero(dobles.map(x => x.ingreso.monto)), donde: "contabilidad", dondeDice: "Finanzas → Ingresos" });
  if (data.almacen) {
    const alm = porRevisar(data.almacen).pendientes;
    if (alm.length) sale.push({ id: "almacen", que: "Diferencias del almacén sin explicar (salió más de lo que había, conteos que no coinciden)", cuantas: alm.length, monto: null, donde: "vales", dondeDice: "Almacén → Conteo y mermas" });
  }
  const pa = data.manoDeObraEventos?.porAclarar;
  if (pa && pa.minutos > 0) sale.push({ id: "tiempo", que: "Tiempo en el rancho sin decir en qué se trabajó", cuantas: null, horas: Math.round((pa.minutos / 60) * 10) / 10, monto: pa.monto || 0, donde: "mano-obra", dondeDice: "Mano de obra" });
  const rehechos = data.calculosQueNoCuadran || [];
  if (rehechos.length) sale.push({ id: "rehechos", que: "Importes que la app volvió a calcular con lo capturado", cuantas: rehechos.length, monto: null, donde: "contabilidad", dondeDice: "Finanzas → Resultados" });
  const rep = quizaRepetidos(data);
  if (rep.length) sale.push({ id: "repetidos", que: "Capturas que parecen repetidas", cuantas: rep.length, monto: null, donde: "contabilidad", dondeDice: "Finanzas → Resultados" });
  return sale;
}
