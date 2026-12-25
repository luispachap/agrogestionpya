// TODO POR SU CICLO CON UNA SOLA CUENTA (23 dic): el reporte de una siembra, Finanzas, Reportes y ¿Cómo vamos? dicen lo mismo.
import test from "node:test";
import assert from "node:assert/strict";
import { porCiclo, ciclosDe, analisisDe, reporteSiembra, cicloDeCadaSiembra, renglonesPorSiembra, cuentasDe, cosechadoEntre, reportesPorVariedad, ultimoCicloPorParcela, siembrasPorCultivo, vendidoSinCultivo } from "./porCiclo.js";
import { recordarUltimo } from "./recordar.js";
import { ciclosDeParcela } from "./ciclosDelRancho.js";
import { nuevaSalida } from "./salidas.js";

const act = (id, fecha, tipo, costoMO, mas = {}) => ({ id, fecha, tipo, costoMO, costoMaq: 0, costoInsumos: 0, costoTotal: costoMO, parcelaId: "p1", ...mas });
const siembra = (id, cultivoNombre, fechaSiembra, fechaCosechaReal, mas = {}) => ({ id, parcelaId: "p1", cultivoNombre, fechaSiembra, fechaCosechaReal, estado: "cosechada", ...mas });
const parcelas = [{ id: "p1", nombre: "PARCELA UNO", hectareas: 2 }, { id: "p2", nombre: "PARCELA DOS", hectareas: 3 }];

test("el_reporte_de_la_siembra_trae_lo_mismo_que_su_ciclo_tambien_lo_de_despues_de_su_ultima_fecha", () => {
  // La trilla se pagó dos semanas después de la fecha de cosecha, y un día de chile cayó en las fechas del frijol.
  const data = { parcelas, siembras: [siembra("f", "Frijol", "2026-06-25", "2026-09-26")], eventos: [],
    actividadesContables: [act("a", "2026-07-10", "Siembra", 100, { cultivo: "Frijol" }), act("b", "2026-08-10", "Riego", 50), act("c", "2026-10-10", "Trillar", 30, { cultivo: "Frijol" }), act("d", "2026-08-11", "Riego", 7, { cultivo: "Chile" })] };
  const r = reporteSiembra(data, "f"), c = ciclosDeParcela(ciclosDe(data), "p1").find(x => x.cultivo === "Frijol");
  assert.equal(r.total, 180); assert.equal(c.costo, 180); assert.equal(r.ciclo.nombre, c.nombre);
  assert.deepEqual(r.porActividad.map(a => [a.tipo, a.total, a.count]), [["Siembra", 100, 1], ["Riego", 50, 1], ["Trillar", 30, 1]]);
});

test("dos_siembras_del_mismo_ciclo_en_una_parcela_suman_exacto_lo_del_ciclo", () => {
  // Dos variedades a la vez (1 y 2 hectáreas): lo que no dice de cuál es se reparte por superficie, al centavo; lo que la nombra, entero.
  const data = { parcelas, siembras: [siembra("x", "Maíz", "2026-05-01", "2026-10-01", { superficie: 1, variedadNombre: "UNO" }), siembra("y", "Maíz", "2026-05-01", "2026-10-01", { superficie: 2, variedadNombre: "DOS" })], eventos: [],
    actividadesContables: [act("a", "2026-06-01", "Riego", 100, { cultivo: "Maíz", costoInsumos: 0.01, costoTotal: 100.01 }), act("b", "2026-06-02", "Siembra", 10, { cultivo: "Maíz", siembraId: "x" }), act("c", "2026-10-20", "Desgranar", 9, { cultivo: "Maíz" })],
    ingresosContables: [{ id: "v", fecha: "2026-11-01", monto: 90, cultivo: "Maíz", parcelaId: "p1" }] };
  const x = reporteSiembra(data, "x"), y = reporteSiembra(data, "y"), c = ciclosDe(data).ciclos[0];
  assert.equal(Math.round((x.total + y.total) * 100), Math.round(c.costo * 100)); assert.equal(c.costo, 119.01); assert.equal(x.ingresoTotal + y.ingresoTotal, 90);
  assert.equal(x.costoRepartido > 0 && y.costoRepartido > x.costoRepartido, true); assert.equal(x.porActividad.find(a => a.tipo === "Siembra").total, 10); assert.equal(y.porActividad.find(a => a.tipo === "Siembra"), undefined);
});

test("cada_siembra_es_de_un_ciclo_el_ajo_por_su_temporada_y_lo_demas_por_lo_que_se_trabajo", () => {
  const ciclo = (clave, nombre) => ({ clave, nombre }), r = (fecha, cultivo, c, monto = 10, parcelaId = "p1") => ({ tipo: "costo", fecha, cultivo, ciclo: c, monto, parcelaId });
  const m25 = ciclo("Maíz|2025", "Maíz 2025"), m26 = ciclo("Maíz|2026", "Maíz 2026");
  const de = cicloDeCadaSiembra([r("2025-12-01", "Maíz", m25), r("2026-01-10", "Maíz", m25, 40), r("2026-06-01", "Maíz", m26), r("2026-07-01", "Frijol", ciclo("Frijol|2026", "Frijol 2026"), 5, "p2")],
    [siembra("v", "Maíz", "2025-11-20", "2026-01-15"), siembra("n", "Maíz", "2026-05-20", "2026-09-01"), siembra("aj", "Ajo", "2026-09-20", "", { fechaCosechaEstimada: "2027-07-31", estado: "activa" }), siembra("f", "Frijol", "2026-06-20", "2026-09-20"), siembra("nada", "Calabaza", "2026-06-20", "2026-09-20")]);
  assert.deepEqual(["v", "n", "aj", "f", "nada"].map(k => de.get(k)?.nombre), ["Maíz 2025", "Maíz 2026", "Ajo 2026-2027", "Frijol 2026", undefined], "la que no tiene nada en su parcela, por lo del rancho; la que no tiene nada, sin ciclo");
});

test("los_kilos_de_la_bascula_llegan_a_su_ciclo_y_a_la_siembra_si_no_se_registro_cosecha", () => {
  // En Para decidir el chile salía con cero kilos teniendo ya diez salidas por báscula: sin los costos no se sabía su temporada.
  const e = nuevaSalida({ fecha: "2026-09-10", cuando: "2026-09-10T18:00:00Z", azar: "a1", quien: { id: "u1", nombre: "ADMIN DE PRUEBA" }, datos: { cultivo: "Chile", parcelaId: "p1", cliente: "Cliente inventado", pesadas: [{ bruto: 1500, tara: 1000, ticket: "x" }], categorias: [{ categoria: "Primera", kg: 500, precioKg: 90 }] } });
  assert.ok(e.ok, e.dice);
  const data = { parcelas, siembras: [siembra("ch", "Chile", "2026-04-01", "2026-09-30", { superficie: 2 })], eventos: [e.evento], actividadesContables: [act("a", "2026-05-01", "Plantar", 1000, { cultivo: "Chile" })], cosechas: [] };
  const c = analisisDe(data, { hoy: "2026-12-01" }).ciclos.find(x => x.cultivo === "Chile"), r = reporteSiembra(data, "ch");
  assert.deepEqual([c.kg, c.kgHa, c.costoKg], [500, 250, 2]); assert.deepEqual([r.cosechaTotal, r.porBascula, r.rendimientoHa, r.costoPorUnidad], [500, true, 250, 2]);
  const con = reporteSiembra({ ...data, cosechas: [{ parcelaId: "p1", unidad: "kg", registros: [{ fecha: "2026-09-10", cantidad: 480, siembraId: "ch" }] }] }, "ch");
  assert.deepEqual([con.cosechaTotal, con.porBascula], [480, false], "lo registrado manda y nunca se suman los dos");
});

test("en_descanso_no_es_un_cultivo_y_el_cultivo_anotado_solo_cuenta_si_no_hay_siembras", () => {
  const data = { parcelas: [{ id: "p1", nombre: "UNO", cultivo: "En descanso" }, { id: "p2", nombre: "DOS", cultivo: "Alfalfa" }], siembras: [], eventos: [], actividadesContables: [act("a", "2026-12-01", "Riego", 5), act("b", "2026-12-01", "Riego", 6, { parcelaId: "p2" })] };
  const R = ciclosDe(data); assert.deepEqual(R.ciclos.map(c => c.cultivo), ["Alfalfa"]); assert.equal(R.sinCultivo.costo, 5); assert.deepEqual(R.fijas.map(p => p.id), ["p2"]); assert.ok(R.cuadra);
});

test("la_cuenta_se_hace_una_vez_por_juego_de_datos_y_otra_en_cuanto_algo_cambia", () => {
  let n = 0; const f = recordarUltimo((x) => [x.a, x.b], () => ++n), a = [], b = [];
  assert.equal(f({ a, b }), 1); assert.equal(f({ a, b, otra: 1 }), 1); assert.equal(f({ a: [], b }), 2);
  const data = { parcelas, siembras: [], eventos: [], actividadesContables: [act("a", "2026-12-01", "Riego", 5, { cultivo: "Ajo" })] }, uno = porCiclo(data);
  assert.equal(porCiclo({ ...data, tema: "oscuro" }), uno); assert.notEqual(porCiclo({ ...data, actividadesContables: [...data.actividadesContables, act("b", "2026-12-02", "Riego", 5, { cultivo: "Ajo" })] }), uno);
  assert.equal(porCiclo({ ...data, actividadesContables: [...data.actividadesContables, act("b", "2026-12-02", "Riego", 5, { cultivo: "Ajo" })] }).renglones.length, 2);
});

test("una_siembra_cancelada_no_se_lleva_nada_y_cuentas_separa_gasto_de_mano_de_obra", () => {
  const s = [siembra("c", "Ajo", "2026-09-01", "2026-12-01", { estado: "cancelada" }), siembra("v", "Ajo", "2026-09-01", "", { estado: "activa" })];
  const data = { parcelas, siembras: s, eventos: [], actividadesContables: [act("a", "2026-10-01", "Riego", 5, { cultivo: "Ajo" })], egresos: [{ id: "g", fecha: "2026-10-02", concepto: "RENTA DE BOMBA", monto: 12.5, parcelaId: "p1", categoria: "riego" }] };
  assert.equal(reporteSiembra(data, "c").total, 0); const r = reporteSiembra(data, "v"); assert.deepEqual([r.total, r.mo, r.gastos, r.trabajos], [17.5, 5, 12.5, 2]);
  assert.equal(reporteSiembra(data, "no-existe"), null); assert.equal(renglonesPorSiembra([], []).size, 0); assert.equal(cuentasDe([]).total, 0);
});

test("un_gasto_que_dice_su_cultivo_y_no_su_parcela_tambien_llega_a_su_ciclo", () => {
  // Los costales que dio el cliente del chile: contaban en Resultados y el ciclo del chile no los tenía (24 dic).
  const gasto = (id, monto, mas = {}) => ({ id, fecha: "2026-10-30", concepto: "COSTALES", monto, categoria: "insumos", cultivo: "Chile mirasol", ...mas }), suyos = (egresos) => {
    const data = { parcelas, siembras: [siembra("c", "Chile mirasol", "2026-03-01", "")], eventos: [], actividadesContables: [act("a", "2026-10-01", "Corte", 100, { cultivo: "Chile mirasol" })], egresos }, C = ciclosDe(data);
    assert.equal(C.cuadra, true); return { ...C.ciclos.find(x => /Chile/.test(x.cultivo)), de: C.costo };
  };
  const c = suyos([gasto("g1", 14000, { destinoInsumo: "produccion" }), gasto("g2", 300, { categoria: "transporte", concepto: "FLETE" })]);
  assert.deepEqual([c.nombre, c.costo, c.insumos, c.otros, c.sinLugar, c.de], ["Chile 2026", 14400, 14000, 300, 14300, 14400]);
  // Lo que entró al almacén cuenta cuando se use; lo de una máquina va en su cuenta; y lo que nadie ha dicho qué fue, todavía no.
  assert.equal(suyos([gasto("g3", 500, { destinoInsumo: "inventario" }), gasto("g4", 70, { categoria: "refacciones", vehiculoId: "m1" }), gasto("g5", 9, { destinoInsumo: "inventario", parcelaId: "p1" })]).costo, 100);
});

test("lo_cosechado_de_la_semana_tambien_mira_la_bascula_y_no_suma_cajas_con_kilos", () => {
  const sal = (id, fecha, kg) => nuevaSalida({ id, fecha, cuando: `${fecha}T18:00:00Z`, quien: { id: "u1", nombre: "ADMIN DE PRUEBA" }, azar: 0.1, datos: { parcelaId: "p1", cultivo: "Chile", cliente: "CLIENTE DE PRUEBA", pesadas: [{ bruto: kg + 1000, tara: 1000 }] } }).evento;
  const data = { eventos: [sal("s1", "2026-11-10", 5000), sal("s2", "2026-11-12", 4000), sal("s3", "2026-10-01", 900)], cosechas: [] };
  assert.deepEqual([cosechadoEntre(data, "2026-11-09", "2026-11-15").dice, cosechadoEntre(data, "2026-11-09", "2026-11-15").de], ["9,000 kg", "por báscula, en 2 salidas"]);
  const con = { ...data, cosechas: [{ id: "c1", parcelaId: "p1", unidad: "cajas", registros: [{ id: "r1", fecha: "2026-11-11", cantidad: 30 }, { id: "r2", fecha: "2026-11-11", cantidad: 99, cancelado: { motivo: "mal" } }] }, { id: "c2", parcelaId: "p1", unidad: "kg", registros: [{ id: "r3", fecha: "2026-11-11", cantidad: 200 }] }] };
  const c = cosechadoEntre(con, "2026-11-09", "2026-11-15"); assert.equal(c.dice, "30 cajas · 200 kg"); assert.equal(c.de, "Por báscula salieron 9,000 kg");
  assert.deepEqual([cosechadoEntre(data, "2026-12-01", "2026-12-07").hay, cosechadoEntre(data, "2026-12-01", "2026-12-07").dice], [false, "Nada anotado"]);
  // Lo que se ajustó (tierra en la báscula) también: si no, la suma de las semanas no daba lo que dice Cosechas (25 dic).
  const aj = { ...data, eventos: [], cosechas: [{ parcelaId: "p1", unidad: "kg", registros: [{ fecha: "2026-11-10", cantidad: 700 }], ajustes: [{ fecha: "2026-11-12", delta: -50 }] }] }, k = cosechadoEntre(aj, "2026-11-09", "2026-11-15");
  assert.deepEqual([k.dice, k.de], ["650 kg", "Ya con el ajuste de −50 kg"]); assert.equal(cosechadoEntre(aj, "2026-11-12", "2026-11-12").dice, "Nada anotado");
});

test("la_misma_parcela_con_el_cultivo_en_dos_tramos_sale_una_sola_vez_en_variedades", () => {
  const data = { parcelas, siembras: [siembra("t1", "Frijol", "2026-06-18", "2026-09-18"), siembra("t2", "Frijol", "2026-11-19", "2026-12-01"), siembra("m", "Maíz", "2026-01-10", "2026-05-01")], eventos: [], cosechas: [{ id: "c", parcelaId: "p1", unidad: "costales", registros: [{ id: "r", fecha: "2026-11-25", cantidad: 40, siembraId: "t2" }], ajustes: [] }],
    actividadesContables: [act("a", "2026-07-10", "Siembra", 100, { cultivo: "Frijol" }), act("b", "2026-11-25", "Desgranar", 60, { cultivo: "Frijol" }), act("c", "2026-02-10", "Riego", 7, { cultivo: "Maíz" })] };
  const l = reportesPorVariedad(data, data.siembras), f = l.find(r => r.cultivo === "Frijol"), c = ciclosDe(data).ciclos.find(x => x.cultivo === "Frijol");
  assert.equal(l.length, 2); assert.deepEqual([f.siembras, f.total, c.costo, f.porHa, f.rendimiento, f.costoPorUnidad], [2, 160, 160, 80, { costales: 40 }, 4], "lo mismo que dice su ciclo en Finanzas");
});

test("de_que_ciclo_fue_lo_ultimo_que_se_trabajo_en_cada_parcela", () => {
  const data = { parcelas, siembras: [], eventos: [], actividadesContables: [act("a", "2026-05-01", "Siembra", 10, { cultivo: "Chile" }), act("b", "2026-11-05", "Cosechar", 10, { cultivo: "Chile" }), act("c", "2026-02-01", "Riego", 10, { cultivo: "Frijol", parcelaId: "p2" })], ingresosContables: [{ id: "v", fecha: "2026-12-20", monto: 9, cultivo: "Frijol", parcelaId: "p1" }] };
  const m = ultimoCicloPorParcela(data); assert.deepEqual([m.get("p1").cultivo, m.get("p1").hasta, m.get("p2").hasta], ["Chile", "2026-11-05", "2026-02-01"], "una venta no es trabajar la parcela"); assert.ok(m.get("p1").nombre.startsWith("Chile"));
});

// 24 dic: el costo completo de la siembra no traía lo indirecto de los días en que se preparó la tierra, y su costo directo sí.
test("el_costo_completo_trae_lo_indirecto_de_la_preparacion_y_de_la_cola_y_no_lo_cobra_dos_veces", () => {
  const ind = (fecha, monto) => ({ parcelaId: "p1", fecha, monto, fuente: "bonos", nombreFuente: "Bonos", base: "" });
  const data = { parcelas, eventos: [], siembras: [siembra("m", "Maíz", "2026-03-01", "2026-08-20"), siembra("a", "Ajo", "2026-10-05", "", { estado: "activa" })],
    actividadesContables: [act("s", "2026-03-01", "Siembra", 10, { cultivo: "Maíz" }), act("t", "2026-09-05", "Trilla", 20, { cultivo: "Maíz" }), act("p", "2026-09-01", "Rastra", 30, { cultivo: "Ajo" }), act("r", "2026-10-06", "Riego", 40, { cultivo: "Ajo" })],
    indirectos: { partes: [ind("2026-08-01", 100), ind("2026-09-03", 8), ind("2026-09-20", 200), ind("2026-10-10", 400), ind("2026-02-01", 1000)] } };
  const m = reporteSiembra(data, "m").completo, a = reporteSiembra(data, "a").completo;
  assert.deepEqual([m.indirecto, a.indirecto], [104, 604], "el 3 de septiembre se levantaba el maíz y se preparaba el ajo: va a medias; lo de febrero no es de ninguna");
});

// 24 dic: un riego en una parcela con 4 ha de ajo y 1 de chile iba a la mitad en los ciclos y por superficie en las pólizas y al capturarlo.
test("lo_que_toca_a_dos_cultivos_se_reparte_por_su_superficie_y_si_no_se_sabe_a_partes_iguales", () => {
  const con = (h1, h2) => { const data = { parcelas, eventos: [], siembras: [siembra("a", "Ajo", "2026-09-01", "", { estado: "activa", superficie: h1 }), siembra("c", "Chile", "2026-03-01", "", { estado: "activa", superficie: h2 })],
    actividadesContables: [act("s", "2026-03-01", "Siembra", 1, { cultivo: "Chile" }), act("r", "2026-10-06", "Riego", 1000)] }, C = ciclosDe(data).ciclos; assert.equal(ciclosDe(data).costo, 1001); return ["Ajo", "Chile"].map(n => C.find(c => c.cultivo === n).costo); };
  assert.deepEqual(con(4, 1), [800, 201]); assert.deepEqual(con(0, 0), [500, 501]); assert.deepEqual(con(4, 0), [500, 501]);
});

// 24 dic: en Variedades el título decía «Tomate rojo» y sus renglones «Jitomate 2025»; «Alfalfas» y abajo «Alfalfa 2026».
test("variedades_junta_por_cultivo_con_el_mismo_nombre_que_su_ciclo", () => {
  const s = (id, cultivoNombre, mas = {}) => ({ id, cultivoNombre, parcelaId: "p", ...mas });
  const g = siembrasPorCultivo([s("a", "Tomate rojo"), s("b", "Alfalfas"), s("c", "Chile mirasol"), s("d", "Chile de árbol"), s("e", ""), s("f", "Ajo", { estado: "cancelada" }), s("g", "Chile", { variedadNombre: "Una" })]);
  assert.deepEqual(g.map(x => [x.cultivo, x.siembras.map(y => y.id)]), [["Alfalfa", ["b"]], ["Chile", ["c", "d", "g"]], ["Jitomate", ["a"]], ["Sin cultivo", ["e"]]]);
  assert.deepEqual(g[1].siembras.map(g[1].cual), ["Chile mirasol", "Chile de árbol", ""], "cuál de la familia se dice en su renglón"); assert.equal(g[2].cual(g[2].siembras[0]), "", "Tomate rojo es otro nombre del mismo, no otra variedad");
});

// 25 dic: el detalle de un ciclo decía «utilidad −$2,905» de uno sin ventas dichas, cuando lo que tomó la bodega no dice de qué cultivo fue y el mapa contesta «no se sabe».
test("lo_vendido_que_no_dice_de_que_cultivo_se_sabe_cuanto_es_y_cuanto_es_de_la_bodega", () => {
  const data = { parcelas, siembras: [siembra("f", "Frijol", "2026-06-25", "2026-09-26")], eventos: [], actividadesContables: [act("a", "2026-07-10", "Siembra", 100, { cultivo: "Frijol" })],
    ingresosContables: [{ id: "bodega-libro:2026-08-01:compra", fecha: "2026-08-01", monto: 900, concepto: "x" }, { id: "i1", fecha: "2026-09-01", monto: 50, concepto: "y" }, { id: "i2", fecha: "2026-09-20", monto: 70, concepto: "z", cultivo: "Frijol", parcelaId: "p1" }] };
  assert.deepEqual(vendidoSinCultivo(data), { total: 950, bodega: 900 }); assert.deepEqual(vendidoSinCultivo(data, { desde: "2026-09-01", hasta: "2026-09-30" }), { total: 50, bodega: 0 }); assert.deepEqual(vendidoSinCultivo({ parcelas, siembras: [], eventos: [] }), { total: 0, bodega: 0 });
});
