// NADIE HABLA ASÍ: «1 insumo(s) no se han contado», «3342 movimiento(s)». Había trescientas frases escritas de ese modo en
// toda la app (25 dic). Lo que cambia con la cuenta se escribe con sus dos formas DENTRO de `enPlural`, que dice la que va
// con su número («1 foto pesa», «3 fotos pesan»). Escrito fuera, llegaría con todo y paréntesis a la pantalla: aquí se ve.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { parse } from "@babel/parser";
import _traverse from "@babel/traverse";
const traverse = _traverse.default || _traverse;

const MARCA = /[a-záéíóúñü]{2,}\((?:s|es|n)\)|\[[a-záéíóúñü][^[\]|{}<>]*\|[^[\]|{}<>]+\]/i;
const archivos = (d) => readdirSync(new URL(d, import.meta.url)).flatMap(f => { const p = d + f; return statSync(new URL(p, import.meta.url)).isDirectory() ? archivos(p + "/") : /\.jsx?$/.test(f) && !/\.test\.js$/.test(f) ? [p] : []; });
const conParentesis = (codigo) => {
  const hallados = [], ve = (camino, texto) => {
    if (!MARCA.test(texto) || camino.findParent(p => p.isCallExpression() && p.node.callee.name === "enPlural")) return;
    hallados.push(`${camino.node.loc.start.line}: ${texto.trim().replace(/\s+/g, " ").slice(0, 90)}`);
  };
  traverse(parse(codigo, { sourceType: "module", plugins: ["jsx"] }), {
    StringLiteral(c) { ve(c, c.node.value); }, TemplateElement(c) { ve(c, c.node.value.cooked || ""); }, JSXText(c) { ve(c, c.node.value); },
  });
  return hallados;
};

test("ninguna_frase_llega_a_la_pantalla_con_sus_dos_formas_escritas", () => {
  assert.deepEqual(archivos("./").flatMap(f => conParentesis(readFileSync(new URL(f, import.meta.url), "utf8")).map(x => `${f}:${x}`)), []);
  // La prueba sí ve lo que busca: en un texto, en una plantilla y en lo escrito en la pantalla; y dentro de `enPlural` no lo señala.
  assert.equal(conParentesis('const a = "2 foto(s)", b = `${n} renglón(es)`, c = <p>{n} no se [pudo|pudieron]</p>;').length, 3);
  assert.equal(conParentesis('const a = enPlural(`${n} foto(s)`), b = <p>{n}{enPlural(" día(s)", n)}</p>;').length, 0);
});
