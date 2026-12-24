// La «Bitácora de actividades para nómina» (Luis, 20 dic: «Migue me mandó esto de la raya»). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerBitacoraNomina, lugarDeBitacora, semanaDeLaHoja, cajaDeLaHoja, ABREVIATURAS } from "./bitacoraNomina.js";
import { proponer, confirmarIncorporacion, historicoDe, bandejaDe } from "./importacion.js";
import { archivosPorCompletar } from "./historicoLotes.js";
import { costoDeLaRaya } from "./costoRaya.js";
import { actividadDeTexto } from "./textoDeRaya.js";

const DIAS = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"];
// Una hoja como la del rancho: por día T1 PARC T2 PARC T3 PARC LATE, y a la derecha lo de la nómina.
function hoja(personas, { cuadrillas = [] } = {}) {
  const dias = [null, null], enc = [null, "Empleado"];
  for (const d of DIAS) { dias.push(d, null, null, null, null, null, null); enc.push("T1", "PARC", "T2", "PARC", "T3", "PARC", "LATE"); }
  enc.push("Faltas", "Sueldo", "Dispersion", "Efectivo", "Final", "Prestamos", "Total", null, "Prestamos a fin de año");
  const filas = [[], [null, "Bitacora de actividades del ", null, null, "7 al 12 de Dic"], dias, enc];
  for (const p of personas) {
    const f = [null, p.nombre];
    for (let d = 0; d < 6; d++) { const c = p.dias[d] || []; for (let k = 0; k < 3; k++) f.push(c[k]?.[0] ?? null, c[k]?.[1] ?? null); f.push(null); }
    f.push(p.faltas || 0, p.sueldo, p.disperso ?? null, p.sueldo - (p.disperso || 0), p.final, p.abono ?? null, p.final - (p.abono || 0), null, p.debe ?? null);
    filas.push(f);
  }
  filas.push([]);
  if (cuadrillas.length) {
    const t = [null, null], u = [null, null];
    for (const d of DIAS) { t.push(d, null); u.push("Unidad", "Valor"); }
    filas.push(t, u);
    for (const c of cuadrillas) { const f = [null, c.nombre]; for (let d = 0; d < 6; d++) f.push(c.dias[d]?.[0] ?? null, c.dias[d]?.[1] ?? null); filas.push(f); }
  }
  return filas;
}
const todo = (a, l) => [[a, l], [a, l], [a, l]];
const semanaDe = (a, l) => [todo(a, l), todo(a, l), todo(a, l), todo(a, l), todo(a, l), [[a, l], [a, l]]];

test("la_bitacora_para_nomina_se_lee_por_cortes_y_cada_dia_pesa_lo_mismo", () => {
  const filas = hoja([
    { nombre: "PERSONA UNO", sueldo: 3600, disperso: 2400, final: 1200, dias: semanaDe("DESH", "R4") },
    { nombre: "PERSONA DOS", sueldo: 3600, final: 3600, abono: 500, debe: 4000, dias: [[["AFLOHULE", "NAR1"], ["RASTR", null], ["RASTR", null]], todo("JF", "CAN"), todo("APCHI", "B2"), todo("MEC", null), todo("V", null), [["RIEGO", "WERO"], ["RIEGO", "WERO"]]] },
  ]);
  const s = leerBitacoraNomina(filas, "Nomina 12Dic26 ", { hoy: "2026-12-20" });
  assert.deepEqual(s.semana, { desde: "2026-12-07", hasta: "2026-12-12" });
  const uno = s.registros.filter(r => r.nombre === "PERSONA UNO");
  assert.equal(uno.length, 6, "tres cortes iguales son UN tramo por día");
  assert.ok(uno.every(r => r.peso === 1 && !r.corte && r.escrito.actividad === "DESHIERBAR" && r.escrito.ubicacion === "RA4" && r.escrito.comoVenia === "DESH R4"));
  assert.equal(uno[5].fecha, "2026-12-12", "el sábado de dos cortes es un día entero");
  const lunes = s.registros.filter(r => r.nombre === "PERSONA DOS" && r.fecha === "2026-12-07");
  assert.deepEqual(lunes.map(r => [r.escrito.actividad, r.corte, Math.round(r.peso * 100)]), [["AFLOJA HULE", "T1", 33], ["RASTREAR", "T2-T3", 67]]);
  assert.deepEqual(s.pagos.map(p => [p.monto, p.dispersion, p.abono]), [[1200, 2400, 0], [3600, 0, 500]]);
  assert.deepEqual(s.prestamos.map(p => [p.nombre, p.saldo]), [["PERSONA DOS", 4000]]);
  assert.deepEqual(s.sinLeer, []);
});

test("los_lugares_de_la_bitacora_se_escriben_como_en_la_raya_de_siempre", () => {
  assert.deepEqual(["R4", "51", "NAR1", "WERO2", "WERO", "C2", "B2", "ALL", "DJ2", "CAN", "sf2"].map(lugarDeBitacora), ["RA4", "RA51", "NARANJO1", "GU2", "GU1", "CA2", "BOD", "GEN", "DJ2", "CAN", "SF2"]);
  assert.deepEqual(semanaDeLaHoja("Nomina 5Dic26"), { desde: "2026-11-30", hasta: "2026-12-05" });
  assert.equal(semanaDeLaHoja("Hoja1"), null);
});

test("cada_abreviatura_dicha_se_lee_con_el_nombre_de_su_actividad", () => {
  const nombre = (a) => actividadDeTexto(ABREVIATURAS[a])?.nombre;
  assert.deepEqual(["DESH", "DESB", "MOL", "SUB", "APCHI", "EMPCH", "SEMILLACH", "JF", "VOLFRI", "AFFRI", "TRILL", "PINTO", "HULE", "AFLOHULE", "SAHUL", "JUNTC", "CINT", "RIE", "AGUA", "V", "MEC", "SUP"].map(nombre),
    ["Deshierbe", "Desbrozar", "Moler", "Subsoleo", "Seleccionar", "Empacar", "Sacar semilla", "Juntar", "Voltear", "Aflojar", "Trillar", "Cribar", "Poner hule", "Aflojar hule", "Sacar hule", "Juntar cintilla", "Cintilla", "Riego", "Riego", "Vacaciones", "Reparar maquinaria", "Supervisar"]);
  for (const a of Object.keys(ABREVIATURAS)) assert.ok(a === "F" || actividadDeTexto(ABREVIATURAS[a]), `«${a}» no se lee`);
});

test("el_costo_de_la_bitacora_es_el_efectivo_mas_lo_dispersado_escrito_y_suma_exacto", () => {
  const filas = hoja([
    { nombre: "PERSONA UNO", sueldo: 3600, disperso: 2400, final: 1200, dias: semanaDe("DESH", "R4") },
    { nombre: "PERSONA DOS", sueldo: 3600, final: 3600, abono: 500, dias: [[["AFLOHULE", "NAR1"], ["RASTR", "R4"], ["RASTR", "R4"]], todo("JF", "CAN"), todo("APCHI", "B2"), todo("MEC", null), todo("V", null), todo("F", null)] },
    { nombre: "PERSONA TRES", sueldo: 3000, disperso: 1000, final: 2000, dias: [] },
  ], { cuadrillas: [{ nombre: "Las de prueba", dias: [[10, 350], [5, 350]] }, { nombre: "Superv", dias: [[1, 350]] }, { nombre: "Flete", dias: [] }] });
  const r = proponer({ id: "d1", huella: "abcdef1234567890", nombre: "Bitacora.xlsx", hojas: [{ nombre: "Nomina 12Dic26", filas }, { nombre: "Nomina 26Dic26", filas }] }, { hoy: "2026-12-20" });
  assert.equal(r.propuestas.filter(p => p.accion === "duplicado").length, 0, "dos tramos del mismo día no son «repetidos»");
  assert.ok(r.excepciones.some(e => /Nomina 26Dic26.*no se lee todavía/.test(e)), "la semana que no ha acabado no entra");
  const historico = r.propuestas.filter(p => p.destino === "historico").map(p => p.datos);
  assert.ok(historico.every(h => h.hoja === "Nomina 12Dic26"));
  assert.equal(r.propuestas.filter(p => p.destino !== "historico").length, 0, "no crea pagos, gastos ni personas");
  const c = costoDeLaRaya({ historico, ligas: new Map([["RA4", { tipo: "parcela", parcelaId: "p4" }]]), parcelas: [{ id: "p4", nombre: "Rancho 4" }] });
  assert.equal(c.total, 3600 + 3600 + 3000 + 5250 + 350);
  assert.equal(c.dispersado, 3400);
  assert.equal(Math.round(c.actividades.reduce((s, a) => s + a.costoTotal * 100, 0)) / 100, c.total, "lo repartido suma exacto");
  assert.equal(new Set(c.actividades.map(a => a.id)).size, c.actividades.length);
  const de = (n) => c.actividades.filter(a => a.trabajadorNombre === n);
  assert.ok(de("PERSONA UNO").every(a => a.costoTotal === 600 && a.parcelaId === "p4" && a.tipo === "Deshierbe" && a._deRaya.estimado === false));
  // PERSONA DOS: la falta del sábado no lleva parte; 3600 entre cinco días, y el lunes en tercios.
  const dos = de("PERSONA DOS");
  assert.deepEqual(dos.filter(a => a.fecha === "2026-12-07").map(a => [a.tipo, a.costoTotal, a.parcelaId]), [["Aflojar hule", 240, null], ["Rastreo", 480, "p4"]]);
  assert.equal(dos.find(a => a.tipo === "Seleccionar").cultivoBodega, "Chile");
  assert.equal(dos.find(a => a.tipo === "Juntar").cultivo, "Frijol");
  assert.equal(dos.find(a => a.tipo === "Vacaciones").parcelaId, null);
  assert.ok(!dos.some(a => a.fecha === "2026-12-12"));
  // Sin días escritos: lo pagado y lo dispersado cuentan, sin parcela.
  assert.deepEqual(de("PERSONA TRES").map(a => [a.tipo, a.costoTotal]), [["Pago sin días escritos", 3000]]);
  // La cuadrilla: unidades por su valor, sin parcela (la hoja no la dice).
  assert.deepEqual(de("Cuadrilla Las de prueba").map(a => [a.tipo, a.costoTotal, a.parcelaId]), [["Cuadrilla", 3500, null], ["Cuadrilla", 1750, null]]);
  assert.deepEqual(de("Cuadrilla Las de prueba · supervisor").map(a => a.costoTotal), [350]);
});

test("una_abreviatura_que_nadie_ha_dicho_se_queda_como_venia_y_se_avisa", () => {
  const s = leerBitacoraNomina(hoja([{ nombre: "PERSONA UNO", sueldo: 3600, final: 3600, dias: [todo("ZZZ", "R4"), todo("DESH", "R4"), todo("DESH", "R4")] }]), "Nomina 12Dic26", { hoy: "2026-12-20" });
  assert.deepEqual(s.sinLeer, [{ clave: "ZZZ", veces: 3 }]);
  assert.equal(s.registros[0].escrito.actividad, "ZZZ");
  assert.equal(leerBitacoraNomina([["a", "b"], ["c"]], "x"), null, "otra hoja no es una bitácora");
});

// ── 23 dic: la caja de la semana, el aguinaldo y volver a subir el archivo ──
const pon = (filas, r, c, v) => { while (filas.length <= r) filas.push([]); const f = filas[r]; while (f.length <= c) f.push(null); f[c] = v; };
// La caja va abajo a la derecha: concepto en su columna y el importe unas columnas después, como en la hoja del rancho.
function conCaja(filas, { entro = [], gastos = [], presto = [] }, desde = 30) {
  pon(filas, desde, 60, "Dinero y gastos"); pon(filas, desde, 67, "gastos"); pon(filas, desde, 71, "Prestamos");
  entro.forEach(([t, m], i) => { pon(filas, desde + 1 + i, 60, t); pon(filas, desde + 1 + i, 64, m); }); pon(filas, desde + 1 + entro.length, 60, "Total"); pon(filas, desde + 1 + entro.length, 64, entro.reduce((a, x) => a + x[1], 0));
  gastos.forEach(([t, m], i) => { pon(filas, desde + 1 + i, 67, t); pon(filas, desde + 1 + i, 69, m); }); pon(filas, desde + 1 + gastos.length, 67, "Total"); pon(filas, desde + 1 + gastos.length, 69, gastos.reduce((a, x) => a + x[1], 0));
  presto.forEach(([t, m], i) => { pon(filas, desde + 1 + i, 71, t); pon(filas, desde + 1 + i, 73, m); }); pon(filas, desde + 1 + presto.length, 71, "Total");
  pon(filas, desde + 14, 61, "Caja"); pon(filas, desde + 14, 64, 999); pon(filas, desde + 15, 67, "Egresos totales"); pon(filas, desde + 15, 69, 999);
  return filas;
}
// El aguinaldo, a la derecha de la lista de nómina: la lista lleva el apodo y la tabla el nombre completo, en el mismo renglón.
function conAguinaldo(filas, gente, desde = 5) {
  ["Empleado", "Sueldo"].forEach((t, i) => pon(filas, desde, 76 + i, t));
  ["Empleado", "Sueldo", "Disperso", "Efectivo total", "Aguinaldo", "Adeudos", "Balance", "Aguinaldo Disperso", null, "Efectivo Aguinaldo", "Total a entregar", "Transf 1"].forEach((t, i) => pon(filas, desde, 80 + i, t));
  gente.forEach((g, i) => { const r = desde + 1 + i, bal = g.da - (g.debe || 0), t = g.transf || 0; [[76, g.apodo], [77, 3500], [80, g.nombre], [81, 3500], [84, g.da], [85, g.debe || 0], [86, bal], [87, t || null], [89, bal - t], [90, bal - t + 1000], [91, g.pendiente ? "PENDIENTE DE PAGO" : null]].forEach(([c, v]) => pon(filas, r, c, v)); });
  const fin = desde + 3 + gente.length; pon(filas, fin, 80, "Alguien de la bodega"); pon(filas, fin, 84, 9999);
  return filas;
}
const persona = (nombre, mas = {}) => ({ nombre, sueldo: 3600, final: 3600, dias: semanaDe("DESH", "R4"), ...mas });
const leer = (huella, hojas, historico = [], mas = {}) => proponer({ id: `doc-${huella}`, huella: huella.repeat(20).slice(0, 20), nombre: "Bitacora.xlsx", formato: "excel", hojas, ...mas }, { hoy: "2026-12-28", inicio: "2026-11-20", historico });
const meter = (r, docId) => r.propuestas.filter(p => p.destino === "historico" && p.accion !== "duplicado").map(p => ({ ...p.datos, llave: p.llave, docId }));
const Q = { id: "u1", nombre: "ADMIN DE PRUEBA", rol: "admin" };

test("la_caja_de_la_semana_se_lee_por_lo_que_entro_lo_que_se_pago_y_lo_que_se_presto", () => {
  const caja = cajaDeLaHoja(conCaja(hoja([persona("PERSONA UNO")]), { entro: [["Inicio la semana con", 4900], ["SAQUE DE BANCO", 50000], ["Prestamo Fulano", 500]], gastos: [["Gas", 500], ["Sueldo y Aguinaldo", 46000]], presto: [["Prest mengano", 300], ["Zutano", 200]] }));
  assert.deepEqual(caja.map(c => [c.lado, c.concepto, c.monto, !!c.esLaRaya]), [["entrada", "Inicio la semana con", 4900, false], ["entrada", "SAQUE DE BANCO", 50000, false], ["entrada", "Prestamo Fulano", 500, false], ["salida", "Gas", 500, false], ["salida", "Sueldo y Aguinaldo", 46000, true], ["salida", "Préstamo a mengano", 300, false], ["salida", "Préstamo a Zutano", 200, false]]);
  assert.deepEqual(cajaDeLaHoja(hoja([persona("PERSONA UNO")])), [], "las semanas sin esa tabla no traen caja");
});

test("el_aguinaldo_de_la_hoja_trae_lo_que_se_dio_lo_descontado_y_a_quien_le_falta", () => {
  const filas = conAguinaldo(hoja([persona("UNO"), persona("DOS"), persona("TRES")]), [{ apodo: "UNO", nombre: "PERSONA UNO COMPLETA", da: 10000, transf: 4000 }, { apodo: "Apodo nuevo", nombre: "PERSONA DOS COMPLETA", da: 8000, debe: 3000 }, { apodo: "TRES", nombre: "PERSONA TRES COMPLETA", da: 9000, pendiente: true }]);
  const s = leerBitacoraNomina(filas, "Nomina 19Dic26", { hoy: "2026-12-28" });
  assert.deepEqual(s.aguinaldo.map(a => [a.nombre, a.nombreCompleto, a.aguinaldo, a.adeudos, a.transferencia, a.pendiente]), [["UNO", "PERSONA UNO COMPLETA", 10000, 0, 4000, false], ["DOS", "PERSONA DOS COMPLETA", 8000, 3000, 0, false], ["TRES", "PERSONA TRES COMPLETA", 9000, 0, 0, true]],
    "a quien en la lista le ponen otro nombre se le deja el de la bitácora, y lo de abajo (la bodega) no se lee");
  assert.equal(s.pagos.length, 3); assert.deepEqual(leerBitacoraNomina(hoja([persona("UNO")]), "Nomina 19Dic26", { hoy: "2026-12-28" }).aguinaldo, []);
});

test("volver_a_subir_la_bitacora_con_una_semana_mas_no_cuenta_dos_veces_las_de_antes", () => {
  // Sin esto, subir el archivo con la semana nueva metía otra vez las que ya estaban: 7,200 pesos se volvían 21,600.
  const s12 = () => ({ nombre: "Nomina 12Dic26", filas: hoja([persona("UNO"), persona("DOS")]) }), s19 = { nombre: "Nomina 19Dic26", filas: hoja([persona("UNO"), persona("DOS")]) };
  const a = meter(leer("a", [s12()]), "doc-a"), r = leer("b", [s12(), s19], a), b = meter(r, "doc-b");
  assert.equal(costoDeLaRaya({ historico: a }).total, 7200); assert.equal(costoDeLaRaya({ historico: [...a, ...b] }).total, 14400);
  assert.ok(b.every(x => x.hoja === "Nomina 19Dic26")); assert.equal(r.reemplaza, undefined); assert.ok(r.excepciones.some(e => /Nomina 12Dic26.*ya estaba metida, igual/.test(e))); assert.ok(!r.excepciones.some(e => /OJO/.test(e)));
});

test("si_una_semana_ya_metida_cambio_vale_la_ultima_y_la_de_antes_se_guarda", () => {
  const evs = [], entra = (huella, hojas) => { const r = leer(huella, hojas, historicoDe(evs)), k = confirmarIncorporacion({ doc: { id: `doc-${huella}`, nombre: "Bitacora.xlsx", estado: "propuesto" }, resultado: r, quien: Q, cuando: `2026-12-2${evs.length}T18:00:00Z`, fecha: "2026-12-20", azar: 0.1 + evs.length / 100 }); if (k.ok) evs.push(...k.eventos); return { r, k }; };
  const uno = { nombre: "Nomina 12Dic26", filas: hoja([persona("UNO"), persona("DOS")]) }, corregida = { nombre: "Nomina 12Dic26", filas: hoja([persona("UNO", { final: 3000 }), persona("DOS"), persona("TRES")]) };
  entra("a", [uno]); assert.equal(costoDeLaRaya({ historico: historicoDe(evs) }).total, 7200);
  const { r } = entra("b", [corregida]); assert.deepEqual(r.reemplaza.map(x => [x.docId, x.hoja, x.semana]), [["doc-a", "Nomina 12Dic26", "2026-12-12"]]); assert.ok(r.excepciones.some(e => /vale ésta: la de antes se guarda y deja de contar/.test(e)));
  assert.equal(costoDeLaRaya({ historico: historicoDe(evs) }).total, 3000 + 3600 + 3600); assert.equal(evs.filter(e => e.tipo === "historico_lote").length, 2, "la de antes no se borra");
  // Y si alguien vuelve a subir la versión vieja, no le quita nada a la buena.
  const vieja = entra("c", [{ nombre: "Nomina 12Dic26", filas: hoja([persona("DOS")]) }]); assert.equal(vieja.k.ok, false); assert.equal(costoDeLaRaya({ historico: historicoDe(evs) }).total, 10200);
});

test("a_un_archivo_ya_metido_le_entra_solo_lo_que_la_app_ahora_le_lee", () => {
  // Como quedó en el rancho: metida con el lector de antes, sin su caja ni su aguinaldo, y sin decir con qué lector.
  const hojas = [{ nombre: "Nomina 19Dic26", filas: conAguinaldo(conCaja(hoja([persona("UNO"), persona("DOS")]), { entro: [["SAQUE DE BANCO", 9000]], gastos: [["Gas", 500]], presto: [] }), [{ apodo: "UNO", nombre: "PERSONA UNO COMPLETA", da: 10000 }]) }];
  const todo_ = leer("a", hojas), antes = { ...todo_, propuestas: todo_.propuestas.filter(p => !["caja_raya", "raya_aguinaldo"].includes(p.datos.clase)) }, doc = { id: "doc-a", nombre: "Bitacora.xlsx", estado: "propuesto" };
  const k = confirmarIncorporacion({ doc, resultado: antes, quien: Q, cuando: "2026-12-20T18:00:00Z", fecha: "2026-12-20", azar: 0.1 }); k.eventos.forEach(e => { delete e.datos.lector; });
  assert.deepEqual(archivosPorCompletar(k.eventos).map(x => x.docId), ["doc-a"]);
  const metido = { ...doc, estado: "incorporado" }, r = leer("a", hojas, historicoDe(k.eventos));
  assert.equal(confirmarIncorporacion({ doc: metido, resultado: r, quien: Q, cuando: "2026-12-23T18:00:00Z", fecha: "2026-12-23", azar: 0.2 }).ok, false, "sin decir que es un complemento, no entra otra vez");
  const c = confirmarIncorporacion({ doc: metido, resultado: r, complemento: true, quien: Q, cuando: "2026-12-23T18:00:00Z", fecha: "2026-12-23", azar: 0.2 }), evs = [...k.eventos, ...c.eventos];
  assert.equal(c.cuenta.historico, 3); assert.deepEqual(archivosPorCompletar(evs), []); assert.equal(costoDeLaRaya({ historico: historicoDe(evs) }).total, 7200, "los días y lo pagado no se repiten");
  assert.deepEqual(historicoDe(evs).filter(x => ["caja_raya", "raya_aguinaldo"].includes(x.clase)).map(x => x.clase), ["caja_raya", "caja_raya", "raya_aguinaldo"]);
  const b = bandejaDe([{ id: "doc-a", tipo: "doc_recibido", estado: "vigente", cuando: "2026-12-20T17:00:00.000Z", fecha: "2026-12-20", datos: { nombre: "Bitacora.xlsx" } }, ...evs])[0]; assert.equal(b.lotes.length, 2); assert.equal(b.lector, 2);
  assert.ok(confirmarIncorporacion({ doc: metido, resultado: leer("a", hojas, historicoDe(evs)), complemento: true, quien: Q, cuando: "2026-12-24T18:00:00Z", fecha: "2026-12-24", azar: 0.3 }).cuenta.historico === undefined, "otra vez ya no le falta nada");
});

// 24 dic: la raya de cada semana y la bitácora para nómina son dos papeles del MISMO pago. Con los dos metidos, esa semana costaba y se pagaba dos veces.
test("la_misma_semana_en_la_raya_y_en_la_bitacora_cuenta_una_vez_y_vale_la_bitacora", () => {
  const raya = (n, semana = [7, "AL", 12, "DE", "DICIEMBRE", 2026]) => ({ nombre: "SEMANA 50", filas: [["", "SEMANA", "DEL", ...semana], ["", "", "", "LUNES", "", "MARTES", "", "MIERCOLES", "", "JUEVES", "", "VIERNES", "", "SABADO"], ["", "", "", ...[0, 1, 2, 3, 4, 5].flatMap(() => ["Actividad Ubicacion", ""])], ["Número", "NOMBRE", "", "Producto", "", "Producto", "", "Producto", "", "producto", "", "Producto", "", "producto", "", "PAGO", "FIRMA"],
    ...["UNO", "DOS", "TRES"].slice(0, n).map((q, i) => [i + 1, `PERSONA ${q}`, "", ...[0, 1, 2, 3, 4, 5].flatMap(() => ["A16 RA4 AJOS", ""]), 3000])] });
  const bitacora = { nombre: "Nomina 12Dic26", filas: hoja([persona("UNO", { final: 3600 }), persona("DOS", { final: 3600 })]) }, total = (evs) => costoDeLaRaya({ historico: historicoDe(evs) }).total;
  const entra = (evs, huella, h) => { const r = leer(huella, [h], historicoDe(evs)), k = confirmarIncorporacion({ doc: { id: `doc-${huella}`, nombre: `${huella}.xlsx`, estado: "propuesto" }, resultado: r, quien: Q, cuando: `2026-12-2${evs.length}T18:00:00Z`, fecha: "2026-12-20", azar: 0.1 + evs.length / 100 }); if (k.ok) evs.push(...k.eventos); return { r, k }; };
  // La raya primero: al meter la bitácora, vale la bitácora (trae además lo que se transfirió) y se dice lo que traía cada una.
  const a = []; assert.ok(entra(a, "a", raya(3)).k.ok); assert.equal(total(a), 9000);
  const b = entra(a, "b", bitacora); assert.deepEqual(b.r.reemplaza.map(x => x.hoja), ["SEMANA 50"]); assert.ok(b.r.excepciones.some(e => /la raya de esa semana.*3 persona.*9,000.*2 persona.*7,200/i.test(e)), b.r.excepciones.join("\n")); assert.equal(total(a), 7200);
  // Lo que la bitácora no trae (la caja de esa semana) se sigue contando de la raya; lo que las dos traen, una vez.
  const conSuCaja = raya(3); conSuCaja.filas.push([], ["", "INGRESOS", "", "", "", "GASTOS"], ["", 50000, "LO DEJO EL PATRON PARA RAYAS", "", "", 9000, "DE RAYAS"], ["", 123, "COMIENZA LA SEMANA", "", "", 350, "GAS PARA", "MONTACARGAS"]);
  const cajas = (evs) => historicoDe(evs).filter(x => x.clase === "caja_raya" && x.lado === "salida" && !x.esLaRaya).map(x => x.importe), f = []; entra(f, "f", conSuCaja); assert.deepEqual(cajas(f), [350]); entra(f, "b", bitacora); assert.deepEqual([total(f), cajas(f)], [7200, [350]]);
  const g = []; entra(g, "f", conSuCaja); entra(g, "h", { nombre: "Nomina 12Dic26", filas: conCaja(hoja([persona("UNO"), persona("DOS")]), { entro: [], gastos: [["Gas", 350]], presto: [] }) }); assert.deepEqual([total(g), cajas(g)], [7200, [350]]);
  const i = []; entra(i, "c", bitacora); entra(i, "f", conSuCaja); assert.deepEqual([total(i), cajas(i)], [7200, [350]], "y al revés, entra sólo su caja");
  // La bitácora primero: la raya de esa semana ya no entra.
  const c = []; entra(c, "c", bitacora); const d = entra(c, "d", raya(3)); assert.equal(d.k.ok, false); assert.ok(d.r.propuestas.filter(p => p.destino === "historico").every(p => p.accion === "duplicado")); assert.equal(total(c), 7200);
  // Otra semana sí entra.
  entra(c, "e", { ...raya(1, [14, "AL", 19, "DE", "DICIEMBRE", 2026]), nombre: "SEMANA 51" }); assert.equal(total(c), 10200);
});

// 24 dic: la bitácora trae hasta tres cortes por día y cada corte contaba como una jornada: una persona que vino seis días salía con diecisiete.
import { registrosDe } from "./ciclosDelRancho.js";
import { armarReporte } from "./disenador.js";
test("tres_cortes_del_mismo_dia_son_una_jornada_no_tres", () => {
  const dias = [[["DESH", "R4"], ["RIEG", "R4"], ["DESH", "SF3"]], todo("DESH", "R4"), todo("DESH", "R4"), todo("DESH", "R4"), todo("DESH", "R4"), [["DESH", "R4"], ["RIEG", "R4"]]];
  const h = meter(leer("a", [{ nombre: "Nomina 12Dic26", filas: hoja([persona("UNO", { dias }), persona("DOS")]) }]), "doc-a"), r = costoDeLaRaya({ historico: h }), l = registrosDe({ actividadesContables: r.actividades });
  assert.ok(r.actividades.length > 12, "los cortes distintos siguen siendo renglones aparte"); assert.equal(Math.round(l.reduce((k, x) => k + x.jornadas, 0) * 100) / 100, 12);
  const rep = armarReporte(l, { periodo: "todo", agrupar: ["actividad"], detalle: "grupos", extras: ["jornadas"] }, { hoy: "2026-12-28" }); assert.equal(rep.total.jornadas, 12, "y el reporte no pierde centésimas al redondear cada corte");
});
