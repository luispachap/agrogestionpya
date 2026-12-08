import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { composicionDeProducto, composicionesDe, unidadesAplicadas, metaDeCiclo, metaDe, analisisNuevo, sueloPara, balance, ordenDeLaSemana, totalesDeOrden, listaDeCompra, textoDeCompra, sugerenciaDe, aKilos, claseDeAplicacion, SUGERIDAS } from "./nutricion.js";

const Q = { quien: { id: "ag1", nombre: "AGRÓNOMO DE PRUEBA", rol: "agronomo" }, fecha: "2026-12-08" };
let n = 0; const ahora = () => ({ ...Q, cuando: new Date(Date.UTC(2026, 11, 8, 16, 0, n++)).toISOString(), azar: "a" + n });
const comp = (nombre, composicion, mas = {}) => composicionDeProducto({ nombre, composicion, ...mas, ...ahora() }).evento;
const deSugeridas = (...nombres) => nombres.map(x => { const s = SUGERIDAS.find(y => y.nombre.startsWith(x)); return comp(x, s.composicion); });

test("con_la_bitacora_de_fito_de_2024_sale_su_misma_cuenta_81_725_de_nitrogeno_y_53_4_de_fosforo", () => {
  const eventos = deSugeridas("Fosfonitrato", "MAP", "Sulfato de magnesio", "Nitrato de calcio", "NKS", "MKP");
  // Sus siete semanas de fertirriego en la parcela 53, en kilos por hectárea.
  const semanas = [
    { Fosfonitrato: 20, "Sulfato de magnesio": 15, "Nitrato de calcio": 15 }, { Fosfonitrato: 25, "Sulfato de magnesio": 20, "Nitrato de calcio": 20 },
    { Fosfonitrato: 25, "Sulfato de magnesio": 20, "Nitrato de calcio": 20, MKP: 20 }, { Fosfonitrato: 25, "Sulfato de magnesio": 20, "Nitrato de calcio": 20, MKP: 20 },
    { Fosfonitrato: 20, "Sulfato de magnesio": 15, "Nitrato de calcio": 20, MKP: 20 }, { Fosfonitrato: 25, MAP: 15, "Sulfato de magnesio": 20, "Nitrato de calcio": 25, NKS: 20 },
    { Fosfonitrato: 25, MAP: 15, "Sulfato de magnesio": 20, "Nitrato de calcio": 25, NKS: 20 },
  ];
  const ha = 4;
  const aplicaciones = semanas.map((s, i) => ({ id: "ap" + i, parcelaId: "p53", tipo: "Fertirriego", fecha: "2024-10-" + String(i + 1).padStart(2, "0"), productos: Object.entries(s).map(([nombre, dosis]) => ({ nombre, dosis, unidad: "kg/ha", total: dosis * ha })) }));
  const r = unidadesAplicadas({ aplicaciones, composiciones: composicionesDe(eventos), parcelaId: "p53", hectareas: ha });
  assert.equal(r.porNutriente.N.porHa, 81.7, "81.725 por hectárea");
  assert.equal(r.porNutriente.N.total, 326.9, "81.725 × 4 ha");
  assert.equal(r.porNutriente.P2O5.porHa, 53.4);
  assert.equal(r.porNutriente.Mg.porHa, 20.8);
  assert.equal(r.porNutriente.N.fertirriego, r.porNutriente.N.total); assert.equal(r.porNutriente.N.base, 0);
  assert.equal(r.aplicaciones, 7); assert.deepEqual(r.sinComposicion, []);
});

test("un_producto_sin_composicion_no_vale_cero_sale_aparte_con_su_sugerencia_y_un_plaguicida_no_se_pregunta", () => {
  const inventario = [{ id: "i1", nombre: "Urea", cat: "nutricion" }, { id: "i2", nombre: "Fungicida inventado", cat: "agroquimico" }];
  const aplicaciones = [{ id: "a1", parcelaId: "p1", tipo: "Fertirriego", fecha: "2026-12-01", productos: [{ insumoId: "i1", nombre: "Urea", dosis: 50, unidad: "kg/ha", total: 100 }, { insumoId: "i2", nombre: "Fungicida inventado", dosis: 1, unidad: "L/ha", total: 2 }] },
    { id: "a2", parcelaId: "p1", tipo: "Fungicida", fecha: "2026-12-02", productos: [{ nombre: "Otro fungicida escrito a mano", dosis: 1, unidad: "L/ha", total: 2 }] }];
  const r = unidadesAplicadas({ aplicaciones, composiciones: new Map(), inventario, parcelaId: "p1", hectareas: 2 });
  assert.equal(r.porNutriente.N.total, 0);
  assert.deepEqual(r.sinComposicion.map(x => [x.nombre, x.veces, x.sugerida?.composicion.N]), [["Urea", 1, 46]]);
  // Confirmada la sugerencia, ya cuenta — y también lo aplicado ANTES de confirmarla.
  const ya = unidadesAplicadas({ aplicaciones, composiciones: composicionesDe([comp("Urea", { N: 46 }, { insumoId: "i1" })]), inventario, parcelaId: "p1", hectareas: 2 });
  assert.equal(ya.porNutriente.N.total, 46); assert.equal(ya.porNutriente.N.porHa, 23); assert.deepEqual(ya.sinComposicion, []);
});

test("lo_cancelado_no_cuenta_sin_hectareas_no_hay_por_hectarea_y_un_liquido_sin_peso_del_litro_no_se_convierte", () => {
  const eventos = [comp("Urea", { N: 46 }), comp("Calcio líquido", { Ca: 10 }, { categoria: "fertilizante" })];
  const aplicaciones = [
    { id: "a1", parcelaId: "p1", tipo: "Fertirriego", fecha: "2026-12-01", productos: [{ nombre: "Urea", unidad: "kg/ha", total: 100 }] },
    { id: "a2", parcelaId: "p1", tipo: "Fertirriego", fecha: "2026-12-02", cancelado: { motivo: "se capturó dos veces" }, productos: [{ nombre: "Urea", unidad: "kg/ha", total: 100 }] },
    { id: "a3", parcelaId: "p1", tipo: "Foliar", fecha: "2026-12-03", productos: [{ nombre: "Calcio líquido", unidad: "L/ha", total: 10 }] }];
  const r = unidadesAplicadas({ aplicaciones, composiciones: composicionesDe(eventos), parcelaId: "p1" });
  assert.equal(r.porNutriente.N.total, 46); assert.equal(r.porNutriente.N.porHa, null);
  assert.deepEqual(r.sinConvertir.map(x => x.nombre), ["Calcio líquido"]); assert.equal(r.porNutriente.Ca.total, 0);
  assert.equal(aKilos(10, "L/ha", { kgPorLitro: 1.3 }), 13); assert.equal(aKilos(500, "g/ha", null), 0.5); assert.equal(aKilos(250, "mL/ha", { kgPorLitro: 1.2 }), 0.3);
  assert.equal(claseDeAplicacion("Fertilización de base"), "base"); assert.equal(claseDeAplicacion("Foliar"), "otros");
});

test("la_composicion_no_se_supone_un_fertilizante_sin_porcentajes_no_se_guarda_y_corregirla_deja_la_anterior", () => {
  assert.equal(composicionDeProducto({ nombre: "Urea", composicion: {}, ...ahora() }).ok, false);
  assert.equal(composicionDeProducto({ nombre: "Urea", composicion: { N: 146 }, ...ahora() }).ok, false);
  assert.equal(composicionDeProducto({ nombre: "Mezcla", composicion: { N: 60, K2O: 60 }, ...ahora() }).ok, false);
  assert.equal(composicionDeProducto({ nombre: "Enraizador inventado", composicion: {}, categoria: "enraizador", ...ahora() }).ok, true, "un enraizador puede no traer N-P-K");
  const c = composicionesDe([comp("Urea", { N: 45 }), comp("Urea", { N: 46 }, { bultoKg: 50 })]).get("n:urea");
  assert.equal(c.composicion.N, 46); assert.equal(c.bultoKg, 50); assert.deepEqual(c.anteriores.map(a => a.composicion.N), [45]);
  assert.equal(sugerenciaDe("MAP 11-52-00").composicion.P2O5, 52); assert.equal(sugerenciaDe("Mapache"), null);
});

test("lo_que_falta_es_la_meta_menos_el_suelo_menos_lo_aplicado_y_lo_que_no_se_sabe_se_dice", () => {
  const eventos = [comp("Urea", { N: 46 })];
  const meta = metaDeCiclo({ parcelaId: "p1", metas: { N: 260, P2O5: 250 }, fuente: "laboratorio", ...ahora() }); assert.equal(meta.ok, true);
  assert.equal(metaDeCiclo({ parcelaId: "p1", metas: { N: 260 }, fuente: "", ...ahora() }).ok, false, "sin decir de dónde salió no se guarda");
  const an = analisisNuevo({ parcelaId: "p1", fechaMuestra: "2026-09-01", ppm: { N: 156 }, disponible: { N: 31.2 }, laboratorio: "LABORATORIO INVENTADO", ...ahora() }); assert.equal(an.ok, true);
  const todos = [...eventos, meta.evento, an.evento];
  const aplicado = unidadesAplicadas({ aplicaciones: [{ id: "a1", parcelaId: "p1", tipo: "Fertirriego", fecha: "2026-12-01", productos: [{ nombre: "Urea", unidad: "kg/ha", total: 200 }] }], composiciones: composicionesDe(todos), parcelaId: "p1", hectareas: 2 });
  const b = balance({ meta: metaDe(todos, { parcelaId: "p1" }), suelo: sueloPara(todos, "p1"), aplicado });
  const N = b.find(x => x.id === "N"), P = b.find(x => x.id === "P2O5"), K = b.find(x => x.id === "K2O");
  assert.deepEqual([N.meta, N.suelo, N.aplicado, N.falta], [260, 31.2, 46, 182.8]);
  assert.deepEqual([P.suelo, P.aplicado, P.falta], [null, 0, 250], "sin dato de suelo para el fósforo: se dice, y falta toda la meta");
  assert.deepEqual([K.meta, K.falta, K.dice], [null, null, "sin meta"]);
  const pasado = balance({ meta: { metas: { N: 40 } }, suelo: null, aplicado }).find(x => x.id === "N");
  assert.deepEqual([pasado.falta, pasado.sobra], [0, 6]);
  assert.equal(balance({ meta: { metas: { N: 40 } }, aplicado: unidadesAplicadas({ aplicaciones: [], composiciones: new Map(), parcelaId: "p1" }) }).find(x => x.id === "N").dice, "faltan las hectáreas de la parcela");
});

test("la_orden_de_la_semana_multiplica_dosis_por_hectareas_y_la_lista_de_compra_sale_en_bultos_sin_precios", () => {
  const parcelas = [{ id: "p1", nombre: "PARCELA UNO", hectareas: 11 }, { id: "p2", nombre: "PARCELA DOS", hectareas: 4 }, { id: "p3", nombre: "PARCELA SIN MEDIR" }];
  const eventos = [comp("Fosfonitrato", { N: 31, P2O5: 4 }, { insumoId: "i1", bultoKg: 50 }), comp("Enraizador inventado", {}, { categoria: "enraizador", bultoKg: 25 })];
  const inventario = [{ id: "i1", nombre: "Fosfonitrato", unidad: "kg", existencia: 120, costo_unit: 18 }];
  const o = ordenDeLaSemana({ semana: "2026-12-07", renglones: [
    { parcelaId: "p1", insumoId: "i1", nombre: "Fosfonitrato", dosis: 20 }, { parcelaId: "p2", insumoId: "i1", nombre: "Fosfonitrato", dosis: 25 },
    { parcelaId: "p1", nombre: "Enraizador inventado", dosis: 2 }, { parcelaId: "p3", insumoId: "i1", nombre: "Fosfonitrato", dosis: 20 }], ...ahora() });
  assert.equal(o.ok, true);
  const ctx = { parcelas, inventario, composiciones: composicionesDe(eventos) };
  const t = totalesDeOrden(o.evento.datos, ctx);
  assert.deepEqual(t.renglones.map(r => r.total), [220, 100, 22, null], "20 × 11 = 220; sin hectáreas no hay total");
  assert.equal(t.porParcela.find(p => p.parcelaId === "p1").aporte.N, 6.2);
  const c = listaDeCompra(o.evento.datos, ctx);
  const f = c.lista.find(x => x.nombre === "Fosfonitrato"), e = c.lista.find(x => x.nombre === "Enraizador inventado");
  assert.deepEqual([f.necesario, f.hay, f.falta, f.bultos], [320, 120, 200, 4]);
  assert.deepEqual([e.necesario, e.hay, e.falta, e.bultos, e.hayDice], [22, null, 22, 1, "no está en el almacén"]);
  assert.deepEqual(c.grupos.map(g => g.id), ["fertilizante", "enraizador"], "separado por clase de producto");
  assert.deepEqual(c.sinHectareas, ["PARCELA SIN MEDIR"]);
  const txt = textoDeCompra(o.evento.datos, c);
  assert.match(txt, /Fosfonitrato: 4 bulto\(s\) de 50 kg/); assert.doesNotMatch(txt, /\$|18/, "sin precios");
  assert.equal(ordenDeLaSemana({ semana: "2026-12-07", renglones: [{ parcelaId: "p1", nombre: "Urea", dosis: "" }], ...ahora() }).ok, false);
});

test("ningun_modulo_de_dinero_lee_la_nutricion", () => {
  for (const f of ["resultado.js", "pagos.js", "cierreMes.js", "indirectos.js", "calculos.js", "movimientos.js", "cuadrillas.js", "caja.js"])
    assert.doesNotMatch(readFileSync(new URL("./" + f, import.meta.url), "utf8"), /nutricion\.js/, f);
});
