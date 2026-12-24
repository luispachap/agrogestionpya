// Lo que ha trabajado cada persona (23 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { trabajoPorPersona, nombresSinDueno } from "./porPersona.js";
import { ligarPersonaDeRaya } from "./costoRaya.js";

test("la_ficha_cuenta_los_dias_de_la_app_y_los_de_la_raya_de_quien_ya_se_sabe_quien_es", () => {
  const Q = { id: "u1", nombre: "ADMIN DE PRUEBA" }, trabajadores = [{ id: "t1", nombre: "Uno" }];
  const liga = ligarPersonaDeRaya({ nombre: "PERSONA UNO", trabajadorId: "t1", trabajadores, quien: Q, cuando: "2026-12-20T18:00:00Z", fecha: "2026-12-20", azar: 0.1 }).evento;
  const raya = (fecha, nombre, costoMO) => ({ id: `r${fecha}${nombre}`, fecha, trabajadorNombre: nombre, costoMO, _deRaya: {} }), app = (fecha, id, costoMO) => ({ id: `a${fecha}${id}${costoMO}`, fecha, registradoPor: { id }, costoMO });
  const actividades = [raya("2026-03-02", "Persona Uno", 500), raya("2026-03-02", "Persona Uno", 100), raya("2026-03-03", "Persona Uno", 500), raya("2026-03-03", "Otra Persona", 900), raya("2025-12-30", "Persona Uno", 7), app("2026-12-21", "t1", 300.5), app("2026-12-21", "t1", 200), { ...app("2026-12-22", "t1", 1), cancelado: true }];
  const m = trabajoPorPersona({ actividades, eventos: [liga], desde: "2026-01-01", hasta: "2026-12-31" });
  assert.deepEqual(m.get("t1"), { dias: 3, monto: 1600.5, deRaya: true, primero: "2026-03-02", ultimo: "2026-12-21" }, "dos trabajos el mismo día son un día"); assert.equal(m.size, 1, "de quien nadie ha dicho quién es no se adivina"); assert.deepEqual(nombresSinDueno({ actividades: [...actividades, raya("2026-03-03", "Cuadrilla Prueba", 9)], eventos: [liga] }), ["OTRA PERSONA"]);
});
