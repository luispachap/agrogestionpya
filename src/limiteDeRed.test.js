// UNA SUBIDA NO ESPERA PARA SIEMPRE (src/limiteDeRed.js). Lo que se cuida: que una respuesta que nunca llega no deje detenido lo que se guardó
// después del mismo registro, y que lo que tarda porque pesa no se corte.
import { test } from "node:test";
import assert from "node:assert/strict";
import { conTope } from "./limiteDeRed.js";
import { esFallaDeRed } from "./sincroniza.js";
import { enFila } from "./enFila.js";

const U = "https://nube.prueba/rest/v1/egresos?on_conflict=id", muda = (vio) => (u, i) => new Promise((ok, mal) => { vio?.push(u); i?.signal?.addEventListener("abort", () => mal(Object.assign(new Error("signal is aborted without reason"), { name: "AbortError", code: 20 }))); });

test("si_la_nube_nunca_contesta_un_guardado_se_corta_y_cuenta_como_falla_de_red_no_como_rechazo", async () => {
  const pedir = conTope(muda(), 15); await assert.rejects(pedir(U, { method: "POST", body: "{}" }), (e) => esFallaDeRed(e)); await assert.rejects(pedir("https://nube.prueba/rest/v1/rpc/borrar_registro", { method: "POST", body: "{}" }), (e) => esFallaDeRed(e));
});
test("lo_que_no_es_guardar_un_registro_no_tiene_ese_tope", async () => {
  const vio = [], pedir = conTope((u) => { vio.push(u); return new Promise(r => setTimeout(() => r("ok"), 40)); }, 10);
  for (const [u, method] of [["https://nube.prueba/rest/v1/eventos?select=*", "GET"], ["https://nube.prueba/storage/v1/object/comprobantes/x.jpg", "POST"], ["https://nube.prueba/rest/v1/rpc/restaurar", "POST"], ["https://nube.prueba/functions/v1/leer-papel", "POST"]]) assert.equal(await pedir(u, { method, body: "x" }), "ok", u);
});
// Lo que sale tarde (de la cola) lee primero lo que tiene la nube de ESE registro: si esa lectura se queda muda, la cola entera se quedaba detenida.
test("leer_un_solo_registro_antes_de_subirlo_tambien_se_corta_y_la_cola_no_se_queda_detenida", async () => {
  const pedir = conTope(muda(), 15); await assert.rejects(pedir("https://nube.prueba/rest/v1/egresos?select=*&id=eq.eg1", { method: "GET" }), (e) => esFallaDeRed(e));
  await assert.rejects(pedir("https://nube.prueba/rest/v1/egresos?select=*&id=eq.eg1"), (e) => esFallaDeRed(e), "sin decir el modo también es leer");
});
test("un_envio_que_pesa_tiene_mas_tiempo", async () => {
  const pedir = conTope((u, i) => new Promise((ok, mal) => { const t = setTimeout(() => ok("ok"), 60); i.signal.addEventListener("abort", () => { clearTimeout(t); mal(new Error("cortado")); }); }), 20);
  assert.equal(await pedir(U, { method: "POST", body: "x".repeat(800) }), "ok"); await assert.rejects(pedir(U, { method: "POST", body: "x" }));
});
test("si_quien_lo_pidio_lo_corta_no_se_disfraza_de_tardanza", async () => {
  const c = new AbortController(), va = conTope(muda(), 5000)(U, { method: "PATCH", signal: c.signal }); c.abort(); await assert.rejects(va, (e) => e.name === "AbortError");
});
test("lo_que_se_guardo_despues_del_mismo_registro_ya_no_se_queda_esperando_para_siempre", async () => {
  const cola = [], pedir = conTope(muda(), 15), subir = enFila({ mandar: (op, sec, x) => pedir(U, { method: "POST", body: JSON.stringify(x) }), encolar: (op, sec, x) => cola.push(x.v) });
  await Promise.all([subir("add", "egresos", { id: "e1", v: 5000 }), subir("upd", "egresos", { id: "e1", v: 550 })]); assert.deepEqual(cola, [5000, 550], "pasan a la cola, en su orden, y la barra dice que falta subirlos");
});
