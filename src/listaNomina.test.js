import { test } from "node:test";
import assert from "node:assert/strict";
import { leerPeriodo, importe, listaDeLectura, quienEsDeLaLista, meterLista, listasDeNomina, prestamosDeListas, faltasYHoras, revisarRenglon } from "./listaNomina.js";

const q = { id: "u1", nombre: "Admin", rol: "admin" };
const s = (i = 1) => ({ quien: q, cuando: `2026-12-17T06:0${i}:00Z`, fecha: "2026-12-17", azar: 0.1 * i });
const lectura = (renglones, periodo = "16 al 21 de noviembre 2026", notas = []) => ({ clase: "lista_nomina", lista_nomina: { periodo, renglones, notas } });
const r = (nombre, x = {}) => ({ nombre, sueldo: "3500", disperso: "$ -", faltas: "0", horas: "0", prestamo: "0", efectivo: "3500", nuevo_prestamo: "", a_mano: "", firmo: "si", ...x });

test("el_periodo_de_la_lista_se_lee_como_viene_escrito_y_sin_anio_toma_el_mas_cercano", () => {
  assert.deepEqual([leerPeriodo("16 al 21 de noviembre 2026").desde, leerPeriodo("16 al 21 de noviembre 2026").hasta], ["2026-11-16", "2026-11-21"]);
  const cruza = leerPeriodo("30 Nov al 5 de Dic 26");
  assert.deepEqual([cruza.desde, cruza.hasta], ["2026-11-30", "2026-12-05"]);
  const sin = leerPeriodo("7 al 12 de Dic", "2026-12-17");
  assert.deepEqual([sin.desde, sin.hasta, sin.sinAnio], ["2026-12-07", "2026-12-12", true]);
  assert.equal(leerPeriodo("7 al 12 de Dic", "2026-12-10").desde, "2025-12-07", "una semana que todavía no acaba no puede ser de este año");
  assert.equal(leerPeriodo("in de año").ok, false);
});

test("los_importes_de_la_lista_guion_es_cero_negativo_con_signo_y_vacio_no_es_cero", () => {
  assert.deepEqual(["$4,231.60", "$ -", "-$400.00", "", "abc", "$1,500.00"].map(importe), [4231.6, 0, -400, null, null, 1500]);
});

test("un_renglon_que_no_cuadra_o_trae_algo_a_mano_se_marca_y_no_se_corrige", () => {
  const l = listaDeLectura(lectura([
    r("Uno Inventado", { sueldo: "4,000.00", disperso: "2,395.00", prestamo: "1,500.00", efectivo: "105.00" }),
    r("Dos Inventado", { faltas: "3", prestamo: "1,560.00", efectivo: "1,340.00" }),
    r("Tres Inventado", { efectivo: "-$400.00", prestamo: "500" }),
    r("Cuatro Inventado", { a_mano: "efectivo: 1,400 tachado, escrito 1,900" }),
  ]));
  assert.deepEqual(l.renglones.map(x => x.mirar.length > 0), [false, true, true, true]);
  assert.match(l.renglones[1].mirar[0], /no cuadra por \$600 \(trae 3 faltas\)/);
  assert.equal(l.renglones[1].efectivo, 1340, "lo impreso se queda: la app no escoge");
  assert.match(l.renglones[2].mirar.join(" "), /negativo/);
  assert.equal(revisarRenglon({ ...l.renglones[1], efectivo: 1940 }).mirar.length, 0, "corregido por la persona, ya cuadra");
});

test("quien_es_cada_nombre_sale_de_la_raya_de_una_lista_anterior_o_del_unico_que_se_llama_asi", () => {
  const trabajadores = [{ id: "t1", nombre: "Uno Inventado" }, { id: "t2", nombre: "Dos Inventado" }, { id: "t3", nombre: "Dos Inventado Otro" }];
  assert.deepEqual(quienEsDeLaLista("APODO", { ligas: new Map([["APODO", { trabajadorId: "t2" }]]), trabajadores }), { trabajadorId: "t2", por: "raya" });
  assert.deepEqual(quienEsDeLaLista("Otro Apodo", { anteriores: new Map([["OTRO APODO", "t1"]]), trabajadores }), { trabajadorId: "t1", por: "lista" });
  assert.equal(quienEsDeLaLista("Uno Inventado", { trabajadores }).trabajadorId, "t1");
  assert.deepEqual(quienEsDeLaLista("Nadie", { trabajadores }), { trabajadorId: "", por: "" });
});

test("meter_la_lista_deja_la_semana_la_foto_como_lista_firmada_y_el_documento_incorporado_sin_pagos_ni_deudas", () => {
  const l = listaDeLectura(lectura([r("Uno Inventado", { trabajadorId: "t1", disperso: "2,395.00", efectivo: "1,105.00", prestamo: "0", nuevo_prestamo: "1000", a_mano: "Debo 31" })], "16 al 21 de noviembre 2026", ["Pago honorarios 4200"]));
  l.renglones[0].trabajadorId = "t1";
  const m = meterLista({ lista: l, doc: { id: "doc-x", nombre: "foto.jpg", original: "archivo:abc.jpg" }, foto: "archivo:abc.jpg", ...s(1) });
  assert.equal(m.ok, true);
  assert.deepEqual(m.eventos.map(e => e.tipo), ["lista_nomina", "lista_firmada", "doc_incorporado"]);
  assert.ok(!m.eventos.some(e => /pago|abono|prestamo_/.test(e.tipo)), "no es un pago, un abono ni un préstamo");
  assert.deepEqual(m.eventos[1].datos, { desde: "2026-11-16", hasta: "2026-11-21", foto: "archivo:abc.jpg", nota: "Lista de nómina leída en Importar documentos" });
  assert.deepEqual(m.eventos[0].datos.notas, ["Pago honorarios 4200"]);
  assert.equal(meterLista({ lista: { ...l, periodo: { ok: false } }, ...s(2) }).ok, false, "sin semana no entra");
});

test("otra_lista_de_la_misma_semana_reemplaza_a_la_anterior_y_lo_de_prestamos_y_faltas_se_lee_por_persona", () => {
  const a = listaDeLectura(lectura([r("Uno Inventado", { prestamo: "200", efectivo: "3300" })]));
  const b = listaDeLectura(lectura([r("Uno Inventado", { prestamo: "300", efectivo: "3200", faltas: "1" })]));
  const c = listaDeLectura(lectura([r("Uno Inventado", { nuevo_prestamo: "1500", horas: "2" })], "23 al 28 de noviembre 2026"));
  for (const x of [a, b, c]) x.renglones[0].trabajadorId = "t1";
  const evs = [...meterLista({ lista: a, ...s(1) }).eventos, ...meterLista({ lista: b, ...s(2) }).eventos, ...meterLista({ lista: c, ...s(3) }).eventos];
  assert.deepEqual(listasDeNomina(evs).map(l => [l.desde, l.renglones[0].prestamo]), [["2026-11-16", 300], ["2026-11-23", 0]]);
  const p = prestamosDeListas(evs, [{ id: "t1", nombre: "Uno Inventado" }]);
  assert.deepEqual(p.map(x => [x.nombre, x.abonado, x.semanas.map(w => [w.abono, w.nuevo])]), [["Uno Inventado", 300, [[300, null], [0, 1500]]]]);
  assert.deepEqual(faltasYHoras(evs, { trabajadorId: "t1" }), [{ desde: "2026-11-16", hasta: "2026-11-21", faltas: 1, horas: 0 }, { desde: "2026-11-23", hasta: "2026-11-28", faltas: 0, horas: 2 }]);
});

test("ningun_modulo_de_dinero_lee_la_lista_de_nomina_salvo_el_costo_de_la_raya", async () => {
  const fs = await import("node:fs");
  for (const f of ["pagos.js", "prestamos.js", "resultado.js", "cierreMes.js", "caja.js"]) assert.ok(!/listaNomina/.test(fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8")), f);
});
