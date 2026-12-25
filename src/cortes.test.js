import { test } from "node:test";
import assert from "node:assert/strict";
import { marcar } from "./checador.js";
import { manoDeObra, cambiarAjuste, cambiarHorario, cambiarDescansos, descansosDe, aclararTiempo, asignar } from "./cuadrillas.js";
import { sumarDinero, sumarDias } from "./calculos.js";
import { faltaPintarLoUltimo, losMismosDe, cortesVigentes, pintar, borrarCelda, tablaDelDia, celdasDelDia, valorDe, instanteDeCorte, seFueAntes, propuestaDelPlan, marcasPorLoPintado, actividadDeExterno, pintadosCon, llaveDePincel, paraPintarEnGrupo, conSoloLaEntradaPuesta, ultimoMotivoDeMarcas, hayQuePreguntarSiTermino } from "./cortes.js";
import { experienciaObservada, catalogoEn } from "./actividades.js";

const ENC = { id: "enc1", nombre: "ENCARGADO", rol: "encargado" };
const D = "2026-11-19";
const hist = (s) => [{ desde: "2026-01-01", sueldo_dia: s, anterior: s }];
const ANA = { id: "t-ana", nombre: "ANA", sueldo_dia: 400, historialSueldo: hist(400) };
const BETO = { id: "t-beto", nombre: "BETO", sueldo_dia: 400, historialSueldo: hist(400) };
let n = 0, reloj = 0;
const cap = () => new Date(Date.parse(`${D}T18:00:00-06:00`) + (++reloj) * 1000).toISOString();
const checa = (evs, t, hhmm) => { const r = marcar({ eventos: evs, trabajador: t, via: "pin", ahora: `${D}T${hhmm}:00-06:00`, fecha: D, quien: ENC, azar: (++n) / 1e6 }); assert.ok(r.ok, r.dice); return [...evs, r.evento]; };
const pinta = (evs, ts, corteId, parcelaId, actividad) => { const r = pintar({ eventos: evs, trabajadorIds: ts.map(t => t.id), fecha: D, corteId, cortes: cortesVigentes(evs), parcelaId, actividad, quien: ENC, capturado: cap(), azar: (++n) / 1e6 }); assert.ok(r.ok, r.dice); return [...evs, ...r.eventos]; };
const mo = (evs) => manoDeObra(evs, [ANA, BETO], { desde: D, hasta: D, hoy: "2026-11-20", ahora: `${D}T23:00:00-06:00` });
const costoEn = (r, p) => sumarDinero(r.partes.filter(x => x.parcelaId === p).map(x => x.monto));

test("pintar_los_cortes_reparte_el_dia_entre_parcelas_y_lo_no_pintado_queda_por_aclarar", () => {
  let evs = checa([], ANA, "07:00"); evs = checa(evs, ANA, "17:00");
  evs = pinta(evs, [ANA], "c1", "p1", "Riego"); evs = pinta(evs, [ANA], "c2", "p2", "Deshierbe");
  const r = mo(evs);
  // 7–10 en la uno (180 min), 10–13 en la dos (180 min), 13–17 sin pintar (240 min): el día ($400) se reparte por tiempo
  assert.equal(costoEn(r, "p1"), 120); assert.equal(costoEn(r, "p2"), 120); assert.equal(r.totalSinAsignar, 160, "lo no pintado no se le carga a la parcela de antes");
  assert.equal(sumarDinero(r.devengado.map(d => d.monto)), 400, "pintar no es pagar: su día es su día");
});

test("pintar_en_cualquier_orden_y_repintar_da_lo_mismo_y_lo_anterior_queda_en_el_historial", () => {
  let base = checa([], ANA, "07:00"); base = checa(base, ANA, "17:00");
  let a = pinta(base, [ANA], "c1", "p1", "Riego"); a = pinta(a, [ANA], "c2", "p2", "Deshierbe");
  let b = pinta(base, [ANA], "c2", "p2", "Deshierbe"); b = pinta(b, [ANA], "c1", "p1", "Riego");
  assert.deepEqual([costoEn(mo(a), "p1"), costoEn(mo(a), "p2")], [costoEn(mo(b), "p1"), costoEn(mo(b), "p2")], "el orden en que se pinta no cambia la cuenta");
  b = pinta(b, [ANA], "c1", "p2", "Deshierbe");   // se repinta el primer corte
  const c = celdasDelDia(b, { fecha: D }).get("t-ana|c1");
  assert.deepEqual(c.valor, { parcelaId: "p2", vehiculoId: null, actividad: "Deshierbe" });
  assert.equal(c.historial.length, 1); assert.equal(c.historial[0].valor.parcelaId, "p1", "lo de antes no se borra");
  assert.equal(costoEn(mo(b), "p2"), 240);
});

test("borrar_una_celda_no_borra_nada_y_ese_rato_queda_por_aclarar", () => {
  let evs = checa([], ANA, "07:00"); evs = checa(evs, ANA, "13:00");
  evs = pinta(evs, [ANA], "c1", "p1", "Riego"); evs = pinta(evs, [ANA], "c2", "p1", "Riego");
  const r0 = mo(evs); assert.equal(costoEn(r0, "p1"), 400);
  const br = borrarCelda({ trabajadorIds: ["t-ana"], fecha: D, corteId: "c2", cortes: cortesVigentes(evs), quien: ENC, capturado: cap(), azar: 0.9 });
  evs = [...evs, ...br.eventos];
  assert.equal(valorDe(celdasDelDia(evs, { fecha: D }), "t-ana", "c2"), null);
  const r = mo(evs); assert.equal(costoEn(r, "p1"), 200); assert.equal(r.totalSinAsignar, 200);
});

test("la_tabla_dice_quien_esta_pintado_y_no_checo_y_quien_checo_y_no_esta_pintado", () => {
  let evs = checa([], ANA, "07:00");
  evs = pinta(evs, [BETO], "c1", "p1", "Riego");
  const t = tablaDelDia({ eventos: evs, personas: [ANA, BETO], fecha: D, cortes: cortesVigentes(evs), hoy: D, ahora: `${D}T08:00:00-06:00` });
  assert.deepEqual(t.filas.map(f => f.persona.id), ["t-ana", "t-beto"]);
  assert.deepEqual(t.avisos.map(a => [a.clase, a.persona.id]), [["pintado_sin_checar", "t-beto"], ["sin_pintar", "t-ana"]]);
});

test("los_cortes_son_una_regla_del_rancho_y_con_la_semana_cerrada_no_se_pinta", () => {
  assert.deepEqual(cortesVigentes([]).map(c => c.nombre), ["7–10", "10–13", "14–17"]);
  const r = cambiarAjuste({ permitido: true, clave: "cortes_dia", valor: "dos", quien: { id: "u1", nombre: "ADMIN", rol: "admin" }, cuando: `${D}T06:00:00-06:00`, fecha: D });
  assert.ok(r.ok, r.dice);
  assert.deepEqual(cortesVigentes([r.evento]).map(c => c.nombre), ["7–12", "13–17"]);
  assert.equal(pintar({ eventos: [], trabajadorIds: ["t-ana"], fecha: D, corteId: "c1", cortes: cortesVigentes([]), parcelaId: "p1", actividad: "Riego", quien: ENC, capturado: cap(), semanaCerrada: true }).ok, false);
  assert.equal(instanteDeCorte(D, "07:00"), "2026-11-19T13:00:00.000Z");
});

// ─── Lo que pasó de «Registro de varios» y del reparto a la tabla (23 nov) ───
const az = () => (++n) / 1e6;

test("pintar_como_el_plan_propone_los_cortes_que_ya_empezaron_y_siguen_vacios_y_no_escoge_entre_dos_tareas_sin_hora", () => {
  const F = "2026-11-23", cortes = cortesVigentes([]);
  const ind = [
    { id: "i1", tipo: "tarea", estado: "mandada", fecha: F, asignadoA: "t1", parcelaId: "p1", que: "deshierbe" },
    { id: "i2", tipo: "tarea", estado: "mandada", fecha: F, asignadoA: "t2", parcelaId: "p1", que: "riego", hora: "07:00" },
    { id: "i3", tipo: "tarea", estado: "mandada", fecha: F, asignadoA: "t2", parcelaId: "p2", que: "deshierbe", hora: "10:00" },
    { id: "i4", tipo: "tarea", estado: "mandada", fecha: F, asignadoA: "t3", parcelaId: "p1", que: "riego" },
    { id: "i5", tipo: "tarea", estado: "mandada", fecha: F, asignadoA: "t3", parcelaId: "p2", que: "corte" },
    { id: "i6", tipo: "tarea", estado: "cambiada", fecha: F, asignadoA: "t4", parcelaId: "p1", que: "riego" },
  ];
  const ahora = "2026-11-23T17:30:00.000Z";   // 11:30 en Zacatecas: ya empezaron el corte de 7 y el de 10
  const r = propuestaDelPlan({ indicaciones: ind, fecha: F, presentes: ["t1", "t2", "t3", "t4"], celdas: new Map(), cortes, ahora, normalizar: catalogoEn([], F).normalizar });
  const de = (id, c) => r.pintar.find(g => g.corteId === c && g.ids.includes(id))?.valor || null;
  assert.equal(de("t1", "c1").parcelaId, "p1"); assert.equal(de("t1", "c2").parcelaId, "p1"); assert.equal(de("t1", "c3"), null, "el de las 2 todavía no empieza");
  assert.equal(de("t2", "c1").actividad, "Riego"); assert.equal(de("t2", "c2").parcelaId, "p2", "su segunda tarea, desde su hora");
  assert.equal(de("t3", "c1"), null); assert.ok(r.dudas.some(d => d.trabajadorId === "t3"), "dos tareas sin hora: no se escoge");
  assert.equal(de("t4", "c1"), null, "una tarea cambiada ya no es el plan");
  // Lo ya pintado no se toca.
  const celdas = new Map([["t1|c1", { valor: { parcelaId: "p9", actividad: "Corte" } }]]);
  const r2 = propuestaDelPlan({ indicaciones: ind, fecha: F, presentes: ["t1"], celdas, cortes, ahora });
  assert.equal(r2.pintar.some(g => g.corteId === "c1"), false);
});

test("a_quien_se_pinto_y_no_checo_se_le_ponen_entrada_y_salida_por_lo_pintado_solo_con_motivo_y_por_un_encargado", () => {
  const F = "2026-11-20", cortes = cortesVigentes([]);
  const p1 = pintar({ eventos: [], trabajadorIds: ["t1"], fecha: F, corteId: "c1", cortes, parcelaId: "p1", actividad: "Riego", quien: ENC, capturado: "2026-11-21T15:00:00.000Z", azar: az() });
  const p3 = pintar({ eventos: p1.eventos, trabajadorIds: ["t1"], fecha: F, corteId: "c3", cortes, parcelaId: "p1", actividad: "Riego", quien: ENC, capturado: "2026-11-21T15:00:01.000Z", azar: az() });
  const evs = [...p1.eventos, ...p3.eventos];
  const cap = "2026-11-21T15:01:00.000Z";
  assert.equal(marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: cap, motivo: "", azar: az() }).ok, false, "sin motivo no");
  assert.equal(marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: { id: "t9", nombre: "T", rol: "trabajador" }, capturado: cap, motivo: "no hay checador", azar: az() }).ok, false, "un trabajador no pone marcas");
  const r = marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: cap, motivo: "no hay checador en ese rancho", azar: az() });
  assert.equal(r.ok, true, r.dice); assert.equal(r.eventos.length, 2);
  assert.equal(r.eventos[0].cuando, instanteDeCorte(F, "07:00")); assert.equal(r.eventos[1].cuando, instanteDeCorte(F, "17:00"));
  assert.equal(r.eventos[0].datos.via, "correccion"); assert.match(r.eventos[0].datos.motivo, /checador/);
  assert.equal(marcasPorLoPintado({ eventos: [...evs, ...r.eventos], trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: cap, motivo: "otra vez", azar: az() }).ok, false, "dos veces no: ya tiene marcas");
  // Con esas marcas su día cuenta y se reparte en la parcela pintada (el rato de la comida queda sin asignar, a la vista).
  const T1 = { id: "t1", nombre: "UNO", sueldo_dia: 400, historialSueldo: hist(400) };
  const mo = manoDeObra([...evs, ...r.eventos], [T1], { desde: F, hasta: F, hoy: "2026-11-23", ahora: "2026-11-23T12:00:00.000Z" });
  const enP1 = sumarDinero(mo.partes.filter(p => p.parcelaId === "p1").map(p => p.monto));
  assert.ok(enP1 > 0, "ya tiene horas en la parcela");
});

test("el_destajo_de_un_externo_desde_la_tabla_es_el_mismo_renglon_que_guardaba_registro_de_varios", () => {
  const sin = actividadDeExterno({ id: "a1", externo: { id: "x1", nombre: "Don X" }, fecha: "2026-11-23", parcelaId: "p1", actividad: "Deshierbe", tarifa: 25, unidades: 0, quien: ENC });
  assert.equal(sin.ok, false);
  const r = actividadDeExterno({ id: "a1", externo: { id: "x1", nombre: "Don X" }, fecha: "2026-11-23", parcelaId: "p1", actividad: "Deshierbe", tarifa: 25.5, unidades: 12, hectareas: 0.5, quien: ENC });
  assert.equal(r.ok, true); const a = r.actividad;
  assert.equal(a.costoMO, 306); assert.equal(a.costoTotal, 306); assert.equal(a.modalidadPago, "destajo");
  assert.deepEqual(a.registradoPor, { tipo: "externo", id: "x1" }); assert.equal(a.registroMasivo, true); assert.equal(a.hectareas_trab, 0.5);
});

test("un_pincel_de_vehiculo_carga_el_rato_al_vehiculo_y_dice_para_que_parcela_fue", () => {
  const F = "2026-11-23", cortes = cortesVigentes([]);
  const r = pintar({ eventos: [], trabajadorIds: ["t1"], fecha: F, corteId: "c1", cortes, vehiculoId: "m1", vehiculo: "Tractor 3", beneficiaId: "p2", parcelaId: "p9", actividad: "Barbecho", quien: ENC, capturado: "2026-11-23T20:00:00.000Z", azar: az() });
  assert.equal(r.ok, true, r.dice); const d = r.eventos[0].datos;
  assert.equal(d.vehiculoId, "m1"); assert.equal(d.parcelaId, null, "a un vehículo O a una parcela, no a los dos"); assert.equal(d.beneficiaId, "p2");
  const celdas = celdasDelDia(r.eventos, { fecha: F }), v = celdas.get("t1|c1").valor;
  assert.equal(v.vehiculo, "Tractor 3"); assert.equal(llaveDePincel(v), "|m1|p2|Barbecho");
  assert.deepEqual(pintadosCon(celdas, v), ["t1"]);
});

test("la_experiencia_observada_cuenta_dias_de_lo_registrado_solo_informa_y_no_cuenta_lo_cancelado", () => {
  const acts = [
    { trabajadorId: "t1", fecha: "2026-11-02", tipo: "Deshierbe", horas: 8 },
    { trabajadorId: "t1", fecha: "2026-11-02", tipo: "deshierbe", horas: 1 },
    { registradoPor: { tipo: "planta", id: "t1" }, fecha: "2026-10-10", tipo: "Deshierbe", horas_trab: 6 },
    { trabajadorId: "t2", fecha: "2026-11-05", tipo: "Deshierbe", horas: 8, cancelado: { motivo: "mal" } },
    { trabajadorId: "t2", fecha: "2026-11-06", tipo: "Riego", horas: 8 },
    { trabajadorId: "t3", fecha: "2024-01-01", tipo: "Deshierbe", horas: 8 },
    { registradoPor: { tipo: "externo", id: "x1" }, fecha: "2026-11-02", tipo: "Deshierbe" },
  ];
  const r = experienciaObservada(acts, { actividad: "Deshierbe", hasta: "2026-11-23" });
  assert.deepEqual(r, [{ personaId: "t1", dias: 2, horas: 15, ultima: "2026-11-02" }], "t2 cancelado, t3 hace más de 12 meses, el externo no es personal");
  assert.deepEqual(experienciaObservada(acts, { actividad: "Deshierbe", hasta: "2026-11-23", personas: ["t2"] }), []);
});

test("lo_asignado_en_equipos_de_trabajo_se_ve_en_la_tabla_no_sale_como_sin_pintar_y_pintar_el_corte_de_antes_no_lo_termina", () => {
  const cortes = cortesVigentes([]);
  let evs = checa([], ANA, "07:05");
  const a = asignar({ trabajadorIds: ["t-ana"], parcelaId: "p2", actividad: "Deshierbe", desde: `${D}T07:35:00-06:00`, fecha: D, quien: ENC, capturado: `${D}T07:35:00-06:00`, azar: az() });
  evs = [...evs, a.evento];
  const t = tablaDelDia({ eventos: evs, personas: [ANA], fecha: D, cortes, hoy: D, ahora: `${D}T11:00:00-06:00` });
  const f = t.filas[0];
  assert.equal(f.fila[0].fuera.parcelaId, "p2"); assert.equal(f.fila[1].fuera.actividad, "Deshierbe"); assert.equal(f.fila[2].fuera, null, "el corte de la tarde todavía no empieza");
  assert.equal(f.sinPintar, false); assert.ok(!t.avisos.some(x => x.clase === "sin_pintar"), "no se le dice «no está pintado» a quien tiene asignación");
  // Pintar su 7–10 en la uno: vale de 7 a 7:35 (después, lo de Equipos de trabajo) y NO se termina lo de Equipos de trabajo a las 10.
  const r = pintar({ eventos: evs, trabajadorIds: ["t-ana"], fecha: D, corteId: "c1", cortes, parcelaId: "p1", actividad: "Riego", quien: ENC, capturado: `${D}T11:00:00-06:00`, azar: az() });
  assert.equal(r.eventos.filter(e => e.tipo === "fin_asignacion").length, 0);
  evs = checa([...evs, ...r.eventos], ANA, "17:00");
  const t2 = tablaDelDia({ eventos: evs, personas: [ANA], fecha: D, cortes, hoy: D, ahora: `${D}T18:00:00-06:00` });
  assert.equal(t2.filas[0].fila[0].despues.parcelaId, "p2", "la celda pintada avisa que a medio corte cambió por Equipos de trabajo");
  const m = mo(evs); const en = (p) => sumarDinero(m.partes.filter(x => x.trabajadorId === "t-ana" && x.parcelaId === p).map(x => x.monto));
  assert.ok(en("p2") > en("p1"), "de 7:35 a 17:00 es de la dos");
});

test("si_su_ultimo_corte_no_acababa_se_le_pone_la_entrada_y_la_salida_despues_con_el_mismo_boton", () => {
  const F = "2026-11-23", cortes = cortesVigentes([]);
  const p1 = pintar({ eventos: [], trabajadorIds: ["t1"], fecha: F, corteId: "c1", cortes, parcelaId: "p1", actividad: "Riego", quien: ENC, capturado: "2026-11-23T14:00:00.000Z", azar: (++n) / 1e6 });
  const r1 = marcasPorLoPintado({ eventos: p1.eventos, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: "2026-11-23T14:30:00.000Z", motivo: "no checó", azar: (++n) / 1e6 });
  assert.equal(r1.eventos.length, 1, "a las 8:30 sólo la entrada: su corte acaba a las 10"); assert.equal(r1.eventos[0].datos.sentido, "entrada");
  const evs = [...p1.eventos, ...r1.eventos];
  assert.equal(marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: "2026-11-23T15:00:00.000Z", motivo: "no checó", azar: (++n) / 1e6 }).ok, false, "todavía no acaba");
  // A las 11:00 su corte ya acabó, pero el DÍA no: la salida no se pone sola (podría pintársele la tarde).
  const aMedias = marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: "2026-11-23T17:00:00.000Z", motivo: "no checó", azar: (++n) / 1e6 });
  assert.equal(aMedias.ok, false); assert.equal(aMedias.falta, "decir_si_termino");
  // Si una persona dice que ya terminó por hoy, sí: sale a las 10, cuando acabó lo pintado.
  const r2 = marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: "2026-11-23T17:00:00.000Z", motivo: "no checó", terminoElDia: true, azar: (++n) / 1e6 });
  assert.equal(r2.ok, true, r2.dice); assert.equal(r2.eventos.length, 1); assert.equal(r2.eventos[0].datos.sentido, "salida"); assert.equal(r2.eventos[0].cuando, instanteDeCorte(F, "10:00"));
  // Y al terminar el día (después de las 17:00) ya no hace falta decirlo.
  const alFinal = marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: "2026-11-23T23:05:00.000Z", motivo: "no checó", azar: (++n) / 1e6 });
  assert.equal(alFinal.ok, true, alFinal.dice); assert.equal(alFinal.eventos[0].cuando, instanteDeCorte(F, "10:00"));
  assert.equal(marcasPorLoPintado({ eventos: [...evs, ...r2.eventos], trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: "2026-11-23T17:01:00.000Z", motivo: "otra", azar: (++n) / 1e6 }).ok, false, "con entrada y salida ya no");
});

// El día de producción donde nadie checa: se pinta el corte de 7 a 10 y a las 10:30 se ponen las marcas. Antes todos
// quedaban con salida a las 10 y lo que se pintara en la tarde ya no contaba.
test("poner_las_marcas_a_media_manana_no_le_pone_salida_a_nadie_y_lo_pintado_en_la_tarde_si_cuenta", () => {
  const F = "2026-11-24", cortes = cortesVigentes([]), T1 = { id: "t1", nombre: "UNO", sueldo_dia: 400, historialSueldo: hist(400) };
  const pintaEn = (evs, corteId, parcelaId, cuando) => [...evs, ...pintar({ eventos: evs, trabajadorIds: ["t1"], fecha: F, corteId, cortes, parcelaId, actividad: "Riego", quien: ENC, capturado: cuando, azar: (++n) / 1e6 }).eventos];
  let evs = pintaEn([], "c1", "p1", "2026-11-24T16:20:00.000Z");                                  // 10:20: se pinta de 7 a 10
  const celdas = celdasDelDia(evs, { fecha: F });
  assert.deepEqual(hayQuePreguntarSiTermino({ celdas, trabajadorIds: ["t1"], fecha: F, cortes, ahora: "2026-11-24T16:30:00.000Z" }), ["t1"], "lo pintado ya acabó y el día no: se pregunta");
  assert.deepEqual(hayQuePreguntarSiTermino({ celdas, trabajadorIds: ["t1"], fecha: F, cortes, ahora: "2026-11-24T15:30:00.000Z" }), [], "a las 9:30 su corte no acaba: no hay nada que preguntar");
  assert.deepEqual(hayQuePreguntarSiTermino({ celdas, trabajadorIds: ["t1"], fecha: F, cortes, ahora: "2026-11-24T23:30:00.000Z" }), [], "acabado el día tampoco");
  const m1 = marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: "2026-11-24T16:30:00.000Z", motivo: "no hay checador", azar: (++n) / 1e6 });
  assert.equal(m1.ok, true); assert.deepEqual(m1.eventos.map(e => e.datos.sentido), ["entrada"]); assert.match(m1.dice, /Todavía no acaba el día/);
  evs = [...evs, ...m1.eventos];
  evs = pintaEn(evs, "c2", "p2", "2026-11-24T23:10:00.000Z"); evs = pintaEn(evs, "c3", "p2", "2026-11-24T23:10:01.000Z");   // en la tarde se pinta lo demás
  const m2 = marcasPorLoPintado({ eventos: evs, trabajadorId: "t1", fecha: F, cortes, quien: ENC, capturado: "2026-11-24T23:11:00.000Z", motivo: "no hay checador", azar: (++n) / 1e6 });
  assert.equal(m2.ok, true, m2.dice); assert.equal(m2.eventos[0].cuando, instanteDeCorte(F, "17:00"));
  const r = manoDeObra([...evs, ...m2.eventos], [T1], { desde: F, hasta: F, hoy: "2026-11-25", ahora: "2026-11-25T12:00:00.000Z" });
  const en = (p) => sumarDinero(r.partes.filter(x => x.parcelaId === p).map(x => x.monto));
  assert.ok(en("p1") > 0 && en("p2") > en("p1"), "la tarde (seis horas en la dos) pesa más que la mañana (tres en la uno)");
  assert.equal(sumarDinero(r.devengado.map(d => d.monto)), 400);
});

test("a_quien_ya_se_fue_no_se_le_pinta_en_grupo_el_corte_siguiente", () => {
  let evs = checa([], ANA, "07:00"); evs = checa(evs, ANA, "10:00");
  assert.equal(seFueAntes(evs, { trabajadorId: "t-ana", fecha: D, instante: instanteDeCorte(D, "09:00") }), false);
  assert.equal(seFueAntes(evs, { trabajadorId: "t-ana", fecha: D, instante: instanteDeCorte(D, "10:00") }), true);
  evs = checa(evs, ANA, "14:00");
  assert.equal(seFueAntes(evs, { trabajadorId: "t-ana", fecha: D, instante: instanteDeCorte(D, "14:00") }), false, "regresó: ya no se fue");
});

// El primer día de un rancho donde todavía nadie checa (producción, 4 dic): la tabla sólo pintaba en grupo a quien checó
// o estaba en lista, así que tocar el corte no pintaba a nadie y no decía por qué.
test("en_un_rancho_donde_nadie_checa_tocar_el_corte_pinta_a_los_que_se_agregaron_a_mano_y_a_los_ya_pintados", () => {
  const CARLA = { id: "t-carla", nombre: "CARLA", sueldo_dia: 400, historialSueldo: hist(400) };
  const tabla = (evs, incluir) => tablaDelDia({ eventos: evs, personas: [ANA, BETO, CARLA], fecha: D, cortes: cortesVigentes(evs), hoy: D, ahora: `${D}T18:00:00-06:00`, incluir });
  assert.deepEqual(paraPintarEnGrupo(tabla([], [])), [], "sin nadie en la tabla no hay a quién pintar");
  assert.deepEqual(paraPintarEnGrupo(tabla([], ["t-ana", "t-beto"])), ["t-ana", "t-beto"], "los agregados a mano sí: se agregaron para pintarlos");
  // Otro día (o al volver a la pantalla) ya no están «agregados», pero el que está pintado sigue contando.
  let evs = pinta([], [ANA], "c1", "p1", "Riego");
  assert.deepEqual(paraPintarEnGrupo(tabla(evs, [])), ["t-ana"]);
  // A quien se le borró lo pintado no se le vuelve a pintar en grupo: se le quitó a propósito.
  const b = borrarCelda({ trabajadorIds: ["t-ana"], fecha: D, corteId: "c1", cortes: cortesVigentes(evs), quien: ENC, capturado: cap(), azar: (++n) / 1e6 });
  evs = [...evs, ...b.eventos];
  const t = tabla(evs, []);
  assert.equal(t.filas.length, 0, "sin nada pintado sale de la tabla (Migue, 23 dic); su historial queda en los registros");
  assert.deepEqual(paraPintarEnGrupo(t), []);
  // Quien checó cuenta como siempre.
  assert.deepEqual(paraPintarEnGrupo(tabla(checa([], BETO, "07:00"), [])), ["t-beto"]);
});

test("al_que_se_le_puso_solo_la_entrada_a_media_jornada_se_le_puede_poner_la_salida_en_grupo_y_el_motivo_se_propone", () => {
  let evs = pinta([], [ANA, BETO], "c1", "p1", "Riego"); evs = pinta(evs, [ANA, BETO], "c2", "p1", "Riego"); evs = pinta(evs, [ANA, BETO], "c3", "p1", "Riego");
  const cortes = cortesVigentes(evs);
  assert.equal(ultimoMotivoDeMarcas(evs, "enc1"), "", "sin marcas a mano todavía no hay qué proponer");
  // A media mañana (11:00): sólo cabe la entrada.
  for (const t of [ANA, BETO]) { const r = marcasPorLoPintado({ eventos: evs, trabajadorId: t.id, fecha: D, cortes, quien: ENC, capturado: `${D}T17:00:00.000Z`, motivo: "todavía no hay checador", azar: (++n) / 1e6 }); assert.ok(r.ok, r.dice); assert.equal(r.eventos.length, 1); evs = [...evs, ...r.eventos]; }
  assert.deepEqual(conSoloLaEntradaPuesta(evs, { fecha: D, trabajadorIds: ["t-ana", "t-beto"] }), ["t-ana", "t-beto"]);
  assert.equal(ultimoMotivoDeMarcas(evs, "enc1"), "todavía no hay checador");
  assert.equal(ultimoMotivoDeMarcas(evs, "otra-persona"), "", "el porqué de otra persona no se le propone a nadie más");
  const conPrueba = [...evs, ...evs.filter(e => e.tipo === "marca").map(e => ({ ...e, id: `${e.id}x`, capturado: `${D}T23:59:59.000Z`, datos: { ...e.datos, motivo: "Prueba" } }))];
  assert.equal(ultimoMotivoDeMarcas(conPrueba, "enc1"), "todavía no hay checador", "«Prueba» no es un porqué: no se le vuelve a proponer");
  // Al final del día, la salida de los dos.
  for (const t of [ANA, BETO]) { const r = marcasPorLoPintado({ eventos: evs, trabajadorId: t.id, fecha: D, cortes, quien: ENC, capturado: cap(), motivo: "todavía no hay checador", azar: (++n) / 1e6 }); assert.ok(r.ok, r.dice); evs = [...evs, ...r.eventos]; }
  assert.deepEqual(conSoloLaEntradaPuesta(evs, { fecha: D, trabajadorIds: ["t-ana", "t-beto"] }), []);
  const r = mo(evs);
  assert.equal(sumarDinero(r.devengado.map(d => d.monto)), 800, "cada quien su día, una vez");
});

// LA BODEGA COMO PINCEL (Migue, 22 dic: «en el pincel no sale la bodega»).
test("pintar_en_la_bodega_carga_ese_rato_al_cultivo_de_bodega_y_no_a_una_parcela_ni_queda_por_aclarar", async () => {
  const { actividadesDeManoDeObra, BODEGA_GENERAL } = await import("./cuadrillas.js");
  let evs = checa([], ANA, "07:00"); evs = checa(evs, ANA, "13:00");
  evs = pinta(evs, [ANA], "c1", "p1", "Riego");
  const r1 = pintar({ eventos: evs, trabajadorIds: [ANA.id], fecha: D, corteId: "c2", cortes: cortesVigentes(evs), parcelaId: null, bodega: "Ajo", actividad: "Seleccionar", quien: ENC, capturado: cap(), azar: (++n) / 1e6 });
  assert.ok(r1.ok, r1.dice); evs = [...evs, ...r1.eventos];
  const r = mo(evs);
  assert.equal(costoEn(r, "p1"), 200); assert.equal(r.totalABodega, 200); assert.equal(r.totalSinAsignar, 0, "lo de la bodega no queda por aclarar");
  assert.equal(r.minutosAParcelas, r.partes.filter(p => p.parcelaId).reduce((s, p) => s + p.minutos, 0), "las horas de las parcelas no traen las de la bodega (25 dic: junto a lo cargado a parcelas salían también)"); assert.ok(r.minutosAParcelas > 0 && r.minutosAParcelas < r.minutosAsignados);
  assert.equal(sumarDinero(r.devengado.map(d => d.monto)), 400, "su día sigue siendo su día");
  const acts = actividadesDeManoDeObra(r.partes, [ANA]);
  const b = acts.find(a => a.esBodega);
  assert.equal(b.cultivoBodega, "Ajo"); assert.equal(b.parcelaId, ""); assert.equal(b.costoMO, 200); assert.equal(b.tipo, "Seleccionar");
  assert.equal(sumarDinero(acts.map(a => a.costoMO)), 400, "parcela + bodega suman el día, nada dos veces");
  assert.deepEqual(celdasDelDia(evs, { fecha: D }).get("t-ana|c2").valor, { parcelaId: null, vehiculoId: null, bodega: "Ajo", actividad: "Seleccionar" });
  assert.notEqual(llaveDePincel({ bodega: "Ajo", actividad: "Seleccionar" }), llaveDePincel({ bodega: BODEGA_GENERAL, actividad: "Seleccionar" }));
  assert.equal(llaveDePincel({ parcelaId: "p1", actividad: "Riego" }), "p1|||Riego", "las llaves de los pinceles de antes no cambian");
});
test("una_asignacion_va_a_la_bodega_a_una_parcela_o_a_un_vehiculo_nunca_a_dos", () => {
  const base = { trabajadorIds: [ANA.id], actividad: "Limpieza", desde: `${D}T07:00:00-06:00`, fecha: D, quien: ENC };
  assert.equal(asignar({ ...base, bodega: "Ajo", parcelaId: "p1" }).ok, false);
  assert.equal(asignar({ ...base, bodega: "Ajo", vehiculoId: "v1" }).ok, false);
  assert.equal(asignar({ ...base }).ok, false);
  const r = asignar({ ...base, bodega: "__general__" }); assert.ok(r.ok); assert.equal(r.evento.datos.bodega, "__general__"); assert.equal(r.evento.datos.parcelaId, null);
});

// ─── EL HORARIO SE ESCRIBE Y VALE DESDE UN DÍA (Migue, 22 dic: «de 7 a 10, 11 a 15 y 16 a 18:30») ───
const ADM = { id: "u1", nombre: "ADMIN", rol: "admin" }, HOR = "07:00-10:00,11:00-15:00,16:00-18:30";
const horario = (eventos, valor, desde, x = 0.5) => cambiarHorario({ eventos, permitido: true, valor, desde, quien: ADM, cuando: `${desde}T06:00:00-06:00`, fecha: desde, azar: x });
test("el_horario_de_migue_vale_desde_su_dia_y_los_dias_de_antes_se_quedan_como_estaban", () => {
  const r = horario([], HOR, "2026-12-23"); assert.ok(r.ok, r.dice);
  assert.deepEqual(cortesVigentes([r.evento], "2026-12-23").map(c => c.nombre), ["7–10", "11–15", "16–18:30"]);
  assert.deepEqual(cortesVigentes([r.evento], "2026-12-22").map(c => c.nombre), ["7–10", "10–13", "14–17"]);
  // En enero cambia otra vez: diciembre se queda con el suyo.
  const e = horario([r.evento], "08:00-13:00,14:00-17:00", "2027-01-04", 0.6), dos = [r.evento, e.evento];
  assert.equal(cortesVigentes(dos, "2026-12-31").length, 3); assert.equal(cortesVigentes(dos, "2027-01-04").length, 2); assert.equal(cortesVigentes(dos).length, 2);
});
test("un_dia_ya_pintado_no_cambia_de_horas_y_un_horario_mal_escrito_no_entra", () => {
  const evs = pinta([], [ANA], "c1", "p1", "Riego"), no = horario(evs, HOR, D);
  assert.equal(no.ok, false); assert.match(no.dice, /ya está pintado/);
  assert.ok(horario(evs, HOR, sumarDias(D, 1)).ok);
  for (const malo of ["", "07:00-", "10:00-07:00", "07:00-11:00,10:00-15:00", "07:00-25:00"]) assert.equal(horario([], malo, D).ok, false, malo);
  assert.equal(cambiarHorario({ eventos: [], permitido: false, valor: HOR, desde: D, quien: ENC, cuando: `${D}T06:00:00-06:00`, fecha: D }).ok, false);
});
test("con_el_horario_nuevo_el_dia_completo_llega_a_sus_actividades_y_se_reparte_por_horas", () => {
  const h = horario([], HOR, D).evento, cortes = cortesVigentes([h], D); let evs = [h];
  for (const [c, p] of [["c1", "p1"], ["c2", "p2"], ["c3", "p2"]]) evs.push(...pintar({ eventos: evs, trabajadorIds: ["t-ana"], fecha: D, corteId: c, cortes, parcelaId: p, actividad: "Riego", quien: ENC, capturado: cap(), azar: az() }).eventos);
  const m = marcasPorLoPintado({ eventos: evs, trabajadorId: "t-ana", fecha: D, cortes, quien: ENC, capturado: `${sumarDias(D, 1)}T15:00:00.000Z`, motivo: "sin checador", azar: az() });
  assert.ok(m.ok, m.dice); assert.match(m.dice, /07:00 y salida 18:30/); evs.push(...m.eventos);
  const r = mo(evs), d = r.devengado.find(x => x.trabajadorId === "t-ana");
  assert.equal(d.monto, 400, "su día es su día, con cualquier horario"); assert.equal(r.porAclarar.minutos, 120, "los dos descansos quedan por aclarar hasta que alguien lo diga");
  assert.equal(sumarDinero(costoEn(r, "p1"), costoEn(r, "p2"), r.totalSinAsignar), 400);
});
test("a_quien_se_puso_por_error_y_se_borro_se_le_puede_quitar_de_la_tabla", () => {
  const evs = pinta([], [ANA], "c1", "p1", "Riego"), T = (x = {}) => tablaDelDia({ eventos: evs, personas: [ANA], fecha: D, cortes: cortesVigentes(evs, D), hoy: D, ...x }).filas;
  assert.equal(T().length, 1);
  evs.push(...borrarCelda({ trabajadorIds: ["t-ana"], fecha: D, corteId: "c1", cortes: cortesVigentes(evs, D), quien: ENC, capturado: cap(), azar: az() }).eventos);
  assert.equal(T({ recienBorrados: ["t-ana"] })[0].borrado, true, "mientras se corrige sigue a la vista"); assert.equal(T().length, 0, "ya quitada, no sale");
  assert.equal(mo(evs).devengado.filter(x => x.trabajadorId === "t-ana").length, 0, "y no se le paga nada");
});

// ─── LOS DESCANSOS ENTRE CORTES, DICHOS UNA VEZ (23 dic) ───
// El día de Ana con el horario de Migue: dos descansos (10–11 y 15–16) y nueve horas y media de trabajo.
const diaDeAna = (celdas = [["c1", "p1"], ["c2", "p2"], ["c3", "p2"]]) => {
  const evs = [horario([], HOR, D).evento], cortes = cortesVigentes(evs, D);
  for (const [c, p] of celdas) evs.push(...pintar({ eventos: evs, trabajadorIds: ["t-ana"], fecha: D, corteId: c, cortes, parcelaId: p, actividad: "Riego", quien: ENC, capturado: cap(), azar: az() }).eventos);
  evs.push(...marcasPorLoPintado({ eventos: evs, trabajadorId: "t-ana", fecha: D, cortes, quien: ENC, capturado: `${sumarDias(D, 1)}T15:00:00.000Z`, motivo: "sin checador", azar: az() }).eventos);
  return evs;
};
const dicho = (valor, desde = D, hora = "20:00") => cambiarDescansos({ permitido: true, valor, desde, quien: ADM, cuando: `${D}T${hora}:00-06:00`, fecha: D, azar: az() }).evento;
test("dicho_una_vez_el_descanso_cuenta_solo_y_todo_su_dia_llega_a_lo_que_hizo", () => {
  const evs = diaDeAna(), antes = mo(evs), r = mo([...evs, dicho("con_el_dia")]);
  assert.equal(antes.porAclarar.minutos, 120, "sin la regla, se sigue preguntando"); assert.equal(antes.porAclarar.monto, 69.56, "dos ratos de 34.78");
  assert.equal(r.porAclarar.minutos, 0); assert.equal(r.totalSinAsignar, 0);
  assert.equal(costoEn(r, "p1"), 126.32); assert.equal(costoEn(r, "p2"), 273.68, "tres horas contra seis y media: los 400 completos");
  assert.equal(r.devengado[0].monto, 400, "y a ella se le paga lo mismo"); assert.equal(r.devengado[0].minutos, 690, "estuvo once horas y media");
});
test("o_el_descanso_pagado_va_aparte_si_asi_se_quiere", () => {
  const r = mo([...diaDeAna(), dicho("aparte")]);
  assert.equal(r.porAclarar.minutos, 0); assert.deepEqual(r.porCausa.map(c => [c.causa, c.minutos, c.monto]), [["descanso_autorizado", 120, 69.56]]);
  assert.equal(sumarDinero(costoEn(r, "p1"), costoEn(r, "p2"), 69.56), 400);
});
test("la_regla_del_descanso_vale_desde_su_dia_y_no_toca_a_quien_no_volvio_ni_lo_que_alguien_aclaro", () => {
  const evs = diaDeAna();
  assert.equal(mo([...evs, dicho("con_el_dia", sumarDias(D, 1))]).porAclarar.minutos, 120, "los días de antes se quedan como estaban");
  const sinTarde = diaDeAna([["c1", "p1"], ["c3", "p2"]]);   // de 11 a 15 nadie dijo qué hizo: eso no es un descanso
  assert.equal(mo([...sinTarde, dicho("con_el_dia")]).porAclarar.minutos, 360);
  const h = descansosDe([...evs], D).ratos[0], ac = aclararTiempo({ trabajadorId: "t-ana", fecha: D, desde: h.desde, hasta: h.hasta, causa: "trabajo_no_registrado", parcelaId: "p1", actividad: "Riego", quien: ENC, cuando: cap(), azar: az() }).evento;
  const r = mo([...evs, dicho("con_el_dia"), ac]); assert.ok(costoEn(r, "p1") > 126.32, "si ese rato sí trabajó y alguien lo dijo, manda lo dicho");
  const vuelta = mo([...evs, dicho("con_el_dia"), dicho("preguntar", D, "21:00")]); assert.equal(vuelta.porAclarar.minutos, 120, "y se puede volver a preguntar");
});
test("mientras_corre_el_descanso_tampoco_sale_como_tiempo_por_aclarar", () => {
  const evs = [horario([], HOR, D).evento, dicho("con_el_dia")], cortes = cortesVigentes(evs, D);
  evs.push(...checa([], ANA, "07:00"), ...pintar({ eventos: evs, trabajadorIds: ["t-ana"], fecha: D, corteId: "c1", cortes, parcelaId: "p1", actividad: "Riego", quien: ENC, capturado: cap(), azar: az() }).eventos);
  const a = (h) => manoDeObra(evs, [ANA], { desde: D, hasta: D, hoy: D, ahora: `${D}T${h}:00-06:00` });
  assert.equal(a("10:30").porAclarar.minutos, 0); assert.equal(costoEn(a("10:30"), "p1"), 400); assert.equal(a("11:20").porAclarar.minutos, 80, "si a las once no está en nada, ya es una pregunta");
});
test("cambiar_la_regla_en_la_lista_de_reglas_cuenta_desde_hoy", () => {
  const e = cambiarAjuste({ permitido: true, clave: "descanso_cortes", valor: "aparte", quien: ADM, cuando: `${D}T20:00:00-06:00`, fecha: D, azar: az() }).evento;
  assert.equal(e.datos.desde, D); assert.equal(descansosDe([e], sumarDias(D, -1)).como, "preguntar"); assert.equal(descansosDe([e], D).como, "aparte");
  assert.equal(cambiarDescansos({ permitido: false, valor: "aparte", desde: D, quien: ENC, cuando: cap(), fecha: D }).ok, false);
});

// 25 dic, al ensayar una semana completa: cada mañana había que agregar a los nueve de siempre uno por uno, o poner a los veintidós y quitar a los que no vinieron.
test("los_mismos_de_ayer_son_los_que_estaban_pintados_y_todavia_no_estan_en_la_tabla", () => {
  let evs = pinta([], [ANA, BETO], "c1", "p1", "Riego"); const nombres = (faltan, fecha = D) => losMismosDe(evs, { fecha, faltan }).map(x => x.nombre);
  assert.deepEqual(nombres([ANA, BETO, { id: "t-caro", nombre: "CARO" }]), ["ANA", "BETO"], "Caro no estuvo ese día"); assert.deepEqual(nombres([BETO]), ["BETO"], "Ana ya está en la tabla de hoy");
  evs = [...evs, ...borrarCelda({ trabajadorIds: [ANA.id], fecha: D, corteId: "c1", cortes: cortesVigentes(evs), quien: ENC, capturado: cap() }).eventos]; assert.deepEqual(nombres([ANA, BETO]), ["BETO"], "a quien se le borró lo pintado no estuvo");
  assert.deepEqual([nombres([ANA], "2026-11-18"), losMismosDe(evs, { faltan: [ANA] }), losMismosDe(evs, {})], [[], [], []]);
});

// 25 dic: un miércoles se pintó hasta la 1 y nadie volvió a pintar la tarde. Al ponerles entrada y salida quedaban los nueve con salida a la 1 («salieron
// antes», uno por uno) y lo que se pintara después ya no contaba.
test("si_nadie_esta_pintado_en_la_ultima_parte_del_dia_se_pregunta_antes_de_ponerles_la_salida", () => {
  const F = "2026-11-24", cortes = cortesVigentes([]), pinta = (evs, ids, corteId) => [...evs, ...pintar({ eventos: evs, trabajadorIds: ids, fecha: F, corteId, cortes, parcelaId: "p1", actividad: "Riego", quien: ENC, capturado: "2026-11-24T23:30:00.000Z", azar: (++n) / 1e6 }).eventos];
  let evs = pinta(pinta([], ["t1", "t2"], "c1"), ["t1", "t2"], "c2"); const de = (e, mas = {}) => faltaPintarLoUltimo({ celdas: celdasDelDia(e, { fecha: F }), personas: ["t1", "t2", "t3"], fecha: F, cortes, ahora: "2026-11-25T14:00:00.000Z", ...mas });
  const x = de(evs); assert.equal(x.hasta, "13:00"); assert.deepEqual(x.faltan.map(c => c.nombre), ["14–17"]); assert.equal(x.antes.nombre, "10–13");
  assert.equal(de(evs, { ahora: "2026-11-24T20:00:00.000Z" }), null, "a media tarde todavía no acaba el día: ésa es otra pregunta");
  assert.equal(de(pinta(evs, ["t3"], "c3")), null, "si a alguien sí se le pintó, los demás salieron antes: no se pregunta por todos");
  assert.equal(de([]), null); const solo = de(pinta([], ["t1"], "c1")); assert.equal(solo.hasta, "10:00"); assert.deepEqual(solo.faltan.map(c => c.nombre), ["10–13", "14–17"]);
});
