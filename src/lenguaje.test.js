// CÓMO SE HABLA EN LAS PANTALLAS. Los valores guardados por dentro no se cambian ("jornalero", "jornal"), pero nunca se
// enseñan tal cual: se traducen con `nombreDeCategoria` / `nombreDeModalidad`. El recorrido general lee lo que hay en
// pantalla al abrir cada página; lo que vive dentro de una lista que se abre con un botón no lo ve, y por ahí se coló
// «ANA — jornalero» en la lista de a quién mandarle una indicación (lo vio el recorrido del primer día, 4 dic).
import { test } from "node:test";
import assert from "node:assert/strict";
import { todaLaApp } from "./todaLaApp.js";

test("junto_al_nombre_de_una_persona_nunca_se_ensena_su_categoria_guardada_sin_traducir", () => {
  const app = todaLaApp();
  const crudas = [...app.matchAll(/\.nombre\}\s*(?:—|·|-|\()\s*\{\s*\w+\.categoria\s*\}/g)].map(m => m[0]);
  assert.deepEqual(crudas, [], "usa nombreDeCategoria(...) (y la general ni se dice)");
  assert.match(app, /nombreDeCategoria\(t\.categoria\)/, "la lista de destinatarios de una indicación la traduce");
});
