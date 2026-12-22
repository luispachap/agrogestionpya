// El manual de trabajo: corto el que se lee siempre, y completo el de cada área.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const raiz = new URL("../", import.meta.url), lee = (f) => readFileSync(new URL(f, raiz), "utf8");

test("el_manual_que_se_lee_siempre_es_corto_y_dice_donde_esta_cada_area", () => {
  const m = lee("CLAUDE.md");
  assert.ok(m.length < 60000, "una regla nueva va en docs/reglas/<área>.md y aquí sólo su renglón");
  for (const f of readdirSync(new URL("docs/reglas/", raiz))) assert.ok(m.includes(`docs/reglas/${f}`), `CLAUDE.md no menciona ${f}`);
});
test("la_libreria_de_excel_es_la_corregida_y_no_la_vieja_de_npm", () => {
  assert.match(JSON.parse(lee("package.json")).dependencies.xlsx, /^file:vendor\/xlsx-0\.(2\d|[3-9]\d)/);
});
