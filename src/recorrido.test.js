// El recorrido de parcelas: en qué orden ir y qué le falta a cada una. Nada se guarda: sale de lo que ya está.
import { test } from "node:test";
import assert from "node:assert/strict";
import { listaDelRecorrido, siguienteDelRecorrido, resumenDelRecorrido, faltaDe, dondeEsta } from "./recorrido.js";
import { limitesDe, guardarLimite } from "./mapa.js";

const R = [{ id: "r1", nombre: "San Felipe" }, { id: "r2", nombre: "Ranchos 50s" }];
const P = [
  { id: "p10", nombre: "SF 10", ranchoId: "r1", hectareas: 0, cultivo: "", lat: 22.902, lng: -102.69 },
  { id: "p2", nombre: "SF 2", ranchoId: "r1", hectareas: 6, cultivo: "Ajo", lat: 22.9, lng: -102.69, foto: "archivo:a.jpg" },
  { id: "p3", nombre: "SF 3", ranchoId: "r1", hectareas: 4, cultivo: "", lat: 22.95, lng: -102.69 },
  { id: "p4", nombre: "RA 51", ranchoId: "r2", hectareas: 0, cultivo: "Maíz" },
  { id: "px", nombre: "Vieja", ranchoId: "r1", baja: true },
];
const sello = { quien: { id: "u1", nombre: "Luis", rol: "admin" }, cuando: "2026-12-08T15:00:00Z", fecha: "2026-12-08", azar: 0.4 };
const anillo = [[22.8995, -102.6905], [22.8995, -102.6895], [22.9005, -102.6895], [22.9005, -102.6905]];
const limites = limitesDe([guardarLimite({ de: { tipo: "parcela", id: "p2" }, anillo, fuente: "varita", parcelas: P, ranchos: R, ...sello }).evento]);

test("a_cada_parcela_le_falta_lo_que_de_verdad_le_falta", () => {
  assert.deepEqual(faltaDe(P[0], { limites }).falta, ["límite", "hectáreas", "cultivo"]);
  assert.deepEqual(faltaDe(P[1], { limites }), { falta: [], sinFoto: false }, "con límite, hectáreas, cultivo y foto está completa");
  assert.deepEqual(faltaDe(P[2], { limites, siembras: [{ parcelaId: "p3" }] }).falta, ["límite"], "con un ciclo en el Calendario no le falta cultivo");
  assert.deepEqual(faltaDe(P[2], { limites, siembras: [{ parcelaId: "p3", cancelado: true }] }).falta, ["límite", "cultivo"], "un ciclo cancelado no cuenta");
});

test("la_lista_va_por_rancho_y_nombre_y_las_que_no_se_sabe_donde_estan_al_final", () => {
  const l = listaDelRecorrido({ parcelas: P, ranchos: R, limites });
  assert.deepEqual(l.map(x => x.id), ["p2", "p3", "p10", "p4"], "SF 2 antes que SF 10; la dada de baja no va; RA 51 sin lugar al final");
  assert.equal(l[0].donde.de, "limite"); assert.equal(l[1].donde.de, "punto"); assert.equal(l[3].donde, null);
  assert.deepEqual(listaDelRecorrido({ parcelas: P, ranchos: R, limites, rancho: "r2" }).map(x => x.id), ["p4"]);
});

test("con_donde_estas_va_de_la_mas_cercana_a_la_siguiente_mas_cercana", () => {
  const l = listaDelRecorrido({ parcelas: P, ranchos: R, limites, desde: { lat: 22.951, lng: -102.69 } });
  assert.deepEqual(l.map(x => x.id), ["p3", "p10", "p2", "p4"]);
});

test("la_siguiente_es_la_primera_despues_a_la_que_le_falta_algo_y_no_se_salto", () => {
  const l = listaDelRecorrido({ parcelas: P, ranchos: R, limites });
  assert.equal(siguienteDelRecorrido(l), "p3", "la completa (SF 2) no se visita");
  assert.equal(siguienteDelRecorrido(l, "p3"), "p10");
  assert.equal(siguienteDelRecorrido(l, "p4"), "p3", "da la vuelta");
  assert.equal(siguienteDelRecorrido(l, "p3", ["p10"]), "p4", "la saltada no vuelve en esta vuelta");
  assert.equal(siguienteDelRecorrido(l, "p3", ["p10", "p4"]), null, "si sólo queda la actual, no hay siguiente");
});

test("el_resumen_cuenta_lo_que_falta_sin_contar_la_foto_como_pendiente", () => {
  const r = resumenDelRecorrido(listaDelRecorrido({ parcelas: P, ranchos: R, limites }));
  assert.deepEqual(r, { total: 4, completas: 1, porFalta: { "límite": 3, "hectáreas": 2, "cultivo": 2 }, sinFoto: 3, sinLugar: 1 });
});

test("un_punto_en_cero_no_es_un_lugar", () => {
  assert.equal(dondeEsta({ id: "z", lat: 0, lng: 0 }, new Map()), null);
  assert.equal(dondeEsta({ id: "z", lat: "", lng: "" }, new Map()), null);
});
