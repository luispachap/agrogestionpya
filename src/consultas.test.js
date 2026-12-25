import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { esPregunta, entenderPregunta, parcelaDicha, periodoDicho, contestar, decirLluvia, periodosDeLluvia, loQueSeSabeContestar, CONSULTAS } from "./consultas.js";

const HOY = "2026-12-09";
const ADMIN = ["contabilidad", "reportes", "aplicaciones", "riego", "tareas", "eldia", "indicaciones", "deudas", "consignaciones", "rendimiento-parcelas", "salidas", "operacion", "resumen", "chat"];
const AGRONOMO = ["aplicaciones", "riego", "indicaciones", "rendimiento-parcelas", "salidas", "operacion", "chat"];
const PARCELAS = [{ id: "p53", nombre: "El 53", hectareas: 10 }, { id: "p4", nombre: "Rancho 4", hectareas: 0 }, { id: "p1", nombre: "Rancho 1", hectareas: 5 }, { id: "p10", nombre: "Rancho 10", hectareas: 8 }];
const costoVacio = () => ({ renglones: [], completo: 0, pendiente: 0, noProduccion: 0, generales: { porCategoria: [], total: 0 }, paraAlmacen: 0, bodega: { total: 0 }, sinParcela: { total: 0 }, porClasificar: { monto: 0, n: 0 }, rancho: 0 });
const costoLleno = () => ({ renglones: [{ parcelaId: "p53", nombre: "El 53", completo: 42000 }, { parcelaId: "p4", nombre: "Rancho 4", completo: 8000 }], completo: 50000, pendiente: 1200, noProduccion: 0,
  generales: { porCategoria: [{ categoria: "luz", monto: 9000, n: 2 }, { categoria: "mantenimiento", monto: 3000, n: 1 }], total: 12000 }, paraAlmacen: 37600, bodega: { total: 0 }, sinParcela: { total: 0 }, porClasificar: { monto: 0, n: 0 }, rancho: 63200 });
const pregunta = (f, data = {}, extra = {}) => contestar(entenderPregunta(f), { data: { parcelas: PARCELAS, ...data }, hoy: HOY, pantallasDelRol: ADMIN, costoDe: costoVacio, ...extra });

test("una_pregunta_se_reconoce_por_su_signo_o_su_acento_y_un_registro_no_lo_es", () => {
  assert.equal(esPregunta("¿Cuánto llevo gastado este mes?"), true);
  assert.equal(esPregunta("cuánto llevo gastado"), true);
  assert.equal(esPregunta("Dime las cuentas por pagar"), true);
  assert.equal(esPregunta("Compramos 40 bultos de urea"), false);
  assert.equal(esPregunta("Juan regó El 53"), false);
  assert.equal(esPregunta("Que Juan riegue mañana El 53"), false);
  assert.equal(entenderPregunta("Terminamos el deshierbe en Rancho 4"), null);
});

test("sin_signo_ni_acento_solo_es_pregunta_si_casa_con_algo_que_se_sabe_contestar_y_se_dice_que_no_es_segura", () => {
  const p = entenderPregunta("cuanto llevo gastado este mes");
  assert.equal(p.consulta, "gasto"); assert.equal(p.segura, false);
  assert.equal(entenderPregunta("cuando llegue el camion avisenme"), null);
  assert.equal(entenderPregunta("cuando acabe el riego en El 53 que pasen a Rancho 4"), null);
  assert.equal(entenderPregunta("cuando regamos el 53").consulta, "riego");
  assert.equal(entenderPregunta("¿De qué color es el tractor?").consulta, null);
});

test("cada_pregunta_del_anuncio_cae_en_su_consulta", () => {
  const cae = (f, c) => assert.equal(entenderPregunta(f)?.consulta, c, f);
  cae("¿Cuánto llevo gastado este mes y en qué?", "gasto");
  cae("¿Cuánto llevamos gastado por hectárea en El 53?", "costoHa");
  cae("¿Cuándo aplicamos en El 53 y con qué?", "aplicacion");
  cae("¿Qué pendientes quedaron esta semana y quién es el encargado?", "pendientes");
  cae("Dime las cuentas por cobrar y por pagar del próximo mes", "cuentas");
  cae("Compárame el rendimiento de este año contra el pasado", "rendimiento");
  cae("Compárame la lluvia de este temporal contra la del año pasado", "lluvia");
  cae("¿Cuándo fue el último riego de Rancho 4?", "riego");
  cae("¿Qué se ha hecho hoy?", "hoy");
});

test("rancho_1_no_es_rancho_10_y_la_53_es_el_53", () => {
  assert.equal(parcelaDicha("¿cuándo regamos Rancho 10?", PARCELAS).parcela.id, "p10");
  assert.equal(parcelaDicha("¿cuándo regamos Rancho 1?", PARCELAS).parcela.id, "p1");
  assert.equal(parcelaDicha("¿cuándo aplicamos en la 53?", PARCELAS).parcela.id, "p53");
  assert.deepEqual(parcelaDicha("¿cuándo regamos?", PARCELAS), {});
});

test("el_periodo_es_este_mes_si_no_se_dice_otro_y_un_mes_por_su_nombre_es_el_ultimo_que_ya_paso", () => {
  assert.deepEqual([periodoDicho("cuánto llevo gastado", HOY).desde, periodoDicho("cuánto llevo gastado", HOY).hasta], ["2026-12-01", HOY]);
  assert.deepEqual([periodoDicho("gasto del mes pasado", HOY).desde, periodoDicho("gasto del mes pasado", HOY).hasta], ["2026-11-01", "2026-11-30"]);
  assert.equal(periodoDicho("gasto de este año", HOY).desde, "2026-01-01");
  assert.equal(periodoDicho("gasto de octubre", HOY).mes, "2026-10");
  assert.equal(periodoDicho("gasto de enero", "2026-01-05").hasta, "2026-01-05");
  assert.equal(periodoDicho("gasto de marzo", "2026-01-05").mes, "2025-03");
});

test("sin_nada_registrado_se_dice_que_no_hay_nada_y_no_se_contesta_un_cero", () => {
  for (const f of ["¿Cuánto llevo gastado este mes?", "¿Cuánto llevamos gastado por hectárea?", "¿Cuándo aplicamos en El 53?", "¿Qué pendientes quedaron?", "¿Cuándo fue el último riego?", "Compárame el rendimiento de este año contra el pasado", "¿Qué se ha hecho hoy?", "Dime las cuentas por pagar"]) {
    const r = pregunta(f);
    assert.equal(r.ok, true, f); assert.equal(r.sinDatos, true, f);
    assert.match(r.texto, /[Nn]o hay|nada registrado/, f);
    assert.doesNotMatch(r.texto, /\$0\b|\b0 kg/, f);
  }
});

test("lo_gastado_sale_de_la_cuenta_del_cierre_y_dice_en_que_y_que_lo_del_almacen_no_es_gasto", () => {
  let pedido = null;
  const r = pregunta("¿Cuánto llevo gastado este mes y en qué?", {}, { costoDe: (p) => { pedido = p; return costoLleno(); } });
  assert.deepEqual(pedido, { desde: "2026-12-01", hasta: HOY });
  assert.match(r.texto, /\$63,200/); assert.match(r.texto, /El 53 \$42,000/); assert.match(r.texto, /luz \$9,000/);
  assert.match(r.texto, /almacén \$37,600 \(no es gasto hasta que se use\)/);
  assert.equal(r.irA, "contabilidad");
});

test("por_hectarea_solo_se_dice_de_la_parcela_que_tiene_hectareas", () => {
  const r = pregunta("¿Cuánto llevamos gastado por hectárea?", {}, { costoDe: costoLleno });
  assert.match(r.texto, /El 53: \$42,000 en 10 ha = \$4,200 por hectárea/);
  assert.match(r.texto, /Rancho 4: \$8,000 \(no tiene hectáreas: por hectárea no se sabe\)/);
  const una = pregunta("¿Cuánto llevamos gastado por hectárea en El 53?", {}, { costoDe: costoLleno });
  assert.doesNotMatch(una.texto, /Rancho 4/);
});

test("la_ultima_aplicacion_de_una_parcela_dice_cuando_y_con_que_y_no_cuenta_la_cancelada", () => {
  const aplicaciones = [
    { id: "a1", fecha: "2026-12-02", parcelaId: "p53", tipo: "Fertilización", productos: [{ nombre: "Urea", dosis: 50, unidad: "kg/ha" }] },
    { id: "a2", fecha: "2026-12-07", parcelaId: "p53", tipo: "Fumigación", productos: [{ nombre: "Mancozeb", dosis: 2, unidad: "kg/ha" }], cancelado: { motivo: "se capturó doble" } },
    { id: "a3", fecha: "2026-12-08", parcelaId: "p4", tipo: "Herbicida", productos: [] },
  ];
  const r = pregunta("¿Cuándo aplicamos en El 53 y con qué?", { aplicaciones });
  assert.match(r.texto, /En El 53, la última aplicación registrada fue el miércoles 2 de diciembre \(hace 7 días\): Fertilización con Urea 50 kg\/ha/);
  assert.doesNotMatch(r.texto, /Mancozeb/);
  assert.match(pregunta("¿Cuándo fue la última aplicación?", { aplicaciones }).texto, /martes 8 de diciembre \(ayer\), Rancho 4: Herbicida, sin productos anotados/);
});

test("los_pendientes_dicen_de_quien_son_y_que_sin_marcar_no_es_sin_hacer", () => {
  const r = pregunta("¿Qué pendientes quedaron esta semana y quién es el encargado?", {
    trabajadores: [{ id: "t1", nombre: "Persona Uno" }], encargados: [{ id: "e1", nombre: "Encargado Uno" }],
    tareas: [{ id: "ta1", titulo: "Revisar la bomba", asignadoA: "e1", fecha: "2026-12-08", estado: "pendiente" }, { id: "ta2", titulo: "Ya hecha", asignadoA: "e1", estado: "completada" }],
    indicaciones: [{ id: "i1", tipo: "tarea", estado: "mandada", fecha: "2026-12-08", asignadoA: "t1", resumen: "Deshierbe en El 53" }, { id: "i2", tipo: "tarea", estado: "hecha", fecha: "2026-12-08", asignadoA: "t1", resumen: "Riego" }, { id: "i3", tipo: "tarea", estado: "mandada", fecha: "2026-11-20", asignadoA: "t1", resumen: "Vieja" }],
  });
  assert.match(r.texto, /Revisar la bomba — Encargado Uno/); assert.match(r.texto, /Deshierbe en El 53 — Persona Uno/);
  assert.doesNotMatch(r.texto, /Ya hecha|Riego|Vieja/);
  assert.match(r.texto, /no quiere decir que no se hizo/);
});

test("lo_que_se_debe_sale_del_saldo_de_cada_credito_y_lo_por_cobrar_va_en_kilos_sin_inventar_pesos", () => {
  const r = pregunta("Dime las cuentas por cobrar y por pagar del próximo mes", {
    creditos: [
      { id: "c1", proveedor: "Proveedor A", monto: 30000, fecha: "2026-10-01", vencimiento: "2027-01-15", abonos: [{ id: "ab1", monto: 10000 }] },
      { id: "c2", proveedor: "Proveedor B", monto: 5000, fecha: "2026-09-01", vencimiento: "2026-11-30", abonos: [] },
      { id: "c3", proveedor: "Pagado", monto: 1000, fecha: "2026-09-01", vencimiento: "2027-01-10", abonos: [{ id: "ab2", monto: 1000 }] },
    ],
    embarques: [{ id: "em1", estadoCobro: "pendiente", totalNeto: 12500 }, { id: "em2", estadoCobro: "cobrado", totalNeto: 9000 }],
  });
  assert.match(r.texto, /Por pagar: \$25,000 en 2 deudas/);
  const conChile = pregunta("Dime las cuentas por cobrar y por pagar del próximo mes", { creditos: [{ id: "c4", proveedor: "Cliente", monto: 700, fecha: "2026-10-01", formaPago: "cosecha", abonos: [] }, { id: "c5", proveedor: "Otro", monto: 90, fecha: "2026-10-01", formaPago: "dinero", abonos: [] }] }).texto;
  assert.match(conChile, /Se pagan con cosecha: \$700 \(Cliente \$700\)/); assert.match(conChile, /Sin fecha de vencimiento: \$90 en 1/, "lo que se paga con cosecha no es una deuda a la que le falte la fecha");
  assert.match(r.texto, /Ya vencidas: \$5,000 \(Proveedor B \$5,000\)/);
  assert.match(r.texto, /Vencen en enero de 2027: \$20,000 \(Proveedor A \$20,000\)/);
  assert.match(r.texto, /Por cobrar: 1 embarque pendiente, 12,500 kg\./);
  assert.match(r.texto, /El importe no se sabe/);
  assert.doesNotMatch(r.texto, /Pagado/);
});

test("a_cada_quien_solo_lo_que_ya_puede_ver_el_agronomo_no_recibe_dinero", () => {
  for (const f of ["¿Cuánto llevo gastado este mes?", "¿Cuánto llevamos gastado por hectárea?", "Dime las cuentas por pagar"]) {
    const r = contestar(entenderPregunta(f), { data: { parcelas: PARCELAS, creditos: [{ id: "c", proveedor: "X", monto: 99999, abonos: [] }] }, hoy: HOY, pantallasDelRol: AGRONOMO, costoDe: costoLleno });
    assert.equal(r.ok, false, f); assert.equal(r.clase, "sin_permiso", f);
    assert.doesNotMatch(r.texto, /\$|99,999/, f);
  }
  const hoy = contestar(entenderPregunta("¿Qué se ha hecho hoy?"), { data: { parcelas: PARCELAS, egresos: [{ id: "g", fecha: HOY, monto: 777, concepto: "x" }], actividades: [{ id: "a", fecha: HOY, parcelaId: "p53", tipo: "Riego", trabajadorId: "t1" }] }, hoy: HOY, pantallasDelRol: AGRONOMO, costoDe: costoLleno });
  assert.equal(hoy.ok, true); assert.match(hoy.texto, /Riego en El 53: 1 persona/); assert.doesNotMatch(hoy.texto, /777|Gastos/);
  assert.ok(!loQueSeSabeContestar(p => AGRONOMO.includes(p)).some(c => c === CONSULTAS.gasto || c === CONSULTAS.cuentas));
});

test("de_quien_no_checo_no_se_dice_que_no_vino", () => {
  const r = pregunta("¿Qué se ha hecho hoy?");
  assert.match(r.texto, /Eso no quiere decir que nadie vino/);
  assert.doesNotMatch(r.texto, /no vino\b|faltaron|faltó/);
});

test("una_pregunta_que_no_se_sabe_contestar_lo_dice_y_ensena_las_que_si_segun_el_perfil", () => {
  const r = contestar(entenderPregunta("¿De qué color es el tractor?"), { data: {}, hoy: HOY, pantallasDelRol: AGRONOMO, costoDe: costoVacio });
  assert.equal(r.ok, false); assert.equal(r.clase, "no_se");
  assert.match(r.texto, /todavía no la sé contestar/); assert.match(r.texto, /¿Cuándo aplicamos en El 53 y con qué\?/);
  assert.doesNotMatch(r.texto, /gastado|por pagar/);
});

test("la_lluvia_compara_el_mismo_tramo_de_los_dos_anos_y_dice_que_es_una_estimacion", () => {
  const p = periodosDeLluvia(HOY);
  assert.deepEqual(p.este, { desde: "2026-01-01", hasta: "2026-12-04" }); assert.deepEqual(p.pasado, { desde: "2025-01-01", hasta: "2025-12-04" });
  assert.equal(contestar(entenderPregunta("¿Cuánto ha llovido este año?"), { data: {}, hoy: HOY, pantallasDelRol: AGRONOMO, costoDe: costoVacio }).pide, "lluvia");
  const dia = (d, mm) => ({ dia: d, mm, min: 8, max: 24 });
  const r = decirLluvia({ hoy: HOY, donde: "el rancho de ejemplo", este: { ok: true, dias: [dia("2026-07-01", 12), dia("2026-07-02", 0), dia("2026-08-01", 30.5)] }, pasado: { ok: true, dias: [dia("2025-07-01", 60)] } });
  assert.match(r.texto, /2026: 42\.5 mm en 2 días con lluvia/); assert.match(r.texto, /2025: 60 mm en 1 día con lluvia/);
  assert.match(r.texto, /17\.5 mm menos/); assert.match(r.texto, /estimación por modelo/);
  assert.equal(decirLluvia({ hoy: HOY, este: { ok: false, dias: [], dice: "No hay señal." }, pasado: { ok: true, dias: [] } }).texto, "No hay señal.");
  assert.equal(periodosDeLluvia("2026-01-03"), null);
});

test("las_respuestas_no_diagnostican_ni_ordenan", () => {
  const codigo = readFileSync(new URL("./consultas.js", import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(codigo, /\b(debes|deberías|te conviene|conviene que|hay que|porque llovió|se debe a|la causa)\b/i);
});

test("el_modulo_de_preguntas_no_escribe_nada_ni_llama_a_ningun_modelo", () => {
  const codigo = readFileSync(new URL("./consultas.js", import.meta.url), "utf8");
  assert.doesNotMatch(codigo, /\badd\(|\bupd\(|fetch\(|supabase|functions\.invoke|pedirQueLoEntienda/);
  for (const f of ["resultado.js", "pagos.js", "cierreMes.js", "movimientos.js", "caja.js", "prestamos.js"]) assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), "utf8"), /consultas\.js/, f);
});

// 24 dic: «¿Cuánto gastamos el año pasado?» contestaba lo de ESTE año, y «la semana pasada», lo del mes. En enero eso es otra cifra por completo.
test("el_año_pasado_la_semana_pasada_ayer_y_un_mes_con_su_año_no_se_contestan_con_otras_fechas", () => {
  const p = (f, hoy = "2027-01-06") => { const { desde, hasta } = periodoDicho(f, hoy); return `${desde} ${hasta}`; };
  for (const f of ["¿Cuánto gastamos el año pasado?", "gasto del año anterior", "¿Cuánto gastamos en 2026?", "¿Cuánto gastamos en el 2026?"]) assert.equal(p(f), "2026-01-01 2026-12-31", f);
  assert.equal(p("¿Cuánto gastamos en 2027?"), "2027-01-01 2027-01-06"); assert.equal(p("¿Cuánto llevamos gastado este año?"), "2027-01-01 2027-01-06");
  assert.equal(p("¿Cuánto gastamos la semana pasada?"), "2026-12-28 2027-01-03"); assert.equal(p("¿Cuánto gastamos esta semana?"), "2027-01-04 2027-01-06");
  assert.equal(p("¿Cuánto gastamos ayer?"), "2027-01-05 2027-01-05"); assert.equal(p("¿Cuánto gastamos antier?"), "2027-01-04 2027-01-04");
  assert.equal(p("¿Cuánto gastamos en diciembre?"), "2026-12-01 2026-12-31"); assert.equal(p("¿Cuánto gastamos en diciembre de 2025?"), "2025-12-01 2025-12-31"); assert.equal(p("¿Cuánto gastamos en marzo del año pasado?"), "2026-03-01 2026-03-31");
  assert.match(periodoDicho("la semana pasada", "2027-01-06").dice, /del lunes 28 al domingo 3/); assert.equal(periodoDicho("el año pasado", "2027-01-06").dice, "en todo 2026");
  // Lo que ya pasó no «lleva»: fueron.
  const r = pregunta("¿Cuánto gastamos el año pasado?", {}, { hoy: "2027-01-06", costoDe: costoLleno }); assert.match(r.texto, /^En todo 2026 fueron \$63,200 entre costo y gasto/);
});
test("en_enero_lo_gastado_por_hectarea_es_de_los_ultimos_doce_meses_y_no_de_seis_dias", () => {
  let pedido = null; const con = (f, hoy) => pregunta(f, {}, { hoy, costoDe: (p) => { pedido = p; return costoLleno(); } }).texto;
  assert.match(con("¿Cuánto llevamos gastado por hectárea en El 53?", "2027-01-06"), /^En los últimos doce meses/); assert.deepEqual(pedido, { desde: "2026-01-07", hasta: "2027-01-06" });
  assert.match(con("¿Cuánto llevamos gastado por hectárea en El 53?", HOY), /^En lo que va de 2026/); assert.deepEqual(pedido, { desde: "2026-01-01", hasta: HOY });
  assert.match(con("¿Cuánto gastamos por hectárea en El 53 el año pasado?", "2027-01-06"), /^En todo 2026/); assert.deepEqual(pedido, { desde: "2026-01-01", hasta: "2026-12-31" });
});
test("se_le_puede_preguntar_cuanto_se_vendio_como_vamos_y_quien_nos_debe", () => {
  const cae = (f, c) => assert.equal(entenderPregunta(f)?.consulta, c, f);
  for (const f of ["¿Cuánto vendimos en diciembre?", "¿Cuánto hemos vendido este año?", "¿Cuáles fueron las ventas de noviembre?", "¿Cuántos ingresos llevamos?"]) cae(f, "venta");
  for (const f of ["¿Cómo vamos este año?", "¿Ganamos o perdimos este mes?", "¿Cuánto ganamos el año pasado?", "¿Cuál es la utilidad de este año?"]) cae(f, "resultado");
  for (const f of ["¿Quién nos debe?", "¿Cuánto se debe?", "¿Cuánto nos debe la gente?", "¿Cuánto debemos?"]) cae(f, "cuentas");
  cae("¿Cuántos kilos vendimos?", "rendimiento"); cae("¿Cómo vamos hoy?", "hoy"); cae("¿Cuánto llevamos gastado por hectárea en El 53?", "costoHa"); cae("¿Cuánto llevo gastado este mes y en qué?", "gasto");
  const data = { ingresos: [{ id: "g1", fecha: "2026-11-10", monto: 9000, categoria: "venta_cosecha", concepto: "Chile" }, { id: "g2", fecha: "2026-12-02", monto: 500, categoria: "otro_ingreso", concepto: "Chatarra" }], egresos: [{ id: "e1", fecha: "2026-11-12", monto: 4000, categoria: "servicios", concepto: "Luz" }] };
  const v = pregunta("¿Cuánto vendimos en noviembre?", data); assert.match(v.texto, /^En noviembre de 2026 fueron \$9,000/); assert.equal(v.irA, "contabilidad"); assert.equal(pregunta("¿Cuánto vendimos en octubre?", data).sinDatos, true);
  assert.match(pregunta("¿Cómo vamos este año?", data).texto, /Se vendió \$9,500[^]*Costó \$4,000[^]*A favor: \$5,500/); assert.match(pregunta("¿Ganamos o perdimos el mes pasado?", { ...data, egresos: [{ ...data.egresos[0], monto: 10000 }] }).texto, /En contra: \$1,000/);
  assert.equal(pregunta("¿Cuánto vendimos en noviembre?", data, { pantallasDelRol: AGRONOMO }).clase, "sin_permiso");
});
test("lo_que_se_nos_debe_incluye_lo_prestado_al_personal_a_quien_puede_verlo", () => {
  const data = { prestamos: [{ id: "q1", trabajadorId: "t1", monto: 1000, abonado: 300, estado: "activo" }, { id: "q2", trabajadorId: "t1", monto: 200, estado: "activo" }, { id: "q3", trabajadorId: "t2", monto: 500, abonado: 500, estado: "pagado" }, { id: "q4", trabajadorId: "t3", monto: 50, estado: "activo", cancelado: true }, { id: "q5", trabajadorId: "t4", monto: 90, estado: "solicitado" }] };
  assert.match(pregunta("¿Quién nos debe?", data, { pantallasDelRol: [...ADMIN, "nomina"] }).texto, /Prestado al personal: \$900 a 1 persona\./); assert.doesNotMatch(pregunta("¿Quién nos debe?", data).texto, /Prestado/);
});
