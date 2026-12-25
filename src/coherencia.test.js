// LA COHERENCIA DEL DINERO (Luis, 23 dic: «nada de lo que se ha movido de nóminas aparece en el flujo de efectivo, ni en los
// estados financieros… checa ese tipo de errores en toda la aplicación, errores de coherencia o de relación»).
//
// Se mete UN hecho de cada tipo, solo, en un rancho chico, y se mide cuánto mueve cada cuenta:
//   vende   lo que sube el ingreso (Resultados, ¿Cómo vamos?, los ciclos)     cuesta  lo que sube el costo (Resultados y cierre)
//   entra   el dinero que entra (flujo, Movimientos)                          sale    el dinero que sale (flujo, Movimientos)
// y además que todas las cuentas digan lo mismo entre sí. Las últimas dos pruebas son el candado: un tipo de evento o una
// tabla nuevos que nadie haya dicho qué mueven hacen fallar la prueba. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { normalizeData } from "./normalizar.js";
import { INITIAL } from "./inicial.js";
import { nuevoEvento, corregirEvento } from "./eventos.js";
import { resultadoDe, costoDe, ingresosDe, flujoDe, dineroDe, vendidoDe, gastadoDe, cifrasDelInicio, empiezanLosRegistros, gastosComoSePagaron, fueraDeLosCiclos } from "./cuentas.js";
import { listaDeMovimientos, totalesDe, filtrarMovimientos, quitarMovimiento } from "./listaDeMovimientos.js";
import { registrosDe } from "./ciclosDelRancho.js";
import { ciclosDe, analisisDe, porCiclo, reporteSiembra } from "./porCiclo.js";
import { registrarCuadrilla } from "./eventuales.js";
import { nuevaSalida, salidasDe } from "./salidas.js";
import { ligarPersonaDeRaya } from "./costoRaya.js";
import { ventasPorBascula, quizaYaContado, ingresosQuizaDobles, pagadoConLaRaya, comoSePago, loQueFaltaCobrar, NOMBRE_DE_FLUJO } from "./dineroMovido.js";
import { contestar } from "./consultas.js";
import { entregasPorBajar, bajarDeLasDeudas, deudaNueva, deudasDeLaHoja } from "./deudas.js";
import { desgloseDeManoDeObra } from "./resultado.js";
import { faltaLaBodega } from "./bodegaYRancho.js";
import { fichaDeParcela } from "./mapa.js";
import { loQueHayQuePagar } from "./vigilancia.js";
import { propuestaDePagos } from "./pagos.js";
import { candidatosDelBanco, proponerConciliacion } from "./banco.js";
import { movimientosContables } from "./polizas.js";
import { decirQueEntro } from "./cajaRaya.js";
import { sumarDinero } from "./calculos.js";
import { hojaDeAguinaldo } from "./aguinaldo.js";
import { entrada, movimientoDeSiempre, valuar } from "./movimientos.js";
import { apartarSemilla, quitarSemilla } from "./semillaPropia.js";
import { renglonesAlCosto } from "./prestaciones.js";
import { aguinaldoEnLaHoja, registrarDeLaHoja } from "./aguinaldoDeHoja.js";

const ADM = { id: "u1", nombre: "Administración", rol: "admin" }, D = "2026-11-10";
let k = 0; const az = () => (++k) / 1e6, a = (d, h = "12:00") => `${d}T${h}:00-06:00`;
const ev = (tipo, fecha, datos) => nuevoEvento({ tipo, cuando: a(fecha), fecha, quien: ADM, azar: az(), datos });
const lote = (renglones) => ev("historico_lote", "2026-11-20", { docId: "doc1", documento: "raya inventada.xlsx", renglones });
const SEM = { desde: "2026-11-09", hasta: "2026-11-14" }, HOJA = { documento: "raya inventada.xlsx", hoja: "SEMANA 46", semana: SEM };
const diaRaya = (renglon, fecha, texto, actividad = "A16") => ({ ...HOJA, clase: "raya", renglon, fecha, dia: "LUNES", llave: `r:${renglon}:${fecha}`, actividad, ubicacion: "SF4", claves: [actividad, "SF4"], escrito: { actividad: texto, ubicacion: "SF4" }, contraparte: "PERSONA UNO", nombre: "PERSONA UNO", monto: null, observacion: actividad ? "" : texto });
const pagoRaya = (renglon, monto, mas = {}) => ({ ...HOJA, clase: "raya_pago", renglon, fecha: SEM.hasta, llave: `p:${renglon}`, contraparte: "PERSONA UNO", monto, abono: 0, ...mas });
const caja = (concepto, importe, lado = "salida") => ({ ...HOJA, clase: "caja_raya", renglon: 50 + (++k), fecha: SEM.hasta, llave: `c:${concepto}`, lado, importe, concepto, monto: null });
const libro = (dia) => ev("bod_mes_excel", "2026-12-01", { mes: "2026-11", hasta: "2026-11-30", dias: [{ dia: 12, fecha: "2026-11-12", ventas: 5000, transferencia: 0, ...dia }] });
const salida = (mas = {}) => nuevaSalida({ datos: { cultivo: "Chile", parcelaId: "p1", cliente: "Cliente inventado", pesadas: [{ bruto: 3000, tara: 1000, ticket: "x" }], categorias: [{ categoria: "Primera", kg: 1000, precioKg: 90 }], ...mas }, quien: ADM, cuando: a(D), fecha: D, id: "sal-1" }).evento;

// Un rancho con un día de trabajo tecleado (400): desde ese día la app «tiene la nómina».
const BASE = { parcelas: [{ id: "p1", nombre: "San Felipe 4", hectareas: 5, cultivo: "Ajo" }], trabajadores: [{ id: "t1", nombre: "Persona Uno", sueldo_dia: 400, activo: true, modalidadPago: "destajo", sinPrestaciones: true }], maquinaria: [{ id: "m1", nombre: "Tractor" }],
  inventario: [{ id: "i1", nombre: "Urea", unidad: "bulto", existencia: 10, costo_unit: 300 }], proveedores: [{ id: "pr1", nombre: "Acreedor inventado" }],
  actividades: [{ id: "a0", fecha: "2026-11-02", parcelaId: "p1", tipo: "Riego", registradoPor: { tipo: "externo", id: "x" }, costoMO: 400, costoMaq: 0, costoInsumos: 0, costoTotal: 400 }] };
const armar = (mas = {}) => normalizeData(structuredClone({ ...BASE, ...mas, actividades: [...BASE.actividades, ...(mas.actividades || [])] }));
const TODO = ["2000-01-01", "2100-01-01"], S = (l) => sumarDinero(l);
function medir(d) {
  const r = resultadoDe(d), f = flujoDe(d), lista = listaDeMovimientos({ dinero: dineroDe(d).movs, data: d }), t = totalesDe(lista);
  // Todas las cuentas dicen lo mismo, siempre.
  assert.equal(costoDe(d, { desde: TODO[0], hasta: TODO[1] }).rancho, r.egresos, "el cierre y Resultados dicen el mismo costo");
  assert.equal(ingresosDe(d, ...TODO), r.ingresos, "¿Cómo vamos? y Resultados dicen el mismo ingreso");
  assert.equal(S(r.lineasIngreso.map(l => l.monto)), r.ingresos, "las líneas de ingreso suman el total");
  assert.equal(S(registrosDe(d).filter(x => x.tipo === "ingreso").map(x => x.monto)), r.ingresos, "los ciclos suman todo lo vendido");
  // Los ciclos traen TODO el costo directo: el trabajo, lo de una parcela, lo de un cultivo (24 dic: lo que decía su cultivo y no su
  // parcela contaba en Resultados y no estaba en ningún ciclo) y, en su apartado, lo que se usó en producción sin decir en qué.
  const L = (...ks) => S(ks.map(q => r.lineas.find(l => l.clave === q)?.monto || 0));
  assert.equal(S(registrosDe(d).filter(x => x.tipo === "costo").map(x => x.monto)), sumarDinero(L("mo", "insumos", "maq_cuota", "gastos_parcela", "insumos_directos", "ajustes_insumos", "semilla_apartada")), "los ciclos traen todo el costo directo");
  // …y la ficha de la parcela (Reportes) y la del mapa dicen lo que el cierre le carga a esa parcela.
  const deCierre = costoDe(d, { desde: TODO[0], hasta: TODO[1] }).renglones.find(x => x.parcelaId === "p1")?.directo || 0, m1 = fichaDeParcela({ ...d, siembras: [] }, "p1", "2026-12-31");
  assert.equal(sumarDinero(m1.actividades.costo, m1.gastos.total), deCierre, "la ficha del mapa y el cierre dicen lo mismo de una parcela");
  assert.deepEqual([t.entro, t.salio], [f.ingresos, f.egresos], "Movimientos suma exacto el flujo");
  const meses = [...new Set([...f.meses.map(m => m.mes), "2025-12", ...Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`)])], por = (m) => ({ desde: `${m}-01`, hasta: `${m}-31` });
  assert.equal(S(meses.map(m => resultadoDe(d, por(m)).utilidad)), r.utilidad, "la suma de los meses es la utilidad total");
  assert.equal(S(meses.map(m => flujoDe(d, por(m)).neto)), f.neto, "la suma de los meses es el flujo total");
  // El resultado por ciclo más lo general del rancho es lo de Resultados: de siempre y mes por mes (24 dic: su total era otro y no se decía qué faltaba).
  assert.equal(sumarDinero(ciclosDe(d).costo, fueraDeLosCiclos(d).monto), r.egresos, "los ciclos y lo general suman lo de Resultados");
  for (const m of meses) assert.equal(sumarDinero(ciclosDe(d, { mes: m }).costo, fueraDeLosCiclos(d, por(m)).monto), resultadoDe(d, por(m)).egresos, `y también en ${m}`);
  const mo = r.lineas.find(l => l.clave === "mo"); assert.equal(S(mo.desglose.map(x => x.monto)), mo.monto, "la nómina desglosada suma su línea");
  const ids = dineroDe(d).movs.map(m => m.id); assert.equal(new Set(ids).size, ids.length, "ningún movimiento de dinero sale dos veces");
  return { vende: r.ingresos, cuesta: r.egresos, entra: f.ingresos, sale: f.egresos };
}
const CERO = medir(armar());
const mueve = (mas) => { const m = medir(armar(mas)); return Object.fromEntries(Object.keys(m).map(x => [x, sumarDinero(m[x], -CERO[x])])); };
const da = (vende, cuesta, entra, sale) => ({ vende, cuesta, entra, sale });

const dosDias = [diaRaya(5, "2026-11-09", "A16 SF4"), diaRaya(5, "2026-11-10", "A16 SF4")];
// [ qué pasó, los datos, lo que debe mover: vende, cuesta, entra, sale ]
const HECHOS = [
  ["una venta cobrada", { ingresos: [{ id: "g1", fecha: D, monto: 10000, metodo: "transferencia" }] }, da(10000, 0, 10000, 0)],
  ["una venta cobrada en especie", { ingresos: [{ id: "g1", fecha: D, monto: 700, metodo: "especie" }] }, da(700, 0, 0, 0)],
  ["un ingreso que es personal", { ingresos: [{ id: "g1", fecha: D, monto: 700, personal: true, destino: "personal" }] }, da(0, 0, 0, 0)],
  ["un ingreso cancelado", { ingresos: [{ id: "g1", fecha: D, monto: 700, cancelado: true }] }, da(0, 0, 0, 0)],
  ["un gasto general", { egresos: [{ id: "e1", fecha: D, monto: 900, categoria: "servicios" }] }, da(0, 900, 0, 900)],
  ["un gasto de una parcela", { egresos: [{ id: "e1", fecha: D, monto: 800, categoria: "refacciones", parcelaId: "p1" }] }, da(0, 800, 0, 800)],
  ["algo que se usó en un cultivo sin saber en qué parcela", { egresos: [{ id: "e1", fecha: D, monto: 14000, categoria: "insumos", destinoInsumo: "produccion", cultivo: "Chile" }] }, da(0, 14000, 0, 14000)],
  ["el flete de un cultivo", { egresos: [{ id: "e1", fecha: D, monto: 300, categoria: "transporte", cultivo: "Chile" }] }, da(0, 300, 0, 300)],
  ["algo que se usó en producción y nadie dijo en qué", { egresos: [{ id: "e1", fecha: D, monto: 70, categoria: "insumos", destinoInsumo: "produccion" }] }, da(0, 70, 0, 70)],
  ["el taller de una máquina", { egresos: [{ id: "e1", fecha: D, monto: 200, categoria: "refacciones", vehiculoId: "m1" }] }, da(0, 200, 0, 200)],
  ["un insumo que entró al almacén", { egresos: [{ id: "e1", fecha: D, monto: 500, categoria: "insumos", destinoInsumo: "inventario" }] }, da(0, 0, 0, 500)],
  ["algo que entró al almacén aunque el gasto diga una parcela", { egresos: [{ id: "e1", fecha: D, monto: 500, categoria: "insumos", destinoInsumo: "inventario", parcelaId: "p1" }] }, da(0, 0, 0, 500)],
  ["un insumo que nadie ha dicho qué fue", { egresos: [{ id: "e1", fecha: D, monto: 300, categoria: "insumos" }] }, da(0, 0, 0, 300)],
  ["lo aplicado que ya estaba en el almacén", { egresos: [{ id: "e1", fecha: D, monto: 600, categoria: "insumos", parcelaId: "p1", aplicacionId: "ap1" }] }, da(0, 600, 0, 0)],
  ["una compra del personal que no es mercancía", { compras: [{ id: "c1", fecha: D, monto: 150, estado: "aprobada", descripcion: "Flete" }] }, da(0, 150, 0, 150)],
  ["una compra que falta aprobar", { compras: [{ id: "c1", fecha: D, monto: 150, estado: "pendiente", descripcion: "Guantes" }] }, da(0, 0, 0, 0)],
  ["una entrada al almacén con su costo", { entradas_inv: [{ id: "n1", fecha: D, insumoId: "i1", cantidad: 4, costo_total: 1200 }] }, da(0, 0, 0, 1200)],
  ["un crédito en dinero y un abono", { creditos: [{ id: "cr1", proveedorId: "pr1", fecha: D, monto: 50000, formaPago: "dinero", abonos: [{ id: "ab1", fecha: "2026-12-01", monto: 4000 }] }] }, da(0, 0, 50000, 4000)],
  // LO FIADO (24 dic): se debe y es gasto; el dinero sale cuando se abona, no el día que se compró.
  ["una deuda capturada en Proveedores que se va a PAGAR con dinero", { creditos: [{ id: "cr1", proveedorId: "pr1", fecha: D, monto: 50000, formaPago: "dinero", cosechaComprometida: "", abonos: [] }] }, da(0, 0, 0, 0)],
  ["algo fiado con su deuda y un abono", { creditos: [{ id: "cr1", proveedorId: "pr1", fecha: D, monto: 5000, recibido: "cosas", formaPago: "dinero", egresoId: "e1", abonos: [{ id: "ab1", fecha: "2026-12-01", monto: 4000 }] }], egresos: [{ id: "e1", fecha: D, monto: 5000, categoria: "otro", metodo: "credito", creditoId: "cr1" }] }, da(0, 5000, 0, 4000)],
  ["algo fiado que se paga con cosecha", { creditos: [{ id: "cr1", proveedorId: "pr1", fecha: D, monto: 5000, recibido: "cosas", formaPago: "cosecha", egresoId: "e1", abonos: [{ id: "ab1", fecha: "2026-12-01", monto: 5000, tipo: "cosecha" }] }], egresos: [{ id: "e1", fecha: D, monto: 5000, categoria: "otro", metodo: "credito", creditoId: "cr1" }] }, da(0, 5000, 0, 0)],
  ["algo fiado que entró al almacén", { creditos: [{ id: "cr1", proveedorId: "pr1", fecha: D, monto: 5000, recibido: "cosas", formaPago: "dinero", egresoId: "e1", abonos: [] }], egresos: [{ id: "e1", fecha: D, monto: 5000, categoria: "insumos", destinoInsumo: "inventario", metodo: "credito", creditoId: "cr1" }] }, da(0, 0, 0, 0)],
  ["un gasto que se dijo fiado y no tiene deuda capturada", { egresos: [{ id: "e1", fecha: D, monto: 900, categoria: "otro", pagadoCon: "credito" }] }, da(0, 900, 0, 900)],
  ["un préstamo de la tabla de antes", { prestamos: [{ id: "pt1", trabajadorId: "t1", fecha: D, monto: 1000, estado: "activo" }] }, da(0, 0, 0, 1000)],
  ["el fondo de la caja chica", { cajachica: [{ id: "k1", fecha: D, tipo: "entrada", monto: 2000 }] }, da(0, 0, 0, 0)],
  ["una salida de caja con su gasto", { cajachica: [{ id: "k1", fecha: D, tipo: "salida", monto: 100, clase: "gasto_general", concepto: "x" }], egresos: [{ id: "eg-k1", fecha: D, monto: 100, categoria: "caja_chica", cajachicaId: "k1" }] }, da(0, 100, 0, 100)],
  ["una salida de caja que nadie dijo qué fue", { cajachica: [{ id: "k1", fecha: D, tipo: "salida", monto: 60, clase: "otro", concepto: "x" }] }, da(0, 0, 0, 60)],
  ["un trabajo capturado a mano", { actividades: [{ id: "a1", fecha: D, parcelaId: "p1", tipo: "Deshierbe", registradoPor: { tipo: "externo", id: "x" }, costoMO: 350, costoMaq: 0, costoInsumos: 0, costoTotal: 350 }] }, da(0, 350, 0, 0)],
  ["el día de una cuadrilla", { eventos: [registrarCuadrilla({ cuadrillaId: "q1", cuadrilla: "Cuadrilla inventada", responsable: "R", parcelaId: "p1", actividad: "Cosechar", modalidad: "dia", integrantes: [{ nombre: "Uno", pagoDia: 350 }, { nombre: "Dos", pagoDia: 350 }], quien: ADM, cuando: a(D), fecha: D, azar: az() }).evento] }, da(0, 700, 0, 0)],
  ["el pago de la semana a una persona", { eventos: [ev("pago_personal", D, { a: { tipo: "trabajador", id: "t1", nombre: "Persona Uno" }, desde: "2026-11-02", hasta: "2026-11-07", monto: 3500, medio: "efectivo" })] }, da(0, 0, 0, 3500)],
  ["una prestación pagada", { eventos: [ev("pago_prestacion", D, { personaId: "t1", concepto: "aguinaldo", periodo: "2026", monto: 5000, medio: "efectivo" })] }, da(0, 0, 0, 5000)],
  ["el pago de una baja", { eventos: [ev("pago_baja", D, { bajaId: "b", personaId: "t1", monto: 8000, medio: "transferencia" })] }, da(0, 0, 0, 8000)],
  ["el pago de un bono", { eventos: [ev("pago_bono", D, { bonoId: "b", personaId: "t1", monto: 500, medio: "efectivo" })] }, da(0, 0, 0, 500)],
  ["un préstamo entregado", { eventos: [ev("prestamo_solicitud", D, { trabajadorId: "t1", monto: 1500 }), ev("prestamo_entrega", D, { solicitudId: "s", trabajadorId: "t1", monto: 1500, medio: "efectivo" })] }, da(0, 0, 0, 1500)],
  ["un abono aparte a su préstamo", { eventos: [ev("abono_prestamo", D, { prestamoId: "s", trabajadorId: "t1", monto: 200 })] }, da(0, 0, 200, 0)],
  ["un abono que se le quitó de su semana", { eventos: [ev("abono_prestamo", D, { prestamoId: "s", trabajadorId: "t1", monto: 100, semana: SEM })] }, da(0, 0, 0, 0)],
  ["lo que ya debía al arrancar", { eventos: [ev("prestamo_saldo_inicial", D, { trabajadorId: "t1", monto: 900, fechaCorte: D })] }, da(0, 0, 0, 0)],
  ["el sueldo de un socio y lo que se le pagó", { eventos: [ev("socio_sueldo", "2026-11-09", { socioId: "s1", nombre: "Socio", monto: 3000, desde: "2026-11-30" }), ev("socio_sueldo", "2026-12-07", { socioId: "s1", nombre: "Socio", monto: 0, desde: "2026-12-07" }), ev("socio_pago", "2026-12-06", { socioId: "s1", nombre: "Socio", monto: 1000, medio: "efectivo" })] }, da(0, 3000, 0, 1000)],
  // LA RAYA: lo que ganó cuesta; de lo que ganó se le quitó su abono, y salió lo demás.
  ["la raya de una persona, con su abono", { eventos: [lote([...dosDias, pagoRaya(5, 3500, { abono: 500 })])] }, da(0, 3500, 0, 3000)],
  ["la raya con lo dispersado por transferencia", { eventos: [lote([...dosDias, pagoRaya(5, 1605, { dispersion: 2395 })])] }, da(0, 4000, 0, 4000)],
  ["la raya con la dispersión estimada", { eventos: [lote([...dosDias, pagoRaya(5, 1000)]), ev("dispersion_de_raya", "2026-11-01", { nombre: "PERSONA UNO", llave: "PERSONA UNO", monto: 2000, desde: "2026-01-01" })] }, da(0, 3000, 0, 3000)],
  ["en la raya abonó más de lo que le tocaba", { eventos: [lote([...dosDias, pagoRaya(5, 1605, { abono: 2500 })])] }, da(0, 1605, 895, 0)],
  ["en la raya se le prestó junto con su pago", { eventos: [lote([...dosDias, pagoRaya(5, 300, { abono: -900 })])] }, da(0, 300, 0, 1200)],
  ["en la raya no cobró y nada más se le prestó", { eventos: [lote([pagoRaya(5, null, { abono: -100 })])] }, da(0, 0, 0, 100)],
  ["en la raya no cobró y vino a abonar", { eventos: [lote([pagoRaya(5, null, { abono: 200 })])] }, da(0, 0, 200, 0)],
  ["un préstamo que venía sumado con la raya", { eventos: [lote([{ ...HOJA, clase: "prestamo_raya", renglon: 40, fecha: SEM.hasta, llave: "pr:40", contraparte: "PERSONA UNO", monto: null, prestamo: 700, enLaRaya: true }])] }, da(0, 0, 0, 700)],
  ["la lista de lo que cada quien debe, que viene en la hoja", { eventos: [lote([{ ...HOJA, clase: "prestamo_raya", renglon: 41, fecha: SEM.hasta, llave: "pr:41", contraparte: "PERSONA UNO", monto: null, prestamo: 900, deudaAnterior: 100, saldo: 1000, lista: 1 }])] }, da(0, 0, 0, 0)],
  ["un renglón de la raya que es un préstamo", { eventos: [lote([diaRaya(6, "2026-11-09", "PRESTAMO", ""), pagoRaya(6, 700)])] }, da(0, 0, 0, 700)],
  ["un renglón de la raya que es el aguinaldo", { eventos: [lote([diaRaya(6, "2026-11-09", "PAGO DE AGUINALDO", ""), pagoRaya(6, 6000)])] }, da(0, 6000, 0, 6000)],
  ["lo chico que se pagó de la caja de la raya", { eventos: [lote([caja("DE GAS PARA MONTACARGAS", 485)])] }, da(0, 485, 0, 485)],
  ["el total de la raya, el saldo y lo que le dejaron", { eventos: [lote([caja("DE RAYAS", 60000), caja("COMENSO LA SEMANA CON ESA CANTIDAD", 5000, "entrada"), caja("ME DEJO EL PATRON PARA RAYAS", 70000, "entrada")])] }, da(0, 0, 0, 0)],
  ["un abono que entró a la caja de la raya", { eventos: [lote([caja("PAGO DE PRESTAMO", 500, "entrada")])] }, da(0, 0, 500, 0)],
  ["dinero que entró a la caja de la raya sin decir de qué", { eventos: [lote([caja("DE TOMATILLOS", 620, "entrada")])] }, da(0, 0, 620, 0)],
  // LA BÁSCULA: vender es ingreso; cobrar es dinero.
  ["una salida por báscula con precio", { eventos: [salida()] }, da(90000, 0, 0, 0)],
  ["una salida por báscula y su cobro", { eventos: [salida()], ingresos: [{ id: "g1", fecha: "2026-12-02", monto: 90000, metodo: "transferencia", salidaId: "sal-1" }] }, da(90000, 0, 90000, 0)],
  ["una salida liquidada por menos", { eventos: [salida()], ingresos: [{ id: "g1", fecha: "2026-12-02", monto: 88000, metodo: "transferencia", salidaId: "sal-1", liquidaSalida: true }] }, da(88000, 0, 88000, 0)],
  ["una salida contra lo que ya había adelantado", { eventos: [salida({ contraAdelanto: true })] }, da(90000, 0, 0, 0)],
  ["una salida sin precio", { eventos: [salida({ categorias: [{ categoria: "Primera", kg: 1000 }] })] }, da(0, 0, 0, 0)],
  ["el recibo de la luz sin pagar", { eventos: [ev("recibo_cfe", D, { pozoId: "z", desde: "2026-10-01", hasta: "2026-11-01", kwh: 100, importe: 4000 })] }, da(0, 0, 0, 0)],
  ["el flete de un envío a la bodega", { envios_bodega: [{ id: "v1", fecha: D, parcelaId: "p1", cultivo: "Ajo", cantidad: 5, unidad: "ton", costoTotal: 9000, transporte: 1500 }] }, da(0, 1500, 0, 1500)],
  // LA BODEGA: lo que tomó es venta del rancho; lo que entregó es dinero; lo que el rancho le prestó, salió.
  ["lo que la bodega le compró al rancho", { eventos: [libro({ ranchoCompra: 900 })] }, da(900, 0, 0, 0)],
  ["lo que la bodega le entregó al rancho", { eventos: [libro({ ranchoAbono: 250 })] }, da(0, 0, 250, 0)],
  ["lo que el rancho le prestó a la bodega", { eventos: [libro({ ranchoPrestamo: 100 })] }, da(0, 0, 0, 100)],
  ["las ventas, compras y sueldos de la bodega", { eventos: [libro({ provCompra: 700, provAbono: 300, sueldos: 400, gastosInternos: 50, efectivo: 1000 })] }, da(0, 0, 0, 0)],
];
for (const [que, datos, debe] of HECHOS) test(`cada_hecho_mueve_lo_suyo_y_una_sola_vez: ${que}`, () => assert.deepEqual(mueve(datos), debe));

test("todos_los_hechos_juntos_suman_lo_que_mueve_cada_uno_por_su_lado", () => {
  // Con otro identificador cada uno (y otro renglón y otra persona en la raya) para que convivan.
  const junto = {}; let i = 0; const debe = da(0, 0, 0, 0);
  const sueltos = HECHOS.filter(([q]) => /venta cobrada$|gasto general|taller|entrada al almacén|un crédito en dinero|tabla de antes|cuadrilla|semana a una persona|baja|abono aparte|flete|prestó a la bodega/.test(q));
  for (const [, datos, d] of sueltos) { i++; for (const [s, l] of Object.entries(datos)) (junto[s] ||= []).push(...l.map(x => (s === "eventos" ? x : { ...x, id: `${x.id}-${i}` }))); for (const x of Object.keys(debe)) debe[x] = sumarDinero(debe[x], d[x]); }
  assert.equal(sueltos.length, 13); assert.deepEqual(mueve(junto), debe);
});

test("lo_que_se_compro_para_un_cultivo_dice_cual_en_movimientos_aunque_se_haya_quedado_a_deber", () => {
  const e = { fecha: D, monto: 300, categoria: "insumos", destinoInsumo: "produccion", cultivo: "Chile", proveedor: "Cliente inventado" }, d = armar({ egresos: [{ ...e, id: "e1", concepto: "Costales" }, { ...e, id: "e2", concepto: "Costales fiados", metodo: "credito", creditoId: "cr1" }], creditos: [{ id: "cr1", proveedorId: "pr1", concepto: "Costales fiados", fecha: D, monto: 300, recibido: "cosas", formaPago: "cosecha", egresoId: "e2", abonos: [] }] });
  assert.deepEqual(listaDeMovimientos({ dinero: dineroDe(d).movs, data: d }).filter(f => f.tipo === "egreso").map(f => `${f.titulo}: ${f.sub}`).sort(), ["Costales fiados: Cliente inventado · Chile", "Costales: Cliente inventado · Chile"]);
});

test("la_semana_que_la_app_ya_pago_no_sale_otra_vez_por_la_raya_importada", () => {
  const liga = ev("persona_de_raya", "2026-11-01", { nombre: "PERSONA UNO", llave: "PERSONA UNO", trabajadorId: "t1" });
  const pago = (desde, hasta) => ev("pago_personal", hasta, { a: { tipo: "trabajador", id: "t1", nombre: "Persona Uno" }, desde, hasta, monto: 3500, medio: "efectivo" }), raya = lote([...dosDias, pagoRaya(5, 3500)]);
  assert.equal(mueve({ eventos: [liga, raya, pago("2026-11-09", "2026-11-14")] }).sale, 3500, "la misma semana: una vez");
  assert.equal(mueve({ eventos: [liga, raya, pago("2026-11-16", "2026-11-21")] }).sale, 7000, "otra semana: las dos");
  const d = armar({ eventos: [liga, raya, pago("2026-11-09", "2026-11-14")] }); assert.match(flujoDe(d).noContado[0].porque, /ya está pagada en Pagos al personal/, "y se dice");
});

test("lo_que_la_bodega_compro_antes_de_que_la_app_tuviera_la_nomina_se_dice_y_no_infla_la_utilidad", () => {
  const antes = ev("bod_mes_excel", "2026-12-01", { mes: "2025-06", hasta: "2025-06-30", dias: [{ dia: 5, fecha: "2025-06-05", ranchoCompra: 80000, ranchoAbono: 70000, ranchoPrestamo: 1000 }] });
  assert.deepEqual(mueve({ eventos: [antes] }), da(0, 0, 0, 0));
  const d = armar({ eventos: [antes] }); assert.equal(d.inicioDeCostos, "2026-11-02"); assert.deepEqual(d.conLaBodega.antes, { vendido: 80000, entrego: 70000, presto: 1000, desde: "2025-06-05", hasta: "2025-06-05" });
});

test("cuando_la_bodega_venda_en_la_app_sus_libros_dejan_de_contar_para_el_rancho_y_no_se_cuenta_doble", () => {
  const venta = ev("bod_venta", "2026-11-20", { folio: "F1", clienteId: "c", cliente: "Cliente", formaPago: "transferencia", total: 1000, renglones: [{ productoId: "x", nombre: "Ajo", clase: "rancho", kilos: 10, precio: 70, importe: 700 }, { productoId: "y", nombre: "Chile", clase: "terceros", kilos: 2, precio: 150, importe: 300 }] });
  const libros = ev("bod_mes_excel", "2026-12-01", { mes: "2026-11", hasta: "2026-11-30", dias: [{ dia: 12, fecha: "2026-11-12", ranchoCompra: 900 }, { dia: 20, fecha: "2026-11-20", ranchoCompra: 5555, ranchoAbono: 1000 }] });
  assert.deepEqual(mueve({ eventos: [venta, libros] }), da(900 + 700, 0, 1000, 0), "del 12, el libro; del 20 en adelante, lo vendido en la app");
});

// 24 dic: el ticket de la bodega dice «AJO #10», y a las cuentas del rancho llegaba como producto sin cultivo: el ciclo del ajo, puro costo.
test("lo_que_la_bodega_vende_del_rancho_en_la_app_dice_su_cultivo_y_llega_a_su_ciclo", () => {
  const r = (nombre, categoria, clase, importe) => ({ productoId: nombre, nombre, categoria, clase, kilos: 1, precio: importe, importe }), venta = (folio, renglones) => ev("bod_venta", "2026-11-20", { folio, clienteId: "c", cliente: "Cliente", formaPago: "efectivo", total: S(renglones.map(x => x.importe)), renglones });
  const eventos = [venta("F1", [r("AJO #10", "AJOS", "rancho", 700), r("CHILE GUAJILLO", "CHILES SECOS", "rancho", 300), r("AJO #9 (comprado)", "AJOS", "terceros", 999)]), venta("F2", [r("AJO #6", "AJOS", "rancho", 1000), r("COSTALES", "OTROS", "rancho", 50)])], d = armar({ eventos });
  assert.deepEqual(mueve({ eventos }).vende, 2050); assert.deepEqual(d.ingresosContables.filter(x => x._de === "bodega").map(x => [x.cultivo, x.monto]).sort(), [["", 50], ["Ajo", 1700], ["Chile", 300]]);
  const c = ciclosDe(d).ciclos; assert.equal(c.find(x => x.clave === "Ajo|2026").ingresos, 1700, "el ajo que se vende en noviembre es del que se cosechó este año"); assert.equal(c.find(x => x.cultivo === "Chile").ingresos, 300);
  assert.equal(new Set(d.ingresosContables.map(x => x.id)).size, d.ingresosContables.length, "cada renglón con su identificador");
  // Lo del libro de Excel no dice de qué cultivo: se queda aparte, y se dice que es de la bodega.
  const l = ciclosDe(armar({ eventos: [libro({ ranchoCompra: 900 })], ingresos: [{ id: "g1", fecha: D, monto: 40, concepto: "Chatarra", categoria: "otro_ingreso" }] })).sinCultivo; assert.deepEqual([l.ingresos, l.deLaBodega], [940, 900]);
});

test("decir_que_fue_una_venta_lo_que_entro_a_la_raya_lo_vuelve_ingreso_y_decir_que_era_del_rancho_lo_quita_del_flujo", () => {
  const l = lote([caja("DE TOMATILLOS", 620, "entrada")]), renglon = armar({ eventos: [l] }).cajaRaya.porDecir[0];
  const dicho = (que, cultivo) => decirQueEntro({ renglon, que, cultivo, quien: ADM, cuando: a("2026-12-01"), fecha: "2026-12-01", azar: az() }).evento;
  assert.deepEqual(mueve({ eventos: [l, dicho("venta", "Tomatillo")] }), da(620, 0, 620, 0));
  const f = flujoDe(armar({ eventos: [l, dicho("venta", "Tomatillo")] })); assert.deepEqual([f.detalle.ventas_caja_raya, f.detalle.ventas], [620, undefined], "con su nombre, no como si alguien la hubiera capturado"); assert.match(NOMBRE_DE_FLUJO.ventas_caja_raya, /caja de la raya/);
  assert.deepEqual(mueve({ eventos: [l, dicho("fondo")] }), da(0, 0, 0, 0));
  assert.equal(armar({ eventos: [l, dicho("prestamo")] }).cajaRaya.porDecir.length, 0);
});

test("la_nomina_sale_con_su_nombre_en_el_estado_de_resultados_y_en_el_flujo", () => {
  const d = armar({ eventos: [lote([...dosDias, pagoRaya(5, 1605, { dispersion: 2395 })])] }), r = resultadoDe(d), mo = r.lineas.find(l => l.clave === "mo");
  assert.match(mo.nombre, /^Nómina/); assert.deepEqual(mo.desglose.map(x => [x.clave, x.monto]), [["raya", 1605], ["raya_transferencia", 2395], ["tecleada", 400]]);
  const f = flujoDe(d, { desde: "2026-11-01", hasta: "2026-11-30" }); assert.deepEqual([f.detalle.nomina_raya, f.detalle.nomina_transferencia], [1605, 2395]);
});

test("el_banco_ofrece_la_nomina_dispersada_los_prestamos_y_lo_que_se_dejo_para_la_raya_no_solo_gastos_capturados", () => {
  const d = armar({ eventos: [lote([...dosDias, pagoRaya(5, 1605, { dispersion: 2395 }), diaRaya(7, "2026-11-09", "A16 SF4"), pagoRaya(7, 0, { dispersion: 2000 }), caja("ME DEJO EL PATRON PARA RAYAS", 70000, "entrada")]), ev("prestamo_entrega", D, { solicitudId: "s", trabajadorId: "t1", monto: 1500, medio: "transferencia" }), ev("pago_personal", D, { a: { tipo: "trabajador", id: "t1" }, desde: "2026-11-02", hasta: "2026-11-07", monto: 999, medio: "efectivo" })] });
  const c = candidatosDelBanco({ dinero: dineroDe(d).movs, ingresos: d.ingresos, egresos: d.egresos, dejaronParaRaya: d.cajaRaya.dejaron }), hay = (cargo, fecha) => proponerConciliacion({ movimiento: { cargo, abono: 0, fecha, concepto: "" }, candidatos: c.sale }).hay;
  assert.ok(hay(2395, "2026-11-13"), "una transferencia"); assert.ok(hay(4395, "2026-11-13"), "las de la semana en un solo cargo"); assert.ok(hay(1500, D), "un préstamo"); assert.ok(hay(70000, "2026-11-14"), "el retiro para la raya");
  assert.ok(!hay(999, D), "lo que se pagó en efectivo no pasó por el banco");
});

test("las_polizas_llevan_los_pagos_de_la_nomina_y_dejan_en_cero_los_sueldos_por_pagar", () => {
  const d = armar({ eventos: [lote([...dosDias, pagoRaya(5, 3500)]), libro({ ranchoCompra: 900 })] }), cfg = { cuentaManoObra: "MO", contraManoObra: "SPP", contraEgresos: "BANCO", cuentaPrestamos: "DEU" };
  const p = movimientosContables({ vendido: vendidoDe(d), gastado: gastadoDe(d), actividades: d.actividadesContables, dinero: dineroDe(d).movs, parcelas: d.parcelas, siembras: d.siembras }, cfg, { desde: "2026-11-05", hasta: "2026-11-30" });
  assert.equal(S(p.movimientos.filter(m => m.contracuenta === "SPP").map(m => m.monto)), 3500); assert.equal(S(p.movimientos.filter(m => m.cuenta === "SPP" && m.contracuenta === "BANCO").map(m => m.monto)), 3500);
  assert.deepEqual(p.fuera.map(x => [x.que, x.monto]), [["lo que tomó la bodega del rancho", 900]], "lo que no va se dice");
});

// 24 dic: el centro de costos salía de la etiqueta de la parcela («En descanso») y no del cultivo que decía el trabajo; y el aguinaldo pagado
// se cargaba a sueldos por pagar, donde nadie lo había abonado: esa cuenta quedaba en negativo.
test("en_las_polizas_el_centro_de_costos_es_el_mismo_cultivo_que_en_los_ciclos", () => {
  const act = (id, mas) => ({ id, fecha: D, tipo: "Riego", registradoPor: { tipo: "externo", id: "x" }, costoMO: 100, costoTotal: 100, parcelaId: "p1", ...mas });
  const d = normalizeData({ ...structuredClone(BASE), parcelas: [{ id: "p1", nombre: "SF 4", cultivo: "En descanso" }, { id: "p2", nombre: "SF 5", cultivo: "Alfalfa" }], actividades: [act("a", { cultivo: "Jitomate" }), act("b", {}), act("c", { parcelaId: "p2" }), act("d", { parcelaId: "p2", fecha: "2026-06-01" })], siembras: [{ id: "s", parcelaId: "p2", cultivoNombre: "Chile mirasol", fechaSiembra: "2026-05-01", fechaCosechaReal: "2026-07-01", estado: "cosechada" }],
    ingresos: [{ id: "v", fecha: D, monto: 900, concepto: "Venta", parcelaId: "p1", cultivo: "Chile mirasol" }] });
  const m = movimientosContables({ vendido: vendidoDe(d), gastado: [], actividades: d.actividadesContables, dinero: [], parcelas: d.parcelas, siembras: d.siembras }, {}).movimientos, de = (tipo) => m.filter(x => x.tipo === tipo).map(x => x.cultivo).sort();
  assert.deepEqual([de("costoMO"), de("ingreso")], [["", "Alfalfa", "Chile", "Jitomate"], ["Chile"]]);
});
test("en_las_polizas_el_aguinaldo_que_se_paga_no_deja_en_negativo_los_sueldos_por_pagar", () => {
  const d = armar({ eventos: [ev("pago_prestacion", "2026-12-18", { personaId: "t1", concepto: "aguinaldo", monto: 5000, medio: "efectivo" }), ev("pago_bono", "2026-12-18", { personaId: "t1", bonoId: "b", monto: 300, medio: "efectivo" })] });
  const saca = (cfg) => movimientosContables({ vendido: [], gastado: [], actividades: [], dinero: dineroDe(d).movs, parcelas: d.parcelas }, { cuentaManoObra: "MO", contraManoObra: "SPP", contraEgresos: "BANCO", ...cfg }).movimientos.map(x => [x.cuenta, x.contracuenta, x.monto]);
  assert.deepEqual(saca({}).sort(), [["MO", "BANCO", 300], ["MO", "BANCO", 5000]], "sin cuenta propia, es costo el día que se paga"); assert.deepEqual(saca({ cuentaPrestaciones: "PROV" }).sort(), [["MO", "BANCO", 300], ["PROV", "BANCO", 5000]]);
  // El aguinaldo que viene como un renglón de la raya sí trae su costo: ése se paga contra sueldos por pagar, y queda en cero.
  const r = armar({ eventos: [lote([{ ...diaRaya(5, "2026-12-14", "AGUINALDO", null), observacion: "AGUINALDO" }, pagoRaya(5, 2000)])] }), q = movimientosContables({ vendido: [], gastado: [], actividades: r.costoRaya.actividades, dinero: dineroDe(r).movs, parcelas: r.parcelas }, { cuentaManoObra: "MO", contraManoObra: "SPP", contraEgresos: "BANCO" }).movimientos;
  assert.deepEqual([S(q.filter(x => x.contracuenta === "SPP").map(x => x.monto)), S(q.filter(x => x.cuenta === "SPP").map(x => x.monto))], [2000, 2000]);
});

// 24 dic: a «¿cuánto le pagamos a…?» el asistente contestaba sólo lo de las semanas en que la raya traía su apodo; lo del año entero, con su apellido, no salía.
test("lo_pagado_con_la_raya_va_con_el_nombre_de_su_ficha_y_no_se_junta_a_quien_nadie_ha_dicho_quien_es", () => {
  const liga = ligarPersonaDeRaya({ nombre: "PERSONA UNO", trabajadorId: "t1", trabajadores: [{ id: "t1", nombre: "Apodo" }], quien: ADM, cuando: "2026-12-20T18:00:00Z", fecha: "2026-12-20", azar: 0.1 }).evento;
  const d = armar({ trabajadores: [{ id: "t1", nombre: "Apodo", activo: true }, { id: "t2", nombre: "Dos", activo: true }], eventos: [liga, lote([...dosDias, pagoRaya(5, 3500), diaRaya(7, "2026-11-09", "A16 SF4"), { ...pagoRaya(7, 1000), contraparte: "DOS" }, diaRaya(9, "2026-11-09", "A16 SF4"), { ...pagoRaya(9, 200), contraparte: "OTRA PERSONA" }])] });
  assert.deepEqual(dineroDe(d).movs.filter(m => m.grupo === "nomina").map(m => [m.quien, m.monto]), [["Apodo", 3500], ["DOS (raya, falta decir quién es)", 1000], ["OTRA PERSONA", 200]]);
  const l = listaDeMovimientos({ dinero: dineroDe(d).movs, data: d }); assert.equal(totalesDe(filtrarMovimientos(l, { busca: "apodo" })).salio, 3500, "se encuentra por como se le dice");
  assert.ok(l.filter(f => f.grupo === "trabajo").every(f => !/PERSONA UNO/i.test(JSON.stringify([f.sub, (f.personas || []).map(p => p.quien)]))), "y su trabajo va con ese mismo nombre");
});
test("movimientos_ensena_el_trabajo_y_lo_cancelado_sin_sumarlos_y_la_raya_junta_por_semana", () => {
  const d = armar({ egresos: [{ id: "e1", fecha: D, monto: 50, concepto: "Se canceló", cancelado: true }], eventos: [lote([...dosDias, pagoRaya(5, 3500), diaRaya(7, "2026-11-09", "A16 SF4"), { ...pagoRaya(7, 1000), contraparte: "PERSONA DOS" }])] });
  const l = listaDeMovimientos({ dinero: dineroDe(d).movs, data: d }), raya = l.filter(f => f.grupo === "nomina");
  assert.equal(raya.length, 1); assert.equal(raya[0].monto, 4500); assert.deepEqual(raya[0].personas.map(p => p.quien), ["PERSONA UNO (raya, falta decir quién es)", "PERSONA DOS"], "hay una ficha que se llama igual y nadie ha dicho que es ella");
  const suyo = filtrarMovimientos(l, { busca: "persona dos" }), pago = suyo.find(f => f.grupo === "nomina");
  assert.deepEqual([pago.monto, totalesDe(suyo).salio], [1000, 1000], "al buscar a una persona, el total es lo que se le pagó a ella, no la raya completa"); assert.match(pago.sub, /de 2 personas · PERSONA DOS/);
  const trabajo = l.find(f => f.grupo === "trabajo" && f.fecha === "2026-11-09"); assert.equal(trabajo.personas.length, 2, "el trabajo va junto por día, lugar y actividad, con quiénes"); assert.equal(totalesDe(l).sinMover, 400 + 4500);
  assert.ok(l.some(f => f.reg?.id === "e1" && f.cancelado && !f.lado) && l.some(f => f.grupo === "trabajo" && !f.lado)); assert.equal(totalesDe(l).salio, 4500);
});

/* ════════════ EL CANDADO ════════════ */
// Qué mueve cada tipo de evento. Al nacer uno nuevo hay que decirlo aquí: si trae dinero, además va su renglón en HECHOS y su
// lugar en src/dineroMovido.js (o en cuentas.js si es costo). «Sin decidir» no se puede quedar.
const MUEVEN_DINERO = new Set(["pago_personal", "pago_prestacion", "pago_baja", "pago_bono", "socio_pago", "socio_sueldo", "socio_descuento", "prestamo_entrega", "abono_prestamo", "historico_lote", "dispersion_de_raya", "caja_raya_dicha", "salida_bascula", "bod_mes_excel", "bod_venta", "lista_nomina", "bono_personal"]);
const NO_MUEVEN = {
  "se cobra o se paga en otro hecho, o sólo autoriza": ["prestamo_solicitud", "prestamo_autorizacion", "prestamo_rechazo", "prestamo_saldo_inicial", "prestacion_determinada", "prestacion_saldo_inicial", "baja_personal", "bono_revision", "recibo_personal", "recibo_cfe", "confirmacion_pagos", "lista_firmada", "cierre_semana", "reapertura_semana", "cierre_mes", "reapertura_mes", "salario_minimo", "horas_reconocidas"],
  "es de la bodega y no del rancho (lo del rancho entra por bodegaYRancho.js)": ["bod_adelanto", "bod_ajuste", "bod_cajero", "bod_cajero_cambio", "bod_cajero_pin", "bod_cajero_pin_borrar", "bod_categoria_gasto", "bod_cierre", "bod_cliente", "bod_cliente_antes", "bod_cobro", "bod_compra", "bod_conteo", "bod_corte_anterior", "bod_dia_antes", "bod_empleado", "bod_entrada", "bod_entrega", "bod_factura_hecha", "bod_factura_pedida", "bod_fondo", "bod_forma_corregida", "bod_gasto", "bod_cliente_fiscal", "bod_historico", "bod_negocio", "bod_nomina", "bod_nota_anterior", "bod_pago_proveedor", "bod_precio", "bod_producto", "bod_proveedor", "bod_retiro", "bod_saldo_proveedor", "bod_saldo_rancho", "rancho_costo_kilo"],
  "sólo lleva la lista de lo que se metió de un jalón: cada cosa cuenta en su propio registro": ["paquete_metido"],
  "dice a dónde va lo que la raya ya trae pagado (src/trabajoDeRaya.js): el total no cambia": ["trabajo_de_raya"],
  "no trae dinero": ["act_actividad", "act_equivalencia", "act_requisito", "ausencia", "avance_trabajo", "cierre_jornada", "reapertura_jornada", "clave_aprendida", "clave_parcela", "conversacion", "conversacion_cambio", "copia_descargada", "corte_bodega", "descompostura", "maquina_reparada", "maquina_de_raya", "diagnostico_campo", "hipotesis_ia", "lectura_satelital", "limite_geo", "muestra_campo", "nutri_analisis", "nutri_bitacora", "nutri_bitacora_retiro", "nutri_composicion", "nutri_meta", "nutri_orden", "opinion_proceso", "org_adscripcion", "org_adscripcion_fin", "org_apoyo", "org_cargo", "org_cargo_fin", "org_unidad", "org_unidad_cambio", "org_unidad_cierre", "parcela_ficha", "persona_de_raya", "pozo_ficha", "recomendacion_ia", "revision_recomendacion", "riego", "visita_campo"],
};
test("un_tipo_de_evento_nuevo_no_se_queda_sin_decir_si_mueve_dinero", () => {
  const dicho = new Set([...MUEVEN_DINERO, ...Object.values(NO_MUEVEN).flat()]), hay = new Set();
  for (const f of readdirSync(new URL(".", import.meta.url)).filter(f => f.endsWith(".js") && !f.endsWith(".test.js"))) for (const m of readFileSync(new URL(f, import.meta.url), "utf8").matchAll(/\bT_[A-Z_]+ *= *"([a-z_0-9]+)"/g)) hay.add(m[1]);
  assert.ok(hay.size > 100); assert.deepEqual([...hay].filter(t => !dicho.has(t)), [], "di en coherencia.test.js si este hecho mueve dinero, y si sí, agrégalo a src/dineroMovido.js");
});
const TABLAS_CON_DINERO = new Set(["actividades", "ingresos", "egresos", "compras", "entradas_inv", "prestamos", "cajachica", "creditos", "envios_bodega", "maquinaria", "inventario", "eventos"]);
const TABLAS_SIN_CUENTA = { embarques: "su cobro nace como ingreso al liquidarlo", bonificaciones: "la pantalla vieja: ya no captura", solicitudes_compra: "al recibirla nacen su gasto y su entrada", aportaciones: "ninguna pantalla la captura todavía", estados_cuenta: "es lo que dice el banco: se cruza, no se suma", lecturas: "un papel leído: su gasto es otro registro", trabajadores: "su sueldo es un dato, no un pago", encargados: "igual", cuadrillas: "igual", externos: "igual" };
test("una_tabla_nueva_no_se_queda_sin_decir_si_trae_dinero", () => {
  const sinDinero = new Set(["ranchos", "parcelas", "cultivos", "siembras", "incidencias", "cosechas", "bitacora", "avances_fase", "tareas", "proveedores", "ciclos", "asistencia", "agronomos", "aplicaciones", "terminados", "corridas", "estibas", "config_contpaqi", "config_emisor", "config_seguridad", "control_corrida", "archivos", "patrones_lectura", "titulares", "bolsas", "animales", "pesajes", "tratamientos", "potreros", "auditoria", "indicaciones", "chat", "vuelos"]);
  assert.deepEqual(Object.keys(INITIAL).filter(k => Array.isArray(INITIAL[k]) && !k.startsWith("_") && !TABLAS_CON_DINERO.has(k) && !TABLAS_SIN_CUENTA[k] && !sinDinero.has(k)), []);
});
test("ninguna_pantalla_vuelve_a_sumar_por_su_lado_lo_capturado_como_si_fuera_todo", () => {
  // `data.ingresos` y `data.egresos` son lo CAPTURADO: sirven para enseñarlo, corregirlo o cruzarlo. Las cuentas leen
  // `vendidoDe`, `gastadoDe`, `dineroDe`. Si una pantalla nueva suma lo capturado, se dice aquí por qué.
  const puede = new Set(["piezas.jsx", "App.jsx", "pantallas/AdminContabilidad.jsx", "pantallas/EstadoDeCuenta.jsx", "pantallas/SociosYBolsas.jsx", "pantallas/ImportarDocumentos.jsx", "pantallas/RespaldoDatos.jsx", "pantallas/PuntoDeVenta.jsx", "pantallas/SalidasBascula.jsx", "partes/dinero.jsx"]);
  const mira = (d) => readdirSync(new URL(d || ".", import.meta.url)).filter(f => /\.jsx$/.test(f)).map(f => d + f), culpables = [];
  for (const f of [...mira(""), ...mira("pantallas/"), ...mira("partes/")]) if (!puede.has(f) && /(delRancho|vivos)\(data\.(ingresos|egresos)\)/.test(readFileSync(new URL(f, import.meta.url), "utf8"))) culpables.push(f);
  assert.deepEqual(culpables, []);
});

test("lo_entregado_contra_un_adelanto_se_le_baja_a_su_deuda_una_sola_vez_y_no_mueve_dinero_otra_vez", () => {
  const eventos = [salida({ contraAdelanto: true })], credito = { id: "cr1", concepto: "Adelanto", proveedor: "Cliente Inventado", fecha: "2026-09-01", monto: 100000, recibido: "dinero", formaPago: "cosecha", abonos: [], estado: "activo" };
  const sin = armar({ eventos }), ventas = (d) => ventasPorBascula(salidasDe(d.eventos), d.ingresos);
  const [e] = entregasPorBajar({ ventas: ventas(sin) }); assert.deepEqual([e.cliente, e.total, e.salidas.length, e.creditos], ["Cliente inventado", 90000, 1, []], "sin la deuda capturada, se dice");
  const con = armar({ eventos, creditos: [credito] }), [f] = entregasPorBajar({ ventas: ventas(con), creditos: con.creditos }); assert.deepEqual([f.creditos.map(c => c.id), f.saldo], [["cr1"], 100000]);
  assert.deepEqual(mueve({ eventos, creditos: [credito] }), da(90000, 0, 100000, 0), "el adelanto entró el día que lo dieron; la cosecha es venta el día que salió");
  const bajado = bajarDeLasDeudas(f, { quien: ADM }); assert.deepEqual([bajado.length, bajado[0].abonos.length, bajado[0].abonos[0].tipo, bajado[0].abonos[0].monto, bajado[0].estado], [1, 1, "cosecha", 90000, "activo"]);
  assert.deepEqual(entregasPorBajar({ ventas: ventas(con), creditos: bajado }), [], "ya no se ofrece"); assert.deepEqual(mueve({ eventos, creditos: bajado }), da(90000, 0, 100000, 0), "pagar con cosecha no saca dinero");
});

test("corregirle_el_precio_a_una_entrega_ya_cobrada_o_ya_bajada_de_una_deuda_no_la_vuelve_a_contar", () => {
  // Al ponerle precio, la salida nace de nuevo (corrige a la anterior) con otro identificador: su cobro y su abono seguían
  // apuntando a la de antes, así que la venta se contaba dos veces y la entrega se ofrecía bajar completa otra vez.
  const s = salida(), otra = (e, precioKg) => { const r = corregirEvento(e, { datos: { categorias: [{ categoria: "Primera", kg: 1000, precioKg }] } }, { motivo: "Se supo el precio", quien: ADM, cuando: a("2026-11-20"), azar: az() }); return [r.anterior, r.nuevo]; };
  const cobro = { id: "g1", fecha: "2026-11-15", monto: 90000, metodo: "transferencia", salidaId: "sal-1" }, [x1, x2] = otra(s, 95);
  assert.deepEqual(mueve({ eventos: [x1, x2], ingresos: [cobro] }), da(95000, 0, 90000, 0), "vendió 95,000 y ha cobrado 90,000");
  const [v] = ventasPorBascula(salidasDe([x1, x2]), [cobro]); assert.deepEqual([v.cobrado, v.falta, v.salida.antes], [90000, 5000, ["sal-1"]]);
  const c = salida({ contraAdelanto: true }), credito = { id: "cr1", proveedor: "Cliente Inventado", concepto: "Adelanto", fecha: "2026-09-01", monto: 200000, recibido: "dinero", formaPago: "cosecha", abonos: [], estado: "activo" }, por = (eventos, creditos) => entregasPorBajar({ ventas: ventasPorBascula(salidasDe(eventos)), creditos });
  const [ya] = bajarDeLasDeudas(por([c], [credito])[0]), [y1, y2] = otra(c, 95), [falta] = por([y1, y2], [ya]); assert.deepEqual([falta.total, falta.salidas.length], [5000, 1], "sólo la diferencia");
  const [listo] = bajarDeLasDeudas(falta), [z1, z2] = otra(y2, 95); assert.deepEqual(listo.abonos.map(x => [x.id, x.monto]), [["ab-sal-1", 90000], ["ab-sal-1-2", 5000]]); assert.deepEqual(por([y1, z1, z2], [listo]), [], "corregida dos veces, y ya no falta nada");
});

test("lo_que_dio_el_cliente_segun_su_hoja_deja_su_deuda_su_dinero_y_su_gasto_y_nada_cuenta_dos_veces", () => {
  // Un adeudo de 100,000, un préstamo de 20,000 y 1,500 en costales; se le entregaron 90,000 de chile.
  const pagos = [["2026-10-30", "Adeudo", 100000], ["2026-10-30", "Costales", 1500], ["2026-11-06", "Prestamo", 20000]].map(([fecha, concepto, monto]) => ({ cliente: "Cliente inventado", fecha, concepto, monto }));
  const d = { eventos: [salida({ contraAdelanto: true })], creditos: [], egresos: [], proveedores: [...BASE.proveedores] }, mete = (ops) => { for (const o of ops) d[o.sec] = o.tipo === "add" ? [...d[o.sec], o.item] : d[o.sec].map(x => (x.id === o.item.id ? o.item : x)); };
  for (const f of deudasDeLaHoja({ pagos })) { const r = deudaNueva({ ...f, proveedor: f.cliente, formaPago: "cosecha", paraQue: "produccion", cultivo: "Chile" }, { proveedores: d.proveedores, quien: ADM, hoy: "2026-12-24" }); assert.equal(r.ok, true, r.dice); mete(r.ops); }
  assert.deepEqual([d.proveedores.length, d.creditos.length, d.egresos.length], [2, 3, 1], "una ficha para el cliente, tres deudas y el gasto de los costales");
  assert.deepEqual(mueve(d), da(90000, 1500, 120000, 0));
  const n = armar(d), [e] = entregasPorBajar({ ventas: ventasPorBascula(salidasDe(n.eventos), n.ingresos), creditos: n.creditos, proveedores: n.proveedores }); assert.deepEqual([e.total, e.saldo], [90000, 121500]);
  mete(bajarDeLasDeudas(e, { quien: ADM }).map(item => ({ tipo: "upd", sec: "creditos", item }))); assert.deepEqual(mueve(d), da(90000, 1500, 120000, 0), "bajárselo no mueve ninguna cuenta: sólo dice cuánto queda");
  assert.equal(sumarDinero(d.creditos.map(c => c.monto - (c.abonos || []).reduce((s, a) => s + a.monto, 0))), 31500);
});

test("lo_fiado_sale_en_movimientos_con_su_porque_y_no_suma_a_lo_que_salio", () => {
  const d = armar({ creditos: [{ id: "cr1", proveedorId: "pr1", fecha: D, monto: 5000, recibido: "cosas", formaPago: "dinero", egresoId: "e1", abonos: [] }], egresos: [{ id: "e1", fecha: D, monto: 5000, concepto: "Fertilizante", categoria: "otro", metodo: "credito", creditoId: "cr1" }] });
  const l = listaDeMovimientos({ dinero: dineroDe(d).movs, data: d }), f = l.find(x => x.reg?.id === "e1"); assert.deepEqual([f.lado, totalesDe(l).salio], [null, 0]); assert.match(f.noEs, /fiado/); assert.equal(flujoDe(d).fiado, 5000, "el flujo dice cuánto se compró fiado en ese periodo");
});

test("en_las_polizas_lo_fiado_va_contra_la_cuenta_de_proveedores_y_se_salda_al_abonar_si_esa_cuenta_esta_dicha", () => {
  const d = armar({ creditos: [{ id: "cr1", proveedorId: "pr1", concepto: "Fertilizante", fecha: D, monto: 5000, recibido: "cosas", formaPago: "dinero", egresoId: "e1", abonos: [{ id: "ab1", fecha: "2026-11-20", monto: 2000 }, { id: "ab2", fecha: "2026-11-21", monto: 700, tipo: "cosecha" }] }, { id: "cr2", proveedorId: "pr1", concepto: "Adelanto", fecha: D, monto: 9000, recibido: "dinero", formaPago: "cosecha", abonos: [] }], egresos: [{ id: "e1", fecha: D, monto: 5000, concepto: "Fertilizante", categoria: "otro", metodo: "credito", creditoId: "cr1" }] });
  const saca = (cfg) => movimientosContables({ vendido: vendidoDe(d), gastado: gastadoDe(d), actividades: [], dinero: dineroDe(d).movs, fiados: dineroDe(d).fiados, parcelas: d.parcelas, siembras: d.siembras }, { cuentaEgresos: "GASTO", contraEgresos: "BANCO", ...cfg }, { desde: "2026-11-01", hasta: "2026-11-30" });
  const con = saca({ cuentaCreditos: "PROV" }), saldo = (c) => sumarDinero(con.movimientos.filter(m => m.contracuenta === c).map(m => m.monto)) - sumarDinero(con.movimientos.filter(m => m.cuenta === c).map(m => m.monto));
  assert.deepEqual(con.movimientos.map(m => [m.tipo, m.cuenta, m.contracuenta, m.monto]), [["egreso", "GASTO", "PROV", 5000], ["credito", "BANCO", "PROV", 9000], ["credito", "PROV", "BANCO", 2000]]); assert.equal(saldo("PROV"), 12000, "lo que se debe: 5,000 + 9,000 − 2,000"); assert.deepEqual(con.fuera, []);
  const sin = saca({}); assert.deepEqual(sin.movimientos.map(m => [m.cuenta, m.contracuenta, m.monto]), [["GASTO", "BANCO", 5000]], "sin esa cuenta va como hasta ahora"); assert.deepEqual(sin.fuera.map(x => [x.que, x.monto]), [["créditos y sus abonos", 11000]]);
});

// 24 dic: lo entregado a quien ya había adelantado salía cargado al banco, como si hubiera entrado dinero, y la cuenta de acreedores no bajaba.
test("en_las_polizas_lo_que_se_le_entrega_a_quien_ya_habia_adelantado_baja_su_deuda_y_no_entra_al_banco", () => {
  const venta = nuevaSalida({ datos: { cultivo: "Chile", parcelaId: "p1", cliente: "Cliente Inventado", contraAdelanto: true, pesadas: [{ neto: 1000 }], categorias: [{ categoria: "Primera", kg: 1000, precioKg: 90 }] }, quien: { id: "u1", nombre: "Admin" }, cuando: "2026-11-12T18:00:00.000Z", fecha: "2026-11-12", id: "sal-1" }).evento;
  let d = armar({ eventos: [venta], creditos: [{ id: "cr1", proveedor: "Cliente Inventado", concepto: "Adelanto", fecha: D, monto: 100000, recibido: "dinero", formaPago: "cosecha", abonos: [] }] }); const [e] = entregasPorBajar({ ventas: ventasPorBascula(salidasDe(d.eventos)), creditos: d.creditos }); d = { ...d, creditos: bajarDeLasDeudas(e) };
  const saca = (cfg) => movimientosContables({ vendido: vendidoDe(d), gastado: gastadoDe(d), actividades: [], dinero: dineroDe(d).movs, fiados: dineroDe(d).fiados, parcelas: d.parcelas, siembras: [] }, { cuentaIngresos: "VENTAS", contraIngresos: "BANCO", contraEgresos: "BANCO", ...cfg }), con = saca({ cuentaCreditos: "ACREEDORES" });
  assert.deepEqual(con.movimientos.map(m => [m.tipo, m.cuenta, m.contracuenta, m.monto]), [["credito", "BANCO", "ACREEDORES", 100000], ["ingreso", "VENTAS", "ACREEDORES", 90000]], "al banco sólo entraron los 100,000, y queda debiendo 10,000"); assert.deepEqual(con.fuera, []);
  const sin = saca({}); assert.deepEqual(sin.movimientos, []); assert.deepEqual(sin.fuera.map(x => [x.que, x.monto]).sort((a, b) => a[1] - b[1]), [["ventas que se fueron a pagar una deuda (no entró dinero)", 90000], ["créditos y sus abonos", 100000]], "sin esa cuenta no se inventa: se dice");
});

test("lo_que_hay_que_pagar_en_la_semana_sale_solo_y_lo_ya_pagado_no_se_pide_otra_vez", () => {   // cuánto falta de la raya sale de `loQueFaltaDeLaSemana` (semanaDePago.test.js)
  const raya = { desde: "2026-11-09", hasta: "2026-11-15", falta: 7500, estimado: true };
  const creditos = [{ id: "a", concepto: "Fertilizante", monto: 5000, abonos: [{ id: "x", monto: 1000 }], vencimiento: "2026-11-12", estado: "activo" }, { id: "b", concepto: "Otra", monto: 900, vencimiento: "2027-01-01", estado: "activo" }, { id: "c", concepto: "Cancelada", monto: 700, vencimiento: "2026-11-01", cancelado: true }];
  const l = loQueHayQuePagar({ raya, aguinaldo: { anio: 2026, falta: 800 }, creditos });
  assert.deepEqual(l.map(x => [x.de, x.monto]), [["raya", "7500"], ["luz", ""], ["aguinaldo", "800"], ["deuda", "4000"]]); assert.match(l[3].concepto, /Fertilizante \(se venció el 12 nov 2026\)/);
  assert.deepEqual(loQueHayQuePagar({ raya: { ...raya, falta: 0 } }).map(x => x.monto), ["", ""], "ya pagada");
  assert.deepEqual(loQueHayQuePagar({ raya: { ...raya, falta: 200, estimado: false, cuadrillas: { falta: 900 } } }).map(x => [x.concepto, x.monto]).slice(0, 2), [["Raya de la semana (lo que falta entregar)", "200"], ["Cuadrillas y temporales (lo registrado)", "900"]]);
});

/* ════════════ CUENTAS QUE NO TENÍAN PRUEBA CON SU NOMBRE (23 dic) ════════════ */
test("la_nomina_dice_que_fue_en_efectivo_que_por_transferencia_y_que_es_estimado_y_suma_exacto", () => {
  const raya = (id, costoMO, r) => ({ id, costoMO, _deRaya: r }), l = [raya("1", 100.01, { pagoSemana: 1000, dispersion: 0 }), raya("2", 400, { pagoSemana: 1605, dispersion: 2395 }), raya("3", 300, { pagoSemana: 1000, dispersion: 2000, estimado: true }), { id: "4", costoMO: 50, _deEventos: ["e"] }, { id: "5", costoMO: 7 }, { id: "6", costoMO: 0 }];
  const d = Object.fromEntries(desgloseDeManoDeObra(l).map(x => [x.clave, x.monto]));
  assert.deepEqual(d, { raya: 360.51, raya_transferencia: 239.5, raya_estimada: 200, registrada: 50, tecleada: 7 }); assert.equal(sumarDinero(Object.values(d)), 857.01); assert.deepEqual(desgloseDeManoDeObra([]), [], "lo que no hay no sale en cero");
});

test("un_ingreso_tecleado_que_puede_ser_la_misma_venta_de_la_bascula_o_lo_que_entrego_la_bodega_se_dice_y_no_se_quita", () => {
  const s = salidasDe([salida()]), bodega = { entrego: [{ id: "b1", fecha: "2026-11-20", monto: 5000 }] }, g = (mas) => ({ id: "g", fecha: "2026-11-15", monto: 90000, ...mas }), de = (x) => quizaYaContado(x, { salidas: s, bodega }).map(y => y.de);
  assert.deepEqual(de(g()), ["bascula"]); assert.deepEqual(de(g({ fecha: "2026-11-26" })), [], "a más de quince días ya no"); assert.deepEqual(de(g({ monto: 89999 })), []); assert.deepEqual(de(g({ salidaId: "sal-1" })), [], "el que ya está ligado no está repetido");
  assert.deepEqual([de(g({ monto: 5000, fecha: "2026-11-22" })), de(g({ monto: 5000, fecha: "2026-11-25" }))], [["bodega"], []]);
  assert.deepEqual(ingresosQuizaDobles({ ingresos: [g(), g({ id: "h", monto: 12 }), g({ id: "c", cancelado: true })], salidas: s, bodega }).map(x => x.ingreso.id), ["g"], "lo cancelado no se pregunta");
});

test("a_quien_no_le_llega_lo_de_la_bodega_se_le_dice_que_su_resultado_va_sin_eso", () => {
  const sin = armar(), con = armar({ eventos: [libro({ ranchoCompra: 900 })] });
  assert.deepEqual(["finanzas", "agronomo", "encargado", "dueno", "admin", undefined].map(r => faltaLaBodega(sin, r)), [true, true, true, false, false, false]); assert.equal(faltaLaBodega(con, "finanzas"), false, "si le llega, no se dice");
});

test("un_gasto_igual_a_uno_de_la_caja_de_la_raya_es_el_mismo_salvo_que_alguien_diga_que_son_dos", () => {
  // Con el mismo importe a tres días o menos se da por el mismo y cuenta una vez. Pero si alguien contestó «es otra» (Facturas), son dos.
  const raya = lote([caja("DE GAS PARA MONTACARGAS", 485)]), gasto = { id: "eg1", fecha: SEM.hasta, monto: 485, concepto: "Gas", categoria: "otro" }, sinEso = medir(armar()), con = (mas) => { const x = medir(armar({ eventos: [raya], egresos: [{ ...gasto, ...mas }] })); return [x.cuesta - sinEso.cuesta, x.sale - sinEso.sale]; };
  assert.deepEqual(con({}), [485, 485]); assert.deepEqual(con({ distintoDe: ["caja-raya:c:DE GAS PARA MONTACARGAS"] }), [970, 970]); assert.deepEqual(con({ distintoDe: ["caja-raya:otra"] }), [485, 485], "de otra cosa no");
});

test("un_prestamo_o_un_abono_de_la_caja_de_la_raya_que_tambien_se_capturo_en_prestamos_sale_una_sola_vez", () => {
  const presto = (fecha, monto) => [ev("prestamo_solicitud", fecha, { trabajadorId: "t1", monto }), ev("prestamo_entrega", fecha, { solicitudId: "s", trabajadorId: "t1", monto, medio: "efectivo" })], enCaja = lote([caja("PRESTAMO A PERSONA UNO", 800)]);
  assert.deepEqual(mueve({ eventos: [enCaja] }), da(0, 0, 0, 800)); assert.deepEqual(mueve({ eventos: [enCaja, ...presto("2026-11-12", 800)] }), da(0, 0, 0, 800), "el mismo importe, la misma semana: es el mismo"); assert.deepEqual(mueve({ eventos: [enCaja, ...presto("2026-12-05", 800)] }), da(0, 0, 0, 1600), "tres semanas después es otro");
  const abono = (monto) => ev("abono_prestamo", "2026-11-13", { prestamoId: "s", trabajadorId: "t1", monto }), entro = lote([caja("PAGO DE PRESTAMO", 500, "entrada")]);
  assert.deepEqual(mueve({ eventos: [entro, abono(500)] }), da(0, 0, 500, 0)); assert.deepEqual(mueve({ eventos: [entro, abono(300)] }), da(0, 0, 800, 0), "de otro importe, son dos");
});

test("las_vacaciones_que_dice_la_raya_de_quien_tiene_cuenta_no_son_costo_otra_vez_y_quedan_como_tomadas", () => {
  // Su cuenta de prestaciones ya fue cargando al costo las vacaciones que generó; la raya las volvía a cargar el día que las tomó.
  const t1 = { ...BASE.trabajadores[0], modalidadPago: "fijo", fechaIngreso: "2024-01-15", sinPrestaciones: undefined }, liga = ev("persona_de_raya", "2026-11-01", { nombre: "PERSONA UNO", llave: "PERSONA UNO", trabajadorId: "t1" });
  const raya = lote([diaRaya(5, "2026-11-09", "A16 SF4"), diaRaya(5, "2026-11-10", "VACACIONES", "VAC"), pagoRaya(5, 1000)]);
  const sin = armar({ trabajadores: [t1], eventos: [liga] }), con = armar({ trabajadores: [t1], eventos: [liga, raya] }), suelta = armar({ trabajadores: [t1], eventos: [raya] });
  const costo = (d) => medir(d).cuesta, cuenta = (d) => d.prestaciones.cuentas.find(c => c.personaId === "t1");
  assert.equal(sumarDinero(costo(con), -costo(sin)), 500, "sólo el día que trabajó"); assert.equal(sumarDinero(flujoDe(con).egresos, -flujoDe(sin).egresos), 1000, "el dinero de la semana salió completo");
  assert.match(con.costoRaya.noContado[0].porque, /Son sus vacaciones: su costo ya se fue cargando/); assert.deepEqual(con.costoRaya.vacaciones, [{ trabajadorId: "t1", fecha: "2026-11-10", monto: 500 }]);
  assert.deepEqual([cuenta(con).dias.tomados, cuenta(con).dias.deLaRaya, cuenta(sin).dias.tomados], [1, 1, 0]); assert.equal(sumarDinero(cuenta(sin).conceptos.vacaciones.pendiente, -cuenta(con).conceptos.vacaciones.pendiente), 500, "y ya no se le deben");
  assert.equal(sumarDinero(costo(suelta), -costo(armar({ trabajadores: [t1] }))), 1000, "mientras nadie diga quién es, se cuenta todo a la vista");
  const falta = ev("ausencia", "2026-11-10", { trabajadorId: "t1", clase: "vacaciones", paga: true }), dos = armar({ trabajadores: [t1], eventos: [liga, raya, falta] });
  assert.equal(cuenta(dos).dias.tomados, 1, "el mismo día dicho en la app y en la raya es uno solo");
});

test("al_registrar_el_aguinaldo_de_la_hoja_el_costo_queda_en_lo_que_de_verdad_se_dio_y_el_dinero_no_sale_dos_veces", () => {
  const SEMDIC = { documento: "bit.xlsx", hoja: "Nomina 19Dic26", semana: { desde: "2026-12-14", hasta: "2026-12-19" } }, HOY = "2026-12-23";
  const personas = [{ id: "t1", nombre: "Persona Uno", sueldo_dia: 400, activo: true, fechaIngreso: "2020-01-15" }, { id: "t2", nombre: "Persona Dos", sueldo_dia: 400, activo: true }];   // de la segunda nadie sabe desde cuándo
  const ag = (n, contraparte, aguinaldo, mas = {}) => ({ ...SEMDIC, clase: "raya_aguinaldo", renglon: n, fecha: "2026-12-19", llave: `ag:${n}`, contraparte, aguinaldo, adeudos: 0, transferencia: 0, monto: null, ...mas });
  const hoja = ev("historico_lote", "2026-12-20", { docId: "d2", documento: "bit.xlsx", renglones: [ag(7, "Persona Uno", 9000, { adeudos: 2000 }), ag(8, "Persona Dos", 4000)] });
  const enero = [{ ...BASE.actividades[0], id: "a1", fecha: "2025-12-30" }];   // la app tiene la nómina de todo 2026
  const antes = armar({ trabajadores: personas, actividades: enero, eventos: [hoja] }), sinHoja = armar({ trabajadores: personas, actividades: enero });
  const h = hojaDeAguinaldo({ anio: 2026, corte: "2026-12-31", personas, dicho: aguinaldoEnLaHoja(antes.eventos, 2026, { personas }), cuentas: antes.prestaciones.cuentas, eventos: antes.eventos, reglas: antes.prestaciones.reglas, remuneraciones: antes.prestaciones.remuneraciones });
  const r = registrarDeLaHoja({ h, dicho: h.dicho, permitidoDeterminar: () => true, permitidoPagar: () => true, eventos: antes.eventos, autorizo: "Administración", quien: ADM, cuando: a(HOY), hoy: HOY, azar: 0.5 }); assert.equal(r.ok, true, r.dice);
  const luego = armar({ trabajadores: personas, actividades: enero, eventos: [hoja, ...r.eventos] }), m0 = medir(sinHoja), m1 = medir(antes), m2 = medir(luego);
  assert.equal(sumarDinero(m1.sale, -m0.sale), 11000, "sale lo que se entregó: 13,000 menos los 2,000 que debía"); assert.equal(m2.sale, m1.sale, "y registrarlo no lo saca otra vez");
  assert.equal(m1.cuesta, m0.cuesta, "mientras no se registre, el costo es lo que la app lleva generado");
  const generado = S(renglonesAlCosto(antes.prestaciones.cuentas).filter(x => x.concepto === "aguinaldo").map(x => x.monto));
  assert.equal(sumarDinero(m2.cuesta, -m0.cuesta), sumarDinero(13000, -generado), "registrado, el aguinaldo del año cuesta exacto lo que se dio, también el de quien no tiene fecha de ingreso");
  assert.equal(S(luego.prestaciones.cuentas.map(c => c.conceptos.aguinaldo.alCosto)), 13000); assert.equal(S(luego.prestaciones.cuentas.map(c => c.conceptos.aguinaldo.pendiente)), 0);
});

// 24 dic: el sábado se paga con la raya de Excel y se sube. El flujo ya decía que salió ese dinero, y ¿Alcanza?, el inicio de Finanzas y
// Pagos al personal seguían pidiendo la semana completa.
test("lo_que_ya_se_pago_con_la_raya_de_excel_no_se_vuelve_a_pedir_ni_a_pagar", () => {
  const liga = ev("persona_de_raya", "2026-11-20", { nombre: "PERSONA UNO", escrito: "PERSONA UNO", trabajadorId: "t1" }), semana = { desde: "2026-11-09", hasta: "2026-11-15" }, raya = [liga, lote([diaRaya(5, "2026-11-10", "A16 SF4"), pagoRaya(5, 2000), pagoRaya(6, 700, { contraparte: "PERSONA SIN LIGAR" })])], d = armar({ eventos: raya });
  const p = pagadoConLaRaya(d, semana); assert.deepEqual([p.total, p.por.get("t1").ganado, p.personas, p.sinDecir, p.documentos], [2700, 2000, 2, 700, ["raya inventada.xlsx"]]); assert.equal(p.total, flujoDe(d, semana).detalle.nomina_raya, "lo mismo que dice el flujo");
  assert.deepEqual([pagadoConLaRaya(d, { desde: "2026-11-16", hasta: "2026-11-22" }).total, pagadoConLaRaya(armar(), semana).total], [0, 0]);
  // Si además se le registró su pago en la app, es el mismo dinero: no se resta dos veces.
  const pago = (mas) => ev("pago_personal", "2026-11-14", { a: { tipo: "trabajador", id: "t1", nombre: "Persona Uno" }, ...semana, monto: 2000, medio: "efectivo", ...mas }), doble = armar({ eventos: [...raya, pago({})] }); assert.equal(pagadoConLaRaya(doble, semana).por.get("t1"), undefined);
  // Y lo que se le da ADEMÁS de lo que ya decía la raya (la diferencia) sí es otro dinero.
  const ademas = armar({ eventos: [...raya, pago({ monto: 150, ademas: true })] }); assert.equal(pagadoConLaRaya(ademas, semana).por.get("t1").ganado, 2000); assert.equal(flujoDe(ademas, semana).egresos, 2850);
});

// 25 dic: la primera semana que se iba a pagar en la app, «Pagar a todos» proponía todo en efectivo: la semana pasada se pagó con la raya de Excel y
// ahí venía la transferencia de cada quien.
test("la_transferencia_de_la_semana_pasada_se_propone_aunque_se_haya_pagado_con_la_raya_de_excel", () => {
  const liga = ev("persona_de_raya", "2026-11-20", { nombre: "PERSONA UNO", escrito: "PERSONA UNO", trabajadorId: "t1" }), pasada = { desde: "2026-11-09", hasta: "2026-11-15" }, uno = { tipo: "trabajador", id: "t1", nombre: "Persona Uno" };
  const raya = [liga, lote([diaRaya(5, "2026-11-10", "A16 SF4"), pagoRaya(5, 1605, { dispersion: 2395 }), pagoRaya(6, 700, { dispersion: 2500, contraparte: "PERSONA SIN LIGAR" }), pagoRaya(7, 900, { contraparte: "OTRA SIN LIGAR" })])];
  const propone = (eventos, sem = pasada) => { const r = comoSePago(armar({ eventos }), sem), [x] = propuestaDePagos([{ a: uno, pendiente: 4000 }], { anteriores: r.pagos }); return [x.transferencia, x.efectivo, r.sinDecir.map(q => [q.nombre, q.transferencia])]; };
  assert.deepEqual(propone(raya), [2395, 1605, [["PERSONA SIN LIGAR", 2500]]], "y de quien nadie ha dicho quién es se dice su nombre: no se le adivina a nadie");
  assert.deepEqual(propone(raya, { desde: "2026-11-02", hasta: "2026-11-08" }), [0, 4000, []]);
  // Si esa semana la app ya le registró su pago, manda lo de la app (y no se suman los dos).
  const pago = (monto, medio) => ev("pago_personal", "2026-11-14", { a: uno, ...pasada, monto, medio }); assert.deepEqual(propone([...raya, pago(1000, "transferencia"), pago(3000, "efectivo")]).slice(0, 2), [1000, 3000]);
});

// 25 dic: con los días ya en la app, en la hoja de Excel puede venir sólo cuánto se le pagó. Ese pago entraba completo como costo del último día, además de los días.
test("un_pago_de_la_raya_sin_dias_escritos_no_cuesta_otra_vez_lo_que_la_app_ya_trae_de_esa_semana", () => {
  const liga = ev("persona_de_raya", "2026-11-20", { nombre: "PERSONA UNO", escrito: "PERSONA UNO", trabajadorId: "t1" }), semana = { desde: "2026-11-09", hasta: "2026-11-15" };
  const dia = (id, fecha, mas = {}) => ({ id, fecha, parcelaId: "p1", tipo: "Riego", registradoPor: { tipo: "trabajador", id: "t1" }, costoMO: 400, costoTotal: 400, ...mas }), actividades = [dia("a1", "2026-11-10"), dia("a2", "2026-11-11")];
  const con = (monto, mas = {}) => { const d = armar({ eventos: [liga, lote([pagoRaya(5, monto, mas)])], actividades }), r = resultadoDe(d, semana); medir(d); return [r.lineas.find(l => l.clave === "mo").monto, pagadoConLaRaya(d, semana).por.get("t1")?.toco ?? null, flujoDe(d, semana).egresos]; };
  assert.deepEqual(con(1000), [1000, 200, 1000], "de los $1,000, $800 son los dos días que ya están: decía $1,800"); assert.deepEqual(con(800), [800, 0, 800]); assert.deepEqual(con(300, { dispersion: 500 }), [800, 0, 800], "con lo dispersado");
  assert.deepEqual(con(700), [800, 0, 700], "se le pagó menos de lo registrado: el costo es lo que trabajó");
  // De quien nadie ha dicho quién es: si en la app hay alguien con ese mismo nombre que no sale en la hoja, sus días tampoco cuestan dos veces, y se dice.
  const mo = (renglones, mas = {}) => { const d = armar({ eventos: [lote(renglones)], actividades, ...mas }); medir(d); return [resultadoDe(d, semana).lineas.find(l => l.clave === "mo").monto, d.costoRaya.noContado.map(x => x.porque).join(" | ")]; };
  const [solo, porque] = mo([pagoRaya(5, 1000)]); assert.equal(solo, 1000); assert.match(porque, /Parece que es «Persona Uno».*di quién es esta persona/);
  // Otro sin ligar que viene en la misma hoja no es él: cuesta completo. Y con sus días escritos, sólo los que la app no trae.
  assert.equal(mo([pagoRaya(5, 1000), pagoRaya(6, 700, { contraparte: "OTRA PERSONA" })])[0], 1700);
  assert.equal(mo([diaRaya(5, "2026-11-10", "A16 SF4"), diaRaya(5, "2026-11-12", "A16 SF4"), pagoRaya(5, 1000)])[0], 800 + 500, "el 10 ya está en la app; el 12, no");
  // Con otro nombre no se adivina quién es: a lo más, lo que la app trae de quien no sale en la hoja podría ser lo mismo.
  const [otro, dice] = mo([pagoRaya(6, 1000, { contraparte: "OTRA PERSONA" })]); assert.equal(otro, 1000); assert.match(dice, /di quién es esta persona/);
  // Otra semana, sin nada en la app: cuesta lo que se pagó, como siempre.
  assert.equal(resultadoDe(armar({ eventos: [liga, lote([pagoRaya(5, 1000)])] }), semana).lineas.find(l => l.clave === "mo").monto, 1000);
});

// 25 dic: el sábado se paga en la app y además se sube la hoja. A quien tenía OTRO nombre ligado, el dinero le salía dos veces en el flujo.
test("el_pago_de_la_app_y_el_de_la_hoja_son_el_mismo_dinero_aunque_en_la_hoja_venga_con_un_nombre_sin_ligar", () => {
  const semana = { desde: "2026-11-09", hasta: "2026-11-15" }, trabajadores = [...BASE.trabajadores, { ...BASE.trabajadores[0], id: "t2", nombre: "Persona Dos" }], liga = (escrito, trabajadorId) => ev("persona_de_raya", "2026-11-20", { nombre: escrito, escrito, trabajadorId });
  const pago = (id, nombre, monto) => ev("pago_personal", "2026-11-14", { a: { tipo: "trabajador", id, nombre }, ...semana, monto, medio: "efectivo" }), otra = { ...HOJA, hoja: "SEMANA 45", semana: { desde: "2026-11-02", hasta: "2026-11-07" }, fecha: "2026-11-07" };
  const sale = (renglones, pagos) => { const d = armar({ trabajadores, eventos: [liga("UNO GARCIA", "t1"), liga("DOS PEREZ", "t2"), lote([...renglones, { ...pagoRaya(9, 50, { contraparte: "UNO GARCIA" }), ...otra, llave: "p:o1" }, { ...pagoRaya(10, 60, { contraparte: "DOS PEREZ" }), ...otra, llave: "p:o2" }]), ...pagos] }); medir(d); return flujoDe(d, semana).egresos; };
  assert.equal(sale([pagoRaya(5, 1000)], [pago("t1", "Persona Uno", 1000)]), 1000, "se llama igual que su ficha: decía $2,000");
  assert.equal(sale([pagoRaya(5, 1000), pagoRaya(6, 700, { contraparte: "ALGUIEN MAS" })], [pago("t1", "Persona Uno", 1000)]), 1700, "el otro no es él: su dinero sí salió aparte");
  assert.equal(sale([pagoRaya(6, 700, { contraparte: "ALGUIEN MAS" }), pagoRaya(7, 300, { contraparte: "UNO MAS" })], [pago("t1", "Persona Uno", 700)]), 1000, "uno de los dos puede ser él; los dos, no");
  assert.equal(sale([pagoRaya(5, 1000, { contraparte: "UNO GARCIA" }), pagoRaya(6, 700, { contraparte: "ALGUIEN MAS" })], [pago("t1", "Persona Uno", 1000)]), 1700, "ya salió con su nombre ligado");
});

test("una_semana_que_solo_esta_en_la_raya_trae_lo_que_le_toco_a_cada_quien_y_lo_que_ya_registro_la_app_no_se_suma_otra_vez", () => {
  const liga = ev("persona_de_raya", "2026-11-20", { nombre: "PERSONA UNO", escrito: "PERSONA UNO", trabajadorId: "t1" }), semana = { desde: "2026-11-09", hasta: "2026-11-15" }, raya = [liga, lote([diaRaya(5, "2026-11-10", "A16 SF4"), diaRaya(5, "2026-11-11", "A16 SF4"), pagoRaya(5, 1000)])];
  const solo = pagadoConLaRaya(armar({ eventos: raya }), semana), u = solo.por.get("t1"); assert.deepEqual([u.toco, u.trabajos.map(x => [x.fecha, x.monto]), [...solo.fechas].sort()], [1000, [["2026-11-10", 500], ["2026-11-11", 500]], ["2026-11-10", "2026-11-11"]]);
  // El 10 ya lo trae la app: de la raya sólo toca el 11.
  const con = pagadoConLaRaya(armar({ eventos: raya, actividades: [{ id: "a1", fecha: "2026-11-10", parcelaId: "p1", tipo: "Riego", registradoPor: { tipo: "trabajador", id: "t1" }, costoMO: 400, costoTotal: 400 }] }), semana).por.get("t1"); assert.deepEqual([con.ganado, con.toco, con.trabajos.map(x => x.fecha)], [1000, 500, ["2026-11-11"]]);
});

test("lo_que_abono_en_la_raya_cuenta_como_descontado_no_como_entregado_y_una_raya_a_caballo_es_de_una_sola_semana", () => {
  const liga = ev("persona_de_raya", "2026-11-20", { nombre: "PERSONA UNO", escrito: "PERSONA UNO", trabajadorId: "t1" });
  const d = armar({ eventos: [liga, lote([diaRaya(5, "2026-11-10", "A16 SF4"), pagoRaya(5, 2000, { abono: 300, dispersion: 500 })])] }), u = pagadoConLaRaya(d, { desde: "2026-11-09", hasta: "2026-11-15" }).por.get("t1");
  assert.deepEqual([u.ganado, u.abono, u.pagos.map(x => [x.datos.medio, x.datos.monto, x.deRaya])], [2500, 300, [["efectivo", 1700, true], ["transferencia", 500, true]]]);
  // Una raya del sábado 14 al viernes 20 es de la semana del 16, no de las dos.
  const s2 = { desde: "2026-11-14", hasta: "2026-11-20" }, c = armar({ eventos: [liga, lote([pagoRaya(5, 900, { semana: s2, fecha: s2.hasta })])] });
  assert.deepEqual([["2026-11-09", "2026-11-15"], ["2026-11-16", "2026-11-22"]].map(([desde, hasta]) => pagadoConLaRaya(c, { desde, hasta }).total), [0, 900]);
});

// 24 dic: en el inicio, «Costo directo de campo» era de toda la vida y con la bodega y lo general, junto a una utilidad del año.
test("las_cifras_del_inicio_son_todas_del_mismo_periodo_y_el_costo_de_campo_es_solo_de_las_parcelas", () => {
  const act = (id, fecha, mas) => ({ id, fecha, tipo: "Riego", registradoPor: { tipo: "externo", id: "x" }, costoMO: 100, costoMaq: 0, costoInsumos: 0, costoTotal: 100, parcelaId: "p1", ...mas });
  const d = armar({ actividades: [act("v", "2025-12-30"), act("c", "2026-11-05"), act("b", "2026-11-06", { parcelaId: null, esBodega: true, cultivoBodega: "Ajo" }), act("g", "2026-11-07", { parcelaId: null, esBodega: true, cultivoBodega: "__general__" })] });
  const c = cifrasDelInicio(d, { desde: "2026-01-01", hasta: "2026-12-31" }); assert.deepEqual([c.egresos, c.directo, c.trabajos], [700, 500, 2], "400 del trabajo de siempre y 100 de la parcela; la bodega y lo general van en los egresos");
  const t = cifrasDelInicio(d), r = resultadoDe(d); assert.deepEqual([t.ingresos, t.egresos, t.utilidad, t.directo], [r.ingresos, r.egresos, r.utilidad, 600], "sin periodo, lo mismo que Finanzas");
});

// 24 dic: «Eliminar movimiento» buscaba el registro por un identificador que esa lista no trae: no borraba nada y, si era de cosecha, cancelaba las cosechas anotadas a mano.
test("eliminar_un_trabajo_en_movimientos_quita_ese_y_no_toca_las_cosechas_anotadas_a_mano", () => {
  const act = { id: "a9", fecha: D, tipo: "Cosecha", parcelaId: "p1", registradoPor: { tipo: "externo", id: "x" }, costoMO: 100, costoTotal: 100, cosecha: { cantidad: 50, unidad: "kg" } };
  const d = armar({ actividades: [act], cosechas: [{ id: "c1", parcelaId: "p1", unidad: "kg", registros: [{ id: "r1", cantidad: 50, actividadId: "a9" }, { id: "r2", cantidad: 700 }, { id: "r3", cantidad: 20, actividadId: "otra" }], ajustes: [] }] });
  const mov = listaDeMovimientos({ dinero: dineroDe(d).movs, data: d }).find(f => f.reg?.id === "a9"), q = quitarMovimiento(mov, d, "2026-12-24T18:00:00Z");
  assert.deepEqual(q.borrar, { sec: "actividades", id: "a9" }); assert.equal(q.cambios.length, 1); assert.deepEqual(q.cambios[0].item.registros.map(r => [r.id, !!r.cancelado]), [["r1", true], ["r2", false], ["r3", false]]);
  const otra = listaDeMovimientos({ dinero: dineroDe(d).movs, data: d }).find(f => f.reg?.id === "a0"); assert.deepEqual(quitarMovimiento(otra, d, "x"), { borrar: { sec: "actividades", id: "a0" }, cambios: [] });
});

// 24 dic: el precio por kilo dividía lo vendido entre TODOS los kilos de la salida, también los que no traen precio.
test("el_precio_por_kilo_se_saca_solo_de_los_kilos_que_traen_precio", () => {
  const s = (categorias, mas) => salidasDe([salida({ categorias, ...mas })]), v = (l, ing = []) => ventasPorBascula(l, ing)[0];
  assert.deepEqual([v(s([{ categoria: "Primera", kg: 1000, precioKg: 90 }, { categoria: "Rezaga", kg: 400 }])).kgConPrecio, v(s([{ categoria: "Primera", kg: 1000 }])).kgConPrecio], [1000, 0]);
  // Liquidada por un total: ese dinero es de todos los kilos que salieron.
  const l = s([{ categoria: "Primera", kg: 1000 }, { categoria: "Rezaga", kg: 400 }]); assert.equal(v(l, [{ id: "g", salidaId: l[0].id, monto: 70000, liquidaSalida: true, fecha: D }]).kgConPrecio, 2000);
});

// 24 dic: «PAGO DE AGUINALDO» como un renglón de la raya costaba completo el día que se pagó, y además ya se había ido cargando conforme se generó.
test("el_aguinaldo_que_viene_como_un_renglon_de_la_raya_no_cuesta_dos_veces_y_su_cuenta_lo_da_por_pagado", () => {
  const S52 = { desde: "2026-12-14", hasta: "2026-12-19" }, S1 = { desde: "2026-01-05", hasta: "2026-01-10" }, liga = ev("persona_de_raya", "2026-11-20", { nombre: "PERSONA UNO", escrito: "PERSONA UNO", trabajadorId: "t1" });
  const agui = (semana, monto) => lote([{ ...diaRaya(9, semana.desde, "PAGO DE AGUINALDO", null), hoja: `S ${semana.hasta}`, semana, observacion: "PAGO DE AGUINALDO" }, { ...pagoRaya(9, monto, { semana, fecha: semana.hasta }), hoja: `S ${semana.hasta}` }]);
  const conCuenta = (evs) => normalizeData(structuredClone({ ...BASE, trabajadores: [{ id: "t1", nombre: "Persona Uno", sueldo_dia: 400, activo: true, fechaIngreso: "2024-01-01", modalidadPago: "dia" }], actividades: [{ ...BASE.actividades[0], fecha: "2026-01-02" }], eventos: evs }));
  const costo = (d) => S(d.actividadesContables.filter(a => a.tipo === "Aguinaldo").map(a => a.costoMO)), cuenta = (d) => d.prestaciones.cuentas.find(c => c.personaId === "t1").conceptos.aguinaldo;
  const sin = conCuenta([liga]), con = conCuenta([liga, agui(S52, 5000)]); assert.ok(cuenta(sin).generado > 0);
  assert.deepEqual([costo(con), cuenta(con).pagado - cuenta(sin).pagado, con.costoRaya.total], [0, 5000, 0]); assert.equal(flujoDe(con, S52).detalle.pagos_prestaciones, 5000, "el dinero sí salió, una vez"); assert.match(con.costoRaya.noContado[0].porque, /aguinaldo/);
  // Registrado además en Prestaciones: es el mismo pago.
  const los2 = conCuenta([liga, agui(S52, 5000), ev("pago_prestacion", "2026-12-18", { personaId: "t1", concepto: "aguinaldo", monto: 5000, medio: "efectivo" })]); assert.equal(cuenta(los2).pagado - cuenta(sin).pagado, 5000); assert.equal(flujoDe(los2, { desde: "2026-12-14", hasta: "2026-12-20" }).detalle.pagos_prestaciones, 5000);
  // El de quien no tiene cuenta, o el de un año que la app no llevó (se paga en enero), sí es costo ese día.
  assert.equal(costo(armar({ eventos: [liga, agui(S52, 5000)] })), 5000);
  assert.equal(costo(conCuenta([liga, agui(S1, 5000)])), 5000, "en enero se paga el del año pasado");
});

// 24 dic: lo que falta cobrar del chile sólo lo decían Salida por báscula y Por cobrar; el asistente contestaba «no hay ningún embarque pendiente de cobro».
test("lo_que_falta_cobrar_es_lo_de_la_bascula_lo_entregado_de_mas_y_los_embarques_y_el_asistente_lo_dice", () => {
  const d = armar({ eventos: [salida(), { ...salida({ cliente: "Otro cliente" }), id: "sal-2" }], ingresos: [{ id: "c", fecha: D, monto: 30000, salidaId: "sal-2", concepto: "Cobro" }],
    creditos: [{ id: "k", proveedor: "Cliente adelantado", concepto: "Préstamo", monto: 1000, fecha: "2026-10-01", formaPago: "cosecha", abonos: [{ id: "a", tipo: "cosecha", monto: 1500, fecha: D }], estado: "pagado" }], embarques: [{ id: "e", tipo: "cliente", estadoCobro: "pendiente", totalNeto: 800, fecha: "2026-11-01" }, { id: "x", tipo: "cliente", estadoCobro: "pendiente", totalNeto: 5, fecha: D, cancelado: true }] });
  const q = loQueFaltaCobrar(d); assert.deepEqual([q.bascula.map(x => [x.quien, x.monto]), q.deMas.map(x => [x.quien, x.monto]), q.total, q.embarques.length, q.kgEmbarques], [[["Cliente inventado", 90000], ["Otro cliente", 60000]], [["Cliente adelantado", 500]], 150500, 1, 800]);
  const dice = (x) => contestar({ consulta: "cuentas", frase: "x" }, { data: x, hoy: "2026-12-24", pantallasDelRol: ["deudas", "consignaciones"] }).texto; assert.match(dice(d), /Por cobrar: \$150,500[^]*Cliente inventado \$90,000[^]*Se le entregó de más a Cliente adelantado: \$500[^]*1 embarque/); assert.match(dice(armar()), /Por cobrar: nada/);
});

// 24 dic: al cancelar una aplicación su producto regresa al almacén, y ese regreso salía en el flujo como si se hubiera vuelto a comprar.
test("lo_que_regresa_al_almacen_no_es_dinero_que_salio_ni_una_compra", () => {
  const e = (mas) => ({ id: "m1", insumoId: "i1", nombre: "Urea", unidad: "bulto", cantidad: 2, fecha: D, costo_unit: 300, costo_total: 600, ...mas });
  for (const x of [e({ regreso: true, concepto: "Regresa" }), e({ concepto: "Regresa: se canceló la aplicación del 2026-11-01" })]) { const d = armar({ entradas_inv: [x] }); assert.deepEqual([flujoDe(d).egresos, resultadoDe(d).inventario.comprado], [0, 0]); }
  assert.equal(flujoDe(armar({ entradas_inv: [e({ concepto: "Compra" })] })).egresos, 600, "lo comprado sí");
});

// 24 dic: un insumo que se usó directo en producción, sin decir en qué, contaba en Resultados y los ciclos no lo tenían ni decían que faltaba.
test("lo_que_se_compro_para_produccion_sin_decir_para_que_cultivo_sale_en_los_ciclos_en_su_apartado", () => {
  const g = (mas) => ({ id: mas.id, fecha: D, concepto: "Plástico", categoria: "insumos", destinoInsumo: "produccion", monto: 7000, ...mas });
  const d = armar({ egresos: [g({ id: "e1" }), g({ id: "e2", monto: 300, cultivo: "Chile" }), g({ id: "e3", monto: 50, destinoInsumo: "general" })] }), R = ciclosDe(d);
  assert.deepEqual([R.sinCultivo.costo, R.sinCultivo.apartados.compras, R.cuadra], [7000, 7000, true]); assert.equal(sumarDinero(R.costo, 50), resultadoDe(d).egresos, "lo de uso general no es de producción: va en los gastos generales");
});

// 24 dic: el cliente liquidó con $80,000 una salida de $90,000. Finanzas decía $80,000 y «Para decidir» y el mapa que la cosecha valió $90,000.
test("una_salida_que_el_cliente_liquido_por_menos_vale_lo_mismo_en_todas_las_pantallas", () => {
  const con = (monto, mas) => { const d = armar({ eventos: [salida({ categorias: [{ categoria: "Primera", kg: 1000, precioKg: 90 }, { categoria: "Rezaga", kg: 400 }] })], siembras: [{ id: "si", parcelaId: "p1", cultivoNombre: "Chile", fechaSiembra: "2026-03-01", estado: "activa" }], actividades: [{ id: "a1", fecha: "2026-10-01", parcelaId: "p1", tipo: "Corte", costoMO: 5, costoTotal: 5, registradoPor: { tipo: "externo", id: "x" } }], ingresos: monto ? [{ id: "g1", fecha: "2026-12-02", monto, metodo: "transferencia", salidaId: "sal-1", ...mas }] : [] }), c = analisisDe(d, { hoy: "2026-12-24" }).ciclos.find(x => /Chile/.test(x.nombre)); return [resultadoDe(d).ingresos, c.valorCosecha, c.parcelas[0].sinPrecioKg]; };
  assert.deepEqual(con(0), [90000, 90000, 400]); assert.deepEqual(con(80000, { liquidaSalida: true }), [80000, 80000, 0], "liquidada por un total: ya no hay kilos sin precio"); assert.deepEqual(con(30000), [90000, 90000, 400], "un abono no la liquida");
});

// 24 dic: el mapa decía «en este ciclo» con lo de sus fechas (desde la siembra) y sus resultados, ahí mismo, con lo del ciclo: la preparación de
// la tierra faltaba en uno, y un trabajo de otro cultivo en esas fechas sobraba. El costo completo tampoco traía lo indirecto de esos días.
test("la_ficha_del_mapa_y_el_reporte_de_la_siembra_dicen_lo_mismo_de_su_ciclo", () => {
  const act = (id, fecha, tipo, costoMO, mas) => ({ id, fecha, parcelaId: "p1", tipo, costoMO, costoTotal: costoMO, registradoPor: { tipo: "externo", id: "x" }, ...mas });
  const d = armar({ siembras: [{ id: "si", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2026-10-05", estado: "activa", superficie: 5 }], actividades: [act("prep", "2026-09-10", "Rastra", 2000), act("otro", "2026-11-01", "Pizca", 900, { cultivo: "Chile" })],
    egresos: [{ id: "g", fecha: "2026-10-06", concepto: "Flete", categoria: "transporte", parcelaId: "p1", monto: 70, metodo: "efectivo" }], compras: [{ id: "c", fecha: "2026-10-07", descripcion: "Mecate", estado: "aprobada", parcelaId: "p1", monto: 30, clase: "gasto" }] });
  const f = fichaDeParcela(d, "p1", "2026-12-24", undefined, porCiclo(d).porSiembra), s = reporteSiembra(d, "si");
  assert.deepEqual([f.actividades.costo, f.actividades.n, f.desde], [2400, 2, "2026-10-05"]); assert.equal(sumarDinero(f.actividades.costo, f.gastos.total), s.total, "la ficha suma lo del ciclo");
});

// 24 dic: el trabajo de un externo que se rechazó, o que nadie ha aprobado, sumaba en Movimientos y en su ficha; en Resultados no.
// 24 dic: lo que se usó antes de saber cuánto costaba le costaba cero a su ciclo para siempre. Resultados y el cierre sí traían su precio cuando se sabía.
test("lo_que_se_uso_antes_de_saber_su_precio_le_cuesta_a_su_ciclo_cuando_se_sabe_y_una_sola_vez", () => {
  const SULFATO = { id: "i2", nombre: "Sulfato inventado", unidad: "bulto", existencia: 0, costo_unit: 0 }, con = (cuando) => ({ quien: ADM, cuando: a(cuando), fecha: cuando, azar: az() });
  const llego = entrada({ articulo: SULFATO, cantidad: 20, ...con("2026-11-03") }).evento, deVale = movimientoDeSiempre({ articulo: SULFATO, delta: -4, movimiento: { parcelaId: "p1" }, ...con("2026-11-05") }), enTrabajo = movimientoDeSiempre({ articulo: SULFATO, delta: -2, movimiento: { parcelaId: "p1", actividadId: "a7" }, ...con("2026-11-06") });
  const precio = valuar({ entrada: { ev: llego.id, articuloId: "i2", articulo: SULFATO.nombre, unidad: "bulto", cantidad: 20 }, costoUnit: 600, ...con("2026-11-20") }).evento;
  const de = (eventos) => armar({ inventario: [...BASE.inventario, SULFATO], eventos, siembras: [{ id: "si", parcelaId: "p1", cultivoNombre: "Chile", fechaSiembra: "2026-10-01", estado: "activa" }], actividades: [{ id: "a7", fecha: "2026-11-06", parcelaId: "p1", tipo: "Fertilizar", registradoPor: { tipo: "externo", id: "x" }, costoMO: 100, costoMaq: 0, costoInsumos: 0, costoTotal: 100 }] });
  const antes = de([llego, deVale, enTrabajo]), d = de([llego, deVale, enTrabajo, precio]), ciclo = (x) => ciclosDe(x).ciclos.find(c => c.cultivo === "Chile").costo, r = reporteSiembra(d, "si");
  assert.equal(ciclo(antes), 500); medir(d); assert.equal(ciclo(d), 500 + 6 * 600, "seis bultos a $600"); assert.equal(r.total, 4100); assert.equal(r.ins, 3600);
  assert.equal(r.completo.completo, 4100, "ni el completo lo suma otra vez"); assert.equal(r.completo.ajustes, 3600); assert.equal(r.completo.directo, 500, "y se sigue viendo qué parte se supo después");
  assert.equal(costoDe(d, { desde: "2026-11-01", hasta: "2026-11-30" }).directo, 4100, "igual que el cierre"); for (const f of [fichaDeParcela(d, "p1", D), fichaDeParcela(d, "p1", D, new Map(), porCiclo(d).porSiembra)]) assert.equal(f.actividades.costo + f.gastos.total, 4100, "y que la ficha del mapa");
});
// 24 dic: la semilla propia costaba dos veces: todo el ciclo que la dio, y otra vez en la siembra donde se usó. Apartarla es pasarla al almacén.
test("la_semilla_propia_cuesta_una_sola_vez_sale_del_ciclo_que_la_dio_y_entra_al_que_la_usa", () => {
  const cruda = { parcelas: [...BASE.parcelas, { id: "p2", nombre: "Naranjo 2", hectareas: 2 }], siembras: [{ id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-11-01", fechaCosechaReal: "2026-11-05", estado: "finalizada" }, { id: "s2", parcelaId: "p2", cultivoNombre: "Ajo", fechaSiembra: "2026-11-20", estado: "activa" }],
    cosechas: [{ id: "cos-p1", parcelaId: "p1", unidad: "kg", cultivo: "Ajo", registros: [{ id: "r1", fecha: "2026-11-05", cantidad: 1000 }], ajustes: [], usosSemilla: [] }], actividades: [{ id: "b1", fecha: "2026-03-10", parcelaId: "p1", tipo: "Deshierbe", registradoPor: { tipo: "externo", id: "x" }, costoMO: 10000, costoMaq: 0, costoInsumos: 0, costoTotal: 10000 }] };   // más los 400 del riego de noviembre (BASE), que ya es del ajo que sigue
  const antes = armar(cruda), con = { quien: ADM, cuando: a("2026-11-07"), hoy: "2026-11-07", azar: az }, x = apartarSemilla({ cosecha: cruda.cosechas[0], cuanto: 200, costoUnit: 10, cultivo: "Ajo", siembraId: "s1" }, antes, con); assert.ok(x.ok, x.dice);
  const mete = (d, ops) => ops.reduce((q, { tipo, sec, item }) => ({ ...q, [sec]: tipo === "add" ? [...(q[sec] || (sec === "inventario" ? BASE.inventario : [])), item] : q[sec].map(y => (y.id === item.id ? item : y)) }), d), apartada = mete(cruda, x.ops), d = armar(apartada), r0 = resultadoDe(antes), r = resultadoDe(d);
  medir(antes); medir(d); assert.equal(r0.egresos, 10400); assert.equal(r.egresos, 8400, "lo apartado ya no es costo: está en el almacén"); assert.equal(sumarDinero(r.inventario.valor, -r0.inventario.valor), 2000);
  assert.equal(r.lineas.find(l => l.clave === "semilla_apartada").monto, -2000, "y se dice con su nombre"); assert.ok(gastosComoSePagaron(d).every(e => e.monto > 0), "apartarla no es un gasto del día"); assert.equal(flujoDe(d).neto, flujoDe(antes).neto, "no se movió dinero");
  const s1 = reporteSiembra(d, "s1"); assert.equal(s1.total, 8000); assert.equal(s1.costoPorUnidad, 10, "cada kilo costó lo mismo antes y después de apartar"); assert.equal(s1.rendimientoHa, 200, "y rindió lo que rindió");
  // En las pólizas, con una cuenta de almacén puesta: lo apartado pasa del costo al almacén. Sin ella no va, igual que lo que se usa.
  const pol = (cfg) => movimientosContables({ gastado: gastadoDe(d), siembras: d.siembras, parcelas: d.parcelas }, cfg).movimientos.filter(m => /emilla/.test(m.concepto)), CTAS = { cuentaEgresos: "600", contraEgresos: "102" };
  assert.deepEqual(pol({ ...CTAS, cuentaCompras: "115" }).map(m => [m.monto, m.cuenta, m.contracuenta, m.cultivo]), [[2000, "115", "600", "Ajo"]]); assert.equal(pol(CTAS).length, 0);
  // Se siembran 150 kg en la otra parcela: ahora sí cuestan, ahí.
  const semilla = d.inventario.find(i => i.cat === "semilla"), usada = armar(mete(apartada, [{ tipo: "add", sec: "eventos", item: movimientoDeSiempre({ articulo: semilla, delta: -150, movimiento: { parcelaId: "p2" }, quien: ADM, cuando: a("2026-11-21"), fecha: "2026-11-21", azar: az() }) }, { tipo: "add", sec: "actividades", item: { id: "b2", fecha: "2026-11-21", parcelaId: "p2", tipo: "Plantar", registradoPor: { tipo: "externo", id: "x" }, costoMO: 0, costoMaq: 0, costoInsumos: 1500, costoTotal: 1500, insumos: [{ id: semilla.id, nombre: semilla.nombre, cantidad: 150, unidad: "kg", costo: 1500 }] } }]));
  medir(usada); assert.equal(resultadoDe(usada).egresos, 9900, "10,400 que costó, menos los 500 que siguen guardados"); assert.equal(reporteSiembra(usada, "s2").total, 1500); assert.equal(resultadoDe(usada).inventario.valor, r0.inventario.valor + 500);
  // Y si se quita el apartado, todo vuelve a como estaba.
  const q = quitarSemilla(apartada.cosechas[0], apartada.cosechas[0].usosSemilla[0].id, d, { quien: "Administración", por: ADM, cuando: a("2026-11-08"), motivo: "no era para semilla" }); assert.ok(q.ok, q.dice);
  const vuelta = armar(mete(apartada, q.ops)); medir(vuelta); assert.equal(resultadoDe(vuelta).egresos, 10400); assert.equal(resultadoDe(vuelta).inventario.valor, r0.inventario.valor); assert.equal(reporteSiembra(vuelta, "s1").total, 10000);
});
// 24 dic: el IVA de las facturas. Si el rancho lo recupera no es costo (va a regresar); si no, sí lo es. Lo decide el rancho una vez; el dinero que salió no cambia.
test("si_el_iva_se_recupera_no_es_costo_en_ninguna_cuenta_y_el_dinero_que_salio_es_el_mismo", () => {
  const f = (id, mas) => ({ id, fecha: "2026-11-12", concepto: `Compra ${id}`, categoria: "refacciones", monto: 1160, iva: 160, uuid: `U-${id}`, metodo: "transferencia", ...mas });
  const egresos = [f("e1", { parcelaId: "p1" }), f("e2", {}), f("e3", { vehiculoId: "m1" }), f("e4", { categoria: "insumos", destinoInsumo: "inventario" }), f("e5", { uuid: "", iva: 160 }), f("e6", { parcelaId: "p1", iva: 0 }), f("e7", { parcelaId: "p1", cancelado: true })];
  const siembras = [{ id: "si", parcelaId: "p1", cultivoNombre: "Chile", fechaSiembra: "2026-10-01", estado: "activa" }], regla = ev("ajuste", "2026-11-13", { clave: "iva_facturas", valor: "recupera" });
  const total = armar({ egresos, siembras }), sin = armar({ egresos, siembras, eventos: [regla] }), rt = resultadoDe(total), rs = resultadoDe(sin); medir(total); medir(sin);
  assert.equal(rt.egresos, 400 + 5 * 1160, "de fábrica cuenta el total, como siempre"); assert.equal(rs.egresos, rt.egresos - 3 * 160, "sin el IVA de las tres que ya son costo; la que no trae folio fiscal no se puede pedir");
  assert.equal(flujoDe(sin).egresos, flujoDe(total).egresos, "el dinero que salió es el mismo"); assert.equal(rs.iva.monto, 4 * 160, "y se dice cuánto IVA va aparte, con el de lo que entró al almacén"); assert.equal(rs.iva.n, 4); assert.equal(rt.iva.monto, 0); assert.equal(rt.ivaEnElCosto, 640, "y con la regla de fábrica se dice cuánto IVA trae lo gastado"); assert.equal(rs.ivaEnElCosto, 0); assert.equal(rs.inventario.comprado, 1000);
  assert.equal(reporteSiembra(sin, "si").total, 400 + 1000 + 1160); assert.equal(costoDe(sin, { desde: "2026-11-01", hasta: "2026-11-30" }).directo, 2560);
  assert.equal(sin.egresos.find(e => e.id === "e1").monto, 1160, "lo capturado no se toca");
  // En las pólizas, con su cuenta puesta el IVA va a ella; sin cuenta se queda con su gasto. Del banco sale siempre el total.
  const pol = (cfg) => movimientosContables({ gastado: gastadoDe(sin), siembras, parcelas: sin.parcelas }, { cuentaEgresos: "600", contraEgresos: "102", ...cfg }).movimientos, S2 = (l) => sumarDinero(l.map(m => m.monto));
  const con = pol({ cuentaIva: "118" }), solo = pol({}); assert.equal(S2(con), S2(solo)); assert.equal(S2(solo), 6 * 1160); assert.equal(S2(con.filter(m => m.cuenta === "118")), 640); assert.ok(con.every(m => m.contracuenta === "102")); assert.equal(S2(con.filter(m => m.cuenta === "600")), 6 * 1160 - 640);
  // Cuando el SAT lo regresa entra dinero y no es ingreso: baja lo que falta por recuperar. Si el IVA fue costo, sí es ingreso.
  const regreso = { id: "g1", fecha: "2026-11-20", concepto: "Devolución de IVA", categoria: "devolucion_iva", monto: 500, montoBruto: 500, metodo: "transferencia" }, d1 = armar({ egresos, siembras, eventos: [regla], ingresos: [regreso] }), d0 = armar({ egresos, siembras, ingresos: [regreso] }); medir(d1); medir(d0);
  assert.equal(resultadoDe(d1).ingresos, rs.ingresos); assert.deepEqual(resultadoDe(d1).iva, { monto: 640, n: 4, regreso: 500, falta: 140 }); assert.equal(flujoDe(d1).ingresos, sumarDinero(flujoDe(sin).ingresos, 500)); assert.equal(resultadoDe(d0).ingresos, sumarDinero(rt.ingresos, 500));
  assert.equal(resultadoDe(d1, { desde: "2026-11-01", hasta: "2026-11-15" }).iva.falta, 640, "por periodo, cada cosa en su fecha");
  const pr = (cfg) => movimientosContables({ regresaron: d1.ivaRegresado }, { cuentaIngresos: "401", contraIngresos: "102", ...cfg }); assert.deepEqual(pr({ cuentaIva: "118" }).movimientos.map(m => [m.tipo, m.monto, m.cuenta, m.contracuenta]), [["ingreso", 500, "118", "102"]], "entra al banco contra el IVA por recuperar"); assert.equal(pr({}).movimientos.length, 0); assert.equal(pr({}).fuera[0].monto, 500, "sin su cuenta no va, y se dice");
  // A nombre de alguien que no es titular del rancho, ese IVA no se le puede pedir al SAT.
  const T = [{ id: "t1", nombre: "Titular", rfc: "AAA010101AAA" }]; assert.equal(resultadoDe(armar({ egresos: [f("e1", { aNombreDe: "XEXX010101000" })], titulares: T, eventos: [regla] })).iva.monto, 0);
  // «Hoy en el rancho» dice lo que se pagó, no el costo.
  assert.equal(S(gastosComoSePagaron(sin).filter(e => !e.cancelado).map(e => e.monto)), 6 * 1160);
});
test("un_trabajo_rechazado_o_por_aprobar_se_ve_en_movimientos_y_no_suma", () => {
  const x = (id, monto, estado) => ({ id, fecha: D, parcelaId: "p1", tipo: "Deshierbe", registradoPor: { tipo: "externo", id: "x9" }, modalidadPago: "jornal", costoMO: monto, costoTotal: monto, estado });
  const d = armar({ actividades: [x("z1", 350, "aprobado"), x("z2", 350, "pendiente_aprobacion"), x("z3", 500, "rechazado")] }), l = listaDeMovimientos({ dinero: dineroDe(d).movs, data: d }), t = totalesDe(l), de = (id) => l.find(f => f.key === `actividades:${id}`);
  assert.equal(t.sinMover, resultadoDe(d).egresos); assert.match(de("z2").noEs, /por aprobar: todavía no cuenta/); assert.match(de("z3").noEs, /se rechazó: no cuenta/); assert.equal(de("z3").cancelado, true); assert.equal(de("z1").noCuenta, undefined);
});

// 24 dic: una compra del personal que dice su parcela era costo directo en el cierre y en su ciclo, y gasto general en Resultados.
test("la_compra_del_personal_que_dice_su_parcela_es_costo_de_esa_parcela_en_todas_las_cuentas", () => {
  const c = (id, monto, parcelaId) => ({ id, fecha: D, descripcion: "Mecate", estado: "aprobada", monto, parcelaId }), d = armar({ compras: [c("c1", 150, "p1"), c("c2", 40, "")] }), r = resultadoDe(d), de = (k) => r.lineas.find(l => l.clave === k).monto;
  assert.deepEqual([de("gastos_parcela"), de("compras")], [150, 40]); assert.equal(ciclosDe(d).costo, r.costos, "los ciclos traen todo el costo de producción directo"); medir(d);
});

// 24 dic: la diferencia de una máquina y el bono del mes se apuntaban al día 31, que todavía no llega: «este año» decía $16,900 y «todo» $45,300.
import { capDeHoy } from "./indirectos.js";
test("lo_de_este_mes_no_se_apunta_a_un_dia_que_todavia_no_llega", () => {
  const p = (fecha) => ({ fuente: "bonos", fecha, monto: 5 }), r = capDeHoy({ partes: [p("2026-12-31"), p("2026-12-10"), p("2027-01-31")], pendientes: [p("2026-12-31")], noProduccion: [], repartido: 15, pendiente: 5, fuera: 0 }, "2026-12-24");
  assert.deepEqual([r.partes.map(x => x.fecha), r.pendientes[0].fecha, r.repartido], [["2026-12-24", "2026-12-10", "2027-01-31"], "2026-12-24", 15], "lo del mes que entra se queda en su mes");
});
test("un_gasto_cancelado_no_dice_desde_cuando_hay_registros", () => {
  const d = armar({ egresos: [{ id: "e", fecha: "2025-11-05", concepto: "Repetido", monto: 5, categoria: "otro", cancelado: true }], ingresos: [{ id: "g", fecha: "2025-10-05", concepto: "x", monto: 5, cancelado: true }] }); assert.equal(empiezanLosRegistros(d), "2026-11-02");
});

// ── LO QUE SE GENERA CADA DÍA VA EN SU SEMANA (24 dic). El aguinaldo y las vacaciones se calculan por mes y se apuntaban enteros a su último día: «esta semana»
// traía lo de los 24 días de diciembre ($26,875 de $38,658) y la semana pasada, nada.
import { enSusSemanas, enteros, indirectoDe } from "./indirectos.js";
test("lo_que_se_genera_en_el_mes_se_parte_en_sus_semanas_y_suma_lo_mismo_al_centavo", () => {
  const x = { parcelaId: "p1", fecha: "2026-12-31", monto: 310.01, dias: 31, fuente: "prestaciones", explica: "31 días de 2026-12", base: "en proporción a sus actividades" }, suelto = { parcelaId: "p1", fecha: "2026-12-05", monto: 7, fuente: "personal" }, gral = { fecha: "2026-12-24", monto: 100, dias: 24, general: true };
  const r = enSusSemanas({ partes: [x, suelto], pendientes: [{ ...x, monto: -31 }], noProduccion: [{ fuente: "prestaciones", monto: 100, detalle: [gral] }], repartido: 317.01, pendiente: -31, fuera: 100 });
  assert.deepEqual(r.partes.filter(p => p.fuente === "prestaciones").map(p => [p.fecha, p.dias]), [["2026-12-01", 6], ["2026-12-07", 7], ["2026-12-14", 7], ["2026-12-21", 7], ["2026-12-28", 4]], "de lunes a domingo, cada parte en su primer día");
  assert.equal(S(r.partes.map(p => p.monto)), 317.01); assert.equal(S(r.pendientes.map(p => p.monto)), -31); assert.deepEqual(r.noProduccion[0].detalle.map(p => [p.fecha, p.monto]), [["2026-12-01", 25], ["2026-12-07", 29.17], ["2026-12-14", 29.17], ["2026-12-21", 16.66]]); assert.deepEqual([r.repartido, r.pendiente, r.fuera], [317.01, -31, 100]);
  // Para enseñarlos se vuelven a juntar: un renglón por lo que se calculó, no uno por semana.
  assert.deepEqual(enteros(r.partes), [x, suelto]); assert.equal(indirectoDe(r, { parcelaIds: ["p1"] }).renglones.length, 2); const una = indirectoDe(r, { parcelaIds: ["p1"], desde: "2026-12-07", hasta: "2026-12-13" }); assert.deepEqual([una.total, una.renglones.length, una.renglones[0].monto], [70, 1, 70]); assert.match(una.renglones[0].base, /7 de 31 días/);
});
test("esta_semana_solo_trae_lo_que_se_genero_en_esta_semana", () => {
  const gente = [{ id: "t1", nombre: "ANA INVENTADA", activo: true, sueldo_dia: 400, fechaIngreso: "2026-11-02" }], d = armar({ trabajadores: gente, actividades: [{ id: "a1", fecha: "2026-11-02", tipo: "Riego", parcelaId: "p1", costoMO: 10 }] });
  const de = (periodo) => resultadoDe(d, periodo).lineas.find(l => l.clave === "prestaciones")?.monto || 0, nov = de({ desde: "2026-11-01", hasta: "2026-11-30" }), semana = de({ desde: "2026-11-16", hasta: "2026-11-22" }); assert.ok(nov > 0, "hay qué repartir");
  assert.ok(Math.abs(semana - nov * 7 / 29) < 0.05, `${semana} de ${nov}`); assert.equal(S([["2026-11-01", "2026-11-08"], ["2026-11-09", "2026-11-15"], ["2026-11-16", "2026-11-22"], ["2026-11-23", "2026-11-29"], ["2026-11-30", "2026-11-30"]].map(([desde, hasta]) => de({ desde, hasta }))), nov, "las semanas suman el mes");
});

test("lo_general_del_rancho_se_dice_por_su_nombre_junto_a_los_ciclos", () => {
  const d = armar({ egresos: [{ id: "e1", fecha: D, monto: 900, categoria: "servicios" }, { id: "e2", fecha: D, monto: 300, categoria: "transporte", cultivo: "Chile" }], eventos: [lote([caja("DE GAS PARA MONTACARGAS", 485)])] }), f = fueraDeLosCiclos(d);
  assert.deepEqual(f.lineas.map(l => [l.clave, l.monto]), [["gastos", 900], ["caja_raya", 485]], "lo del chile es de su ciclo, no va aquí"); assert.deepEqual([f.monto, f.total], [1385, resultadoDe(d).egresos]);
  assert.deepEqual(fueraDeLosCiclos(d, { desde: "2026-12-01", hasta: "2026-12-31" }).lineas, []);
});
