// EL RENDIMIENTO, IGUAL EN TODAS LAS PANTALLAS (24 dic): por hectárea SEMBRADA (la que dice el Calendario; si no, la de la parcela) y cada cosecha en su
// ciclo. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hectareasDe, cultivoDeParcela } from "./ciclos.js";
import { hectareasEnCiclo } from "./analisis.js";
import { rendimientoPorBascula, rendimientoDeCorridas } from "./rendimiento.js";

const PARCELAS = [{ id: "p1", nombre: "PARCELA UNO", hectareas: 10 }, { id: "p2", nombre: "PARCELA DOS", hectareas: 4 }, { id: "p3", nombre: "SIN HECTÁREAS" }];
const siembra = (id, parcelaId, cultivoNombre, fechaSiembra, superficie, mas = {}) => ({ id, parcelaId, cultivoNombre, fechaSiembra, superficie, estado: "activa", ...mas });

test("las_hectareas_de_un_cultivo_son_las_que_se_sembraron_y_dos_variedades_se_suman", () => {
  const [p1, , p3] = PARCELAS, s = (n) => ({ superficie: n });
  assert.deepEqual(hectareasDe(p1, [s(3)]), { ha: 3, de: "la siembra del Calendario" }); assert.deepEqual(hectareasDe(p1, [s(3), s(5)]).ha, 8);
  assert.equal(hectareasDe(p1, [s(9), s(9)]).ha, 10, "sembrar otra vez la misma tierra no la vuelve el doble"); assert.equal(hectareasDe(p1, [s(12)]).ha, 12, "lo dicho manda aunque la parcela diga menos");
  assert.deepEqual(hectareasDe(p1, [s(3), s(0)]), { ha: 10, de: "las hectáreas de la parcela" }, "si a una no se le dijo cuántas, no se supone"); assert.deepEqual(hectareasDe(p1, []), { ha: 10, de: "las hectáreas de la parcela" });
  assert.deepEqual(hectareasDe(p3, []), { ha: null, de: "" }); assert.equal(hectareasDe(null, [s(2)]).ha, 2);
});
test("dos_variedades_de_ajo_en_la_misma_parcela_y_ciclo_cuentan_todas_sus_hectareas", () => {
  const siembras = [siembra("s1", "p1", "Ajo", "2026-09-20", 3), siembra("s2", "p1", "Ajo", "2026-10-02", 5), siembra("s0", "p1", "Ajo", "2025-09-20", 2)], ciclo = { cultivo: "Ajo", desde: "2026-08-15", hasta: "2026-12-20" };
  assert.equal(hectareasEnCiclo("p1", ciclo, { siembras, parcelas: PARCELAS }).ha, 8); assert.equal(hectareasEnCiclo("p1", ciclo, { siembras: siembras.map(s => (s.id === "s2" ? { ...s, superficie: 0 } : s)), parcelas: PARCELAS }).ha, 10);
  assert.equal(hectareasEnCiclo("p1", ciclo, { siembras: siembras.map(s => (s.id === "s2" ? { ...s, estado: "cancelada" } : s)), parcelas: PARCELAS }).ha, 3, "la que se canceló no cuenta");
});
test("los_kilos_por_hectarea_de_la_bascula_van_entre_lo_que_se_sembro", () => {
  const sale = (fecha, neto, parcelaId = "p1", cultivo = "Chile mirasol") => ({ id: `${fecha}-${neto}`, fecha, parcelaId, cultivo, neto }), l = [sale("2026-10-10", 6000), sale("2026-11-20", 2000), sale("2026-11-02", 800, "p2")];
  const con = (siembras) => rendimientoPorBascula(l, PARCELAS, siembras).map(x => [x.parcelaId, x.kg, x.ha, x.kgHa]);
  assert.deepEqual(con([]), [["p1", 8000, 10, 800], ["p2", 800, 4, 200]]);
  // Se sembraron 4 de las 10 y se cosechó hasta después de su fecha de cosecha; lo de otro cultivo en esa parcela no cuenta.
  assert.deepEqual(con([siembra("s1", "p1", "Chile", "2026-04-10", 4, { fechaCosechaReal: "2026-11-01", estado: "cosechada" }), siembra("s2", "p1", "Frijol", "2026-04-10", 6)]), [["p1", 8000, 4, 2000], ["p2", 800, 4, 200]]);
});
test("cada_cosecha_de_ajo_corrida_va_en_su_ciclo_y_no_se_suman_dos_entre_las_mismas_hectareas", () => {
  const corrida = (fecha, kg, parcelasOrigen = ["p1"]) => ({ id: fecha, fecha, parcelasOrigen, estibas: [{ cajas: kg / 10, neto: kg, calibre: "5" }] });
  const r = rendimientoDeCorridas([corrida("2026-06-10", 5000), corrida("2027-01-15", 1000), corrida("2027-06-20", 9000), corrida("2027-07-01", 800, ["p1", "p2"]), corrida("2027-07-02", 50, [])], { parcelas: PARCELAS, siembras: [siembra("s1", "p1", "Ajo", "2026-09-20", 5)] });
  assert.deepEqual(r.map(x => [x.ciclo, x.parcelaId, x.kg, x.ha, x.kgHa]), [["Ajo 2026-2027", "p1", 9400, 5, 1880], ["Ajo 2026-2027", "p2", 400, 4, 100], ["Ajo 2026-2027", null, 50, null, null], ["Ajo 2025-2026", "p1", 6000, 10, 600]]);
  assert.deepEqual([r[0].conMezcla, r[0].corridas, r[0].calibres[0].calibre, r[0].calibres[0].cajas, r[3].conMezcla], [true, 2, "5", 940, false]); assert.deepEqual(rendimientoDeCorridas([], {}), []);
});

test("lo_que_tiene_una_parcela_es_lo_sembrado_y_no_lo_que_quedo_anotado_en_su_ficha", () => {
  // La siembra que salió de la raya no cambia la ficha: Cosechas decía «En descanso» con el ajo en la tierra.
  const s = [siembra("s1", "p1", "Ajo", "2026-09-20", 0, { fechaCosechaEstimada: "2027-05-30" }), siembra("s2", "p1", "Frijol", "2026-05-20", 0, { fechaCosechaReal: "2026-08-30", estado: "cosechada" })], p = { id: "p1", cultivo: "En descanso" };
  assert.equal(cultivoDeParcela(p, s, "2026-12-24"), "Ajo"); assert.equal(cultivoDeParcela(p, s, "2026-06-10"), "Frijol"); assert.equal(cultivoDeParcela(p, [], "2026-12-24"), "En descanso"); assert.equal(cultivoDeParcela({ id: "p2" }, s, "2026-12-24"), ""); assert.equal(cultivoDeParcela(null, s, "2026-12-24"), "");
});
