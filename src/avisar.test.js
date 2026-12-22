import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { duracionDe, agregarAviso, vigentesDe, preguntar, pedirTexto, DIALOGO } from "./avisar.js";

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
  const con = archivos.filter(f => /(?<![\w.])(?:window\.)?(alert|confirm|prompt)(?:\?\.)?\(/.test(readFileSync(new URL(f, import.meta.url), "utf8")));
  assert.deepEqual(con, [], "se dice con avisar(), y se pregunta con preguntar() o pedirTexto(), dentro de la app");
});

// Una ventana de mentira: guarda quién escucha y entrega lo que se despacha.
function conVentana(alLlegar) {
  const oyentes = [];
  globalThis.window = { dispatchEvent: (e) => { oyentes.forEach(f => f(e)); return true; }, addEventListener: (_, f) => oyentes.push(f) };
  globalThis.CustomEvent = class { constructor(tipo, o) { this.type = tipo; this.detail = o.detail; } };
  if (alLlegar) globalThis.window.addEventListener(DIALOGO, alLlegar);
  return () => { delete globalThis.window; };
}

test("preguntar_da_si_o_no_y_pedir_texto_da_el_texto_o_nada_si_se_arrepintio", async () => {
  let quita = conVentana(e => { e.detail.atendido = true; e.detail.responder(true); });
  assert.equal(await preguntar("¿Eliminar?"), true); quita();
  quita = conVentana(e => { e.detail.atendido = true; e.detail.responder(false); });
  assert.equal(await preguntar("¿Eliminar?"), false); quita();
  quita = conVentana(e => { e.detail.atendido = true; assert.equal(e.detail.defecto, "2026-12-08"); e.detail.responder("Se capturó dos veces"); e.detail.responder("otra cosa"); });
  assert.equal(await pedirTexto("¿Por qué?", "2026-12-08"), "Se capturó dos veces", "vale la primera respuesta"); quita();
  quita = conVentana(e => { e.detail.atendido = true; e.detail.responder(null); });
  assert.equal(await pedirTexto("¿Por qué?"), null, "arrepentirse no es un motivo vacío: es nada"); quita();
  quita = conVentana(e => { e.detail.atendido = true; e.detail.responder(""); });
  assert.equal(await pedirTexto("¿Algo que anotar?"), "", "contestar en blanco sí es una respuesta"); quita();
});

test("si_nadie_pinta_la_pregunta_la_respuesta_es_no", async () => {
  const quita = conVentana(null);
  assert.equal(await preguntar("¿Borrar todo?"), false, "sin cuadro que lo pregunte, nunca se da por dicho que sí");
  assert.equal(await pedirTexto("¿Por qué?"), null); quita();
});
