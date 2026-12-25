// UNA LISTA QUE SE CORTA LO DICE (24 dic). «Costo por cultivo» decía «todo lo registrado» y enseñaba sólo los ocho más grandes; «Insumos por clasificar», «Movimientos por
// conciliar» y otras veinte cortaban en 30, 25 o 15 sin avisar: el título contaba 45, abajo había 30 y lo que faltaba no existía para quien la leía.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loQueSeEnsena } from "./calculos.js";

test("una_grafica_que_se_corta_dice_cuantos_faltan_y_cuanto_suman", () => {
  const datos = [5, 4, 3, 0, 2].map((valor, i) => ({ label: `C${i}`, valor }));
  assert.deepEqual(loQueSeEnsena(datos, 2), { items: datos.slice(0, 2), faltan: 2, suman: 5 }, "el que vale cero no se enseña ni se cuenta");
  assert.deepEqual(loQueSeEnsena(datos, 8), { items: datos.filter(d => d.valor > 0), faltan: 0, suman: 0 }); assert.deepEqual(loQueSeEnsena(null, 8), { items: [], faltan: 0, suman: 0 });
  assert.equal(loQueSeEnsena([{ valor: 1 }, { valor: 0.1 }, { valor: 0.2 }], 1).suman, 0.3, "en centavos enteros");
});

// Los que no son una lista de lo que hay, sino atajos para escoger o una muestra que se dice: no hace falta contar lo que falta.
const NO_HACE_FALTA = [/chips|<option|datalist|Últim[ao]s|historial: previas/i];
const raiz = fileURLToPath(new URL(".", import.meta.url));
const pantallas = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap(x => (x.isDirectory() ? pantallas(`${dir}${x.name}/`) : /\.jsx$/.test(x.name) ? [`${dir}${x.name}`] : []));
test("ninguna_lista_se_corta_sin_decir_cuantos_faltan", () => {
  const mal = [];
  for (const p of pantallas(raiz)) {
    const t = readFileSync(p, "utf8").replace(/\r/g, ""), re = /\.slice\(0, (\d+)\)\.map\(/g;
    for (const m of t.matchAll(re)) {
      if (Number(m[1]) < 5) continue;                                        // «y 3 más» de una muestra chica se dice en la misma frase
      const antes = t.slice(Math.max(0, m.index - 260), m.index), sigue = t.slice(m.index, m.index + 4500), linea = t.slice(0, m.index).split("\n").length;
      if (new RegExp(`<YMas .*?de=\\{${m[1]}\\}|length (?:-|>) ${m[1]}\\b`).test(antes + sigue)) continue;   // con el MISMO número: si cambia uno, cambia el otro
      if (NO_HACE_FALTA.some(r => r.test(antes + sigue.slice(0, 120)))) continue;
      mal.push(`${p.slice(raiz.length)}:${linea} ${t.slice(Math.max(0, m.index - 50), m.index + m[0].length).split("\n").pop().trim()}`);
    }
  }
  assert.deepEqual(mal, []);
});
