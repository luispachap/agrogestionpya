// La «Bitácora de actividades para nómina» (Luis, 20 dic: «Migue me mandó esto de la raya»). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerBitacoraNomina, lugarDeBitacora, semanaDeLaHoja, ABREVIATURAS } from "./bitacoraNomina.js";
import { proponer } from "./importacion.js";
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
