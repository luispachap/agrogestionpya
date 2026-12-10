// Nombres e importes INVENTADOS: el repositorio es público y los sueldos de la familia no van aquí.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ponerSueldo, pagarASocio, descontarASocio, cuentasDeSocios, renglonesDeSocios, semanasPorPagar, idDeSocio, lunesDe } from "./cuentaSocios.js";

const ADMIN = { id: "u-admin", nombre: "ADMIN DE PRUEBA", rol: "admin" };
const UNO = "Socio Uno", DOS = "Socio Dos", TRES = "Socio Tres";
let n = 0;
const at = (fecha) => ({ cuando: `${fecha}T18:00:00Z`, fecha, azar: `x${++n}` });
const alta = (ev, nombre, monto, desde) => { const r = ponerSueldo({ permitido: true, eventos: ev, nombre, monto, desde, quien: ADMIN, ...at(desde) }); assert.ok(r.ok, r.dice); ev.push(r.evento); return ev; };
const pagar = (ev, nombre, monto, hoy, extra = {}) => pagarASocio({ permitido: true, eventos: ev, socioId: idDeSocio(nombre), monto, hoy, quien: ADMIN, ...at(hoy), ...extra });

test("el_sueldo_de_un_socio_genera_cada_sabado_se_trabaje_lo_que_se_trabaje", () => {
  const ev = alta([], UNO, 5000, "2026-12-14");
  assert.equal(cuentasDeSocios(ev, "2026-12-18")[0].debe, 0, "antes del primer sábado no se le debe nada");
  assert.equal(cuentasDeSocios(ev, "2026-12-19")[0].debe, 5000);
  assert.equal(cuentasDeSocios(ev, "2026-12-28")[0].debe, 10000);
});

test("lo_que_se_le_paga_baja_lo_que_se_le_debe_y_tapa_la_semana_mas_vieja", () => {
  const ev = alta([], TRES, 3000, "2026-12-14");
  const r = pagar(ev, TRES, 2000, "2026-12-26", { medio: "transferencia" }); assert.ok(r.ok); ev.push(r.evento);
  const c = cuentasDeSocios(ev, "2026-12-26")[0];
  assert.equal(c.generado, 6000); assert.equal(c.pagado, 2000); assert.equal(c.debe, 4000);
  assert.equal(c.pendientes.length, 2); assert.equal(c.pendientes[0].lunes, "2026-12-14"); assert.equal(c.pendientes[0].falta, 1000);
});

test("pagar_de_mas_se_guarda_como_adelanto_y_lo_dice", () => {
  const ev = alta([], DOS, 6000, "2026-12-14");
  const r = pagar(ev, DOS, 10000, "2026-12-19"); assert.ok(r.ok); assert.match(r.avisos[0], /adelanto/); ev.push(r.evento);
  const c = cuentasDeSocios(ev, "2026-12-19")[0];
  assert.equal(c.debe, -4000); assert.equal(c.adelanto, 4000);
});

test("un_descuento_pide_motivo_no_pasa_del_sueldo_de_la_semana_y_baja_el_costo", () => {
  const ev = alta([], UNO, 5000, "2026-12-14"), id = idDeSocio(UNO);
  const base = { permitido: true, eventos: ev, socioId: id, semana: "2026-12-16", hoy: "2026-12-19", quien: ADMIN, ...at("2026-12-19") };
  assert.equal(descontarASocio({ ...base, monto: 1250, motivo: "" }).ok, false);
  assert.equal(descontarASocio({ ...base, monto: 6000, motivo: "faltó toda la semana" }).ok, false);
  const r = descontarASocio({ ...base, monto: 1250, motivo: "no vino el lunes sin avisar" });
  assert.ok(r.ok, r.dice); assert.equal(r.evento.datos.semana, "2026-12-14"); ev.push(r.evento);
  assert.equal(cuentasDeSocios(ev, "2026-12-19")[0].debe, 3750);
  assert.deepEqual(renglonesDeSocios(ev, "2026-12-19").map(x => [x.fecha, x.monto]), [["2026-12-19", 3750]]);
});

test("se_puede_descontar_la_semana_en_curso_antes_de_su_sabado", () => {
  const ev = alta([], TRES, 3000, "2026-12-14");
  const r = descontarASocio({ permitido: true, eventos: ev, socioId: idDeSocio(TRES), semana: "2026-12-15", monto: 750, motivo: "un castigo acordado", hoy: "2026-12-16", quien: ADMIN, ...at("2026-12-16") });
  assert.ok(r.ok, r.dice); ev.push(r.evento);
  assert.equal(cuentasDeSocios(ev, "2026-12-16")[0].debe, 0);
  assert.equal(cuentasDeSocios(ev, "2026-12-19")[0].debe, 2250);
});

test("cambiar_el_sueldo_vale_desde_su_lunes_y_lo_de_antes_se_queda", () => {
  const ev = alta([], UNO, 5000, "2026-12-14");
  alta(ev, UNO, 5500, "2026-12-21");
  const c = cuentasDeSocios(ev, "2026-12-26")[0];
  assert.deepEqual(c.semanas.map(s => s.sueldo), [5000, 5500]);
  assert.equal(c.historialDeSueldo.length, 2); assert.equal(c.historialDeSueldo[1].antes, 5000);
  alta(ev, UNO, 0, "2026-12-28");   // cero: deja de cobrar desde ese lunes
  assert.equal(cuentasDeSocios(ev, "2027-01-10")[0].generado, 10500);
});

test("el_sueldo_empieza_un_lunes_y_sin_permiso_no_se_pone", () => {
  assert.equal(ponerSueldo({ permitido: true, eventos: [], nombre: UNO, monto: 5000, desde: "2026-12-16", quien: ADMIN, ...at("2026-12-16") }).ok, false);
  assert.equal(ponerSueldo({ permitido: false, eventos: [], nombre: UNO, monto: 5000, desde: "2026-12-14", quien: ADMIN, ...at("2026-12-14") }).ok, false);
  assert.equal(ponerSueldo({ permitido: true, eventos: [], nombre: UNO, monto: 0, desde: "2026-12-14", quien: ADMIN, ...at("2026-12-14") }).ok, false);
  assert.equal(lunesDe("2026-12-20"), "2026-12-14");
});

test("la_pregunta_del_sabado_es_la_semana_mas_vieja_sin_pagar_de_cada_quien", () => {
  const ev = alta(alta([], DOS, 6000, "2026-12-14"), UNO, 5000, "2026-12-14");
  ev.push(pagar(ev, DOS, 6000, "2026-12-19").evento);
  assert.deepEqual(semanasPorPagar(ev, "2026-12-19").map(x => [x.nombre, x.semana.lunes, x.semana.falta]), [[UNO, "2026-12-14", 5000]]);
});

test("un_pago_cancelado_no_cuenta", () => {
  const ev = alta([], TRES, 3000, "2026-12-14");
  ev.push({ ...pagar(ev, TRES, 3000, "2026-12-19").evento, estado: "cancelado" });
  assert.equal(cuentasDeSocios(ev, "2026-12-19")[0].debe, 3000);
});

test("el_sabado_la_administracion_contesta_si_se_le_pago_a_cada_socio_y_queda_el_pago", async () => {
  const { preguntasDe, contestar } = await import("./preguntas.js");
  const ev = alta(alta([], DOS, 6000, "2026-12-14"), UNO, 5000, "2026-12-14");
  const de = (hoy, rol = "admin") => preguntasDe({ eventos: ev }, { rol, hoy }).filter(p => p.clase === "socio");
  assert.equal(de("2026-12-18").length, 0, "antes del sábado no se pregunta");
  const ps = de("2026-12-19");
  assert.deepEqual(ps.map(p => p.sobre.nombre), [DOS, UNO]);
  assert.match(ps[1].texto, /Socio Uno/); assert.match(ps[1].detalle[0], /5,000/);
  assert.equal(de("2026-12-19", "agronomo").length, 0, "al agrónomo no se le pregunta");
  const r = contestar(ps[1], { completa: true, medio: "transferencia" }, { data: { eventos: ev }, quien: ADMIN, hoy: "2026-12-19", ahora: "2026-12-19T20:00:00Z", puede: () => true });
  assert.ok(r.ok, r.dice); assert.equal(r.escribir[0].registro.tipo, "socio_pago"); assert.equal(r.escribir[0].registro.datos.monto, 5000);
  ev.push(r.escribir[0].registro);
  assert.equal(de("2026-12-19").filter(p => p.sobre.nombre === UNO).length, 0, "contestada, ya no sale");
  const pm = de("2026-12-19")[0];
  ev.push(contestar(pm, { monto: "5000" }, { data: { eventos: ev }, quien: ADMIN, hoy: "2026-12-19", ahora: "2026-12-19T20:01:00Z", puede: () => true }).escribir[0].registro);
  assert.match(de("2026-12-19")[0].detalle[0], /Le faltan \$?1,000/);
  assert.equal(contestar(pm, { completa: true }, { data: { eventos: ev }, quien: ADMIN, hoy: "2026-12-19", puede: () => false }).ok, false, "sin permiso de pagar no se guarda");
});
