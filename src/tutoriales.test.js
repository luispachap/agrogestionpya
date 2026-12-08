import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TUTORIALES, queEnsenar, marcarVisto, apagarTutoriales, juntarVistos, opinar, yaOpino, opinionesDe, INTERRUPTORES } from "./tutoriales.js";
import { FUNCIONES } from "./menu.js";
import { AJUSTES } from "./cuadrillas.js";

const Q = { id: "u1", nombre: "ANA INVENTADA" };

test("la_primera_vez_sale_el_tutorial_completo_y_ya_visto_no_vuelve_a_salir", () => {
  assert.equal(queEnsenar({}, "salidas", "admin").tipo, "completo");
  const p = marcarVisto({}, "salidas");
  assert.equal(queEnsenar(p, "salidas", "admin"), null);
});

test("si_el_proceso_cambio_sale_solo_la_novedad", () => {
  const q = queEnsenar({ vistos: { aplicaciones: 1 } }, "aplicaciones", "agronomo");
  assert.equal(q.tipo, "novedad");
  assert.equal(q.novedades.length, 1);
  assert.match(q.novedades[0].dice, /Antes de aplicar/);
});

test("apagado_no_sale_ninguno_y_se_puede_volver_a_prender", () => {
  const p = apagarTutoriales({}, true);
  assert.equal(queEnsenar(p, "salidas", "admin"), null);
  assert.equal(queEnsenar(apagarTutoriales(p, false), "salidas", "admin").tipo, "completo");
});

test("cada_perfil_ve_solo_lo_suyo", () => {
  assert.equal(queEnsenar({}, "nomina", "encargado"), null);
  assert.equal(queEnsenar({}, "nomina", "admin").tipo, "completo");
});

test("lo_visto_en_dos_aparatos_se_junta_con_la_version_mas_alta", () => {
  assert.deepEqual(juntarVistos({ aplicaciones: 1, salidas: 1 }, { aplicaciones: 2 }), { aplicaciones: 2, salidas: 1 });
});

test("la_opinion_es_un_evento_por_persona_y_version_y_se_junta", () => {
  const a = opinar({ pantalla: "aplicaciones", dice: "estorbo", porque: "tarda en cargar", quien: Q, cuando: "2026-12-08T10:00:00Z", fecha: "2026-12-08", azar: 0.1 });
  assert.equal(a.ok, true);
  assert.equal(a.evento.datos.version, TUTORIALES.aplicaciones.version);
  const b = opinar({ pantalla: "aplicaciones", dice: "ayudo", quien: { id: "u2", nombre: "BETO" }, cuando: "2026-12-08T11:00:00Z", fecha: "2026-12-08", azar: 0.2 });
  const r = opinionesDe([a.evento, b.evento]);
  assert.equal(r[0].estorbo, 1); assert.equal(r[0].ayudo, 1);
  assert.equal(r[0].porques[0].porque, "tarda en cargar");
  assert.equal(yaOpino([a.evento], "aplicaciones", "u1"), true);
  assert.equal(opinar({ pantalla: "aplicaciones", dice: "maso", quien: Q, cuando: "2026-12-08T10:00:00Z", fecha: "2026-12-08" }).ok, false);
});

test("cada_tutorial_es_de_una_pantalla_que_existe_y_su_texto_no_dice_palabras_de_otro_lado", () => {
  for (const [id, t] of Object.entries(TUTORIALES)) {
    assert.ok(FUNCIONES[id], `${id} no es una pantalla`);
    assert.ok(t.pasos.length >= 2 && t.pasos.length <= 5, `${id}: de 2 a 5 pasos`);
    for (const v of Object.keys(t.cambios || {})) assert.ok(Number(v) <= t.version, `${id}: una novedad de una versión que no existe`);
    const todo = JSON.stringify(t).toLowerCase();
    for (const prohibida of ["jornal", "jornalero", "faena", "devengado", "provisión"]) assert.ok(!todo.includes(prohibida), `${id} dice «${prohibida}»`);
  }
});

test("cada_interruptor_es_una_regla_que_existe", () => {
  for (const [id, x] of Object.entries(INTERRUPTORES)) {
    assert.ok(TUTORIALES[id], id);
    assert.ok(AJUSTES[x.regla], `falta la regla ${x.regla}`);
  }
});

test("las_pantallas_con_tutorial_lo_enseñan", () => {
  const app = ["App.jsx", "piezas.jsx"].map(f => readFileSync(new URL(`./${f}`, import.meta.url), "utf8")).join("\n");
  assert.ok(/<TutorialDePantalla /.test(app), "la app pinta el tutorial");
});

test("toda_pantalla_del_menu_tiene_su_como_se_hace", () => {
  const sin = Object.keys(FUNCIONES).filter(k => !TUTORIALES[k]);
  assert.deepEqual(sin, [], "una pantalla nueva se da de alta en tutoriales.js con sus pasos");
  for (const [id, t] of Object.entries(TUTORIALES)) {
    assert.ok(t.pasos.length >= 3 && t.pasos.length <= 4, `${id}: tres o cuatro pasos`);
    for (const p of t.pasos) assert.ok(p.titulo && p.texto && p.texto.length <= 260, `${id}: paso corto y con texto`);
  }
});

test("los_tutoriales_hablan_como_en_el_rancho", () => {
  const todo = JSON.stringify(TUTORIALES).toLowerCase();
  for (const mala of ["jornal", "faena", "devengado", "provisión", " labor"]) assert.ok(!todo.includes(mala), `sobra «${mala}»`);
});

test("en_una_captura_por_pasos_el_tutorial_se_ofrece_y_no_empuja_la_pantalla", () => {
  for (const id of ["registrar-actividad", "registro-masivo", "compras-insumos"]) assert.equal(queEnsenar({}, id, "admin").compacto, true, id);
  assert.ok(!queEnsenar({}, "riego", "admin").compacto);
});

test("las_imagenes_de_los_pasos_existen_y_ninguna_sobra", async () => {
  const { FOTOS_DE_TUTORIAL } = await import("./tutorialesFotos.js");
  const { existsSync, readdirSync } = await import("node:fs");
  const dir = new URL("../public/tutoriales/", import.meta.url);
  let n = 0;
  for (const [pantalla, fotos] of Object.entries(FOTOS_DE_TUTORIAL)) {
    assert.ok(TUTORIALES[pantalla], `${pantalla} no tiene tutorial`);
    assert.equal(fotos.length, TUTORIALES[pantalla].pasos.length, `${pantalla}: una casilla por paso (vuelve a correr pruebas/tutoriales_fotos.py)`);
    for (const f of fotos) if (f) { n++; assert.ok(existsSync(new URL(f.split("?")[0].replace("/tutoriales/", ""), dir)), f); }
  }
  assert.equal(readdirSync(dir).filter(x => x.endsWith(".jpg")).length, n, "no hay imágenes sueltas que nadie enseña");
});
