import { test } from "node:test";
import assert from "node:assert/strict";
import { coincide, subDeParcela, pideBuscador, ultimaDe, seDeshace, deshecha, DESHACER_MS, ranchosEnUso, esLaNave } from "./facilidad.js";

test("buscar_no_pide_acentos_ni_orden_ni_la_palabra_completa", () => {
  assert.ok(coincide("san fel 2", "San Felipe 2"));
  assert.ok(coincide("2 felipe", "San Felipe 2"));
  assert.ok(coincide("guero", "Güero", "Rancho"));
  assert.ok(coincide("", "lo que sea"), "sin escribir nada sale todo");
  assert.ok(!coincide("felipe 3", "San Felipe 2"));
  assert.ok(coincide("jose ajo", "Don José", "Ajo"), "busca también en lo que va debajo del nombre");
});

test("de_una_parcela_solo_se_dice_lo_que_se_sabe", () => {
  const ranchos = [{ id: "r1", nombre: "San Felipe" }, { id: "r2", nombre: "Canal" }];
  assert.equal(subDeParcela({ nombre: "San Felipe 1", ranchoId: "r1" }, ranchos), "San Felipe");
  assert.equal(subDeParcela({ nombre: "SF1", ranchoId: "r1", cultivo: "Ajo", hectareas: 5 }, ranchos), "San Felipe · Ajo · 5 ha");
  assert.equal(subDeParcela({ nombre: "Canal", ranchoId: "r2" }, ranchos), "", "un rancho de una sola parcela no repite su nombre");
  assert.equal(subDeParcela({ nombre: "X", hectareas: 0 }, ranchos), "");
  assert.ok(!subDeParcela({ nombre: "X" }, ranchos).includes("undefined"));
});

test("el_buscador_sale_cuando_la_lista_ya_no_cabe_en_una_pantalla", () => {
  assert.equal(pideBuscador(Array(8).fill(0)), false);
  assert.equal(pideBuscador(Array(9).fill(0)), true);
  assert.equal(pideBuscador(null), false);
});

test("igual_que_la_ultima_vez_es_lo_ultimo_de_esa_persona_no_de_otra_ni_lo_cancelado", () => {
  const parcelas = [{ id: "p1", nombre: "San Felipe 1" }, { id: "p2", nombre: "San Felipe 2" }];
  const acts = [
    { id: "a1", fecha: "2026-11-25", parcelaId: "p1", tipo: "Riego", registradoPor: { id: "ana" } },
    { id: "a2", fecha: "2026-11-27", parcelaId: "p2", tipo: "Deshierbe", registradoPor: { id: "ana" } },
    { id: "a3", fecha: "2026-11-28", parcelaId: "p1", tipo: "Siembra", registradoPor: { id: "ana" }, cancelado: { motivo: "error" } },
    { id: "a4", fecha: "2026-11-28", parcelaId: "p1", tipo: "Cosecha", registradoPor: { id: "beto" } },
    { id: "a5", fecha: "2026-11-28", parcelaId: "p-ya-no-esta", tipo: "Riego", registradoPor: { id: "carla" } },
  ];
  assert.deepEqual(ultimaDe(acts, parcelas, "ana"), { parcelaId: "p2", parcela: "San Felipe 2", tipo: "Deshierbe", fecha: "2026-11-27" });
  assert.equal(ultimaDe(acts, parcelas, "carla"), null, "una parcela que ya no existe no se ofrece");
  assert.equal(ultimaDe(acts, parcelas, "nadie"), null);
  assert.equal(ultimaDe(acts, parcelas, ""), null);
});

test("el_renglon_de_una_parcela_sin_cultivo_no_deja_la_raya_colgando", async () => {
  const { rotuloDeParcela } = await import("./facilidad.js");
  const ranchos = [{ id: "r1", nombre: "SAN INVENTADO" }];
  assert.equal(rotuloDeParcela({ nombre: "EL CANAL" }, ranchos), "EL CANAL");
  assert.equal(rotuloDeParcela({ nombre: "SAN INVENTADO 1", ranchoId: "r1" }, ranchos), "SAN INVENTADO 1 — SAN INVENTADO");
  assert.equal(rotuloDeParcela({ nombre: "LA 3", ranchoId: "r1", cultivo: "Ajo", hectareas: 5 }, ranchos), "LA 3 — SAN INVENTADO · Ajo · 5 ha");
});

test("lo_recien_capturado_se_deshace_cinco_minutos_solo_por_quien_lo_capturo_y_si_no_movio_nada_mas", () => {
  const a = { id: "a1", parcelaId: "p1", tipo: "Deshierbe", insumos: [], registradoPor: { id: "t1" } };
  const base = { ahora: 1_000_000, capturadaEn: 1_000_000 - 60_000, capturadaPor: "t1", sesionId: "t1", rol: "trabajador" };
  assert.equal(seDeshace(a, base), true);
  assert.equal(seDeshace(a, { ...base, capturadaEn: base.ahora - DESHACER_MS - 1 }), false);   // ya pasaron los cinco minutos
  assert.equal(seDeshace(a, { ...base, sesionId: "t2" }), false);                              // no la capturó esta persona
  assert.equal(seDeshace(a, { ...base, rol: "agronomo" }), false);                              // la base no le deja corregir
  assert.equal(seDeshace({ ...a, insumos: [{ id: "i1", cantidad: 2 }] }, base), false);        // movió el almacén
  assert.equal(seDeshace({ ...a, maquinariaId: "m1" }, base), false);
  assert.equal(seDeshace({ ...a, cosecha: { cantidad: 10 } }, base), false);
  assert.equal(seDeshace({ ...a, estado: "rechazado" }, base), false);
  const d = deshecha(a, { quien: { id: "t1", nombre: "Ana Inventada" }, ahora: base.ahora, capturadaEn: base.capturadaEn });
  assert.equal(d.estado, "rechazado"); assert.equal(d.deshecha, true); assert.match(d.motivoRechazo, /a los 1 min/);
  assert.equal(d.parcelaId, "p1");                                                             // no se borra nada
});

// Lo que ya no se usa (Migue, 22 dic: parcelas que ya no se rentan, gente que ya no está).
test("lo_que_ya_no_se_usa_sale_de_las_listas_y_no_se_borra_y_puede_regresar", async () => {
  const { enUso, dejarDeUsar, volverAUsar } = await import("./facilidad.js");
  const p = { id: "p1", nombre: "PARCELA DE PRUEBA", hectareas: 4 };
  const r = dejarDeUsar(p, { motivo: " Ya no nos la rentan ", quien: { nombre: "ADMIN" }, hoy: "2026-12-22" });
  assert.equal(r.ok, true); assert.equal(r.registro.activo, false); assert.equal(r.registro.hectareas, 4, "no pierde nada de lo que decía");
  assert.deepEqual(r.registro.fuera, { desde: "2026-12-22", motivo: "Ya no nos la rentan", por: "ADMIN" });
  assert.deepEqual(enUso([p, r.registro, null, { id: "p2", activo: true }]).map(x => x.id), ["p1", "p2"]);
  const v = volverAUsar(r.registro, { quien: { nombre: "ADMIN" }, hoy: "2027-03-01" });
  assert.equal(v.registro.activo, true); assert.equal(v.registro.fuera, undefined);
  assert.equal(v.registro.fueraAntes[0].hasta, "2027-03-01", "queda dicho que estuvo fuera");
});

test("un_rancho_del_que_ya_no_se_trabaja_ninguna_parcela_no_se_ofrece_al_checar", () => {
  const ranchos = [{ id: "r1" }, { id: "r2" }, { id: "nuevo" }, { id: "r3", activo: false }], parcelas = [{ id: "a", ranchoId: "r1" }, { id: "b", ranchoId: "r1", activo: false }, { id: "c", ranchoId: "r2", activo: false }, { id: "d", ranchoId: "r3" }];
  assert.deepEqual(ranchosEnUso(ranchos, parcelas).map(r => r.id), ["r1", "nuevo"], "el que todavía no tiene parcelas sí se ofrece"); assert.deepEqual(ranchosEnUso(undefined, undefined), []);
  assert.deepEqual([{ id: "n", nombre: "Nave Agroselectos" }, { id: "r1", nombre: "La Nave" }, { id: "x", nombre: "Naveta" }].map(r => esLaNave(r, parcelas)), [true, false, false], "la nave dada de alta como rancho no sale dos veces; si tiene parcelas es otra cosa");
});
