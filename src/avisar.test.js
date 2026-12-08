import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { duracionDe, agregarAviso, vigentesDe } from "./avisar.js";

test("un_aviso_corto_dura_lo_que_se_tarda_en_leerlo_y_uno_largo_se_queda", () => {
  assert.equal(duracionDe("Falta el nombre"), 5000);
  assert.equal(duracionDe("x".repeat(100)), 7000);
  assert.equal(duracionDe("x".repeat(180)), 12000);
  assert.equal(duracionDe("x".repeat(900)), 600000, "una explicación larga se queda hasta que la quiten");
});

test("lo_mismo_dicho_dos_veces_es_un_aviso_y_no_se_juntan_mas_de_tres", () => {
  let p = agregarAviso([], "Falta el nombre", 0, 1);
  p = agregarAviso(p, "Falta el nombre", 1000, 2);
  assert.equal(p.length, 1); assert.equal(p[0].hasta, 6000, "se renueva su tiempo");
  for (let i = 0; i < 5; i++) p = agregarAviso(p, `Aviso ${i}`, 2000, 10 + i);
  assert.equal(p.length, 3); assert.equal(p[2].dice, "Aviso 4");
  assert.equal(vigentesDe(p, 99999).length, 0);
});

test("ninguna_pantalla_abre_una_ventana_del_navegador_para_avisar", () => {
  const archivos = [...readdirSync(new URL("./", import.meta.url)).filter(f => f.endsWith(".jsx")).map(f => `./${f}`),
    ...readdirSync(new URL("./pantallas/", import.meta.url)).filter(f => f.endsWith(".jsx")).map(f => `./pantallas/${f}`)];
  const con = archivos.filter(f => /(?<![\w.])alert\(/.test(readFileSync(new URL(f, import.meta.url), "utf8")));
  assert.deepEqual(con, [], "se dice con avisar(), dentro de la app");
});
