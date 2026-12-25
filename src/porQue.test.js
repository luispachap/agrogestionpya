// POR QUÉ FALLÓ, EN PALABRAS (src/porQue.js): el navegador lo dice en inglés, y cada uno a su modo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { porQue } from "./porQue.js";
import { readdirSync, readFileSync } from "node:fs";
import { traerPronostico } from "./clima.js";

// 25 dic: sin señal, el inicio decía «No se pudo bajar el pronóstico (Failed to fetch)»; en iPhone, «(Load failed)».
test("sin_senal_se_dice_sin_senal_y_no_failed_to_fetch", () => {
  for (const e of [new TypeError("Failed to fetch"), new TypeError("Load failed"), new TypeError("NetworkError when attempting to fetch resource."), { message: "FetchError: Failed to fetch" }, "Failed to fetch"]) assert.equal(porQue(e), "no hay señal, o está muy débil");
  assert.equal(porQue({ name: "AbortError", message: "The operation was aborted" }), "tardó demasiado en contestar"); assert.equal(porQue({ message: "canceling statement due to statement timeout", code: "57014" }), "tardó demasiado en contestar");
});
test("el_permiso_del_telefono_la_sesion_y_lo_que_no_le_toca_se_dicen_en_palabras", () => {
  assert.equal(porQue({ code: 1, message: "User denied Geolocation", PERMISSION_DENIED: 1 }), "el teléfono no le dio permiso a la app: se da en los ajustes del navegador");
  assert.equal(porQue({ code: 2, message: "Position unavailable", PERMISSION_DENIED: 1 }), "el teléfono no encontró dónde está"); assert.equal(porQue({ code: 3, message: "Timeout expired", PERMISSION_DENIED: 1 }), "tardó demasiado en contestar");
  assert.equal(porQue({ name: "NotAllowedError", message: "Permission denied" }), "el teléfono no le dio permiso a la app: se da en los ajustes del navegador");
  assert.equal(porQue({ message: "JWT expired", code: "PGRST301" }), "la sesión se venció: sal y vuelve a entrar"); assert.equal(porQue({ message: 'new row violates row-level security policy for table "x"', code: "42501" }), "esta cuenta no tiene permiso para eso");
  assert.equal(porQue({ name: "QuotaExceededError", message: "The quota has been exceeded." }), "el teléfono se quedó sin espacio"); assert.equal(porQue(new SyntaxError("Unexpected token '<', \"<!doctype\"... is not valid JSON")), "contestó algo que no se entiende");
});
test("lo_que_ya_viene_en_palabras_se_queda_y_lo_que_no_se_conoce_no_se_esconde", () => {
  assert.equal(porQue(new Error("el servicio contestó 503")), "el servicio contestó 503"); assert.equal(porQue({ message: "algo raro que no conocemos" }), "algo raro que no conocemos"); assert.equal(porQue(null), "no se pudo conectar"); assert.equal(porQue(null, "sin detalle"), "sin detalle");
});
test("el_inicio_sin_senal_dice_por_que_no_hay_pronostico_sin_ingles", async () => {
  const antes = globalThis.fetch; globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
  try { const r = await traerPronostico({ lat: 23.2, lon: -102.9 }); assert.equal(r.ok, false); assert.match(r.dice, /^No se pudo bajar el pronóstico \(no hay señal, o está muy débil\)/); } finally { globalThis.fetch = antes; }
});
// Que no vuelva a entrar por otra pantalla: ningún aviso le pega a su frase el mensaje del navegador o de la base.
test("ningun_aviso_ensena_el_mensaje_tecnico_tal_cual", () => {
  const malos = []; for (const d of ["", "pantallas/", "partes/"]) for (const f of readdirSync(new URL(d || ".", import.meta.url))) if (/\.jsx?$/.test(f) && !/\.test\.js$/.test(f))
    readFileSync(new URL(`${d}${f}`, import.meta.url), "utf8").split("\n").forEach((l, i) => { if (!/console\.|^\s*\/\//.test(l) && /(no se pudo|no pudo|No se pudo)[^`"]*(\$\{(e|err|error)\??\.message|[:(] ?" \+ \(?(e|err|error)\??\.message)/.test(l)) malos.push(`${d}${f}:${i + 1}`); });
  assert.deepEqual(malos, []);
});
