// El aguinaldo como lo trae la hoja de la semana (23 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { aguinaldoEnLaHoja, registrarDeLaHoja, faltaDeLaHoja } from "./aguinaldoDeHoja.js";
import { hojaDeAguinaldo } from "./aguinaldo.js";
import { cuentaDe, renglonesAlCosto, MEDIO_DESCUENTO } from "./prestaciones.js";
import { costoDeLaRaya, ligarPersonaDeRaya, personasDeRayaLigadas } from "./costoRaya.js";
import { renglonesDelHistorico } from "./historicoLotes.js";
import { flujoDeEfectivo } from "./dineroMovido.js";
import { nuevoEvento } from "./eventos.js";

const Q = { id: "u1", nombre: "ADMIN DE PRUEBA", rol: "admin" }, HOY = "2026-12-23", SI = () => true, REGLAS = { aguinaldoDias: 15, primaPct: 25, vacExtra: 0, diasPromedio: 30 };
const personas = [["t1", "Uno"], ["t2", "Dos"], ["t3", "Tres"], ["t4", "Cuatro"]].map(([id, nombre]) => ({ id, nombre, activo: true, sueldo_dia: 700, fechaIngreso: "2024-01-01", categoria: "jornalero", relacionLaboral: "planta" }));
const fila = (contraparte, aguinaldo, mas = {}, renglon = 7) => ({ clase: "raya_aguinaldo", contraparte, aguinaldo, adeudos: 0, transferencia: 0, monto: null, fecha: "2026-12-19", semana: { desde: "2026-12-14", hasta: "2026-12-19" }, documento: "bit.xlsx", hoja: "Nomina 19Dic26", renglon, ...mas });
const lote = (renglones, id = "lote1") => nuevoEvento({ id, tipo: "historico_lote", cuando: "2026-12-23T15:00:00Z", fecha: HOY, quien: Q, datos: { docId: "d1", documento: "bit.xlsx", renglones } });
const FILAS = [fila("UNO", 10000, { transferencia: 4000 }, 7), fila("DOS", 8000, { adeudos: 3000 }, 8), fila("TRES", 9000, { pendiente: true }, 9), fila("APODO", 6000, { adeudos: -500 }, 10)];
const cuentas = (evs) => personas.map(p => cuentaDe(p, evs, { inicio: "2026-11-20", hoy: HOY, reglas: REGLAS }));
const hoja = (evs) => { const c = cuentas(evs); return hojaDeAguinaldo({ anio: 2026, personas, cuentas: c, eventos: evs, reglas: REGLAS, dicho: aguinaldoEnLaHoja(evs, 2026, { personas }) }); };
const flujo = (evs) => flujoDeEfectivo({ eventos: evs, raya: costoDeLaRaya({ historico: renglonesDelHistorico(evs), personas: personasDeRayaLigadas(evs) }).entregas, nombreDe: () => "" });
const registrar = (evs, mas = {}) => { const h = hoja(evs); return registrarDeLaHoja({ h, dicho: h.dicho, permitidoDeterminar: SI, permitidoPagar: SI, eventos: evs, autorizo: "ADMIN DE PRUEBA", quien: Q, cuando: "2026-12-23T18:00:00Z", hoy: HOY, azar: 0.1, ...mas }); };

test("la_hoja_dice_lo_que_se_dio_y_manda_sobre_los_quince_dias_de_ley", () => {
  const evs = [lote(FILAS)], h = hoja(evs), d = h.dicho;
  assert.deepEqual([d.total, d.descontado, d.falta, d.fecha], [33000, 3000, 9000, "2026-12-19"]);
  assert.deepEqual(h.filas.map(f => [f.nombre, f.deHoja?.monto ?? null]), [["Cuatro", null], ["Dos", 8000], ["Tres", 9000], ["Uno", 10000]]);
  assert.equal(h.total, 27000 + h.filas[0].propuesto, "de quien no se sabe quién es en la hoja, lo de ley"); assert.equal(h.faltaSegunHoja, 9000); assert.equal(h.propuestoSinDecir, h.filas[0].propuesto);
  assert.deepEqual(faltaDeLaHoja(h, d).sinReconocer, ["APODO"]); assert.equal(aguinaldoEnLaHoja(evs, 2025), null); assert.equal(aguinaldoEnLaHoja([lote([fila("UNO", 5000, { fecha: "2027-01-09", semana: { desde: "2027-01-04", hasta: "2027-01-09" } })])], 2026).total, 5000, "lo que se paga en enero es del año que pasó");
});

test("registrarlo_como_viene_deja_a_cada_quien_lo_suyo_con_la_fecha_de_la_hoja", () => {
  const evs = [lote(FILAS)], r = registrar(evs); assert.ok(r.ok, r.dice);
  assert.deepEqual([r.personas, r.total, r.porPagar, r.sinReconocer], [3, 27000, ["Tres"], ["APODO"]]);
  const de = (id, tipo) => r.eventos.filter(e => e.tipo === tipo && e.datos.personaId === id);
  assert.deepEqual(de("t1", "pago_prestacion").map(e => [e.datos.medio, e.datos.monto]), [["transferencia", 4000], ["efectivo", 6000]]); assert.deepEqual(de("t2", "pago_prestacion").map(e => [e.datos.medio, e.datos.monto]), [[MEDIO_DESCUENTO, 3000], ["efectivo", 5000]]); assert.equal(de("t3", "pago_prestacion").length, 0);
  assert.ok(r.eventos.every(e => e.fecha === "2026-12-19" && e.capturado.startsWith("2026-12-23") && e.datos.deHoja.hoja === "Nomina 19Dic26")); assert.match(de("t1", "prestacion_determinada")[0].datos.calculo, /según la hoja «Nomina 19Dic26».*Por ley le tocaban/);
  const h2 = hoja([...evs, ...r.eventos]); assert.deepEqual([h2.falta, h2.porRegistrar.filas.length, h2.faltaSegunHoja], [9000, 0, 0]); assert.equal(registrar([...evs, ...r.eventos]).ok, false, "no se registra dos veces");
  assert.equal(registrar(evs, { permitidoPagar: () => false, quien: { id: "u2", nombre: "OTRA PERSONA", rol: "encargado" } }).ok, false, "sin el permiso no se registra nada");
});

test("el_flujo_es_el_mismo_antes_y_despues_de_registrarlo_y_el_descuento_no_es_dinero_que_salio", () => {
  const evs = [lote(FILAS)], antes = flujo(evs), r = registrar(evs), despues = flujo([...evs, ...r.eventos]);
  // 10,000 + (8,000 − 3,000) + 6,000 de quien no se conoce, y los 500 que se le debían a él; lo pendiente todavía no sale.
  assert.equal(antes.egresos, 21500); assert.equal(despues.egresos, 21500); assert.deepEqual([despues.detalle.pagos_prestaciones, despues.detalle.deudas_personal], [21000, 500]); assert.equal(despues.noContado.length, 0);
});

test("al_costo_va_lo_que_se_dio_menos_lo_que_ya_se_habia_generado", () => {
  // Se le dieron 20,000 y por ley eran 10,500. Lo que se generó antes de que la app llevara la cuenta (del 1 de enero al 19 de
  // noviembre, 323 de 365 días) no es costo de hoy; lo demás sí, una sola vez.
  const evs = [lote([fila("UNO", 20000)])], costo = (e) => Math.round(renglonesAlCosto(cuentas(e)).filter(x => x.concepto === "aguinaldo" && x.personaId === "t1").reduce((s, x) => s + x.monto, 0) * 100) / 100;
  const r = registrar(evs), antes = costo(evs), despues = costo([...evs, ...r.eventos]);
  assert.ok(antes > 900 && antes < 1100, `lo generado del 20 de noviembre a hoy: ${antes}`); assert.ok(Math.abs(20000 - despues - 10500 * 323 / 365) < 1, `quedó ${despues}`);
});

test("se_dice_quien_es_un_nombre_que_la_app_no_conoce_y_entonces_si_entra", () => {
  const evs = [lote(FILAS)], l = ligarPersonaDeRaya({ nombre: "Apodo", trabajadorId: "t4", trabajadores: personas, quien: Q, cuando: "2026-12-23T17:00:00Z", fecha: HOY, azar: 0.2 }); evs.push(l.evento);
  const r = registrar(evs); assert.deepEqual([r.personas, r.sinReconocer], [4, []]); assert.equal(flujo([...evs, ...r.eventos]).egresos, 21500);
});
