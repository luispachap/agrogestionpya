import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { periodosDelInicio, periodoDe, ultimosDias, ultimosMeses } from "./periodos.js";
import { periodoDe as delDisenador } from "./disenador.js";
import { periodoDicho } from "./deQueSePregunta.js";
import { diasEntre } from "./calculos.js";

test("cada_boton_del_inicio_dice_de_que_fecha_a_que_fecha_es_su_cifra", () => {
  const p = Object.fromEntries(periodosDelInicio("2026-12-12").map(x => [x.id, [x.desde, x.hasta]]));   // sábado
  assert.deepEqual(p, { semana: ["2026-12-07", "2026-12-12"], semana_pasada: ["2026-11-30", "2026-12-06"], mes: ["2026-12-01", "2026-12-12"], mes_pasado: ["2026-11-01", "2026-11-30"],
    "3meses": ["2026-10-01", "2026-12-12"], anio: ["2026-01-01", "2026-12-12"], anio_pasado: ["2025-01-01", "2025-12-31"], todo: ["", ""] });
  assert.deepEqual(periodosDelInicio("2027-01-04").filter(x => ["semana", "mes_pasado", "3meses"].includes(x.id)).map(x => [x.desde, x.hasta]), [["2027-01-04", "2027-01-04"], ["2026-12-01", "2026-12-31"], ["2026-11-01", "2027-01-04"]], "un lunes y con cambio de año");
  assert.equal(periodoDe("no_existe", "2026-12-12").id, "todo");
});

// 24 dic: «7 días» en Movimientos sumaba ocho, y un sábado traía DOS rayas; y «Esta semana» era de lunes a hoy en el inicio y los últimos siete días en ¿Cómo vamos?
test("siete_dias_son_siete_contando_hoy_y_un_sabado_no_traen_dos_rayas", () => {
  const u = ultimosDias("2026-12-26", 7); assert.deepEqual(u, { desde: "2026-12-20", hasta: "2026-12-26" }); assert.equal(diasEntre(u.desde, u.hasta) + 1, 7); assert.ok(u.desde > "2026-12-19", "el sábado pasado no entra");
  assert.deepEqual([ultimosDias("2026-12-26", 30).desde, ultimosDias("2026-12-26", 1).desde], ["2026-11-27", "2026-12-26"]);
  assert.deepEqual([ultimosMeses("2026-12-24", 3).desde, ultimosMeses("2026-05-31", 3).desde, ultimosMeses("2027-01-31", 12).desde], ["2026-09-25", "2026-03-01", "2026-02-01"]);
});
test("esta_semana_y_la_pasada_son_los_mismos_dias_en_todas_las_pantallas", () => {
  for (const hoy of ["2026-12-21", "2026-12-24", "2026-12-27", "2027-01-02", "2026-03-01"]) {
    const s = periodoDe("semana", hoy), a = periodoDicho("¿cuánto gastamos esta semana?", hoy), d = delDisenador("semana", hoy); assert.deepEqual([[a.desde, a.hasta], [d.desde, d.hasta]], [[s.desde, s.hasta], [s.desde, s.hasta]], hoy);
    const p = periodoDe("semana_pasada", hoy), b = periodoDicho("¿cuánto gastamos la semana pasada?", hoy); assert.deepEqual([b.desde, b.hasta], [p.desde, p.hasta], hoy);
    const m = delDisenador("tres_meses", hoy), t = periodoDicho("¿cuánto gastamos en los últimos tres meses?", hoy); assert.deepEqual([m.desde, m.hasta], [t.desde, t.hasta], hoy);
  }
  // Las pantallas no cuentan los días por su lado.
  const lee = (f) => readFileSync(new URL(`./pantallas/${f}.jsx`, import.meta.url), "utf8"); assert.match(lee("AdminMovimientos"), /ultimosDias\(/); assert.match(lee("ResumenSemanal"), /periodosDelInicio\(/); assert.doesNotMatch(lee("ResumenSemanal"), /sumarDias\(hoyStr, -/);
});
