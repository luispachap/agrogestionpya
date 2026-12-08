import { test } from "node:test";
import assert from "node:assert/strict";
import { recalcularActividad, conLoRecalculado } from "./integridad.js";

// Una cuadrilla de cinco a $300 por día con $200 de flete y un insumo de $150, como la guarda la pantalla.
const bien = () => ({ id: "a1763500000000ab12cd3", fecha: "2026-12-07", parcelaId: "p1", tipo: "Deshierbe",
  registradoPor: { tipo: "cuadrilla", id: "c1" }, modalidadPago: "jornal", cuadrilla_tarifa: 300, cuadrilla_personas: 5, cuadrilla_unidades: 0, flete: 200,
  insumos: [{ id: "i1", nombre: "UREA INVENTADA", cantidad: 1, unidad: "bulto", costo: 150 }],
  costoMO: 1700, costoMaq: 0, costoInsumos: 150, costoTotal: 1850 });

test("un_registro_bien_capturado_no_cambia_ni_sale_como_que_no_cuadra", () => {
  const { actividades, noCuadran } = conLoRecalculado([bien()]);
  assert.deepEqual(actividades[0], bien());
  assert.equal(noCuadran.length, 0);
});

test("si_la_pantalla_calculo_mal_la_cuenta_sale_bien_con_lo_que_se_dijo_sin_reteclear", () => {
  // Un error de la app guardó $17,000 en vez de $1,700 (y el total con él). La tarifa, las personas y el flete siguen ahí.
  const mal = { ...bien(), costoMO: 17000, costoTotal: 17150 };
  const { actividades, noCuadran } = conLoRecalculado([mal]);
  assert.equal(actividades[0].costoMO, 1700);
  assert.equal(actividades[0].costoTotal, 1850);
  assert.equal(noCuadran.length, 1);
  assert.deepEqual(noCuadran[0].difiere.map(d => d.campo), ["costoMO", "costoTotal"]);
});

test("lo_guardado_no_se_pierde_se_queda_como_evidencia_de_lo_que_enseno_la_pantalla", () => {
  const mal = { ...bien(), costoMO: 17000, costoTotal: 17150 };
  const [a] = conLoRecalculado([mal]).actividades;
  assert.deepEqual(a._guardado, { costoMO: 17000, costoMaq: 0, costoInsumos: 150, costoTotal: 17150 });
  assert.equal(mal.costoMO, 17000, "el registro original no se toca");
});

test("el_externo_a_destajo_se_rehace_con_unidades_por_precio", () => {
  const r = recalcularActividad({ externo_tarifa: 12.5, externo_unidades: 40, modalidadPago: "destajo", costoMO: 0, costoTotal: 0 });
  assert.equal(r.mo, 500);
  assert.equal(r.total, 500);
});

test("el_insumo_vale_lo_que_costo_ese_dia_no_el_precio_de_hoy", () => {
  // Se suma el costo que trae cada insumo; nunca se vuelve a buscar en el catálogo.
  const r = recalcularActividad({ insumos: [{ cantidad: 2, costo: 1160 }, { cantidad: 1, costo: 940 }], costoInsumos: 9999, costoTotal: 9999 });
  assert.equal(r.ins, 2100);
});

test("la_maquina_se_rehace_solo_si_se_guardo_el_precio_por_hora_de_ese_dia", () => {
  assert.equal(recalcularActividad({ horas_maq: 3, costoHoraMaq: 450, costoMaq: 999, costoTotal: 999 }).maq, 1350);
  // Sin el precio guardado no se inventa: se queda lo que se guardó.
  assert.equal(recalcularActividad({ horas_maq: 3, costoMaq: 999, costoTotal: 999 }).maq, 999);
});

test("lo_que_el_total_traia_aparte_de_sus_partes_se_respeta", () => {
  // Un total con algo más (un registro de antes) sólo cambia en la parte que se rehizo.
  const r = recalcularActividad({ ...bien(), costoMO: 1000, costoTotal: 1000 + 150 + 75 });
  assert.equal(r.total, 1700 + 150 + 75);
});

test("una_actividad_de_planta_no_se_toca_aqui_su_mano_de_obra_la_reparte_la_jornada", () => {
  const a = { id: "a2", registradoPor: { tipo: "planta", id: "t1" }, horas_trab: 8, costoMO: 350, costoMaq: 0, costoInsumos: 0, costoTotal: 350 };
  const { actividades, noCuadran } = conLoRecalculado([a]);
  assert.equal(actividades[0], a);
  assert.equal(noCuadran.length, 0);
});

test("los_centavos_no_hacen_que_algo_salga_como_que_no_cuadra", () => {
  const r = recalcularActividad({ externo_tarifa: 0.1, externo_unidades: 3, modalidadPago: "destajo", costoMO: 0.30000000000000004, costoTotal: 0.30000000000000004 });
  assert.equal(r.difiere.length, 0);
});
