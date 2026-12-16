// Personas y PIN INVENTADOS: el repositorio es público.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cajerosDe, altaCajero, cambiarCajero, ponerPin, borrarPin, entrarComo, bloqueadoHasta, pinFacil, huellaDePin,
  cajaLigada, ligarCaja, sigueCobrando, conCajero, porCajero, INTENTOS,
} from "./cajeros.js";
import { guardarProducto, ponerPrecio, prepararVenta, cancelarVenta } from "./bodega.js";
import { quienDe } from "./quien.js";

const CUENTA = { id: "u-bodega", nombre: "CUENTA DE LA BODEGA", role: "bodega" };
let n = 0;
const at = (fecha = "2026-12-16", hora = "16:00", quien = { id: CUENTA.id, nombre: CUENTA.nombre, rol: "bodega" }) => ({ cuando: `${fecha}T${hora}:${String(++n % 60).padStart(2, "0")}Z`, fecha, azar: `0.${String(n).padStart(6, "0")}`, quien });
function alta(ev, nombre) { const r = altaCajero({ eventos: ev, nombre, ...at() }); assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento.id; }
async function pin(ev, id, p, anterior) { const r = await ponerPin({ eventos: ev, cajeroId: id, pin: p, otraVez: p, anterior, ...at() }); assert.ok(r.ok, r.dice); ev.push(r.evento); }

test("cada_quien_pone_su_pin_la_primera_vez_y_entra_con_el", async () => {
  const ev = [], a = alta(ev, "Cajera Uno");
  assert.equal(cajerosDe(ev)[0].tienePin, false);
  assert.equal((await entrarComo({ eventos: ev, cajeroId: a, pin: "4826" })).motivo, "sin_pin");
  await pin(ev, a, "4826");
  assert.equal(cajerosDe(ev)[0].tienePin, true);
  assert.deepEqual((await entrarComo({ eventos: ev, cajeroId: a, pin: "4826" })).cajero, { id: a, nombre: "Cajera Uno" });
  assert.equal((await entrarComo({ eventos: ev, cajeroId: a, pin: "4827" })).motivo, "incorrecto");
});

test("el_pin_no_se_guarda_ni_se_enseña_solo_su_huella", async () => {
  const ev = [], a = alta(ev, "Cajera Uno"); await pin(ev, a, "4826");
  const txt = JSON.stringify(ev);
  assert.ok(!txt.includes("4826"));
  assert.ok(!("huella" in cajerosDe(ev)[0]));
});

test("el_mismo_pin_en_dos_personas_da_huellas_distintas", async () => {
  assert.notEqual(await huellaDePin("a", "4826"), await huellaDePin("b", "4826"));
});

test("para_cambiar_el_pin_pide_el_de_antes", async () => {
  const ev = [], a = alta(ev, "Cajera Uno"); await pin(ev, a, "4826");
  const mal = await ponerPin({ eventos: ev, cajeroId: a, pin: "7391", otraVez: "7391", anterior: "0000", ...at() });
  assert.equal(mal.ok, false);
  await pin(ev, a, "7391", "4826");
  assert.equal((await entrarComo({ eventos: ev, cajeroId: a, pin: "7391" })).ok, true);
  assert.equal((await entrarComo({ eventos: ev, cajeroId: a, pin: "4826" })).ok, false);
});

test("quien_lo_olvido_se_queda_sin_pin_con_su_porque_y_pone_otro", async () => {
  const ev = [], a = alta(ev, "Cajera Uno"); await pin(ev, a, "4826");
  assert.equal(borrarPin({ eventos: ev, cajeroId: a, motivo: "", ...at() }).ok, false);
  const r = borrarPin({ eventos: ev, cajeroId: a, motivo: "Lo olvidó", ...at() }); assert.ok(r.ok); ev.push(r.evento);
  assert.equal(cajerosDe(ev)[0].tienePin, false);
  await pin(ev, a, "5937");
  assert.equal((await entrarComo({ eventos: ev, cajeroId: a, pin: "5937" })).ok, true);
});

test("un_pin_que_se_adivina_solo_no_se_acepta", async () => {
  for (const p of ["1234", "0000", "4321", "9012"]) assert.equal(pinFacil(p), true, p);
  assert.equal(pinFacil("4826"), false);
  const ev = [], a = alta(ev, "Cajera Uno");
  assert.equal((await ponerPin({ eventos: ev, cajeroId: a, pin: "1234", otraVez: "1234", ...at() })).ok, false);
  assert.equal((await ponerPin({ eventos: ev, cajeroId: a, pin: "4826", otraVez: "4827", ...at() })).ok, false);
  assert.equal((await ponerPin({ eventos: ev, cajeroId: a, pin: "48", otraVez: "48", ...at() })).ok, false);
});

test("cinco_pin_mal_detienen_a_esa_persona_cinco_minutos", async () => {
  const ev = [], a = alta(ev, "Cajera Uno"); await pin(ev, a, "4826");
  const ahora = Date.parse("2026-12-16T18:00:00Z"), fallas = Array.from({ length: INTENTOS }, (_, i) => ahora - i * 1000);
  assert.ok(bloqueadoHasta(fallas, ahora));
  assert.equal((await entrarComo({ eventos: ev, cajeroId: a, pin: "4826", fallas, ahora })).motivo, "bloqueado");
  assert.equal((await entrarComo({ eventos: ev, cajeroId: a, pin: "4826", fallas, ahora: ahora + 6 * 60000 })).ok, true);
});

test("dado_de_baja_no_entra_y_no_se_borra", async () => {
  const ev = [], a = alta(ev, "Cajera Uno"); await pin(ev, a, "4826");
  assert.equal(cambiarCajero({ eventos: ev, cajeroId: a, activo: false, ...at() }).ok, false);
  const r = cambiarCajero({ eventos: ev, cajeroId: a, activo: false, motivo: "Ya no trabaja aquí", ...at() }); ev.push(r.evento);
  assert.equal(cajerosDe(ev)[0].activo, false);
  assert.equal((await entrarComo({ eventos: ev, cajeroId: a, pin: "4826" })).ok, false);
  assert.equal(altaCajero({ eventos: ev, nombre: "cajera uno", ...at() }).ok, true);
});

test("dos_activos_con_el_mismo_nombre_no_se_dan_de_alta", () => {
  const ev = []; alta(ev, "Cajera Uno");
  assert.equal(altaCajero({ eventos: ev, nombre: "CAJERA  uno", ...at() }).ok, false);
});

test("la_caja_ligada_vale_solo_para_la_cuenta_que_la_ligo", () => {
  const r = ligarCaja(CUENTA, "2026-12-16T15:00:00Z");
  assert.equal(cajaLigada(r, CUENTA), true);
  assert.equal(cajaLigada(r, { id: "otra-cuenta" }), false);
  assert.equal(cajaLigada(null, CUENTA), false);
});

test("tras_quince_minutos_sin_tocar_vuelve_a_preguntar_quien_cobra", () => {
  const ahora = Date.parse("2026-12-16T18:00:00Z");
  assert.equal(sigueCobrando({ cajero: { id: "a" }, ultimo: ahora - 14 * 60000 }, ahora), true);
  assert.equal(sigueCobrando({ cajero: { id: "a" }, ultimo: ahora - 16 * 60000 }, ahora), false);
  assert.equal(sigueCobrando(null, ahora), false);
});

test("lo_que_cobra_una_persona_queda_a_su_nombre_y_a_cuenta_de_la_cuenta", () => {
  const q = quienDe(conCajero(CUENTA, { id: "c1", nombre: "Cajera Uno" }));
  assert.deepEqual(q, { id: "c1", nombre: "Cajera Uno", rol: "cajero", porCuenta: CUENTA.id });
  assert.deepEqual(quienDe(CUENTA), { id: CUENTA.id, nombre: CUENTA.nombre, rol: "bodega" });
});

test("el_corte_dice_cuanto_cobro_cada_quien_y_quien_cancelo", async () => {
  const ev = [];
  const p = guardarProducto({ eventos: ev, nombre: "Ajo de prueba", clase: "rancho", categoria: "Ajos", ...at("2026-12-16", "13:00") }); ev.push(p.evento);
  const precio = ponerPrecio({ eventos: ev, productoId: p.evento.datos.productoId, precio: 50, ...at("2026-12-16", "13:01") }); ev.push(precio.evento);
  const uno = { id: "c1", nombre: "Cajera Uno", rol: "cajero", porCuenta: CUENTA.id }, dos = { id: "c2", nombre: "Cajero Dos", rol: "cajero", porCuenta: CUENTA.id };
  const vende = (quien, kilos, formaPago = "efectivo") => { const r = prepararVenta({ eventos: ev, formaPago, aparato: "pc", renglones: [{ productoId: p.evento.datos.productoId, kilos }], ...at("2026-12-16", "15:00", quien) }); assert.ok(r.ok, r.dice); ev.push(r.evento); return r.evento; };
  vende(uno, 10); vende(uno, 2, "transferencia"); const v = vende(dos, 4);
  const c = cancelarVenta(v, { motivo: "Se equivocó de producto", quien: uno, cuando: "2026-12-16T15:30:00Z" }); assert.ok(c.ok, c.dice);
  const i = ev.indexOf(v); ev[i] = c.evento;
  const corte = porCajero(ev, "2026-12-16");
  const a = corte.find(x => x.id === "c1"), b = corte.find(x => x.id === "c2");
  assert.equal(a.tickets, 2); assert.equal(a.total, 600); assert.equal(a.efectivo, 500); assert.equal(a.cancelo, 1);
  assert.equal(b.tickets, 0); assert.equal(b.canceladas, 1);
});
