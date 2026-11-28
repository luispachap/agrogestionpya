import { test } from "node:test";
import assert from "node:assert/strict";
import { limpiar, rastroDe, huellaDe, fichaDeFallo, anotar, porMandar, renglonDe, marcarMandados, resumenDeFallos, TOPE_EN_EL_APARATO } from "./fallos.js";

test("la_ficha_de_un_fallo_no_lleva_correos_llaves_ni_el_renglon_que_no_subio", () => {
  const sucio = 'new row for relation "egresos" violates check constraint. Failing row contains (eg1763500000000ab, {"monto": 28000, "concepto": "Diésel de Juan"}, 2026-11-28)';
  const t = limpiar(sucio);
  assert.ok(!t.includes("28000") && !t.includes("Juan") && t.includes("Failing row contains (…)"), t);
  assert.equal(limpiar("duplicate key: Key (id)=(tr-juan-perez) already exists"), "duplicate key: Key (id)=(…) already exists");
  assert.equal(limpiar("no entró persona@correo.mx con sb_secret_abc123XYZ"), "no entró ‹correo› con ‹llave›");
  assert.equal(limpiar("el teléfono 4931234567 no"), "el teléfono # no");
  assert.ok(limpiar("x".repeat(900)).length <= 400);
});

test("el_rastro_no_lleva_la_direccion_del_sitio_y_se_corta", () => {
  const pila = "TypeError: x is not a function\n    at Pagos (https://app.agroselectos.com/assets/index-AbC123.js?v=2:120:33)\n" + Array.from({ length: 30 }, (_, i) => `    at f${i} (https://app.agroselectos.com/assets/index-AbC123.js:${i}:1)`).join("\n");
  const r = rastroDe(pila);
  assert.ok(!r.includes("https://") && r.includes("assets/index-AbC123.js:120:33"), r);
  assert.equal(r.split("\n").length, 8);
});

test("el_mismo_fallo_da_la_misma_huella_aunque_cambien_los_numeros_y_el_renglon", () => {
  const e1 = Object.assign(new Error("No se pudo leer 1763500000001"), { stack: "Error\n    at Pagos (https://x.com/assets/index-AAAAAA11.js:10:5)" });
  const e2 = Object.assign(new Error("No se pudo leer 1763599999999"), { stack: "Error\n    at Pagos (https://x.com/assets/index-BBBBBB22.js:44:9)" });
  const a = fichaDeFallo({ clase: "codigo", error: e1 }), b = fichaDeFallo({ clase: "codigo", error: e2 });
  assert.equal(a.huella, b.huella);
  assert.notEqual(a.huella, fichaDeFallo({ clase: "pantalla", error: e1 }).huella, "otra clase es otro fallo");
  assert.notEqual(huellaDe("a", "b"), huellaDe("ab", ""));
});

test("un_rechazo_de_la_base_dice_su_codigo_y_la_tabla_pero_no_lo_capturado", () => {
  const f = fichaDeFallo({ clase: "base", error: { code: "42501", message: 'new row violates row-level security policy for table "externos"' }, donde: "externos · guardar", pagina: "mis", perfil: "encargado", version: "index-Ab12" });
  assert.equal(f.clase, "base");
  assert.ok(f.mensaje.startsWith("[42501] ") && f.donde === "externos · guardar" && f.pagina === "mis" && f.perfil === "encargado");
  assert.deepEqual(Object.keys(f).sort(), ["aparato", "clase", "cuando", "donde", "huella", "mandadas", "mensaje", "pagina", "perfil", "pila", "veces", "version"]);
});

test("una_clase_desconocida_no_truena_y_un_texto_suelto_tambien_es_fallo", () => {
  const f = fichaDeFallo({ clase: "inventada", error: "se cayó" });
  assert.equal(f.clase, "codigo"); assert.equal(f.mensaje, "se cayó");
  assert.equal(fichaDeFallo({ clase: "promesa", error: null }).mensaje, "(sin mensaje)");
});

test("el_mismo_fallo_cien_veces_es_un_renglon_con_cien_veces_y_no_cien_renglones", () => {
  let l = [];
  for (let i = 0; i < 100; i++) l = anotar(l, fichaDeFallo({ clase: "codigo", error: new Error("igual"), version: "v1", cuando: `2026-11-28T10:00:${String(i % 60).padStart(2, "0")}Z` }));
  assert.equal(l.length, 1); assert.equal(l[0].veces, 100);
  l = anotar(l, fichaDeFallo({ clase: "codigo", error: new Error("igual"), version: "v2" }));
  assert.equal(l.length, 2, "en otra versión es otro renglón: así se ve si el arreglo sirvió");
});

test("solo_se_mandan_las_veces_nuevas_y_lo_mandado_no_se_vuelve_a_mandar", () => {
  let l = [];
  const f = () => fichaDeFallo({ clase: "codigo", error: new Error("uno"), version: "v1" });
  l = anotar(anotar(l, f()), f());
  assert.equal(porMandar(l).length, 1); assert.equal(renglonDe(porMandar(l)[0], "id1").veces, 2);
  l = marcarMandados(l, new Set(porMandar(l).map(x => x.huella + "|" + x.version)));
  assert.equal(porMandar(l).length, 0);
  l = anotar(l, f());
  assert.equal(renglonDe(porMandar(l)[0], "id2").veces, 1, "sólo la vez nueva");
});

test("el_telefono_no_se_llena_de_fallos_y_lo_que_nadie_ha_visto_se_queda", () => {
  let l = [];
  for (let i = 0; i < TOPE_EN_EL_APARATO; i++) l = anotar(l, fichaDeFallo({ clase: "codigo", error: new Error("fallo " + "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"[i]), version: "v1" }));
  l = l.map((f, i) => (i < 5 ? { ...f, mandadas: f.veces } : f));
  l = anotar(l, fichaDeFallo({ clase: "codigo", error: new Error("el nuevo"), version: "v1" }));
  assert.equal(l.length, TOPE_EN_EL_APARATO);
  assert.ok(l.some(f => f.mensaje === "el nuevo"));
  assert.equal(l.filter(f => (f.mandadas || 0) >= f.veces).length, 4, "salió una de las ya mandadas, no una sin mandar");
});

test("el_resumen_junta_por_fallo_y_dice_cuantas_veces_en_cuantos_aparatos_y_donde", () => {
  const r = resumenDeFallos([
    { huella: "a", clase: "base", mensaje: "m", veces: 3, cuenta: "c1", pagina: "mis", perfil: "encargado", version: "v1", cuando: "2026-11-28T10:00:00Z" },
    { huella: "a", clase: "base", mensaje: "m", veces: 2, cuenta: "c2", pagina: "eldia", perfil: "encargado", version: "v1", cuando: "2026-11-28T12:00:00Z" },
    { huella: "b", clase: "pantalla", mensaje: "n", veces: 1, cuenta: "c1", pagina: "nomina", perfil: "admin", version: "v2", cuando: "2026-11-28T13:00:00Z" },
  ]);
  assert.deepEqual(r.map(x => x.huella), ["b", "a"], "primero lo más reciente");
  assert.equal(r[1].veces, 5); assert.equal(r[1].cuentas, 2); assert.deepEqual(r[1].paginas, ["mis", "eldia"]);
  assert.equal(r[1].primera, "2026-11-28T10:00:00Z"); assert.equal(r[1].ultima, "2026-11-28T12:00:00Z");
});

test("el_rastro_tampoco_lleva_el_correo_ni_el_numero_que_venian_en_el_mensaje", () => {
  const e = Object.assign(new Error("no se pudo leer 1763500000001 de persona@correo.mx"), { stack: "Error: no se pudo leer 1763500000001 de persona@correo.mx\n    at leer (https://x.com/assets/index-AAAAAA11.js:10:5)" });
  const f = fichaDeFallo({ clase: "codigo", error: e });
  assert.ok(!JSON.stringify(f).includes("correo.mx") && !JSON.stringify(f).includes("1763500000001"), JSON.stringify(f));
  const e2 = Object.assign(new Error("no se pudo leer 1763500000002 de otra@correo.mx"), { stack: "Error: no se pudo leer 1763500000002 de otra@correo.mx\n    at leer (https://x.com/assets/index-AAAAAA11.js:10:5)" });
  assert.equal(f.huella, fichaDeFallo({ clase: "codigo", error: e2 }).huella, "un correo en el mensaje no se confunde con el lugar del rastro");
  const safari = Object.assign(new Error("x"), { stack: "leer@https://x.com/assets/index-AAAAAA11.js:10:5\notra@https://x.com/a.js:1:1" });
  const chrome = Object.assign(new Error("x"), { stack: "Error: x\n    at leer (https://x.com/assets/index-BBBB.js:99:1)" });
  assert.equal(fichaDeFallo({ clase: "codigo", error: safari }).huella, fichaDeFallo({ clase: "codigo", error: chrome }).huella);
});
