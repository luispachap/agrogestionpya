// LO QUE SE LE CUENTA AL ASISTENTE, CADA COSA POR LO QUE ES (25 dic). Una palabra suelta no basta: por decir «pesos», «nos depositaron 20 mil pesos» se proponía como un GASTO de $20,000;
// por decir «cajas de», una venta era una cosecha, y por decir «falta», «hace falta regar» era una solicitud de compra. Nombres y cifras inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entenderLoDicho } from "./voz.js";
import { preparar, aclarar, ejecutar, decirPropuesta, POR_CONECTAR } from "./operaciones.js";
import { FUNCIONES, PANTALLAS_DE } from "./menu.js";
import { propuestasDeLaPlatica, respuestaDelAsistente } from "./mensajeria.js";

const personas = [{ id: "t1", nombre: "Beltrano", activo: true }, { id: "t2", nombre: "Zutano", activo: true }], parcelas = [{ id: "p4", nombre: "Rancho 4" }, { id: "p53", nombre: "El 53" }];
const p = (texto) => preparar({ mensaje: { id: "m1", de: { id: "u", nombre: "Uno", rol: "admin" }, cuando: "2026-12-26T18:00:00.000Z" }, entendido: entenderLoDicho({ texto, personas, parcelas, insumos: [], hoy: "2026-12-26" }) }).propuestas[0];
const va = (pantalla, frases, dice) => { for (const f of frases) { const x = p(f); assert.equal(x.tipo, "nota", `${f} → ${x.tipo}`); assert.equal(x.pantalla, pantalla, `${f} → ${x.pantalla}`); assert.deepEqual(x.falta, [], f); if (dice) assert.match(x.aviso, dice, f); } };
const es = (tipo, frases) => { for (const f of frases) assert.equal(p(f).tipo, tipo, `${f} → ${p(f).tipo} (${p(f).aviso})`); };

test("el_dinero_que_entra_no_se_propone_como_gasto", () => {
  va("contabilidad", ["Nos depositaron 20 mil pesos de Juan", "Cobramos 8000 pesos de ajo", "Nos pagaron 5000 pesos del chile", "Me pagaron la factura de 5000 pesos", "Nos cayeron 5 mil de la venta del chile", "Entró un depósito de 3000 pesos"], /dinero que entró/);
  es("gasto", ["Nos cobraron 500 pesos del flete", "Pagamos 500 pesos de flete", "Pagamos la luz 4500", "200 pesos de gasolina", "Depositamos 5000 pesos a Agroinsumos", "La luz nos costó 900 pesos"]);
});
test("el_dinero_que_nomas_se_mueve_no_se_propone_como_gasto", () => {
  va("caja", ["Metí 2000 pesos a la caja", "Puse 5000 pesos de mi bolsa", "Beltrano puso 50 mil pesos", "Sacamos 3000 pesos de la caja", "Pasé 5000 pesos de la cuenta a la caja", "Retiré 4000 pesos del banco"], /se movió/);
  es("gasto", ["Le puse 500 pesos de gasolina a la camioneta", "Puse 200 pesos para las tortas"]);
});
test("lo_vendido_lo_mandado_y_lo_sacado_del_almacen_no_es_una_cosecha", () => {
  va("salidas", ["Vendimos 10 cajas de ajo a 300", "Vendimos 10 cajas de ajo a 300 pesos", "Salieron 500 kilos para México", "Llevamos 500 kilos de ajo a Aguascalientes", "Mandamos 20 cajas a la bodega"], /salida|venta/i);
  va("entregas", ["Sacamos 2 bultos de urea para Rancho 4", "Sacaron 20 litros de aceite", "Echamos 40 litros de diésel al tractor", "Le pusimos 3 litros de aceite a la camioneta"], /almacén/);
  es("cosecha", ["Sacamos 40 cajas de Rancho 4", "Salieron 40 cajas", "Cortamos 300 kilos de chile en Rancho 4", "Se cosechó Rancho 4", "Cosechamos 40 cajas en El 53", "Sacamos 20 costales de ajo"]);
});
test("se_corto_la_luz_no_es_una_cosecha_ni_terminamos_a_las_5_un_avance", () => {
  es("incidencia", ["Se cortó la luz", "Se cortó Beltrano un dedo", "Se cayó un poste", "Hay un problema con la bomba"]); es("nota", ["Llevamos 2 días sin luz", "No hay problema", "Ya terminamos"]);
  es("avance", ["Llevamos 3 reguladores en Rancho 4", "Terminamos de sembrar Rancho 4", "Acabamos el deshierbe de Rancho 4", "Terminamos tres reguladores", "Llevamos 20 surcos"]);
  es("gasto", ["Acabamos de comprar 500 pesos de clavos", "Acabamos de pagar la luz, 900 pesos"]);
});
test("lo_que_falta_por_hacer_no_es_una_compra", () => {
  va("tareas", ["Hace falta regar Rancho 4", "Falta deshierbar Rancho 4", "Falta terminar el surco", "Urge regar Rancho 4", "Falta que venga el mecánico"], /por hacer/); assert.equal(p("Hace falta regar Rancho 4").naturaleza, "plan");
  es("necesidad", ["Hace falta un filtro para el tractor", "Falta comprar urea", "Hay que comprar cinta", "Necesitamos 10 bultos de urea", "Se acabó el diésel", "Urge conseguir un balero", "Hace falta traer diésel"]);
  va("nomina", ["Falta pagarle a Beltrano", "Urge pagarle a Zutano"]);
});
test("a_que_hora_se_salio_quien_no_esta_y_los_permisos_cuentan_para_el_pago", () => {
  va("eldia", ["Beltrano salió a las 3", "Zutano entró a las 9", "Hoy salimos a las 2", "Se trabajó hasta las 6", "Terminamos a las 5", "Beltrano está de vacaciones", "Beltrano pidió permiso el lunes", "Falta Beltrano", "Zutano llegó tarde", "Salieron 3 trabajadores a las 2"], /cuenta para el pago/);
  va("equipo", ["Le subimos el sueldo a Beltrano a 450", "Beltrano se dio de baja", "Dame de baja a Beltrano", "Contratamos a 5 personas nuevas", "Zutano renunció"], /Fichas del personal/);
});
test("la_maquina_que_ya_quedo_se_dice_donde_se_anota", () => { va("maquinas", ["Ya arreglaron el tractor", "Ya quedó la camioneta", "Ya jala la bomba"], /parada/); es("nota", ["Ya quedó la cerca"]); assert.equal(p("Ya quedó la cerca").pantalla, null); });
test("cada_aviso_manda_a_una_pantalla_que_existe_y_la_nombra_como_se_llama", () => {
  for (const x of POR_CONECTAR) { assert.ok(FUNCIONES[x.pantalla], x.clave); assert.ok(PANTALLAS_DE.admin.includes(x.pantalla), x.clave); assert.ok(x.dice.includes(`«${FUNCIONES[x.pantalla].nombre}»`), `${x.clave}: ${FUNCIONES[x.pantalla].nombre}`); assert.match(x.dice, /Todavía no se registra hablando\.$/, x.clave); }
});
// Lo que se compra por pieza: «compramos 2 llantas a 3000 pesos» se proponía como un gasto de $2, porque «llantas» no estaba en la lista de unidades.
const compra = (f) => { const x = p(f); return [x.tipo, x.datos.monto, x.datos.cantidad?.valor ?? null, x.falta.join()]; };
test("lo_comprado_por_pieza_se_multiplica_y_no_se_propone_como_dos_pesos", () => {
  for (const [f, monto, cuantos] of [["Compramos 2 llantas a 3000 pesos", 6000, 2], ["Compramos 3 rollos de cinta a 500 pesos", 1500, 3], ["Compramos 3 rollos de cinta a 500 pesos cada uno", 1500, 3], ["Compré 2 baleros a 350", 700, 2], ["Compramos 100 rejas a 20 pesos", 2000, 100], ["Compramos 20 metros de manguera a 30 pesos el metro", 600, 20], ["Compramos 2 tambos de 200 litros a 4000 pesos", 8000, 2], ["Pagamos 3 fletes a 1500", 4500, 3],
    ["Compramos 2 llantas en 6000 pesos", 6000, 2], ["Compramos 5 sacos de cal en 700 pesos", 700, 5], ["Compramos 12 azadones en 3600", 3600, 12], ["Compramos una bomba de 5 caballos en 8000 pesos", 8000, null], ["Compramos un filtro 800", 800, null], ["Compramos un balero a 350", 350, null], ["Compramos 3 bultos de urea a 500", 1500, 3], ["Compramos 3 bultos de 50 kilos a 500 pesos", 1500, 3], ["Compramos filtro 45 en 300 pesos", 300, null], ["Pagué 4500 de la luz", 4500, null], ["Compramos diésel a 28.50 pesos el litro, 40 litros", 1140, 40]])
    assert.deepEqual(compra(f), ["gasto", monto, cuantos, ""], f);
  for (const f of ["Compramos 3 rollos de cinta", "Compré 2 baleros"]) assert.deepEqual(compra(f), ["gasto", null, /3/.test(f) ? 3 : 2, "cuánto costó"], f);
});
test("dos_importes_en_la_misma_frase_se_preguntan_y_no_se_escoge_uno", () => {
  for (const f of ["Compramos 2 filtros en 300 pesos y 3 baleros en 900 pesos", "Compramos 40 litros de diésel a 25 pesos y 2 filtros a 100 pesos", "Compramos urea en 1500 pesos y pagamos 200 pesos de flete"]) { const x = p(f); assert.equal(x.datos.monto, null, f); assert.deepEqual(x.falta, ["cuánto fue todo junto"], f); assert.match(x.preguntas[0], /varios importes/, f); }
  const texto = "Compramos 2 filtros en 300 pesos y 3 baleros en 900 pesos", prop = entenderLoDicho({ texto, personas, parcelas, insumos: [], hoy: "2026-12-26" }).propuestas[0], r = aclarar({ propuesta: prop, respuesta: { texto: "1200" }, personas, parcelas, hoy: "2026-12-26" });
  assert.equal(r.ok, true); assert.equal(r.propuesta.monto, 1200); assert.deepEqual(r.propuesta.falta, []);
  // El precio y su total sí van juntos; y «en total» manda.
  assert.deepEqual(compra("Compramos 3 bultos de urea a 500 pesos, fueron 1500 pesos en total"), ["gasto", 1500, 3, ""]); assert.deepEqual(compra("Compramos filtros en 300 pesos y baleros en 900 pesos, 1200 pesos en total"), ["gasto", 1200, null, ""]);
});
test("lo_cosechado_en_arpillas_o_rejas_se_entiende_con_su_cantidad", () => {
  for (const [f, v, u] of [["Cosechamos 40 arpillas en Rancho 4", 40, "arpillas"], ["Salieron 300 arpillas de Rancho 4", 300, "arpillas"], ["Cosechamos 60 rejas de jitomate en El 53", 60, "rejas"], ["Cosechamos 2 toneladas en Rancho 4", 2, "toneladas"]]) { const x = p(f); assert.equal(x.tipo, "cosecha", f); assert.deepEqual([x.datos.cantidad?.valor, x.datos.cantidad?.unidad, x.falta.length], [v, u, 0], f); }
});
// UN TRABAJO DICHO: sin horas se guardaba y no contaba ni para el costo ni para el pago, sin decirlo; de dos parcelas se quedaba con la primera, y siempre se llamaba «Trabajo de campo».
const guarda = (texto, mas = {}) => { const m = { id: "m1", de: { id: "u", nombre: "Uno", rol: "admin" }, cuando: "2026-12-26T18:00:00.000Z" }, x = preparar({ mensaje: m, entendido: entenderLoDicho({ texto, personas, parcelas, insumos: [], hoy: "2026-12-26", ...mas }) }).propuestas[0]; return ejecutar(x, { mensaje: m, quien: m.de, cuando: m.cuando, fecha: "2026-12-26", parcelas }); };
test("las_horas_de_un_trabajo_se_entienden_y_si_no_se_dijeron_se_preguntan", () => {
  for (const [f, h] of [["Trabajaron Beltrano y Zutano en Rancho 4 ocho horas", 8], ["Trabajaron Beltrano y Zutano en Rancho 4 de 7 a 10", 3], ["Trabajaron Beltrano y Zutano en Rancho 4 de 7 a 10 y de 11 a 3", 7], ["Trabajaron Beltrano y Zutano en Rancho 4 desde las 7 hasta las 3", 8], ["Beltrano anduvo en Rancho 4 de siete a doce", 5], ["Beltrano trabajó en Rancho 4 de 16 a 18:30", 2.5], ["Beltrano trabajó en Rancho 4 cuatro horas y media", 4.5], ["Beltrano trabajó en Rancho 4 media hora", 0.5]]) { const x = p(f); assert.deepEqual([x.tipo, x.datos.horas, x.falta.length], ["actividad", h, 0], f); }
  for (const f of ["Trabajaron Beltrano y Zutano en Rancho 4", "Trabajaron Beltrano y Zutano en Rancho 4 todo el día", "Beltrano trabajó 8 horas y Zutano 4 horas en Rancho 4"]) { const x = p(f); assert.deepEqual(x.falta, ["cuántas horas"], f); assert.match(x.preguntas[0], /Cuántas horas.*de qué hora a qué hora/, f); }
  const prop = entenderLoDicho({ texto: "Trabajaron Beltrano y Zutano en Rancho 4", personas, parcelas, insumos: [], hoy: "2026-12-26" }).propuestas[0];
  for (const [r, h] of [["de 7 a 3", 8], ["8", 8], ["ocho horas", 8], ["fueron 4 y media", 4.5]]) { const a = aclarar({ propuesta: prop, respuesta: { texto: r }, personas, parcelas, hoy: "2026-12-26" }); assert.deepEqual([a.ok, a.propuesta.horas, a.propuesta.falta], [true, h, []], r); }
});
test("lo_de_varios_dias_no_se_guarda_en_uno", () => {
  for (const f of ["Beltrano trabajó 3 días en Rancho 4", "Esta semana Beltrano y Zutano anduvieron deshierbando en Rancho 4", "Beltrano trabajó 40 horas esta semana en Rancho 4", "Beltrano y Zutano trabajaron del lunes al jueves en Rancho 4 ocho horas"]) { const x = p(f); assert.equal(x.tipo, "actividad", f); assert.ok(x.falta.includes("qué día fue"), f); assert.match(x.preguntas[x.falta.indexOf("qué día fue")], /uno por uno/, f); }
  assert.deepEqual(p("Hace 3 días Beltrano trabajó en Rancho 4 ocho horas").falta, []); assert.equal(p("Beltrano trabajó 40 horas en Rancho 4").datos.horas, null, "nadie trabaja 40 horas en un día");
});
test("de_dos_parcelas_no_se_escoge_la_primera", () => {
  for (const f of ["Trabajaron Beltrano y Zutano en Rancho 4 y El 53 ocho horas", "Cosechamos 40 cajas en Rancho 4 y El 53"]) { const x = p(f); assert.deepEqual(x.falta, ["en cuál de las parcelas que nombraste"], f); assert.match(x.preguntas[0], /una por una/, f); }
});
test("un_trabajo_dicho_queda_con_el_nombre_de_su_actividad", () => {
  for (const [f, a] of [["Beltrano y Zutano anduvieron deshierbando en Rancho 4 ocho horas", "Deshierbe"], ["Anduvieron regando Beltrano y Zutano en Rancho 4 ocho horas", "Riego"], ["Anduvo Beltrano poniendo hule en Rancho 4 cinco horas", "Poner hule"], ["Beltrano estuvo arreglando la cintilla en Rancho 4 dos horas", "Arreglar cintilla"], ["Beltrano trabajó en Rancho 4 ocho horas", "Trabajo de campo"], ["Pusieron hule Beltrano y Zutano en Rancho 4 5 horas", "Poner hule"], ["ayer regaron beltrano y zutano rancho 4 de 7 a 3", "Riego"], ["Beltrano y Zutano hicieron coronas en Rancho 4 seis horas", "Hacer coronas"], ["Beltrano anduvo regando y deshierbando en Rancho 4 ocho horas", "Trabajo de campo"]]) { const g = guarda(f); assert.equal(g.ok, true, `${f}: ${g.dice}`); assert.equal(g.escrituras[0].registro.tipo, a, f); }
  assert.equal(guarda("Beltrano anduvo encostalando en Rancho 4 ocho horas", { actividades: ["Encostalar"] }).escrituras[0].registro.tipo, "Encostalar", "también las que agregó el rancho"); assert.match(decirPropuesta(p("Beltrano anduvo deshierbando en Rancho 4 ocho horas")), /Trabajo de Beltrano en Rancho 4 · Deshierbe · 8 horas/);
});
test("el_trabajo_de_la_bodega_no_pregunta_una_parcela_que_no_hay", () => { va("eldia", ["Trabajaron Beltrano y Zutano en la bodega", "Anduvo Beltrano seleccionando ajo en la bodega"], /«Bodega»/); });
test("el_gasto_dicho_guarda_su_parcela_y_de_que_es", () => {
  const g = (f) => { const r = guarda(f); assert.equal(r.ok, true, `${f}: ${r.dice}`); const e = r.escrituras[0].registro; return [e.monto, e.parcelaId || null, e.categoria]; };
  assert.deepEqual(g("Compramos 3 bultos de urea para Rancho 4 en 1500 pesos"), [1500, "p4", "insumos"]); assert.deepEqual(g("Compramos 3 bultos de urea en 1500 pesos"), [1500, null, "insumos"]); assert.deepEqual(g("Compramos urea para Rancho 4 y El 53 en 3000 pesos"), [3000, null, "insumos"], "de dos parcelas no se escoge una");
  assert.deepEqual(g("Pagamos la luz 4500"), [4500, null, "servicios"]); assert.deepEqual(g("Pagamos 1200 pesos de flete"), [1200, null, "transporte"]); assert.deepEqual(g("Pagué 3000 pesos del seguro"), [3000, null, "administrativo"]);
  assert.deepEqual(g("Pagamos 2000 pesos de urea y su flete"), [2000, null, "insumos"], "si cabe en dos, no se escoge"); assert.deepEqual(g("Compramos 200 gramos de semilla en 900 pesos"), [900, null, "insumos"]);
  assert.match(decirPropuesta(p("Compramos 3 bultos de urea para Rancho 4 en 1500 pesos")), /Gasto de \$1,500 · Rancho 4/); assert.match(decirPropuesta(p("Pagamos la luz 4500")), /Gasto de \$4,500 · Servicios/);
});
// Escrito a la carrera, sin verbos ni acentos: «gasolina 500», «beltrano rancho 4 8 horas deshierbe». Se quedaba como nota, o tomaba el segundo importe.
test("lo_escrito_a_la_carrera_tambien_se_entiende", () => {
  for (const [f, m] of [["gasolina 500", 500], ["500 de gasolina", 500], ["lonches 850", 850], ["comida para los trabajadores 850", 850], ["gasolina para la camioneta 500 pesos", 500], ["se le puso gasolina a la camioneta 800 pesos", 800], ["casetas 320", 320]]) assert.deepEqual(compra(f), ["gasto", m, null, ""], f);
  for (const [f, h] of [["ayer trabajo beltrano y zutano en rancho 4 de 7 a 10", 3], ["ayer beltrano y zutano en rancho 4 de 7 a 10", 3], ["beltrano rancho 4 8 horas deshierbe", 8], ["hoy beltrano y zutano 8 horas en rancho 4 deshierbando", 8]]) { const x = p(f); assert.deepEqual([x.tipo, x.datos.horas, x.datos.parcelaNombre, x.falta.length], ["actividad", h, "Rancho 4", 0], f); }
  assert.deepEqual([p("hoy fueron beltrano y zutano a rancho 4 a deshierbar").tipo, p("hoy fueron beltrano y zutano a rancho 4 a deshierbar").falta], ["actividad", ["cuántas horas"]]);
  es("nota", ["Mañana Beltrano va a regar Rancho 4", "Beltrano dice que hay que regar Rancho 4", "vimos gusano en rancho 4", "diesel 40 litros"]);
});
test("dos_llantas_de_3000_se_preguntan_y_dos_importes_sin_decir_pesos_tambien", () => {
  const x = p("Compré 2 llantas de 3000"); assert.deepEqual([x.datos.monto, x.falta], [null, ["si es por unidad o el total"]]); assert.deepEqual(compra("Compramos 2 llantas de 3000 pesos cada una"), ["gasto", 6000, 2, ""]); assert.deepEqual(compra("Pagamos la factura de 5000 pesos"), ["gasto", 5000, null, ""]);
  const prop = entenderLoDicho({ texto: "Compré 2 llantas de 3000", personas, parcelas, insumos: [], hoy: "2026-12-26" }).propuestas[0]; for (const [r, m] of [["cada una", 6000], ["el total", 3000]]) assert.equal(aclarar({ propuesta: prop, respuesta: { texto: r }, personas, parcelas, hoy: "2026-12-26" }).propuesta.monto, m, r);
  assert.deepEqual(p("Compramos comida 850 y refrescos 200").falta, ["cuánto fue todo junto"]); assert.deepEqual(compra("Compramos 3 bultos de 50 kilos en 1500"), ["gasto", 1500, 3, ""]);
});
test("el_dinero_que_se_le_da_a_una_persona_no_se_supone_gasto_y_lo_prestado_se_entiende", () => {
  va("caja", ["Le di 200 a Beltrano para la gasolina", "Le mandé 2000 pesos a Beltrano"], /«le presté 500 a Fulano»/);
  for (const f of ["préstamo a beltrano 500", "prestamo beltrano 500", "Beltrano quiere 500 prestados", "adelanto a beltrano de 500"]) { const x = p(f); assert.deepEqual([x.tipo, x.datos.monto, x.falta], ["prestamo", 500, []], f); }
  assert.notEqual(p("Llegó el préstamo del banco").tipo, "prestamo");
});
test("lo_empacado_lo_cargado_y_lo_sembrado_se_dice_donde_va", () => {
  va("corrida", ["Empacamos 200 cajas de ajo", "Se encajaron 200 cajas de ajo"]); va("salidas", ["Se cargaron 300 arpillas de chile"]); va("calendario", ["Sembramos 2 hectáreas de cebolla en Rancho 4", "Se sembró cebolla en Rancho 4", "Trasplantamos cebolla en El 53"]); assert.equal(p("Terminamos de sembrar Rancho 4").tipo, "avance");
});
test("comprar_herbicida_es_un_gasto_y_no_una_aplicacion", () => { assert.deepEqual(compra("Compramos 4 galones de herbicida en 1200"), ["gasto", 1200, 4, ""]); va("aplicaciones", ["Aplicamos herbicida en Rancho 4", "Fumigamos Rancho 4", "Le echamos 2 bultos de sulfato a Rancho 4"]); });
test("entre_personas_la_platica_sigue_siendo_platica", () => {
  const queda = (f) => propuestasDeLaPlatica(entenderLoDicho({ texto: f, personas, parcelas, insumos: [], hoy: "2026-12-26" }).propuestas).length;
  for (const f of ["Ya terminamos", "Ya vino el de la luz", "Ahorita paso", "Dame permiso", "Ya salió el sol", "Pasé por tu casa", "Me puse la chamarra"]) assert.equal(queda(f), 0, f); for (const f of ["Beltrano faltó ayer", "Le di 200 a Beltrano", "Beltrano quiere 500 prestados", "Vendimos 300 kilos de chile"]) assert.equal(queda(f), 1, f);
});
// Dos mensajes de verdad del 23 de diciembre que se quedaron como nota: un préstamo dicho sin «le», con el día en que lo pagan, y una actividad que faltaba en la lista.
test("preste_1500_a_fulano_a_pagar_el_sabado_es_un_prestamo_de_hoy", () => {
  for (const f of ["Preste 1500 a Beltrano, a pagar el sábado", "Presté 1500 a Beltrano, me los paga el sábado", "Se prestaron 1500 a Beltrano", "Prestamos 1500 a Beltrano para el lunes", "Beltrano pidió 1500 prestados, los paga el 28", "Beltrano pidió prestado 1500, se le descuentan el sábado", "Le presté 1500 a Beltrano, a pagar el 28 de diciembre"]) { const x = p(f); assert.deepEqual([x.tipo, x.datos.monto, x.datos.personas.map(q => q.nombre).join(), x.datos.fecha, x.falta], ["prestamo", 1500, "Beltrano", "2026-12-26", []], f); }
  assert.equal(p("Ayer presté 1500 a Beltrano, a pagar el sábado").datos.fecha, "2026-12-25"); assert.match(respuestaDelAsistente({ plan: preparar({ mensaje: { id: "m1", de: { id: "u", nombre: "Uno", rol: "admin" }, cuando: "2026-12-26T18:00:00.000Z" }, entendido: entenderLoDicho({ texto: "Preste 1500 a Beltrano, a pagar el sábado", personas, parcelas, insumos: [], hoy: "2026-12-26" }) }) }), /todavía no es deuda/);
  assert.equal(p("Preste 1500 a Beltrano").pantalla, "personal", "con su botón, para autorizarlo y registrar la entrega"); assert.match(p("Preste 1500 a Beltrano").aviso, /«Préstamos y actividades»/);
  // Comprado para otro día sigue siendo de hoy, y «para el 53» es la parcela.
  assert.equal(p("Compramos 3 bultos de urea en 1500 pesos para el lunes").datos.fecha, "2026-12-26"); assert.equal(p("Compramos 3 bultos de urea en 1500 pesos para el 53").datos.parcelaNombre, "El 53");
});
test("lo_que_una_persona_debe_o_paga_y_lo_que_falta_en_la_lista_dice_a_donde_va", () => {
  va("nomina", ["Beltrano pagó sus 1500", "Beltrano pagó su préstamo", "Descuéntale 1500 a Beltrano", "Hay que cobrarle 500 a Zutano", "Cobrarle 1500 a Beltrano el sábado", "Beltrano pagó los 1500", "Beltrano pagó 1500 pesos", "Ya pagó Beltrano"], /«Abonar a préstamo»/); va("personal", ["Beltrano me debe 500", "Beltrano nos debe 500 pesos", "Beltrano debe 1500"], /«le presté 500 a Fulano»/);
  assert.equal(p("Descontarle a Beltrano 1500 el sábado").datos.fecha, "2026-12-26", "lo que se va a hacer el sábado no es del sábado pasado"); assert.equal(p("Beltrano debe regar Rancho 4").pantalla, null); assert.notEqual(p("Beltrano pagó 500 de gasolina").pantalla, "nomina");
  va("organizacion", ["Se puede agregar la actividad de encostalar", "Falta la actividad de encostalar", "Agrega la actividad Encostalar"], /actividad/);
});
