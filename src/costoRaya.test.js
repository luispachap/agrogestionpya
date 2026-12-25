import { registrosDe } from "./ciclosDelRancho.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { costoDeLaRaya, cultivoConCatalogo, importeDelDia, trabajoGeneralDe, ciclosDeLaRaya, claseDeDia, cultivoDeRaya, manoDeObraDeLaApp, ligarPersonaDeRaya, personasDeRayaLigadas, quienPodriaSer, altaDeQuienYaNoTrabaja } from "./costoRaya.js";
import { catalogoDeClaves, aprenderClave } from "./claves.js";
import { cultivoEn } from "./ciclos.js";
import { sumarDinero } from "./calculos.js";

// Nombres e importes inventados.
const D = "rayas.xlsx", H = "SEMANA 1";
const dia = (renglon, fecha, escrito, extra = {}) => {
  const p = escrito.split(" "), act = /^(A\d\d|GO\d|VAC|FAJ|FNJ)$/.test(p[0]) ? p[0] : null;
  return { clase: "raya", documento: D, hoja: H, renglon, fecha, contraparte: "x", actividad: act, claves: act ? [act, p[1]].filter(Boolean) : [], escrito: { actividad: escrito, ubicacion: act ? p[1] || "" : "" }, cultivoEscrito: act ? p.slice(2).join(" ") : "", observacion: act ? "" : escrito, ...extra };
};
const pago = (renglon, monto, nombre = "PERSONA UNO") => ({ clase: "raya_pago", documento: D, hoja: H, renglon, contraparte: nombre, monto, semana: { desde: "2026-01-05", hasta: "2026-01-10" }, fecha: "2026-01-10" });
const ligas = new Map([["RA4", { clave: "RA4", tipo: "parcela", parcelaId: "p4" }], ["SF3", { clave: "SF3", tipo: "parcela", parcelaId: "p3" }]]);
const parcelas = [{ id: "p4", nombre: "Rancho 4" }, { id: "p3", nombre: "San Felipe 3" }];
const cat = catalogoDeClaves([]);

test("lo_pagado_en_la_semana_se_reparte_al_centavo_entre_los_dias_trabajados_y_cada_dia_va_a_su_lugar", () => {
  const h = [pago(5, 1000), dia(5, "2026-01-05", "A16 RA4 AJOS"), dia(5, "2026-01-06", "A16 RA4 AJOS"), dia(5, "2026-01-07", "FALTA"), dia(5, "2026-01-08", "A08 SF3 AJOS"),
    dia(5, "2026-01-09", "A10 BOD CHILES"), dia(5, "2026-01-10", "A23 GEN")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  assert.equal(sumarDinero(r.actividades.map(a => a.costoTotal)), 1000, "lo repartido suma exacto lo pagado");
  assert.equal(r.actividades.length, 5, "la falta no se lleva parte");
  assert.deepEqual(r.actividades.map(a => [a.fecha, a.parcelaId, a.esBodega ? a.cultivoBodega : ""]), [
    ["2026-01-05", "p4", ""], ["2026-01-06", "p4", ""], ["2026-01-08", "p3", ""], ["2026-01-09", null, "Chile"], ["2026-01-10", null, "__general__"]]);
  assert.ok(r.actividades.every(a => !a.trabajadorId && a._deRaya.soloEfectivo), "sin trabajadorId: Pagos al personal no lo vuelve a pagar; y dice que es sólo el efectivo");
});

test("lo_que_no_se_puede_ubicar_no_se_reparte_a_ojo_y_se_mueve_solo_cuando_se_liga", () => {
  const h = [pago(5, 600), dia(5, "2026-01-05", "A16 DJ1 AJOS"), dia(5, "2026-01-06", "QUITA HILO"), dia(5, "2026-01-07", "VACACIONES"), pago(6, 300, "PERSONA DOS")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  assert.equal(r.pendiente, 900, "lugar sin ligar, día sin lugar, vacaciones y un pago sin días: todo a la vista, sin parcela");
  assert.deepEqual(r.actividades.map(a => a._deRaya.porque.slice(0, 22)), ["Falta decir qué parcel", "El día no dice en qué ", "Se pagó sin trabajar e", "Lo pagado no trae días"]);
  const r2 = costoDeLaRaya({ historico: h, catalogo: cat, ligas: new Map([...ligas, ["DJ1", { clave: "DJ1", tipo: "parcela", parcelaId: "p4" }]]), parcelas });
  assert.equal(r2.actividades[0].parcelaId, "p4", "al ligar DJ1 el costo cae en su parcela sin volver a importar nada");
});

test("el_costo_de_la_raya_cae_en_el_ciclo_que_la_parcela_tenia_ese_dia_y_no_se_mezcla_entre_ciclos", () => {
  // El mismo lugar con dos ciclos: ajo hasta junio y chile desde julio. Cada día va al suyo; lo que cae entre los dos queda sin ciclo.
  const h = [pago(5, 300), dia(5, "2026-03-02", "A16 RA4 AJOS"), dia(5, "2026-07-06", "A16 RA4 CHILES"), dia(5, "2026-06-25", "A16 RA4 NADA")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  const siembras = [{ id: "s1", parcelaId: "p4", cultivoNombre: "Ajo", fechaSiembra: "2025-10-01", fechaCosechaReal: "2026-06-15" }, { id: "s2", parcelaId: "p4", cultivoNombre: "Chile", fechaSiembra: "2026-07-01" }];
  const de = (c) => r.actividades.filter(a => (cultivoEn(siembras, a.parcelaId, a.fecha).cultivo || "sin ciclo") === c).reduce((t, a) => t + a.costoTotal, 0);
  assert.deepEqual([de("Ajo"), de("Chile"), de("sin ciclo")], [100, 100, 100]);
});

// 22 dic: antes, con que UNA persona tuviera un día en la app, la raya de TODOS dejaba de contar desde esa fecha.
test("la_raya_y_la_app_no_se_cuentan_dos_veces_pero_solo_se_quita_a_esa_persona_ese_dia", () => {
  const h = [pago(5, 600), dia(5, "2026-01-05", "A16 RA4 AJOS"), dia(5, "2026-01-06", "A16 RA4 AJOS"), dia(5, "2026-01-07", "A16 RA4 AJOS"), pago(6, 300, "PERSONA DOS"), dia(6, "2026-01-06", "A16 RA4 AJOS")];
  const personas = new Map([["PERSONA UNO", { trabajadorId: "t1" }], ["PERSONA DOS", { trabajadorId: "t2" }]]);
  const con = (deLaApp, quienes = personas) => costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas, deLaApp, personas: quienes });
  const r = con([{ trabajadorId: "t1", fecha: "2026-01-06" }]);
  assert.equal(r.total, 700); assert.deepEqual(r.noContado.map(x => [x.nombre, x.fecha, x.monto]), [["PERSONA UNO", "2026-01-06", 200]]);
  assert.equal(sumarDinero(r.actividades.map(a => a.costoTotal)), 700, "y PERSONA DOS, ese mismo día, sigue contando");
  // Alguien en la app que no está ligado a la raya: a quien sí se sabe quién es no le afecta; a quien no, sí, y se dice.
  assert.equal(con([{ trabajadorId: "t9", fecha: "2026-01-06" }]).total, 900);
  const sin = con([{ trabajadorId: "t9", fecha: "2026-01-06" }], new Map([["PERSONA UNO", { trabajadorId: "t1" }]]));
  assert.equal(sin.total, 600); assert.match(sin.noContado[0].porque, /ligado/);
  assert.equal(con([]).total, 900);
});
test("la_cuadrilla_escrita_en_el_renglon_de_alguien_no_se_quita_porque_el_ya_checo", () => {
  const h = [pago(5, 6300), dia(5, "2026-01-05", "17X350 RA4 AJOS"), dia(5, "2026-01-06", "1X350 RA4 AJOS")], personas = new Map([["PERSONA UNO", { trabajadorId: "t1" }]]);
  const con = (deLaApp) => costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas, deLaApp, personas }).total;
  assert.equal(con([{ trabajadorId: "t1", fecha: "2026-01-05" }]), 6300); assert.equal(con([{ trabajadorId: null, fecha: "2026-01-05" }]), 350);
});
test("lo_dispersado_de_un_dia_que_ya_trae_la_app_tambien_sale_de_su_cifra", () => {
  const h = [{ ...pago(5, 600), dispersion: 300 }, dia(5, "2026-01-05", "A16 RA4 AJOS"), dia(5, "2026-01-06", "A16 RA4 AJOS"), dia(5, "2026-01-07", "A16 RA4 AJOS")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas, deLaApp: [{ trabajadorId: "t1", fecha: "2026-01-06" }], personas: new Map([["PERSONA UNO", { trabajadorId: "t1" }]]) });
  assert.deepEqual([r.total, r.dispersado, r.dispersadoDeLista], [600, 200, 200]);
  // Lo escrito en el renglón de quien no trae sus días también es exacto (25 dic: «De la raya al costo» llamaba estimada a una semana entera que el flujo decía exacta).
  const s = costoDeLaRaya({ historico: [{ ...pago(5, 600), dispersion: 300 }], siembras: [] });
  assert.deepEqual([s.total, s.dispersado, s.dispersadoDeLista, !!s.actividades[0]._deRaya.estimado], [900, 300, 300, false]);
});
test("lo_que_trae_la_app_por_persona_y_dia_no_incluye_lo_de_la_raya_ni_lo_que_no_costo", () => {
  const l = manoDeObraDeLaApp({ actividades: [{ fecha: "2026-01-12", costoMO: 500, trabajadorId: "a" }, { fecha: "2026-01-02", costoMO: 0, trabajadorId: "b" }, { fecha: "2026-01-01", costoMO: 9, _deRaya: {} }, { fecha: "2026-01-03", costoMO: 9, registradoPor: { tipo: "cuadrilla", id: "c1" } }],
    partes: [{ trabajadorId: "a", fecha: "2026-01-12", monto: 5 }, { trabajadorId: "d", fecha: "2026-01-04", monto: 5 }], ausencias: [{ fecha: "2026-01-05", datos: { trabajadorId: "e", clase: "permiso", paga: true } }, { fecha: "2026-01-06", datos: { trabajadorId: "e", clase: "falta", paga: false } }] });
  assert.deepEqual(l.map(x => [x.trabajadorId, x.fecha]), [["a", "2026-01-12"], [null, "2026-01-03"], ["d", "2026-01-04"], ["e", "2026-01-05"]]);
});
test("poner_sintilla_escrito_con_ese_no_es_una_falta", () => {
  assert.equal(claseDeDia({ observacion: "SINTILLA SF3" }), "trabajo"); assert.equal(claseDeDia({ observacion: "SIN TRABAJO" }), "falta"); assert.equal(claseDeDia({ observacion: "SN" }), "falta");
});

test("que_fue_cada_dia_y_que_cultivo_dice_como_se_escribio", () => {
  assert.deepEqual(["A16", "FNJ", "VAC"].map(a => claseDeDia({ actividad: a })), ["trabajo", "falta", "pagado_sin_trabajo"]);
  assert.deepEqual(["FALTA", "DESCANSA", "SIN", "INCAPASITADO", "INCASITADO", "ICAPACITADO", "De vacaciones", "Día primero del año", "CHOFER"].map(o => claseDeDia({ observacion: o })),
    ["falta", "falta", "falta", "pagado_sin_trabajo", "pagado_sin_trabajo", "pagado_sin_trabajo", "pagado_sin_trabajo", "pagado_sin_trabajo", "trabajo"]);
  assert.deepEqual(["AJOS", "9JO", "4 AJOS", "CHLES", "FRJ", "D CEBOLLA", "TR", ""].map(cultivoDeRaya), ["Ajo", "Ajo", "Ajo", "Chile", "Frijol", "Cebolla", "", ""]);
});

test("los_ciclos_que_delata_la_raya_se_proponen_con_sus_fechas_y_dos_tramos_si_hubo_hueco", () => {
  const h = ["2026-01-05", "2026-02-01", "2026-03-01", "2026-06-20", "2026-06-21", "2026-06-22"].map(f => dia(5, f, "A16 RA4 AJOS")).concat([dia(5, "2026-01-05", "A10 BOD AJOS")]);
  assert.deepEqual(ciclosDeLaRaya({ historico: h, catalogo: cat, ligas }).map(c => [c.lugar, c.cultivo, c.desde, c.hasta, c.dias, c.parcelaId]),
    [["RA4", "Ajo", "2026-01-05", "2026-03-01", 3, "p4"], ["RA4", "Ajo", "2026-06-20", "2026-06-22", 3, "p4"]]);
});

test("una_persona_de_la_raya_se_liga_a_alguien_del_catalogo_o_se_da_de_alta_como_que_ya_no_trabaja", () => {
  const trab = [{ id: "t1", nombre: "Fede" }, { id: "t2", nombre: "Mario Lomas" }, { id: "t3", nombre: "Quico" }];
  assert.deepEqual(quienPodriaSer("FEDERICO LOMAS", trab), ["t1"]); assert.deepEqual(quienPodriaSer("MARIO LOMAS", trab), ["t2"]); assert.deepEqual(quienPodriaSer("PERSONA NUEVA", trab), []);
  assert.equal(ligarPersonaDeRaya({ nombre: "X", trabajadorId: "no", trabajadores: trab }).ok, false);
  const ev = ligarPersonaDeRaya({ nombre: "Federico  Lomas", trabajadorId: "t1", trabajadores: trab, quien: { id: "u1", nombre: "Admin" }, cuando: "2026-12-10T10:00:00Z", fecha: "2026-12-10", azar: 0.1 }).evento;
  assert.equal(personasDeRayaLigadas([ev]).get("FEDERICO LOMAS").trabajadorId, "t1");
  const a = altaDeQuienYaNoTrabaja({ nombre: "PERSONA NUEVA", desde: "2026-01-05", hasta: "2026-03-01", id: "tr1" });
  assert.deepEqual([a.nombre, a.activo, a.pin, a.sueldo_dia], ["Persona Nueva", false, undefined, undefined], "sin PIN ni sueldo: no entra a pagos ni al checador");
});

test("un_prestamo_escrito_en_la_raya_no_es_costo_y_el_aguinaldo_no_va_a_ninguna_parcela", () => {
  const h = [pago(5, 1000), dia(5, "2026-01-05", "PRESTAMO"), pago(6, 2000, "PERSONA DOS"), dia(6, "2026-01-05", "PAGO DE"), dia(6, "2026-01-06", "AGUINALDO")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  assert.deepEqual([r.total, r.noContado.length, r.actividades.length, r.actividades[0]?.costoTotal, r.actividades[0]?.parcelaId], [2000, 1, 1, 2000, null]);
});

test("un_lugar_sin_numero_va_a_la_parcela_que_ese_dia_tenia_el_cultivo_escrito_y_si_ninguna_a_la_primera", () => {
  // Luis, 10 dic: «si nomás dice carretera, ponle Carretera 1, o busca dónde diga el cultivo; si coincide, ahí; si no, en la otra».
  const ps = [{ id: "c1", nombre: "Carretera 1" }, { id: "c2", nombre: "Carretera 2" }];
  const lg = new Map([["CA2", { clave: "CA2", tipo: "parcela", parcelaId: "c2" }], ["CARRETERA", { clave: "CARRETERA", tipo: "grupo", parcelaIds: ["c1", "c2"] }]]);
  const h = [pago(5, 600), ...["2026-03-02", "2026-03-03", "2026-03-04"].map(f => dia(5, f, "A08 CA2 AJOS")),
    pago(6, 300, "PERSONA DOS"), dia(6, "2026-03-10", "A04 CARRETERA AJOS"), dia(6, "2026-03-11", "A04 CARRETERA FRIJOL"), dia(6, "2026-03-12", "A04 CARRETERA")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas: lg, parcelas: ps });
  const de6 = r.actividades.filter(a => a._deRaya.renglon === 6).map(a => [a.fecha, a.parcelaId]);
  assert.deepEqual(de6, [["2026-03-10", "c2"], ["2026-03-11", "c1"], ["2026-03-12", "c1"]], "ajo → la que tenía ajo (por su CA2); frijol y sin cultivo → la primera");
  assert.match(r.actividades.find(a => a.fecha === "2026-03-10")._deRaya.eleccion, /Carretera 2, que ese día tenía Ajo/);
  // Con un ciclo en el Calendario manda el Calendario.
  const r2 = costoDeLaRaya({ historico: h, catalogo: cat, ligas: lg, parcelas: ps, siembras: [{ id: "s", parcelaId: "c1", cultivoNombre: "Frijol", fechaSiembra: "2026-02-01" }] });
  assert.equal(r2.actividades.find(a => a.fecha === "2026-03-11").parcelaId, "c1");
});

test("una_cuadrilla_escrita_17x350_y_un_destajo_49x40_reparten_lo_pagado_en_esa_proporcion", () => {
  // Luis, 10 dic: «10x350 es una cuadrilla: tantas personas a un pago de tanto diario».
  assert.deepEqual(importeDelDia({ escrito: { actividad: "A08 DJ3 AJOS 17X350 O 19X350" } }).monto, 5950, "sólo la primera opción");
  assert.equal(importeDelDia({ escrito: { actividad: "A08 SF3 AJO 16X35O" } }).monto, 5600, "35O es 350");
  assert.equal(importeDelDia({ escrito: { actividad: "A26 RA1 AJO 49X40 12X12" } }).monto, 2104);
  const h = [pago(5, 9000), dia(5, "2026-01-05", "A08 SF3 AJO 10X300"), dia(5, "2026-01-06", "A08 SF3 AJO 20X300"), dia(5, "2026-01-07", "A08 SF3 AJO")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  assert.deepEqual(r.actividades.map(a => a.costoTotal), [3000, 6000, 0], "en proporción a lo escrito; el día sin cuenta no se lleva parte");
  assert.deepEqual(r.actividades[0]._deRaya.cuenta, { personas: 10, precio: 300, escrito: 3000 });
  assert.equal(sumarDinero(r.actividades.map(a => a.costoTotal)), 9000);
});

// 24 dic: «300X12+FLETE» (cajas a $12) y «150X40» de una cuadrilla salían como 300 y 150 personas: días de trabajo que nadie hizo.
test("tantas_piezas_a_tanto_no_son_tantas_personas", () => {
  const cuenta = (texto, monto) => costoDeLaRaya({ historico: [pago(5, monto), dia(5, "2026-01-05", texto)], catalogo: cat, ligas, parcelas }).actividades[0]._deRaya.cuenta;
  assert.deepEqual(cuenta("A08 SF3 AJO 300X12+FLETE", 3600), { piezas: [{ n: 300, precio: 12 }], escrito: 3600 }); assert.deepEqual(cuenta("A08 SF3 AJO 150X40", 6000), { piezas: [{ n: 150, precio: 40 }], escrito: 6000 });
  assert.deepEqual(cuenta("A08 SF3 AJO 3X200", 600), { personas: 3, precio: 200, escrito: 600 }); assert.deepEqual(cuenta("A08 SF3 AJO 17X350", 5950), { personas: 17, precio: 350, escrito: 5950 });
});

test("arreglar_un_tractor_y_lo_del_ganado_van_a_general_y_dicen_que_tractor", () => {
  // Luis, 10 dic: «cuando dice reparar estaban reparando algo; TRAC ALTO es un tractor alto».
  assert.deepEqual(trabajoGeneralDe({ actividad: "GO1", escrito: { actividad: "GO1 TRAC ALTO CON CAVINA" } }), { que: "mantenimiento", maquina: "Tractor alto con cabina" });
  assert.deepEqual(trabajoGeneralDe({ actividad: "GA3", escrito: { actividad: "GA3 VACAS" } }), { que: "ganado" });
  const h = [pago(5, 700), { ...dia(5, "2026-01-05", "GO1 TRAC ALTO"), escrito: { actividad: "GO1 TRAC ALTO", ubicacion: "" }, claves: ["GO1"] }];
  const a = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas }).actividades[0];
  assert.deepEqual([a.parcelaId, a.esBodega, a.cultivoBodega, a._deRaya.general.maquina], [null, true, "__general__", "Tractor alto"]);
});

test("el_cultivo_que_ya_se_dijo_en_las_claves_manda_sobre_como_empieza_la_palabra", () => {
  
  const c = new Map([["MA", { clave: "MA", clase: "cultivo", significado: "Maiz amarillo" }], ["TR", { clave: "TR", clase: "cultivo", significado: "Jitomate" }], ["CHLES", { clave: "CHLES", clase: "cultivo", significado: "Chiles" }]]);
  assert.deepEqual(["MA", "TR 10X350", "CHLES", "TOMATILLO", "AJOS"].map(x => cultivoConCatalogo(x, c)), ["Maíz amarillo", "Jitomate", "Chile", "Tomatillo", "Ajo"]);
});

test("la_dispersion_que_no_viene_en_la_raya_se_suma_desde_su_semana_y_se_dice_estimada", async () => {
  const { decirDispersionDeRaya, dispersionesDeRaya, leerDispersionesPegadas } = await import("./costoRaya.js");
  const q = { id: "u", nombre: "Admin", rol: "admin" }, dice = (x, i) => decirDispersionDeRaya({ ...x, quien: q, cuando: `2026-12-12T10:00:0${i}Z`, fecha: "2026-12-12" });
  const pegado = leerDispersionesPegadas("PERSONA UNO, $2,395.00, 2026-01-10\nrenglón sin importe\nOTRA PERSONA; 1000");
  assert.deepEqual([pegado.ok, pegado.mal], [[{ nombre: "PERSONA UNO", monto: 2395, desde: "2026-01-10" }, { nombre: "OTRA PERSONA", monto: 1000, desde: "" }], ["renglón sin importe"]]);
  const evs = [dice(pegado.ok[0], 1).evento];
  const sem = (n, desde, hasta) => ({ ...pago(n, 1000), hoja: `S${n}`, fecha: hasta, semana: { desde, hasta } });
  const h = [sem(5, "2026-01-01", "2026-01-03"), { ...dia(5, "2026-01-02", "A08 SF3 AJO"), hoja: "S5" }, { ...sem(5, "2026-01-12", "2026-01-17"), hoja: "T5" }, { ...dia(5, "2026-01-13", "A08 SF3 AJO"), hoja: "T5" }, { ...dia(5, "2026-01-14", "A08 SF3 AJO"), hoja: "T5" }];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas, dispersiones: dispersionesDeRaya(evs) });
  assert.deepEqual(r.actividades.map(a => [a.fecha, a.costoTotal, a._deRaya.dispersion || 0, !!a._deRaya.estimado, a._deRaya.soloEfectivo]), [["2026-01-02", 1000, 0, false, true], ["2026-01-13", 1697.5, 2395, true, false], ["2026-01-14", 1697.5, 2395, true, false]]);
  assert.deepEqual([r.total, r.dispersado], [4395, 2395]);
  evs.push(dice({ ...pegado.ok[0], monto: 0 }, 2).evento);
  assert.equal(dispersionesDeRaya(evs).size, 0, "con cero se quita");
});

test("lo_dispersado_que_dice_la_lista_de_nomina_manda_sobre_lo_estimado_aunque_sea_cero", async () => {
  const { decirDispersionDeRaya, dispersionesDeRaya } = await import("./costoRaya.js");
  const { meterLista, dispersadoDeLaLista, listaDeLectura } = await import("./listaNomina.js");
  const q = { id: "u", nombre: "Admin", rol: "admin" }, s = (i) => ({ quien: q, cuando: `2026-12-12T10:00:0${i}Z`, fecha: "2026-12-12" });
  const evs = [decirDispersionDeRaya({ nombre: "PERSONA UNO", monto: 2000, ...s(1) }).evento, decirDispersionDeRaya({ nombre: "OTRA PERSONA", monto: 900, ...s(2) }).evento];
  const lista = listaDeLectura({ lista_nomina: { periodo: "5 al 10 de enero 2026", notas: [], renglones: [
    { nombre: "Persona Uno", sueldo: "3500", disperso: "2,395.00", faltas: "0", horas: "0", prestamo: "0", efectivo: "1105", nuevo_prestamo: "", a_mano: "", firmo: "si" },
    { nombre: "Otra Persona", sueldo: "3500", disperso: "$ -", faltas: "0", horas: "0", prestamo: "0", efectivo: "3500", nuevo_prestamo: "", a_mano: "", firmo: "si" },
  ] } });
  evs.push(...meterLista({ lista, ...s(3) }).eventos);
  const h = [pago(1, 1105), dia(1, "2026-01-06", "A08 SF3 AJO"), pago(2, 3500, "OTRA PERSONA"), dia(2, "2026-01-07", "A08 SF3 AJO")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas, dispersiones: dispersionesDeRaya(evs), dispersadoExacto: dispersadoDeLaLista(evs) });
  assert.deepEqual(r.actividades.map(a => [a.trabajadorNombre, a.costoTotal, !!a._deRaya.estimado, !!a._deRaya.deLista]), [["PERSONA UNO", 3500, false, true], ["OTRA PERSONA", 3500, false, false]]);
  assert.deepEqual([r.dispersado, r.dispersadoDeLista], [2395, 2395], "la lista dice cero para la otra persona: no se le suma la estimada");
  // Fuera de la semana de la lista sigue la estimación.
  const r2 = costoDeLaRaya({ historico: [{ ...pago(3, 1000), semana: { desde: "2026-01-12", hasta: "2026-01-17" }, fecha: "2026-01-17" }, dia(3, "2026-01-13", "A08 SF3 AJO")], catalogo: cat, ligas, parcelas, dispersiones: dispersionesDeRaya(evs), dispersadoExacto: dispersadoDeLaLista(evs) });
  assert.deepEqual([r2.actividades[0].costoTotal, r2.actividades[0]._deRaya.estimado], [3000, true]);
});

test("el_detalle_dice_el_nombre_de_la_actividad_no_su_clave", async () => {
  const { nombreDeActividad } = await import("./costoRaya.js");
  const { catalogoDeClaves } = await import("./claves.js");
  const ev = (id, datos) => ({ id, tipo: "clave_aprendida", cuando: "2026-12-01T10:00:00Z", fecha: "2026-12-01", datos, _validacion: "autorizado" });
  const cat = catalogoDeClaves([ev("c1", { clase: "actividad", clave: "A08", significado: "DESHIERBAR" }), ev("c2", { clase: "actividad", clave: "GO1", significado: "ARREGLAR MAQUINARIA" }), ev("c3", { clase: "actividad", clave: "MOLINO", significado: "GO1" })]);
  assert.equal(nombreDeActividad("A08", cat), "Deshierbe", "de la raya «Deshierbar» y en la app «Deshierbe»: la misma actividad, un solo nombre");
  assert.equal(nombreDeActividad("a08", cat), "Deshierbe");
  assert.equal(nombreDeActividad("MOLINO", cat), "Arreglar maquinaria", "una clave que se dijo que es otra se lee como esa otra");
  assert.equal(nombreDeActividad("A99", cat), "A99", "lo que nadie ha dicho se queda como venía");
  assert.equal(nombreDeActividad("", cat), "");
});

// Luis, 17 dic: «sí, júntalas». Con su clave «Empacar» ya era Empaque; escrito con letra, seguía siendo otra actividad y en los reportes salían las dos (25 dic).
test("la_misma_actividad_escrita_con_letra_o_con_su_clave_es_una_sola", async () => {
  const { nombreDelDia } = await import("./costoRaya.js"), cat = new Map([["A30", { clave: "A30", clase: "actividad", significado: "Empacar" }]]);
  assert.equal(nombreDelDia({ actividad: "A30" }, undefined, cat), "Empaque");
  for (const [escrito, es] of [["EMPACAR CHILES", "Empaque"], ["LIMPIAR BODEGA", "Limpieza"], ["MECANICO", "Arreglar maquinaria"], ["DESHIERBE SF1", "Deshierbe"], ["CRIBAR FRIJOL", "Cribar"]]) assert.equal(nombreDelDia({ actividad: "", escrito: { actividad: escrito } }, undefined, cat), es, escrito);
});
test("una_clave_mal_escrita_se_lee_por_lo_que_esa_persona_hizo_esa_semana", async () => {
  const { claveDelDia } = await import("./costoRaya.js");
  const cat = new Map([["A08", { clave: "A08", clase: "actividad", significado: "Deshierbar" }], ["A26", { clave: "A26", clase: "actividad", significado: "Limpiar" }], ["A24", { clave: "A24", clase: "actividad", significado: "Corte" }]]);
  const semana = (c) => [{ actividad: c }, { actividad: c }];
  assert.equal(claveDelDia({ actividad: "AA08" }, semana("A08"), cat).clave, "A08", "se les fue una A de más");
  assert.equal(claveDelDia({ actividad: "A62" }, semana("A26"), cat).clave, "A26", "se fue chueco");
  assert.equal(claveDelDia({ actividad: "", escrito: { actividad: "24 SF3 AJOS" } }, semana("A24"), cat).clave, "A24", "el número sin la A");
  assert.equal(claveDelDia({ actividad: "A62" }, semana("A08"), cat).clave, "A62", "si esa semana no lo dice, se queda como venía");
  assert.match(claveDelDia({ actividad: "AA08" }, semana("A08"), cat).corregida.porque, /otros días de esa semana/);
});

test("una_clave_conocida_escrita_dentro_del_renglon_es_la_del_dia", async () => {
  const { claveDelDia } = await import("./costoRaya.js");
  const cat = new Map([["A12", { clave: "A12", clase: "actividad", significado: "Juntar" }]]);
  assert.equal(claveDelDia({ actividad: "", escrito: { actividad: "SF3 A12 SINTILLA AJOS" } }, [], cat).clave, "A12");
  assert.equal(claveDelDia({ actividad: "A30" }, [], cat).clave, "A30", "una que nadie ha dicho y no coincide con su semana se queda como venía");
});

test("un_dia_sin_lugar_toma_el_de_los_otros_dias_de_esa_persona_esa_semana_si_todos_dicen_el_mismo", () => {
  const h = [pago(5, 300), dia(5, "2026-01-05", "A16 RA4 AJOS"), dia(5, "2026-01-06", "A08"), dia(5, "2026-01-07", "A16 RA4 AJOS")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  const a = r.actividades.find(x => x.fecha === "2026-01-06");
  assert.equal(a.parcelaId, "p4"); assert.match(a._deRaya.delTexto.lugarPor, /misma persona/);
  const h2 = [pago(5, 300), dia(5, "2026-01-05", "A16 RA4 AJOS"), dia(5, "2026-01-06", "A08"), dia(5, "2026-01-07", "A16 SF3 AJOS")];
  assert.equal(costoDeLaRaya({ historico: h2, catalogo: cat, ligas, parcelas }).actividades.find(x => x.fecha === "2026-01-06").parcelaId, null, "con dos lugares esa semana no se escoge");
});

test("una_actividad_que_siempre_fue_de_un_cultivo_le_da_su_cultivo_al_dia_que_no_lo_dice", () => {
  const h = [pago(5, 500), ...["05", "06", "07"].map(d => dia(5, `2026-01-${d}`, "AFLOJA FRIJOL SF3")), dia(5, "2026-01-09", "AFLOJA RA4")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  const a = r.actividades.find(x => x.fecha === "2026-01-09");
  assert.equal(a.cultivo, "Frijol"); assert.match(a._deRaya.delTexto.cultivoPor, /3 veces/);
});

test("el_hilo_y_las_estacas_son_de_los_tomates_aunque_no_lo_digan", () => {
  const h = [pago(5, 400), dia(5, "2026-01-05", "QUITA HILO RA4"), dia(5, "2026-01-06", "SACA ESTAC RA4"), dia(5, "2026-01-07", "PONE HILO SF3 CHI")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas, siembras: [{ id: "s", parcelaId: "p4", cultivoNombre: "Tomatillo", fechaSiembra: "2025-08-01", fechaCosechaReal: "2025-12-01" }] });
  const [q, sa, pon] = r.actividades;
  assert.equal(q.cultivo, "Tomatillo", "el tomate que tuvo esa parcela"); assert.equal(sa.cultivo, "Tomatillo");
  assert.equal(pon.cultivo, "Chile", "Luis, 19 dic: lo escrito manda; si la raya dice chile, es del chile");
});

test("arpillar_es_del_cultivo_que_escribio_la_raya", () => {
  const h = [pago(5, 200), dia(5, "2026-01-05", "ARPILLA AJOS RA4"), dia(5, "2026-01-06", "ARPILLA AJOS RA4")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  const rs = registrosDe({ actividadesContables: r.actividades }, { catalogo: cat });
  assert.ok(rs.every(x => x.cultivo === "Ajo"), rs.map(x => x.cultivo).join());
});

test("isn_es_sin_volteado_y_no_lleva_parte_de_lo_pagado", () => {
  assert.equal(claseDeDia({ actividad: null, escrito: { actividad: "ISN" }, observacion: "ISN" }), "falta");
});

test("una_frase_escrita_una_palabra_por_dia_se_lee_junta_y_lo_ilegible_es_lo_del_dia_de_al_lado", () => {
  const h = [pago(5, 600), dia(5, "2026-01-05", "ARMA"), dia(5, "2026-01-06", "TRCTOR"), dia(5, "2026-01-07", "90"), dia(5, "2026-01-08", "A16 RA4 AJOS"), dia(5, "2026-01-09", "~~~~~~"), dia(5, "2026-01-10", "A16 RA4 AJOS")];
  const r = costoDeLaRaya({ historico: h, catalogo: catalogoDeClaves([{ tipo: "clave_aprendida", cuando: "2026-01-01T00:00:00Z", datos: { clave: "A16", clase: "actividad", significado: "Riego" } }]), ligas, parcelas });
  assert.deepEqual(r.actividades.slice(0, 3).map(a => a.tipo), ["Mover o armar maquinaria", "Mover o armar maquinaria", "Mover o armar maquinaria"]);
  assert.ok(r.actividades.slice(0, 3).every(a => a.cultivoBodega === "__general__"));
  const x = r.actividades.find(a => a.fecha === "2026-01-09");
  assert.equal(x.parcelaId, "p4"); assert.equal(x._deRaya.escrito, "~~~~~~"); assert.match(x._deRaya.leidoComo, /antes y el de después/);
});

test("un_cultivo_donde_va_el_lugar_es_de_ese_cultivo_y_la_bodega_sin_cultivo_es_general", () => {
  const h = [pago(5, 200), dia(5, "2026-01-05", "A26 AJO 6X40"), dia(5, "2026-01-06", "A26 BOD D VENENOS")];
  const r = costoDeLaRaya({ historico: h, catalogo: cat, ligas, parcelas });
  assert.equal(r.actividades[0].cultivo, "Ajo"); assert.equal(r.actividades[0].parcelaId, null);
  assert.equal(r.actividades[1].cultivoBodega, "__general__"); assert.equal(r.actividades[1]._deRaya.general.que, "bodega", "es de la bodega, no lo general del rancho (25 dic)");
});

test("la_misma_actividad_en_la_misma_parcela_esas_semanas_da_el_cultivo_y_lo_ilegible_sin_vecinos_es_lo_que_mas_se_hizo", () => {
  const h = [pago(5, 300), dia(5, "2026-01-05", "ECHA TIERRA RA4 CH"), dia(5, "2026-01-06", "ECHA TIERRA RA4 CH"), dia(5, "2026-01-07", "ECHAN TIERRA RA4"),
    pago(6, 100, "PERSONA DOS"), dia(6, "2026-01-08", "ACTIVIDAD UVICASION"),
    pago(7, 300, "PERSONA TRES"), dia(7, "2026-01-05", "A16 SF3 AJOS"), dia(7, "2026-01-06", "A16 SF3 AJOS"), dia(7, "2026-01-07", "A08 RA4 AJOS")];
  const ev = []; for (const [clave, significado] of [["A16", "Riego"], ["A08", "Deshierbe"]]) { const x = aprenderClave({ catalogo: catalogoDeClaves(ev), clave, clase: "actividad", significado, quien: { id: "u", nombre: "Prueba" }, cuando: "2026-01-01T00:00:00Z", fecha: "2026-01-01", azar: clave }); ev.push(x.evento); }
  const cat2 = catalogoDeClaves(ev);
  const r = costoDeLaRaya({ historico: h, catalogo: cat2, ligas, parcelas });
  assert.equal(r.actividades.find(a => a.fecha === "2026-01-07" && a.tipo === "Echar tierra").cultivo, "Chile");
  const u = r.actividades.find(a => a.trabajadorNombre === "PERSONA DOS");
  assert.equal(u.tipo, "Riego"); assert.equal(u.parcelaId, "p3"); assert.match(u._deRaya.leidoComo, /lo que más se hizo esa semana/);
});

// Los renglones que ya habían entrado perdieron el número al leerse, pero la celda completa se guardó: se vuelve a leer de ahí, sin subir otra vez el archivo.
test("lo_que_la_raya_escribio_en_naranjo_2_se_carga_a_naranjo_2_tambien_en_lo_que_ya_habia_entrado", () => {
  const par = [{ id: "n1", nombre: "Naranjo 1" }, { id: "n2", nombre: "Naranjo 2" }], lig = new Map([["NARANJO", { clave: "NARANJO", tipo: "grupo", parcelaIds: ["n1", "n2"] }], ["NARANJO1", { clave: "NARANJO1", tipo: "parcela", parcelaId: "n1" }], ["NARANJO2", { clave: "NARANJO2", tipo: "parcela", parcelaId: "n2" }]]);
  const viejo = (renglon, fecha, celda, cultivoEscrito) => dia(renglon, fecha, celda, { claves: ["A17", "NARANJO"], escrito: { actividad: celda, ubicacion: "NARANJO" }, cultivoEscrito });
  const h = [pago(5, 1000), viejo(5, "2026-01-05", "A17 NARANJO 2TM", "2TM"), viejo(5, "2026-01-06", "A17 NARANJO2 T/M", "T/M"), viejo(5, "2026-01-07", "A17 NARA 1 CHILES", "CHILES"), viejo(5, "2026-01-08", "A17 NARANJO CHILES", "CHILES"), viejo(5, "2026-01-09", "A17 NARANJO 10X350 CHILES", "10X350 CHILES")], r = costoDeLaRaya({ historico: h, catalogo: cat, ligas: lig, parcelas: par });
  assert.deepEqual(r.actividades.map(a => [a.fecha.slice(8), a.parcelaId]), [["05", "n2"], ["06", "n2"], ["07", "n1"], ["08", "n1"], ["09", "n1"]]); assert.equal(sumarDinero(r.actividades.map(a => a.costoTotal)), 1000, "el total del rancho no cambia");
  assert.deepEqual(r.actividades.slice(0, 2).map(a => a._deRaya.lugar), ["NARANJO2", "NARANJO2"]);
});
