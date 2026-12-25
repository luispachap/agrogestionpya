import { test } from "node:test";
import assert from "node:assert/strict";
import { armarReporte, hojaDelDiseno, opcionesDe, periodoDe, DISENO_INICIAL } from "./disenador.js";
import { renglonesConCiclo, registrosDe } from "./ciclosDelRancho.js";
import { ligarPersonaDeRaya } from "./costoRaya.js";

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

test("el_reporte_completo_trae_jornadas_y_lo_aplicado_con_su_cantidad_y_costo", () => {
  const data = {
    actividadesContables: [
      { id: "r1", fecha: "2026-09-02", tipo: "Riego", parcelaId: "p1", costoMO: 500, trabajadorNombre: "UNO", _deRaya: { escrito: "A16 RA4" } },
      { id: "r2", fecha: "2026-09-03", tipo: "Deshierbe", parcelaId: "p1", costoMO: 3500, _deRaya: { cuenta: { personas: 10, precio: 350 } } },
      { id: "r3", fecha: "2026-09-04", tipo: "Vacaciones", costoMO: 400, _deRaya: { ausencia: "Vacaciones" } },
    ],
    egresos: [{ id: "e1", fecha: "2026-09-05", categoria: "insumos", monto: 900, parcelaId: "p1", aplicacionId: "ap1", deInventario: true }],
    aplicaciones: [{ id: "ap1", tipo: "Fumigación", parcelaId: "p1", cultivo: "Ajo", productos: [{ nombre: "Producto A", total: 3, unidad: "l/ha", costoUnit: 300 }] }],
    siembras: [{ id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2026-08-20" }],
  };
  const rs = renglonesConCiclo(registrosDe(data), { siembras: data.siembras });
  const rep = armarReporte(rs, { periodo: "todo", agrupar: ["parcela", "actividad"], detalle: "renglones", extras: ["jornadas", "porJornada", "insumos", "quien", "escrito"] }, { hoy: "2026-12-18", nombreParcela: () => "Rancho 4" });
  assert.equal(rep.total.costo, 5300); assert.ok(rep.cuadra);
  assert.equal(rep.total.jornadas, 11, "un día de la raya es una jornada, una cuadrilla «10X350» son sus 10 personas, las vacaciones no");
  assert.equal(rep.total.porJornada, 363.64);
  assert.deepEqual(rep.total.aplicado, [{ nombre: "Producto A", unidad: "l", cantidad: 3, costo: 900, sinPrecio: 0 }]);
  const p = rep.grupos.find(g => g.nombre === "Rancho 4");
  assert.ok(p.grupos.some(g => g.nombre === "Aplicación: Fumigación"));
  assert.equal(rep.grupos.find(g => g.clave === "~ausencia").nombre, "Ausencias pagadas (vacaciones, incapacidad, festivos)");
  const h = hojaDelDiseno(rep), texto = JSON.stringify(h);
  assert.ok(texto.includes("Jornadas") && texto.includes("Producto A") && texto.includes("A16 RA4") && texto.includes("UNO"));
});

test("en_cada_ciclo_primero_todas_las_actividades_juntas_y_despues_por_parcela", () => {
  const data = { actividadesContables: [
    { id: "1", fecha: "2026-01-10", tipo: "Riego", parcelaId: "p1", costoMO: 100 }, { id: "2", fecha: "2026-01-11", tipo: "Riego", parcelaId: "p2", costoMO: 200 },
    { id: "3", fecha: "2026-01-12", tipo: "Deshierbe", parcelaId: "p2", costoMO: 50 }],
    siembras: [{ id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01" }, { id: "s2", parcelaId: "p2", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01" }] };
  const rs = renglonesConCiclo(registrosDe(data), { siembras: data.siembras });
  const rep = armarReporte(rs, { periodo: "todo", agrupar: ["cultivo", "ciclo", "parcela", "actividad"] }, { hoy: "2026-12-18", nombreParcela: (id) => id === "p1" ? "Uno" : "Dos" });
  const ciclo = rep.grupos[0].grupos[0];
  assert.deepEqual(ciclo.juntas.map(x => [x.nombre, x.costo]), [["Deshierbe", 50], ["Riego", 300]], "el riego de las dos parcelas junto");
  const h = hojaDelDiseno(rep), titulos = h.secciones.map(x => x.titulo);
  const i = titulos.findIndex(t => /todas las actividades juntas/.test(t)), j = titulos.findIndex(t => /por parcela/.test(t));
  assert.ok(i > 0 && j > i, titulos.join(" | "));
});

// 24 dic: por parcela, todo el trabajo de bodega salía junto con el nombre del primer renglón: «Bodega · Frijol» con lo del ajo, el chile y el frijol.
// Un grupo no puede llevar un nombre que sólo es de una parte de lo que junta: se revisa cada dimensión, renglón por renglón.
test("ningun_grupo_del_reporte_lleva_el_nombre_de_una_parte_de_lo_que_junta", () => {
  const filas = renglonesConCiclo(registrosDe({ actividadesContables: [
    act("a", "2026-01-10", "Seleccionar", 10, { esBodega: true, cultivoBodega: "Frijol", trabajadorNombre: "ANA" }), act("b", "2026-01-11", "Seleccionar", 700, { esBodega: true, cultivoBodega: "Ajo", trabajadorNombre: "Ana" }),
    act("c", "2026-01-12", "Moler", 30, { esBodega: true, cultivoBodega: "" }), act("d", "2026-01-13", "Corte", 5, { cultivo: "Chile" }), act("e", "2026-01-14", "Corte", 6, { cultivo: "Maíz" }), act("f", "2026-01-15", "Trabajo", 7, {}), act("g", "2026-01-16", "Reparar", 9, { esBodega: true, cultivoBodega: "__general__" }),
    act("h", "2026-01-17", "Riego", 11, { parcelaId: "p1" })], ingresos: [{ id: "i", fecha: "2026-01-15", monto: 9, cultivo: "Ajo" }, { id: "j", fecha: "2026-01-15", monto: 8, cultivo: "Chile" }] }), { siembras });
  const por = (dim, l = filas) => armarReporte(l, { periodo: "todo", agrupar: [dim] }, { hoy: "2026-12-18", nombreParcela }).grupos;
  assert.deepEqual(por("parcela").filter(g => /Bodega/.test(g.nombre)).map(g => [g.nombre, g.costo]), [["Bodega", 30], ["Bodega · Ajo", 700], ["Bodega · Frijol", 10]]);
  for (const dim of ["ciclo", "cultivo", "parcela", "actividad", "momento", "persona", "mes", "semana"]) for (const g of por(dim)) {
    const suyos = filas.filter(r => { const solo = por(dim, [r])[0]; return solo.clave === g.clave; });
    assert.ok(suyos.length > 0, `${dim}: ${g.nombre}`); for (const r of suyos) assert.equal(por(dim, [r])[0].nombre, g.nombre, `${dim}: un renglón de «${por(dim, [r])[0].nombre}» está en «${g.nombre}»`);
  }
});

// 24 dic: por persona, la misma persona salía dos veces, con su apodo y con su apellido; en Mano de obra y en su ficha ya era uno solo, porque alguien dijo quién es el de la raya.
test("en_el_reporte_por_persona_cada_quien_sale_una_vez_y_con_el_nombre_de_su_ficha", () => {
  const liga = ligarPersonaDeRaya({ nombre: "PERSONA APELLIDO", trabajadorId: "t1", trabajadores: [{ id: "t1", nombre: "Perla" }], quien: { id: "u1", nombre: "X" }, cuando: "2026-12-20T18:00:00Z", fecha: "2026-12-20", azar: 0.1 }).evento;
  const data = { eventos: [liga], trabajadores: [{ id: "t1", nombre: "Perla" }, { id: "t2", nombre: "Inés" }], encargados: [{ id: "e1", nombre: "Encargado Uno" }], cuadrillas: [{ id: "c1", nombre: "Cuadrilla Uno" }], actividadesContables: [
    act("a", "2026-03-02", "Corte", 500, { trabajadorNombre: "Persona Apellido", _deRaya: { dia: "x" } }), act("b", "2026-12-21", "Corte", 300, { trabajadorId: "t1", trabajadorNombre: "Perla", _deEventos: ["x"] }), act("c", "2026-03-02", "Corte", 90, { trabajadorNombre: "INES", _deRaya: { dia: "x" } }), act("d", "2026-12-21", "Corte", 10, { registradoPor: { tipo: "trabajador", id: "t2" } }),
    act("e", "2026-12-21", "Corte", 7, { registradoPor: { tipo: "encargado", id: "e1" } }), act("f", "2026-12-21", "Corte", 6, { registradoPor: { tipo: "cuadrilla", id: "c1" } }), act("g", "2026-03-04", "Corte", 5, { trabajadorNombre: "OTRA PERSONA", _deRaya: { dia: "x" } }), act("h", "2026-12-21", "Uso del almacén", 0, { costoInsumos: 4, registradoPor: { tipo: "almacen", id: "u1", nombre: "Quien entregó" } })] };
  const g = armarReporte(renglonesConCiclo(registrosDe(data), { siembras }), { periodo: "todo", agrupar: ["persona"] }, { hoy: "2026-12-24" }).grupos.map(x => [x.nombre, x.costo]);
  assert.deepEqual(g, [["Cuadrilla Uno", 6], ["Encargado Uno", 7], ["Inés", 10], ["INES (raya, falta decir quién es)", 90], ["Otra Persona", 5], ["Perla", 800], ["Sin persona dicha", 4]], "de quien nadie ha dicho quién es no se adivina");
});

test("lo_pagado_a_destajo_o_por_un_grupo_no_inventa_jornadas_y_el_reporte_lo_dice", () => {
  const raya = (id, mo, cuenta, mas = {}) => act(id, "2026-03-02", "Corte", mo, { trabajadorNombre: "Persona Uno", _deRaya: { dia: "x", ...(cuenta ? { cuenta } : {}) }, ...mas });
  const rs = renglonesConCiclo(registrosDe({ actividadesContables: [raya("a", 500), raya("b", 5950, { personas: 17, precio: 350 }), raya("c", 3600, { piezas: [{ n: 300, precio: 12 }] }), raya("d", 240, { piezas: [{ n: 6, precio: 40 }] }), raya("e", 400, { piezas: [{ n: 10, precio: 40 }] }, { trabajadorNombre: "Cuadrilla Prueba" }),
    raya("f", 783.33, { personas: 1, precio: 783.33 }, { tipo: "Flete de cuadrilla" }), raya("g", 8500), { ...raya("h", 350), _deRaya: { dia: "x", ausencia: "vacaciones" } }] }), { siembras });
  const una = (id) => rs.find(r => r.id === id).jornadas; assert.deepEqual(["a", "b", "c", "d", "e", "f", "g", "h"].map(una), [1, 17, 0, 1, 0, 0, 0, 0], "un día, la cuadrilla de 17, 300 cajas, el destajo de uno, el de una cuadrilla, el flete, un pago que no es el día de una persona, y vacaciones");
  const rep = armarReporte(rs, { periodo: "todo", agrupar: ["actividad"], extras: ["jornadas", "porJornada"] }, { hoy: "2026-12-24" });
  assert.equal(rep.total.jornadas, 19); assert.equal(rep.total.porJornada, Math.round((500 + 5950 + 240) / 19 * 100) / 100); assert.ok(hojaDelDiseno(rep).notas.some(n => /\$13,283\.33 de mano de obra se pagaron a destajo, por flete o a un grupo sin decir cuántos eran: no suman jornadas\./.test(n)), hojaDelDiseno(rep).notas.join(" · "));
});

// 24 dic: el reporte de todo el rancho decía un total menor al de Finanzas y sólo «costo directo»: no traía las prestaciones ni los gastos generales, ni decía cuánto eran.
test("el_reporte_de_todo_dice_cuanto_es_lo_general_del_rancho_que_no_trae_y_el_de_un_cultivo_no", () => {
  const rs = [{ id: "a", tipo: "costo", monto: 100, fecha: "2026-03-01", cultivo: "Ajo", actividad: "Riego", momento: "cultivo", que: { manoDeObra: 100 } }], rep = armarReporte(rs, { ...DISENO_INICIAL, periodo: "todo" }, { hoy: "2026-12-24" });
  assert.equal(rep.sinFiltro, true); assert.match(hojaDelDiseno(rep, { general: 40 }).notas.join(" "), /general del rancho[^]*\$40[^]*\$140/); assert.doesNotMatch(hojaDelDiseno(rep).notas.join(" "), /general del rancho/);
  assert.equal(armarReporte(rs, { ...DISENO_INICIAL, periodo: "todo", cultivos: ["Ajo"] }, { hoy: "2026-12-24" }).sinFiltro, false); assert.equal(armarReporte(rs, { ...DISENO_INICIAL, periodo: "todo", incluir: "ingresos" }, { hoy: "2026-12-24" }).sinFiltro, false);
});
