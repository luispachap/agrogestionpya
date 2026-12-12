import { test } from "node:test";
import assert from "node:assert/strict";
import { periodosDelInicio, periodoDe } from "./periodos.js";

test("cada_boton_del_inicio_dice_de_que_fecha_a_que_fecha_es_su_cifra", () => {
  const p = Object.fromEntries(periodosDelInicio("2026-12-12").map(x => [x.id, [x.desde, x.hasta]]));   // sábado
  assert.deepEqual(p, { semana: ["2026-12-07", "2026-12-12"], semana_pasada: ["2026-11-30", "2026-12-06"], mes: ["2026-12-01", "2026-12-12"], mes_pasado: ["2026-11-01", "2026-11-30"],
    "3meses": ["2026-10-01", "2026-12-12"], anio: ["2026-01-01", "2026-12-12"], anio_pasado: ["2025-01-01", "2025-12-31"], todo: ["", ""] });
  assert.deepEqual(periodosDelInicio("2027-01-04").filter(x => ["semana", "mes_pasado", "3meses"].includes(x.id)).map(x => [x.desde, x.hasta]), [["2027-01-04", "2027-01-04"], ["2026-12-01", "2026-12-31"], ["2026-11-01", "2027-01-04"]], "un lunes y con cambio de año");
  assert.equal(periodoDe("no_existe", "2026-12-12").id, "todo");
});
