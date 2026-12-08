import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { queMarcar, estadoDeMensaje, unirLectura } from "./lecturas.js";

const YO = { id: "u-luis", nombre: "LUIS INVENTADO" };
const M = (id, de, cuando) => ({ id, de: { id: de }, cuando, texto: "…" });
const DIRECTA = { id: "ev-conv-d", clase: "directa", miembros: [{ tipo: "persona", id: "u-luis", nombre: "LUIS INVENTADO" }, { tipo: "persona", id: "u-migue", nombre: "MIGUE INVENTADO" }] };
const GRUPO = { id: "ev-conv-g", clase: "grupo", miembros: [{ tipo: "persona", id: "u-luis", nombre: "LUIS INVENTADO" }, { tipo: "persona", id: "u-migue", nombre: "MIGUE INVENTADO" }, { tipo: "persona", id: "u-fito", nombre: "FITO INVENTADO" }, { tipo: "persona", id: "u-ana", nombre: "ANA INVENTADA" }] };
const L = (miembro, nombre, recibido, leido) => ({ conversacion: "x", miembro, nombre, recibido, leido });

test("bajar_un_mensaje_lo_marca_recibido_y_solo_abrir_la_conversacion_lo_marca_leido", () => {
  const ms = [M("m1", "u-migue", "2026-12-08T10:00:00Z"), M("m2", "u-luis", "2026-12-08T10:05:00Z"), M("m3", "u-migue", "2026-12-08T10:10:00Z")];
  assert.deepEqual(queMarcar({ mensajes: ms, yo: YO }), { recibido: "2026-12-08T10:10:00Z", leido: "" });
  assert.deepEqual(queMarcar({ mensajes: ms, yo: YO, abierta: true }), { recibido: "2026-12-08T10:10:00Z", leido: "2026-12-08T10:10:00Z" });
  assert.equal(queMarcar({ previa: { recibido: "2026-12-08T10:10:00Z", leido: "2026-12-08T10:10:00Z" }, mensajes: ms, yo: YO, abierta: true }), null, "si no cambió nada no se manda nada");
  assert.equal(queMarcar({ mensajes: [M("m2", "u-luis", "2026-12-08T10:05:00Z")], yo: YO, abierta: true }), null, "mis propios mensajes no los «recibo»");
  assert.equal(queMarcar({ mensajes: [{ ...M("a1", "agrogestion", "2026-12-08T10:05:00Z"), delAsistente: true }], yo: YO, abierta: true }), null, "lo que contesta AgroGestión no lleva palomitas");
});

test("entre_dos_personas_enviado_recibido_y_leido", () => {
  const m = M("m2", "u-luis", "2026-12-08T10:05:00Z");
  assert.equal(estadoDeMensaje(m, { lecturas: [], conversacion: DIRECTA, yo: YO }).estado, "enviado");
  assert.equal(estadoDeMensaje(m, { lecturas: [L("u-migue", "MIGUE INVENTADO", "2026-12-08T09:00:00Z", "")], conversacion: DIRECTA, yo: YO }).estado, "enviado", "recibió hasta ANTES de mi mensaje: éste todavía no");
  const r = estadoDeMensaje(m, { lecturas: [L("u-migue", "MIGUE INVENTADO", "2026-12-08T10:05:00Z", "2026-12-08T09:00:00Z")], conversacion: DIRECTA, yo: YO });
  assert.deepEqual([r.estado, r.palomitas, r.enColor, r.dice], ["recibido", 2, false, "Recibido"]);
  const l = estadoDeMensaje(m, { lecturas: [L("u-migue", "MIGUE INVENTADO", "2026-12-08T10:06:00Z", "2026-12-08T10:06:00Z")], conversacion: DIRECTA, yo: YO });
  assert.deepEqual([l.estado, l.enColor, l.dice], ["leido", true, "Leído"]);
});

test("en_un_grupo_se_dice_cuantos_van_y_quien_falta_y_solo_es_leido_cuando_leyeron_todos", () => {
  const m = M("m9", "u-luis", "2026-12-08T10:05:00Z");
  const e = estadoDeMensaje(m, { conversacion: GRUPO, yo: YO, lecturas: [L("u-migue", "MIGUE INVENTADO", "2026-12-08T10:06:00Z", "2026-12-08T10:06:00Z"), L("u-fito", "FITO INVENTADO", "2026-12-08T10:06:00Z", "")] });
  assert.equal(e.estado, "enviado", "no todos lo han recibido: no lleva doble palomita completa");
  assert.equal(e.dice, "Leído por 1 de 3");
  assert.deepEqual([e.leyeron, e.recibieron, e.faltan], [["MIGUE INVENTADO"], ["FITO INVENTADO"], ["ANA INVENTADA"]]);
  const todosRecibieron = estadoDeMensaje(m, { conversacion: GRUPO, yo: YO, lecturas: ["u-migue", "u-fito", "u-ana"].map(u => L(u, u, "2026-12-08T10:06:00Z", u === "u-migue" ? "2026-12-08T10:06:00Z" : "")) });
  assert.deepEqual([todosRecibieron.estado, todosRecibieron.dice], ["recibido", "Leído por 1 de 3"]);
  const todosLeyeron = estadoDeMensaje(m, { conversacion: GRUPO, yo: YO, lecturas: ["u-migue", "u-fito", "u-ana"].map(u => L(u, u, "2026-12-08T10:06:00Z", "2026-12-08T10:06:00Z")) });
  assert.deepEqual([todosLeyeron.estado, todosLeyeron.enColor], ["leido", true]);
});

test("en_la_general_o_con_un_puesto_completo_no_se_inventa_de_cuantos", () => {
  const m = M("m9", "u-luis", "2026-12-08T10:05:00Z");
  const e = estadoDeMensaje(m, { conversacion: { id: "general", miembros: [] }, yo: YO, lecturas: [L("u-migue", "MIGUE INVENTADO", "2026-12-08T10:06:00Z", "2026-12-08T10:06:00Z"), L("u-fito", "FITO INVENTADO", "2026-12-08T10:06:00Z", ""), L("u-luis", "LUIS INVENTADO", "2026-12-08T10:06:00Z", "2026-12-08T10:06:00Z")] });
  assert.equal(e.dice, "Leído por 1", "sin «de cuántos»: no se sabe cuánta gente tiene mensajería abierta");
  assert.equal(e.enColor, false, "y nunca se pinta como leído por todos");
  assert.deepEqual(e.leyeron, ["MIGUE INVENTADO"], "mi propia marca no cuenta");
});

test("dos_marcas_de_la_misma_persona_se_juntan_y_ninguna_regresa", () => {
  const u = unirLectura(L("u-migue", "MIGUE", "2026-12-08T10:10:00Z", "2026-12-08T09:00:00Z"), L("u-migue", "", "2026-12-08T10:00:00Z", "2026-12-08T10:20:00Z"));
  assert.deepEqual([u.recibido, u.leido, u.nombre], ["2026-12-08T10:20:00Z", "2026-12-08T10:20:00Z", "MIGUE"], "lo leído también está recibido");
});

test("ningun_modulo_de_dinero_ni_de_asistencia_lee_las_palomitas", () => {
  for (const f of readdirSync(new URL("./", import.meta.url)).filter(x => /^(pagos|cierres|cierreMes|resultado|calculos|cuadrillas|checador|prestaciones|bajas|jornada)\.js$/.test(x)))
    assert.ok(!/lecturas(Red)?\.js/.test(readFileSync(new URL(`./${f}`, import.meta.url), "utf8")), f);
});
