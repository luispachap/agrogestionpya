// La bitácora enseña todo lo cancelado y lo corregido (23 dic). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { loCanceladoOCorregido } from "./loCorregido.js";
import { NOMBRE_DE_HECHO, nombreDeHecho } from "./nombresDeHechos.js";
import { nuevoEvento, cancelarEvento, corregirEvento } from "./eventos.js";

const Q = { id: "u1", nombre: "ADMIN DE PRUEBA" }, f = "2026-12-21";
const ev = (tipo, datos, azar) => nuevoEvento({ tipo, cuando: `${f}T14:00:00Z`, fecha: f, quien: Q, azar, datos });

test("lo_cancelado_y_lo_corregido_sale_en_la_bitacora_con_quien_cuando_y_por_que", () => {
  const vac = ev("ausencia", { trabajadorId: "t1", clase: "vacaciones" }, 0.1), pago = ev("pago_personal", { a: { id: "t1", nombre: "Uno" }, monto: 1500 }, 0.2), marca = ev("marca", { trabajadorId: "t1", sentido: "entrada" }, 0.3), viva = ev("ausencia", { trabajadorId: "t1", clase: "permiso" }, 0.4);
  const c1 = cancelarEvento(vac, { motivo: "Sí vino", quien: Q, cuando: `${f}T18:00:00Z` }).evento, c2 = cancelarEvento(pago, { motivo: "Se duplicó", quien: Q, cuando: `${f}T19:00:00Z` }).evento, co = corregirEvento(marca, { cuando: `${f}T14:30:00Z` }, { motivo: "Se le pasó", quien: Q, cuando: `${f}T20:00:00Z`, azar: 0.5 });
  const eventos = [c1, c2, co.anterior, co.nuevo, viva], auditoria = [{ id: "a1", accion: "cancelo", quien: "OTRA PERSONA", tabla: "egresos", antes: { concepto: "Diésel" }, cuando: `${f}T17:00:00Z` }], nombreDe = (id) => (id === "t1" ? "Uno" : "");
  const l = loCanceladoOCorregido({ auditoria, eventos, nombreDe });
  assert.deepEqual(l.map(x => [x.accion, x.quien, x.que || x.tabla, x.motivo || "", x.monto ?? null]), [["corrigio", "ADMIN DE PRUEBA", `Entrada o salida · entrada · Uno · 21 dic 2026`, "Se le pasó", null], ["cancelo", "ADMIN DE PRUEBA", `Pago · Uno · 21 dic 2026`, "Se duplicó", 1500], ["cancelo", "ADMIN DE PRUEBA", `Ausencia (vacaciones, permiso, falta…) · vacaciones · Uno · 21 dic 2026`, "Sí vino", null], ["cancelo", "OTRA PERSONA", "egresos", "", null]]);
  assert.deepEqual(loCanceladoOCorregido({ eventos, nombreDe, conDinero: false }).map(x => x.accion), ["corrigio", "cancelo"], "a quien no lleva los pagos no se le enseñan");
});

test("todo_hecho_tiene_su_nombre_en_palabras", () => {
  const hay = new Set(); for (const a of readdirSync(new URL(".", import.meta.url)).filter(a => a.endsWith(".js") && !a.endsWith(".test.js"))) for (const m of readFileSync(new URL(a, import.meta.url), "utf8").matchAll(/\bT(?:IPO)?_[A-Z_]+ *= *"([a-z_0-9]+)"|"(alm_[a-z]+)"/g)) hay.add(m[1] || m[2]);
  assert.ok(hay.size > 110); assert.deepEqual([...hay].filter(t => !NOMBRE_DE_HECHO[t] && !/^doc_/.test(t)), [], "dile cómo se llama en src/nombresDeHechos.js");
  assert.equal(nombreDeHecho("doc_leido"), "Documento de la bandeja"); assert.equal(nombreDeHecho("algo_nuevo"), "Un registro", "nunca su nombre de adentro");
});
