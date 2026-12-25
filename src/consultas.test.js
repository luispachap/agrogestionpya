import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { esPregunta, entenderPregunta, parcelaDicha, periodoDicho, contestar, decirLluvia, periodosDeLluvia, loQueSeSabeContestar, CONSULTAS } from "./consultas.js";
import { costoDe } from "./cuentas.js";
import { nuevaSalida } from "./salidas.js";
import { nuevoRiego, fichaDePozo } from "./riego.js";
import { nuevoEvento } from "./eventos.js";
import { T_SALDO_RANCHO, T_NOTA_ANTERIOR, T_SALDO_PROVEEDOR } from "./bodega.js";
import { normalizeData } from "./normalizar.js";
import { hojaDeAguinaldo, decirAguinaldo, pagarAguinaldo } from "./aguinaldo.js";
import { conSueldoSemanal } from "./calculos.js";
import { registrarAusencia } from "./pagos.js";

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

// Como se escribe en un chat: sin signo, sin acento y a veces sin verbo. «Gastos del mes» contestaba «esa pregunta todavía no la sé» (24 dic).
test("lo_que_se_pide_en_corto_como_en_un_chat_tambien_es_pregunta", () => {
  const cae = (f, c) => { const p = entenderPregunta(f); assert.equal(p?.consulta, c, f); return p; };
  for (const [f, c] of [["gastos del mes", "gasto"], ["Los gastos de noviembre", "gasto"], ["gastos del 1 al 15 de diciembre", "gasto"], ["gastos de los últimos 120 días", "gasto"], ["costo por hectárea", "costoHa"], ["costos del ajo", "gasto"],
    ["ventas de noviembre", "venta"], ["ventas de 2026", "venta"], ["cuentas por pagar", "cuentas"], ["deudas", "cuentas"], ["pagos pendientes", "cuentas"], ["nómina de esta semana", "pagado"], ["la raya de la semana pasada", "pagado"], ["pagos de la semana", "pagado"],
    ["riegos de Rancho 4", "riego"], ["aplicaciones de Rancho 4", "aplicacion"], ["rendimiento del chile", "rendimiento"], ["resultado del chile", "resultado"], ["utilidad del ajo", "resultado"], ["lluvia de este año", "lluvia"], ["pendientes de la semana", "pendientes"]]) assert.equal(cae(f, c).segura, true, `${f}: no trae nada que registrar, así que es pregunta`);
  cae("dame los gastos de Rancho 4", "gasto"); cae("muéstrame las deudas", "cuentas"); cae("a ver las ventas del ajo", "venta"); cae("quiero ver los gastos de Rancho 4 de noviembre", "gasto"); cae("me puedes pasar las cuentas por cobrar", "cuentas");
  cae("oye cuánto le debemos al del chile", "cuentas"); cae("oye, cuanto llevamos gastado", "gasto"); cae("a quien le debemos", "cuentas"); cae("a quién le debemos", "cuentas"); cae("en qué gastamos más este mes", "gasto"); cae("hola buenos días cuánto vendimos ayer", "venta");
});
test("si_trae_algo_que_registrar_o_que_hacer_no_es_pregunta_aunque_empiece_igual", () => {
  for (const f of ["gastos de la semana 2500 de gasolina", "gastos de gasolina $80", "gasto de diésel 500", "ventas de ajo 500 kilos a 80", "ventas de ajo 20 cajas", "venta de chile a Juan 3000", "pagos 3 personas a 350", "pendientes: comprar manguera y llamar a Juan", "deudas\nJuan 500\nPedro 200",
    "dame de alta a Pedro", "pásame a Juan al riego de Rancho 4", "a ver si riegan el 53 mañana", "necesito diésel para el riego", "riego de Rancho 4 terminado", "con que acaben el riego hoy", "Abono a deudas 500", "gastos que hubo hoy en la salida a Aguascalientes con la camioneta de los muchachos y el remolque"]) assert.equal(entenderPregunta(f), null, f);
});
test("lo_que_se_pide_en_corto_se_contesta_con_la_misma_cuenta_que_la_pregunta_completa", () => {
  const data = { creditos: [{ id: "c", proveedor: "Acreedor inventado", concepto: "x", monto: 700, abonos: [], fecha: "2026-12-01" }] };
  assert.equal(pregunta("deudas", data).texto, pregunta("¿Cuánto debemos?", data).texto); assert.equal(pregunta("cuentas por pagar", data).texto, pregunta("¿Cuentas por pagar?", data).texto);
  assert.equal(pregunta("gastos del mes", {}, { costoDe: costoLleno }).texto, pregunta("¿Cuánto llevo gastado este mes?", {}, { costoDe: costoLleno }).texto);
  assert.equal(pregunta("la raya de la semana pasada", {}, { pantallasDelRol: ["nomina"] }).texto, pregunta("¿Cuánto le pagamos a la gente la semana pasada?", {}, { pantallasDelRol: ["nomina"] }).texto);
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

// «¿Quiénes vinieron?» se contestaba con cuántos, y «¿qué se hizo ayer?» no se entendía (24 dic).
test("a_quien_pregunta_quien_se_le_dicen_los_nombres_y_lo_de_ayer_tambien_se_contesta", () => {
  const t = (id, nombre, mas = {}) => ({ id, nombre, activo: true, ...mas }), AYER = "2026-12-08", quien = { id: "u", nombre: "U", rol: "admin" }, ev = (tipo, fecha, datos, azar) => nuevoEvento({ tipo, cuando: `${fecha}T15:00:00Z`, fecha, quien, azar, datos });
  const data = { trabajadores: [t("t1", "Persona Uno"), t("t2", "Persona Dos"), t("t3", "Persona Tres"), t("t4", "Persona Cuatro"), t("t5", "Ya No Está", { activo: false })], actividades: [{ id: "a", fecha: AYER, parcelaId: "p53", tipo: "Deshierbe", trabajadorId: "t1", registradoPor: { tipo: "trabajador", id: "t1" } }],
    eventos: [ev("ausencia", AYER, { trabajadorId: "t2", clase: "vacaciones" }, 0.1), ev("marca", AYER, { trabajadorId: "t4", sentido: "entrada" }, 0.2), ev("ausencia", HOY, { trabajadorId: "t3", clase: "permiso" }, 0.3)] };
  const r = (f) => pregunta(f, data).texto, que = r("¿Qué se hizo ayer?");
  assert.match(que, /^Ayer, martes 8:\nGente: hay registro de 3 de 4/); assert.match(que, /· Deshierbe en El 53: 1 persona/); assert.doesNotMatch(que, /adentro|\bhoy\b/i); assert.match(que, /1 con marcas por revisar/, "entró y no checó su salida");
  assert.match(r("¿Quiénes vinieron ayer?"), /Con registro ese día: Persona Cuatro y Persona Uno\./); const falto = r("¿Quién faltó ayer?");
  assert.match(falto, /· Vacaciones: Persona Dos/); assert.match(falto, /· Sin ningún registro \(no se sabe si vinieron\): Persona Tres/); assert.doesNotMatch(falto, /Persona Uno|Persona Cuatro|Ya No Está|faltaron|faltó/);
  assert.match(r("quien falto hoy"), /· Permiso autorizado: Persona Tres/); assert.match(r("¿Quiénes vinieron hoy?"), /Con registro hoy: nadie todavía\./); assert.match(r("¿Qué se hizo el lunes?"), /^El lunes 7 no hay nada registrado\. Eso no quiere decir que nadie vino\./);
  for (const f of ["qué se hizo ayer", "que hicieron ayer", "¿Cuántos trabajaron ayer?", "¿En qué anda la gente hoy?"]) assert.equal(entenderPregunta(f)?.consulta, "hoy", f); assert.equal(entenderPregunta("ayer se hizo el riego de Rancho 4"), null); assert.equal(entenderPregunta("¿Cuánto se le pagó a la gente ayer?").consulta, "pagado");
});
// 25 dic: «¿Quién regó ayer?» contestaba cuándo se había regado cada parcela, y «¿quién deshierbó ayer?», que no se sabía.
test("quien_hizo_tal_trabajo_un_dia_se_contesta_con_sus_nombres", () => {
  const AYER = "2026-12-08", act = (id, quien, tipo, mas = {}) => ({ id, fecha: AYER, parcelaId: "p53", tipo, trabajadorId: quien, registradoPor: { tipo: "trabajador", id: quien }, ...mas });
  const data = { trabajadores: [["t1", "Persona Uno"], ["t2", "Persona Dos"], ["t3", "Persona Tres"]].map(([id, nombre]) => ({ id, nombre, activo: true })), actividades: [act("a", "t1", "Riego"), act("b", "t2", "Deshierbe"), act("c", "t3", "Sacar semilla", { parcelaId: "", esBodega: true, cultivoBodega: "Ajo" }), act("d", "t2", "Sacar cintilla"), act("e", "t3", "Moler", { parcelaId: "" })] };
  const r = (f) => pregunta(f, data).texto;
  assert.equal(r("¿Quién regó ayer?"), "Ayer, martes 8:\n· Riego en El 53: Persona Uno"); assert.match(r("¿Quién deshierbó el martes?"), /^El martes 8:\n· Deshierbe en El 53: Persona Dos$/);
  assert.match(r("¿Quiénes sacaron semilla ayer?"), /· Sacar semilla en Bodega · Ajo: Persona Tres$/); assert.match(r("¿Quiénes sacaron semilla ayer?"), /^Ayer, martes 8:\n· /); assert.doesNotMatch(r("¿Quiénes sacaron semilla ayer?"), /cintilla/);
  assert.equal(r("¿Quién molió ayer?"), "Ayer, martes 8:\n· Moler (sin decir en qué parcela): Persona Tres");
  assert.match(r("¿Quién fumigó ayer?"), /no hay trabajo registrado que diga «fumigó»\. Lo registrado: [^]*Deshierbe/);
  for (const f of ["¿Quién pagó ayer?", "¿Quién compró ayer?", "¿Quién vendió ayer?", "¿Quién regó?"]) assert.notEqual(entenderPregunta(f)?.consulta, "hoy", f);
  assert.match(r("¿Quién trabajó ayer?"), /Con registro ese día: Persona Dos, Persona Tres y Persona Uno\./);
});
test("lo_de_una_cosa_sin_decir_de_cuando_trae_tambien_lo_del_ano", () => {
  const data = normalizeData({ parcelas: PARCELAS, egresos: [{ id: "e1", fecha: "2026-03-05", monto: 4000, categoria: "renta", concepto: "Renta de tierra" }, { id: "e2", fecha: "2026-12-02", monto: 300, categoria: "combustible", concepto: "Diésel" }, { id: "e3", fecha: "2026-10-02", monto: 700, categoria: "combustible", concepto: "Diésel" }], _seed_encargado: true, _seed_proveedores: true, _seed_ciclos: true, _seed_cultivos: true, _seed_siembras: true });
  const p = (f) => contestar(entenderPregunta(f), { data, hoy: HOY, pantallasDelRol: ADMIN, rol: "admin", costoDe: (per) => costoDe(data, per) });
  const renta = p("¿Cuánto pagamos de renta?"); assert.equal(renta.sinDatos, false); assert.match(renta.texto, /^En diciembre de 2026 \(al 9\) no hay ningún trabajo ni gasto que diga «renta»\.\nEn lo que va de 2026 sí: \$4,000\./);
  assert.match(p("¿Cuánto llevamos gastado en diésel?").texto, /\$300 en 1 gasto[^]*En lo que va de 2026, de «diésel»: \$1,000\./); assert.doesNotMatch(p("¿Cuánto gastamos en diésel en octubre?").texto, /En lo que va/); assert.equal(p("¿Cuánto gastamos en cohetes?").sinDatos, true);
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
  // «¿Cuándo llovió la última vez?» contestaba cuánto llevaba lloviendo en el año.
  for (const frase of ["¿Cuándo fue la última lluvia?", "¿Cuándo llovió?", "¿Hace cuánto que no llueve?"]) assert.match(decirLluvia({ hoy: HOY, frase, donde: "el rancho de ejemplo", este: { ok: true, dias: [dia("2026-07-01", 12), dia("2026-07-02", 0), dia("2026-08-01", 30.5), dia("2026-08-02", 0.05)] }, pasado: { ok: true, dias: [dia("2025-07-01", 60)] } }).texto, /^La última lluvia en el rancho de ejemplo fue el sábado 1 de agosto de 2026 \(hace 130 días\): 30\.5 mm\. El archivo del clima llega al \d+ \w+ 2026\.\n/, frase);
  assert.equal(entenderPregunta("¿Hace cuánto que no llueve?").consulta, "lluvia"); assert.equal(entenderPregunta("¿Cuánto frijol cosechamos?").consulta, "rendimiento"); assert.equal(entenderPregunta("¿Cuántos kilos de chile cosechamos?").consulta, "rendimiento");
  assert.equal(periodosDeLluvia("2026-01-03"), null);
  // De unas fechas («en noviembre»), ésas y las mismas de un año antes; y lo que el archivo todavía no trae, se dice (25 dic: contestaba lo de todo el año).
  const nov = periodosDeLluvia(HOY, "¿Cuánto llovió en noviembre?"); assert.deepEqual([nov.este, nov.pasado], [{ desde: "2026-11-01", hasta: "2026-11-30" }, { desde: "2025-11-01", hasta: "2025-11-30" }]);
  assert.equal(decirLluvia({ hoy: HOY, frase: "¿Cuánto llovió en noviembre?", donde: "el rancho de ejemplo", este: { ok: true, dias: [dia("2026-11-03", 12)] }, pasado: { ok: true, dias: [] } }).texto.split("\n").slice(0, 3).join("\n"), "En noviembre de 2026, en el rancho de ejemplo: 12 mm en 1 día con lluvia.\nEn las mismas fechas de 2025: el archivo no trae datos.\nEs una estimación por modelo para ese punto (archivo histórico de Open-Meteo), no un pluviómetro del rancho.");
  assert.match(decirLluvia({ hoy: HOY, frase: "¿Cuánto llovió esta semana?" }).texto, /^El archivo del clima va unos días atrás: todavía no trae lo de esta semana/); assert.deepEqual(periodosDeLluvia(HOY, "Compárame la lluvia de este año contra la del año pasado").este, p.este);
  // «¿Va a llover?» es el pronóstico, no lo que ya llovió.
  for (const f of ["¿Va a llover?", "¿Cómo está el clima?", "¿Cómo va a estar el clima?", "¿Va a llover el sábado?", "¿Cuál es el pronóstico?"]) { const c = contestar(entenderPregunta(f), { data: {}, hoy: HOY, pantallasDelRol: AGRONOMO, costoDe: costoVacio }); assert.equal(c.pide, undefined, f); assert.match(c.texto, /^El clima de hoy y de los días que vienen está en el inicio/, f); }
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

// «¿Quién nos debe?» empezaba por lo que debe el rancho, y de lo prestado decía a cuántos, no a quién.
test("quien_nos_debe_dice_quien_y_cuanto_debemos_dice_solo_lo_nuestro", () => {
  const data = { creditos: [{ id: "c1", proveedor: "Acreedor inventado", concepto: "x", monto: 700, fecha: "2026-12-01", vencimiento: "2026-12-20", abonos: [] }], trabajadores: [{ id: "t1", nombre: "Persona Uno" }, { id: "t2", nombre: "Persona Dos" }],
    prestamos: [{ id: "q1", trabajadorId: "t1", monto: 1000, abonado: 300, estado: "activo" }, { id: "q2", trabajadorId: "t2", monto: 900, estado: "activo" }] }, con = { pantallasDelRol: [...ADMIN, "nomina"] };
  const nos = pregunta("¿Quién nos debe?", data, con).texto; assert.match(nos, /^Por cobrar: nada pendiente/); assert.match(nos, /Prestado al personal: \$1,600 a 2 personas \(Persona Dos \$900, Persona Uno \$700\)\./); assert.doesNotMatch(nos, /Por pagar|Acreedor/);
  const debemos = pregunta("¿Cuánto debemos?", data, con).texto; assert.match(debemos, /^Por pagar: \$700 en 1 deuda\./); assert.doesNotMatch(debemos, /Por cobrar|Prestado/);
  const las2 = pregunta("Dime las cuentas por cobrar y por pagar", data, con).texto; assert.match(las2, /Por pagar: \$700[^]*Por cobrar: nada pendiente[^]*Prestado al personal/);
});
// LA BODEGA (24 dic): «ventas de la bodega de noviembre» contestaba lo que la bodega le tomó al rancho, no lo que vendió; y «¿cuánto nos debe la bodega?», que nada.
const deLaBodega = (saldo) => [nuevoEvento({ tipo: "bod_mes_excel", cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U", rol: "admin" }, azar: 0.1, datos: { mes: "2026-11", hasta: "2026-11-30", dias: [{ dia: 12, fecha: "2026-11-12", ventas: 5000, transferencia: 0, ranchoCompra: 1200 }, { dia: 13, fecha: "2026-11-13", ventas: 3000, transferencia: 0 }] } }),
  ...(saldo == null ? [] : [nuevoEvento({ tipo: T_SALDO_RANCHO, cuando: "2026-12-02T18:00:00Z", fecha: "2026-12-02", quien: { id: "u", nombre: "U", rol: "admin" }, azar: 0.2, datos: { saldo, corte: "2026-12-01" } })])];
test("las_ventas_de_la_bodega_son_lo_que_ella_vendio_no_lo_que_le_tomo_al_rancho", () => {
  const con = { pantallasDelRol: [...ADMIN, "pos", "caja-bodega"], rol: "admin" }, data = { eventos: deLaBodega(), conLaBodega: { hay: true, vendido: [{ id: "x", fecha: "2026-11-12", monto: 1200 }], entrego: [], presto: [] } };
  for (const f of ["¿Cuánto vendió la bodega en noviembre?", "ventas de la bodega de noviembre", "¿Cuánto se vendió en la bodega en noviembre?"]) { const r = pregunta(f, data, con); assert.equal(r.consulta, "bodega", f); assert.match(r.texto, /^En noviembre de 2026 la bodega vendió \$8,000 en 2 días\./, f); assert.match(r.texto, /le tomó al rancho: \$1,200/); }
  const hoy = pregunta("¿Cuánto se vendió hoy en la bodega?", data, con); assert.equal(hoy.sinDatos, true); assert.match(hoy.texto, /^No hay ventas de la bodega registradas hoy\. Lo último que hay es del 13 nov 2026\./);
  assert.equal(pregunta("ventas de la bodega", data, { pantallasDelRol: ["contabilidad"], rol: "admin" }).clase, "sin_permiso");
  assert.match(pregunta("ventas de la bodega", {}, { pantallasDelRol: ["caja-bodega"], rol: "finanzas" }).texto, /ese dato no le llega a tu perfil/); assert.equal(entenderPregunta("¿Cuánto gastamos en la bodega?").consulta, "gasto");
});
test("lo_que_se_deben_la_bodega_y_el_rancho_sale_de_su_cuenta", () => {
  const con = { pantallasDelRol: [...ADMIN, "pos"], rol: "admin" }, de = (f, saldo) => pregunta(f, { eventos: deLaBodega(saldo) }, con);
  assert.match(de("¿Cuánto nos debe la bodega?", 900).texto, /^La bodega le debe al rancho \$900\./); assert.match(de("¿Cuánto nos debe la bodega?", -700).texto, /^La bodega no le debe nada al rancho: es al revés, el rancho tiene \$700 que son de la bodega\./);
  assert.match(de("¿Cuánto le debemos a la bodega?", -700).texto, /^El rancho tiene \$700 que son de la bodega\./); assert.match(de("cuánto le debemos al rancho", 900).texto, /^La bodega le debe al rancho \$900\./); assert.match(de("¿Cuánto nos debe la bodega?", 0).texto, /^Están a mano/);
  assert.match(de("¿Cuánto nos debe la bodega?", 900).texto, /1 dic 2026/, "dice de cuándo es el saldo con que empezó"); assert.equal(de("¿Cuánto nos debe la bodega?", 900).irA, "pos"); assert.match(de("¿Cuánto nos debe la bodega?").texto, /^No hay nada registrado/);
});
test("a_quien_se_le_vendio_dice_a_quien_y_la_cosecha_es_lo_que_se_hace_al_cosechar", () => {
  const eventos = [nuevaSalida({ datos: { cultivo: "Chile", parcelaId: "p53", cliente: "Comprador inventado", pesadas: [{ bruto: 3000, tara: 1000, ticket: "x" }], categorias: [{ categoria: "Primera", kg: 2000, precioKg: 10 }] }, quien: { id: "u", nombre: "U", rol: "admin" }, cuando: "2026-11-12T18:00:00Z", fecha: "2026-11-12", azar: 0.3 }).evento].filter(Boolean);
  const data = normalizeData({ parcelas: PARCELAS, eventos, actividades: [{ id: "a1", fecha: "2026-10-02", parcelaId: "p53", tipo: "Corte", cultivo: "Chile", registradoPor: { tipo: "externo", id: "x" }, costoMO: 700, costoTotal: 700 }, { id: "a2", fecha: "2026-09-02", parcelaId: "p53", tipo: "Deshierbe", cultivo: "Chile", registradoPor: { tipo: "externo", id: "x" }, costoMO: 90, costoTotal: 90 }], siembras: [{ id: "s", parcelaId: "p53", cultivoNombre: "Chile", fechaSiembra: "2026-04-01", fechaCosechaReal: "2026-11-30" }], _seed_encargado: true, _seed_proveedores: true, _seed_ciclos: true, _seed_cultivos: true, _seed_siembras: true });
  const p = (f) => contestar(entenderPregunta(f), { data, hoy: HOY, pantallasDelRol: ADMIN, rol: "admin", costoDe: (per) => costoDe(data, per) }).texto;
  for (const f of ["¿Quién nos compró chile?", "¿Quién nos ha comprado chile?", "¿Quiénes nos compraron chile?"]) assert.equal(p(f), p("¿A quién le vendimos chile?"), f);   // 25 dic: preguntado así no la sabía
  assert.match(p("¿A quién le vendimos chile?"), /Comprador inventado \$20,000/); assert.doesNotMatch(p("¿A quién le vendimos chile?"), /«quién»/); assert.match(p("¿A quién le vendimos en noviembre?"), /Comprador inventado \$20,000/);
  for (const f of ["¿Cuánto nos ha comprado Comprador inventado?", "¿Cuánto nos compró Comprador inventado?"]) assert.equal(p(f), p("¿Cuánto le hemos vendido a Comprador inventado?"), f); assert.match(p("¿Cuánto nos ha comprado Comprador inventado?"), /\$20,000/);
  const c = p("¿Cuánto costó la cosecha del chile?"); assert.match(c, /Cosecha \(Corte\): \$700/); assert.doesNotMatch(c, /ningún trabajo ni gasto/);
});
test("como_va_una_parcela_y_cuanto_llevamos_de_un_trabajo_se_entienden_sin_articulo", () => {
  assert.equal(entenderPregunta("¿Cómo va Rancho 4?").consulta, "resultado"); assert.equal(entenderPregunta("como va el 53").consulta, "resultado"); assert.equal(entenderPregunta("¿Cómo va todo?").consulta, null); assert.equal(entenderPregunta("¿Cuánto llevamos de deshierbe?").consulta, "gasto"); assert.equal(entenderPregunta("¿Cuánto pagamos de renta?").consulta, "gasto");
  assert.equal(entenderPregunta("¿Cuánto le pagamos a la gente?").consulta, "pagado"); assert.equal(entenderPregunta("¿Cuánto pagamos de sueldos?").consulta, "pagado"); assert.equal(entenderPregunta("¿Cuánto pagamos de raya en noviembre?").consulta, "pagado");
});
test("lo_que_se_le_debe_a_la_misma_persona_se_dice_una_vez_y_sumado", () => {
  const cr = (id, monto, mas = {}) => ({ id, proveedor: "Acreedor inventado", concepto: "Semilla", monto, fecha: "2026-10-01", formaPago: "cosecha", abonos: [], ...mas });
  const r = pregunta("¿Cuánto debemos?", { creditos: [cr("a", 150), cr("b", 150), cr("c", 100), cr("d", 50, { proveedor: "Otro acreedor" })] }).texto;
  assert.match(r, /Por pagar: \$450 en 4 deudas\./); assert.match(r, /Se pagan con cosecha: \$450 \(Acreedor inventado \$400, Otro acreedor \$50\)/);
});
test("del_mes_que_viene_solo_se_dice_que_no_hay_nada_si_se_pregunto_por_el", () => {
  const data = { creditos: [{ id: "c1", proveedor: "Acreedor inventado", concepto: "x", monto: 700, fecha: "2026-12-01", vencimiento: "2026-12-20", abonos: [] }] };
  assert.doesNotMatch(pregunta("¿Cuánto debemos?", data).texto, /enero de 2027/); assert.match(pregunta("¿Cuánto debemos del próximo mes?", data).texto, /Vencen en enero de 2027: ninguna con esa fecha/); assert.match(pregunta("cuentas por pagar del mes que viene", data).texto, /Vencen en enero de 2027: ninguna/);
});

// ─── De qué se pregunta (24 dic): una parcela, un cultivo u otra cosa. «¿Cuánto llevamos gastado en Rancho 4?» contestaba lo de todo el rancho ───────
const RANCHO = {
  parcelas: [{ id: "p53", nombre: "El 53", hectareas: 10 }, { id: "p4", nombre: "Rancho 4", hectareas: 5 }],
  cultivos: [{ id: "c1", nombre: "Chile mirasol" }, { id: "c2", nombre: "Ajo" }, { id: "c3", nombre: "Frijol" }],
  siembras: [{ id: "s1", parcelaId: "p53", cultivoNombre: "Chile mirasol", fechaSiembra: "2026-04-10", fechaCosechaReal: "2026-11-30", estado: "cosechada", superficie: 10 }, { id: "s2", parcelaId: "p4", cultivoNombre: "Ajo", fechaSiembra: "2026-10-01", fechaCosechaEstimada: "2027-05-30", estado: "activa", superficie: 5 }],
  actividades: [{ id: "a1", fecha: "2026-06-10", parcelaId: "p53", tipo: "Deshierbe", costoMO: 3000, costoInsumos: 0, costoMaq: 0, costoTotal: 3000 }, { id: "a2", fecha: "2026-12-03", parcelaId: "p4", tipo: "Riego", costoMO: 700, costoInsumos: 0, costoMaq: 0, costoTotal: 700 }],
  ingresos: [{ id: "g1", fecha: "2026-11-10", monto: 9000, categoria: "venta_cosecha", concepto: "Chile", cultivo: "Chile mirasol", parcelaId: "p53" }, { id: "g2", fecha: "2026-06-20", monto: 50000, categoria: "venta_cosecha", concepto: "Ajo", cultivo: "Ajo", parcelaId: "p4" }, { id: "g3", fecha: "2026-12-02", monto: 500, categoria: "otro_ingreso", concepto: "Chatarra" }],
  egresos: [{ id: "e1", fecha: "2026-12-04", monto: 4000, categoria: "combustible", concepto: "Diésel de la bomba" }, { id: "e2", fecha: "2026-11-04", monto: 900, categoria: "servicios", concepto: "Luz" }],
};
const deRancho = (f, extra = {}) => pregunta(f, RANCHO, { costoDe: (per) => costoDe(RANCHO, per), ...extra });
const TODO = /\$8,600|\$59,500|\$4,700/;   // lo de todo el rancho: nunca como respuesta de una cosa

test("lo_que_se_pregunta_de_una_parcela_se_contesta_de_esa_parcela_y_no_de_todo_el_rancho", () => {
  const g = deRancho("¿Cuánto llevamos gastado en El 53?").texto; assert.match(g, /^En lo que va de 2026, en El 53 van \$3,000/); assert.match(g, /Deshierbe \$3,000/); assert.doesNotMatch(g, TODO); assert.doesNotMatch(g, /Rancho 4/);
  assert.match(deRancho("¿Cuánto gastamos en Rancho 4 este mes?").texto, /^En diciembre de 2026 \(al 9\), en Rancho 4 van \$700/);
  assert.match(deRancho("¿Cuánto vendimos en El 53 este año?").texto, /en El 53 van \$9,000/);
  const r = deRancho("¿Cuánto ganamos en El 53?").texto; assert.match(r, /en El 53[^]*Se vendió \$9,000[^]*Costó \$3,000[^]*A favor: \$6,000/); assert.doesNotMatch(r, TODO);
  const nada = deRancho("¿Cuánto gastamos en El 53 este mes?"); assert.equal(nada.sinDatos, true); assert.match(nada.texto, /^No hay ningún costo registrado en diciembre de 2026 \(al 9\) en El 53\./);
});
test("lo_que_se_pregunta_de_un_cultivo_se_contesta_por_su_ciclo", () => {
  const g = deRancho("¿Cuánto nos ha costado el chile?").texto; assert.match(g, /Chile 2026[^]*\$3,000 de costo directo/); assert.doesNotMatch(g, TODO); assert.match(g, /indirecto/);
  assert.match(deRancho("¿Cuánto vendimos de chiles?").texto, /Chile 2026[^]*\$9,000/); assert.doesNotMatch(deRancho("¿Cuánto vendimos de chiles?").texto, /\$50,000|\$59,500/);
  assert.match(deRancho("¿Cuánto ganamos con el chile?").texto, /Chile 2026[^]*Se vendió \$9,000[^]*Costó \$3,000[^]*A favor: \$6,000/); assert.match(deRancho("¿Cómo vamos con el chile?").texto, /Chile 2026[^]*A favor: \$6,000/);
  // El ajo tiene dos ciclos: el que ya se vendió y el que va. Cada uno por su lado, el más nuevo primero, y al que apenas va no se le dice que pierde.
  const ajo = deRancho("¿Cómo vamos con el ajo?").texto; assert.match(ajo, /Ajo 2026-2027[^]*Ajo 2025-2026/); assert.match(ajo, /Ajo 2026-2027[^]*no tiene ventas a su nombre/); assert.doesNotMatch(ajo, /En contra/);
  assert.match(deRancho("¿Cuánto gastamos en ajo este mes?").texto, /^En diciembre de 2026 \(al 9\), en Ajo van \$700/);
  const f = deRancho("¿Cuánto vendimos de frijol?"); assert.equal(f.sinDatos, true); assert.match(f.texto, /Frijol/); assert.doesNotMatch(f.texto, TODO);
  assert.match(deRancho("¿Cuánto gastamos de ajo en Rancho 4 este mes?").texto, /en Ajo en Rancho 4 van \$700/);
});
test("lo_de_otra_cosa_se_busca_en_lo_capturado_y_si_no_se_sabe_separar_se_dice", () => {
  const d = deRancho("¿Cuánto gastamos en diesel este mes?").texto; assert.match(d, /«diesel»[^]*\$4,000 en 1 gasto/); assert.match(d, /Todo el rancho[^]*\$4,700/);
  assert.match(deRancho("¿Cuánto nos ha costado la luz este mes?").texto, /no hay ningún trabajo ni gasto que diga «luz»/); assert.match(deRancho("¿Cuánto vendimos de chatarra?").texto, /«chatarra»[^]*\$500 en 1 venta/);
  assert.match(deRancho("¿Cuánto gastamos en mano de obra este mes?").texto, /Nómina y mano de obra en parcelas y bodega: \$700/); assert.match(deRancho("¿Cuánto gastamos en la raya este mes?").texto, /Nómina y mano de obra[^]*\$700/);
  // Lo que no pregunta por nada en particular sigue siendo de todo el rancho.
  for (const f of ["¿Cuánto llevo gastado este mes y en qué?", "¿Cuánto llevamos gastado en total en lo que va del mes?", "¿Cuánto se ha gastado en el rancho?", "¿Cuánto llevamos gastado en diciembre?", "¿Cuánto hemos gastado hasta la fecha?"]) assert.match(deRancho(f).texto, /^En diciembre de 2026 \(al 9\) el rancho lleva \$4,700/, f);
});
test("los_kilos_de_un_cultivo_no_se_contestan_con_los_de_otro", () => {
  const sale = nuevaSalida({ datos: { cultivo: "Chile mirasol", parcelaId: "p53", cliente: "Cliente de prueba", pesadas: [{ bruto: 3000, tara: 1000 }], categorias: [] }, quien: { id: "u1", nombre: "Persona de prueba" }, cuando: "2026-11-05T18:00:00Z", fecha: "2026-11-05", id: "sal-1" }).evento, data = { ...RANCHO, eventos: [sale] };
  assert.match(pregunta("¿Cuántos kilos de chile salieron?", data).texto, /2,000 kg/); const f = pregunta("¿Cuánto rindió el frijol?", data); assert.equal(f.sinDatos, true); assert.match(f.texto, /de Frijol/); assert.doesNotMatch(f.texto, /2,000/);
});
test("lo_que_se_le_debe_a_alguien_por_su_nombre_es_solo_lo_de_el", () => {
  const creditos = [{ id: "k1", proveedor: "Fertilizantes del Norte", monto: 10000, abonado: 0, fecha: "2026-11-01", vencimiento: "2027-01-15" }, { id: "k2", proveedor: "Semillas Inventadas", monto: 7000, abonado: 0, fecha: "2026-11-01", vencimiento: "2027-01-20" }];
  const r = pregunta("¿Cuánto le debemos a Fertilizantes del Norte?", { creditos }).texto; assert.match(r, /Fertilizantes del Norte[^]*\$10,000/); assert.doesNotMatch(r, /\$17,000|\$7,000/); assert.match(pregunta("¿Cuánto debemos?", { creditos }).texto, /\$17,000/);
});
test("lo_que_falta_por_pagar_esta_semana_trae_a_la_gente_a_quien_puede_verlo", () => {
  const porPagarDeLaSemana = () => [{ de: "raya", concepto: "Raya de la semana (estimada con los sueldos)", monto: "12500" }, { de: "luz", concepto: "Luz de los pozos", monto: "" }, { de: "deuda", concepto: "Una deuda", monto: "900" }];
  const r = pregunta("¿Cuánto falta por pagar esta semana?", {}, { pantallasDelRol: [...ADMIN, "nomina"], porPagarDeLaSemana }).texto; assert.match(r, /Raya de la semana \(estimada con los sueldos\): \$12,500/); assert.doesNotMatch(r, /Luz de los pozos|Una deuda/);
  assert.doesNotMatch(pregunta("¿Cuánto falta por pagar esta semana?", {}, { porPagarDeLaSemana }).texto, /12,500/);
});
test("de_enero_a_marzo_y_los_ultimos_tres_meses_no_se_contestan_con_un_solo_mes", () => {
  const p = (f, hoy = HOY) => { const x = periodoDicho(f, hoy); return [x.desde, x.hasta, x.dice]; };
  assert.deepEqual(p("¿cuánto gastamos de enero a marzo?"), ["2026-01-01", "2026-03-31", "de enero a marzo de 2026"]); assert.deepEqual(p("¿cuánto gastamos entre noviembre y diciembre?"), ["2026-11-01", HOY, "de noviembre a diciembre de 2026 (al 9)"]);
  assert.deepEqual(p("¿cuánto gastamos de noviembre a enero?", "2027-02-10"), ["2026-11-01", "2027-01-31", "de noviembre de 2026 a enero de 2027"]);
  assert.deepEqual(p("¿cuánto gastamos en los últimos 15 días?").slice(0, 2), ["2026-11-25", HOY]); assert.deepEqual(p("¿cuánto gastamos en los últimos tres meses?").slice(0, 2), ["2026-09-10", HOY]);
  assert.match(pregunta("¿Cuánto gastamos ayer?").texto, /ayer, martes 8\.$/); assert.match(pregunta("¿Cuánto gastamos ayer?", {}, { costoDe: costoLleno }).texto, /^Ayer, martes 8, fueron/);
});
test("lo_vendido_que_no_dice_de_que_cultivo_se_dice_y_de_donde_es", () => {
  const data = { ...RANCHO, ingresosContables: [...RANCHO.ingresos, { id: "bodega-libro:2026-11-12:compra", _de: "bodega", fecha: "2026-11-12", monto: 8000, categoria: "venta_bodega", concepto: "Producto del rancho que compró la bodega (de su libro)", cultivo: "" }] };
  const con = (f) => pregunta(f, data, { costoDe: (per) => costoDe(data, per) }).texto;
  assert.match(con("¿Cómo vamos con el ajo?"), /Aparte hay \$8,500 vendidos que no dicen de qué cultivo; de eso, \$8,000 es lo que tomó la bodega\./); assert.match(con("¿Cuánto vendimos de frijol?"), /\$8,500/); assert.doesNotMatch(con("¿Cuánto vendimos en El 53 este año?"), /Aparte/);
});
test("lo_que_costo_el_riego_no_se_contesta_con_cuando_se_rego_y_lo_de_por_hectarea_de_un_cultivo_es_de_ese_cultivo", () => {
  assert.equal(entenderPregunta("¿Cuánto nos ha costado el riego de Rancho 4?").consulta, "gasto"); assert.match(deRancho("¿Cuánto nos ha costado el riego de Rancho 4?").texto, /«riego»[^]*\$700 en 1 registro/); assert.equal(entenderPregunta("¿Cuándo fue el último riego de Rancho 4?").consulta, "riego");
  assert.equal(entenderPregunta("¿Cuánto hemos gastado en aplicaciones y en qué?").consulta, "gasto");
  const h = deRancho("¿Cuánto llevamos gastado por hectárea en el chile?").texto; assert.match(h, /Chile 2026: \$3,000 en 10 ha = \$300 por hectárea/); assert.doesNotMatch(h, /Rancho 4/);
});
test("de_una_parcela_se_dice_lo_indirecto_que_todavia_no_se_reparte", () => {
  const r = pregunta("¿Cuánto llevamos gastado en El 53?", RANCHO, { costoDe: (per) => ({ ...costoDe(RANCHO, per), pendiente: 1200 }) }).texto; assert.match(r, /\$1,200 de costos indirectos del rancho sin repartir/);
});
test("cuanto_debe_alguien_se_contesta_de_el_y_si_no_debe_nada_se_dice", () => {
  const data = { trabajadores: [{ id: "t1", nombre: "Persona Inventada" }], prestamos: [{ id: "q1", trabajadorId: "t1", monto: 1000, abonado: 300, estado: "activo" }] }, con = { pantallasDelRol: [...ADMIN, "nomina"] };
  assert.equal(pregunta("¿Cuánto debe Persona Inventada?", data, con).texto, "Persona Inventada debe $700 de lo que se le prestó."); assert.match(pregunta("¿Cuánto debe Fulano?", data, con).texto, /^A nombre de «Fulano» no hay nada registrado\./); assert.doesNotMatch(pregunta("¿Cuánto nos debe la gente?", data, con).texto, /A nombre de/);
});
// «¿Cuánto debe Fulano?» de quien trabaja aquí y no debe nada: contestaba que a su nombre no había nada y luego todo lo que se le debe a los proveedores.
test("quien_trabaja_aqui_y_no_debe_nada_se_dice_sin_decir_lo_de_otros", () => {
  const data = { trabajadores: [{ id: "t1", nombre: "Persona Inventada" }, { id: "t2", nombre: "Ramiro" }], prestamos: [{ id: "q1", trabajadorId: "t1", monto: 1000, abonado: 300, estado: "activo" }], creditos: [{ id: "k1", proveedor: "Semillas Uno", concepto: "Semilla", monto: 5000, abonos: [] }] }, con = { pantallasDelRol: [...ADMIN, "nomina"] };
  for (const f of ["¿Cuánto debe Ramiro?", "¿Ramiro debe algo?", "¿Cuánto nos debe Ramiro?"]) assert.equal(pregunta(f, data, con).texto, "Ramiro no debe nada: no tiene ningún préstamo pendiente.", f);
  const r = pregunta("¿Cuánto debe Fulano?", data, con).texto; assert.match(r, /^A nombre de «Fulano» no hay nada registrado\. Lo que sí hay:\n/); assert.match(r, /Persona Inventada \$700/); assert.doesNotMatch(r, /Semillas Uno|5,000/, "lo que se le debe a los proveedores no es lo que debe Fulano");
  assert.match(pregunta("¿Cuánto le debemos a Fulano?", data, con).texto, /Por pagar: \$5,000 en 1 deuda/);
  // Quien no ve los pagos al personal no se entera de quién debe ni de quién no.
  assert.doesNotMatch(pregunta("¿Cuánto debe Ramiro?", data, { pantallasDelRol: ADMIN.filter(p => p !== "nomina") }).texto, /préstamo/);
});
test("una_parcela_dicha_a_medias_pregunta_cual_y_el_rancho_a_secas_es_todo_el_rancho", () => {
  const parcelas = [{ id: "n1", nombre: "Naranjo 1" }, { id: "n2", nombre: "Naranjo 2" }, { id: "j1", nombre: "Don José 1" }, { id: "j2", nombre: "Don José 2" }, { id: "g1", nombre: "Güero 1" }, { id: "p1", nombre: "Rancho 1" }, { id: "p4", nombre: "Rancho 4" }, { id: "p53", nombre: "El 53" }];
  assert.deepEqual(parcelaDicha("¿Cuánto llevamos gastado en Naranjo?", parcelas), { varias: ["Naranjo 1", "Naranjo 2"] }); assert.deepEqual(parcelaDicha("¿cuándo regamos en don jose?", parcelas), { varias: ["Don José 1", "Don José 2"] }); assert.equal(parcelaDicha("¿cuándo regamos el Güero?", parcelas).parcela.id, "g1");
  assert.equal(parcelaDicha("¿cuándo regamos Don José 2?", parcelas).parcela.id, "j2"); assert.deepEqual(parcelaDicha("¿Cuánto se ha gastado en el rancho?", parcelas), {}); assert.deepEqual(parcelaDicha("¿cuándo regamos?", parcelas), {});
  assert.match(pregunta("¿Cuánto llevamos gastado en Naranjo?", { parcelas }).texto, /^¿De cuál: Naranjo 1 o Naranjo 2\?/);
});
test("como_va_el_chile_y_cuanto_nos_dejo_se_entienden_y_como_va_la_siembra_no_se_contesta_con_todo_el_rancho", () => {
  for (const f of ["¿Cómo va el chile?", "¿Cuánto nos ha dejado el chile?", "¿Cuánto dejó el chile?"]) assert.match(deRancho(f).texto, /Chile 2026[^]*A favor: \$6,000/, f);
  assert.match(deRancho("¿Cómo va la siembra?").texto, /Lo de «siembra» no lo sé separar/); assert.equal(entenderPregunta("¿Cómo va el riego?").consulta, "riego"); assert.equal(entenderPregunta("¿Cómo va el día?").consulta, null); assert.match(deRancho("¿Cómo va el rancho?").texto, /En lo que va de 2026/);
});
test("a_quien_ve_el_dinero_se_le_dice_que_tambien_puede_preguntar_de_un_cultivo_de_una_parcela_o_de_otras_fechas", () => {
  const f = "¿De qué color es el tractor?"; assert.match(pregunta(f).texto, /de un cultivo, de una parcela o de otras fechas/); assert.doesNotMatch(pregunta(f, {}, { pantallasDelRol: AGRONOMO }).texto, /cultivo, de una parcela|gast/);
});
test("cuando_se_aplico_o_se_rego_un_cultivo_se_contesta_de_ese_cultivo", () => {
  const Q = { id: "u1", nombre: "Persona de prueba" }, ev = (r) => r.evento, riego = (parcelaId, fecha) => ev(nuevoRiego({ parcelaId, pozoId: pozo.id, horas: 5, quien: Q, cuando: `${fecha}T18:00:00Z`, fecha })), pozo = ev(fichaDePozo({ nombre: "Pozo de prueba", parcelaIds: ["p53", "p4"], lps: 10, lpsDe: "aforo", quien: Q, cuando: "2026-04-01T18:00:00Z", fecha: "2026-04-01" }));
  const data = { ...RANCHO, eventos: [pozo, riego("p53", "2026-11-20"), riego("p4", "2026-12-05")], aplicaciones: [{ id: "a1", fecha: "2026-11-02", parcelaId: "p53", cultivo: "Chile mirasol", tipo: "Fumigación", productos: [] }, { id: "a3", fecha: "2026-12-08", parcelaId: "p4", cultivo: "Ajo", tipo: "Herbicida", productos: [] }] };
  const a = pregunta("¿Cuándo aplicamos en el chile?", data).texto; assert.match(a, /^En Chile, la última aplicación registrada fue el lunes 2 de noviembre/); assert.doesNotMatch(a, /Rancho 4/); assert.match(pregunta("¿Cuándo aplicamos en el frijol?", data).texto, /No hay ninguna aplicación registrada en Frijol\./);
  const r = pregunta("¿Cuándo regamos el ajo?", data).texto; assert.match(r, /Rancho 4: el sábado 5 de diciembre/); assert.doesNotMatch(r, /El 53/); assert.match(pregunta("¿Cuándo regamos el frijol?", data).texto, /Ninguna parcela tiene Frijol sembrado hoy/);
  // Con lo que se aplicó pasa igual: fumigar en la raya no dice el producto, pero contestar que nunca se aplicó no es verdad (25 dic).
  const fumigar = { id: "f1", fecha: "2026-12-07", parcelaId: "p53", tipo: "Fumigar", costoMO: 1, costoTotal: 1 }, conTrabajo = { ...data, actividades: [fumigar, { ...fumigar, id: "f2", fecha: "2026-10-01", parcelaId: "p4", tipo: "Fertilización" }] };
  assert.match(pregunta("¿Cuándo aplicamos en El 53?", conTrabajo).texto, /^En El 53, la última aplicación registrada fue el lunes 2 de noviembre[^]*\nDespués, en el trabajo registrado: Fumigar, el lunes 7 de diciembre \(hace 2 días\), sin decir con qué producto\.$/);
  assert.match(pregunta("¿Cuándo fumigamos en El 53?", { ...conTrabajo, aplicaciones: [] }).texto, /^No hay ninguna aplicación registrada con su producto en El 53\. En el trabajo registrado, lo último fue Fumigar, el lunes 7 de diciembre/);
  assert.doesNotMatch(pregunta("¿Cuándo aplicamos en Rancho 4?", conTrabajo).texto, /trabajo registrado/, "si lo anotado es más nuevo, basta"); assert.match(pregunta("¿Cuándo fertilizamos El 53?", { ...conTrabajo, aplicaciones: [] }).texto, /^No hay ninguna aplicación registrada en El 53\.$/, "fumigar no es fertilizar");
  assert.match(pregunta("¿Cuándo aplicamos en el chile?", { ...conTrabajo, aplicaciones: [], actividades: [{ ...fumigar, id: "f3", fecha: "2026-11-07" }, { ...fumigar, id: "f4", fecha: "2026-11-10", tipo: "Deshierbe" }] }).texto, /en Chile\. En el trabajo registrado, lo último fue Fumigar, el sábado 7 de noviembre \(hace 32 días\), El 53, sin decir/);
  // Sin nada anotado en Riego, el trabajo de regar dice cuándo fue (25 dic: contestaba «no hay ningún riego registrado» con un año de riegos en la raya).
  assert.match(deRancho("¿Cuándo regamos Rancho 4?").texto, /^Rancho 4: el jueves 3 de diciembre \(hace 6 días\), por el trabajo registrado: sin horas de bomba\.$/);
  const todas = deRancho("¿Cuándo fue el último riego?").texto; assert.match(todas, /· Rancho 4: el jueves 3 de diciembre/); assert.match(todas, /Otra parcela no tiene nada sembrado\./);
  assert.match(pregunta("¿Cuándo fue el último riego?", { ...RANCHO, siembras: [...RANCHO.siembras, { id: "s9", parcelaId: "p53", cultivoNombre: "Frijol", fechaSiembra: "2026-12-01", estado: "activa" }] }).texto, /Sin ningún riego registrado: 1 parcela\./);
  assert.equal(pregunta("¿Cuándo fue el último riego?", { ...RANCHO, actividades: [] }).texto, "No hay ningún riego registrado todavía.");
  // Y si después se regó sin decir en qué parcela, se dice: puede ser ésa.
  const sinLugar = { ...RANCHO, actividades: [...RANCHO.actividades, { id: "a9", fecha: "2026-12-07", tipo: "Riego", costoMO: 700, costoTotal: 700 }] };
  assert.match(pregunta("¿Cuándo regamos Rancho 4?", sinLugar).texto, /\nDespués hay 1 día de riego que no dice en qué parcela \(el 7 dic 2026\): pudo ser ahí\.$/); assert.match(pregunta("¿Cuándo fue el último riego?", sinLugar).texto, /1 día de riego de los últimos dos meses no dice en qué parcela/);
});
// «¿Cuánto le pagamos a la gente?» sale del flujo de efectivo: el dinero que de verdad salió, con sus nombres de Finanzas.
test("lo_que_se_le_pago_a_la_gente_sale_del_flujo_y_no_se_confunde_con_lo_que_falta", () => {
  const pago = (id, fecha, monto, tipo = "pago_personal") => nuevoEvento({ id, tipo, cuando: `${fecha}T18:00:00Z`, fecha, quien: { id: "u1", nombre: "Persona de prueba" }, azar: 0.5, datos: { a: { tipo: "trabajador", id: "t1", nombre: "Persona Uno" }, trabajadorId: "t1", desde: fecha, hasta: fecha, monto, medio: "efectivo" } });
  const eventos = [pago("a", "2026-12-04", 3500), pago("b", "2026-12-05", 1500), pago("c", "2026-12-08", 700)], con = { pantallasDelRol: [...ADMIN, "nomina"] }, r = (f) => pregunta(f, { eventos }, con).texto;
  assert.match(r("¿Cuánto le pagamos a la gente la semana pasada?"), /^La semana pasada \(del lunes 30 al domingo 6\) se le pagaron \$5,000 a la gente:\n· Nómina \(Pagos al personal\): \$5,000/); assert.match(r("¿Cuánto fue la raya de esta semana?"), /\$700/);
  assert.match(r("¿Cuánto pagamos de sueldos en noviembre?"), /^No hay ningún pago a la gente registrado en noviembre de 2026\./); assert.equal(r("¿Cuánto falta por pagarle a la gente?"), "A la gente no se le debe nada, de lo registrado.", "lo de los proveedores no es de la gente"); assert.match(r("¿Cuánto le pagamos a Fulanito esta semana?"), /^No hay ningún pago a nombre de «Fulanito»\.[^]*Mano de obra/);
  assert.equal(pregunta("¿Cuánto le pagamos a la gente?", { eventos }).clase, "sin_permiso"); assert.equal(entenderPregunta("Le pagamos a Juan 500"), null);
});
test("lo_que_se_le_pago_a_una_persona_o_a_las_cuadrillas_tambien_se_contesta", () => {
  const pago = (id, fecha, monto, a) => nuevoEvento({ id, tipo: "pago_personal", cuando: `${fecha}T18:00:00Z`, fecha, quien: { id: "u1", nombre: "Persona de prueba" }, azar: 0.5, datos: { a, desde: fecha, hasta: fecha, monto, medio: "efectivo" } }), uno = { tipo: "trabajador", id: "t1", nombre: "Persona Uno" }, dos = { tipo: "trabajador", id: "t2", nombre: "Beltrano Dos" }, c1 = { tipo: "cuadrilla", id: "c1", nombre: "Cuadrilla Norte" }, c2 = { tipo: "cuadrilla", id: "c2", nombre: "Cuadrilla Sur" };
  const eventos = [pago("a", "2026-12-04", 3500, uno), pago("b", "2026-12-05", 1500, dos), pago("c", "2026-12-05", 900, c1), pago("d", "2026-12-05", 100, c2), pago("e", "2026-11-05", 40, c2)], r = (f) => pregunta(f, { eventos }, { pantallasDelRol: [...ADMIN, "nomina"] }).texto;
  assert.match(r("¿Cuánto le pagamos a Beltrano la semana pasada?"), /^La semana pasada \(del lunes 30 al domingo 6\) se le pagaron \$1,500 a Beltrano Dos:/); assert.match(r("¿Cuánto le pagamos a las cuadrillas la semana pasada?"), /se les pagaron \$1,000 a las cuadrillas:\n· Cuadrilla Norte: \$900\n· Cuadrilla Sur: \$100/);
  assert.match(r("¿Cuánto le pagamos a la Norte la semana pasada?"), /\$900 a Cuadrilla Norte/); assert.match(r("¿Cuánto le pagamos a Beltrano esta semana?"), /^No hay ningún pago a Beltrano Dos registrado esta semana[^]*El último fue el 5 dic 2026\./);
});
test("lo_que_se_le_pago_a_uno_cuenta_tambien_las_rayas_y_lo_que_no_se_sabe_si_es_suyo_se_dice_aparte", () => {
  const entrega = (nombre, trabajadorId, efectivo, renglon) => ({ id: `raya-pago:d:h:${renglon}`, fecha: "2026-12-05", semana: { desde: "2026-11-30", hasta: "2026-12-05" }, nombre, trabajadorId, efectivo, abono: 0, transferencia: 0, prestado: 0, hoja: "h", renglon });
  const data = { trabajadores: [{ id: "t1", nombre: "Apodo" }, { id: "t2", nombre: "Inés" }], costoRaya: { entregas: [entrega("NOMBRE APELLIDO", "t1", 2000, 1), entrega("INES", "", 700, 2), entrega("Inés", "t2", 50, 3)] } }, r = (f) => pregunta(f, data, { pantallasDelRol: [...ADMIN, "nomina"] }).texto;
  assert.match(r("¿Cuánto le pagamos a Apodo la semana pasada?"), /se le pagaron \$2,000 a Apodo:/); const i = r("¿Cuánto le pagamos a Inés la semana pasada?"); assert.match(i, /se le pagaron \$50 a Inés:/); assert.match(i, /Aparte, la raya trae \$700 a nombre de «INES» y falta decir si es la misma persona\./);
});
test("el_numero_de_una_parcela_no_se_toma_por_un_dia", () => {
  const parcelas = [{ id: "j1", nombre: "Don José 1" }], pedido = []; const f = (q) => { pedido.length = 0; pregunta(q, { parcelas }, { costoDe: (per) => { pedido.push([per.desde, per.hasta]); return costoVacio(); } }); return pedido[0]; };
  assert.deepEqual(f("¿Cuánto gastamos en Don José 1 de enero a marzo?"), ["2026-01-01", "2026-03-31"]); assert.deepEqual(f("¿Cuánto gastamos en Don José 1 de noviembre?"), ["2026-11-01", "2026-11-30"]); assert.deepEqual(f("¿Cuánto gastamos en Don José 1 el 3 de noviembre?"), ["2026-11-03", "2026-11-03"]);
});
test("una_parcela_que_se_llama_como_un_cultivo_se_contesta_como_parcela_y_se_dice", () => {
  const data = { ...RANCHO, parcelas: [...RANCHO.parcelas, { id: "alf", nombre: "Alfalfa", hectareas: 2 }], cultivos: [...RANCHO.cultivos, { id: "c4", nombre: "Alfalfa" }] }, costo = () => ({ ...costoVacio(), renglones: [{ parcelaId: "alf", nombre: "Alfalfa", directo: 0, indirecto: 767.81, completo: 767.81 }], completo: 767.81 });
  assert.match(pregunta("¿Cuánto gastamos en Alfalfa la semana pasada?", data, { costoDe: costo }).texto, /^La semana pasada \(del lunes 30 al domingo 6\), en la parcela Alfalfa fueron \$767\.81/); assert.match(deRancho("¿Cuánto gastamos en El 53 este año?").texto, /, en El 53 van/);
});
test("lo_que_contesta_de_cada_parcela_suma_el_cierre_y_lo_de_cada_cultivo_suma_los_ciclos", () => {
  const pesos = (f) => { const r = deRancho(f), m = /\$([\d,.]*\d)/.exec(r.texto); return r.sinDatos ? 0 : Number(m[1].replace(/,/g, "")); }, S = (l) => Math.round(l.reduce((a, b) => a + b, 0) * 100) / 100;
  for (const [que, per] of [["este año", { desde: "2026-01-01", hasta: HOY }], ["este mes", { desde: "2026-12-01", hasta: HOY }], ["de mayo a julio", { desde: "2026-05-01", hasta: "2026-07-31" }]]) {
    assert.equal(S(RANCHO.parcelas.map(p => pesos(`¿Cuánto gastamos en ${p.nombre} ${que}?`))), costoDe(RANCHO, per).completo, que);
    assert.equal(S(["ajo", "chile", "frijol"].map(c => pesos(`¿Cuánto gastamos en ${c} ${que}?`))), S(RANCHO.actividades.filter(a => a.fecha >= per.desde && a.fecha <= per.hasta).map(a => a.costoTotal)), que);
  }
});
test("la_raya_de_esta_semana_que_todavia_no_se_paga_dice_cuanto_falta", () => {
  const con = { pantallasDelRol: [...ADMIN, "nomina"], porPagarDeLaSemana: () => [{ de: "raya", concepto: "Raya de la semana (estimada con los sueldos)", monto: "12500" }, { de: "luz", concepto: "Luz de los pozos", monto: "" }] };
  for (const f of ["¿Cuánto es la raya de esta semana?", "¿Cuánto es la raya de la semana?"]) { const r = pregunta(f, {}, con).texto; assert.match(r, /esta semana \(del lunes 7 al miércoles 9\)/); assert.match(r, /Falta por pagar: raya de la semana \(estimada con los sueldos\) \$12,500\./, f); }
  assert.doesNotMatch(pregunta("¿Cuánto le pagamos a la gente la semana pasada?", {}, con).texto, /12,500/);
});
test("una_deuda_que_solo_dice_su_proveedor_del_catalogo_se_dice_con_su_nombre", () => {
  const data = { proveedores: [{ id: "pr1", nombre: "Refacciones Inventadas" }], creditos: [{ id: "k1", proveedorId: "pr1", concepto: "Bomba", monto: 5000, fecha: "2026-11-01", vencimiento: "2026-12-20" }] };
  assert.match(pregunta("¿Cuánto debemos?", data).texto, /Refacciones Inventadas \$5,000/); assert.match(pregunta("¿Cuánto le debemos a Refacciones Inventadas?", data).texto, /^A Refacciones Inventadas se le debe \$5,000 en 1 deuda\./);
});

// 24 dic: «¿qué cultivo ha costado más?» y «¿cuánto ha costado todo por cultivo?» contestaban lo de todo el rancho en el mes, sin decir ninguno.
test("lo_gastado_por_cultivo_por_parcela_o_por_actividad_se_dice_uno_por_uno_y_suma_lo_de_finanzas", () => {
  for (const f of ["¿Qué cultivo ha costado más?", "¿Cuánto ha costado todo por cultivo?", "cuánto llevamos gastado por cultivo", "¿Qué cultivo sale más caro?"]) { const r = deRancho(f); assert.equal(r.consulta, "gasto", f); assert.match(r.texto, /^En lo que va de 2026, [^\n]*cada cultivo[^\n]*\n· Chile: \$3,000\n· Ajo: \$700\n· General del rancho[^\n]*: \$4,900\nEn total, \$8,600: lo mismo que en Finanzas\./, f); }
  assert.match(deRancho("¿En qué parcela hemos gastado más?").texto, /cada parcela[^\n]*\n· El 53: \$3,000\n· Rancho 4: \$700\n[^]*En total, \$8,600/); assert.match(deRancho("¿Qué actividad ha costado más?").texto, /\n· Deshierbe: \$3,000\n· Riego: \$700\n/);
  assert.match(deRancho("¿Cuánto gastamos por cultivo este mes?").texto, /^En diciembre de 2026 \(al 9\)[^\n]*\n· Ajo: \$700\n· General del rancho[^\n]*: \$4,000\nEn total, \$4,700/);
  assert.match(deRancho("¿Cuánto llevamos gastado en el chile por parcela?").texto, /en Chile[^\n]*\n· El 53: \$3,000\nEn total, \$3,000 de costo directo\./); assert.match(deRancho("¿Cuánto llevamos gastado por hectárea en cada parcela?").texto, /por hectárea/);
});
test("primero_las_parcelas_y_los_cultivos_y_despues_la_bodega_y_lo_que_no_lo_dice", () => {
  const data = { ...RANCHO, actividades: [...RANCHO.actividades, { id: "b1", fecha: "2026-12-01", tipo: "Limpieza", esBodega: true, cultivoBodega: "Ajo", costoMO: 90000, costoTotal: 90000 }, { id: "x1", fecha: "2026-12-01", tipo: "Riego", costoMO: 80000, costoTotal: 80000 }] }, de = (f) => pregunta(f, data, { costoDe: (per) => costoDe(data, per) }).texto;
  assert.match(de("¿En qué parcela hemos gastado más?"), /\n· El 53: \$3,000\n· Rancho 4: \$700\n· Bodega: \$90,000\n· Sin parcela dicha: \$80,000\n· General/); assert.match(de("¿Qué cultivo ha costado más?"), /\n· Ajo: \$90,700\n· Chile: \$3,000\n· Sin cultivo dicho: \$80,000\n· General/);
  assert.match(de("¿Cuánto llevamos gastado en Rancho 4 por actividad?"), /en Rancho 4[^\n]*cada actividad[^\n]*\n· Riego: \$700/); assert.match(de("gastos por actividad de diciembre"), /^En diciembre de 2026[^\n]*cada actividad[^\n]*\n· Limpieza: \$90,000/);
});
// Finanzas enseña «Mantenimiento y reparaciones» y el asistente decía que nada decía «mantenimiento».
test("el_mantenimiento_y_el_ganado_se_dicen_con_el_nombre_que_tienen_en_finanzas", () => {
  const data = { ...RANCHO, actividades: [...RANCHO.actividades, { id: "m1", fecha: "2026-12-05", tipo: "Reparar maquinaria", esBodega: true, cultivoBodega: "__general__", _deRaya: { general: { que: "mantenimiento" } }, costoMO: 800, costoTotal: 800 }], egresos: [...RANCHO.egresos, { id: "e3", fecha: "2026-12-06", monto: 250, categoria: "mantenimiento", concepto: "Soldadura" }] };
  const r = pregunta("¿Cuánto llevamos de mantenimiento?", data, { costoDe: (per) => costoDe(data, per) }).texto; assert.match(r, /· Mantenimiento y reparaciones: \$800/); assert.match(r, /Gastos que dicen «mantenimiento»: \$250 en 1 gasto/);
  assert.match(deRancho("¿Cuánto llevamos de ganado?").texto, /no hay ningún trabajo ni gasto que diga «ganado»/);
});
test("como_va_la_bodega_lo_contesta_la_bodega", () => {
  const con = { pantallasDelRol: [...ADMIN, "pos", "caja-bodega"], rol: "admin" }, data = { eventos: deLaBodega(), conLaBodega: { hay: true, vendido: [], entrego: [], presto: [] } };
  for (const f of ["¿Cómo va la bodega?", "cómo vamos con la bodega", "¿Cómo le va a la bodega en noviembre?"]) assert.equal(pregunta(f, data, con).consulta, "bodega", f); assert.match(pregunta("¿Cómo le va a la bodega en noviembre?", data, con).texto, /^En noviembre de 2026[^]*la bodega vendió/);
});
// «Salió» es de kilos o de dinero según lo que sigue: «cuánto chile salió de El 53», «cuánto salió la reparación».
test("cuanto_salio_es_de_kilos_o_de_dinero_segun_lo_que_se_diga", () => {
  for (const f of ["¿Cuánto chile salió de El 53?", "¿Cuánto salió de El 53?", "¿Cuántos kilos salieron de Rancho 4?", "¿Cuánto chile sacamos?"]) assert.equal(entenderPregunta(f).consulta, "rendimiento", f);
  for (const f of ["¿Cuánto salió el deshierbe?", "¿Cuánto nos salió la luz?", "¿Cuánto nos ha salido el chile?"]) assert.equal(entenderPregunta(f).consulta, "gasto", f); assert.equal(entenderPregunta("¿Cuánto salió la raya?").consulta, "pagado");
  assert.match(deRancho("¿Cuánto nos salió el chile?").texto, /Chile 2026[^]*\$3,000 de costo directo/); assert.match(deRancho("¿Cuánto salió el deshierbe?").texto, /«deshierbe»/);
});

// 24 dic: «¿cuánto dinero salió esta semana?» y «¿cuánto se dio de aguinaldo?» contestaban los kilos de la báscula.
test("el_dinero_que_entro_y_el_que_salio_es_el_flujo_de_finanzas", () => {
  const eventos = [nuevoEvento({ tipo: "pago_personal", cuando: "2026-12-05T18:00:00Z", fecha: "2026-12-05", quien: { id: "u", nombre: "U", rol: "admin" }, azar: 0.4, datos: { a: { tipo: "trabajador", id: "t1", nombre: "Uno" }, desde: "2026-11-30", hasta: "2026-12-05", monto: 5000, medio: "efectivo" } })], r = (f) => pregunta(f, { ...RANCHO, eventos });
  const sale = r("¿Cuánto dinero salió este mes?"); assert.equal(sale.consulta, "flujo"); assert.match(sale.texto, /^En diciembre de 2026 \(al 9\) salieron \$9,000:\n· Nómina \(Pagos al personal\): \$5,000\n· Gastos capturados: \$4,000\n/); assert.doesNotMatch(sale.texto, /entraron|kg/);
  assert.match(r("cuánto dinero ha entrado este mes").texto, /entraron \$500:\n· Ingresos capturados: \$500/); const los = r("flujo de efectivo de diciembre"); assert.equal(los.consulta, "flujo"); assert.match(los.texto, /entraron \$500[^]*salieron \$9,000[^]*salió \$8,500 más de lo que entró/i);
  assert.equal(r("¿Cuánto dinero entró en agosto?").sinDatos, true); assert.equal(pregunta("¿Cuánto dinero salió este mes?", {}, { pantallasDelRol: AGRONOMO }).clase, "sin_permiso");
  for (const f of ["¿Cuánto se dio de aguinaldo?", "¿Cuánto dinero salió?", "¿Cuánto se dio de abono?"]) assert.notEqual(entenderPregunta(f).consulta, "rendimiento", f);
});
test("lo_vendido_y_los_kilos_que_se_llevo_un_cliente_son_los_suyos", () => {   // «¿Cuánto le vendimos al Sr X?» contestaba todo lo vendido en el mes
  const sal = (id, cliente, kg, azar) => nuevaSalida({ datos: { cultivo: "Chile", parcelaId: "p53", cliente, pesadas: [{ bruto: kg + 1000, tara: 1000, ticket: id }], categorias: [{ categoria: "Primera", kg, precioKg: 10 }] }, quien: { id: "u", nombre: "U", rol: "admin" }, cuando: "2026-11-10T18:00:00Z", fecha: "2026-11-10", id, azar }).evento;
  const data = normalizeData({ ...RANCHO, ingresos: [], eventos: [sal("s1", "Sr Beltrano", 500, 0.1), sal("s2", "Otra Bodega", 70, 0.2)] }), r = (f) => pregunta(f, data, { costoDe: (per) => costoDe(data, per) }).texto;
  assert.match(r("¿Cuántos kilos le vendimos al Sr Beltrano?"), /«Beltrano»[^]*500 kg/); assert.doesNotMatch(r("¿Cuántos kilos le vendimos al Sr Beltrano?"), /570/); assert.match(r("¿Cuántos kilos le vendimos a Fulano?"), /ninguna salida por báscula que diga «Fulano»/);
  assert.match(r("¿Cuánto le vendimos al Sr Beltrano en noviembre?"), /«Beltrano»[^]*\$5,000 en 1 venta/); assert.match(r("¿Cuántos kilos salieron por báscula?"), /570 kg/);
});
test("lo_pagado_por_transferencia_o_de_aguinaldo_no_es_el_nombre_de_una_persona", () => {
  const quien = { id: "u", nombre: "U", rol: "admin" }, ev = (tipo, datos, azar) => nuevoEvento({ tipo, cuando: "2026-12-05T18:00:00Z", fecha: "2026-12-05", quien, azar, datos }), r = (f) => pregunta(f, { eventos }, { pantallasDelRol: [...ADMIN, "nomina"] });
  const eventos = [ev("pago_personal", { a: { tipo: "trabajador", id: "t1", nombre: "Uno" }, desde: "2026-11-30", hasta: "2026-12-05", monto: 5000, medio: "transferencia" }, 0.1), ev("pago_personal", { a: { tipo: "trabajador", id: "t2", nombre: "Dos" }, desde: "2026-11-30", hasta: "2026-12-05", monto: 300, medio: "efectivo" }, 0.2), ev("pago_prestacion", { personaId: "t1", concepto: "aguinaldo", periodo: "2026", monto: 7000, medio: "efectivo" }, 0.3)];
  assert.match(r("¿Cuánto pagamos por transferencia este mes?").texto, /\$5,000 de «transferencia»/); assert.match(r("¿Cuánto se dio de aguinaldo este mes?").texto, /\$7,000 de «aguinaldo»/); assert.match(r("¿Cuánto pagamos en efectivo este mes?").texto, /\$7,300 de «efectivo»/);
  assert.match(r("¿Cuánto se dio de bonos?").texto, /^No hay ningún pago de «bonos» registrado/);
});
// «¿Cuánto llevamos de aguinaldo?» decía el total de todas las prestaciones como si fuera del aguinaldo.
test("el_aguinaldo_las_vacaciones_y_la_prima_se_dicen_por_separado", () => {
  const parte = (concepto, monto, fecha = "2026-12-01") => ({ fuente: "prestaciones", concepto, monto, fecha, parcelaId: "p4" }), data = { ...RANCHO, indirectos: { partes: [parte("aguinaldo", 90), parte("vacaciones", 30), parte("prima", 10)], pendientes: [parte("aguinaldo", 5)], noProduccion: [] } }, r = (f) => pregunta(f, data, { costoDe: (per) => costoDe(data, per) }).texto;
  assert.match(r("¿Cuánto llevamos de aguinaldo?"), /· Aguinaldo que se generó: \$95\n/); assert.match(r("¿Cuánto llevamos gastado en vacaciones?"), /· Vacaciones que se generaron: \$30\n/); assert.match(r("¿Cuánto llevamos de prestaciones?"), /· Prestaciones que se generaron: \$135\n/);
});
test("quien_trabajo_en_un_lugar_son_los_de_ese_lugar", () => {   // «¿Quién trabajó ayer en la bodega?» contestaba con los nombres de todos
  const t = (id, nombre) => ({ id, nombre, activo: true }), a = (id, quien, mas) => ({ id, fecha: "2026-12-08", trabajadorId: quien, registradoPor: { tipo: "trabajador", id: quien }, ...mas });
  const data = { trabajadores: [t("t1", "Persona Uno"), t("t2", "Persona Dos"), t("t3", "Persona Tres")], actividades: [a("1", "t1", { parcelaId: "p53", tipo: "Deshierbe" }), a("2", "t2", { esBodega: true, cultivoBodega: "Ajo", tipo: "Limpieza" }), a("3", "t3", { esBodega: true, cultivoBodega: "Ajo", tipo: "Limpieza" })] }, r = (f) => pregunta(f, data);
  assert.match(r("¿Quién trabajó ayer en la bodega?").texto, /^Ayer, martes 8, en la bodega:\n· Limpieza \(Bodega · Ajo\): Persona Dos y Persona Tres$/); assert.match(r("¿Quiénes trabajaron ayer en El 53?").texto, /^Ayer, martes 8, en El 53:\n· Deshierbe: Persona Uno$/); assert.match(r("¿Qué se hizo ayer en El 53?").texto, /en El 53:\n· Deshierbe: Persona Uno$/);
  const nada = r("¿Quién trabajó ayer en Rancho 4?"); assert.equal(nada.sinDatos, true); assert.match(nada.texto, /^Ayer, martes 8, no hay trabajo registrado en Rancho 4\./); assert.match(r("¿Quiénes vinieron ayer?").texto, /Persona Dos, Persona Tres y Persona Uno/);
});
test("que_se_hizo_en_la_semana_junta_los_dias_por_trabajo_y_lugar", () => {   // 25 dic: sólo sabía de un día; «¿Qué se hizo la semana pasada?» no la entendía
  const t = (id, nombre) => ({ id, nombre, activo: true }), a = (id, fecha, quien, mas) => ({ id, fecha, trabajadorId: quien, registradoPor: { tipo: "trabajador", id: quien }, costoTotal: 5, ...mas });
  const data = { trabajadores: [t("t1", "Persona Uno"), t("t2", "Persona Dos")], actividadesContables: [a("1", "2026-12-01", "t1", { parcelaId: "p53", tipo: "Deshierbe" }), a("2", "2026-12-02", "t1", { parcelaId: "p53", tipo: "Deshierbe" }), a("3", "2026-12-02", "t2", { parcelaId: "p53", tipo: "Deshierbe" }), a("4", "2026-12-03", "t2", { esBodega: true, cultivoBodega: "Ajo", tipo: "Limpieza" }), a("5", "2026-12-07", "t1", { parcelaId: "p4", tipo: "Riego" }),
    { id: "6", fecha: "2026-12-05", tipo: "Vacaciones", _ausencia: "Vacaciones", trabajadorNombre: "X", costoTotal: 9, _deRaya: {} }, { id: "7", fecha: "2026-12-05", tipo: "Pago sin días escritos", trabajadorNombre: "X", costoTotal: 900, _deRaya: { sinDias: true } }] }, r = (f) => pregunta(f, data);
  for (const f of ["¿Qué se hizo la semana pasada?", "¿Qué hicimos la semana pasada?"]) assert.equal(r(f).texto, "La semana pasada (del lunes 30 al domingo 6):\n· Deshierbe en El 53: 2 días, hasta 2 personas\n· Limpieza en Bodega · Ajo: 1 día, 1 persona\nAdemás se pagaron $900 sin decir qué días ni qué se hizo.", f);
  assert.match(r("¿Qué se ha hecho esta semana?").texto, /^Esta semana[^]*· Riego en Rancho 4: 1 día, 1 persona$/); assert.match(r("¿Qué se hizo la semana pasada en El 53?").texto, /^La semana pasada \(del lunes 30 al domingo 6\), en El 53:\n· Deshierbe: 2 días, hasta 2 personas$/);
  assert.equal(pregunta("¿Qué se hizo la semana pasada en la bodega?", { ...data, actividadesContables: [...data.actividadesContables, { id: "8", fecha: "2026-12-03", tipo: "Reparar", esBodega: true, cultivoBodega: "__general__", trabajadorNombre: "X", costoTotal: 5, _deRaya: {} }] }).texto, "La semana pasada (del lunes 30 al domingo 6), en la bodega:\n· Limpieza en Bodega · Ajo: 1 día, 1 persona", "lo general del rancho que trae la raya no es la bodega");
  const nada = pregunta("¿Qué se hizo la semana pasada?", { trabajadores: data.trabajadores, actividadesContables: [] }); assert.equal(nada.sinDatos, true); assert.match(nada.texto, /no hay trabajo registrado\. Eso no quiere decir que nadie fue\.$/);
});
test("cuanto_falta_pagar_se_entiende_y_lo_de_la_semana_pasada_es_lo_que_se_quedo_sin_pagar", () => {   // 25 dic: «¿Cuánto falta de pagar?», la pregunta del sábado, no la sabía
  const lista = [{ de: "raya", concepto: "Raya de la semana (lo que falta entregar)", monto: "4000" }, { de: "semanas", concepto: "Semana del 30 nov al 6 dic 2026, sin pagar", monto: "2600", desde: "2026-11-30", hasta: "2026-12-06" }], con = { pantallasDelRol: [...ADMIN, "nomina"], porPagarDeLaSemana: () => lista };
  for (const f of ["¿Cuánto falta de pagar?", "¿Cuánto nos falta pagar?", "¿Cuánto falta pagarle a la gente?", "cuánto falta para pagar la raya"]) { const r = pregunta(f, {}, con); assert.equal(r?.consulta, "pagado", f); assert.match(r.texto, /Falta por pagar: raya de la semana \(lo que falta entregar\) \$4,000; semana del 30 nov al 6 dic 2026, sin pagar \$2,600\./, f); }
  const pasada = pregunta("¿Cuánto falta pagar de la semana pasada?", {}, con); assert.equal(pasada.consulta, "pagado"); assert.match(pasada.texto, /la semana pasada[^]*Falta por pagar: semana del 30 nov al 6 dic 2026, sin pagar \$2,600\.$/i); assert.doesNotMatch(pasada.texto, /4,000/);
  assert.match(pregunta("¿Cuánto falta pagar de la semana pasada?", {}, { ...con, porPagarDeLaSemana: () => [lista[0]] }).texto, /De lo registrado esa semana no falta nada por pagar\.$/); assert.match(pregunta("¿Cuánto falta de pagar?", {}, { ...con, porPagarDeLaSemana: () => [] }).texto, /De lo que la app sabe, no falta nada por pagar esta semana\.$/);
  assert.equal(pregunta("¿Cuánto falta por pagar?", {}, con).consulta, "cuentas", "sin decir de quién, todo lo que se debe");
});
test("lo_que_se_le_va_a_pagar_a_la_gente_el_sabado_es_lo_que_falta_de_esta_semana", () => {   // no se entendía, y «el sábado» se leía como el que ya pasó
  const con = { pantallasDelRol: [...ADMIN, "nomina"], porPagarDeLaSemana: () => [{ de: "raya", concepto: "Raya de la semana (estimada con los sueldos)", monto: "12500" }] };
  for (const f of ["¿Cuánto le vamos a pagar a la gente el sábado?", "¿Cuánto hay que pagar de raya el sábado?", "cuánto le toca a la gente el sábado"]) { const r = pregunta(f, {}, con); assert.equal(r.consulta, "pagado", f); assert.match(r.texto, /esta semana[^]*Falta por pagar: raya de la semana \(estimada con los sueldos\) \$12,500/, f); }
});

// 25 dic: «¿Cuánto se debe de aguinaldo?» contestaba las deudas del rancho, y «¿a quién le falta el aguinaldo?» o «¿ya se pagó?» no las sabía.
test("del_aguinaldo_se_contesta_con_la_hoja_de_todos_y_no_con_las_deudas", () => {
  const gente = [["t1", "Anita Inventada"], ["t2", "Beto Inventado"], ["t3", "Caro Inventada"]].map(([id, nombre]) => conSueldoSemanal({ id, nombre, sueldo_semana: 3500, activo: true, fechaIngreso: "2020-01-06" })), quien = { id: "adm", nombre: "Admin", rol: "admin" };
  let azar = 0.3; const sello = () => ({ quien, cuando: `${HOY}T18:00:00.000Z`, autorizo: "Admin", azar: (azar += 0.01) }), hoja = (eventos = []) => hojaDeAguinaldo({ anio: 2026, personas: gente, eventos, reglas: { aguinaldoDias: 15, primaPct: 25, vacExtra: 0, diasPromedio: 30 } });
  const data = { creditos: [{ id: "c1", proveedor: "Agroinsumos", monto: 9000, abonos: [], estado: "activo", fecha: "2026-11-01" }] }, r = (f, h) => pregunta(f, data, { pantallasDelRol: [...ADMIN, "nomina"], aguinaldo: () => h });
  // Nadie lo ha dicho: lo que tocaría por ley, y dónde se dice.
  for (const f of ["¿Cuánto se debe de aguinaldo?", "¿Cuánto falta de aguinaldo?", "¿Ya se pagó el aguinaldo?", "¿A quién le falta el aguinaldo?", "cuánto es de aguinaldo"]) { const x = r(f, hoja()); assert.equal(x?.consulta, "aguinaldo", f); assert.match(x.texto, /^El aguinaldo de 2026, de 3 personas:\n· Sin decir cuánto se le dio a nadie\. Por ley les tocan \$22,500\.\nSe dice y se paga en Pagos al personal → Prestaciones\.$/, f); assert.doesNotMatch(x.texto, /Agroinsumos/); assert.equal(x.irA, "nomina"); }
  // Uno pagado, otro dicho y sin pagar, y uno sin decir.
  const dos = decirAguinaldo({ filas: hoja().filas.filter(f => f.id !== "t3"), anio: 2026, corte: "2026-12-31", eventos: [], fecha: HOY, ...sello() }).eventos, paga = pagarAguinaldo({ hoja: hoja(dos), ids: new Set(["t1"]), dia: HOY, hoy: HOY, medio: "efectivo", eventos: dos, ...sello() }).eventos, h = hoja([...dos, ...paga]);
  assert.equal(r("¿Cuánto falta de aguinaldo?", h).texto, "El aguinaldo de 2026, de 3 personas:\n· Pagado: $7,500 a 1 persona\n· Falta por pagar: $7,500 a Beto Inventado\n· Sin decir cuánto se le dio a Caro Inventada. Por ley le tocan $7,500.\nSe dice y se paga en Pagos al personal → Prestaciones.");
  // El de una persona.
  assert.equal(r("¿Cuánto le toca de aguinaldo a Beto?", h).texto, "El aguinaldo de 2026 de Beto Inventado es de $7,500 y falta pagárselo."); assert.equal(r("¿Ya se le pagó el aguinaldo a Anita?", h).texto, "El aguinaldo de 2026 de Anita Inventada es de $7,500 y ya se le pagó."); assert.equal(r("¿Cuánto le toca de aguinaldo a Caro?", h).texto, "Del aguinaldo de 2026 de Caro Inventada nadie ha dicho cuánto se le dio. Por ley le tocan $7,500.");
  // Fuera de temporada, o sin nadie con prestaciones: se dice dónde se lleva. Lo que se fue generando en el costo sigue siendo del gasto.
  assert.match(r("¿Cuánto falta de aguinaldo?", null).texto, /Pagos al personal → Prestaciones/); assert.equal(r("¿Cuánto llevamos gastado en aguinaldo?", h).consulta, "gasto");
  // «¿Cuánto dimos de aguinaldo?» mira los pagos; si no hay ninguno, también dice cómo va.
  assert.match(r("¿Cuánto dimos de aguinaldo?", hoja()).texto, /^No hay ningún pago de «aguinaldo» registrado[^]*Sin decir cuánto se le dio a nadie/);
});
// 25 dic: «¿Cuánto me sale la hectárea de ajo?» contestaba el costo de todo el ajo, sin dividirlo; «¿cuánto cuesta la hectárea?» no la sabía.
test("cuanto_cuesta_la_hectarea_es_por_hectarea", () => {
  for (const f of ["¿Cuánto me sale la hectárea de ajo?", "¿Cuánto cuesta la hectárea de ajo?", "¿Cuánto nos cuesta cada hectárea en El 53?", "¿Cuánto llevamos por hectárea de ajo?"]) assert.equal(entenderPregunta(f).consulta, "costoHa", f);
  for (const f of ["¿Cuántos kilos salieron por hectárea?", "¿Cuánto rindió la hectárea de ajo?"]) assert.notEqual(entenderPregunta(f).consulta, "costoHa", f);
});
// 25 dic: «¿Qué se regó ayer?» contestaba el último riego de cada parcela, y no lo de ayer.
test("que_se_rego_un_dia_o_una_semana_es_lo_de_esas_fechas", () => {
  const act = (id, fecha, parcelaId, mas = {}) => ({ id, fecha, parcelaId, tipo: "Riego", costoTotal: 1, registradoPor: { tipo: "trabajador", id: "t1" }, ...mas }), data = { actividades: [], actividadesContables: [act("1", "2026-12-08", "p53"), act("2", "2026-12-07", "p53"), act("3", "2026-12-07", "p4"), act("4", "2026-12-04", "p1"), act("5", "2026-12-09", null)] }, r = (f, d = data) => pregunta(f, d);
  assert.equal(r("¿Qué se regó ayer?").texto, "Ayer, martes 8, se regó: El 53."); assert.equal(r("¿Qué regamos el lunes?").texto, "El lunes 7 se regó: El 53 y Rancho 4.");
  assert.equal(r("¿Qué parcelas se regaron esta semana?").texto, "Esta semana (del lunes 7 al miércoles 9) se regó: El 53 (2 días) y Rancho 4. Además hay 1 día de riego que no dice en qué parcela.");
  assert.equal(r("¿Qué se regó hoy?").texto, "Hoy hay riego registrado, sin decir en qué parcela."); const nada = r("¿Qué se regó antier?", { actividades: [], actividadesContables: [act("4", "2026-12-04", "p1")] }); assert.equal(nada.sinDatos, true); assert.equal(nada.texto, "No hay ningún riego registrado antier, lunes 7. El último fue el viernes 4 de diciembre (hace 5 días), en Rancho 1.");
  assert.match(r("¿Cuándo fue el último riego?").texto, /^Último riego registrado, de la que lleva más días/); assert.match(r("¿Cuándo se regó El 53?").texto, /^El 53: el martes 8 de diciembre/);
});
// «¿Cuánto se vendió de ajo en la bodega?» daba la venta de todo, sin decir que no era sólo la del ajo.
test("lo_vendido_en_la_bodega_de_un_producto_no_se_contesta_con_lo_de_todos_como_si_fuera_de_el", () => {
  const con = { pantallasDelRol: [...ADMIN, "pos", "caja-bodega"], rol: "admin" }, data = { eventos: deLaBodega(), conLaBodega: { hay: true, vendido: [], entrego: [], presto: [] } }, r = (f) => pregunta(f, data, con).texto;
  assert.match(r("¿Cuánto se vendió de ajo en la bodega en noviembre?"), /^En noviembre de 2026 la bodega vendió \$8,000 en 2 días, de todos sus productos\.\nCuánto fue de ajo se ve por producto en el reporte de la bodega\./);
  assert.match(r("¿Cuánto vendió la bodega en noviembre?"), /^En noviembre de 2026 la bodega vendió \$8,000 en 2 días\./);
});
// Los meses traen su detalle por producto: «¿qué se vendió más?» contestaba el total del mes, y «¿cuánto ajo?», que se viera en el reporte.
test("lo_que_vendio_la_bodega_por_producto_se_contesta_con_su_detalle", () => {
  const mes = (m, ventas, productos, azar) => nuevoEvento({ tipo: "bod_historico", cuando: `${m}-28T18:00:00Z`, fecha: `${m}-28`, quien: { id: "u", nombre: "U", rol: "admin" }, azar, datos: { mes: m, ventas, tickets: 9, rancho: { kilos: 0, importe: 0 }, terceros: { kilos: 0, importe: ventas }, sinOrigen: 0, porForma: {}, productos } });
  const con = { pantallasDelRol: [...ADMIN, "pos", "caja-bodega"], rol: "admin" }, data = { eventos: [mes("2026-10", 1000, [{ nombre: "FRIJOL PINTO", kilos: 50, importe: 1000, origen: "rancho" }], 0.3), mes("2026-11", 9000, [{ nombre: "AJO #8", kilos: 20, importe: 2000, origen: "terceros" }, { nombre: "AJO #10", kilos: 30, importe: 4000, origen: "terceros" }, { nombre: "CHILE GUAJILLO 1ERA", kilos: 25, importe: 3000, origen: "terceros" }], 0.4)], conLaBodega: { hay: true, vendido: [], entrego: [], presto: [] } }, r = (f) => pregunta(f, data, con).texto;
  for (const f of ["¿Qué fue lo que más se vendió en la bodega en noviembre?", "¿Cuál es el producto que más vende la bodega en noviembre?", "¿Qué productos vendió la bodega en noviembre?"]) assert.equal(r(f), "En noviembre de 2026, lo que vendió la bodega, de más a menos:\n· AJO #10: $4,000 (30 kg)\n· CHILE GUAJILLO 1ERA: $3,000 (25 kg)\n· AJO #8: $2,000 (20 kg)\nEn total, $9,000.", f);
  assert.equal(r("¿Cuánto ajo vendió la bodega en noviembre?"), "En noviembre de 2026 la bodega vendió $6,000 de ajo (50 kg):\n· AJO #10: $4,000 (30 kg)\n· AJO #8: $2,000 (20 kg)\nDe todos sus productos vendió $9,000."); assert.equal(r("¿Cuánto guajillo se vendió en la bodega en noviembre?").split("\n")[0], "En noviembre de 2026 la bodega vendió $3,000 de guajillo (25 kg):");
  assert.equal(r("¿Cuánta cebolla vendió la bodega en noviembre?"), "En noviembre de 2026 la bodega no vendió nada que diga «cebolla». De todos sus productos vendió $9,000.");
  // Sin decir de cuándo, y el mes que va no trae su detalle: lo que va del año, diciendo de qué meses.
  assert.match(r("¿Qué es lo que más se vende en la bodega?"), /^En lo que va de 2026, lo que vendió la bodega, de más a menos:\n· AJO #10: \$4,000 \(30 kg\)\n/);
});
// «En efectivo» es en efectivo: sumaba también las transferencias.
test("cuanto_salio_en_efectivo_o_por_transferencia_es_solo_eso", () => {
  const data = { eventos: [], egresos: [{ id: "e1", fecha: "2026-12-07", monto: 300, categoria: "varios", concepto: "Clavos", metodo: "efectivo" }, { id: "e2", fecha: "2026-12-08", monto: 900, categoria: "varios", concepto: "Tubo", metodo: "transferencia" }, { id: "e3", fecha: "2026-12-08", monto: 50, categoria: "varios", concepto: "Sin decir" }], ingresos: [{ id: "i1", fecha: "2026-12-08", monto: 700, concepto: "Venta", metodo: "transferencia" }], actividades: [], actividadesContables: [] }, r = (f) => pregunta(f, data).texto;
  assert.equal(r("¿Cuánto efectivo salió esta semana?"), "Esta semana (del lunes 7 al miércoles 9) salieron $300 en efectivo:\n· Gastos capturados: $300\nOtros $50 no dicen con qué se pagaron.\nEs el dinero que cambió de mano, como en el flujo de Finanzas; no es la utilidad.");
  for (const f of ["¿Cuánto transferimos esta semana?", "¿Cuánto salió por transferencia esta semana?"]) assert.match(r(f), /^Esta semana \(del lunes 7 al miércoles 9\) salieron \$900 por transferencia:\n· Gastos capturados: \$900\n/, f); assert.match(r("¿Cuánto entró por transferencia esta semana?"), /entraron \$700 por transferencia/);
  assert.equal(r("¿Cuánto efectivo salió hoy?").split("\n")[0], "Hoy no salió nada en efectivo."); assert.equal(r("¿Cuánto efectivo entró esta semana?").split("\n")[0], "Esta semana (del lunes 7 al miércoles 9) no entró nada en efectivo.");
  assert.match(r("¿Cómo va el flujo de efectivo esta semana?"), /entraron \$700:[^]*Y salieron \$1,250:/, "el flujo de efectivo es todo el dinero");
});
// «¿Cuánto le debemos a X?» sólo decía lo que él debe de su préstamo.
test("a_quien_trabaja_se_le_debe_lo_de_su_semana_y_se_dice_junto_a_lo_que_debe", () => {
  const gente = [{ id: "t1", nombre: "Persona Inventada", sueldo_dia: 400, activo: true, modalidadPago: "dia" }], actividades = ["2026-12-07", "2026-12-08"].map(f => ({ id: f, fecha: f, parcelaId: "p53", tipo: "Riego", registradoPor: { tipo: "trabajador", id: "t1" }, costoMO: 400, costoTotal: 400 }));
  const con = { pantallasDelRol: [...ADMIN, "nomina"], ahora: `${HOY}T18:00:00Z` }, data = (mas = {}) => normalizeData(structuredClone({ parcelas: PARCELAS, trabajadores: gente, actividades, eventos: [], ...mas }));
  assert.equal(pregunta("¿Cuánto le debemos a Persona Inventada?", data({ prestamos: [{ id: "s", trabajadorId: "t1", monto: 700, estado: "activo", fecha: "2026-11-01" }] }), con).texto, "A Persona Inventada le falta recibir $800 de esta semana (del lunes 7 al miércoles 9), de lo registrado.\nPersona Inventada debe $700 de lo que se le prestó.");
  assert.equal(pregunta("¿Cuánto se le debe a Persona Inventada?", data(), con).texto, "A Persona Inventada le falta recibir $800 de esta semana (del lunes 7 al miércoles 9), de lo registrado.");
  assert.equal(pregunta("¿Cuánto le debemos a Persona Inventada?", data({ actividades: [] }), con).texto, "A Persona Inventada no hay nada registrado que se le deba esta semana (del lunes 7 al miércoles 9).");
  assert.equal(pregunta("¿Cuánto debe Persona Inventada?", data({ prestamos: [{ id: "s", trabajadorId: "t1", monto: 700, estado: "activo", fecha: "2026-11-01" }] }), con).texto, "Persona Inventada debe $700 de lo que se le prestó.");
});
test("lo_que_no_se_encontro_se_repite_como_lo_escribio_la_persona", () => {   // decía «rego», sin su acento
  const data = { trabajadores: [{ id: "t1", nombre: "Persona Uno", activo: true }], actividadesContables: [{ id: "1", fecha: "2026-12-07", parcelaId: "p53", tipo: "Limpieza", registradoPor: { tipo: "trabajador", id: "t1" }, costoTotal: 1 }] };
  assert.match(pregunta("¿Quién regó el lunes?", data).texto, /no hay trabajo registrado que diga «regó»\. Lo registrado: Limpieza\./);
});
// 25 dic: «¿Quién faltó esta semana?», la pregunta del sábado, no la sabía; de un día sí.
test("quien_falto_en_la_semana_sale_de_la_semana_de_cada_quien", () => {
  const gente = [["t1", "Anita"], ["t2", "Beto"], ["t3", "Caro"], ["t4", "Dani"], ["t5", "Elsa"]].map(([id, nombre]) => ({ id, nombre, sueldo_dia: 400, activo: true, modalidadPago: "dia" })), act = (id, f) => ({ id: `${id}-${f}`, fecha: f, parcelaId: "p53", tipo: "Riego", registradoPor: { tipo: "trabajador", id }, costoMO: 400, costoTotal: 400 });
  const actividades = [...["2026-12-07", "2026-12-08"].flatMap(f => [act("t1", f), act("t2", f)]), act("t3", "2026-12-08"), act("t4", "2026-12-07")], quien = { id: "u", nombre: "U", rol: "admin" }, au = (id, f, clase, k) => registrarAusencia({ trabajadorId: id, desde: f, clase, causa: "Trámite", autorizo: "Rodolfo", quien, cuando: `${f}T18:00:00Z`, capturado: `${f}T18:00:00Z`, azar: k }).eventos;
  const data = normalizeData(structuredClone({ parcelas: PARCELAS, trabajadores: gente, actividades, eventos: [...au("t4", "2026-12-08", "falta", 0.51), ...au("t5", "2026-12-07", "permiso", 0.52), ...au("t5", "2026-12-08", "permiso", 0.53)] })), con = { ahora: `${HOY}T18:00:00Z`, pantallasDelRol: ADMIN };
  for (const f of ["¿Quién faltó esta semana?", "¿Quiénes vinieron esta semana?", "¿Quién no vino esta semana?"]) assert.equal(pregunta(f, data, con)?.consulta, "hoy", f);
  assert.equal(pregunta("¿Quién faltó esta semana?", data, con).texto, "Esta semana (del lunes 7 al miércoles 9), de 5 personas:\n· Falta sin justificar: Dani (martes 8)\n· Sin ningún registro algún día (no se sabe si vinieron): Caro (lunes 7)\n· Permiso autorizado: Elsa (lunes 7 y martes 8)\n· Con todos los días que se han registrado: Anita y Beto\nEl miércoles 9 nadie tiene nada registrado.");
  // Los mismos días de varios se dicen una vez.
  const varios = normalizeData(structuredClone({ parcelas: PARCELAS, trabajadores: gente, actividades: actividades.filter(a => a.registradoPor.id === "t1"), eventos: [...au("t4", "2026-12-08", "falta", 0.51), ...au("t5", "2026-12-08", "falta", 0.53)] }));
  assert.match(pregunta("¿Quién faltó esta semana?", varios, con).texto, /· Falta sin justificar: Dani y Elsa \(martes 8\)\n· Sin ningún registro algún día \(no se sabe si vinieron\): Beto y Caro \(lunes 7 y martes 8\); Dani y Elsa \(lunes 7\)\n/);
  // De una semana sin nada no se dice que faltaron todos.
  const nada = pregunta("¿Quién faltó la semana pasada?", data, con); assert.equal(nada.sinDatos, true); assert.match(nada.texto, /^La semana pasada \(del lunes 30 al domingo 6\) nadie tiene nada registrado\. Eso no quiere decir que nadie fue\.$/);
});
// 25 dic, preguntándole con los datos del rancho: cuatro respuestas que se saltaban una parte de la pregunta sin decirlo.
test("lo_que_no_se_sabe_de_la_pregunta_se_dice_y_no_se_contesta_con_lo_de_todo_el_rancho", () => {
  const data = { titulares: [{ id: "tM", nombre: "Persona Socia" }], egresos: [{ id: "e1", fecha: "2026-12-02", monto: 900, concepto: "Clavos", categoria: "general", destino: "rancho" }] }, con = { costoDe: costoLleno, pantallasDelRol: [...ADMIN, "socios"] };
  for (const f of ["¿Cuánto gastó Fulano?", "¿Cuánto gastó Persona Socia este mes?"]) { const r = pregunta(f, data, con); assert.equal(r.sinDatos, true, f); assert.match(r.texto, /^Lo registrado no dice quién hizo cada gasto: de «(Fulano|Persona Socia)» no lo sé\. Lo que puso cada socio de su bolsa está en Banco y socios → Socios\.$/, f); }
  assert.equal(pregunta("¿Cuánto gastó persona socia?", data, con).sinDatos, true, "un socio, aunque lo escriban en minúsculas");
  assert.equal(pregunta("¿Cuánto vendió Fulano?", data, con).texto, "Lo registrado no dice quién hizo cada venta: de «Fulano» no lo sé.");
  for (const f of ["¿Cuánto vendió el rancho?", "¿Cuánto se vendió hoy?"]) assert.doesNotMatch(pregunta(f, data, con).texto, /no dice quién hizo/, f);
  for (const f of ["¿Cuánto gastó el rancho?", "¿Cuánto se gastó hoy?", "¿Cuánto se gastó en noviembre?", "¿Cuánto se gastó?"]) assert.doesNotMatch(pregunta(f, data, con).texto, /no dice quién hizo/, f);
  // Una parcela, un cultivo o la empresa no son alguien, aunque lleven mayúscula; y «se vendió Chile» es qué, no quién.
  const rancho = { ...data, parcelas: [...PARCELAS, { id: "pn1", nombre: "Naranjo 1" }, { id: "pn2", nombre: "Naranjo 2" }, { id: "pdj", nombre: "Don José 1" }], cultivos: [{ id: "c", nombre: "Chile" }], trabajadores: [{ id: "g", nombre: "Don Beltrano", activo: true }] };
  for (const f of ["¿Cuánto gastó Naranjo 1?", "¿Cuánto gastó Naranjo en noviembre?", "¿Cuánto gastó Don José 1 en noviembre?", "¿Cuánto gastó Chile?", "¿Cuánto gastó Agroselectos?", "¿Cuánto vendió Agroselectos?", "¿Cuánto vendió Bodega?", "¿Cuánto se vendió Chile en noviembre?", "¿Cuánto se gastó Naranjo 1?"]) assert.doesNotMatch(pregunta(f, rancho, con).texto, /no dice quién hizo/, f);
  assert.match(pregunta("¿Cuánto gastó Don Beltrano?", rancho, con).texto, /no dice quién hizo cada gasto: de «Don Beltrano»/); assert.match(pregunta("¿Cuánto gastó Fulano en Naranjo 1?", rancho, con).texto, /no dice quién hizo cada gasto: de «Fulano»/);
});
test("a_cuanto_se_vendio_es_el_precio_por_kilo_y_no_el_total", () => {
  const venta = (id, categorias, mas = {}) => nuevaSalida({ id, datos: { fecha: "2026-12-02", cultivo: "Chile mirasol", parcelaId: "p53", cliente: "Sr Beltrano", pesadas: [{ neto: categorias.reduce((s, c) => s + c.kg, 0), sinBascula: true }], categorias, ...mas }, quien: { id: "a", nombre: "A", rol: "admin" }, cuando: "2026-12-02T18:00:00Z", fecha: "2026-12-02", azar: Number(id.slice(1)) / 100 }).evento;
  const data = { eventos: [venta("s1", [{ categoria: "Primera", kg: 100, precioKg: 90 }, { categoria: "Segunda", kg: 50, precioKg: 40 }]), venta("s2", [{ categoria: "Primera", kg: 100, precioKg: 80 }, { categoria: "Segunda", kg: 30 }])], siembras: [{ id: "si", parcelaId: "p53", cultivoNombre: "Chile mirasol", fechaSiembra: "2026-05-01" }] };
  for (const f of ["¿A cuánto se vendió el chile?", "¿A cómo se vendió el chile?"]) assert.equal(pregunta(f, data).texto, "Chile, por báscula, en lo que va de 2026:\n· Primera: $85 el kilo en promedio (200 kg)\n· Segunda: $40 el kilo (50 kg, y 30 kg sin precio)", f);
  assert.match(pregunta("¿A cuánto se vendió el ajo?", { ...data, cultivos: [{ id: "a", nombre: "Ajo" }] }).texto, /^No hay ninguna venta por báscula de Ajo con su precio por kilo en lo que va de 2026\./);
  assert.match(pregunta("¿A cuánto se vendió la sandía?", data).texto, /^No hay ninguna venta por báscula de «sandía» con su precio/); assert.equal(pregunta("¿A cuánto se vendió la segunda?", data).texto, "Lo vendido, por báscula, en lo que va de 2026:\n· Segunda: $40 el kilo (50 kg, y 30 kg sin precio)"); assert.match(pregunta("¿Cuánto se vendió la sandía?", data).texto, /sandía/);
});
// «Debemos fertilizar» no es una deuda: es lo que toca hacer (25 dic: contestaba lo que se le debe a los proveedores).
test("lo_que_debemos_hacer_no_son_deudas", () => {
  const data = { creditos: [{ id: "c1", proveedor: "Agroinsumos", concepto: "Fertilizante a crédito", monto: 9000, abonos: [], estado: "activo", fecha: "2026-11-01" }], parcelas: PARCELAS, tareas: [{ id: "t", titulo: "Revisar la bomba", estado: "pendiente", fecha: HOY }], aplicaciones: [{ id: "a", parcelaId: "p53", fecha: "2026-12-01", producto: "Urea" }] };
  for (const f of ["¿Cuándo debemos fertilizar?", "¿Qué debemos aplicar en El 53?", "¿Qué debo aplicarle al ajo?"]) assert.equal(pregunta(f, data)?.consulta, "aplicacion", f);
  for (const f of ["¿Qué debemos hacer hoy?", "¿Qué se debe hacer mañana?", "¿Qué hay que hacer hoy?"]) assert.equal(pregunta(f, data)?.consulta, "pendientes", f);
  assert.notEqual(pregunta("¿Cuándo debemos sembrar?", data)?.consulta, "cuentas"); assert.equal(pregunta("¿Cuándo debemos regar?", data)?.consulta, "riego");
  for (const f of ["¿Cuánto debemos pagar?", "¿Qué debemos pagar?", "¿Qué se debe?", "¿Cuánto debemos?", "¿A quién le debemos?", "¿Cuánto nos deben?", "¿Cuánto debo pagarle a Agroinsumos?"]) assert.equal(pregunta(f, data)?.consulta, "cuentas", f);
});
test("que_debemos_de_algo_es_de_las_deudas_y_no_de_las_aplicaciones", () => {
  const data = { creditos: [{ id: "c1", proveedor: "Agroinsumos", concepto: "Fertilizante a crédito", monto: 9000, abonos: [], estado: "activo", fecha: "2026-11-01" }, { id: "c2", proveedor: "Ferretería", concepto: "Alambre", monto: 500, abonos: [], estado: "activo", fecha: "2026-11-01" }] };
  const r = pregunta("¿Qué debemos de fertilizante?", data); assert.equal(r.consulta, "cuentas"); assert.equal(r.texto, "De «fertilizante» se debe $9,000 en 1 deuda:\n· Agroinsumos, Fertilizante a crédito: $9,000");
  assert.match(pregunta("¿Cuánto debemos de semilla?", data).texto, /^No hay ninguna deuda que diga «semilla»\. Lo que sí hay:\nPor pagar: \$9,500 en 2 deudas\./); assert.match(pregunta("¿Cuánto debemos de este mes?", data).texto, /^Por pagar/);
});
test("que_se_hizo_y_quien_vino_tambien_se_preguntan_de_un_mes_por_su_nombre_o_de_unas_fechas", () => {
  const data = { trabajadores: [{ id: "t1", nombre: "Anita", sueldo_dia: 400, activo: true }], actividadesContables: [{ id: "1", fecha: "2026-11-20", parcelaId: "p4", tipo: "Cultivar", registradoPor: { tipo: "trabajador", id: "t1" }, costoTotal: 1, costoMO: 1 }] };
  for (const f of ["¿Qué hicieron en Rancho 4 en noviembre?", "¿Qué se hizo en Rancho 4 del 15 al 25 de noviembre?"]) { const r = pregunta(f, data); assert.equal(r?.consulta, "hoy", f); assert.match(r.texto, /en Rancho 4:\n· Cultivar: 1 día, 1 persona$/, f); }
  assert.equal(pregunta("¿Quién vino en noviembre?", data)?.consulta, "hoy");
});
test("cuanto_cuesta_el_kilo_es_el_costo_del_ciclo_entre_lo_que_ha_salido_por_bascula", () => {
  const salio = nuevaSalida({ id: "sk", datos: { fecha: "2026-11-10", cultivo: "Chile mirasol", parcelaId: "p53", siembraId: "s1", cliente: "Sr Beltrano", pesadas: [{ neto: 1500, sinBascula: true }], categorias: [{ categoria: "Primera", kg: 1500, precioKg: 6 }] }, quien: { id: "a", nombre: "A", rol: "admin" }, cuando: "2026-11-10T18:00:00Z", fecha: "2026-11-10", azar: 0.4 }).evento;
  const con = (f, d = { ...RANCHO, eventos: [salio] }) => pregunta(f, d, { costoDe: (per) => costoDe(d, per) });
  for (const f of ["¿A cuánto nos sale el kilo de chile?", "¿Cuánto nos costó el kilo de chile?", "¿Cuánto cuesta producir un kilo de chile?"]) assert.match(con(f).texto, /^Chile 2026: \$3,000 de costo directo entre 1,500 kg que han salido por báscula = \$2 el kilo\.\n/, f);
  assert.match(con("¿A cuánto nos sale el kilo de ajo?").texto, /^Ajo 2026-2027: \$700 de costo directo, y nada ha salido por báscula: por kilo no se sabe\./);
  assert.equal(con("¿A cuánto se vendió el kilo de chile?").consulta, "venta"); assert.match(con("¿Cuántos kilos salieron de chile?").texto, /1,500 kg por báscula/);
});
test("cuanto_deja_por_hectarea_se_contesta_por_hectarea", () => {
  assert.match(deRancho("¿Cuánto nos deja el chile por hectárea?").texto, /A favor: \$6,000\n· Por hectárea, en 10 ha: \$600 a favor/); assert.doesNotMatch(deRancho("¿Cuánto nos deja el chile?").texto, /Por hectárea/);
  assert.match(deRancho("¿Cuánto nos dejó El 53 por hectárea?").texto, /A favor: \$6,000\n· Por hectárea, en 10 ha: \$600 a favor/);
  const sin = { ...RANCHO, parcelas: RANCHO.parcelas.map(p => ({ ...p, hectareas: 0 })), siembras: RANCHO.siembras.map(s => ({ ...s, superficie: 0 })) }; assert.match(pregunta("¿Cuánto nos deja el chile por hectárea?", sin, { costoDe: (per) => costoDe(sin, per) }).texto, /· Por hectárea no se sabe: faltan las hectáreas de El 53\./);
});
test("cuando_se_pago_se_contesta_con_su_fecha", () => {
  const pago = (id, fecha, monto, a) => nuevoEvento({ id, tipo: "pago_personal", cuando: `${fecha}T18:00:00Z`, fecha, quien: { id: "u1", nombre: "Persona de prueba" }, azar: 0.5, datos: { a, desde: fecha, hasta: fecha, monto, medio: "efectivo" } }), uno = { tipo: "trabajador", id: "t1", nombre: "Persona Uno" }, dos = { tipo: "trabajador", id: "t2", nombre: "Beltrano Dos" };
  const eventos = [pago("a", "2026-11-28", 400, uno), pago("b", "2026-12-05", 3500, uno), pago("c", "2026-12-05", 1500, dos)], con = { pantallasDelRol: [...ADMIN, "nomina"] }, r = (f, d = { eventos }) => pregunta(f, d, con);
  for (const f of ["¿Cuándo se pagó la última raya?", "¿Qué día se pagó la raya?", "¿Cuándo le pagamos a la gente?", "¿Cuándo pagamos?"]) assert.equal(r(f).texto, "La última vez que se le pagó a la gente fue el sábado 5 de diciembre (hace 4 días): $5,000.\nAntes de ésa, el sábado 28 de noviembre: $400.", f);
  assert.equal(r("¿Cuándo le pagamos a Beltrano?").texto, "La última vez que se le pagó a Beltrano Dos fue el sábado 5 de diciembre (hace 4 días): $1,500.");
  assert.match(r("¿Cuándo le pagamos a la gente?", {}).texto, /^No hay ningún pago a la gente registrado\.$/); assert.match(r("¿Cuánto le pagamos a la gente la semana pasada?").texto, /se le pagaron \$5,000 a la gente/);
  // «Se pagó de renta» es una cosa, no el nombre de alguien (contestaba «ningún pago a nombre de renta»).
  const renta = { egresos: [{ id: "r", fecha: "2026-12-02", monto: 4000, categoria: "renta", concepto: "Renta de la parcela" }] }; assert.equal(r("¿Cuánto se pagó de renta?", renta).consulta, "gasto"); assert.match(r("¿Cuánto se pagó de renta?", renta).texto, /\$4,000/); assert.equal(r("¿Cuánto se pagó de raya?").consulta, "pagado");
  // Y «pagamos la luz» tampoco es a la gente: el último gasto que lo dice, con su fecha.
  assert.equal(r("¿Cuándo pagamos la luz?", RANCHO).texto, "Lo último que dice «luz» es del miércoles 4 de noviembre (hace 35 días): $900, Luz."); assert.equal(r("¿Cuándo se pagó la renta?", RANCHO).texto, "No hay ningún trabajo ni gasto que diga «renta».");
  assert.match(r("¿Cuánto pagamos la luz?", RANCHO).texto, /de «luz»: \$900|«luz»[^]*\$900/); for (const f of ["¿Cuánto pagamos el sábado?", "¿Cuánto pagamos la semana pasada?", "¿Cuánto pagamos la última raya?"]) assert.equal(r(f).consulta, "pagado", f);
});
// 25 dic, otra tanda con los datos del rancho: lo que se dice de otro modo, y lo que se saltaba las fechas o el lugar.
test("lo_que_le_deben_a_la_bodega_son_sus_clientes_y_no_los_prestamos_del_personal", () => {
  const nota = (id, cliente, total) => nuevoEvento({ id, tipo: T_NOTA_ANTERIOR, cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U" }, azar: 0.3, datos: { clienteId: cliente.toLowerCase(), cliente, total, debe: total, fechaDeLaNota: "2026-11-20", folio: id, corte: "2026-12-01" } });
  const data = { eventos: [nota("n1", "Tienda Uno", 700), nota("n2", "Tienda Dos", 1300)], trabajadores: [{ id: "t1", nombre: "Beltrano" }], prestamos: [{ id: "p", trabajadorId: "t1", monto: 500, abonado: 0, estado: "activo" }] }, con = { pantallasDelRol: [...ADMIN, "pos", "caja-bodega", "nomina"], rol: "admin" };
  for (const f of ["¿Cuánto falta por cobrar de la bodega?", "¿Cuánto le deben a la bodega?", "¿Quién le debe a la bodega?"]) { const r = pregunta(f, data, con); assert.equal(r.consulta, "bodega", f); assert.equal(r.texto, "A la bodega le deben $2,000 en 2 clientes:\n· Tienda Dos: $1,300\n· Tienda Uno: $700", f); }
  assert.match(pregunta("¿Cuánto falta por cobrar de la bodega?", {}, { ...con, rol: "finanzas" }).texto, /ese dato no le llega a tu perfil/); assert.equal(pregunta("¿Cuánto falta por cobrar?", data, con).consulta, "cuentas"); assert.match(pregunta("¿Quién debe más?", data, con).texto, /Prestado al personal: \$500 a 1 persona/);
});
test("los_kilos_de_unas_fechas_son_los_de_esas_fechas", () => {
  const salio = (id, fecha, kg) => nuevaSalida({ id, datos: { fecha, cultivo: "Chile mirasol", parcelaId: "p53", siembraId: "s1", cliente: "Sr Beltrano", pesadas: [{ neto: kg, sinBascula: true }] }, quien: { id: "a", nombre: "A", rol: "admin" }, cuando: `${fecha}T18:00:00Z`, fecha, azar: kg / 9999 }).evento;
  const data = { ...RANCHO, eventos: [salio("s1k", "2026-11-10", 1500), salio("s2k", "2026-11-20", 500), salio("s3k", "2026-10-05", 300)] }, r = (f) => pregunta(f, data).texto;
  assert.equal(r("¿Cuántos kilos salieron en noviembre?"), "En noviembre de 2026 salieron 2,000 kg por báscula:\n· El 53 · Chile mirasol: 2,000 kg"); assert.match(r("¿Cuántos kilos de chile salieron en octubre?"), /^En octubre de 2026 salieron 300 kg de Chile por báscula:/);
  assert.equal(r("¿Cuántos kilos salieron esta semana?"), "Esta semana (del lunes 7 al miércoles 9) no salió nada por báscula. Lo último fue el viernes 20 de noviembre (hace 19 días): 500 kg."); assert.match(r("¿Cuántos kilos salieron de El 53?"), /^2026: 2,300 kg por báscula/);
  assert.match(r("¿Cuánto salió hoy?"), /^Hoy no salió nada por báscula\.[^]*Si preguntas por el dinero: «¿Cuánto dinero salió hoy\?»\./);
});
test("lo_mismo_dicho_de_otro_modo_se_contesta_igual", () => {
  const con = { pantallasDelRol: [...ADMIN, "nomina"], porPagarDeLaSemana: () => [{ concepto: "Raya de la semana", monto: 4000 }] }, data = { trabajadores: [{ id: "t1", nombre: "Beltrano", activo: true }], prestamos: [{ id: "p", trabajadorId: "t1", monto: 500, abonado: 100, estado: "activo" }] }, r = (f) => pregunta(f, data, con);
  for (const f of ["¿Cuánto me debe Beltrano?", "¿Cuánto nos debe Beltrano?", "¿Cuánto debe Beltrano?"]) assert.equal(r(f).texto, "Beltrano debe $400 de lo que se le prestó.", f);
  for (const f of ["¿Cuánto hemos prestado?", "¿A quién le prestamos?", "¿Cuánto hay en préstamos?"]) assert.equal(r(f).texto, "Prestado al personal: $400 a 1 persona (Beltrano $400).", f);
  for (const f of ["¿Cuánto ocupamos para el sábado?", "¿Cuánto se necesita para la raya?", "¿Cuánto necesitamos para la nómina?"]) assert.match(r(f).texto, /Falta por pagar: raya de la semana \$4,000\./, f);
  for (const f of ["¿Cuánta gente vino ayer?", "¿Cuántas personas vinieron ayer?", "¿Cuántos trabajadores vinieron ayer?"]) assert.equal(r(f).consulta, "hoy", f); assert.equal(r("¿Cuánto entró hoy?").consulta, "flujo");
  assert.equal(entenderPregunta("¿Cuánto trabajó Beltrano ayer?").consulta, "persona", "es de una persona: no se contesta con lo de todos");
});
test("lo_que_costo_un_trabajo_dicho_con_su_verbo_es_de_ese_trabajo", () => {   // «¿Cuánto costó desgranar?» contestaba lo de todo el rancho
  const act = (id, tipo, monto, parcelaId = "p4") => ({ id, fecha: "2026-12-03", parcelaId, tipo, costoMO: monto, costoInsumos: 0, costoMaq: 0, costoTotal: monto }), d = { ...RANCHO, actividades: [...RANCHO.actividades, act("x1", "Desgranar", 110), act("x2", "Siembra", 220), act("x3", "Sacar estacas", 330, "p53"), act("x4", "Sacar semilla", 440)] }, r = (f) => pregunta(f, d, { costoDe: (per) => costoDe(d, per) }).texto;
  assert.match(r("¿Cuánto costó desgranar?"), /de «desgranar»:\n· Trabajos de «desgranar»: \$110 en 1 registro\n/); assert.match(r("¿Cuánto nos costó sembrar el ajo?"), /^En Ajo 2026-2027, de «sembrar»:\n· Trabajos de «sembrar»: \$220 en 1 registro/); assert.match(r("¿Cuánto gastamos en sembrar?"), /«sembrar»: \$220/);
  assert.match(r("¿Cuánto costó sacar las estacas?"), /Trabajos de «sacar estacas»: \$330 en 1 registro/); assert.match(r("¿Cuánto nos ha costado deshierbar?"), /diga «deshierbar»\.\nEn lo que va de 2026 sí: \$3,000\./); assert.match(r("¿Cuánto costó cosechar el chile?"), /en Chile no hay ningún trabajo ni gasto que diga «cosechar»/); assert.match(r("¿Cuánto cuesta regar?"), /«regar»: \$700/);
  for (const f of ["¿Cuánto llevamos invertido en el ajo?", "¿Cuánto hemos invertido en ajo?"]) assert.match(r(f), /^Ajo 2026-2027/, f); assert.match(r("¿Cuánto costó hacer todo?"), /entre costo y gasto/);
});
test("la_cosa_que_se_nombra_antes_o_despues_de_gastar_no_se_salta", () => {   // «¿Cuánto diésel se ha gastado?» y «¿cuánto gasta el tractor?» contestaban lo de todo el rancho
  for (const f of ["¿Cuánto diésel se ha gastado?", "¿Cuánto diésel gastamos este mes?", "¿Cuánto diésel hemos gastado?"]) assert.match(deRancho(f).texto, /de «diésel»:\n· Gastos que dicen «diésel»: \$4,000 en 1 gasto/, f);
  assert.match(deRancho("¿Cuánto gasta el tractor?").texto, /«tractor»/); assert.match(deRancho("¿Cuánto gastó el rancho este mes?").texto, /el rancho lleva/); assert.match(deRancho("¿Cuánto dinero se ha gastado?").texto, /el rancho lleva/);
  assert.match(deRancho("¿Cuánta luz se gastó en noviembre?").texto, /de «luz»:\n· Gastos que dicen «luz»: \$900/); for (const f of ["¿Cuántas cabezas de ganado hay?", "¿Cuánto ganado tenemos?"]) assert.equal(entenderPregunta(f).consulta, null, f); assert.equal(entenderPregunta("¿Cuánto hemos ganado?").consulta, "resultado");
});
test("lo_que_se_le_ha_pagado_a_un_proveedor_son_sus_abonos", () => {
  const data = { creditos: [{ id: "c1", proveedor: "Agroinsumos del Norte", concepto: "Fertilizante", monto: 9000, estado: "activo", fecha: "2026-10-01", abonos: [{ id: "ab1", fecha: "2026-11-05", monto: 2000 }, { id: "ab2", fecha: "2026-12-04", monto: 1500 }] }, { id: "c2", proveedor: "Ferretería", concepto: "Alambre", monto: 500, estado: "activo", fecha: "2026-10-01", abonos: [] }] }, con = { pantallasDelRol: [...ADMIN, "nomina"] }, r = (f) => pregunta(f, data, con).texto;
  assert.equal(r("¿Cuánto le hemos pagado a Agroinsumos este año?"), "En lo que va de 2026 se le pagaron $3,500 a Agroinsumos del Norte:\n· Abonos a créditos: $3,500\nSe le deben $5,500.");
  assert.match(r("¿Cuánto le pagamos a Agroinsumos en noviembre?"), /^En noviembre de 2026 se le pagaron \$2,000 a Agroinsumos del Norte:/); assert.equal(r("¿Cuánto le hemos pagado a la Ferretería?"), "No hay ningún pago a Ferretería registrado en lo que va de 2026.\nSe le deben $500.");
  assert.match(r("¿Cuánto se debe de la luz?"), /^No hay ninguna deuda que diga «luz»\. Lo que sí hay:/);
});
// 25 dic: de una sola persona no sabía nada, y es lo que se pregunta el sábado. Es la misma cuenta de Pagos al personal (`semanaDePago`), y lo que hizo, de donde esté registrado.
test("de_una_persona_se_contesta_lo_que_le_toca_lo_que_hizo_y_si_vino", () => {
  const quien = { id: "u", nombre: "U", rol: "admin" }, act = (id, f, tipo, parcelaId = "p53") => ({ id: `${id}-${f}`, fecha: f, parcelaId, tipo, registradoPor: { tipo: "trabajador", id }, costoMO: 400, costoTotal: 400 });
  const eventos = [...registrarAusencia({ trabajadorId: "t2", desde: "2026-12-08", clase: "falta", causa: "Trámite", autorizo: "", quien, cuando: "2026-12-08T18:00:00Z", capturado: "2026-12-08T18:00:00Z", azar: 0.51 }).eventos,
    nuevoEvento({ id: "pg", tipo: "pago_personal", cuando: "2026-12-05T18:00:00Z", fecha: "2026-12-05", quien, azar: 0.5, datos: { a: { tipo: "trabajador", id: "t1", nombre: "Beltrano" }, trabajadorId: "t1", desde: "2026-11-30", hasta: "2026-12-06", monto: 300, medio: "efectivo" } })];
  const data = normalizeData(structuredClone({ parcelas: PARCELAS, trabajadores: [["t1", "Beltrano"], ["t2", "Zutano Uno"], ["t3", "Zutano Dos"]].map(([id, nombre]) => ({ id, nombre, sueldo_dia: 400, activo: true })), actividades: [act("t1", "2026-12-07", "Riego"), act("t1", "2026-12-08", "Deshierbe", "p4"), act("t1", "2026-12-03", "Riego"), act("t2", "2026-12-07", "Riego"), act("t3", "2026-12-08", "Riego")], eventos }));
  const con = { pantallasDelRol: [...ADMIN, "nomina", "mano-obra"], ahora: `${HOY}T18:00:00Z` }, r = (f) => pregunta(f, data, con);
  for (const f of ["¿Cuánto le toca a Beltrano?", "¿Cuánto ganó Beltrano esta semana?", "¿Cuánto lleva ganado Beltrano?"]) { const x = r(f); assert.equal(x.consulta, "persona", f); assert.equal(x.irA, "nomina"); assert.equal(x.texto, "Beltrano, esta semana (del lunes 7 al miércoles 9): le tocan $800 por 2 días.\n· Le faltan por recibir $800\n· El miércoles 9 nadie tiene nada registrado.", f); }
  assert.equal(r("¿Cuánto ganó Beltrano la semana pasada?").texto.split("\n").slice(0, 3).join("\n"), "Beltrano, la semana pasada (del lunes 30 al domingo 6): le tocaron $400 por 1 día.\n· Ya se le entregaron $300\n· Le faltan por recibir $100");
  for (const f of ["¿Qué hizo Beltrano esta semana?", "¿Dónde estuvo Beltrano esta semana?", "¿Cuántos días trabajó Beltrano esta semana?", "¿Cuánto trabajó Beltrano?"]) assert.equal(r(f).texto, "Beltrano, esta semana (del lunes 7 al miércoles 9): 2 días de trabajo.\n· Deshierbe en Rancho 4: martes 8\n· Riego en El 53: lunes 7\n· El miércoles 9 nadie tiene nada registrado.", f);
  assert.equal(r("¿Vino Beltrano ayer?").texto, "Sí: ayer, martes 8, Beltrano trabajó en Deshierbe (Rancho 4)."); assert.equal(r("¿Qué hizo Beltrano ayer?").texto, "Ayer, martes 8, Beltrano trabajó en Deshierbe (Rancho 4).");
  assert.equal(r("¿Vino Zutano Uno ayer?").texto, "No: ayer, martes 8, Zutano Uno tiene falta sin justificar."); assert.equal(r("¿Vino Beltrano hoy?").texto, "Hoy nadie tiene nada registrado. No se sabe si Beltrano vino.");
  assert.equal(r("¿Vino Beltrano el lunes?").texto, "Sí: el lunes 7, Beltrano trabajó en Riego (El 53)."); assert.equal(r("¿Vino Zutano Dos el lunes?").texto, "De Zutano Dos no hay nada registrado el lunes 7. No se sabe si vino.");
  assert.equal(r("¿Beltrano vino ayer?").texto, r("¿Vino Beltrano ayer?").texto); for (const f of ["Beltrano vino ayer", "Ya llegó Beltrano", "Beltrano faltó hoy"]) assert.equal(entenderPregunta(f), null, `${f}: es un registro, no una pregunta`); assert.equal(entenderPregunta("¿Quién vino ayer?").consulta, "hoy"); assert.equal(pregunta("¿Ya llegó el pedido?", data, con).clase, "no_se");
  assert.match(r("¿Cuánto ganó Beltrano ayer?").texto, /^Beltrano, ayer, martes 8: ganó \$400 por 1 día\./);
  // En lunes, «esta semana» es un solo día y sigue siendo la semana.
  const hastaElLunes = { ...data, actividades: data.actividades.filter(a => a.fecha <= "2026-12-07"), actividadesContables: data.actividadesContables.filter(a => a.fecha <= "2026-12-07") }, lunes = (f) => pregunta(f, hastaElLunes, { ...con, hoy: "2026-12-07", ahora: "2026-12-07T18:00:00Z" }).texto; assert.match(lunes("¿Cuánto le toca a Beltrano?"), /^Beltrano, esta semana \(lunes 7\): le tocan \$400 por 1 día\.\n· Le faltan por recibir \$400/); assert.match(lunes("¿Qué hizo Beltrano esta semana?"), /^Beltrano, esta semana \(lunes 7\): 1 día de trabajo\./);
  // Dos que se llaman igual: se pregunta cuál. Y quien no ve los pagos, tampoco aquí.
  assert.equal(r("¿Cuánto le toca a Zutano?").texto, "¿De quién: Zutano Uno o Zutano Dos? Pregúntalo con su nombre completo."); assert.equal(pregunta("¿Cuánto le toca a Beltrano?", data, { ...con, pantallasDelRol: ["eldia", "chat"] }).clase, "sin_permiso"); assert.equal(pregunta("¿Vino Beltrano ayer?", data, { ...con, pantallasDelRol: ["eldia", "chat"] }).consulta, "persona");
  const tocayos = { trabajadores: [{ id: "p1", nombre: "M de Perengano" }, { id: "p2", nombre: "Perengano Dos" }] }, q = (f) => pregunta(f, tocayos, con).texto; assert.match(q("¿Vino Perengano hoy?"), /^¿De quién: M de Perengano o Perengano Dos\?/); assert.match(q("¿Vino M de Perengano hoy?"), /^De M de Perengano no hay/, "ya se dijo completo: no se vuelve a preguntar"); assert.match(q("¿Vino Perengano Dos hoy?"), /^De Perengano Dos no hay/);
  const conSueldo = { trabajadores: [conSueldoSemanal({ id: "s1", nombre: "Mengano", sueldo_semana: 2400 }, { hoy: "2026-01-01" }), { id: "s2", nombre: "Perengano" }] }, su = (f, extra = con) => pregunta(f, conSueldo, extra);
  for (const f of ["¿Cuál es el sueldo de Mengano?", "¿Cuánto cobra Mengano?", "¿Cuánto gana Mengano?"]) assert.match(su(f).texto, /^Mengano gana \$2,400 por semana \(\$400 al día\)\.$/, f); assert.equal(su("¿Cuánto gana Perengano?").texto, "De Perengano falta decir su sueldo."); assert.equal(su("¿Cuánto gana Mengano?", { ...con, pantallasDelRol: ["eldia"] }).clase, "sin_permiso");
  assert.equal(r("¿Cuánto le toca a Fulano?").texto, "En el personal no hay nadie que se llame «Fulano»."); assert.equal(r("¿Cuánto debe Beltrano?").consulta, "cuentas"); assert.equal(r("¿Cuánto le pagamos a Beltrano la semana pasada?").consulta, "pagado"); assert.equal(r("¿Cuánto le toca a la gente?").consulta, "pagado");
  assert.doesNotMatch(pregunta("¿De qué color es el tractor?", data, { ...con, pantallasDelRol: ["eldia", "operacion", "chat"] }).texto, /le toca|gan[oó]|pag/, "a quien no ve los pagos no se le ofrece preguntar por ellos");
});
test("un_mes_se_cuenta_por_sus_dias_aunque_la_raya_quede_a_caballo", () => {   // el lunes 30 de noviembre es de la raya del 5 de diciembre: del mes completo salía «nadie tiene nada registrado»
  const semana = { desde: "2026-11-30", hasta: "2026-12-05" }, dia = (f, que) => ({ id: `r${f}`, fecha: f, tipo: que, parcelaId: "p53", costoMO: 350, costoInsumos: 0, costoMaq: 0, costoTotal: 350, trabajadorNombre: "BELTRANO", _deRaya: { documento: "d", hoja: "h", renglon: 1, semana } }), acts = [dia("2026-11-30", "Riego"), dia("2026-12-01", "Corte")];
  const liga = nuevoEvento({ id: "l", tipo: "persona_de_raya", cuando: "2026-12-06T18:00:00Z", fecha: "2026-12-06", quien: { id: "u", nombre: "U" }, azar: 0.4, datos: { nombre: "BELTRANO", trabajadorId: "t1" } });
  const data = { parcelas: PARCELAS, trabajadores: [["t1", "Beltrano"], ["t2", "Zutano Uno"], ["t3", "Zutano Dos"]].map(([id, nombre]) => ({ id, nombre, sueldo_dia: 350, activo: true })), eventos: [liga], actividadesContables: acts, costoRaya: { actividades: acts, entregas: [{ id: "raya-pago:d:h:1", clase: "nomina", documento: "d", hoja: "h", renglon: 1, fecha: "2026-12-05", semana, nombre: "BELTRANO", trabajadorId: "t1", efectivo: 700, transferencia: 0, abono: 0 }] } };
  const con = { pantallasDelRol: [...ADMIN, "nomina", "mano-obra"], ahora: `${HOY}T18:00:00Z` }, r = (f) => pregunta(f, data, con).texto;
  assert.doesNotMatch(r("¿Quién vino en noviembre?"), /lunes 30 nadie/); assert.match(r("¿Quién vino en noviembre?"), /Con todos los días que se han registrado: Beltrano/);
  assert.equal(r("¿Qué hizo Beltrano en noviembre?").split("\n").slice(0, 2).join("\n"), "Beltrano, en noviembre de 2026: 1 día de trabajo.\n· Riego en El 53: lunes 30"); assert.match(r("¿Cuánto ganó Beltrano en noviembre?"), /^Beltrano, en noviembre de 2026: ganó \$350 por 1 día\./);
  assert.match(r("¿Cuánto ganó Beltrano en diciembre?"), /^Beltrano, en diciembre de 2026 \(al 9\): ganó \$350 por 1 día\./); assert.match(r("¿Cuánto ganó Beltrano la semana pasada?"), /le tocaron \$700 por 2 días\.\n· Ya se le entregaron \$700/);
});
test("en_domingo_no_se_pregunta_por_quien_no_vino", () => {
  const data = { trabajadores: [{ id: "t1", nombre: "Beltrano", activo: true, sueldo_dia: 400 }, { id: "t2", nombre: "Zutano", activo: true, sueldo_dia: 400 }] }, con = { hoy: "2026-12-28", pantallasDelRol: [...ADMIN, "nomina"], ahora: "2026-12-28T18:00:00Z" }, r = (f) => pregunta(f, data, con).texto;
  for (const f of ["¿Quién trabajó el domingo?", "¿Quién vino ayer?"]) assert.match(r(f), /Con registro ese día: nadie\.\nEs domingo: a nadie le tocaba trabajar\.$/, f); assert.match(r("¿Quién faltó el domingo?"), /Es domingo: a nadie le tocaba trabajar\.$/); assert.doesNotMatch(r("¿Quién faltó el domingo?"), /no se sabe|Beltrano/);
  assert.match(r("¿Qué se hizo ayer?"), /^Ayer, domingo 27, no hay nada registrado\. Es domingo: a nadie le tocaba trabajar\.$/); assert.equal(r("¿Vino Beltrano ayer?"), "Ayer, domingo 27, a Beltrano no le tocaba trabajar, y no hay nada registrado ese día."); assert.match(r("¿Quién vino hoy?"), /no se sabe si vinieron/);
});

// 25 dic: «¿Cuánto SE LE debe a los proveedores?» contestaba lo que la gente le debe al rancho.
test("se_le_debe_a_alguien_es_lo_que_debe_el_rancho_y_a_la_gente_se_le_debe_su_semana", () => {
  const data = { creditos: [{ id: "c1", proveedor: "Semillas Uno", concepto: "x", monto: 5000, fecha: "2026-12-01", vencimiento: "2026-12-20", abonos: [] }], trabajadores: [{ id: "t1", nombre: "Persona Uno" }], prestamos: [{ id: "q1", trabajadorId: "t1", monto: 700, estado: "activo" }] };
  const raya = [{ de: "raya", concepto: "Raya de la semana (lo que falta entregar)", monto: "7200" }], con = { pantallasDelRol: [...ADMIN, "nomina"], porPagarDeLaSemana: () => raya };
  for (const f of ["¿Cuánto se le debe a los proveedores?", "¿Qué se le debe a los proveedores?", "¿Cuánto le debemos a los proveedores?"]) { const t = pregunta(f, data, con).texto; assert.match(t, /^Por pagar: \$5,000 en 1 deuda\./, f); assert.doesNotMatch(t, /Prestado|Por cobrar|a la gente/, f); }
  for (const f of ["¿Se le debe algo a alguien?", "¿A quién se le debe?", "¿A quién le debemos?"]) { const t = pregunta(f, data, con).texto; assert.match(t, /^Por pagar: \$5,000[^]*De esta semana, a la gente:\n· Raya de la semana \(lo que falta entregar\): \$7,200$/, f); }
  for (const f of ["¿Cuánto se le debe a la gente?", "¿Cuánto le debemos al personal?", "¿Qué les debemos a los trabajadores?"]) assert.equal(pregunta(f, data, con).texto, "De esta semana, a la gente:\n· Raya de la semana (lo que falta entregar): $7,200", f);
  assert.equal(pregunta("¿Cuánto se le debe a la gente?", data, { ...con, porPagarDeLaSemana: () => [] }).texto, "A la gente no se le debe nada, de lo registrado.");
  assert.match(pregunta("¿Cuánto se le debe a la gente?", data).texto, /con tu perfil/, "quien no ve los pagos al personal");
  assert.match(pregunta("¿Quién le debe al rancho?", data, con).texto, /Prestado al personal: \$700/, "y lo de ellos sigue siendo lo de ellos");
});

test("cuanta_gente_trabaja_aqui_dice_cuantos_y_quienes", () => {
  const data = { trabajadores: [{ id: "a", nombre: "Persona Uno" }, { id: "b", nombre: "Persona Dos", activo: true }, { id: "c", nombre: "Ya No Viene", activo: false }, { id: "d", nombre: "De Baja", _porBaja: true }], encargados: [{ id: "e", nombre: "Encargado Uno" }, { id: "f", nombre: "Encargado Antes", activo: false }] };
  for (const f of ["¿Cuántos trabajadores hay?", "¿Cuánta gente tenemos?", "¿Cuántas personas trabajan aquí?", "¿Quiénes trabajan en el rancho?", "¿Cuántos trabajadores tenemos en el rancho?", "¿Cuántos somos?"]) { const r = pregunta(f, data, { pantallasDelRol: ["equipo"] }); assert.equal(r?.consulta, "gente", f); assert.equal(r.texto, "Trabajan aquí 2 personas y 1 encargado:\nPersona Dos y Persona Uno.\nEncargado: Encargado Uno.", f); }
  assert.equal(pregunta("¿Cuántos trabajadores hay?", {}, { pantallasDelRol: ["equipo"] }).texto, "Todavía no hay nadie dado de alta en Personal.");
  for (const f of ["¿Cuánta gente vino hoy?", "¿Cuántos trabajadores vinieron ayer?", "¿Cuánta gente trabajó en Rancho 4?", "¿Quiénes trabajaron el lunes?"]) assert.notEqual(entenderPregunta(f)?.consulta, "gente", f);
});

// 25 dic: «¿quién trabajó en Rancho 1 esta semana?» contestaba la semana de todos, y «¿cuántas personas anduvieron en X ayer?» no la sabía.
test("quien_anduvo_en_una_parcela_dice_los_de_esa_parcela_con_sus_dias", () => {
  const G = [["t1", "Persona Uno"], ["t2", "Persona Dos"], ["t3", "Persona Tres"]].map(([id, nombre]) => ({ id, nombre })), a = (id, fecha, parcelaId, tipo, mas = {}) => ({ id: `${id}-${fecha}-${tipo}`, fecha, parcelaId, tipo, registradoPor: { tipo: "trabajador", id }, costoMO: 400, costoTotal: 400, ...mas });
  const actividades = [a("t1", "2026-12-07", "p4", "Riego"), a("t1", "2026-12-08", "p4", "Riego"), a("t2", "2026-12-07", "p4", "Riego"), a("t2", "2026-12-08", "p4", "Riego"), a("t3", "2026-12-08", "p4", "Deshierbe"), a("t3", "2026-12-09", "p1", "Deshierbe"), a("t1", "2026-12-09", null, "Limpieza", { esBodega: true, cultivoBodega: "Ajo" })];
  const data = { parcelas: [{ id: "p1", nombre: "Rancho 1" }, { id: "p4", nombre: "Rancho 4" }], trabajadores: G, actividades }, r = (f) => pregunta(f, data).texto;
  for (const f of ["¿Quién trabajó en Rancho 4 esta semana?", "¿Quiénes anduvieron en Rancho 4 esta semana?", "¿Cuántas personas trabajaron en Rancho 4 esta semana?", "¿Cuánta gente anduvo en Rancho 4 esta semana?", "¿Quién ha andado en Rancho 4 esta semana?"]) assert.equal(r(f), "Esta semana (del lunes 7 al miércoles 9), en Rancho 4 anduvieron 3 personas:\n· Persona Dos y Persona Uno: lunes 7 y martes 8 (Riego)\n· Persona Tres: martes 8 (Deshierbe)", f);
  assert.equal(r("¿Cuántas personas anduvieron en Rancho 4 ayer?"), r("¿Quién trabajó ayer en Rancho 4?")); assert.match(r("¿Quién anduvo ayer en Rancho 4?"), /^Ayer, martes 8, en Rancho 4:\n· Riego: Persona [^\n]+\n· Deshierbe: Persona Tres$/);
  assert.equal(r("¿Quién trabajó en la bodega esta semana?"), "Esta semana (del lunes 7 al miércoles 9), en la bodega anduvo 1 persona:\n· Persona Uno: miércoles 9 (Limpieza)");
  assert.match(r("¿Quién trabajó en Rancho 4 en noviembre?"), /^En noviembre de 2026, en Rancho 4 no hay trabajo registrado\. Eso no quiere decir que nadie fue\./);
  assert.match(r("¿Quién trabajó esta semana?"), /^Esta semana[^\n]*, de 3 personas:/, "sin decir dónde, la semana de todos");
});

// 25 dic: «¿cuánto le falta a Fulano por pagar?» contestaba las deudas del rancho.
test("lo_del_prestamo_de_una_persona_se_contesta_de_su_prestamo", () => {
  const data = { trabajadores: [{ id: "t1", nombre: "Persona Uno" }, { id: "t2", nombre: "Persona Dos" }, { id: "t3", nombre: "Persona Tres" }], creditos: [{ id: "c1", proveedor: "Semillas Uno", concepto: "x", monto: 5000, fecha: "2026-12-01", abonos: [] }],
    prestamos: [{ id: "q1", trabajadorId: "t1", monto: 1000, abonado: 300, estado: "activo", fecha: "2026-11-05", autorizacion: { condiciones: "Empieza a pagar en mayo", abonoSemanal: null } }, { id: "q2", trabajadorId: "t2", monto: 500, abonado: 500, estado: "pagado", fecha: "2026-11-01" }] }, con = { pantallasDelRol: [...ADMIN, "nomina"] };
  for (const f of ["¿Cuánto le falta a Persona Uno por pagar?", "¿Cuánto le presté a Persona Uno?", "¿Cuánto se le prestó a Persona Uno?", "¿Cuándo empieza a pagar Persona Uno?", "¿Ya pagó Persona Uno su préstamo?", "¿Cuánto le hemos prestado a Persona Uno?"]) { const r = pregunta(f, data, con); assert.equal(r?.consulta, "persona", f); assert.equal(r.texto, "Persona Uno debe $700 de $1,000 que se le prestaron. Ha abonado $300.\nSe quedó en: Empieza a pagar en mayo. No se le descuenta solo.", f); }
  assert.equal(pregunta("¿Cuánto le falta a Persona Dos por pagar?", data, con).texto, "Persona Dos no debe nada: ya abonó los $500 que se le prestaron."); assert.equal(pregunta("¿Cuánto le presté a Persona Tres?", data, con).texto, "A Persona Tres no se le ha prestado nada, de lo registrado.");
  assert.equal(pregunta("¿Cuánto le presté a Persona Uno?", data).clase, "sin_permiso"); assert.equal(entenderPregunta("¿Cuánto falta por pagar?").consulta, "cuentas"); assert.equal(entenderPregunta("¿A quién le prestamos?").consulta, "cuentas");
  assert.match(pregunta("¿Cuánto falta por pagarle a Persona Uno?", data, con).texto, /no hay nada registrado que se le deba|no hay nada registrado que le toque/, "eso es lo que se le debe a él, no su préstamo");
});

// 25 dic: el flujo decía que salieron $4,800 en gasolina para el almacén, y a «¿cuánto se gastó en gasolina?» se contestaba que nada, sin decirlo.
test("lo_comprado_para_el_almacen_se_dice_aunque_todavia_no_sea_gasto", () => {
  const data = { inventario: [{ id: "i1", nombre: "Gasolina" }, { id: "i2", nombre: "Urea" }], entradas_inv: [{ id: "e1", insumoId: "i1", fecha: "2026-12-03", cantidad: 200, costo_total: 4800 }, { id: "e2", insumoId: "i2", fecha: "2026-12-04", cantidad: 10, costo_total: 900 }, { id: "e3", insumoId: "i1", fecha: "2026-10-04", cantidad: 1, costo_total: 25 }] };
  assert.match(pregunta("¿Cuánto se gastó en gasolina este mes?", data).texto, /no hay ningún trabajo ni gasto que diga «gasolina»\.[^]*\nPara el almacén se compró en esas fechas: \$4,800\. Cuenta como gasto cuando se usa\.$/);
  assert.doesNotMatch(pregunta("¿Cuánto se gastó en diésel este mes?", data).texto, /almacén/); assert.doesNotMatch(pregunta("¿Cuánto se gastó en gasolina en Rancho 4 este mes?", data).texto, /almacén/, "lo del almacén no es de una parcela");
});

// 25 dic: «¿quién anda en la bodega?», «¿quién no vino?», sin decir el día, no se entendían. Lo que se pregunta como de ahorita es de hoy.
test("lo_que_se_pregunta_de_ahorita_es_de_hoy", () => {
  const G = [["t1", "Persona Uno"], ["t2", "Persona Dos"]].map(([id, nombre]) => ({ id, nombre })), a = (id, fecha, mas) => ({ id: `${id}-${fecha}`, fecha, parcelaId: null, registradoPor: { tipo: "trabajador", id }, costoMO: 400, costoTotal: 400, ...mas });
  const data = { parcelas: [{ id: "p4", nombre: "Rancho 4" }], trabajadores: G, actividades: [a("t1", "2026-12-09", { tipo: "Riego", parcelaId: "p4" }), a("t2", "2026-12-08", { tipo: "Limpieza", esBodega: true, cultivoBodega: "Ajo" })] }, r = (f) => pregunta(f, data)?.texto;
  for (const f of ["¿Quién anda en Rancho 4?", "¿Quiénes andan en Rancho 4?", "¿Quién está en Rancho 4?", "¿Quiénes están trabajando en Rancho 4 ahorita?", "¿Quién hay en Rancho 4?"]) assert.equal(r(f), "Hoy, en Rancho 4:\n· Riego: Persona Uno", f);
  assert.equal(r("¿Quién anda en la bodega?"), "Hoy, no hay trabajo registrado en la bodega. Eso no quiere decir que nadie fue.");
  for (const f of ["¿Quién no vino?", "¿Quiénes faltaron?", "¿Quién no vino a trabajar?"]) assert.equal(r(f), r("¿Quién faltó hoy?"), f); for (const f of ["¿Quién vino?", "¿Quiénes están trabajando ahorita?", "¿Quién anda trabajando?"]) assert.equal(r(f), r("¿Quién vino hoy?"), f);
  assert.equal(r("¿Dónde está Persona Uno?"), r("¿Dónde anda Persona Uno?")); assert.equal(entenderPregunta("¿Quién está de vacaciones?").consulta, "vacaciones"); assert.notEqual(entenderPregunta("¿Quién está enfermo?")?.consulta, "hoy");
  assert.equal(pregunta("¿Cuánto se pagó el sábado pasado?", data, { pantallasDelRol: [...ADMIN, "nomina"] }).consulta, "pagado");
});

// 25 dic: con la fecha en medio («¿cuánto pagamos este mes de renta?») se buscaba un pago a una persona que se llamara «renta».
test("lo_pagado_de_una_cosa_se_entiende_con_la_fecha_en_medio", () => {
  for (const f of ["¿Cuánto pagamos este mes de renta?", "¿Cuánto pagamos ayer de luz?", "¿Cuánto se pagó en noviembre de luz?", "¿Cuánto pagamos esta semana de fletes?", "¿Cuánto pagamos el mes pasado por la renta?", "¿Cuánto se pagó el sábado pasado de gasolina?"]) assert.equal(entenderPregunta(f).consulta, "gasto", f);
  for (const f of ["¿Cuánto pagamos el sábado a la gente?", "¿Cuánto pagamos el sábado de raya?", "¿Cuánto se pagó el sábado de aguinaldo?", "¿Cuánto se pagó en noviembre de 2025?", "¿Cuánto pagamos este mes de sueldos?", "¿Cuánto pagamos el sábado pasado?"]) assert.equal(entenderPregunta(f).consulta, "pagado", f);
});

// 25 dic: «¿en qué se fue el dinero?» es como se pregunta en qué se gastó, y no la sabía. Y lo de la bodega no trae lo general del rancho.
test("en_que_se_fue_el_dinero_pregunta_por_lo_gastado", () => {
  for (const f of ["¿En qué se fue el dinero este mes?", "¿Cuánto se nos fue en cintilla este año?", "¿En qué se nos va más dinero?", "cuánto se ha ido en deshierbe", "¿A dónde se fue la lana de noviembre?", "¿En qué se nos ha ido más?"]) assert.equal(entenderPregunta(f)?.consulta, "gasto", f);
  for (const f of ["¿A qué hora se fue Juan?", "¿En qué se fue el chile?", "¿Quién se fue temprano?", "¿Cuándo se va la cuadrilla?"]) assert.notEqual(entenderPregunta(f)?.consulta, "gasto", f);
  assert.match(pregunta("¿Cuánto se nos fue en deshierbe este mes?", RANCHO, { costoDe: (per) => costoDe(RANCHO, per) }).texto, /«deshierbe»/, "y de qué cosa, si la dice");
});
test("lo_gastado_en_la_bodega_no_trae_lo_general_del_rancho", () => {
  const g = (id, costoMO, dr) => ({ id, fecha: "2026-12-05", tipo: "Trabajo", esBodega: true, cultivoBodega: "__general__", costoMO, costoTotal: costoMO, ...(dr ? { _deRaya: dr } : {}) }), data = { ...RANCHO, actividades: [...RANCHO.actividades, g("g1", 5000, { lugar: "GEN" }), g("g2", 700, { general: { que: "bodega" } }), { id: "g3", fecha: "2026-12-05", tipo: "Seleccionar", esBodega: true, cultivoBodega: "Ajo", costoMO: 300, costoTotal: 300 }] };
  const t = pregunta("¿Cuánto se ha gastado en la bodega este mes?", data, { costoDe: (per) => costoDe(data, per) }).texto;
  assert.match(t, /Trabajo de bodega: \$300/); assert.match(t, /Trabajo general de la bodega: \$700/); assert.doesNotMatch(t, /5,000|5,700/, "supervisar el rancho no es de la bodega");
});

// 25 dic, preguntándole con los datos del rancho lo que se pregunta un sábado.
test("el_gas_no_es_el_ganado_ni_un_gasto_cualquiera", () => {
  const data = { ...RANCHO, actividades: [...RANCHO.actividades, { id: "v1", fecha: "2026-12-05", tipo: "Pastura y ganado", costoMO: 800, costoTotal: 800, esBodega: true, cultivoBodega: "__general__" }, { id: "h1", fecha: "2026-12-05", tipo: "Sacar hule", costoMO: 60, costoTotal: 60, parcelaId: "p4" }],
    egresos: [...RANCHO.egresos, { id: "g1", fecha: "2026-12-05", monto: 350, categoria: "servicios", concepto: "Gas para el montacargas" }, { id: "g2", fecha: "2026-12-05", monto: 1700, categoria: "otro", concepto: "Gastos del lunes" }, { id: "g3", fecha: "2026-12-05", monto: 90, categoria: "otro", concepto: "Gasolina de la moto" }] }, r = (f) => pregunta(f, data, { costoDe: (per) => costoDe(data, per) }).texto;
  const g = r("¿Cuánto gastamos en gas este mes?"); assert.match(g, /Gastos que dicen «gas»: \$350 en 1 gasto/); assert.doesNotMatch(g, /Trabajos de «gas»|1,700|2,140|\$90/);
  assert.match(r("¿Cuánto gastamos en gasolina este mes?"), /\$90 en 1 gasto/); for (const f of ["¿Cuánto llevamos en hule este mes?", "¿Cuánto llevamos en hules este mes?"]) assert.match(r(f), /\$60 en 1 registro/, f); assert.match(r("¿Cuánto pagamos de luz en noviembre?"), /\$900/);
});
test("cuanta_gente_hubo_un_dia_se_contesta_de_ese_dia", () => { for (const f of ["¿Cuánta gente hubo el lunes?", "¿Cuántos hubo ayer?", "¿cuánta gente anduvo hoy?", "¿Cuántas personas hubo el 3 de diciembre?"]) assert.equal(entenderPregunta(f)?.consulta, "hoy", f); });
test("quien_nos_debe_dice_tambien_lo_que_le_deben_a_la_bodega_a_quien_la_puede_ver", () => {
  const nota = (id, cliente, total) => nuevoEvento({ id, tipo: T_NOTA_ANTERIOR, cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U" }, azar: 0.3, datos: { clienteId: cliente.toLowerCase(), cliente, total, debe: total, fechaDeLaNota: "2026-11-20", folio: id, corte: "2026-12-01" } }), data = { eventos: [nota("n1", "Tienda Uno", 700), nota("n2", "Tienda Dos", 1300)] };
  for (const f of ["¿Quién nos debe?", "¿Cuánto falta por cobrar?"]) assert.match(pregunta(f, data, { pantallasDelRol: [...ADMIN, "caja-bodega"], rol: "admin" }).texto, /Por cobrar: nada pendiente[^]*A la bodega le deben sus clientes \$2,000 \(2\)\. Va en la cuenta de la bodega\./, f);
  assert.doesNotMatch(pregunta("¿Quién nos debe?", data, { pantallasDelRol: ["consignaciones"], rol: "finanzas" }).texto, /bodega/, "quien no ve la bodega no se entera"); assert.doesNotMatch(pregunta("¿Cuánto debemos?", data, { pantallasDelRol: [...ADMIN, "caja-bodega"], rol: "admin" }).texto, /sus clientes/);
});
test("lo_que_se_le_debe_a_alguien_dice_si_se_paga_con_cosecha", () => {
  const d = (id, monto, formaPago) => ({ id, proveedor: "Sr Inventado", monto, fecha: "2026-10-01", formaPago, concepto: "Préstamo", abonos: [] });
  assert.match(pregunta("¿Cuánto se le debe al Sr Inventado?", { creditos: [d("c1", 700, "cosecha"), d("c2", 300, "cosecha")] }).texto, /^Al Sr Inventado se le debe \$1,000 en 2 deudas\. Todo se paga con cosecha, no con dinero\./);
  assert.match(pregunta("¿Cuánto se le debe al Sr Inventado?", { creditos: [d("c1", 700, "cosecha"), d("c2", 300, "dinero")] }).texto, /en 2 deudas\. Con dinero \$300 · con cosecha \$700\./);
  assert.match(pregunta("¿Cuánto se le debe a Agroinsumos?", { creditos: [{ ...d("c1", 700, "dinero"), proveedor: "Agroinsumos" }] }).texto, /^A Agroinsumos se le debe \$700 en 1 deuda\.\n/);
});
test("las_vacaciones_que_pago_la_raya_no_son_trabajos_de_vacaciones", () => {
  const v = (id, fecha) => ({ id, fecha, tipo: "Vacaciones", costoMO: 500, costoTotal: 500, trabajadorNombre: "PERSONA UNO", _deRaya: { ausencia: "Vacaciones" }, _ausencia: true }), data = { ...RANCHO, actividadesContables: [...RANCHO.actividades, v("v1", "2026-12-01"), v("v2", "2026-12-02")] };
  const t = pregunta("¿Cuánto se pagó de vacaciones este mes?", data, { costoDe: (per) => costoDe(data, per) }).texto; assert.match(t, /Lo que la raya pagó como «vacaciones»: \$1,000 en 2 días/); assert.doesNotMatch(t, /Trabajos de/);
});
test("lo_que_hicieron_las_cuadrillas_es_de_ellas_y_no_de_toda_la_gente", () => {
  const a = (id, fecha, tipo, trabajadorNombre, mas = {}) => ({ id, fecha, tipo, trabajadorNombre, parcelaId: "p4", costoMO: 100, costoTotal: 100, _deRaya: {}, ...mas });
  const data = { ...RANCHO, actividadesContables: [a("1", "2026-11-10", "Riego", "PERSONA UNO"), a("2", "2026-11-11", "Corte", "Cuadrilla Inventada", { _deRaya: { cuenta: { personas: 12 } } }), a("4", "2026-11-12", "Deshierbe", "Cuadrilla Inventada", { _deRaya: {} }), a("3", "2026-11-17", "Cuadrilla", "Cuadrilla Inventada", { parcelaId: null, costoTotal: 900, _deRaya: { cuenta: { personas: 9 } } })] };
  const t = pregunta("¿Qué hicieron las cuadrillas en noviembre?", data).texto; assert.match(t, /^En noviembre de 2026, las cuadrillas:/); assert.match(t, /· Corte en Rancho 4: 1 día, hasta 12 personas/); assert.match(t, /· Sin decir qué hicieron ni en dónde: 1 día, hasta 9 personas/); assert.match(t, /· Deshierbe en Rancho 4: 1 día(\n|$)/, "de cuántos eran no hay nada escrito: no se dice que era una persona"); assert.doesNotMatch(t, /Riego/);
  assert.match(pregunta("¿Qué hicieron las cuadrillas en octubre?", data).texto, /^En octubre de 2026 no hay trabajo de cuadrillas registrado/);
});
test("que_cultivo_dejo_mas_se_contesta_ciclo_por_ciclo_y_diciendo_lo_que_no_se_sabe", () => {
  for (const f of ["¿Cuál es el cultivo que más dejó?", "¿Qué cultivo dejó más?", "¿Qué cultivo es el más rentable?"]) {
    const t = deRancho(f).texto; assert.match(t, /^Lo que dejó cada cultivo, lo vendido menos su costo directo:\n· Ajo 2025-2026: se vendió \$50,000 y no hay costo registrado: no se sabe cuánto quedó\n· Chile 2026: \$6,000 a favor \(se vendió \$9,000 y costó \$3,000\)/, f); assert.match(t, /Sin ventas a su nombre: Ajo 2026-2027/);
  }
});

// 25 dic: «¿cuánto dio la bodega en noviembre?» contestaba los kilos de la báscula, y «¿cuánto le hemos prestado a la bodega?», lo prestado al personal.
test("el_dinero_entre_la_bodega_y_el_rancho_se_contesta_con_ese_dinero", () => {
  const x = (fecha, monto) => ({ id: `${fecha}${monto}`, fecha, monto }), data = { eventos: deLaBodega(), conLaBodega: { hay: true, desde: "2025-12-29", vendido: [], entrego: [x("2026-11-05", 4000), x("2026-11-20", 1000), x("2026-12-03", 300)], presto: [x("2026-11-09", 700)], antes: { vendido: 0, entrego: 9000, presto: 50, desde: "2025-01-04", hasta: "2025-12-28" } } }, con = { pantallasDelRol: [...ADMIN, "caja-bodega"], rol: "admin" };
  for (const f of ["¿Cuánto dio la bodega en noviembre?", "¿Cuánto nos entregó la bodega en noviembre?", "¿Cuánto dinero le ha dado la bodega al rancho en noviembre?"]) { const r = pregunta(f, data, con); assert.equal(r.consulta, "bodega", f); assert.equal(r.texto, "En noviembre de 2026 la bodega le entregó al rancho $5,000 en 2 días.\nEl rancho le puso a ella $700.", f); }
  assert.match(pregunta("¿Cuánto nos ha entregado la bodega este año?", data, con).texto, /^En lo que va de 2026 la bodega le entregó al rancho \$5,300 en 3 días\./);
  for (const f of ["¿Cuánto le hemos prestado a la bodega?", "¿Cuánto le hemos dado a la bodega este año?"]) assert.match(pregunta(f, data, con).texto, /^En lo que va de 2026 el rancho le puso a la bodega \$700 en 1 día\.\nElla le entregó \$5,300\./, f);
  assert.match(pregunta("¿Cuánto nos entregó la bodega en 2025?", data, con).texto, /Del 4 ene al 28 dic 2025 había entregado \$9,000: no está en el flujo/);
  assert.doesNotMatch(pregunta("¿Cuánto ajo le hemos mandado a la bodega?", data, con).texto, /le puso a la bodega|le entregó al rancho/, "eso es producto, no dinero"); assert.match(pregunta("¿Cuánto nos ha entregado la bodega este año?", {}, { ...con, rol: "finanzas" }).texto, /no le llega a tu perfil/);
});
test("cuanto_cuesta_un_trabajo_o_un_cultivo_tambien_pregunta_por_lo_gastado", () => {
  for (const f of ["¿Cuánto cuesta el deshierbe del chile?", "¿Cuánto cuesta el chile?", "¿Cuánto cuestan las estacas?"]) assert.equal(entenderPregunta(f)?.consulta, "gasto", f); assert.match(deRancho("¿Cuánto cuesta el deshierbe del chile?").texto, /\$3,000/);
  assert.equal(entenderPregunta("¿Cuánto cuesta el kilo de ajo?")?.consulta, "costoHa"); assert.equal(entenderPregunta("¿Cuánto cuesta la hectárea de ajo?")?.consulta, "costoHa");
});
test("lo_que_se_ha_hecho_en_una_parcela_sin_decir_fechas_es_lo_de_su_ciclo", () => {
  for (const f of ["¿Qué se ha hecho en Rancho 4?", "¿Qué se le ha hecho a Rancho 4?"]) { const r = deRancho(f); assert.equal(r.consulta, "hoy", f); assert.match(r.texto, /^En Rancho 4, desde el 3 dic 2026 \(Ajo 2026-2027\):\n· Riego: 1 día/, f); }
  assert.match(deRancho("¿Qué se le ha hecho a la cosa esa?").texto, /De qué parcela|de qué días/);
});
test("cuantos_andan_en_un_lugar_y_cuanto_se_va_a_ocupar", () => {
  for (const f of ["¿Cuántas personas andan en Rancho 4?", "¿Cuánta gente hay en la bodega?", "¿Quién anda en Rancho 4?"]) assert.equal(entenderPregunta(f)?.consulta, "hoy", f); assert.equal(entenderPregunta("¿Cuántos trabajadores hay?")?.consulta, "gente");
  for (const f of ["¿Cuánto se va a ocupar el sábado?", "¿Cuánto vamos a necesitar para la raya?", "¿Cuánto hay que juntar para el sábado?"]) assert.equal(entenderPregunta(f)?.consulta, "pagado", f);
});
test("lo_que_falta_por_regar_empieza_por_lo_que_esta_sembrado", () => {
  const t = pregunta("¿Qué falta por regar?", { ...RANCHO, parcelas: [...RANCHO.parcelas, { id: "p9", nombre: "Vacía", hectareas: 1 }], actividades: [{ id: "r1", fecha: "2026-01-07", parcelaId: "p9", tipo: "Riego", costoMO: 1, costoTotal: 1 }, { id: "r2", fecha: "2026-06-01", parcelaId: "p53", tipo: "Riego", costoMO: 1, costoTotal: 1 }, { id: "r3", fecha: "2026-12-03", parcelaId: "p4", tipo: "Riego", costoMO: 1, costoTotal: 1 }] }).texto;
  assert.match(t, /^Último riego registrado de lo que hoy tiene algo sembrado:\n· Rancho 4: el jueves 3 de diciembre \(hace 6 días\)/); assert.match(t, /Otras 2 parcelas no tienen nada sembrado\./); assert.doesNotMatch(t, /Vacía/);
});

// 25 dic: «¿cuánto fue de raya en noviembre?» contestaba quién vino y quién no: «cuánto» no es «cuántos».
test("cuanto_no_es_cuantos", () => {
  for (const f of ["¿Cuánto fue de raya en noviembre?", "¿Cuánto fue la raya la semana pasada?", "¿Cuánto fue de nómina en noviembre?"]) assert.equal(entenderPregunta(f)?.consulta, "pagado", f);
  for (const f of ["¿Cuánto hay en la caja chica?", "¿Cuánto fue de luz en noviembre?", "¿Cuánto hay en el banco?"]) assert.notEqual(entenderPregunta(f)?.consulta, "hoy", f);
  for (const f of ["¿Cuántos fueron a Rancho 4 en noviembre?", "¿Cuántos anduvieron el lunes en la bodega?", "¿Cuánta gente anduvo ayer en Rancho 4?", "¿Cuántos andan en Rancho 4?"]) assert.equal(entenderPregunta(f)?.consulta, "hoy", f);
});
test("cuanto_vamos_a_pagar_de_aguinaldo_es_del_aguinaldo", () => { for (const f of ["¿Cuánto vamos a pagar de aguinaldo?", "¿Cuánto hay que dar de aguinaldo?", "¿Cuánto va a ser de aguinaldo?"]) assert.equal(entenderPregunta(f)?.consulta, "aguinaldo", f); assert.equal(entenderPregunta("¿Cuánto dimos de aguinaldo?")?.consulta, "pagado"); });
test("lo_gastado_en_el_tractor_trae_los_dias_que_se_reparo", () => {
  const rep = (id, escrito, costoMO) => ({ id, fecha: "2026-12-05", tipo: "Arreglar maquinaria", esBodega: true, cultivoBodega: "__general__", trabajadorNombre: "PERSONA UNO", costoMO, costoTotal: costoMO, _deRaya: { escrito, general: { que: "mantenimiento" } } }), data = { ...RANCHO, actividadesContables: [...RANCHO.actividades, rep("m1", "GO1 TRAC ALTO", 600), rep("m2", "GO1 SUBURBAN", 90)] };
  const t = pregunta("¿Cuánto se ha gastado en el tractor este mes?", data, { costoDe: (per) => costoDe(data, per) }).texto; assert.match(t, /Trabajos de «tractor»: \$600 en 1 registro/); assert.doesNotMatch(t, /\$690|\$90/);
  assert.match(pregunta("¿Cuánto se ha gastado en la suburban este mes?", data, { costoDe: (per) => costoDe(data, per) }).texto, /Trabajos de «suburban»: \$90 en 1 registro/);
});

// 25 dic: «¿cuánto GASTÓ la bodega?» contestaba lo que el rancho trabajó en ella, y «¿cuánto se les debe a los proveedores de la bodega?», su cuenta con el rancho.
const LIBRO = (dias) => nuevoEvento({ tipo: "bod_mes_excel", cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U", rol: "admin" }, azar: 0.1, datos: { mes: "2026-11", hasta: "2026-11-30", dias } }), CON_BODEGA = { pantallasDelRol: [...ADMIN, "pos", "caja-bodega"], rol: "admin" };
test("lo_que_gasto_compro_y_gano_la_bodega_sale_de_sus_libros", () => {
  const data = { ...RANCHO, eventos: [LIBRO([{ dia: 12, fecha: "2026-11-12", ventas: 5000, transferencia: 0, creditos: 0, provCompra: 2000, gastosExternos: 100, gastosInternos: 50, sueldos: 300, lonches: 40 }, { dia: 13, fecha: "2026-11-13", ventas: 3000, transferencia: 0, creditos: 0, provCompra: 500, gastosExternos: 10, gastosInternos: 0, sueldos: 0, lonches: 0 }])] }, r = (f, con = CON_BODEGA) => pregunta(f, data, { ...con, costoDe: (per) => costoDe(data, per) });
  for (const f of ["¿Cuánto gastó la bodega en noviembre?", "gastos de la bodega en noviembre", "¿Cuánto ha gastado la bodega en noviembre?"]) { const x = r(f); assert.equal(x.consulta, "bodega", f); assert.equal(x.texto, "En noviembre de 2026 la bodega gastó $500: gastos $160, sueldos $300 y lonches $40.\nAparte compró $2,500 de mercancía: no es gasto, es lo que vende.", f); }
  assert.match(r("¿Cuánto compró la bodega en noviembre?").texto, /^En noviembre de 2026 la bodega compró \$2,500 de mercancía\./);
  assert.equal(r("¿Cuánto ganó la bodega en noviembre?").texto, "En noviembre de 2026 la bodega vendió $8,000, compró $2,500 de mercancía y gastó $500.\nCuánto ganó no se sabe: sus libros no dicen lo que costó cada cosa que vendió.");
  assert.match(r("¿Cuánto gastó la bodega en octubre?").texto, /^En octubre de 2026 no hay nada registrado de lo que gastó la bodega\./);
  assert.equal(r("¿Cuánto hemos gastado en la bodega este mes?").consulta, "gasto", "lo que el rancho trabajó ahí"); assert.equal(pregunta("¿Cuánto gastó la bodega en noviembre?", data, { pantallasDelRol: ["contabilidad"], rol: "admin" }).clase, "sin_permiso");
});
test("lo_que_se_les_debe_a_los_proveedores_de_la_bodega", () => {
  const s = (proveedorId, proveedor, debe) => nuevoEvento({ id: proveedorId, tipo: T_SALDO_PROVEEDOR, cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U" }, azar: 0.3, datos: { proveedorId, proveedor, debe, corte: "2026-12-01" } }), data = { eventos: [s("a", "Proveedor Uno", 300), s("b", "Proveedor Dos", 600)] };
  for (const f of ["¿Cuánto se les debe a los proveedores de la bodega?", "¿Cuánto debe la bodega a sus proveedores?", "¿A quién le debe la bodega?"]) assert.equal(pregunta(f, data, CON_BODEGA).texto, "La bodega les debe $900 a 2 proveedores:\n· Proveedor Dos: $600\n· Proveedor Uno: $300", f);
  assert.match(pregunta("¿Cuánto le debe la bodega al rancho?", data, CON_BODEGA).texto, /cuenta de la bodega con el rancho/); assert.match(pregunta("¿A quién le debe la bodega?", {}, CON_BODEGA).texto, /no le debe nada a ningún proveedor/);
});
// «¿Cuánto guajillo se vendió?» contestaba todo lo vendido por el rancho; y «no hay ninguna venta de ajo», con la bodega vendiéndolo.
test("lo_vendido_de_un_producto_dice_tambien_lo_que_vendio_la_bodega", () => {
  const h = nuevoEvento({ tipo: "bod_historico", cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U", rol: "admin" }, azar: 0.2, datos: { mes: "2026-11", ventas: 8000, tickets: 4, gastos: 0, porForma: {}, rancho: { kilos: 0, importe: 0 }, terceros: { kilos: 90, importe: 8000 }, sinOrigen: 0, productos: [{ nombre: "CHILE GUAJILLO", origen: "terceros", kilos: 50, importe: 6000 }, { nombre: "AJO #8", origen: "terceros", kilos: 40, importe: 2000 }], origen: { hasta: "2026-12-01" } } }), data = { ...RANCHO, eventos: [LIBRO([{ dia: 12, fecha: "2026-11-12", ventas: 8000, transferencia: 0 }]), h] }, r = (f, con = CON_BODEGA) => pregunta(f, data, { ...con, costoDe: (per) => costoDe(data, per) }).texto;
  const g = r("¿Cuánto guajillo se vendió en noviembre?"); assert.match(g, /no hay ninguna venta que diga «guajillo»/); assert.match(g, /La bodega vendió \$6,000 de guajillo \(50 kg\)/); assert.doesNotMatch(g, /\$9,000 de ventas/);
  assert.match(r("¿Cuánto ajo se vendió en noviembre?"), /No hay ninguna venta registrada[^]*La bodega vendió \$2,000 de ajo/); assert.match(r("¿Cuántos kilos de guajillo se vendieron en noviembre?"), /La bodega vendió \$6,000 de guajillo/);
  assert.match(r("¿Cuánto chile guajillo se vendió en noviembre?"), /La bodega vendió \$6,000 de guajillo \(50 kg\)/); assert.doesNotMatch(r("¿Cuánto chile nos compró el Sr Inventado en noviembre?"), /La bodega vendió/, "se preguntó de un cliente del rancho");
  assert.match(r("¿Cuánto guajillo se vendió en octubre?"), /no hay ninguna venta que diga «guajillo»/); assert.doesNotMatch(r("¿Cuánto ajo se vendió en noviembre?", { pantallasDelRol: ["contabilidad"], rol: "finanzas" }), /La bodega vendió/, "quien no la ve no se entera");
});
test("cuando_fue_la_ultima_venta_dice_su_dia_y_no_el_total", () => {
  assert.equal(deRancho("¿Cuándo fue la última venta?").texto, "Lo último vendido es del miércoles 2 de diciembre (hace 7 días): $500, Chatarra."); assert.match(deRancho("¿Cuándo vendimos el chile?").texto, /^Lo último vendido en Chile es del martes 10 de noviembre \(hace 29 días\): \$9,000/);
  assert.match(deRancho("¿Cuándo vendimos el frijol?").texto, /No hay ninguna venta registrada en Frijol\./);
});
test("lo_que_nos_han_prestado_no_es_lo_que_se_le_presto_al_personal", () => {
  const d = (id, monto, recibido, abonado) => ({ id, proveedor: "Sr Inventado", monto, fecha: "2026-10-01", formaPago: "cosecha", recibido, concepto: "Préstamo", abonos: abonado ? [{ id: "a", monto: abonado, tipo: "cosecha" }] : [] }), data = { creditos: [d("c1", 700, "dinero", 200), d("c2", 90, "mercancia")], trabajadores: [{ id: "t1", nombre: "Beltrano" }], prestamos: [{ id: "p", trabajadorId: "t1", monto: 500, abonado: 0, estado: "activo" }] }, con = { pantallasDelRol: [...ADMIN, "nomina"] };
  for (const f of ["¿Cuánto nos han prestado?", "¿Quién nos prestó dinero?"]) assert.equal(pregunta(f, data, con).texto, "En dinero nos han prestado $700: Sr Inventado $700.\nDe eso se deben todavía $500. Todo se paga con cosecha, no con dinero.", f);
  const q = pregunta("¿Qué préstamos tenemos?", data, con).texto; assert.match(q, /nos han prestado \$700/); assert.match(q, /Prestado al personal: \$500/); assert.match(pregunta("¿Cuánto hemos prestado?", data, con).texto, /^Prestado al personal: \$500/); assert.match(pregunta("¿Cuánto nos han prestado?", {}, con).texto, /No hay ningún préstamo registrado/);
  assert.match(pregunta("¿Cuándo hay que pagarle al Sr Inventado?", data, con).texto, /^Al Sr Inventado se le debe/);
});
test("el_costo_por_tonelada_es_el_del_kilo", () => { assert.equal(entenderPregunta("¿Cuánto nos costó la tonelada de ajo?")?.consulta, "costoHa"); assert.equal(entenderPregunta("¿Cuánto nos costó el ajo por tonelada?")?.consulta, "costoHa"); });
// 25 dic: «$1,000 de pinto (80 kg)» juntaba los kilos de un libro que no trae su importe: el kilo salía más barato de lo que fue.
test("los_kilos_que_el_libro_trae_sin_importe_no_se_juntan_con_el_dinero", () => {
  const u = { id: "u", nombre: "U", rol: "admin" }, libro = nuevoEvento({ tipo: "bod_mes_excel", cuando: "2026-11-01T18:00:00Z", fecha: "2026-11-01", quien: u, azar: 0.6, datos: { mes: "2026-10", hasta: "2026-10-31", dias: [{ dia: 5, fecha: "2026-10-05", ventas: 600, transferencia: 0 }], productos: [{ nombre: "FRIJOL PINTO", kilos: 30, importe: null }, { nombre: "AJO #8", kilos: 5, importe: null }] } });
  const h = nuevoEvento({ tipo: "bod_historico", cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: u, azar: 0.7, datos: { mes: "2026-11", ventas: 1000, tickets: 1, gastos: 0, porForma: {}, rancho: { kilos: 0, importe: 0 }, terceros: { kilos: 50, importe: 1000 }, sinOrigen: 0, productos: [{ nombre: "FRIJOL PINTO", origen: "terceros", kilos: 50, importe: 1000 }], origen: { hasta: "2026-12-01" } } });
  const r = (f) => pregunta(f, { eventos: [libro, h] }, CON_BODEGA).texto;
  assert.equal(r("¿Cuánto pinto vendió la bodega este año?"), "En lo que va de 2026 la bodega vendió $1,000 de pinto (50 kg):\n· FRIJOL PINTO: $1,000 (50 kg)\nAparte vendió 30 kg que sus libros traen sin importe.\nDe todos sus productos vendió $1,600.\nDe $600 de lo vendido no hay detalle por producto.");
  assert.equal(r("¿Cuánto pinto vendió la bodega en octubre?"), "En octubre de 2026 la bodega vendió 30 kg de pinto: sus libros no dicen en cuánto.\nDe todos sus productos vendió $600.");
  assert.equal(r("¿Qué fue lo que más se vendió en la bodega en octubre?"), "En octubre de 2026, lo que vendió la bodega, de más a menos kilos:\n· FRIJOL PINTO: 30 kg\n· AJO #8: 5 kg\nEn total, $600: sus libros no dicen cuánto fue de cada producto.");
  assert.match(r("¿Cuánto pinto se vendió este año?"), /La bodega vendió \$1,000 de pinto \(50 kg, y 30 kg más que sus libros traen sin importe\)/); assert.match(r("¿Cuánto pinto se vendió en octubre?"), /La bodega vendió 30 kg de pinto en octubre de 2026: sus libros no dicen en cuánto\./);
});
// 25 dic: «¿cuánto le hemos metido al chile?» no se entendía; y «no hay ningún gasto que diga gasolina en diciembre» dejaba la duda de si en el año sí.
test("lo_que_se_le_ha_metido_a_un_cultivo_es_lo_gastado_y_si_en_el_anio_tampoco_hay_se_dice", () => {
  for (const f of ["¿Cuánto le hemos metido al ajo?", "¿Cuánto llevamos metido en el ajo?", "¿Cuánto le metimos al ajo?"]) { const x = deRancho(f); assert.equal(x.consulta, "gasto", f); assert.equal(x.texto, deRancho("¿Cuánto hemos gastado en el ajo?").texto, f); }
  assert.match(deRancho("¿Cuánto se ha ido en gasolina?").texto, /^En diciembre de 2026 \(al 9\) no hay ningún trabajo ni gasto que diga «gasolina», y en lo que va de 2026 tampoco\./); assert.match(deRancho("¿Cuánto se ha ido en gasolina este mes?").texto, /que diga «gasolina»\.\n/, "con su fecha dicha, sólo de esa fecha");
});
// 25 dic: a quien se le paga con chile, «no hay ningún pago registrado»; y «¿cuánto hemos pagado de deudas?» contestaba lo que se debe.
test("lo_abonado_con_cosecha_tambien_es_lo_que_se_le_ha_pagado", () => {
  const ab = (id, fecha, monto, mas = {}) => ({ id, fecha, monto, tipo: "cosecha", salidaId: `s-${id}`, ...mas }), deuda = (abonos) => ({ id: "c1", proveedor: "Sr Inventado", monto: 700, fecha: "2026-10-01", formaPago: "cosecha", recibido: "dinero", concepto: "Préstamo", abonos });
  const con = { pantallasDelRol: [...ADMIN, "nomina"] }, data = { creditos: [deuda([ab("a1", "2026-11-05", 200), ab("a2", "2026-11-09", 100), ab("a3", "2026-11-09", 50, { cancelado: true })])] }, dos = { creditos: [deuda([ab("a1", "2026-11-05", 200), ab("a4", "2026-12-02", 80, { tipo: "dinero" })])], egresos: [] };
  for (const f of ["¿Cuánto le hemos pagado al Sr Inventado?", "¿Ya le pagamos al Sr Inventado?", "¿Cuánto le hemos abonado al Sr Inventado?", "¿Cuánto le hemos dado al Sr Inventado?"]) assert.equal(pregunta(f, data, con).texto, "En lo que va de 2026 se le han pagado al Sr Inventado $300 con cosecha, en 2 entregas; con dinero, nada.\nSe le deben $400.", f);
  for (const f of ["¿Cuánto hemos pagado de deudas este año?", "¿Cuánto se ha abonado a las deudas?", "¿Cuánto hemos abonado de las deudas?"]) assert.equal(pregunta(f, data, con).texto, "En lo que va de 2026 se han abonado $300 a las deudas, todo con cosecha.\nSe deben todavía $400.", f);
  assert.equal(pregunta("¿Cuánto hemos pagado de deudas este año?", dos, con).texto, "En lo que va de 2026 se han abonado $280 a las deudas: con dinero $80 y con cosecha $200.\nSe deben todavía $420.");
  assert.equal(pregunta("¿Cuánto hemos pagado de la deuda del Sr Inventado?", data, con).texto, "En lo que va de 2026 se le han pagado al Sr Inventado $300 con cosecha, en 2 entregas; con dinero, nada.\nSe le deben $400.");
  for (const f of ["¿Cuánto ha abonado Beltrano?", "¿Cuánto lleva abonado Beltrano?"]) assert.match(pregunta(f, { trabajadores: [{ id: "t1", nombre: "Beltrano" }], prestamos: [{ id: "p", trabajadorId: "t1", monto: 500, abonado: 100, estado: "activo" }] }, con).texto, /^Beltrano debe \$400 de \$500 que se le prestaron\. Ha abonado \$100\./, f);
  assert.match(pregunta("¿Cuánto ha abonado Beltrano de su deuda?", { ...data, trabajadores: [{ id: "t1", nombre: "Beltrano" }], prestamos: [{ id: "p", trabajadorId: "t1", monto: 500, abonado: 100, estado: "activo" }] }, con).texto, /Beltrano debe \$400/);
  assert.equal(pregunta("¿Cuánto hemos pagado de deudas en septiembre?", data, con).texto, "En septiembre de 2026 no hay ningún abono a las deudas registrado.\nSe deben todavía $400.");
  assert.match(pregunta("¿Cuánto debemos?", data, con).texto, /^Por pagar: \$400 en 1 deuda\./); assert.equal(pregunta("¿Cuánto falta por pagar de deudas?", data, con).texto.split("\n")[0], "Por pagar: $400 en 1 deuda.");
});
// 25 dic: «¿cuánto le hemos vendido a la bodega?» empezaba con todo lo que ella vendió, y «¿cuánto nos compró la bodega?» daba lo que ella le compró a sus proveedores.
test("lo_que_la_bodega_le_tomo_al_rancho_es_lo_que_se_le_ha_vendido", () => {
  const x = (fecha, monto) => ({ id: `${fecha}${monto}`, fecha, monto }), data = { eventos: deLaBodega(), conLaBodega: { hay: true, vendido: [x("2026-10-03", 50), x("2026-11-12", 1200), x("2026-11-20", 300), x("2026-12-02", 400)], entrego: [], presto: [] } }, r = (f, d = data) => pregunta(f, d, CON_BODEGA).texto;
  for (const f of ["¿Cuánto le vendimos a la bodega en noviembre?", "¿Cuánto nos compró la bodega en noviembre?", "¿Cuánto nos tomó la bodega en noviembre?", "¿Cuánto tomó la bodega del rancho en noviembre?", "¿Cuánto le ha tomado la bodega al rancho en noviembre?", "¿Cuánto producto le mandamos a la bodega en noviembre?"]) assert.equal(r(f), "En noviembre de 2026 la bodega le tomó al rancho $1,500 de producto, en 2 días.\nEs lo que ella anota en su cuenta con el rancho: no dice de qué cultivo.", f);
  assert.equal(r("¿Cuánto le hemos vendido a la bodega?"), "En diciembre de 2026 (al 9) la bodega le tomó al rancho $400 de producto, en 1 día. En lo que va de 2026, $1,950.\nEs lo que ella anota en su cuenta con el rancho: no dice de qué cultivo.");
  assert.equal(r("¿Cuánto nos compró la bodega en agosto?"), "En agosto de 2026 la bodega no le tomó nada al rancho, de lo registrado. Lo último fue el 2 dic 2026.");
  assert.match(r("¿Cuánto ajo le mandamos a la bodega en noviembre?"), /le tomó al rancho \$1,500 de producto, en 2 días\.\nEs lo que ella anota en su cuenta con el rancho: cuánto fue de ajo no lo dice\.$/); assert.match(r("¿Cuántos kilos le hemos mandado a la bodega en noviembre?"), /le tomó al rancho \$1,500 de producto, en 2 días\.\nEs lo que ella anota en su cuenta con el rancho: no dice cuántos kilos ni de qué cultivo\.$/);
  assert.match(r("¿Cuánto vendió la bodega en noviembre?"), /^En noviembre de 2026 la bodega vendió \$8,000/); assert.match(r("¿Cuánto compró la bodega en noviembre?"), /^En noviembre de 2026 no hay nada registrado de lo que compró la bodega\./);
});
// 25 dic: a «¿cuánto debe Miguel Inventado?» se le contestaba lo de Milagros Inventado, que sólo comparte el apellido.
test("quien_solo_comparte_el_apellido_no_es_la_persona_de_la_que_se_pregunta", () => {
  const data = { trabajadores: [{ id: "t1", nombre: "Milagros Inventado", activo: true, sueldo_dia: 300 }], prestamos: [{ id: "p", trabajadorId: "t1", monto: 500, abonado: 0, estado: "activo" }] }, con = { pantallasDelRol: [...ADMIN, "nomina", "mano-obra"], ahora: `${HOY}T18:00:00Z` };
  for (const f of ["¿Cuánto debe Miguel Inventado?", "cuánto debe miguel inventado?"]) assert.doesNotMatch(pregunta(f, data, con).texto, /^Milagros/, f); assert.match(pregunta("¿Cuánto debe Miguel Inventado?", data, con).texto, /^A nombre de «Miguel Inventado» no hay nada registrado\./);
  assert.doesNotMatch(pregunta("¿Vino hoy Miguel Inventado?", data, con).texto, /Milagros Inventado (vino|está|no)/); assert.equal(pregunta("¿Vino Miguel Inventado hoy?", data, con).texto, "En el personal no hay nadie que se llame «Miguel Inventado».");
  for (const f of ["¿Cuánto debe Inventado?", "¿Cuánto debe Milagros Inventado?", "¿Cuánto debe Milagros?", "¿Cuánto debe el Sr Inventado?", "cuánto debe inventado?", "¿Cuánto debe Milagros Inventado Pérez?"]) assert.match(pregunta(f, data, con).texto, /^Milagros Inventado debe \$500/, f);
});
// 25 dic: lo que debe un cliente de la bodega y lo que ella le debe a un proveedor, por su nombre: «a nombre de «Fulano» no hay nada registrado».
test("de_un_cliente_o_un_proveedor_de_la_bodega_se_dice_lo_suyo", () => {
  const nota = (id, cliente, total) => nuevoEvento({ id, tipo: T_NOTA_ANTERIOR, cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U" }, azar: 0.3, datos: { clienteId: cliente.toLowerCase(), cliente, total, debe: total, fechaDeLaNota: "2026-11-20", folio: id, corte: "2026-12-01" } }), prov = (id, proveedor, debe) => nuevoEvento({ id, tipo: T_SALDO_PROVEEDOR, cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U" }, azar: 0.4, datos: { proveedorId: id, proveedor, debe, corte: "2026-12-01" } });
  const libro = nuevoEvento({ tipo: "bod_mes_excel", cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U", rol: "admin" }, azar: 0.5, datos: { mes: "2026-11", hasta: "2026-11-30", dias: [{ dia: 12, fecha: "2026-11-12", ventas: 5000, transferencia: 0, provCompra: 900, sueldos: 200, lonches: 30 }], proveedores: [{ nombre: "SURTIDORA DEL VALLE", compras: 700, abonos: 100, saldoFinal: 600 }, { nombre: "OTRO", compras: 200, abonos: 0, saldoFinal: 200 }] } });
  const data = { eventos: [nota("n1", "Tienda Uno", 700), nota("n2", "Tienda Uno", 300), nota("n3", "Sra Inventada \"Bodega\"", 50), prov("v1", "SURTIDORA", 600), libro] }, r = (f, con = CON_BODEGA) => pregunta(f, data, con).texto;
  for (const f of ["¿Cuánto debe Tienda Uno?", "¿Cuánto nos debe Tienda Uno?", "¿Cuánto le debe Tienda Uno a la bodega?"]) assert.equal(r(f), "Tienda Uno le debe a la bodega $1,000 en 2 notas. Va en la cuenta de la bodega.", f);
  for (const f of ["¿Cuánto le debemos a Surtidora?", "¿Cuánto le debe la bodega a Surtidora?", "¿Cuánto debe la bodega a Surtidora?"]) assert.equal(r(f), "La bodega le debe a SURTIDORA $600. Va en la cuenta de la bodega.", f);
  assert.match(r("¿Quién le debe más a la bodega?"), /^A la bodega le deben \$1,050 en 2 clientes:\n· Tienda Uno: \$1,000\n· Sra Inventada "Bodega": \$50$/); assert.match(r("¿Cuánto debe la Sra Inventada?"), /^Sra Inventada "Bodega" le debe a la bodega \$50\./);
  assert.equal(r("¿Cuánto le compró la bodega a Surtidora en noviembre?"), "En noviembre de 2026 la bodega le compró a SURTIDORA DEL VALLE $700 y le pagó $100.\nLe debe $600.");
  for (const f of ["¿Cuánto le ha pagado la bodega a Surtidora este año?", "¿Cuánto le hemos pagado a Surtidora este año?"]) assert.equal(r(f, { ...CON_BODEGA, pantallasDelRol: [...CON_BODEGA.pantallasDelRol, "nomina"] }), "Del 1 al 30 nov 2026 la bodega le compró a SURTIDORA DEL VALLE $700 y le pagó $100.\nLe debe $600.", f);
  assert.equal(r("¿Cuánto le compró la bodega a Surtidora?"), "En diciembre de 2026 (al 9) el mes no está completo en sus libros. Del 1 al 30 nov 2026 le compró a SURTIDORA DEL VALLE $700 y le pagó $100.\nLe debe $600."); assert.equal(r("¿Cuánto le compró la bodega a Surtidora este año?"), "Del 1 al 30 nov 2026 la bodega le compró a SURTIDORA DEL VALLE $700 y le pagó $100.\nLe debe $600."); assert.match(r("¿Cuánto le compró la bodega a Nadie Conocido?"), /^En diciembre de 2026 \(al 9\) no hay nada registrado de lo que compró la bodega\./);
  assert.equal(r("¿Cuánto se gastó en sueldos en la bodega en noviembre?"), "En noviembre de 2026 la bodega pagó $200 de sueldos."); assert.equal(r("¿Cuánto se gastó de lonches en la bodega en noviembre?"), "En noviembre de 2026 la bodega pagó $30 de lonches.");
  assert.match(r("¿Cuánto debe Tienda Uno?", { pantallasDelRol: ["deudas", "consignaciones"], rol: "finanzas" }), /^A nombre de «Tienda Uno» no hay nada registrado/, "quien no ve la bodega no se entera");
});
// 25 dic: «¿cómo va la bodega contra el año pasado?» contestaba sólo lo del año pasado.
test("la_bodega_contra_el_ano_pasado_compara_los_mismos_dias", () => {
  const mes = (m, dias, azar) => nuevoEvento({ tipo: "bod_mes_excel", cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U", rol: "admin" }, azar, datos: { mes: m, hasta: `${m}-30`, dias } }), data = { eventos: [mes("2025-11", [{ dia: 12, fecha: "2025-11-12", ventas: 4000 }], 0.1), mes("2025-12", [{ dia: 5, fecha: "2025-12-05", ventas: 1000 }, { dia: 20, fecha: "2025-12-20", ventas: 7000 }], 0.2), mes("2026-11", [{ dia: 12, fecha: "2026-11-12", ventas: 5500 }], 0.3)] }, r = (f) => pregunta(f, data, CON_BODEGA).texto;
  for (const f of ["¿Cómo va la bodega contra el año pasado?", "¿Vendió más la bodega este año o el pasado?", "Compárame la bodega con el año pasado", "¿La bodega vendió más que el año pasado?"]) assert.equal(r(f), "En lo que va de 2026 la bodega vendió $5,500.\nEn los mismos días de 2025, $5,000: este año lleva $500 más (10%).", f);
  assert.equal(r("¿Cuánto vendió la bodega en noviembre contra el año pasado?"), "En noviembre de 2026 la bodega vendió $5,500.\nEn los mismos días de 2025, $4,000: este año lleva $1,500 más (38%).");
});
// 25 dic: «¿cuánto se vendió a crédito en la bodega?» contestaba que no vendió nada que diga «crédito», y «¿cuánto efectivo entró a la bodega?», el del rancho.
test("como_se_cobro_lo_que_vendio_la_bodega_sale_de_sus_libros", () => {
  const data = { eventos: [LIBRO([{ dia: 12, fecha: "2026-11-12", ventas: 5000, transferencia: 1000, creditos: 1500, abonos: 200, provCompra: 0 }, { dia: 13, fecha: "2026-11-13", ventas: 3000, transferencia: 0, creditos: 0, abonos: 0 }])] }, r = (f) => pregunta(f, data, CON_BODEGA).texto, t = "En noviembre de 2026 la bodega vendió $8,000: de contado $6,500 y a crédito $1,500.";
  for (const f of ["¿Cuánto se vendió a crédito en la bodega en noviembre?", "¿Cuánto vendió la bodega por transferencia en noviembre?", "¿Cuánto efectivo entró a la bodega en noviembre?", "¿Cuánto fió la bodega en noviembre?"]) { const x = r(f); assert.equal(x.split("\n")[0], t, f); assert.match(x, /\nRecibió \$6,700 en efectivo y \$1,000 por transferencia, de contado y de lo que le abonaron\./, f); }
  // Un día en que el programa y el libro no dicen lo mismo: lo que falta para sumar lo vendido se dice.
  const deMas = nuevoEvento({ tipo: "bod_dia_antes", cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", quien: { id: "u", nombre: "U", rol: "admin" }, azar: 0.8, datos: { fecha: "2026-11-13", ventas: 3900, tickets: 2, clientes: [], origen: { hasta: "2026-12-01" } } });
  assert.match(pregunta("¿Cuánto se vendió a crédito en la bodega en noviembre?", { eventos: [...data.eventos, deMas] }, CON_BODEGA).texto, /^En noviembre de 2026 la bodega vendió \$8,900: de contado \$6,500, a crédito \$1,500 y \$900 sin decir cómo se cobraron\./);
  assert.match(r("¿Cuánto vendió la bodega en noviembre?"), /^En noviembre de 2026 la bodega vendió \$8,000 en 2 días\./); assert.equal(entenderPregunta("¿Cuánto efectivo salió esta semana?").consulta, "flujo");
});
// 25 dic: «¿cuánto se ha ido en gente en el ajo?» decía que nada dice «gente»; y «¿qué parcela ha gastado más en deshierbe?» daba el deshierbe de todo el rancho.
test("lo_gastado_en_gente_en_un_cultivo_y_una_cosa_repartida_entre_parcelas", () => {
  const data = { ...RANCHO, actividades: [...RANCHO.actividades, { id: "a3", fecha: "2026-11-12", parcelaId: "p4", tipo: "Deshierbe", costoMO: 500, costoInsumos: 100, costoMaq: 0, costoTotal: 600 }] }, r = (f) => pregunta(f, data, { costoDe: (per) => costoDe(data, per) }).texto;
  for (const f of ["¿Cuánto se ha ido en gente en Rancho 4 este año?", "¿Cuánto llevamos de mano de obra en Rancho 4 este año?", "¿Cuánto de mano de obra lleva Rancho 4 este año?"]) assert.match(r(f), /· Mano de obra: \$1,200 en 2 registros/, f); assert.doesNotMatch(r("¿Cuánto se ha ido en gente en Rancho 4 este año?"), /ningún trabajo ni gasto/);
  assert.match(r("¿Cuánto se ha ido en gente en el ajo?"), /· Mano de obra: \$1,200/);
  assert.equal(r("¿Cuánto se ha gastado en gente en cada cultivo este año?").split("\n")[0], "En lo que va de 2026, lo que se fue en mano de obra en cada cultivo, de más a menos:");
  for (const f of ["¿Qué parcela ha gastado más en deshierbe?", "¿Cuánto llevamos de deshierbe por parcela?", "¿En qué parcela se ha gastado más en deshierbe?"]) assert.equal(r(f), "En lo que va de 2026, lo que costó «deshierbe» en cada parcela, de más a menos:\n· El 53: $3,000\n· Rancho 4: $600\nEn total, $3,600 de costo directo.", f);
});
// 25 dic: a «¿quién ha trabajado más días?» se contestaba quién no tenía registro; y lo pagado de aguinaldo era lo que se había generado.
test("quien_trabajo_mas_dias_y_el_aguinaldo_pagado_se_contestan", () => {
  const T = [["t1", "Beltrano"], ["t2", "Zutano"], ["t3", "Mengano"]].map(([id, nombre]) => ({ id, nombre, activo: true, sueldo_dia: 300, modalidadPago: "dia" })), act = (id, f) => ({ id: `${id}${f}`, fecha: f, parcelaId: "p53", tipo: "Riego", registradoPor: { tipo: "trabajador", id }, costoMO: 300, costoTotal: 300 });
  const data = normalizeData({ parcelas: PARCELAS, trabajadores: T, actividades: [...["2026-12-01", "2026-12-02", "2026-12-03"].map(f => act("t2", f)), act("t1", "2026-12-01"), act("t1", "2026-12-04")] }), r = (f, mas = {}) => pregunta(f, data, { pantallasDelRol: [...ADMIN, "nomina"], ahora: `${HOY}T18:00:00Z`, ...mas });
  for (const f of ["¿Quién ha trabajado más días este mes?", "¿Quién trabajó más días en diciembre?", "¿Quién ha venido más este mes?"]) assert.equal(r(f).texto, "En diciembre de 2026 (al 9), los días registrados de cada quien, de más a menos:\n· Zutano: 3 días\n· Beltrano: 2 días\nDe Mengano no hay ninguno.", f);
  for (const f of ["¿Cuánto llevamos de aguinaldo pagado?", "¿Cuánto hemos pagado de aguinaldo?", "¿Cuánto aguinaldo se ha pagado?"]) assert.equal(entenderPregunta(f)?.consulta, "aguinaldo", f);
});
// 25 dic, como se escribe en el teléfono: «cuanto se dio de raya la semana pasada» contestaba que nada salió por báscula, y «que hizo la gente hoy» no se entendía.
test("lo_que_se_pregunta_sin_acentos_ni_signos_sobre_la_gente_y_la_raya_se_entiende", () => {
  for (const f of ["cuanto se dio de raya la semana pasada", "¿Cuánto dimos de nómina en noviembre?", "¿Cuánto se dio de sueldos la semana pasada?"]) assert.equal(entenderPregunta(f)?.consulta, "pagado", f); assert.equal(entenderPregunta("¿Cuánto dio El 53?")?.consulta, "rendimiento");
  for (const f of ["que hizo la gente hoy", "¿Qué hizo la gente ayer?", "que anda haciendo la gente", "¿Qué están haciendo?", "¿Qué hizo el personal esta semana?"]) assert.equal(entenderPregunta(f)?.consulta, "hoy", f);
  const con = { pantallasDelRol: [...ADMIN, "nomina", "mano-obra"], ahora: `${HOY}T18:00:00Z` }, data = { parcelas: PARCELAS, trabajadores: [{ id: "t1", nombre: "Beltrano", activo: true, sueldo_dia: 300 }], prestamos: [{ id: "p", trabajadorId: "t1", monto: 500, abonado: 0, estado: "activo" }] };
  assert.equal(pregunta("que anda haciendo la gente", data, con).texto, pregunta("¿Qué se ha hecho hoy?", data, con).texto); for (const f of ["cuanto se le paga a beltrano", "¿Cuánto se le paga a Beltrano?"]) assert.match(pregunta(f, data, con).texto, /^Beltrano, esta semana/, f);
  for (const f of ["prestamo de beltrano", "el préstamo de Beltrano"]) assert.match(pregunta(f, data, con).texto, /^Beltrano debe \$500/, f); assert.equal(entenderPregunta("préstamo de 500 a Beltrano"), null, "eso es un registro"); assert.equal(entenderPregunta("prestamo de beltrano 500"), null);
  for (const f of ["falta algo por registrar", "falta registrar algo?", "ya falta algo por capturar"]) assert.equal(entenderPregunta(f)?.consulta, "registrar", f);
});
// 25 dic, víspera de la raya: el jueves nadie lo había registrado, y «¿se trabajó el jueves?» no la sabía. Es lo mismo que «¿quién vino el jueves?».
test("si_se_trabajo_un_dia_se_contesta_con_quien_vino", () => {
  const t = (id, nombre) => ({ id, nombre, activo: true }), a = (id, quien, mas) => ({ id, fecha: "2026-12-08", trabajadorId: quien, registradoPor: { tipo: "trabajador", id: quien }, ...mas }), data = { trabajadores: [t("t1", "Persona Uno"), t("t2", "Persona Dos")], actividades: [a("1", "t1", { parcelaId: "p53", tipo: "Deshierbe" })] }, r = (f) => pregunta(f, data).texto;
  for (const f of ["¿Se trabajó ayer?", "¿Trabajaron ayer?", "¿Vinieron ayer?", "¿Vinieron todos ayer?", "¿Hubo trabajo ayer?", "¿Hubo gente ayer?", "¿Vino gente ayer?", "¿Vino alguien ayer?", "¿Vino la gente a trabajar ayer?"]) { assert.equal(entenderPregunta(f)?.consulta, "hoy", f); assert.equal(r(f), r("¿Quién vino ayer?"), f); }
  assert.equal(r("¿Se trabajó el lunes?"), r("¿Quién vino el lunes?")); assert.match(r("¿Se trabajó el lunes?"), /Con registro ese día: nadie\.[^]*no se sabe si vinieron/, "sin registro no se dice que no"); assert.equal(r("¿Trabajaron ayer en El 53?"), r("¿Quién trabajó ayer en El 53?"));
  for (const f of ["vinieron ayer", "Trabajaron ayer en El 53", "¿Vinieron los de la luz ayer?", "¿Trabajó Persona Uno ayer?"]) assert.notEqual(entenderPregunta(f)?.consulta, "hoy", f);
});
test("de_los_que_estan_de_vacaciones_se_dice_que_se_les_paga_con_la_raya", () => {
  const con = { pantallasDelRol: [...ADMIN, "nomina"] }; assert.match(pregunta("¿Cuánto les pago a los de vacaciones?", { ...RANCHO }, con).texto, /^No hay ningún pago de «vacaciones» registrado[^\n]*\nLos días de vacaciones se pagan con la raya: van en lo que le toca a cada quien\.$/);
  assert.doesNotMatch(pregunta("¿Cuánto se dio de bonos?", { ...RANCHO }, con).texto, /se pagan con la raya/);
});
// «¿Qué hay que pagar el 31 de diciembre?» contestaba «no hay nada registrado. Eso no quiere decir que nadie vino».
test("lo_que_hay_que_pagar_un_dia_no_es_lo_que_se_hizo_ese_dia", () => {
  for (const f of ["¿Qué hay que pagar el 31 de diciembre?", "¿Qué hay que hacer hoy?", "¿Qué hay que comprar el lunes?"]) assert.notEqual(entenderPregunta(f)?.consulta, "hoy", f);
  for (const f of ["¿Qué hay que pagar?", "¿Qué tenemos que pagar esta semana?"]) { const x = pregunta(f, { ...RANCHO }); assert.equal(x.consulta, "cuentas", f); assert.match(x.texto, /^Por pagar: /, f); assert.doesNotMatch(x.texto, /Por cobrar|Prestado/, f); }
  for (const f of ["¿Qué hay hoy?", "¿Qué hay de nuevo hoy?"]) assert.equal(entenderPregunta(f)?.consulta, "hoy", f);
});
// 25 dic, al cruzar cada consulta con cada manera de decir la fecha: el riego, lo aplicado, lo prestado y quién estuvo de vacaciones no hacían caso de las fechas;
// «¿qué se hizo en Rancho 4 el año pasado?» contestaba el ciclo que va, y «¿qué se hizo este año?» pedía decir de qué días.
test("las_fechas_que_se_dicen_valen_tambien_en_el_riego_lo_aplicado_y_lo_prestado", () => {
  const quien = { id: "u", nombre: "U", rol: "admin" }, act = (id, fecha, tipo, parcelaId = "p4", quienFue = "t1") => ({ id, fecha, parcelaId, tipo, registradoPor: { tipo: "trabajador", id: quienFue }, trabajadorId: quienFue, costoMO: 300, costoTotal: 300 });
  const data = { parcelas: PARCELAS, trabajadores: [{ id: "t1", nombre: "Beltrano", activo: true, sueldo_dia: 300 }, { id: "t2", nombre: "Zutano", activo: true, sueldo_dia: 300 }], actividades: [act("r1", "2026-11-10", "Riego"), act("r2", "2026-12-02", "Riego"), act("r3", "2026-12-03", "Riego", "p53"), act("d1", "2025-11-20", "Deshierbe"), act("f1", "2026-11-12", "Fumigar")],
    aplicaciones: [{ id: "a1", fecha: "2026-11-05", parcelaId: "p4", tipo: "fumigación", productos: [{ nombre: "Azufre", dosis: 2, unidad: "kg" }] }, { id: "a2", fecha: "2026-12-04", parcelaId: "p53", tipo: "fertilización", productos: [{ nombre: "Urea" }] }],
    eventos: [registrarAusencia({ trabajadorId: "t1", desde: "2026-12-07", clase: "vacaciones", causa: "Vacaciones", autorizo: "U", quien, cuando: "2026-12-07T18:00:00Z", capturado: "2026-12-07T18:00:00Z", azar: 0.1 }).eventos].flat(),
    prestamos: [{ id: "q1", trabajadorId: "t1", fecha: "2026-11-28", monto: 1500, abonado: 0, estado: "activo", entregas: [{ fecha: "2026-11-28", monto: 1500 }] }, { id: "q2", trabajadorId: "t2", fecha: "2026-12-05", monto: 900, abonado: 900, estado: "pagado", entregas: [{ fecha: "2026-12-05", monto: 900 }] }, { id: "q3", trabajadorId: "t2", fecha: "2026-12-01", monto: 4000, abonado: 0, estado: "activo", deAntes: true }] };
  const r = (f) => pregunta(f, data, { pantallasDelRol: [...ADMIN, "nomina", "riego", "aplicaciones", "resumen", "eldia"], ahora: `${HOY}T18:00:00Z` }).texto;
  // HOY es miércoles 9 de diciembre de 2026
  for (const f of ["¿Cuánto se regó la semana pasada?", "¿Se regó la semana pasada?", "¿Qué se regó la semana pasada?", "¿Cuánto se regó del 30 de noviembre al 6 de diciembre?"]) assert.match(r(f), /se regó: El 53 y Rancho 4\.$/, f);
  assert.match(r("¿Cuánto se regó en noviembre?"), /^En noviembre de 2026 se regó: Rancho 4\.$/); assert.match(r("¿Se regó ayer?"), /^No hay ningún riego registrado ayer, martes 8\. El último fue el jueves 3 de diciembre/); assert.match(r("¿Cuándo se regó Rancho 4?"), /^Rancho 4: el miércoles 2 de diciembre/);
  assert.match(r("¿Qué se aplicó en noviembre?"), /^En noviembre de 2026 se aplicó:\n· Rancho 4: fumigación con Azufre 2 kg, el jueves 5\nEn el trabajo registrado, sin decir con qué producto:\n· Rancho 4: Fumigar, el jueves 12$/); assert.match(r("¿Qué se aplicó la semana pasada?"), /· El 53: fertilización con Urea, el viernes 4$/); assert.doesNotMatch(r("¿Qué se aplicó la semana pasada?"), /Azufre|Fumigar/);
  assert.match(r("¿Qué se aplicó ayer?"), /^Ayer, martes 8, no hay ninguna aplicación registrada\. La última fue el viernes 4 de diciembre/); assert.match(r("¿Cuándo fue la última aplicación en Rancho 4?"), /^En Rancho 4, la última aplicación registrada fue el jueves 5 de noviembre/);
  assert.equal(r("¿Quién estuvo de vacaciones la semana pasada?"), "La semana pasada (del lunes 30 al domingo 6) no hay vacaciones registradas de nadie."); assert.match(r("¿Quién estuvo de vacaciones el lunes?"), /el lunes 7: Beltrano\./);
  assert.equal(r("¿Cuánto prestamos en noviembre?"), "En noviembre de 2026 se prestaron $1,500 al personal:\n· Beltrano: $1,500, el sábado 28\nHoy se deben $5,500 en total."); assert.equal(r("¿Cuánto prestamos la semana pasada?"), "La semana pasada (del lunes 30 al domingo 6) se prestaron $900 al personal:\n· Zutano: $900, el sábado 5\nHoy se deben $5,500 en total.");
  assert.equal(r("¿A quién le prestamos ayer?"), "Ayer, martes 8, no hay ningún préstamo al personal registrado. De lo que ya debían al arrancar la app no se sabe cuándo se les dio.\nHoy se deben $5,500 en total."); assert.match(r("¿Cuánto hemos prestado?"), /^Prestado al personal: \$5,500/);
  assert.match(r("¿Qué se hizo en Rancho 4 el año pasado?"), /^En todo 2025, en Rancho 4:\n· Deshierbe: 1 día, 1 persona$/); assert.match(r("¿Qué se hizo de enero a marzo?"), /^De enero a marzo de 2026, no hay trabajo registrado/); assert.match(r("¿Qué se hizo este año?"), /^En lo que va de 2026:\n· Riego en Rancho 4: 2 días/);
  assert.match(r("¿Quién trabajó en Rancho 4 este año?"), /^En lo que va de 2026, en Rancho 4 anduvo 1 persona:/); assert.match(r("¿Quién vino este año?"), /^En lo que va de 2026, los días registrados de cada quien, de más a menos:\n· Beltrano: /); assert.match(r("¿Quién faltó este año?"), /^En lo que va de 2026 no hay ninguna falta registrada\. De quien no tiene registro un día no se sabe si vino\.$/);
});
test("cuanto_entro_y_como_vamos_se_preguntan_de_cualquier_fecha", () => {
  for (const f of ["¿Cuánto entró ayer?", "¿Cuánto entró el 5?", "¿Cuánto entró del 1 al 5?", "¿Cuánto entró el lunes?", "¿Cuánto entró de enero a marzo?", "¿Cuánto entró el año pasado?", "¿Cuánto entró en los últimos 10 días?"]) assert.equal(entenderPregunta(f)?.consulta, "flujo", f);
  for (const f of ["¿Cómo vamos este año?", "¿Cómo vamos del 1 al 5?", "¿Cómo vamos la semana pasada?", "¿Cómo nos fue la semana pasada?", "¿Cómo vamos de enero a marzo?", "¿Cómo nos fue el año pasado?"]) assert.equal(entenderPregunta(f)?.consulta, "resultado", f);
  for (const f of ["¿Cuánto entró de chile?", "¿Cuánto entró a la bodega?", "¿Cómo vamos con la siembra?"]) assert.notEqual(entenderPregunta(f)?.consulta, "flujo", f);
});
// 25 dic, al cruzar cada consulta con cada cultivo: «¿quién trabajó en el ajo esta semana?» contestaba lo de todos, y «¿qué se ha hecho en el ajo?» preguntaba de qué parcela.
test("quien_trabajo_y_que_se_hizo_en_un_cultivo_es_lo_de_ese_cultivo", () => {
  const t = (id, nombre) => ({ id, nombre, activo: true, sueldo_dia: 300 }), a = (id, fecha, quien, tipo, mas) => ({ id, fecha, tipo, trabajadorId: quien, registradoPor: { tipo: "trabajador", id: quien }, costoMO: 300, costoTotal: 300, ...mas }), enBodega = { esBodega: true, cultivoBodega: "Chile" };
  const data = normalizeData({ parcelas: PARCELAS, trabajadores: [t("t1", "Persona Uno"), t("t2", "Persona Dos"), t("t3", "Persona Tres")], cultivos: [{ id: "c1", nombre: "Ajo" }, { id: "c2", nombre: "Chile" }], siembras: [{ id: "s1", parcelaId: "p4", cultivoNombre: "Ajo", fechaSiembra: "2026-08-20" }, { id: "s2", parcelaId: "p53", cultivoNombre: "Chile", fechaSiembra: "2026-04-01", fechaCosecha: "2026-11-30" }],
    actividades: [a("1", "2026-12-08", "t1", "Deshierbe", { parcelaId: "p4" }), a("2", "2026-12-08", "t2", "Sacar semilla", enBodega), a("3", "2026-11-10", "t3", "Riego", { parcelaId: "p53" }), a("4", "2026-09-02", "t3", "Siembra", { parcelaId: "p4" })] }), r = (f) => pregunta(f, data, { pantallasDelRol: [...ADMIN, "resumen", "eldia", "parcelas"], ahora: `${HOY}T18:00:00Z` }).texto;
  assert.equal(r("¿Quién trabajó en el ajo esta semana?"), "Esta semana (del lunes 7 al miércoles 9), en Ajo anduvo 1 persona:\n· Persona Uno: martes 8 (Deshierbe)"); assert.equal(r("¿Quién trabajó en el chile en noviembre?"), "En noviembre de 2026, en Chile anduvo 1 persona:\n· Persona Tres: martes 10 (Riego)");
  assert.equal(r("¿Quién trabajó ayer en el chile?"), "Ayer, martes 8, en Chile:\n· Sacar semilla (Bodega · Chile): Persona Dos"); assert.equal(r("¿Quién trabajó ayer en el ajo?"), "Ayer, martes 8, en Ajo:\n· Deshierbe (Rancho 4): Persona Uno");
  assert.equal(r("¿Qué se hizo en el ajo esta semana?"), "Esta semana (del lunes 7 al miércoles 9), en Ajo:\n· Deshierbe en Rancho 4: 1 día, 1 persona"); assert.equal(r("¿Qué se hizo en el chile esta semana?"), "Esta semana (del lunes 7 al miércoles 9), en Chile:\n· Sacar semilla en Bodega · Chile: 1 día, 1 persona");
  for (const f of ["¿Qué se ha hecho en el ajo?", "¿Qué se le ha hecho al ajo?"]) assert.equal(r(f), "En Ajo 2026-2027, desde el 2 sep 2026:\n· Deshierbe: 1 día\n· Siembra: 1 día", f);
  assert.match(r("¿Cuándo se regó el chile?"), /^Último riego registrado de Chile|^Ninguna parcela tiene Chile sembrado hoy/); 
  // El mismo día en dos parcelas es un día; y de un cultivo que aquí no se ha sembrado no se contesta con los demás.
  const dos = normalizeData({ ...data, actividades: [...data.actividades, a("5", "2026-12-08", "t3", "Deshierbe", { parcelaId: "p9" })], siembras: [...data.siembras, { id: "s3", parcelaId: "p9", cultivoNombre: "Ajo", fechaSiembra: "2026-08-20" }], parcelas: [...PARCELAS.filter(p => p.id !== "p9"), { id: "p9", nombre: "Canal", hectareas: 2 }] }); assert.match(pregunta("¿Qué se ha hecho en el ajo?", dos, { pantallasDelRol: [...ADMIN, "resumen", "eldia"] }).texto, /· Deshierbe: 1 día\n/);
  for (const f of ["¿Cuánto cuesta la hectárea de calabaza?", "¿Cuánto rindió la calabaza?", "¿Cuándo se regó la calabaza?", "¿Qué se le aplicó a la calabaza?", "¿Cuándo se sembró la calabaza?", "¿Qué se ha hecho en la calabaza?", "¿Quién trabajó en la calabaza esta semana?", "¿En cuánto salió el kilo de calabaza?"]) assert.equal(pregunta(f, data, { pantallasDelRol: [...ADMIN, "resumen", "eldia", "parcelas", "riego", "aplicaciones", "cosecha", "salidas"] }).texto, "De «calabaza» no hay siembra ni costo registrado en el rancho.", f);
});
