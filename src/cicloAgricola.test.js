import { test } from "node:test";
import assert from "node:assert/strict";
import { cicloDelAjo, momentoDe, costoDelAjoPorCiclo, esAjo } from "./cicloAgricola.js";

test("el_ciclo_del_ajo_va_de_agosto_a_julio", () => {
  assert.equal(cicloDelAjo("2026-09-15", "cultivo").nombre, "Ajo 2026-2027", "sembrar en septiembre es del ciclo nuevo");
  assert.equal(cicloDelAjo("2026-03-10", "cultivo").nombre, "Ajo 2025-2026");
  assert.equal(cicloDelAjo("2026-07-31", "cultivo").nombre, "Ajo 2025-2026");
  assert.equal(cicloDelAjo("2026-08-01", "cultivo").nombre, "Ajo 2026-2027");
});

test("limpiar_el_ajo_en_agosto_es_del_ciclo_que_se_cosecho_no_del_nuevo", () => {
  assert.equal(cicloDelAjo("2026-08-20", "postcosecha").nombre, "Ajo 2025-2026");
  assert.equal(cicloDelAjo("2026-06-10", "cosecha").nombre, "Ajo 2025-2026");
  assert.equal(cicloDelAjo("2027-01-15", "postcosecha").nombre, "Ajo 2025-2026", "en enero todavía es la cosecha del año pasado");
});

test("desgranar_en_mayo_es_preparacion_de_semilla_del_ciclo_nuevo", () => {
  assert.equal(cicloDelAjo("2026-05-12", "preparacion").nombre, "Ajo 2026-2027");
  assert.equal(cicloDelAjo("2026-09-01", "preparacion").nombre, "Ajo 2026-2027");
  assert.equal(momentoDe({ tipo: "Desgranar" }).momento, "preparacion");
  assert.equal(momentoDe({ tipo: "Limpieza" }).momento, "postcosecha");
  assert.equal(momentoDe({ tipo: "Corte", _deRaya: { cultivoEscrito: "AJO POSTCOSECHA" } }).momento, "postcosecha", "si la raya lo escribió como postcosecha, eso es");
  assert.equal(momentoDe({ tipo: "Pintar la cerca" }).por, "por_decir", "lo que nadie ha dicho no se adivina");
});

test("seleccionar_semilla_es_del_ciclo_nuevo_y_seleccionar_ajos_del_que_se_cosecho", () => {
  assert.equal(momentoDe({ tipo: "Seleccionar semilla" }).momento, "preparacion");
  assert.equal(momentoDe({ tipo: "Seleccionar", _deRaya: { cultivoEscrito: "AJO SEMILLA" } }).momento, "preparacion");
  assert.equal(momentoDe({ tipo: "Seleccionar" }).momento, "postcosecha", "sin decir semilla, es la selección de ajos después del corte");
  assert.equal(cicloDelAjo("2026-09-05", "preparacion").nombre, "Ajo 2026-2027");
  assert.equal(cicloDelAjo("2026-09-05", "postcosecha").nombre, "Ajo 2025-2026");
});

test("empacar_correr_coronas_enchorizar_y_seleccionar_son_postcosecha_voltear_y_desvarar_son_de_campo", () => {
  for (const t of ["Empaque", "Correr (corredora)", "Hacer coronas", "Enchorisar", "Seleccionar"]) assert.equal(momentoDe({ tipo: t }).momento, "postcosecha", t);
  for (const t of ["Voltear", "Desvarar"]) assert.deepEqual(momentoDe({ tipo: t }), { momento: "cultivo", por: "dicho" }, t);
  for (const t of ["Arrodilla", "Arrodillar"]) assert.equal(momentoDe({ tipo: t }).momento, "cultivo", "arrodillar es pasar el rodillo: campo");
  for (const t of ["Corte", "Juntar", "Manojear"]) assert.equal(momentoDe({ tipo: t }).momento, "cosecha", t);
  assert.equal(cicloDelAjo("2026-09-10", momentoDe({ tipo: "Empaque" }).momento).nombre, "Ajo 2025-2026", "empacar en septiembre es del ajo que se cosechó");
});

test("el_costo_del_ajo_se_agrupa_por_su_ciclo_sin_cambiar_ningun_importe", () => {
  const acts = [
    { id: "1", fecha: "2026-08-20", tipo: "Limpieza", esBodega: true, cultivoBodega: "Ajo", costoMO: 1000 },
    { id: "2", fecha: "2026-05-12", tipo: "Desgranar", esBodega: true, cultivoBodega: "Ajo", costoMO: 500 },
    { id: "3", fecha: "2026-10-01", tipo: "Siembra", parcelaId: "p1", costoMO: 300, costoInsumos: 200 },
    { id: "4", fecha: "2026-10-01", tipo: "Siembra", parcelaId: "p2", costoMO: 999 },
    { id: "5", fecha: "2026-02-01", tipo: "Pintar la cerca", _deRaya: { cultivoEscrito: "AJO" }, costoMO: 100 },
    { id: "6", fecha: "2026-02-01", tipo: "Riego", esBodega: true, cultivoBodega: "Ajo", costoMO: 50, cancelado: true },
  ];
  const siembras = [{ id: "s1", parcelaId: "p1", cultivoNombre: "Ajo", fechaSiembra: "2026-09-20" }, { id: "s2", parcelaId: "p2", cultivoNombre: "Maíz", fechaSiembra: "2026-06-01" }];
  const r = costoDelAjoPorCiclo(acts, { siembras });
  assert.deepEqual(r.map(c => [c.nombre, c.total]), [["Ajo 2026-2027", 1000], ["Ajo 2025-2026", 1100]]);
  assert.equal(r[0].momentos.preparacion, 500); assert.equal(r[0].momentos.cultivo, 500); assert.equal(r[0].insumos, 200);
  assert.equal(r[1].momentos.postcosecha, 1000);
  assert.deepEqual(r[1].porDecir.map(p => p.actividad), ["Pintar la cerca"]);
  assert.ok(esAjo("PAJ") && esAjo("Ajo morado") && !esAjo("Maíz"));
});

test("acomodar_ajos_en_la_bodega_y_descargarlos_son_postcosecha_aunque_vengan_mal_escritos", () => {
  for (const t of ["ACOMDA AJO BOD", "Acomodar ajos", "DAESCARGA AJOS BOD", "DESCARGA AJOS BOD"]) assert.equal(momentoDe({ tipo: t }).momento, "postcosecha", t);
});
