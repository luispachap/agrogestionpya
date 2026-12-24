// Quién podría ser cada nombre de la raya (23 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { semanasPorNombre, semanaDeSiempre, porLoQueCobra, nombresEncimados } from "./quienEsEnLaRaya.js";

const sab = (n) => new Date(Date.UTC(2026, 8, 5 + 7 * n)).toISOString().slice(0, 10);
const semana = (nombre, n, monto, dias = 6) => Array.from({ length: dias }, (_, i) => ({ fecha: new Date(Date.parse(sab(n)) - (5 - i) * 864e5).toISOString().slice(0, 10), trabajadorNombre: nombre, costoMO: monto / dias, _deRaya: { semana: { hasta: sab(n) } } }));
const rango = (nombre, a, b, monto) => Array.from({ length: b - a + 1 }, (_, i) => semana(nombre, a + i, monto)).flat();
const T = [{ id: "t1", nombre: "Apodo", sueldo_semana: 4231.6 }, { id: "t2", nombre: "Lola", sueldo_semana: 3000 }, { id: "t3", nombre: "Otro", sueldo_dia: 500 }, { id: "t4", nombre: "Ya no", sueldo_semana: 4231.6, activo: false }];
const liga = (nombre, trabajadorId) => [nombre, { trabajadorId }];

test("un_apodo_no_se_parece_al_nombre_pero_cobra_lo_mismo_y_sus_semanas_no_se_enciman", () => {
  const historial = semanasPorNombre([...rango("Juan Inventado", 0, 9, 4231.62), ...rango("Apodo", 10, 13, 4231.6), ...rango("Persona Suelta", 0, 9, 1234)]);
  assert.equal(semanaDeSiempre(historial.get("JUAN INVENTADO")), 4232);
  assert.deepEqual(porLoQueCobra("JUAN INVENTADO", { historial, trabajadores: T, ligadas: new Map([liga("APODO", "t1")]) }), { cobra: 4232, ids: ["t1"], estorban: [] }, "y de quien ya no trabaja no se propone nada");
  assert.deepEqual(porLoQueCobra("PERSONA SUELTA", { historial, trabajadores: T }).ids, []); assert.equal(porLoQueCobra("NO SALE", { historial, trabajadores: T }).cobra, null);
});

test("si_otro_nombre_ya_esta_dicho_como_esa_persona_en_las_mismas_semanas_uno_de_los_dos_no_es", () => {
  const historial = semanasPorNombre([...rango("Lola Inventada", 0, 9, 3000), ...rango("Lola Temporal", 3, 5, 1800)]), ligadas = new Map([liga("LOLA TEMPORAL", "t2")]);
  assert.deepEqual(porLoQueCobra("LOLA INVENTADA", { historial, trabajadores: T, ligadas }), { cobra: 3000, ids: ["t3"], estorban: [{ id: "t2", nombres: ["LOLA TEMPORAL"] }] });
  assert.deepEqual(nombresEncimados({ historial, ligadas: new Map([...ligadas, liga("LOLA INVENTADA", "t2")]) }), [{ trabajadorId: "t2", nombres: ["LOLA TEMPORAL", "LOLA INVENTADA"], semanas: 3 }]);
  assert.deepEqual(nombresEncimados({ historial, ligadas }), []);
});
