import { test } from "node:test";
import assert from "node:assert/strict";
import { ciclosDelRancho, registrosDe, ciclosDeParcela, nombreDelCultivo, porParcelaYCiclo, renglonesConCiclo, cultivosDichos, apartadoDe, APARTADOS } from "./ciclosDelRancho.js";
import { momentoDe } from "./cicloAgricola.js";

const act = (id, fecha, tipo, monto, extra = {}) => ({ id, fecha, tipo, costoMO: monto, ...extra });
const siembras = [
  { id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", fechaCosechaReal: "2026-05-31" },
  { id: "s2", parcelaId: "p1", cultivoNombre: "Maíz amarillo", fechaSiembra: "2026-05-20", fechaCosechaReal: "2026-10-30" },
  { id: "s3", parcelaId: "p2", cultivoNombre: "Ajo", fechaSiembra: "2026-10-05", fechaCosechaReal: "" },
];

test("cada_costo_cae_en_un_ciclo_y_la_suma_cuadra_exacta", () => {
  const data = { actividadesContables: [
    act("a1", "2026-01-10", "Riego", 1000, { parcelaId: "p1" }),
    act("a2", "2026-08-20", "Limpieza", 500, { esBodega: true, cultivoBodega: "Ajo" }),
    act("a3", "2026-07-01", "Riego", 300, { parcelaId: "p1" }),
    act("a4", "2026-03-01", "Trabajo", 77, { esBodega: true, cultivoBodega: "__general__" }),
    act("a5", "2026-02-02", "Deshierbe", 40, {}),
  ], ingresos: [{ id: "i1", fecha: "2026-09-15", monto: 9000, cultivo: "Ajo" }] };
  const R = ciclosDelRancho(registrosDe(data), { siembras });
  assert.ok(R.cuadra);
  const de = (n) => R.ciclos.find(c => c.nombre === n);
  assert.equal(de("Ajo 2025-2026").costo, 1500, "el riego de enero y la limpieza de agosto");
  assert.equal(de("Ajo 2025-2026").ingresos, 9000, "la venta de septiembre es del ajo que se cosechó");
  assert.equal(R.ciclos.find(c => c.cultivo === "Maíz amarillo").costo, 300);
  assert.equal(R.sinCultivo.costo, 117, "lo general y lo que no dice de qué cultivo es, aparte y a la vista");
  assert.equal(R.sinCultivo.general, 77);
});

test("cuando_un_ciclo_termina_y_otro_empieza_la_cosecha_va_al_que_ya_estaba_y_la_preparacion_al_que_empieza", () => {
  const data = { actividadesContables: [
    act("c1", "2026-05-25", "Corte", 200, { parcelaId: "p1" }),
    act("c2", "2026-05-25", "Rastreo", 100, { parcelaId: "p1" }),
  ] };
  const R = ciclosDelRancho(registrosDe(data), { siembras });
  assert.equal(R.ciclos.find(c => c.cultivo === "Ajo").momentos.cosecha, 200);
  // Rastreo no tiene momento dicho: se reparte parejo entre los dos, en centavos exactos.
  assert.equal(R.ciclos.find(c => c.cultivo === "Ajo").costo + R.ciclos.find(c => c.cultivo === "Maíz amarillo").costo, 300);
  assert.ok(R.cuadra);
});

test("la_preparacion_de_tierras_antes_de_sembrar_es_del_ciclo_que_viene", () => {
  const data = { actividadesContables: [act("t1", "2026-08-15", "Barbecho", 800, { parcelaId: "p2" })] };
  const R = ciclosDelRancho(registrosDe(data), { siembras });
  const c = R.ciclos.find(x => x.cultivo === "Ajo");
  assert.equal(c.nombre, "Ajo 2026-2027", "barbechar en agosto para el ajo de octubre es del ciclo nuevo");
  assert.equal(c.preparacionDeTierras, 800);
  assert.equal(c.momentos.preparacion, 800);
});

test("los_demas_cultivos_tienen_una_temporada_al_anio_y_la_cosecha_de_enero_es_de_la_del_anio_pasado", () => {
  const ch = (id, fecha, tipo, monto) => act(id, fecha, tipo, monto, { _deRaya: { cultivoEscrito: "CHILES" } });
  const data = { actividadesContables: [
    ch("c1", "2025-12-10", "Seleccionar", 100),   // postcosecha de la del año pasado
    ch("c2", "2026-01-15", "Empaque", 50),        // también
    ch("c3", "2026-02-10", "Subsoleo", 30),       // preparación de la que viene
    ch("c4", "2026-04-05", "Plantar", 400),       // empieza Chile 2026
    ch("c5", "2026-06-01", "Deshierbe", 200),
    ch("c6", "2026-10-20", "Corte", 300),         // su cosecha
    ch("c7", "2026-11-05", "Empaque", 60),
    ch("c8", "2026-12-20", "Rastreo", 40),        // preparación: no hay siembra de 2027 todavía, se queda en la 2026
  ] };
  const R = ciclosDelRancho(registrosDe(data), { siembras: [] });
  assert.deepEqual(R.ciclos.map(c => [c.nombre, c.costo]), [["Chile 2026", 1030], ["Chile 2025", 150]]);
  const c26 = R.ciclos.find(c => c.nombre === "Chile 2026");
  assert.equal(c26.momentos.preparacion, 70); assert.equal(c26.momentos.cosecha, 300); assert.equal(c26.momentos.postcosecha, 60);
  assert.ok(R.cuadra);
});

test("el_trabajo_en_la_tierra_vacia_despues_de_la_cosecha_es_de_la_temporada_que_viene", () => {
  const fr = (id, fecha, tipo, monto) => act(id, fecha, tipo, monto, { _deRaya: { cultivoEscrito: "FRIJOL" } });
  const data = { actividadesContables: [fr("a", "2025-06-01", "Siembra", 10), fr("b", "2025-10-01", "Corte", 20), fr("c", "2026-02-01", "Deshierbe", 5), fr("d", "2026-06-10", "Siembra", 30)] };
  const R = ciclosDelRancho(registrosDe(data), { siembras: [] });
  assert.deepEqual(R.ciclos.map(c => [c.nombre, c.costo]), [["Frijol 2026", 35], ["Frijol 2025", 30]]);
});

test("sin_ninguna_siembra_registrada_se_parte_por_fechas_como_antes", () => {
  const data = { actividadesContables: [act("f1", "2026-03-01", "Riego", 10, { _deRaya: { cultivoEscrito: "FRIJOL" } }), act("f3", "2026-09-01", "Riego", 20, { _deRaya: { cultivoEscrito: "FRIJOL" } })] };
  const R = ciclosDelRancho(registrosDe(data), { siembras: [] });
  assert.deepEqual(R.ciclos.map(c => [c.nombre, c.costo]), [["Frijol sep 2026", 20], ["Frijol mar 2026", 10]]);
});

test("el_cierre_de_un_mes_cuenta_solo_ese_mes_con_los_mismos_ciclos", () => {
  const data = { actividadesContables: [act("a1", "2026-01-10", "Riego", 1000, { parcelaId: "p1" }), act("a3", "2026-07-01", "Riego", 300, { parcelaId: "p1" })] };
  const R = ciclosDelRancho(registrosDe(data), { siembras, mes: "2026-07" });
  assert.equal(R.costo, 300); assert.deepEqual(R.ciclos.map(c => c.cultivo), ["Maíz amarillo"]); assert.ok(R.cuadra);
});

test("la_parcela_ve_lo_suyo_de_cada_ciclo_y_la_venta_dice_su_ciclo", () => {
  const data = { actividadesContables: [act("a1", "2026-01-10", "Riego", 1000, { parcelaId: "p1" }), act("a3", "2026-07-01", "Riego", 300, { parcelaId: "p1" })] };
  const R = ciclosDelRancho(registrosDe(data), { siembras });
  assert.deepEqual(ciclosDeParcela(R, "p1").map(c => [c.nombre, c.costo]), [["Ajo 2025-2026", 1000], [R.ciclos.find(c => c.cultivo === "Maíz amarillo").nombre, 300]]);
  assert.equal(renglonesConCiclo(registrosDe({ ...data, ingresos: [{ id: "v", fecha: "2027-02-01", monto: 5, cultivo: "Ajos" }] }), { siembras }).find(r => r.id === "v").ciclo.nombre, "Ajo 2025-2026");
  assert.equal(nombreDelCultivo("PAJ"), "Ajo");
});

test("acarrear_y_descargar_ajos_son_postcosecha_y_el_hule_en_el_ajo_tambien", () => {
  const data = { actividadesContables: [
    act("x1", "2026-05-10", "ACARREA AJOS SF3", 100, { _deRaya: { cultivoEscrito: "AJOS" } }),
    act("x2", "2026-05-11", "Poner hule", 50, { _deRaya: { cultivoEscrito: "AJOS" } }),
    act("x3", "2026-04-01", "Poner hule", 70, { _deRaya: { cultivoEscrito: "CHILES" } }),
    act("x4", "2026-04-05", "Plantar", 10, { _deRaya: { cultivoEscrito: "CHILES" } }),
  ] };
  const R = ciclosDelRancho(registrosDe(data), { siembras: [] });
  assert.equal(R.ciclos.find(c => c.cultivo === "Ajo").momentos.postcosecha, 150);
  assert.equal(R.ciclos.find(c => c.cultivo === "Chile").momentos.preparacion, 70, "en otro cultivo el hule es el acolchado: preparación");
});

test("los_almacigos_abren_la_temporada_del_chile", () => {
  const ch = (id, fecha, tipo, monto) => act(id, fecha, tipo, monto, { _deRaya: { cultivoEscrito: "CHILES" } });
  const R = ciclosDelRancho(registrosDe({ actividadesContables: [ch("a", "2026-01-20", "Empaque", 10), ch("b", "2026-02-10", "Almácigos", 20), ch("c", "2026-04-10", "Plantar", 30)] }), { siembras: [] });
  assert.deepEqual(R.ciclos.map(c => [c.nombre, c.costo]), [["Chile 2026", 50], ["Chile 2025", 10]]);
});

test("tres_cultivos_a_la_vez_en_una_parcela_reparten_un_costo_en_centavos_exactos", () => {
  const siembras = ["Avena", "Frijol", "Maíz"].map((c, i) => ({ id: `m${i}`, parcelaId: "p5", cultivoNombre: c, fechaSiembra: "2025-01-01", fechaCosechaEstimada: "2025-12-31" }));
  const R = ciclosDelRancho(registrosDe({ actividades: [{ id: "x", fecha: "2025-02-01", parcelaId: "p5", tipo: "Riego", costoMO: 100 }] }), { siembras });
  assert.deepEqual(R.ciclos.map(c => c.costo).sort(), [33.33, 33.33, 33.34]); assert.equal(R.cuadra, true); assert.equal(R.costo, 100);
});

test("cada_parcela_ensena_sus_ciclos_con_lo_que_dice_cada_renglon_y_lo_que_nadie_ha_dicho_y_suma_exacto", () => {
  // Un día de chile en las fechas de una siembra de tomatillo es chile; la parcela sin siembra también tiene lo suyo.
  const s = [{ id: "t", parcelaId: "p1", cultivoNombre: "Tomatillo", fechaSiembra: "2026-04-21", fechaCosechaReal: "2026-05-09" }];
  const data = { actividadesContables: [act("c1", "2026-05-01", "Riego", 300, { parcelaId: "p1", cultivo: "Chile" }), act("c2", "2026-05-02", "Deshierbe", 200, { parcelaId: "p1", cultivo: "Chile" }), act("t1", "2026-05-01", "Riego", 40, { parcelaId: "p1" }),
    act("x1", "2026-02-01", "Riego", 7, { parcelaId: "p2" }), act("x2", "2026-02-03", "Riego", 5, { parcelaId: "p2", cultivo: "Ajo" })], ingresos: [{ id: "v", fecha: "2026-06-01", monto: 900, cultivo: "Chile", parcelaId: "p1" }] };
  const P = porParcelaYCiclo(renglonesConCiclo(registrosDe(data), { siembras: s })), uno = P.get("p1"), dos = P.get("p2");
  assert.deepEqual(uno.ciclos.map(c => [c.cultivo, c.costo, c.ingresos, c.resultado]), [["Chile", 500, 900, 400], ["Tomatillo", 40, 0, -40]]); assert.deepEqual(uno.ciclos[0].actividades, [{ actividad: "Riego", costo: 300 }, { actividad: "Deshierbe", costo: 200 }]);
  assert.deepEqual([uno.costo, uno.sin.costo], [540, 0]); assert.deepEqual([dos.costo, dos.ciclos[0].costo, dos.sin.costo, dos.sin.desde], [12, 5, 7, "2026-02-01"]);
  for (const p of [uno, dos]) assert.equal(p.ciclos.reduce((t, c) => t + c.costo, 0) + p.sin.costo, p.costo);
  const m = cultivosDichos(data.actividadesContables); assert.deepEqual([m.get("c1"), m.get("t1"), m.get("x2")], ["Chile", undefined, "Ajo"]); assert.equal(cultivosDichos(data.actividadesContables), m, "se arma una vez por lista");
});

test("sin_siembra_dada_de_alta_levantar_la_cosecha_es_de_lo_ultimo_que_se_trabajo_y_preparar_de_lo_que_sigue", () => {
  // 23 dic: quitar el hule en una parcela «en descanso» salía en un ciclo llamado «En descanso dic 2026».
  const data = { actividadesContables: [act("a", "2026-09-10", "Riego", 100, { parcelaId: "p9", cultivo: "Chile" }), act("b", "2026-10-15", "Quitar hule", 40, { parcelaId: "p9" }), act("c", "2026-10-20", "Rastreo", 30, { parcelaId: "p9" }), act("d", "2026-11-05", "Deshierbe", 20, { parcelaId: "p9", cultivo: "Ajo" }), act("e", "2026-10-25", "Deshierbe", 7, { parcelaId: "p9" })] };
  const de = new Map(renglonesConCiclo(registrosDe(data), { siembras: [] }).map(r => [r.id, r.cultivo]));
  assert.deepEqual([de.get("b"), de.get("c"), de.get("e")], ["Chile", "Ajo", ""], "lo que ni es cosecha ni preparación se queda sin cultivo dicho");
});

test("una_siembra_dicha_en_el_calendario_abre_la_temporada_y_la_que_puso_la_raya_no", () => {
  // La alfalfa se dijo sembrada en abril y sólo tenía trabajo en febrero (la tierra) y en diciembre: eran dos ciclos, «feb» y «dic».
  const reg = (id, fecha, actividad) => ({ id, tipo: "costo", monto: 100, fecha, que: { manoDeObra: 100 }, cultivo: "Alfalfa", parcelaId: "p1", actividad, momento: momentoDe({ tipo: actividad }), fuente: { tipo: actividad } });
  const registros = [reg("a", "2026-02-10", "Subsoleo"), reg("b", "2026-12-21", "Limpieza")], nombres = (siembras) => [...new Set(renglonesConCiclo(registros, { siembras }).map(r => r.ciclo?.nombre))];
  const s = { id: "s1", parcelaId: "p1", cultivoNombre: "Alfalfa", fechaSiembra: "2026-04-01", estado: "activa" };
  assert.deepEqual(nombres([s]), ["Alfalfa 2026"]);
  assert.deepEqual(nombres([{ ...s, deLaRaya: { desde: "2026-04-01", hasta: "2026-12-21" } }]), ["Alfalfa feb 2026", "Alfalfa dic 2026"], "su fecha es de trabajo, no de siembra");
  assert.deepEqual(nombres([{ ...s, deLaRaya: { desde: "2026-02-10", hasta: "2026-12-21" } }]), ["Alfalfa 2026"], "si alguien le corrigió la fecha, ya está dicha");
});

test("lo_vendido_de_un_cultivo_sin_costos_registrados_tambien_es_de_su_ciclo_y_no_de_nadie", () => {
  const v = (id, fecha, monto, cultivo = "Chile") => ({ id, tipo: "ingreso", fecha, monto, cultivo, parcelaId: "p1", que: {} }), c = (id, fecha, monto, cultivo) => ({ id, tipo: "costo", fecha, monto, cultivo, parcelaId: "p1", actividad: "Riego", que: { manoDeObra: monto } });
  const r = ciclosDelRancho([v("a", "2026-12-10", 90), v("b", "2026-02-10", 7), c("d", "2026-06-01", 40, "Frijol"), v("e", "2026-12-01", 5, "Frijol"), v("f", "2026-12-01", 3, "")]);
  assert.deepEqual(r.ciclos.map(x => [x.nombre, x.costo, x.ingresos]), [["Chile 2026", 0, 90], ["Chile 2025", 0, 7], [r.ciclos.find(x => x.cultivo === "Frijol").nombre, 40, 5]], "lo de febrero es de la cosecha del año pasado");
  assert.deepEqual([r.sinCultivo.ingresos, r.ingresos, r.cuadra], [3, 105, true], "lo que de veras no dice de qué es se queda aparte");
});

test("lo_que_se_guardo_como_vendido_de_en_descanso_se_va_al_ultimo_cultivo_de_esa_parcela", () => {
  assert.equal(nombreDelCultivo("En descanso"), "");
  const s = [{ id: "s1", parcelaId: "p1", cultivoNombre: "Chile mirasol", fechaSiembra: "2026-04-01", fechaCosechaReal: "2026-10-30", estado: "cosechada" }];
  const r = ciclosDelRancho(registrosDe({ actividadesContables: [act("a", "2026-04-02", "Plantar", 100, { parcelaId: "p1" })], ingresos: [{ id: "v", fecha: "2026-11-20", monto: 900, parcelaId: "p1", cultivo: "En descanso", concepto: "Venta" }] }), { siembras: s });
  assert.deepEqual(r.ciclos.map(c => [c.cultivo, c.costo, c.ingresos]), [["Chile", 100, 900]]);
});

// 25 dic: el cierre de mes, el asistente y los reportes por ciclo le decían de tres maneras al mismo trabajo general.
test("lo_general_de_la_bodega_va_aparte_de_lo_general_del_rancho_en_los_ciclos", () => {
  const g = (id, costoMO, dr) => ({ id, fecha: "2026-11-13", tipo: "Trabajo", costoMO, costoTotal: costoMO, esBodega: true, cultivoBodega: "__general__", ...(dr ? { _deRaya: dr } : {}) });
  const l = registrosDe({ actividadesContables: [g("a", 500, { lugar: "GEN" }), g("b", 300, { general: { que: "mantenimiento" } }), g("c", 200, { general: { que: "ganado" } }), g("d", 100, { general: { que: "bodega" } }), g("e", 50)] });
  assert.deepEqual(l.map(r => [r.monto, APARTADOS[apartadoDe(r)]]), [[500, "Trabajo general del rancho"], [300, "Mantenimiento y reparaciones"], [200, "Ganado y pastura"], [100, "Trabajo general de la bodega"], [50, "Trabajo general de la bodega"]]);
});
