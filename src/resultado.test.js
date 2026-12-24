import { test } from "node:test";
import assert from "node:assert/strict";
import { resultadoDelRancho, flujoDeEfectivo, esCompraDeAlmacen, claseDeInsumo, insumosPorClasificar } from "./resultado.js";
import { nuevoEvento } from "./eventos.js";

const Q = { id: "u1", nombre: "Luis", rol: "admin" };
const ev = (tipo, fecha, datos, i) => nuevoEvento({ tipo, cuando: `${fecha}T12:00:00-06:00`, fecha, quien: Q, azar: (i + 1) / 1e6, datos });
const BASE = {
  ingresos: [{ id: "i1", fecha: "2026-11-20", monto: 100000 }, { id: "i2", fecha: "2026-11-21", monto: 5000, cancelado: { motivo: "duplicado" } }],
  egresos: [{ id: "e1", fecha: "2026-11-05", monto: 900, categoria: "servicios" }, { id: "e2", fecha: "2026-11-06", monto: 8000, categoria: "insumos", destinoInsumo: "inventario", concepto: "Compra de urea" },
    { id: "e3", fecha: "2026-11-07", monto: 1500, categoria: "mantenimiento", vehiculoId: "m1" }, { id: "e4", fecha: "2026-11-08", monto: 250, categoria: "insumos", parcelaId: "p1" }],
  entradas_inv: [{ id: "x1", fecha: "2026-11-07", costo_total: 5000 }, { id: "x2", fecha: "2026-11-08", costo_total: -700 }],
  actividades: [{ fecha: "2026-11-10", parcelaId: "p1", costoMO: 2000, costoMaq: 400, costoInsumos: 700 }, { fecha: "2026-11-11", esBodega: true, costoMO: 500, costoMaq: 0, costoInsumos: 0 }],
  indirectos: { partes: [{ fuente: "personal", monto: 350 }, { fuente: "vehiculos", monto: 2100 }, { fuente: "prestaciones", monto: 60 }, { fuente: "bonos", monto: 500 }], pendientes: [{ fuente: "personal", monto: 600 }, { fuente: "prestaciones", monto: 15 }, { fuente: "vehiculos", monto: -100 }], noProduccion: [{ fuente: "bajas", monto: 44560 }] },
  compras: { gasto: 100, inventario: 1400, porValuar: 600 },
  almacen: { consumoGeneral: 80, ajustesValuacion: 200, mermas: 45, valor: 12000, sinValor: [{ articulo: "Hilo", cantidad: 6 }] },
};

test("los_insumos_cuentan_al_consumirse_y_las_compras_para_el_almacen_no_son_gasto_son_inventario", () => {
  const r = resultadoDelRancho(BASE), de = (k) => r.lineas.find(l => l.clave === k).monto;
  assert.equal(de("insumos"), 700, "lo que se usó");
  assert.equal(de("gastos"), 900, "la luz, que no dice parcela; NO la urea para el almacén ni el taller del vehículo");
  assert.equal(de("gastos_parcela"), 250, "el insumo comprado directo para una parcela es costo de esa parcela, no un gasto general");
  assert.ok(!r.lineas.some(l => [8000, 5000].includes(l.monto)), "las compras no aparecen como gasto");
  assert.equal(r.inventario.comprado, 8000 + 5000 + 1400, "están en el inventario: gasto capturado como insumos, entrada del almacén y lo valuado de las compras del personal");
  assert.equal(r.inventario.valor, 12000); assert.equal(r.inventario.porValuar, 600); assert.equal(r.inventario.sinValor.length, 1, "lo que no tiene precio se dice, no vale cero");
  assert.equal(de("compras"), 100, "de la compra del personal sólo es gasto lo que no es mercancía");
  assert.equal(de("consumo_general"), 80); assert.equal(de("mermas"), 45); assert.equal(de("ajustes_insumos"), 200);
  assert.equal(esCompraDeAlmacen({ categoria: "insumos", parcelaId: "p1" }), false);
});

test("la_maquinaria_cuenta_una_vez_cuota_aplicada_mas_lo_que_entra_por_fuera_nunca_el_taller_aparte", () => {
  const r = resultadoDelRancho(BASE), de = (k) => r.lineas.find(l => l.clave === k).monto;
  assert.equal(de("maq_cuota"), 400); assert.equal(de("vehiculos"), 2000, "2,100 repartidos − 100 de una cuota que aplicó de más");
  assert.ok(!r.lineas.some(l => l.monto === 1500), "el taller del vehículo no se suma como gasto: ya viene en el costo real del vehículo");
});

test("la_utilidad_cuenta_todo_lo_del_personal_cuando_se_causa_y_cada_cosa_una_vez", () => {
  const r = resultadoDelRancho(BASE), de = (k) => r.lineas.find(l => l.clave === k).monto;
  assert.equal(r.ingresos, 100000, "lo cancelado no cuenta");
  assert.equal(de("mo"), 2500); assert.equal(de("personal"), 950); assert.equal(de("prestaciones"), 75); assert.equal(de("bonos"), 500); assert.equal(de("bajas"), 44560);
  assert.equal(r.costos, 2500 + 700 + 250 + 200 + 400 + 2000 + 950 + 75 + 500 + 44560); assert.equal(r.gastos, 900 + 100 + 80 + 45);
  assert.equal(r.egresos, r.costos + r.gastos); assert.equal(r.utilidad, 100000 - r.egresos);
});

test("en_el_flujo_las_compras_salen_el_dia_que_se_pagan_y_la_gente_el_dia_que_se_le_paga", () => {
  const eventos = [ev("pago_personal", "2026-12-05", { monto: 2400 }, 1), ev("pago_prestacion", "2026-12-18", { monto: 5015 }, 2), ev("pago_baja", "2026-12-20", { monto: 20000 }, 3), ev("bono_personal", "2026-11-16", { monto: 500 }, 4), ev("pago_bono", "2026-12-06", { monto: 500 }, 5)];
  const f = flujoDeEfectivo({ ...BASE, compras: [{ id: "c1", fecha: "2026-11-06", monto: 1500, estado: "aprobada" }, { id: "c2", fecha: "2026-11-06", monto: 999, estado: "pendiente" }], eventos });
  const nov = f.meses.find(m => m.mes === "2026-11"), dic = f.meses.find(m => m.mes === "2026-12");
  assert.deepEqual(nov.detalle, { ventas: 100000, gastos: 900 + 1500 + 250, almacen: 8000 + 5000, compras: 1500 }, "en noviembre salió el dinero de las compras aunque no sean gasto; el bono otorgado todavía no es dinero");
  assert.deepEqual(dic.detalle, { pagos_personal: 2400, pagos_bonos: 500, pagos_prestaciones: 5015, pagos_bajas: 20000 });
  assert.equal(dic.acumulado, f.neto);
});

test("un_prestamo_entregado_es_dinero_que_salio_y_solo_el_abono_aparte_es_dinero_que_entra", () => {
  const eventos = [ev("prestamo_solicitud", "2026-11-01", { monto: 1000 }, 1), ev("prestamo_autorizacion", "2026-11-02", { monto: 800 }, 2), ev("prestamo_entrega", "2026-11-03", { monto: 500 }, 3),
    ev("abono_prestamo", "2026-11-14", { monto: 200, semana: { desde: "2026-11-09", hasta: "2026-11-15" } }, 4), ev("abono_prestamo", "2026-11-20", { monto: 100 }, 5)];
  const f = flujoDeEfectivo({ eventos, prestamos: [{ id: "viejo", fecha: "2026-11-04", monto: 300 }, { id: "nuevo", _deEventos: true, fecha: "2026-11-03", monto: 500 }] });
  const nov = f.meses[0];
  assert.equal(nov.detalle.prestamos_entregados, 800); assert.equal(nov.detalle.abonos_prestamos, 100);
  assert.equal(flujoDeEfectivo({ eventos: [{ ...eventos[2], estado: "cancelado" }] }).meses.length, 0, "una entrega cancelada no cuenta");
});

test("un_gasto_de_insumos_puede_ser_cuatro_cosas_y_si_nadie_lo_dijo_no_es_ni_gasto_ni_inventario", () => {
  const eg = (id, mas) => ({ id, fecha: "2026-11-10", monto: 1000, categoria: "insumos", ...mas });
  assert.equal(claseDeInsumo(eg("a", {})), "por_clasificar"); assert.equal(claseDeInsumo(eg("a", { parcelaId: "p1" })), "produccion"); assert.equal(claseDeInsumo(eg("a", { cultivo: "Chile" })), "produccion"); assert.equal(claseDeInsumo(eg("a", { vehiculoId: "m1" })), "vehiculo");
  assert.equal(claseDeInsumo(eg("a", { solicitudId: "s1" })), "inventario", "nació junto con su entrada al almacén"); assert.equal(claseDeInsumo({ categoria: "servicios" }), null);
  const egresos = [eg("a", {}), eg("b", { destinoInsumo: "inventario" }), eg("c", { destinoInsumo: "general" }), eg("d", { destinoInsumo: "produccion" }), eg("e", { destinoInsumo: "otro" })];
  const r = resultadoDelRancho({ egresos });
  const de = (k) => r.lineas.find(l => l.clave === k).monto;
  assert.equal(r.porClasificar.monto, 1000); assert.equal(r.inventario.comprado, 1000); assert.equal(de("insumos_directos"), 1000); assert.equal(de("gastos"), 2000);
  assert.equal(r.egresos, 3000, "lo por clasificar y lo del almacén no bajan la utilidad todavía");
  assert.equal(insumosPorClasificar(egresos).length, 1);
  const f = flujoDeEfectivo({ egresos }); assert.equal(f.meses[0].egresos, 5000, "en el flujo sí sale todo: el dinero se movió");
});

test("un_gasto_capturado_a_una_parcela_es_costo_de_produccion_y_no_gasto_general_y_la_utilidad_no_cambia", () => {
  const egresos = [{ id: "g1", monto: 1500, concepto: "LUZ" }, { id: "g2", monto: 800, concepto: "REFACCION", parcelaId: "p1" }];
  const r = resultadoDelRancho({ ingresos: [{ id: "i1", monto: 10000 }], egresos }), de = (k) => r.lineas.find(l => l.clave === k).monto;
  assert.equal(de("gastos_parcela"), 800); assert.equal(de("gastos"), 1500);
  assert.equal(r.costos, 800); assert.equal(r.gastos, 1500); assert.equal(r.utilidad, 7700);
});

// ── La misma compra, capturada en Inventario Y pagada de la caja (o en Finanzas), no sale dos veces ──
import { gastosDeLaMismaCompra, ligarEntradaAGasto, comprasQuizaDobles } from "./resultado.js";
test("la_urea_pagada_de_la_caja_y_metida_al_almacen_sale_una_sola_vez_del_flujo", () => {
  const entrada = { id: "x1", fecha: "2026-11-19", insumoId: "urea", cantidad: 10, costo_total: 5000 };
  const gasto = { id: "eg-cc1", fecha: "2026-11-19", monto: 5000, categoria: "insumos", destinoInsumo: "inventario", concepto: "Urea", cajachicaId: "cc1" };
  const doble = flujoDeEfectivo({ egresos: [gasto], entradas_inv: [entrada] });
  assert.equal(doble.egresos, 10000, "sin decir nada son dos compras: no se adivina");
  const mismas = gastosDeLaMismaCompra(entrada, { egresos: [gasto], entradas_inv: [entrada] });
  assert.deepEqual(mismas.map(g => g.id), ["eg-cc1"]);
  const r = ligarEntradaAGasto(entrada, gasto, { id: "u1", nombre: "Luis" }, "2026-11-19");
  assert.equal(r.ok, true); assert.equal(r.entrada.egresoId, "eg-cc1"); assert.equal(r.entrada.ligadoPor.nombre, "Luis"); assert.equal(r.egreso.entradaInvId, "x1");
  const una = flujoDeEfectivo({ egresos: [r.egreso], entradas_inv: [r.entrada] });
  assert.equal(una.egresos, 5000);
  assert.equal(resultadoDelRancho({ egresos: [r.egreso], entradas_inv: [r.entrada] }).inventario.comprado, 5000);
  assert.equal(comprasQuizaDobles({ egresos: [r.egreso], entradas_inv: [r.entrada] }).length, 0, "ya ligada, deja de avisar");
  assert.equal(ligarEntradaAGasto(r.entrada, gasto).ok, false, "no se liga dos veces");
});
test("solo_se_propone_el_gasto_que_de_verdad_puede_ser_la_misma_compra", () => {
  const entrada = { id: "x1", fecha: "2026-11-19", costo_total: 5000 };
  const eg = (id, mas) => ({ id, fecha: "2026-11-19", monto: 5000, categoria: "insumos", destinoInsumo: "inventario", ...mas });
  const prop = (egresos, entradas = [entrada]) => gastosDeLaMismaCompra(entrada, { egresos, entradas_inv: entradas }).map(g => g.id);
  assert.deepEqual(prop([eg("a", { monto: 5000.5 })]), [], "otro importe");
  assert.deepEqual(prop([eg("a", { fecha: "2026-11-25" })]), [], "seis días después");
  assert.deepEqual(prop([eg("a", { fecha: "2026-11-22" })]), ["a"], "a tres días sí");
  assert.deepEqual(prop([eg("a", { cancelado: { motivo: "duplicado" } })]), [], "un gasto cancelado no");
  assert.deepEqual(prop([eg("a", { solicitudId: "s1" })]), [], "el que nació con su propia entrada no");
  assert.deepEqual(prop([eg("a", { destinoInsumo: "produccion" })]), [], "lo usado directo en producción no pasó por el almacén");
  assert.deepEqual(prop([eg("a", { categoria: "servicios", destinoInsumo: undefined })]), [], "la luz no es una compra de almacén");
  assert.deepEqual(prop([eg("a", { destinoInsumo: undefined })]), ["a"], "un gasto de insumos que nadie ha clasificado sí se propone");
  assert.deepEqual(prop([eg("a")], [entrada, { id: "x2", fecha: "2026-11-19", costo_total: 5000, yaEsEgreso: true, egresoId: "a" }]), [], "ese gasto ya es de otra entrada");
  assert.deepEqual(gastosDeLaMismaCompra({ id: "x3", fecha: "2026-11-19" }, { egresos: [eg("a")] }), [], "una entrada sin costo no es dinero");
  assert.deepEqual(gastosDeLaMismaCompra({ ...entrada, yaEsEgreso: true }, { egresos: [eg("a")] }), [], "la ya ligada no se vuelve a proponer");
  const sinClasificar = ligarEntradaAGasto(entrada, eg("a", { destinoInsumo: undefined }));
  assert.equal(claseDeInsumo(sinClasificar.egreso), "inventario", "al ligarlo queda dicho que entró al almacén");
});

test("aplicar_un_producto_que_ya_estaba_en_el_almacen_es_costo_pero_no_es_dinero_que_sale_otra_vez", () => {
  const compra = { id: "c1", fecha: "2026-11-10", monto: 5000, categoria: "insumos", destinoInsumo: "inventario", concepto: "Urea" };
  const aplicacion = { id: "a1", fecha: "2026-11-19", monto: 1500, categoria: "insumos", parcelaId: "p1", aplicacionId: "ap1", concepto: "Fertilización — Parcela 1" };
  const deTarea = { id: "a2", fecha: "2026-11-20", monto: 500, categoria: "insumos", parcelaId: "p1", indicacionId: "t1", actividadId: "x1" };
  const directo = { id: "d1", fecha: "2026-11-21", monto: 250, categoria: "insumos", parcelaId: "p1", concepto: "Foliar comprado y aplicado el mismo día" };
  const f = flujoDeEfectivo({ egresos: [compra, aplicacion, deTarea, directo] });
  assert.equal(f.egresos, 5250, "salen la compra y lo que se compró para usarse directo; aplicar lo del almacén no");
  const r = resultadoDelRancho({ egresos: [compra, aplicacion, deTarea, directo] });
  assert.equal(r.egresos, 2250, "al resultado sí van los tres usos (la compra para el almacén no es gasto)");
});

test("lo_que_se_marca_como_personal_en_socios_no_es_ingreso_ni_gasto_del_rancho_pero_no_se_borra", () => {
  const egresos = [{ id: "e1", fecha: "2026-11-05", monto: 1500, categoria: "riego", parcelaId: "p1", destino: "rancho" }, { id: "e2", fecha: "2026-11-07", monto: 800, categoria: "otro", destino: "personal" },
    { id: "e3", fecha: "2026-11-08", monto: 300, categoria: "servicios" }, { id: "e4", fecha: "2026-11-09", monto: 200, categoria: "insumos", destino: "personal" }, { id: "e5", fecha: "2026-11-09", monto: 999, categoria: "otro", traspasoCon: "i9" }];
  const ingresos = [{ id: "i1", fecha: "2026-11-03", monto: 5000 }, { id: "i2", fecha: "2026-11-04", monto: 700, destino: "personal" }, { id: "i9", fecha: "2026-11-09", monto: 999, traspasoCon: "e5" }];
  const r = resultadoDelRancho({ ingresos, egresos });
  assert.equal(r.egresos, 1800, "la despensa de la casa y el traspaso entre bolsas propias no son gasto del rancho; lo no marcado sí");
  assert.equal(r.ingresos, 5000, "ni lo personal ni el traspaso son ingreso");
  assert.equal(r.porClasificar.monto, 0, "un insumo marcado como personal no queda «por clasificar»");
  const f = flujoDeEfectivo({ ingresos, egresos });
  assert.equal(f.egresos, 1800); assert.equal(f.ingresos, 5000);
  assert.equal(egresos.length, 5, "nada se borró: la lista sigue completa para Socios y el banco");
});

test("lo_aplicado_con_producto_del_almacen_sale_en_insumos_consumidos_y_el_total_no_cambia", () => {
  const base = { ingresos: [], actividades: [{ costoMO: 400, costoInsumos: 300, costoMaq: 0 }], egresos: [
    { id: "e1", fecha: "2026-11-05", monto: 250, categoria: "refacciones", parcelaId: "p1" },
    { id: "e2", fecha: "2026-11-06", monto: 1200, categoria: "insumos", parcelaId: "p1", deInventario: true, aplicacionId: "ap1" },
  ] };
  const r = resultadoDelRancho(base), de = (k) => r.produccion.find(x => x.clave === k).monto;
  assert.equal(de("insumos"), 1500, "lo de la actividad más lo de la aplicación");
  assert.equal(de("gastos_parcela"), 250, "y ya no sale además entre los gastos capturados");
  assert.equal(r.produccion.reduce((a, x) => a + x.monto, 0), 400 + 300 + 250 + 1200, "la suma es la misma: sólo cambió de renglón");
});
