import { test } from "node:test";
import assert from "node:assert/strict";
import { ciclosDelRancho, registrosDe, ciclosDeParcela, cicloDeIngreso, nombreDelCultivo } from "./ciclosDelRancho.js";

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

test("los_demas_cultivos_se_parten_por_temporada", () => {
  const data = { actividadesContables: [
    act("f1", "2026-03-01", "Siembra", 10, { _deRaya: { cultivoEscrito: "FRIJOL" } }),
    act("f2", "2026-04-10", "Deshierbe", 10, { _deRaya: { cultivoEscrito: "FRIJOL" } }),
    act("f3", "2026-09-01", "Siembra", 20, { _deRaya: { cultivoEscrito: "FRIJOL" } }),
  ] };
  const R = ciclosDelRancho(registrosDe(data), { siembras: [] });
  assert.deepEqual(R.ciclos.map(c => [c.nombre, c.costo]), [["Frijol sep 2026", 20], ["Frijol mar–abr 2026", 20]]);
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
  assert.equal(cicloDeIngreso({ id: "v", fecha: "2027-02-01", monto: 5, cultivo: "Ajos" }, { siembras }), "Ajo 2025-2026");
  assert.equal(nombreDelCultivo("PAJ"), "Ajo");
});
