import { test } from "node:test";
import assert from "node:assert/strict";
import { versionEn, hayVersionNueva, tocaRevisarVersion, DONDE_PREGUNTAR, CADA_CUANTO_REVISAR_MS } from "./version.js";

const portada = (v) => `<!doctype html><html><head><link rel="modulepreload" href="/assets/otra-1.js"><script type="module" crossorigin src="/assets/${v}.js"></script><link rel="stylesheet" href="/assets/index-zz.css"></head></html>`;

test("la_version_es_el_nombre_del_archivo_principal_de_la_portada", () => {
  assert.equal(versionEn(portada("index-AbC_12-3")), "index-AbC_12-3");
  assert.equal(versionEn('<script type="module" src="/src/main.jsx"></script>'), "", "en desarrollo no hay versión");
  assert.equal(versionEn(null), "");
});

test("solo_se_avisa_de_version_nueva_cuando_se_sabe_que_es_otra", () => {
  assert.equal(hayVersionNueva(portada("index-NUEVA"), "index-VIEJA"), true);
  assert.equal(hayVersionNueva(portada("index-VIEJA"), "index-VIEJA"), false);
  assert.equal(hayVersionNueva(portada("index-NUEVA"), "desarrollo"), false);
  assert.equal(hayVersionNueva(portada("index-NUEVA"), ""), false);
  assert.equal(hayVersionNueva("<html>página de error del servidor</html>", "index-VIEJA"), false, "una respuesta que no se entiende no es una versión nueva");
  assert.equal(hayVersionNueva("", "index-VIEJA"), false);
});

test("la_version_se_pregunta_con_la_app_a_la_vista_con_senal_y_sin_insistir", () => {
  const t = 1_800_000_000_000;
  assert.equal(tocaRevisarVersion({ ahora: t, ultima: 0, visible: true, enLinea: true }), true);
  assert.equal(tocaRevisarVersion({ ahora: t, ultima: t - 60_000, visible: true, enLinea: true }), false);
  assert.equal(tocaRevisarVersion({ ahora: t, ultima: t - CADA_CUANTO_REVISAR_MS, visible: true, enLinea: true }), true);
  assert.equal(tocaRevisarVersion({ ahora: t, ultima: 0, visible: false, enLinea: true }), false);
  assert.equal(tocaRevisarVersion({ ahora: t, ultima: 0, visible: true, enLinea: false }), false);
});

test("la_consulta_de_version_no_es_la_portada_que_guarda_el_trabajador_de_servicio", () => {
  assert.notEqual(DONDE_PREGUNTAR, "/index.html"); assert.notEqual(DONDE_PREGUNTAR, "/");
  assert.ok(DONDE_PREGUNTAR.startsWith("/index.html?"));
});
