import { test } from "node:test";
import assert from "node:assert/strict";
import { loQuePaso, cabezaDeParcela, cuantosPorClase, textoDeNota } from "./laParcela.js";

const P = { id: "pa1763500000000ab12cd3", nombre: "PARCELA INVENTADA", ranchoId: "ra1", hectareas: "4.5" };
const evt = (id, tipo, fecha, datos) => ({ id, tipo, fecha, cuando: fecha + "T10:00:00Z", datos, _validacion: "autorizado" });

test("la_pagina_de_la_parcela_junta_trabajo_aplicaciones_riegos_revisiones_y_notas_lo_mas_nuevo_primero", () => {
  const linea = loQuePaso({
    parcelaId: P.id, parcelas: [P],
    actividades: [
      { id: "a1", parcelaId: P.id, fecha: "2026-12-10", tipo: "Deshierbe", costoTotal: 300, _deRaya: { cuenta: { personas: 1 } } },
      { id: "a2", parcelaId: P.id, fecha: "2026-12-10", tipo: "Deshierbe", costoTotal: 300, _deRaya: { cuenta: { personas: 1 } } },
      { id: "a3", parcelaId: "otra", fecha: "2026-12-11", tipo: "Riego", costoTotal: 100 },
      { id: "a4", parcelaId: P.id, fecha: "2026-12-12", tipo: "Barbecho", costoTotal: 50, cancelado: true },
    ],
    aplicaciones: [{ id: "ap1", parcelaId: P.id, fecha: "2026-12-11", tipo: "Fungicida", productos: [{ nombre: "PRODUCTO INVENTADO" }] },
                   { id: "ap2", parcelaId: P.id, fecha: "2026-12-12", tipo: "Fungicida", cancelado: true }],
    bitacora: [{ id: "b1", parcelaId: P.id, fecha: "2026-12-09", tipo: "Plaga", texto: "Se ve trips en la orilla" }],
    eventos: [],
  });
  assert.deepEqual(linea.map(x => [x.fecha, x.clase]), [["2026-12-11", "aplicacion"], ["2026-12-10", "actividad"], ["2026-12-09", "nota"]]);
  assert.equal(linea[1].detalle, "2 personas", "un día de trabajo de varias personas es un solo renglón");
  assert.equal(linea[1].costo, 600);
  assert.equal(linea[0].detalle, "PRODUCTO INVENTADO");
  assert.deepEqual(cuantosPorClase(linea), { actividad: 1, aplicacion: 1, riego: 0, revision: 0, nota: 1 });
});

test("la_cabeza_de_la_parcela_dice_el_cultivo_de_hoy_y_de_donde_salio", () => {
  const s = { id: "s1", parcelaId: P.id, cultivoNombre: "Ajo", fechaSiembra: "2026-10-01", estado: "activa" };
  const c = cabezaDeParcela({ parcela: P, ranchos: [{ id: "ra1", nombre: "RANCHO INVENTADO" }], siembras: [s], hoy: "2026-12-17" });
  assert.equal(c.cultivo, "Ajo"); assert.equal(c.deDonde, "calendario"); assert.equal(c.dias, 77); assert.equal(c.hectareas, 4.5); assert.equal(c.rancho, "RANCHO INVENTADO");
  const sin = cabezaDeParcela({ parcela: { ...P, hectareas: 0, cultivo: "" }, siembras: [], hoy: "2026-12-17" });
  assert.equal(sin.cultivo, null, "lo que no se sabe no se inventa"); assert.equal(sin.deDonde, "nadie"); assert.equal(sin.hectareas, null);
  assert.equal(cabezaDeParcela({ parcela: { ...P, cultivo: "Maíz" }, siembras: [], hoy: "2026-12-17" }).deDonde, "anotado");
});

test("la_pagina_de_la_parcela_no_toca_dinero_ni_escribe_nada", async () => {
  const { readFileSync } = await import("node:fs");
  const t = readFileSync(new URL("./laParcela.js", import.meta.url), "utf8");
  assert.ok(!/\badd\(|\bupd\(|setData|pago_personal|egresos/.test(t));
});

test("una_revision_de_rutina_sale_con_lo_que_se_vio", () => {
  const vis = evt("vi1", "visita_campo", "2026-12-15", { parcelaId: P.id, clase: "rutina", puntos: [{ n: 1 }] });
  const mue = evt("mu1", "muestra_campo", "2026-12-15", { visitaId: "vi1", punto: 1, vio: ["plaga"] });
  const linea = loQuePaso({ parcelaId: P.id, parcelas: [P], eventos: [vis, mue] });
  assert.equal(linea.length, 1); assert.equal(linea[0].clase, "revision"); assert.match(linea[0].detalle, /agrónomo/);
});

test("una_nota_dicha_al_asistente_se_lee_en_la_parcela_y_no_sale_en_blanco", () => {
  // El asistente la guarda en `nota`; la que se escribe en la parcela, en `texto`.
  const l = loQuePaso({ parcelaId: "p1", bitacora: [{ id: "b1", parcelaId: "p1", fecha: "2026-12-01", nota: "Se vio plaga en la orilla" }, { id: "b2", parcelaId: "p1", fecha: "2026-12-02", texto: "Se regó de más" }] });
  assert.deepEqual(l.map(x => x.detalle), ["Se regó de más", "Se vio plaga en la orilla"]); assert.equal(textoDeNota(null), "");
});
