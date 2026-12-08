import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriasDe, netoDe, netoDePesada, revisarSalida, nuevaSalida, salidasDe, estadisticaPorCategoria, leerSalida } from "./salidas.js";

const Q = { id: "u1", nombre: "ADMIN DE PRUEBA" };
const base = (extra = {}) => ({ cultivo: "Chile", parcelaId: "p1", pesadas: [{ bruto: 18500, tara: 8200, ticket: "archivo:abc.jpg" }], verifico: { id: "t1", nombre: "ANA INVENTADA" },
  categorias: [{ categoria: "Primera", kg: 6000, precioKg: 14 }, { categoria: "Segunda", kg: 3300, precioKg: 9 }, { categoria: "Pintos", kg: 1000 }], ...extra });
const salida = (fecha, extra) => nuevaSalida({ datos: base(extra), quien: Q, cuando: `${fecha}T18:00:00Z`, fecha, azar: 0.5 }).evento;

test("cada_cultivo_trae_sus_categorias_y_las_propias_mandan", () => {
  assert.deepEqual(categoriasDe("Chile"), ["Primera", "Segunda", "Tercera", "Pintos"]);
  assert.ok(categoriasDe({ nombre: "Ajo" }).includes("Bombón"));
  assert.ok(categoriasDe("Tomate").includes("Rojo"));
  assert.deepEqual(categoriasDe({ nombre: "Ajo", categorias: ["Jumbo", "Chico"] }), ["Jumbo", "Chico"]);
  assert.deepEqual(categoriasDe("Cebolla"), ["Primera", "Segunda", "Tercera"]);
});

test("el_neto_es_cargado_menos_vacio_y_una_pesada_al_reves_no_sirve", () => {
  assert.equal(netoDe([{ bruto: 18500, tara: 8200 }, { bruto: "12,000", tara: 8200 }]), 14100);
  assert.equal(netoDePesada({ bruto: 8000, tara: 8200 }), null);
  assert.equal(netoDePesada({ bruto: "18.5", tara: "8,2" }), 10.3, "con punto o coma decimal");
  assert.equal(revisarSalida(base({ pesadas: [{ bruto: 8000, tara: 8200 }] })).ok, false);
});

test("sin_foto_del_ticket_o_sin_quien_verifico_se_guarda_pero_se_avisa", () => {
  const r = revisarSalida(base({ pesadas: [{ bruto: 18500, tara: 8200, aMano: true }], verifico: null }));
  assert.equal(r.ok, true);
  assert.equal(r.avisos.length, 2);
  assert.match(r.avisos[0], /papel a mano/);
});

test("lo_no_clasificado_se_dice_no_se_reparte_entre_las_categorias", () => {
  const s = leerSalida(salida("2026-12-01"));
  assert.equal(s.neto, 10300);
  assert.equal(s.clasificado, 10300);
  const s2 = leerSalida(salida("2026-12-01", { categorias: [{ categoria: "Primera", kg: 6000, precioKg: 14 }] }));
  assert.equal(s2.sinClasificar, 4300);
});

test("el_importe_se_suma_solo_con_lo_que_tiene_precio_y_lo_demas_se_dice_aparte", () => {
  const s = leerSalida(salida("2026-12-01"));
  assert.equal(s.importe, 6000 * 14 + 3300 * 9);
  assert.equal(s.sinPrecioKg, 1000);
});

test("el_precio_promedio_de_cada_categoria_es_ponderado_por_kilos", () => {
  const a = salida("2026-12-01");
  const b = nuevaSalida({ datos: base({ categorias: [{ categoria: "Primera", kg: 2000, precioKg: 18 }] }), quien: Q, cuando: "2026-12-03T18:00:00Z", fecha: "2026-12-03", azar: 0.7 }).evento;
  const est = estadisticaPorCategoria(salidasDe([a, b]), { cultivo: "chile" });
  const primera = est.filas.find(f => f.categoria === "Primera");
  assert.equal(primera.kg, 8000);
  assert.equal(primera.precioPromedio, 15); // (6000×14 + 2000×18) / 8000
  const pintos = est.filas.find(f => f.categoria === "Pintos");
  assert.equal(pintos.precioPromedio, null, "sin precio no es cero");
  assert.equal(pintos.kgSinPrecio, 1000);
  assert.equal(est.sinClasificarKg, 8300); // la segunda salida pesó 10,300 y sólo clasificó 2,000
});

test("lo_pactado_contra_lo_entregado", () => {
  const e = nuevaSalida({ datos: base({ cultivo: "Tomate", pactado: { categoria: "Rojo", precioKg: 12 }, categorias: [{ categoria: "Rojo", kg: 7000 }, { categoria: "Verde", kg: 3300 }] }), quien: Q, cuando: "2026-12-01T18:00:00Z", fecha: "2026-12-01", azar: 0.1 }).evento;
  const s = leerSalida(e);
  assert.equal(s.pactado.entregadoKg, 7000);
  assert.equal(s.pactado.otrasKg, 3300);
});

test("una_salida_cancelada_no_cuenta_en_la_estadistica", () => {
  const a = { ...salida("2026-12-01"), estado: "cancelado" };
  assert.equal(salidasDe([a]).length, 0);
});
