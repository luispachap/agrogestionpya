// La copia de lo capturado: cuándo recordar bajarla.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registrarCopia, estadoDeLaCopia, T_COPIA } from "./copia.js";
import { nuevoEvento } from "./eventos.js";

const luis = { id: "a1", nombre: "Admin de prueba", rol: "admin" };
const copia = (fecha) => registrarCopia({ registros: 40, quien: luis, cuando: `${fecha}T18:00:00.000Z`, fecha }).evento;
const captura = (dia) => ({ id: `g${dia}`, monto: 100, _actualizado: `${dia}T17:00:00.000Z` });

test("al_arrancar_no_se_pide_la_copia_y_a_la_semana_de_capturar_si", () => {
  assert.equal(estadoDeLaCopia({}, { hoy: "2026-12-23" }).toca, false, "sin nada capturado no hay qué copiar");
  assert.equal(estadoDeLaCopia({ egresos: [captura("2026-12-20")] }, { hoy: "2026-12-23" }).toca, false);
  const x = estadoDeLaCopia({ egresos: [captura("2026-12-20"), captura("2026-12-10")] }, { hoy: "2026-12-23" });
  assert.equal(x.toca, true); assert.match(x.dice, /ninguna copia/);
});
test("la_copia_se_recuerda_a_la_semana_y_solo_si_hay_algo_nuevo", () => {
  const eventos = [copia("2026-12-01"), copia("2026-12-14")];
  assert.equal(estadoDeLaCopia({ eventos, egresos: [captura("2026-12-10")] }, { hoy: "2026-12-30" }).toca, false, "todo lo capturado ya va en la copia");
  const d = { eventos, egresos: [captura("2026-12-10"), captura("2026-12-15")] };
  assert.equal(estadoDeLaCopia(d, { hoy: "2026-12-18" }).toca, false, "todavía no pasa una semana");
  const x = estadoDeLaCopia(d, { hoy: "2026-12-21" });
  assert.equal(x.toca, true); assert.equal(x.dias, 7); assert.equal(x.dice, "La última copia de lo capturado es de hace 7 días (lunes 14 de diciembre, la bajó Admin de prueba).");
  assert.equal(estadoDeLaCopia({ eventos, egresos: [captura("2026-12-15")] }, { hoy: "2026-12-14" }).dice, "La última copia de lo capturado es de hoy (lunes 14 de diciembre, la bajó Admin de prueba).");
});
test("bajar_otra_copia_no_cuenta_como_algo_nuevo_y_un_hecho_capturado_si", () => {
  assert.equal(estadoDeLaCopia({ eventos: [copia("2026-12-01")] }, { hoy: "2026-12-23" }).toca, false);
  const pago = nuevoEvento({ tipo: "pago_personal", cuando: "2026-12-05T18:00:00.000Z", fecha: "2026-12-05", quien: luis, datos: { monto: 10 } });
  assert.equal(estadoDeLaCopia({ eventos: [copia("2026-12-01"), pago] }, { hoy: "2026-12-23" }).toca, true);
});
test("la_copia_queda_a_nombre_de_quien_la_bajo", () => {
  assert.equal(registrarCopia({ registros: 3, cuando: "2026-12-14T18:00:00.000Z", fecha: "2026-12-14" }).ok, false);
  const e = registrarCopia({ registros: 3, porSubir: 2, quien: luis, cuando: "2026-12-14T18:00:00.000Z", fecha: "2026-12-14" }).evento;
  assert.deepEqual([e.tipo, e.quien.id, e.datos.registros, e.datos.porSubir], [T_COPIA, "a1", 3, 2]);
});
