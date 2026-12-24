// 24 dic: cancelar en Finanzas el gasto que dejó una aplicación quitaba el costo y no regresaba el producto; y cancelar una compra dejaba en el
// almacén lo que nunca llegó, sin decirlo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dondeSeCancela, loQueSeQuedaEnElAlmacen, conLoSuyo, corregirEntrada, quitarEntrada, actividadCorregida, cancelarConLoSuyo, reactivarConLoSuyo, cancelarSalida, loQueTieneLaSalida } from "./suOtraMitad.js";
import { entrada, estadoDelAlmacen, conExistenciaReal } from "./movimientos.js";
import { nuevaSalida } from "./salidas.js";

test("el_gasto_que_dejo_una_aplicacion_se_cancela_en_la_aplicacion_que_regresa_el_producto", () => {
  const data = { aplicaciones: [{ id: "ap1", fecha: "2026-12-01", parcelaId: "p1" }, { id: "ap2", fecha: "2026-12-02", cancelado: true }], parcelas: [{ id: "p1", nombre: "San Felipe 4" }] };
  assert.match(dondeSeCancela("egresos", { id: "e", aplicacionId: "ap1" }, data), /aplicación del 1 dic 2026 en San Felipe 4.*Aplicaciones.*regresa/s);
  // Si la aplicación ya se canceló, o ya no está, no se deja a nadie sin manera de quitarlo.
  for (const e of [{ id: "e", aplicacionId: "ap2" }, { id: "e", aplicacionId: "no-esta" }, { id: "e" }]) assert.equal(dondeSeCancela("egresos", e, data), ""); assert.equal(dondeSeCancela("ingresos", { id: "g", aplicacionId: "ap1" }, data), "");
});
test("al_cancelar_o_quitar_una_compra_se_dice_lo_que_se_queda_en_el_almacen", () => {
  const data = { entradas_inv: [{ id: "m1", egresoId: "e1", nombre: "Urea", cantidad: 4, unidad: "bulto" }, { id: "m2", egresoId: "e1", nombre: "Hilo", cantidad: 1, unidad: "rollo" }, { id: "m3", nombre: "Otra", cantidad: 9 }] };
  assert.equal(loQueSeQuedaEnElAlmacen("egresos", { id: "e1" }, data), "El almacén no se mueve solo: sigue contando 4 bulto de Urea y 1 rollo de Hilo de esa compra. Si no llegó, corrígelo con un conteo en Inventario.");
  assert.match(loQueSeQuedaEnElAlmacen("entradas_inv", { id: "m3", nombre: "Otra", cantidad: 9, unidad: "kg" }, data), /sigue contando 9 kg de Otra/); assert.equal(loQueSeQuedaEnElAlmacen("egresos", { id: "e2" }, data), ""); assert.equal(loQueSeQuedaEnElAlmacen("entradas_inv", { id: "c", esConteo: true, nombre: "Urea", cantidad: 3 }, data), "", "un conteo sólo dice cuánto había");
});
test("corregir_cuanto_se_vendio_corrige_lo_que_salio_de_la_cosecha_y_el_importe_sin_descuentos", () => {
  const g = { id: "g", monto: 900, montoBruto: 1000, costoVenta: 100, cantidad: 1000, cosechaCantidad: 1000 };
  assert.deepEqual(conLoSuyo("ingresos", g, { ...g, cantidad: 3000, monto: 1400 }), { ...g, cantidad: 3000, cosechaCantidad: 3000, monto: 1400, montoBruto: 1500 });
  assert.deepEqual(conLoSuyo("ingresos", { id: "x", monto: 5, cantidad: 1, cosechaCantidad: 0 }, { id: "x", monto: 6, cantidad: 2, cosechaCantidad: 0 }), { id: "x", monto: 6, cantidad: 2, cosechaCantidad: 0 }, "la que no salió de una cosecha anotada no la mueve");
});

// 24 dic: en Movimientos se corregía una entrada (llegaron 40, no 4) y sólo cambiaba el dinero: el almacén seguía con 4 y a otro precio.
const YO = { id: "u1", nombre: "Luis", rol: "admin" }, HOY = "2026-12-24", CUANDO = "2026-12-24T18:00:00.000Z", UREA = { id: "i1", nombre: "Urea", unidad: "bulto", existencia: 0, costo_unit: 0 };
const mov = (n, cantidad = 4, costoUnit = 300, mas = {}) => ({ ...entrada({ articulo: UREA, cantidad, costoUnit, concepto: "Entrada", quien: YO, cuando: "2026-12-20T18:00:00.000Z", fecha: "2026-12-20" }).evento, id: `ev${n}`, ...mas });
const ei = (mas) => ({ id: "m1", insumoId: "i1", fecha: "2026-12-20", cantidad: 4, costo_total: 1200, ...mas }), hay = (eventos) => { const a = conExistenciaReal([UREA], estadoDelAlmacen(eventos, [UREA]))[0]; return [a.existencia, a.costo_unit]; };
const aplica = (w, ops) => { const l = [...w]; for (const o of ops.filter(x => x.sec === "eventos")) { const i = l.findIndex(e => e.id === o.item.id); if (i < 0) l.push(o.item); else l[i] = o.item; } return l; };
test("corregir_una_entrada_en_movimientos_corrige_la_existencia_y_el_promedio_del_almacen", () => {
  const w = [mov(1)], a = ei({ _evento: "ev1" }), r = corregirEntrada(a, { ...a, cantidad: 40, costo_total: 10000 }, { eventos: w, entradas_inv: [a] }, { quien: YO, cuando: CUANDO, hoy: HOY });
  const d = aplica(w, r.ops); assert.deepEqual(hay(w), [4, 300]); assert.deepEqual(hay(d), [40, 250]); assert.equal(r.dice, "");
  // Se corrige otra vez: sale de la última, no de la primera.
  const b = { ...a, cantidad: 40, costo_total: 10000, _evento: r.entrada._evento }, r2 = corregirEntrada(b, { ...b, cantidad: 41 }, { eventos: d, entradas_inv: [b] }, { quien: YO, cuando: "2026-12-24T19:00:00.000Z", hoy: HOY }); assert.equal(hay(aplica(d, r2.ops))[0], 41);
  assert.deepEqual(corregirEntrada(a, { ...a, proveedor: "Otro" }, { eventos: w, entradas_inv: [a] }, { quien: YO, cuando: CUANDO, hoy: HOY }).ops, [], "cambiar el proveedor no mueve el almacén");
});
test("la_entrada_de_antes_que_no_dice_cual_es_su_movimiento_se_encuentra_solo_si_no_hay_duda", () => {
  const a = ei(), uno = quitarEntrada(a, { eventos: [mov(1), mov(2, 9)], entradas_inv: [a] }, { quien: YO, cuando: CUANDO }); assert.deepEqual([uno.ops.length, uno.ops[0].item.id, uno.ops[0].item.estado, uno.dice], [1, "ev1", "cancelado", ""]);
  const dos = quitarEntrada(a, { eventos: [mov(1), mov(2)], entradas_inv: [a, ei({ id: "m2" })] }, { quien: YO, cuando: CUANDO }); assert.deepEqual(dos.ops, []); assert.match(dos.dice, /El almacén no se mueve solo/);
  assert.match(quitarEntrada({ ...a, egresoId: "e1" }, { eventos: [mov(1)], entradas_inv: [a], egresos: [{ id: "e1", monto: 1200, concepto: "Compra de Urea" }] }, { quien: YO, cuando: CUANDO }).dice, /Su gasto \(Compra de Urea, \$1,200\) sigue en Finanzas/);
  assert.deepEqual(quitarEntrada({ ...a, esConteo: true }, { eventos: [mov(1)], entradas_inv: [a] }, { quien: YO, cuando: CUANDO }), { ops: [], dice: "" }, "un conteo no trae mercancía");
});
test("la_entrada_y_el_gasto_con_que_se_pago_dicen_el_mismo_importe_aunque_se_corrija_uno", () => {
  const a = ei({ _evento: "ev1", egresoId: "e1", yaEsEgreso: true }), e = { id: "e1", monto: 1200, fecha: "2026-12-20", entradaInvId: "m1" };
  const r = corregirEntrada(a, { ...a, costo_total: 1600 }, { eventos: [mov(1)], entradas_inv: [a], egresos: [e] }, { quien: YO, cuando: CUANDO, hoy: HOY }); assert.equal(r.ops.find(o => o.sec === "egresos").item.monto, 1600);
  const deCinco = corregirEntrada(a, { ...a, costo_total: 1600 }, { eventos: [mov(1)], entradas_inv: [a], egresos: [{ ...e, monto: 5000 }] }, { quien: YO, cuando: CUANDO, hoy: HOY }); assert.equal(deCinco.ops.some(o => o.sec === "egresos"), false, "una factura de varias cosas no cambia por una");
});

// 24 dic: corregirle la NOTA a un trabajo de hace un mes le volvía a poner precio a su máquina con la cuota de hoy.
test("corregir_la_nota_de_un_trabajo_no_cambia_lo_que_costo_y_corregir_las_horas_usa_la_cuota_de_ese_dia", () => {
  const a = { id: "a", registradoPor: { tipo: "planta", id: "t" }, maquinariaId: "m", horas_trab: 8, horas_maq: 8, sueldoDia: 400, costoMO: 400, costoMaq: 1600, costoInsumos: 600, costoTotal: 2600, insumos: [{ costo: 600 }] };
  const w = { trabajadores: [{ id: "t", sueldo_dia: 500 }], maquinaria: [{ id: "m", costo_hora: 300 }] }, de = (cambio) => { const r = actividadCorregida(a, { ...a, ...cambio }, w); return [r.costoMO, r.costoMaq, r.costoInsumos, r.costoTotal]; };
  assert.deepEqual(de({ observaciones: "otra nota" }), [400, 1600, 600, 2600]); assert.deepEqual(de({ horas_maq: 4 }), [400, 800, 600, 1800]); assert.deepEqual(de({ horas_trab: 4 }), [200, 1600, 600, 2400]);
  const sinCosto = { ...a, costoMaq: 0, sueldoDia: undefined }; assert.equal(actividadCorregida(sinCosto, { ...sinCosto, horas_maq: 2 }, w).costoMaq, 600, "si no se guardó con cuánto, la de su ficha");
});

const Q = { motivo: "se capturó mal", quien: "Luis", cuando: CUANDO }, item = (r, sec, id) => r.ops.find(o => o.sec === sec && (!id || o.item.id === id))?.item;
test("un_gasto_de_caja_chica_se_cancela_y_regresa_en_los_dos_lados", () => {
  const w = { cajachica: [{ id: "c1", monto: 100, fecha: HOY }], egresos: [{ id: "e1", cajachicaId: "c1", monto: 100 }, { id: "e2", monto: 100 }] }, r = cancelarConLoSuyo("cajachica", w.cajachica[0], w, Q);
  assert.deepEqual([r.ops.length, item(r, "cajachica").cancelado, item(r, "egresos").id, item(r, "egresos").motivoCancelacion], [2, true, "e1", "Se canceló su movimiento de caja chica: se capturó mal"]); assert.deepEqual(r.bitacora.map(b => [b.accion, b.sec]), [["cancelo", "cajachica"], ["cancelo", "egresos"]]);
  const v = reactivarConLoSuyo("cajachica", item(r, "cajachica"), { cajachica: [item(r, "cajachica")], egresos: [item(r, "egresos")] }, { quien: "Luis", cuando: CUANDO }); assert.deepEqual(v.ops.map(o => [o.sec, o.item.cancelado]), [["cajachica", false], ["egresos", false]]);
  // Desde Finanzas se iba el costo y la caja seguía diciendo que salió el dinero.
  assert.match(dondeSeCancela("egresos", w.egresos[0], w), /caja chica.*Cancélalo ahí/); assert.equal(dondeSeCancela("egresos", w.egresos[0], { cajachica: [{ id: "c1", cancelado: true }] }), "");
});
test("cancelar_un_abono_se_lleva_la_venta_que_dejo_y_todo_queda_en_la_bitacora", () => {
  const c = { id: "k", concepto: "Adelanto", monto: 1000, estado: "pagado", abonos: [{ id: "a1", tipo: "especie", monto: 1000, fecha: HOY }] }, w = { creditos: [c], ingresos: [{ id: "g", origenCredito: "k", abonoId: "a1", monto: 1000 }] };
  const r = cancelarConLoSuyo("creditos", c, w, { ...Q, abonoId: "a1" }); assert.deepEqual([item(r, "creditos").estado, item(r, "creditos").abonos[0].cancelado, item(r, "creditos").cancelado, item(r, "ingresos").cancelado], ["activo", true, undefined, true]);
  assert.deepEqual(r.bitacora.map(b => [b.sec, b.registro.monto, b.motivo]), [["creditos", 1000, "se capturó mal"], ["ingresos", 1000, "Se canceló el abono en especie: se capturó mal"]]); assert.equal(cancelarConLoSuyo("creditos", c, w, { ...Q, abonoId: "no-esta" }), null);
});
test("al_cancelar_un_gasto_se_avisa_lo_que_no_se_mueve_solo", () => {
  const e = { id: "e1", monto: 1200, creditoId: "k" }, w = { egresos: [e], creditos: [{ id: "k", monto: 1200, abonos: [{ id: "a", monto: 200 }] }], entradas_inv: [{ id: "m1", egresoId: "e1", nombre: "Urea", cantidad: 4, unidad: "bulto" }] };
  const a = cancelarConLoSuyo("egresos", e, w, Q).avisos; assert.equal(a.length, 2); assert.match(a[0], /sigue contando 4 bulto de Urea/); assert.match(a[1], /su deuda ya tiene abonos: la deuda se queda/);
  assert.match(cancelarConLoSuyo("egresos", { id: "e3", indicacionId: "i", deInventario: true, monto: 5 }, {}, Q).avisos[0], /producto no regresa solo/);
});

// 24 dic: al cancelar una salida por báscula, lo que se le había bajado a la deuda del cliente se quedaba bajado (Deudas sólo decía después que «de más»).
test("cancelar_una_salida_regresa_lo_que_bajo_de_la_deuda_y_dice_lo_que_ya_se_habia_cobrado", () => {
  const salida = nuevaSalida({ datos: { cultivo: "Chile", parcelaId: "p1", cliente: "Cliente inventado", pesadas: [{ bruto: 3000, tara: 1000, ticket: "x" }], categorias: [{ categoria: "Primera", kg: 1000, precioKg: 90 }] }, quien: YO, cuando: CUANDO, fecha: HOY, id: "sal-2" }).evento;
  // La salida se corrigió una vez (se le puso precio): lo bajado lleva el identificador de antes.
  const s = { id: "sal-2", antes: ["sal-1"], cliente: "Cliente inventado" }, data = { eventos: [salida], ingresos: [{ id: "g1", salidaId: "sal-2", monto: 5000 }, { id: "g2", salidaId: "sal-2", monto: 100, cancelado: true }, { id: "g3", monto: 7 }],
    creditos: [{ id: "c1", proveedor: "Cliente inventado", concepto: "Adelanto", monto: 50000, estado: "pagado", abonos: [{ id: "ab-sal-1", salidaId: "sal-1", monto: 50000 }] }, { id: "c2", proveedor: "Cliente inventado", concepto: "Préstamo", monto: 60000, estado: "activo", abonos: [{ id: "ab-sal-1-2", salidaId: "sal-1", monto: 40000 }, { id: "otro", monto: 1000 }] }] };
  assert.equal(loQueTieneLaSalida(s, data), "Ya se le habían bajado $90,000 a lo que se le debe a Cliente inventado: se le regresan. Ya se cobraron $5,000: ese dinero se queda registrado; si se regresó, cancélalo en Finanzas.");
  const r = cancelarSalida(s, data, { motivo: "no salió el camión", quien: YO, cuando: CUANDO }); assert.ok(r.ok, r.dice);
  const de = (sec, id) => r.ops.find(o => o.sec === sec && o.item.id === id)?.item; assert.equal(de("eventos", "sal-2").estado, "cancelado");
  assert.deepEqual([de("creditos", "c1").estado, de("creditos", "c2").estado], ["activo", "activo"]); assert.equal(de("creditos", "c1").abonos[0].cancelado, true); assert.match(de("creditos", "c1").abonos[0].motivoCancelacion, /Se canceló su salida por báscula: no salió el camión/); assert.deepEqual(de("creditos", "c2").abonos.map(a => !!a.cancelado), [true, false], "el abono en dinero no se toca");
  assert.equal(r.bitacora.length, 2); assert.equal(r.ops.length, 3, "y el cobro no se cancela solo");
  assert.equal(cancelarSalida(s, data, { motivo: "", quien: YO, cuando: CUANDO }).ok, false); assert.equal(loQueTieneLaSalida({ id: "otra", antes: [] }, data), "");
});
