// Un color que se usa tiene que existir. `var(--green)` se usó en ocho lugares sin estar definido (5 dic): el navegador
// no avisa, sólo deja de pintar — lo que «quedó bien» no salía verde, lo que falló no salía rojo (`--danger`) y algunos
// fondos salían transparentes (`--surface2`). La compilación tampoco lo ve. Esta prueba sí.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const archivos = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? archivos(`${dir}/${e.name}`) : /\.(js|jsx)$/.test(e.name) && !/\.test\.js$/.test(e.name) ? [`${dir}/${e.name}`] : []);
const fuente = Object.fromEntries(archivos("src").map(f => [f, readFileSync(f, "utf8")]));

test("todo_color_que_se_usa_sin_respaldo_esta_definido", () => {
  const definidos = new Set(); const usados = new Map();
  for (const [f, t] of Object.entries(fuente)) {
    for (const m of t.matchAll(/(--[a-z0-9-]+)\s*:/gi)) definidos.add(m[1]);
    for (const m of t.matchAll(/setProperty\(\s*["'](--[a-z0-9-]+)/gi)) definidos.add(m[1]);
    // Sólo los que NO traen respaldo: `var(--x)` a secas. `var(--x, algo)` ya dice qué hacer si falta.
    for (const m of t.matchAll(/var\((--[a-z0-9-]+)\)/gi)) { if (!usados.has(m[1])) usados.set(m[1], new Set()); usados.get(m[1]).add(f); }
  }
  const faltan = [...usados].filter(([v]) => !definidos.has(v)).map(([v, fs]) => `${v} (${[...fs].join(", ")})`);
  assert.deepEqual(faltan, [], "se usan colores que no existen: el navegador no avisa, sólo deja de pintarlos");
});

test("los_otros_nombres_de_un_color_valen_en_el_tema_oscuro_y_en_el_claro", () => {
  const css = fuente["src/estilos.js"];
  const oscuro = css.match(/:root\{[^}]*\}/)[0];
  const claro = [...css.matchAll(/html\[data-tema="claro"\] \.app\{[^}]*\}/g)].map(m => m[0]).find(r => r.includes("--bg:"));
  assert.ok(claro, "no se encontró la regla de colores del tema claro");
  // El tema claro redefine los colores en `.app`, no en la raíz: un nombre que apunta a otro color se resuelve donde se
  // DECLARA, así que tiene que estar declarado en los dos lados o en el tema claro se quedaría con el color del oscuro.
  for (const m of oscuro.matchAll(/(--[a-z0-9-]+):var\((--[a-z0-9-]+)\)/gi)) {
    assert.ok(claro.includes(`${m[1]}:var(${m[2]})`), `${m[1]} apunta a ${m[2]} en el tema oscuro y falta en el claro`);
    assert.ok(new RegExp(`${m[2]}:[^v]`).test(oscuro) && new RegExp(`${m[2]}:[^v]`).test(claro), `${m[2]} no tiene valor propio en los dos temas`);
  }
});
// 24 dic: «Meter 0 envío(s)» y «No hay nada que meter» se veían dorados, como si se pudieran tocar. Más de setenta botones se apagan solos.
test("un_boton_que_no_se_puede_tocar_se_ve_apagado", () => {
  const regla = fuente["src/estilos.js"].match(/([^}\n]*\.btn-accent[^{}]*:disabled[^{}]*)\{([^}]*)\}/); assert.ok(regla, "falta la regla de los botones apagados");
  for (const c of [".btn", ".btn-accent", ".btn-outline", ".btn-danger"]) assert.ok(regla[1].split(",").some(x => x.trim() === `${c}:disabled`), c); assert.match(regla[2], /opacity:\.\d+/); assert.match(regla[2], /box-shadow:none/);
});
