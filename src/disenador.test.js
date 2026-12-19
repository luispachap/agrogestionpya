import { test } from "node:test";
import assert from "node:assert/strict";
import { armarReporte, hojaDelDiseno, opcionesDe, periodoDe } from "./disenador.js";
import { renglonesConCiclo, registrosDe } from "./ciclosDelRancho.js";

const act = (id, fecha, tipo, mo, extra = {}) => ({ id, fecha, tipo, costoMO: mo, ...extra });
const siembras = [{ id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", fechaCosechaReal: "2026-05-31" }];
const R = renglonesConCiclo(registrosDe({ actividadesContables: [
  act("a", "2026-01-10", "Riego", 1000, { parcelaId: "p1" }),
  act("b", "2026-01-20", "Deshierbe", 400, { parcelaId: "p1", costoInsumos: 100 }),
  act("c", "2026-02-05", "Riego", 250, { parcelaId: "p1" }),
  act("d", "2026-08-20", "Limpieza", 500, { esBodega: true, cultivoBodega: "Ajo" }),
  act("e", "2026-03-01", "Trabajo", 77, { esBodega: true, cultivoBodega: "__general__" }),
], ingresos: [{ id: "i", fecha: "2026-09-15", monto: 9000, cultivo: "Ajo" }] }), { siembras });
const nombreParcela = (id) => ({ p1: "Parcela Uno" })[id] || id;

test("el_reporte_por_actividad_suma_exacto_y_cada_actividad_trae_lo_suyo", () => {
  const rep = armarReporte(R, { periodo: "todo", agrupar: ["actividad"] }, { hoy: "2026-12-18", nombreParcela });
  assert.ok(rep.cuadra);
  const de = (n) => rep.grupos.find(g => g.nombre === n);
  assert.equal(de("Riego").costo, 1250); assert.equal(de("Deshierbe").costo, 500); assert.equal(de("Ventas").ingresos, 9000);
  assert.equal(rep.total.costo, 2327);
});

test("el_periodo_y_los_filtros_dejan_fuera_lo_que_no_va", () => {
  const rep = armarReporte(R, { periodo: "otro", desde: "2026-01-01", hasta: "2026-01-31", agrupar: ["ciclo", "actividad"], incluir: "costos" }, { hoy: "2026-12-18", nombreParcela });
  assert.equal(rep.total.costo, 1500); assert.equal(rep.total.ingresos, 0);
  assert.equal(rep.grupos.length, 1); assert.equal(rep.grupos[0].nombre, "Ajo 2025-2026");
  assert.deepEqual(rep.grupos[0].grupos.map(g => [g.nombre, g.costo]), [["Deshierbe", 500], ["Riego", 1000]]);
  const soloAjo = armarReporte(R, { periodo: "todo", agrupar: ["cultivo"], cultivos: ["Ajo"] }, { hoy: "2026-12-18" });
  assert.equal(soloAjo.total.costo, 2250, "lo general no es del ajo");
});

test("por_concepto_parte_cada_renglon_en_lo_suyo_sin_perder_un_centavo", () => {
  const rep = armarReporte(R, { periodo: "todo", agrupar: ["concepto"], incluir: "costos" }, { hoy: "2026-12-18" });
  assert.ok(rep.cuadra);
  assert.equal(rep.grupos.find(g => g.nombre === "Insumos").costo, 100);
  assert.equal(rep.grupos.find(g => g.nombre === "Mano de obra").costo, 2227);
});

test("con_cada_renglon_el_detalle_llega_al_dia_y_la_hoja_del_pdf_lo_trae", () => {
  const rep = armarReporte(R, { periodo: "todo", agrupar: ["parcela"], detalle: "renglones", incluir: "costos" }, { hoy: "2026-12-18", nombreParcela });
  const p1 = rep.grupos.find(g => g.nombre === "Parcela Uno");
  assert.equal(p1.renglones.length, 3);
  const h = hojaDelDiseno(rep);
  assert.equal(h.secciones[0].titulo, "Resumen");
  assert.ok(h.secciones.some(s => s.titulo === "Parcela Uno" && s.tabla.filas.length === 3));
  assert.match(h.notas[0], /suman exacto/);
});

test("solo_los_totales_no_trae_grupos_y_los_periodos_dicen_sus_fechas", () => {
  const rep = armarReporte(R, { periodo: "todo", detalle: "totales" }, { hoy: "2026-12-18" });
  assert.equal(rep.grupos.length, 0); assert.equal(rep.total.costo, 2327);
  assert.deepEqual([periodoDe("agricola", "2026-12-18").desde, periodoDe("agricola", "2026-12-18").hasta], ["2026-08-01", "2027-07-31"]);
  assert.equal(periodoDe("mes_pasado", "2026-03-10").hasta, "2026-02-28");
  assert.equal(opcionesDe(R).actividades[0].nombre, "Riego", "las actividades se ofrecen de la que más pesa a la que menos");
});
