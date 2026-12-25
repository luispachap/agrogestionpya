import { test } from "node:test";
import assert from "node:assert/strict";
import { hojaDeCiclos, hojaDelCierre, mesEnPalabras, fmtPdf } from "./reportesPdf.js";
import { ciclosDelRancho, registrosDe } from "./ciclosDelRancho.js";

const act = (id, fecha, tipo, monto, extra = {}) => ({ id, fecha, tipo, costoMO: monto, ...extra });
const R = ciclosDelRancho(registrosDe({
  actividadesContables: [
    act("a", "2026-01-10", "Riego", 1000, { parcelaId: "p1" }),
    act("b", "2026-08-20", "Limpieza", 500, { esBodega: true, cultivoBodega: "Ajo" }),
    act("c", "2026-09-10", "Barbecho", 300, { parcelaId: "p1" }),
    act("d", "2026-03-01", "Trabajo", 77, { esBodega: true, cultivoBodega: "__general__" }),
  ],
  ingresos: [{ id: "i", fecha: "2026-09-15", monto: 9000, cultivo: "Ajo" }],
}), { siembras: [{ id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", fechaCosechaReal: "2026-05-31" }, { id: "s2", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2026-10-01" }] });

test("el_pdf_por_ciclo_trae_las_mismas_cifras_que_la_pantalla_sin_sumar_nada_nuevo", () => {
  const h = hojaDeCiclos(R, { nombreParcela: (id) => ({ p1: "Parcela Uno" })[id] });
  const resumen = h.secciones[0].tabla;
  assert.deepEqual(resumen.total.map(x => x.dinero ?? x), ["Total", "", R.costo, R.ingresos, R.utilidad]);
  const sumaFilas = resumen.filas.filter(f => Array.isArray(f)).reduce((a, f) => a + f[2].dinero, 0);
  assert.equal(sumaFilas, R.costo, "los renglones (sin subtotales) suman el total");
  assert.ok(resumen.filas.some(f => !Array.isArray(f) && f.subtotal), "dos ciclos de ajo llevan su subtotal");
  assert.ok(h.secciones.some(s => s.titulo === "Ajo 2025-2026" && s.tabla.filas.some(f => f[0] === "Parcela Uno")));
  assert.ok(h.secciones.some(s => s.titulo === "Lo que no es de ningún ciclo"));
  assert.match(h.notas.join(" "), /suma exacto/);
});

test("el_pdf_del_cierre_dice_el_mes_en_palabras_y_su_total_es_el_del_rancho", () => {
  const costo = { directo: 100, indirecto: 20, completo: 120, pendiente: 5, noProduccion: 0, rancho: 175, renglones: [{ parcelaId: "p1", nombre: "Parcela Uno", directo: 100, indirecto: 20, completo: 120 }],
    bodega: { total: 30, porCultivo: [{ cultivo: "Ajo", monto: 30 }] }, sinParcela: { total: 0 }, generales: { total: 20, porCategoria: [{ categoria: "caja_chica", monto: 20 }] } };
  const h = hojaDelCierre(costo, R, { mes: "2026-08", estado: "cerrado", nombreGasto: (k) => ({ caja_chica: "caja chica" })[k] });
  assert.equal(h.periodo, "agosto de 2026"); assert.equal(h.estado, "Mes cerrado");
  assert.equal(h.secciones[0].tabla.total[1].dinero, 175);
  assert.ok(h.secciones.find(s => s.titulo === "Gastos generales").tabla.filas.some(f => f[0] === "Caja chica"));
});

test("los_importes_del_pdf_van_con_signo_y_centavos_solo_cuando_los_hay", () => {
  assert.equal(fmtPdf(1500), "$1,500"); assert.equal(fmtPdf(-20.5), "−$20.50"); assert.equal(mesEnPalabras("2026-12"), "diciembre de 2026");
});
test("el_papel_por_ciclo_dice_que_lo_que_tomo_la_bodega_no_esta_en_ningun_ciclo", () => {
  const R = ciclosDelRancho([{ id: "a", tipo: "costo", monto: 1000, fecha: "2026-03-02", cultivo: "Ajo", que: { manoDeObra: 1000 }, momento: { momento: "cultivo" } }, { id: "bodega-libro:2026-03-05:compra", tipo: "ingreso", monto: 700, fecha: "2026-03-05", cultivo: "" }]);
  const nota = hojaDeCiclos(R).secciones[0].notas?.join(" ") || ""; assert.match(nota, /\$700[^]*tomó la bodega[^]*no dice de qué cultivo/); assert.equal(hojaDeCiclos({ ...R, sinCultivo: { ...R.sinCultivo, deLaBodega: 0 } }).secciones[0].notas, undefined);
});
test("el_total_del_papel_por_ciclo_es_el_de_resultados_y_dice_lo_general_del_rancho_por_su_nombre", () => {   // 24 dic: el total del papel no era el de Finanzas
  const fuera = { monto: 1500, total: R.costo + 1500, lineas: [{ clave: "prestaciones", nombre: "Prestaciones que se generaron", monto: 1100 }, { clave: "caja_raya", nombre: "Gastos chicos de la caja de la raya", monto: 400 }] }, h = hojaDeCiclos(R, { fuera });
  const t = h.secciones[0].tabla; assert.deepEqual(t.total.map(x => x.dinero ?? x), ["Total", "", R.costo + 1500, R.ingresos, R.utilidad - 1500]); assert.equal(t.filas.filter(Array.isArray).reduce((a, f) => a + f[2].dinero, 0), R.costo + 1500);
  const g = h.secciones.find(x => x.titulo === "Lo general del rancho"); assert.deepEqual(g.tabla.filas.map(f => [f[0], f[1].dinero]), [["Prestaciones que se generaron", 1100], ["Gastos chicos de la caja de la raya", 400]]); assert.match(g.notas.join(" "), /Resultados/);
  assert.equal(hojaDeCiclos(R, { fuera: { monto: 0, total: R.costo, lineas: [] } }).secciones.some(x => x.titulo === "Lo general del rancho"), false);
});
