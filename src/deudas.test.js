// LO QUE SE DEBE (src/deudas.js): de qué nace una deuda, qué le toca a cada cuenta y cómo se le baja lo entregado. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { recibioDinero, esFiado, fiadosConDeuda, fiadosSinDeuda, deudaNueva, gastoFiado, abonarDeuda, loQueVaConEl, cambiosConEl, gastoDeEsaDeuda, cambiosConElAbono, opsDeAbono, deudaDeEseGasto, queDioSegun, deudasDeLaHoja, entregasPorBajar, bajarDeLasDeudas, leFaltaVencimiento, corregirConEl, loQueSeDebe, conQueSePaga, compraFiada, fichasBorradas, reactivado } from "./deudas.js";
import { saldoCredito, marcarCancelado, sumarDinero } from "./calculos.js";

const QUIEN = { id: "u1", nombre: "Administración", rol: "admin" }, HOY = "2026-12-24";
let k = 0; const con = (mas = {}) => ({ proveedores: [], egresos: [], quien: QUIEN, hoy: HOY, nuevoId: (p) => `${p}-${++k}`, ...mas });
const base = { concepto: "Adelanto por su cosecha", proveedor: "Cliente Inventado", monto: "1000.50", fecha: "2026-11-01", recibido: "dinero", formaPago: "cosecha" };
const de = (r, sec) => r.ops.filter(o => o.sec === sec).map(o => o.item);

test("lo_que_dieron_en_dinero_es_una_deuda_y_nada_mas_y_se_sabe_que_ese_dia_entro_dinero", () => {
  const r = deudaNueva(base, con()); assert.equal(r.ok, true, r.dice);
  assert.deepEqual(r.ops.map(o => [o.tipo, o.sec]), [["add", "proveedores"], ["add", "creditos"]], "su ficha, porque no estaba, y la deuda");
  const [c] = de(r, "creditos"); assert.deepEqual([c.monto, c.fecha, c.estado, c.abonos, c.recibido, c.formaPago, c.proveedorId, c.registradoPor.nombre], [1000.5, "2026-11-01", "activo", [], "dinero", "cosecha", de(r, "proveedores")[0].id, "Administración"]);
  assert.equal(recibioDinero(c), true); assert.equal(c.egresoId, undefined);
  const ya = deudaNueva({ ...base, proveedor: "  cliente  INVENTADO " }, con({ proveedores: [{ id: "pv9", nombre: "Cliente Inventado" }] })); assert.deepEqual([ya.ops.length, de(ya, "creditos")[0].proveedorId], [1, "pv9"], "si ya está en Proveedores se usa esa ficha");
});

test("lo_que_se_compro_fiado_nace_como_deuda_y_como_gasto_ligados_por_el_mismo_importe", () => {
  const r = deudaNueva({ ...base, recibido: "cosas", concepto: "Costales", paraQue: "produccion", cultivo: "Chile", gastoParcelaId: "p1" }, con()), [c] = de(r, "creditos"), [e] = de(r, "egresos");
  assert.equal(r.ok, true, r.dice); assert.deepEqual([e.creditoId, c.egresoId], [c.id, e.id], "cada uno sabe del otro");
  assert.deepEqual([e.monto, e.fecha, e.concepto, e.categoria, e.destinoInsumo, e.parcelaId, e.cultivo, e.proveedor], [1000.5, "2026-11-01", "Costales", "insumos", "produccion", "p1", "Chile", "Cliente Inventado"]);
  assert.deepEqual([esFiado(e), recibioDinero(c)], [true, false], "no salió dinero ni entró dinero");
  const clase = (paraQue, mas = {}) => { const g = de(deudaNueva({ ...base, recibido: "cosas", paraQue, ...mas }, con()), "egresos")[0]; return [g.categoria, g.destinoInsumo, g.vehiculoId, g.parcelaId]; };
  assert.deepEqual(clase("almacen"), ["insumos", "inventario", null, null]); assert.deepEqual(clase("general"), ["otro", undefined, null, null]); assert.deepEqual(clase("maquina", { vehiculoId: "m1", gastoParcelaId: "p1" }), ["refacciones", undefined, "m1", null]); assert.deepEqual(clase(""), ["insumos", undefined, null, null], "si no se sabe para qué fue, queda por clasificar");
});

test("lo_fiado_que_ya_estaba_capturado_como_gasto_se_liga_y_no_se_captura_otra_vez", () => {
  const gasto = { id: "e1", fecha: "2026-11-01", monto: 1000.5, concepto: "Costales", metodo: "transferencia" };
  const r = deudaNueva({ ...base, recibido: "cosas", paraQue: "capturado", egresoId: "e1" }, con({ egresos: [gasto] }));
  assert.deepEqual(r.ops.map(o => [o.tipo, o.sec]), [["add", "proveedores"], ["add", "creditos"], ["upd", "egresos"]]); const [e] = de(r, "egresos"), [c] = de(r, "creditos");
  assert.deepEqual([e.id, e.monto, e.metodo, e.metodoAntes, e.creditoId, c.egresoId], ["e1", 1000.5, "credito", "transferencia", c.id, "e1"], "el mismo gasto, que ya no sale del flujo hasta que se abone");
  assert.match(deudaNueva({ ...base, recibido: "cosas", paraQue: "capturado" }, con({ egresos: [gasto] })).dice, /Falta decir cuál es/); assert.match(deudaNueva({ ...base, recibido: "cosas", paraQue: "capturado", egresoId: "e1", monto: 900 }, con({ egresos: [gasto] })).dice, /no son la misma cantidad/);
  assert.match(deudaNueva({ ...base, recibido: "cosas", paraQue: "capturado", egresoId: "e1" }, con({ egresos: [{ ...gasto, creditoId: "otro" }] })).dice, /ya tiene su deuda/);
});

test("a_quien_la_base_no_le_deja_dar_de_alta_proveedores_la_deuda_lleva_el_nombre_y_no_deja_una_ficha_sin_subir", () => {
  const r = deudaNueva(base, con({ conFicha: false })); assert.deepEqual(r.ops.map(o => o.sec), ["creditos"]); assert.deepEqual([r.credito.proveedorId, r.credito.proveedor], ["", "Cliente Inventado"]);
  const g = gastoFiado({ fecha: "2026-12-01", concepto: "Balero", monto: 480, proveedor: "Refaccionaria" }, con({ conFicha: false })); assert.deepEqual([g.ops.map(o => o.sec), g.credito.proveedorId, g.credito.proveedor], [["creditos", "egresos"], "", "Refaccionaria"]);
  assert.equal(deudaNueva(base, con({ conFicha: false, proveedores: [{ id: "pv9", nombre: "cliente inventado" }] })).credito.proveedorId, "pv9", "si ya está dada de alta, sí se usa");
});

test("una_deuda_no_se_guarda_si_le_falta_lo_que_la_hace_deuda", () => {
  const dice = (mas, c) => deudaNueva({ ...base, ...mas }, con(c)).dice;
  assert.match(dice({ concepto: " " }), /Falta de qué es/); assert.match(dice({ monto: 0 }), /Falta cuánto/); assert.match(dice({ monto: "-5" }), /Falta cuánto/); assert.match(dice({ fecha: "" }), /Falta qué día/); assert.match(dice({ fecha: "24/12/2026" }), /Falta qué día/);
  assert.match(dice({ fecha: "2026-12-25" }), /no ha llegado/); assert.match(dice({ recibido: "" }), /Falta decir qué dieron/); assert.match(dice({ proveedor: "", proveedorId: "" }), /Falta a quién/); assert.match(dice({ vencimiento: "2026-10-01" }), /antes de la deuda/);
});

test("un_gasto_que_se_dice_fiado_deja_su_deuda_y_lo_demas_del_gasto_no_cambia", () => {
  const g = { id: "e7", fecha: "2026-12-01", concepto: "Balero", categoria: "refacciones", monto: 480, proveedor: "Refaccionaria Inventada", vehiculoId: "m1", parcelaId: null, metodo: "transferencia" };
  const r = gastoFiado(g, con({ vencimiento: "2027-01-01" })), [e] = de(r, "egresos"), [c] = de(r, "creditos"); assert.equal(r.ok, true, r.dice);
  assert.deepEqual({ ...e, metodo: 0, creditoId: 0, registradoPor: 0 }, { ...g, metodo: 0, creditoId: 0, registradoPor: 0 }); assert.deepEqual([e.metodo, e.creditoId, c.egresoId, c.monto, c.vencimiento, c.concepto, c.recibido, c.formaPago], ["credito", c.id, "e7", 480, "2027-01-01", "Balero", "cosas", "dinero"]);
  assert.match(gastoFiado({ ...g, proveedor: "" }, con()).dice, /Falta a quién/, "una deuda sin a quién no se puede cobrar ni pagar");
  assert.equal(esFiado({ pagadoCon: "credito" }), true, "también lo dicho al asistente"); assert.equal(esFiado({ metodo: "efectivo" }), false); assert.equal(esFiado(null), false);
});

test("lo_que_se_dijo_fiado_y_no_tiene_su_deuda_se_dice_para_que_alguien_la_capture", () => {
  // «Se compró un balero fiado», dicho al asistente: es gasto, y nadie ha dicho a quién se le debe. Sigue contando como dinero que salió hasta que tenga su deuda.
  const egresos = [{ id: "e1", fecha: "2026-12-01", monto: 480, pagadoCon: "credito" }, { id: "e2", monto: 50, metodo: "credito", creditoId: "c1" }, { id: "e3", monto: 70, metodo: "credito", creditoId: "c2" }, { id: "e4", monto: 9, pagadoCon: "credito", cancelado: true }, { id: "e5", monto: 5, metodo: "efectivo" }];
  const creditos = [{ id: "c1" }, { id: "c2", cancelado: true }]; assert.deepEqual([...fiadosConDeuda(egresos, creditos)], ["e2"]); assert.deepEqual(fiadosSinDeuda(egresos, creditos).map(e => e.id), ["e1", "e3"]);
  const r = deudaNueva({ concepto: "Balero", proveedor: "Refaccionaria", monto: 480, fecha: "2026-12-01", recibido: "cosas", paraQue: "capturado", egresoId: "e1" }, con({ egresos })); assert.equal(r.ok, true, r.dice); assert.deepEqual(fiadosSinDeuda([r.egreso], [r.credito]), []);
});

test("lo_capturado_antes_de_preguntar_que_dieron_se_lee_por_la_pantalla_de_donde_salio", () => {
  assert.equal(recibioDinero({ formaPago: "dinero" }), true, "Deudas: la casilla decía que lo dieron en dinero");
  assert.equal(recibioDinero({ formaPago: "dinero", cosechaComprometida: "" }), false, "Proveedores: ahí «dinero» era cómo se iba a PAGAR, no lo que dieron");
  assert.equal(recibioDinero({ formaPago: "cosecha", cosechaComprometida: "" }), false); assert.equal(recibioDinero({ recibido: "cosas", formaPago: "dinero" }), false); assert.equal(recibioDinero({ recibido: "dinero", formaPago: "cosecha" }), true);
});

test("abonar_baja_el_saldo_y_la_deuda_queda_pagada_cuando_ya_no_se_debe_nada", () => {
  const c = { id: "c1", monto: 1000, abonos: [], estado: "activo" }, a = abonarDeuda(c, { monto: "400", fecha: "2026-12-01", quien: QUIEN }).credito, b = abonarDeuda(a, { id: "abZ", monto: 600, fecha: "2026-12-02", nota: " último " }).credito;
  assert.deepEqual([a.estado, saldoCredito(a).saldo, a.abonos[0].tipo, a.abonos[0].registradoPor.nombre], ["activo", 600, "dinero", "Administración"]); assert.deepEqual([b.estado, saldoCredito(b).saldo, b.abonos[1].id, b.abonos[1].nota, c.abonos.length], ["pagado", 0, "abZ", "último", 0]);
  assert.equal(abonarDeuda(c, { monto: 0, fecha: "2026-12-01" }).ok, false); assert.equal(abonarDeuda(c, { monto: 5, fecha: "" }).ok, false);
});

test("al_cancelar_o_reactivar_lo_fiado_van_juntos_el_gasto_y_su_deuda_salvo_que_ya_se_haya_abonado", () => {
  const c = { id: "c1", egresoId: "e1", monto: 100, abonos: [] }, e = { id: "e1", creditoId: "c1", monto: 100 }, d = (mas = {}) => ({ creditos: [c], egresos: [e], ...mas }), ids = (l) => l.map(x => [x.sec, x.registro.id]);
  assert.deepEqual(ids(loQueVaConEl("creditos", c, d())), [["egresos", "e1"]]); assert.deepEqual(ids(loQueVaConEl("egresos", e, d())), [["creditos", "c1"]]);
  const abonada = { ...c, abonos: [{ id: "a", monto: 40 }] }; assert.deepEqual(ids(loQueVaConEl("egresos", e, d({ creditos: [abonada] }))), [], "ya se le abonó: la deuda se queda para que alguien la vea");
  assert.deepEqual(ids(loQueVaConEl("egresos", e, d({ creditos: [marcarCancelado(c, { motivo: "x" })] }))), [], "la que ya estaba cancelada no se toca");
  assert.deepEqual(ids(loQueVaConEl("creditos", marcarCancelado(c, { motivo: "x" }), d({ egresos: [marcarCancelado(e, { motivo: "Se canceló su deuda: x" })] }), { reactivar: true })), [["egresos", "e1"]], "y al reactivar regresa el que se había ido con ella");
  assert.deepEqual(ids(loQueVaConEl("creditos", marcarCancelado(c, { motivo: "x" }), d({ egresos: [marcarCancelado(e, { motivo: "estaba doble" })] }), { reactivar: true })), [], "el que se canceló por otra cosa no revive solo");
  assert.deepEqual(loQueVaConEl("ingresos", { id: "g" }, d()), []);
});

/* ════════════ DE LA HOJA DE ENVÍOS: LO QUE EL CLIENTE HA DADO ════════════ */
test("al_cancelar_una_deuda_el_gasto_que_ya_estaba_de_antes_no_se_cancela_regresa_a_como_estaba", () => {
  // El gasto existía por su lado (pagado por transferencia) y se le puso una deuda: cancelar la deuda no borra que se gastó.
  const gasto = { id: "e1", fecha: "2026-11-01", monto: 1000.5, concepto: "Costales", metodo: "transferencia" }, r = deudaNueva({ ...base, recibido: "cosas", paraQue: "capturado", egresoId: "e1" }, con({ egresos: [gasto] })), [c] = de(r, "creditos"), [e] = de(r, "egresos"), firma = { motivo: "No era deuda", quien: "Luis", cuando: "2026-12-24T18:00:00.000Z" };
  const [x, ...mas] = cambiosConEl("creditos", c, { creditos: [c], egresos: [e] }, firma); assert.deepEqual([mas.length, x.sec, x.accion, x.item.id, x.item.metodo, x.item.creditoId, !!x.item.cancelado], [0, "egresos", "", "e1", "transferencia", null, false]); assert.equal(esFiado(x.item), false);
  const cc = marcarCancelado(c, firma), [y] = cambiosConEl("creditos", cc, { creditos: [cc], egresos: [x.item] }, { ...firma, reactivar: true }); assert.deepEqual([y.item.metodo, y.item.creditoId, y.item.metodoAntes], ["credito", c.id, "transferencia"], "y si se reactiva la deuda, se vuelven a ligar");
  assert.deepEqual(cambiosConEl("creditos", cc, { creditos: [cc], egresos: [marcarCancelado(x.item, { motivo: "Estaba doble" })] }, { ...firma, reactivar: true }), [], "si mientras tanto alguien canceló el gasto, no revive");
  // Los que nacieron juntos, se cancelan y se reactivan juntos, cada uno con su motivo.
  const j = deudaNueva({ ...base, recibido: "cosas", paraQue: "general" }, con()), [jc] = de(j, "creditos"), [je] = de(j, "egresos"), [z] = cambiosConEl("creditos", jc, { creditos: [jc], egresos: [je] }, firma); assert.deepEqual([z.accion, z.item.cancelado, z.item.motivoCancelacion, z.item.canceladoPor, z.antes.id], ["cancelo", true, "Se canceló su deuda: No era deuda", "Luis", je.id]);
  const jcc = marcarCancelado(jc, firma), [w] = cambiosConEl("creditos", jcc, { creditos: [jcc], egresos: [z.item] }, { ...firma, reactivar: true }); assert.deepEqual([w.accion, w.item.cancelado, w.item.historialCancelacion[0].motivo], ["reactivo", false, "Se canceló su deuda: No era deuda"]);
});

test("si_la_deuda_ya_estaba_capturada_el_gasto_fiado_se_liga_a_ella_y_cancelar_el_gasto_no_se_la_lleva", () => {
  const deuda = { id: "c1", concepto: "Fertilizante", proveedorId: "pv1", proveedor: "Agro Inventada", monto: 9000, fecha: "2026-11-05", abonos: [], estado: "activo", formaPago: "dinero" }, provs = [{ id: "pv1", nombre: "Agro Inventada" }], g = { id: "e1", fecha: "2026-11-05", concepto: "Fertilizante", monto: 9000, categoria: "insumos", proveedor: "agro inventada" };
  assert.equal(deudaDeEseGasto(g, [deuda], provs).id, "c1"); for (const no of [{ monto: 8000 }, { fecha: "2026-11-20" }, { proveedor: "Otra" }]) assert.equal(deudaDeEseGasto({ ...g, ...no }, [deuda], provs), null, JSON.stringify(no));
  for (const otra of [{ egresoId: "e7" }, { recibido: "dinero" }, { cancelado: true }]) assert.equal(deudaDeEseGasto(g, [{ ...deuda, ...otra }], provs), null, JSON.stringify(otra));
  const r = gastoFiado(g, con({ proveedores: provs, deudaYaCapturada: deuda })), [e] = de(r, "egresos"), [c] = de(r, "creditos"); assert.equal(r.ok, true, r.dice); assert.deepEqual(r.ops.map(o => [o.tipo, o.sec]), [["upd", "creditos"], ["add", "egresos"]]);
  assert.deepEqual([e.creditoId, e.metodo, c.egresoId, c.recibido, c.monto, recibioDinero(c)], ["c1", "credito", "e1", "cosas", 9000, false]); assert.match(gastoFiado({ ...g, monto: 8000 }, con({ proveedores: provs, deudaYaCapturada: deuda })).dice, /no son la misma cantidad/);
  const [x, ...mas] = cambiosConEl("egresos", e, { creditos: [c], egresos: [e] }, { motivo: "Estaba doble", quien: "Luis" }); assert.deepEqual([mas.length, x.sec, x.accion, !!x.item.cancelado, x.item.egresoId], [0, "creditos", "", false, null], "la deuda era de antes: se queda, sin ese gasto");
});

test("la_misma_compra_fiada_confirmada_en_dos_telefonos_deja_una_deuda_y_una_ficha", () => {
  const g = { id: "eg-sol-1-0", fecha: "2026-12-10", concepto: "Compra: Urea", monto: 4500, categoria: "insumos", proveedor: "Fertilizantes Inventados" }, de1 = () => gastoFiado(g, { quien: QUIEN, hoy: HOY }).ops.map(o => `${o.sec}|${o.item.id}`); assert.deepEqual(de1(), de1()); assert.equal(new Set(de1()).size, 3);
  assert.doesNotMatch(de1().join(), /Inventad/i, "sin el nombre escrito en el identificador"); assert.notEqual(gastoFiado({ ...g, id: "eg-2" }, { quien: QUIEN, hoy: HOY }).credito.id, gastoFiado(g, { quien: QUIEN, hoy: HOY }).credito.id);
});

test("corregir_cuanto_fue_lo_fiado_lo_corrige_en_la_deuda_y_en_su_gasto", () => {
  // Se corregía la deuda (de 5,000 a 4,500) y el costo se quedaba en 5,000.
  const r = deudaNueva({ ...base, recibido: "cosas", paraQue: "general", monto: 5000 }, con()), [c] = de(r, "creditos"), [e] = de(r, "egresos"), w = { creditos: [c], egresos: [e] }, sale = (l) => l.map(x => [x.sec, x.item.id, x.item.monto, x.item.fecha]);
  assert.deepEqual(sale(corregirConEl("creditos", c, { ...c, monto: 4500 }, w)), [["egresos", e.id, 4500, "2026-11-01"]]); assert.deepEqual(sale(corregirConEl("creditos", c, { ...c, fecha: "2026-11-03" }, w)), [["egresos", e.id, 5000, "2026-11-03"]]); assert.deepEqual(corregirConEl("creditos", c, { ...c, concepto: "Otro" }, w), []);
  const abonada = { ...c, abonos: [{ id: "a", monto: 4500 }] }, [d] = corregirConEl("egresos", e, { ...e, monto: 4500 }, { creditos: [abonada], egresos: [e] }); assert.deepEqual([d.sec, d.item.monto, d.item.estado], ["creditos", 4500, "pagado"]); assert.deepEqual(corregirConEl("creditos", c, { ...c, monto: 4500 }, { creditos: [c], egresos: [marcarCancelado(e, { motivo: "x" })] }), []);
});

test("lo_que_se_le_entrego_de_mas_a_uno_no_le_resta_a_lo_que_se_le_debe_a_otro", () => {
  const cr = (monto, formaPago, ab = 0, mas = {}) => ({ id: `c${monto}`, monto, formaPago, abonos: ab ? [{ id: "x", monto: ab }] : [], ...mas }); assert.deepEqual(loQueSeDebe([cr(100000, "dinero"), cr(60000, "cosecha", 90000), cr(500, "cosecha", 100), cr(9000, "dinero", 0, { cancelado: true })]), { total: 100400, dinero: 100000, cosecha: 400, deMas: 30000 });
});

test("si_a_la_ficha_le_cambian_el_nombre_lo_entregado_sigue_llegando_a_su_deuda", () => {
  const provs = [{ id: "pv1", nombre: "Cliente Inventado López" }], creditos = [{ id: "c1", concepto: "Adeudo", proveedorId: "pv1", proveedor: "Cliente Inventado", monto: 100000, fecha: "2026-10-30", recibido: "dinero", formaPago: "cosecha", abonos: [], estado: "activo" }], v = (cliente, id) => ({ venta: 30000, contraAdelanto: true, salida: { id, cliente, fecha: "2026-11-10", cultivo: "Chile", neto: 1000 } });
  const [x, ...mas] = entregasPorBajar({ ventas: [v("Cliente Inventado", "s1"), v("cliente inventado lopez", "s2")], creditos, proveedores: provs }); assert.deepEqual([mas.length, x.total, x.creditos.map(c => c.id), x.saldo], [0, 60000, ["c1"], 100000], "el nombre de antes y el de ahora son la misma persona");
  assert.equal(entregasPorBajar({ ventas: [v("Cliente Inventado", "s1")], creditos, proveedores: [...provs, { id: "pv2", nombre: "Cliente Inventado" }] })[0].creditos.length, 0, "si hoy hay otra ficha con ese nombre, es otra persona"); assert.equal(deudaDeEseGasto({ proveedor: "Cliente Inventado", monto: 700, fecha: "2026-11-05" }, [{ ...creditos[0], recibido: "cosas", monto: 700, fecha: "2026-11-05" }], provs).id, "c1");
  const hoja = deudasDeLaHoja({ pagos: [{ cliente: "Cliente Inventado", fecha: "2026-10-31", concepto: "Adeudo", monto: 100000 }], creditos, proveedores: provs }); assert.equal(hoja[0].estado, "ya", "y la hoja, que trae el nombre de siempre, la reconoce");
  const otra = deudaNueva({ ...base, proveedor: "Cliente Inventado" }, con({ proveedores: provs, creditos })); assert.deepEqual([otra.ops.length, otra.credito.proveedorId], [1, "pv1"], "capturarle otra deuda con el nombre de antes usa su ficha, no hace otra"); assert.equal(gastoFiado({ fecha: "2026-12-01", concepto: "Balero", monto: 480, proveedor: "Cliente Inventado" }, con({ proveedores: provs, creditos })).credito.proveedorId, "pv1");
});

test("antes_de_capturar_una_deuda_se_busca_si_su_gasto_ya_estaba", () => {
  const eg = (id, mas = {}) => ({ id, fecha: "2026-11-02", concepto: "Costales", monto: 1500, metodo: "efectivo", ...mas }), busca = (...l) => gastoDeEsaDeuda({ monto: 1500, fecha: "2026-11-01", proveedor: "Cliente Inventado" }, l)?.id;
  assert.equal(busca(eg("a", { monto: 1400 }), eg("b", { fecha: "2026-11-09" }), eg("c")), "c"); assert.equal(busca(eg("a"), eg("b", { proveedor: "cliente INVENTADO" })), "b", "si hay dos, el que dice el mismo nombre");
  for (const no of [{ creditoId: "c9" }, { cajachicaId: "cc1" }, { cancelado: true }, { categoria: "insumos", entradaInvId: "ei1", metodo: "credito", creditoId: "x" }]) assert.equal(busca(eg("a", no)), undefined, JSON.stringify(no));
  assert.match(deudaNueva({ ...base, recibido: "cosas", paraQue: "capturado", egresoId: "e1" }, con({ egresos: [{ id: "e1", fecha: "2026-11-01", monto: 1000.5, cajachicaId: "cc1" }] })).dice, /caja chica/, "lo que ya salió de la caja no se quedó a deber");
});

test("por_lo_que_escribio_la_hoja_se_propone_si_dio_dinero_o_cosas_y_lo_que_no_se_entiende_se_pregunta", () => {
  const v = (...l) => l.map(queDioSegun);
  assert.deepEqual(v("Préstamo", "PRESTAMO PARA COSTALES", "Adelanto", "anticipo cosecha", "Transferencia", "Adeudo", "efectivo"), Array(7).fill("dinero")); assert.deepEqual(v("Costales", "arpillas", "Semilla", "pago de costales", "Diesel"), Array(5).fill("cosas")); assert.deepEqual(v("Varios", "", null), [null, null, null]);
});

const PAGOS = [{ cliente: "Cliente Inventado", fecha: "2026-10-30", concepto: "Adeudo", monto: 50000 }, { cliente: "Cliente Inventado", fecha: "2026-10-31", concepto: "Prestamo", monto: 10000 }, { cliente: "Cliente Inventado", fecha: "2026-10-30", concepto: "Costales", monto: 1400 }, { cliente: "Cliente Inventado", fecha: null, concepto: "Varios", monto: 700 }];
test("lo_que_dio_el_cliente_en_la_hoja_entra_a_deudas_una_sola_vez_aunque_la_hoja_se_suba_de_nuevo", () => {
  const l = deudasDeLaHoja({ pagos: PAGOS }); assert.deepEqual(l.map(x => [x.estado, x.recibido]), [["nueva", "dinero"], ["nueva", "dinero"], ["nueva", "cosas"], ["nueva", null]]);
  assert.equal(new Set(l.map(x => x.id)).size, 4); assert.deepEqual(deudasDeLaHoja({ pagos: PAGOS }).map(x => x.id), l.map(x => x.id), "siempre el mismo identificador"); assert.equal(l[0].preguntaCuando, true, "un «adeudo» ya se debía ese día: el dinero pudo entrar antes"); assert.equal(l[1].preguntaCuando, false);
  const guardadas = l.map(x => ({ id: x.id, monto: x.monto, fecha: x.fecha, proveedor: x.cliente, abonos: [] }));
  assert.deepEqual(deudasDeLaHoja({ pagos: PAGOS, creditos: guardadas }).map(x => x.estado), ["ya", "ya", "ya", "ya"]);
  const otra = deudasDeLaHoja({ pagos: [...PAGOS.slice(0, 1), { ...PAGOS[1], monto: 12000 }, { ...PAGOS[1], fecha: "2026-11-06", monto: 15000 }], creditos: guardadas });
  assert.deepEqual(otra.map(x => [x.estado, x.con?.monto]), [["ya", 50000], ["cambio", 10000], ["nueva", undefined]], "si la hoja ahora trae otra cantidad se dice, y no se pisa lo guardado");
  assert.deepEqual(deudasDeLaHoja({ pagos: PAGOS.slice(0, 1), creditos: [{ ...guardadas[0], cancelado: true }] }).map(x => x.estado), ["cancelada"], "lo que alguien canceló no se vuelve a meter solo");
});
test("dos_renglones_iguales_de_la_hoja_son_dos_y_el_capturado_a_mano_se_reconoce", () => {
  const dos = [PAGOS[1], PAGOS[1]], l = deudasDeLaHoja({ pagos: dos }); assert.deepEqual([l.length, new Set(l.map(x => x.id)).size], [2, 2]);
  const aMano = [{ id: "cr1", proveedorId: "pv1", monto: 10000, fecha: "2026-11-02", abonos: [] }], m = deudasDeLaHoja({ pagos: dos, creditos: aMano, proveedores: [{ id: "pv1", nombre: "CLIENTE INVENTADO" }] });
  assert.deepEqual(m.map(x => [x.estado, x.con?.id]), [["ya", "cr1"], ["nueva", undefined]], "una captura a mano tapa un renglón, no los dos"); assert.deepEqual(deudasDeLaHoja({ pagos: dos, creditos: [{ ...aMano[0], fecha: "2026-11-20" }], proveedores: [{ id: "pv1", nombre: "Cliente Inventado" }] }).map(x => x.estado), ["nueva", "nueva"], "de otra fecha es otro");
});

/* ════════════ LO ENTREGADO SE LE BAJA A TODO LO QUE SE LE DEBE, DE LO MÁS VIEJO A LO MÁS NUEVO ════════════ */
const venta = (id, fecha, monto) => ({ salida: { id, fecha, cliente: "Cliente inventado", cultivo: "Chile", neto: 100 }, venta: monto, contraAdelanto: true });
const cr = (id, fecha, monto, mas = {}) => ({ id, fecha, monto, concepto: id, proveedor: "CLIENTE INVENTADO", abonos: [], estado: "activo", recibido: "dinero", ...mas });
test("si_la_hoja_trae_un_renglon_nuevo_en_medio_no_se_recorren_los_que_ya_estaban", () => {
  // Dos préstamos del mismo día con el mismo nombre; la siguiente hoja trae otro ARRIBA. Se decía que los viejos cambiaron de cantidad y entraba el que no era.
  const P = (monto) => ({ cliente: "Cliente Inventado", fecha: "2026-11-06", concepto: "Prestamo", monto }), cr = (f) => ({ id: f.id, proveedor: f.cliente, concepto: f.concepto, monto: f.monto, fecha: f.fecha, abonos: [] }), uno = deudasDeLaHoja({ pagos: [P(10000), P(20000)] }).map(cr);
  const dos = deudasDeLaHoja({ pagos: [P(5000), P(10000), P(20000)], creditos: uno }); assert.deepEqual(dos.map(x => [x.monto, x.estado]), [[5000, "nueva"], [10000, "ya"], [20000, "ya"]]); assert.equal(new Set(dos.map(x => x.id)).size, 3); assert.ok(!uno.some(c => c.id === dos[0].id));
  assert.deepEqual(deudasDeLaHoja({ pagos: [P(10000), P(25000)], creditos: uno }).map(x => [x.monto, x.estado, x.con?.monto]), [[10000, "ya", 10000], [25000, "cambio", 20000]], "si de verdad cambió una cantidad, se dice contra la que quedó suelta");
  const otra = deudasDeLaHoja({ pagos: [P(5000), P(10000), P(20000)], creditos: [...uno, cr(dos[0])] }); assert.deepEqual(otra.map(x => x.estado), ["ya", "ya", "ya"]);
});

test("lo_entregado_se_reparte_entre_todas_las_deudas_del_cliente_empezando_por_la_mas_vieja", () => {
  const creditos = [cr("nueva", "2026-11-06", 300), cr("vieja", "2026-10-30", 1000), cr("ajena", "2026-01-01", 999, { proveedor: "Otro" }), cr("pagada", "2026-01-01", 5, { estado: "pagado" })];
  const [e] = entregasPorBajar({ ventas: [venta("s2", "2026-11-20", 700), venta("s1", "2026-11-10", 500)], creditos });
  assert.deepEqual([e.total, e.saldo, e.creditos.map(c => c.id)], [1200, 1300, ["vieja", "nueva"]]);
  const r = bajarDeLasDeudas(e, { quien: QUIEN }), por = Object.fromEntries(r.map(c => [c.id, c.abonos.map(a => [a.id, a.fecha, a.monto, a.tipo, a.salidaId])]));
  assert.deepEqual(por, { vieja: [["ab-s1", "2026-11-10", 500, "cosecha", "s1"], ["ab-s2", "2026-11-20", 500, "cosecha", "s2"]], nueva: [["ab-s2-2", "2026-11-20", 200, "cosecha", "s2"]] }, "la segunda entrega acaba de pagar la vieja y le abona a la nueva");
  assert.deepEqual(r.map(c => [c.id, c.estado, saldoCredito(c).saldo]), [["vieja", "pagado", 0], ["nueva", "activo", 100]]);
  assert.deepEqual(entregasPorBajar({ ventas: [venta("s1", "2026-11-10", 500), venta("s2", "2026-11-20", 700)], creditos: r }), [], "ya no se ofrece"); assert.equal(sumarDinero(r.map(c => saldoCredito(c).saldo)), 100);
});
test("si_se_le_entrego_mas_de_lo_que_dio_lo_de_mas_queda_a_la_vista_en_la_ultima_deuda", () => {
  const [e] = entregasPorBajar({ ventas: [venta("s1", "2026-11-10", 1500)], creditos: [cr("a", "2026-10-30", 1000), cr("b", "2026-11-06", 300)] }), r = bajarDeLasDeudas(e);
  assert.deepEqual(r.map(c => [c.id, c.estado, saldoCredito(c).saldo]), [["a", "pagado", 0], ["b", "pagado", -200]]);
});
test("si_despues_cambia_lo_que_vale_una_entrega_ya_bajada_se_ofrece_la_diferencia_y_nunca_se_baja_dos_veces", () => {
  const [e] = entregasPorBajar({ ventas: [venta("s1", "2026-11-10", 500)], creditos: [cr("a", "2026-10-30", 1000)] }), [a] = bajarDeLasDeudas(e);
  const [d] = entregasPorBajar({ ventas: [venta("s1", "2026-11-10", 560)], creditos: [a] }); assert.deepEqual([d.total, d.saldo, d.salidas.length], [60, 500, 1], "se supo el precio bueno: faltan 60");
  const [b] = bajarDeLasDeudas(d); assert.deepEqual([b.abonos.map(x => x.monto), new Set(b.abonos.map(x => x.id)).size, saldoCredito(b).saldo], [[500, 60], 2, 440]);
  assert.deepEqual(entregasPorBajar({ ventas: [venta("s1", "2026-11-10", 400)], creditos: [a] }).map(x => [x.total, x.deMas]), [[0, 100]], "si vale menos, se dice que se le bajó de más");
  const cancelado = { ...a, abonos: a.abonos.map(x => marcarCancelado(x, { motivo: "no era" })) }, [o] = entregasPorBajar({ ventas: [venta("s1", "2026-11-10", 500)], creditos: [cancelado] }); assert.equal(o.total, 500, "un abono cancelado no cuenta");
  const [c] = bajarDeLasDeudas(o); assert.deepEqual([c.abonos.length, new Set(c.abonos.map(x => x.id)).size, saldoCredito(c).saldo], [2, 2, 500], "y el nuevo no pisa al cancelado");
});
test("si_se_cancela_una_entrega_que_ya_se_le_habia_bajado_a_su_deuda_se_dice", () => {
  const [e] = entregasPorBajar({ ventas: [venta("s1", "2026-11-10", 500), venta("s2", "2026-11-12", 80)], creditos: [cr("a", "2026-10-30", 1000)] }), [a] = bajarDeLasDeudas(e);
  assert.deepEqual(entregasPorBajar({ ventas: [venta("s2", "2026-11-12", 80)], creditos: [a] }).map(x => [x.cliente, x.total, x.deMas]), [["CLIENTE INVENTADO", 0, 500]]);
});
test("sin_ninguna_deuda_capturada_se_dice_y_no_hay_nada_que_bajar", () => {
  const [e] = entregasPorBajar({ ventas: [venta("s1", "2026-11-10", 500), { ...venta("s3", "2026-11-11", 90), contraAdelanto: false }] }); assert.deepEqual([e.cliente, e.total, e.creditos, e.saldo], ["Cliente inventado", 500, [], null]); assert.deepEqual(bajarDeLasDeudas(e), []);
});
test("lo_que_se_paga_con_cosecha_no_se_reclama_como_deuda_sin_fecha_de_vencimiento", () => {
  assert.equal(leFaltaVencimiento(cr("a", "2026-10-30", 1000, { formaPago: "cosecha" })), false, "se va bajando con cada entrega: no tiene una fecha que le falte");
  assert.equal(leFaltaVencimiento(cr("b", "2026-10-30", 400, { formaPago: "dinero" })), true); assert.equal(leFaltaVencimiento(cr("c", "2026-10-30", 400, { vencimiento: "2027-01-01" })), false); assert.equal(leFaltaVencimiento(null), false);
});

// ── La revisión del 24 dic ──
const F = { quien: "Luis", cuando: "2026-12-24T18:00:00.000Z" }, pon = (w, sec, item) => ({ ...w, [sec]: w[sec].some(x => x.id === item.id) ? w[sec].map(x => (x.id === item.id ? item : x)) : [...w[sec], item] });
const cancela = (w, sec, id, motivo = "Me equivoqué") => { const x = w[sec].find(y => y.id === id); return cambiosConEl(sec, x, w, { ...F, motivo }).reduce((d, y) => pon(d, y.sec, y.item), pon(w, sec, marcarCancelado(x, { motivo, ...F }))); };
const reactiva = (w, sec, id) => { const x = w[sec].find(y => y.id === id); return cambiosConEl(sec, x, w, { ...F, reactivar: true }).reduce((d, y) => pon(d, y.sec, y.item), pon(w, sec, reactivado(x, F))); };
const vive = (w) => [w.egresos.filter(e => !e.cancelado).map(e => e.monto), w.creditos.filter(c => !c.cancelado).map(c => c.monto)];

test("lo_que_se_cancelo_junto_regresa_junto_se_reactive_desde_donde_se_reactive", () => {
  const r = gastoFiado({ id: "e1", fecha: "2026-12-10", concepto: "Fertilizante", categoria: "otro", monto: 5000, proveedor: "Agro Inventada" }, con()), w = { creditos: de(r, "creditos"), egresos: de(r, "egresos") }, c = w.creditos[0].id;
  for (const [de1, por] of [[["creditos", c], ["egresos", "e1"]], [["egresos", "e1"], ["creditos", c]], [["creditos", c], ["creditos", c]], [["egresos", "e1"], ["egresos", "e1"]]]) { const x = cancela(w, ...de1); assert.deepEqual(vive(x), [[], []]); assert.deepEqual(vive(reactiva(x, ...por)), [[5000], [5000]], `se canceló en ${de1[0]} y se reactivó en ${por[0]}`); }
  // Un gasto que se quedó sin su deuda (la cancelaron y nadie la regresó) puede volver a tenerla: antes contestaba «ya tiene su deuda».
  const solo = { creditos: [marcarCancelado(w.creditos[0], { motivo: "x", ...F })], egresos: w.egresos }; assert.equal(gastoDeEsaDeuda({ monto: 5000, fecha: "2026-12-10", proveedor: "Agro Inventada" }, solo.egresos, solo.creditos)?.id, "e1"); assert.equal(gastoDeEsaDeuda({ monto: 5000, fecha: "2026-12-10" }, w.egresos, w.creditos), null);
  const otra = deudaNueva({ ...base, recibido: "cosas", concepto: "Fertilizante", proveedor: "Agro Inventada", monto: 5000, fecha: "2026-12-10", paraQue: "capturado", egresoId: "e1" }, con(solo)); assert.equal(otra.ok, true, otra.dice); assert.match(deudaNueva({ ...base, recibido: "cosas", monto: 5000, paraQue: "capturado", egresoId: "e1" }, con(w)).dice, /ya tiene su deuda/);
});

test("una_compra_fiada_de_varios_productos_es_una_deuda_por_el_total_y_un_gasto_por_producto", () => {
  const g = (i, monto) => ({ id: `eg-sol-1-${i}`, fecha: "2026-12-23", concepto: `Compra: producto ${i}`, categoria: "insumos", monto, proveedor: "Refaccionaria Inventada" }), tres = [g(0, 4500.1), g(1, 4500), g(2, 1000)];
  const r = compraFiada(tres, { ...con({ nuevoId: undefined }), concepto: "Compra de la solicitud" }), [c, ...mas] = de(r, "creditos"), e = de(r, "egresos"); assert.equal(r.ok, true, r.dice); assert.deepEqual([mas.length, c.monto, c.recibido, e.map(x => [x.monto, x.creditoId === c.id, x.metodo])], [0, 10000.1, "cosas", [[4500.1, true, "credito"], [4500, true, "credito"], [1000, true, "credito"]]]);
  assert.deepEqual(compraFiada(tres, { ...con({ nuevoId: undefined }), concepto: "x" }).ops.map(o => o.item.id), r.ops.map(o => o.item.id), "en dos teléfonos es la misma"); assert.equal(fiadosConDeuda(e, [c]).size, 3, "ninguno es dinero que salió");
  // Cancelar un producto le quita eso a la deuda, no la deuda entera; regresarlo lo regresa.
  const w = { creditos: [c], egresos: e }, menos = cancela(w, "egresos", "eg-sol-1-2"); assert.deepEqual(vive(menos), [[4500.1, 4500], [9000.1]]); assert.deepEqual(vive(reactiva(menos, "egresos", "eg-sol-1-2")), [[4500.1, 4500, 1000], [10000.1]]);
  const nada = cancela(w, "creditos", c.id); assert.deepEqual(vive(nada), [[], []]); assert.deepEqual(vive(reactiva(nada, "creditos", c.id)), [[4500.1, 4500, 1000], [10000.1]]); assert.deepEqual(vive(reactiva(nada, "egresos", "eg-sol-1-1")), [[4500.1, 4500, 1000], [10000.1]], "se fueron juntos: regresan todos");
  // Corregir cuánto fue uno corrige el total que se debe; si el total ya decía otra cosa no se toca.
  const [x] = corregirConEl("egresos", e[1], { ...e[1], monto: 4000 }, w); assert.deepEqual([x.sec, x.item.monto], ["creditos", 9500.1]); assert.deepEqual(corregirConEl("egresos", e[1], { ...e[1], monto: 4000 }, { ...w, creditos: [{ ...c, monto: 8000 }] }), []); assert.deepEqual(corregirConEl("creditos", c, { ...c, monto: 9000 }, w), [], "entre cuáles se reparte lo dice una persona");
});

test("si_la_deuda_de_esa_compra_ya_estaba_por_el_total_o_por_un_producto_se_liga_y_no_se_debe_dos_veces", () => {
  const g = (i, monto) => ({ id: `e${i}`, fecha: "2026-12-23", concepto: `Producto ${i}`, categoria: "insumos", monto, proveedor: "Refaccionaria Inventada" }), provs = [{ id: "pv1", nombre: "Refaccionaria Inventada" }], d = (monto) => ({ id: "cr-de-antes", concepto: "Fertilizante", proveedorId: "pv1", monto, fecha: "2026-12-23", abonos: [], estado: "activo", formaPago: "dinero" }), debe = (r, antes) => sumarDinero(r.ops.reduce((l, o) => (o.sec === "creditos" ? [...l.filter(c => c.id !== o.item.id), o.item] : l), [antes]).map(c => c.monto));
  const total = compraFiada([g(1, 5000), g(2, 4000)], { ...con({ proveedores: provs }), suDeuda: d(9000) }); assert.equal(total.ok, true, total.dice); assert.equal(debe(total, d(9000)), 9000); assert.deepEqual(de(total, "egresos").map(e => e.creditoId), ["cr-de-antes", "cr-de-antes"]);
  const uno = compraFiada([g(1, 4500), g(2, 4500)], { ...con({ proveedores: provs }), deCada: { e1: d(4500) } }); assert.equal(uno.ok, true, uno.dice); assert.equal(debe(uno, d(4500)), 9000, "el que ya estaba y el otro"); assert.deepEqual(new Set(de(uno, "egresos").map(e => e.creditoId)).size, 2);
  assert.match(compraFiada([g(1, 5000), g(2, 5000)], { ...con({ proveedores: provs }), suDeuda: d(9000) }).dice, /no son la misma cantidad/); assert.equal(compraFiada([g(1, 5000), { ...g(2, 1), monto: 0 }], con({ proveedores: provs })).ok, false, "nada a medias");
});

test("una_ficha_que_se_borro_no_estorba_para_volver_a_tener_una_con_ese_nombre", () => {
  // La base guarda la lápida de lo borrado: si la ficha nueva nacía con el mismo identificador, no aparecía nunca.
  const g = { id: "eg-1", fecha: "2026-12-10", concepto: "Balero", monto: 480, categoria: "refacciones", proveedor: "Refaccionaria Nueva" }, f1 = gastoFiado(g, { quien: QUIEN, hoy: HOY }).ficha, borro = (id) => ({ accion: "borro", tabla: "proveedores", registroId: id });
  const borradas = fichasBorradas([borro(f1.id), { accion: "cancelo", tabla: "proveedores", registroId: "x" }, { accion: "borro", tabla: "vehiculos", registroId: "y" }]); assert.deepEqual([...borradas], [f1.id]);
  const f2 = gastoFiado(g, { quien: QUIEN, hoy: HOY, borradas }).ficha; assert.notEqual(f2.id, f1.id); assert.equal(gastoFiado(g, { quien: QUIEN, hoy: HOY, borradas }).ficha.id, f2.id, "en los dos teléfonos, la misma");
  assert.notEqual(deudaNueva({ ...base, proveedor: "Refaccionaria Nueva" }, { quien: QUIEN, hoy: HOY, borradas: fichasBorradas([borro(f1.id), borro(f2.id)]) }).ficha.id, f2.id);
});

test("corregir_un_movimiento_de_la_caja_chica_corrige_el_gasto_que_dejo_y_al_reves", () => {
  const m = { id: "cc1", tipo: "salida", monto: 1000, fecha: "2026-12-20", concepto: "Refrescos" }, e = { id: "eg-cc1", cajachicaId: "cc1", monto: 1000, fecha: "2026-12-20" }, w = { cajachica: [m], egresos: [e], creditos: [] }, sale = (l) => l.map(x => [x.sec, x.item.id, x.item.monto, x.item.fecha]);
  assert.deepEqual(sale(corregirConEl("egresos", e, { ...e, monto: 100 }, w)), [["cajachica", "cc1", 100, "2026-12-20"]]); assert.deepEqual(sale(corregirConEl("cajachica", m, { ...m, monto: 100, fecha: "2026-12-21" }, w)), [["egresos", "eg-cc1", 100, "2026-12-21"]]);
  assert.deepEqual(corregirConEl("egresos", e, { ...e, concepto: "x" }, w), []);
});

// 24 dic: un pago en especie deja una venta y un abono. Cancelar el abono se llevaba la venta; cancelar la venta dejaba la deuda bajada.
test("la_venta_de_un_pago_en_especie_y_su_abono_se_cancelan_y_regresan_juntos_desde_cualquiera", () => {
  const c = { id: "k", monto: 1000, fecha: "2026-10-01", estado: "pagado", abonos: [{ id: "a1", tipo: "especie", monto: 1000, fecha: "2026-11-01" }] }, g = { id: "g", origenCredito: "k", abonoId: "a1", monto: 1000, fecha: "2026-11-01", metodo: "especie" }, q = { quien: "Luis", cuando: "2026-12-24T18:00:00Z" };
  const [x] = cambiosConEl("ingresos", g, { creditos: [c] }, { motivo: "no se entregó", ...q }); assert.deepEqual([x.sec, x.item.estado, saldoCredito(x.item).saldo, x.item.abonos[0].cancelado, x.item.abonos[0].motivoCancelacion, x.accion], ["creditos", "activo", 1000, true, "Se canceló su venta: no se entregó", "cancelo"]);
  const [y] = cambiosConEl("ingresos", g, { creditos: [x.item] }, { reactivar: true, ...q }); assert.deepEqual([y.item.estado, saldoCredito(y.item).saldo], ["pagado", 0]);
  // El abono que alguien canceló por su lado no regresa porque regrese la venta; y una venta cualquiera no mueve ninguna deuda.
  assert.deepEqual(cambiosConEl("ingresos", g, { creditos: [{ ...c, abonos: [marcarCancelado(c.abonos[0], { motivo: "otro", ...q })] }] }, { reactivar: true, ...q }), []); assert.deepEqual(cambiosConEl("ingresos", { id: "v", monto: 5 }, { creditos: [c] }, { motivo: "x", ...q }), []);
});
// 24 dic: el cobro de un embarque, la venta que dejó y el abono que bajó la deuda son un solo hecho. Se cancelaba la venta en Finanzas y
// Por cobrar seguía diciendo «cobrado».
test("el_cobro_de_un_embarque_su_venta_y_su_abono_se_cancelan_y_regresan_juntos", () => {
  const e = { id: "e", folio: "E-1", estadoCobro: "cobrado", montoCobrado: 900, liquidaciones: [{ id: "l1", monto: 300, ingresoId: "g1" }, { id: "l2", monto: 600, ingresoId: "g2" }] }, q = { quien: "Luis", cuando: "2026-12-24T18:00:00Z" };
  const c = { id: "k", monto: 1000, estado: "activo", abonos: [{ id: "a1", tipo: "cosecha", monto: 600, liquidacionId: "l2" }] }, g = { id: "g2", embarqueId: "e", liquidacionId: "l2", monto: 600, metodo: "contra deuda" };
  const s = cambiosConEl("ingresos", g, { creditos: [c], embarques: [e] }, { motivo: "se capturó mal", ...q }), de = (x, sec) => x.find(y => y.sec === sec).item;
  assert.deepEqual([de(s, "embarques").estadoCobro, de(s, "embarques").montoCobrado, saldoCredito(de(s, "creditos")).saldo], ["pendiente", 300, 1000]);
  const r = cambiosConEl("ingresos", g, { creditos: [de(s, "creditos")], embarques: [de(s, "embarques")] }, { reactivar: true, ...q }); assert.deepEqual([de(r, "embarques").estadoCobro, de(r, "embarques").montoCobrado, saldoCredito(de(r, "creditos")).saldo], ["cobrado", 900, 400]);
  // Desde el abono, en Deudas: se van la venta y el cobro.
  const d = cambiosConElAbono(c, c.abonos[0], { ingresos: [g, { id: "g1", embarqueId: "e", liquidacionId: "l1", monto: 300 }], embarques: [e] }, { motivo: "no era de esa deuda", ...q });
  assert.deepEqual([d.length, de(d, "ingresos").id, de(d, "ingresos").motivoCancelacion, de(d, "embarques").montoCobrado], [2, "g2", "Se canceló el abono: no era de esa deuda", 300]);
  // Y al reactivar esa venta regresa el abono que se había ido con ella, aunque quien se canceló primero fuera él.
  const v = cambiosConEl("ingresos", de(d, "ingresos"), { creditos: [{ ...c, abonos: [marcarCancelado(c.abonos[0], { motivo: "no era de esa deuda", ...q })] }], embarques: [de(d, "embarques")] }, { reactivar: true, ...q }); assert.equal(saldoCredito(de(v, "creditos")).saldo, 400);
});
test("corregir_cuanto_fue_una_venta_corrige_el_abono_y_el_cobro_del_embarque_que_son_lo_mismo", () => {
  const c = { id: "k", monto: 1000, estado: "activo", abonos: [{ id: "a1", tipo: "cosecha", monto: 600, fecha: "2026-11-01", liquidacionId: "l2" }, { id: "a2", tipo: "especie", monto: 100, fecha: "2026-11-02" }] };
  const e = { id: "e", estadoCobro: "cobrado", montoCobrado: 900, liquidaciones: [{ id: "l1", monto: 300 }, { id: "l2", monto: 600, fecha: "2026-11-01" }] }, w = { creditos: [c], embarques: [e] };
  const g = { id: "g2", liquidacionId: "l2", monto: 600, fecha: "2026-11-01" }, s = corregirConEl("ingresos", g, { ...g, monto: 900, fecha: "2026-11-03" }, w), de = (sec) => s.find(y => y.sec === sec).item;
  assert.deepEqual([de("creditos").abonos[0].monto, de("creditos").abonos[0].fecha, de("creditos").estado, de("embarques").montoCobrado, de("embarques").liquidaciones[1].fecha, de("embarques").estadoCobro], [900, "2026-11-03", "pagado", 1200, "2026-11-03", "cobrado"]);
  const v = { id: "g", origenCredito: "k", abonoId: "a2", monto: 100, fecha: "2026-11-02" }; assert.equal(corregirConEl("ingresos", v, { ...v, monto: 150 }, w)[0].item.abonos[1].monto, 150);
  assert.deepEqual(corregirConEl("ingresos", v, { ...v, concepto: "otra cosa" }, w), []); assert.deepEqual(corregirConEl("ingresos", { id: "z", monto: 1 }, { id: "z", monto: 2 }, w), []);
});

// 24 dic: en Deudas el abono no preguntaba con qué se pagó. A una deuda que se paga con cosecha se le anotaba lo entregado y salía como dinero.
test("un_abono_con_cosecha_deja_su_venta_y_no_es_dinero_que_sale_se_capture_donde_se_capture", () => {
  const c = { id: "k", concepto: "Adelanto", monto: 1000, fecha: "2026-10-01", estado: "activo", abonos: [] }, quien = { id: "u", nombre: "Luis", rol: "admin" }, de = (x, sec) => x.ops.find(o => o.sec === sec)?.item;
  const con = opsDeAbono(c, { tipo: "especie", monto: 600, fecha: "2026-11-05", cultivo: "Chile", cantidad: 100, unidad: "kg", parcelaId: "p1", nota: "" }, { quien, cliente: "Cliente inventado" });
  assert.deepEqual([de(con, "creditos").abonos[0].tipo, saldoCredito(de(con, "creditos")).saldo, de(con, "ingresos").metodo, de(con, "ingresos").cultivo, de(con, "ingresos").cantidad, de(con, "ingresos").unidad], ["especie", 400, "especie", "Chile", 100, "kg"]);
  assert.deepEqual([de(con, "ingresos").origenCredito, de(con, "ingresos").abonoId], ["k", de(con, "creditos").abonos[0].id], "la venta y el abono se conocen");
  const dinero = opsDeAbono(c, { tipo: "dinero", monto: 1000, fecha: "2026-11-05" }, { quien }); assert.deepEqual([dinero.ops.length, de(dinero, "creditos").estado, de(dinero, "creditos").abonos[0].cultivo], [1, "pagado", undefined]);
  assert.match(opsDeAbono(c, { tipo: "especie", monto: 5, fecha: "2026-11-05" }, { quien }).dice, /qué se entregó/); assert.match(opsDeAbono(c, { tipo: "dinero", monto: 0, fecha: "2026-11-05" }, { quien }).dice, /cuánto/);
  assert.match(opsDeAbono(c, { tipo: "", monto: 5, fecha: "2026-11-05" }, { quien }).dice, /en dinero o con cosecha/);
});

// 25 dic: «Semana», la pantalla para juntar el dinero del sábado, decía «saldo total de créditos por pagar» con una deuda que se paga con cosecha.
test("donde_sale_lo_que_se_debe_se_dice_si_es_con_dinero_o_con_cosecha", () => {
  assert.equal(conQueSePaga({ total: 300, dinero: 0, cosecha: 300 }), "Todo se paga con cosecha, no con dinero.");
  assert.equal(conQueSePaga({ total: 500, dinero: 200, cosecha: 300 }), "Con dinero $200 · con cosecha $300.");
  assert.equal(conQueSePaga({ total: 200, dinero: 200, cosecha: 0 }), "", "con dinero es lo de siempre: no hace falta decirlo"); assert.equal(conQueSePaga({ total: 0, dinero: 0, cosecha: 0 }), ""); assert.equal(conQueSePaga(), "");
});
