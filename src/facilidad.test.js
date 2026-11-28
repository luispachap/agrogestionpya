import { test } from "node:test";
import assert from "node:assert/strict";
import { coincide, subDeParcela, pideBuscador } from "./facilidad.js";

test("buscar_no_pide_acentos_ni_orden_ni_la_palabra_completa", () => {
  assert.ok(coincide("san fel 2", "San Felipe 2"));
  assert.ok(coincide("2 felipe", "San Felipe 2"));
  assert.ok(coincide("guero", "Güero", "Rancho"));
  assert.ok(coincide("", "lo que sea"), "sin escribir nada sale todo");
  assert.ok(!coincide("felipe 3", "San Felipe 2"));
  assert.ok(coincide("jose ajo", "Don José", "Ajo"), "busca también en lo que va debajo del nombre");
});

test("de_una_parcela_solo_se_dice_lo_que_se_sabe", () => {
  const ranchos = [{ id: "r1", nombre: "San Felipe" }, { id: "r2", nombre: "Canal" }];
  assert.equal(subDeParcela({ nombre: "San Felipe 1", ranchoId: "r1" }, ranchos), "San Felipe");
  assert.equal(subDeParcela({ nombre: "SF1", ranchoId: "r1", cultivo: "Ajo", hectareas: 5 }, ranchos), "San Felipe · Ajo · 5 ha");
  assert.equal(subDeParcela({ nombre: "Canal", ranchoId: "r2" }, ranchos), "", "un rancho de una sola parcela no repite su nombre");
  assert.equal(subDeParcela({ nombre: "X", hectareas: 0 }, ranchos), "");
  assert.ok(!subDeParcela({ nombre: "X" }, ranchos).includes("undefined"));
});

test("el_buscador_sale_cuando_la_lista_ya_no_cabe_en_una_pantalla", () => {
  assert.equal(pideBuscador(Array(8).fill(0)), false);
  assert.equal(pideBuscador(Array(9).fill(0)), true);
  assert.equal(pideBuscador(null), false);
});
