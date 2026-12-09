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

// ── La bitácora de Excel ──
import { leerBitacora, fechaDeExcel, cicloDeFecha, bitacoraParaGuardar, bitacorasDe, unidadesDeBitacora, ciclosDeBitacora, conBitacora, renglonesDesdeBitacora, composicionPara, retiroDeBitacora } from "./nutricion.js";

// La forma de la hoja de Fito, con números inventados: «Producto» abre cada grupo, debajo «Elemento» y «Fórmula».
const HOJA = (filasDeDatos) => [
  ["NUTRICION EN CULTIVO", null, null, "DIA DE TRANSPLANTE:", 45555],
  [null, "No. De semana", "DATOS ESPECIFICOS", null, "Producto", "Fosfonitrato", null, "N. Calcio", null, "MKP", null, "Bases", null, null],
  [null, null, null, null, "Elemento", "N", "P2O5", "N", "Ca", "P2O5", "K2O", "N", "P2O5", "S"],
  [null, null, "FECHA", "HORASDE RIEGO", "Formula", 31, 4, 15.5, 19, 52, 34, 18, 46, null],
  ...filasDeDatos,
  [null, "TOTAL DE PRODUCTO UTILIZADO", null, null, null, 999, null, 999],
  ["Sem", "FOSFONIT"], [1, 6.2],
];
const DATOS = [
  ["BITACORA", 38, 45553, 6, null, 20, null, 20, null, null, null, 21, null, 24],   // 45553 = 18 sep 2024
  [null, 40, 45572, 6, null, 30, null, null, null, 20, null, null, null, null],     // 45572 = 7 oct 2024
  [null, 41, "sin fecha", 6, null, 10, null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null, null, null, null, 0, 0, 0],
];

test("la_bitacora_de_excel_se_lee_con_sus_productos_lo_que_traen_y_un_renglon_por_fecha", () => {
  const r = leerBitacora([{ nombre: "53", filas: HOJA(DATOS) }, { nombre: "CATALOGO", filas: [["Producto", "Precio"], ["Urea", 1]] }]);
  assert.equal(r.bitacoras.length, 1);
  assert.deepEqual(r.noSon.map(x => x.hoja), ["CATALOGO"]);
  const b = r.bitacoras[0];
  assert.deepEqual(b.productos, [{ nombre: "Fosfonitrato", composicion: { N: 31, P2O5: 4 } }, { nombre: "N. Calcio", composicion: { N: 15.5, Ca: 19 } }, { nombre: "MKP", composicion: { P2O5: 52, K2O: 34 } }]);
  assert.deepEqual(b.renglones, [
    { fecha: "2024-09-18", semana: 38, horas: 6, productos: [{ nombre: "Fosfonitrato", dosis: 20 }, { nombre: "N. Calcio", dosis: 20 }] },
    { fecha: "2024-10-07", semana: 40, horas: 6, productos: [{ nombre: "Fosfonitrato", dosis: 30 }, { nombre: "MKP", dosis: 20 }] },
  ]);
  assert.equal(b.desde, "2024-09-18"); assert.equal(b.hasta, "2024-10-07");
});

test("de_la_bitacora_no_se_inventa_nada_bases_no_se_importa_un_renglon_sin_fecha_se_dice_y_los_totales_no_son_un_renglon", () => {
  const b = leerBitacora([{ nombre: "53", filas: HOJA(DATOS) }]).bitacoras[0];
  assert.deepEqual(b.noEntendido.map(x => x.columna), ["Bases"]);
  assert.ok(!b.productos.some(p => /bases/i.test(p.nombre)));
  assert.deepEqual(b.sinFecha, [{ renglon: 7, productos: ["Fosfonitrato"] }]);
  assert.ok(!b.renglones.some(r => r.productos.some(p => p.dosis === 999)), "el renglón de totales no es una fecha");
});

test("una_fecha_de_excel_no_se_lee_a_la_americana", () => {
  assert.equal(fechaDeExcel(45553), "2024-09-18");
  assert.equal(fechaDeExcel("12/08/2026"), "2026-08-12");   // día primero: 12 de agosto, no 8 de diciembre
  assert.equal(fechaDeExcel("2024-09-18T00:00:00"), "2024-09-18");
  assert.equal(fechaDeExcel("sin fecha"), null);
  assert.equal(fechaDeExcel(20), null);                       // 20 kilos no son una fecha
  assert.equal(cicloDeFecha("2024-09-18"), "2024-25"); assert.equal(cicloDeFecha("2025-03-02"), "2024-25");
});

const guardarBit = (mas = {}) => bitacoraParaGuardar({ parcelaId: "p53", ciclo: "2024-25", renglones: leerBitacora([{ nombre: "53", filas: HOJA(DATOS) }]).bitacoras[0].renglones, archivo: "bitacora.xlsx", hoja: "53", ...ahora(), ...mas });

test("la_bitacora_no_se_guarda_sin_parcela_ni_sin_ciclo_y_subirla_dos_veces_no_duplica", () => {
  assert.match(guardarBit({ parcelaId: "" }).dice, /parcela/);
  assert.match(guardarBit({ ciclo: " " }).dice, /ciclo/);
  const r = guardarBit(); assert.equal(r.eventos.length, 2);
  assert.equal(new Set(r.eventos.map(e => e.id)).size, 2);
  assert.ok(r.eventos.every(e => e.tipo === "nutri_bitacora" && e.datos.productos.every(p => p.unidad === "kg/ha")));
  const otra = guardarBit({ yaEstan: bitacorasDe(r.eventos) });
  assert.equal(otra.ok, false); assert.match(otra.dice, /ya estaban/);
  // Y si de todos modos llega repetida de otro teléfono, cuenta una vez.
  assert.equal(bitacorasDe([...r.eventos, ...guardarBit().eventos]).length, 2);
});

test("si_los_kilos_de_la_hoja_son_el_total_de_la_parcela_se_pasan_a_por_hectarea_y_sin_hectareas_no_se_guarda", () => {
  assert.match(guardarBit({ porHectarea: false, hectareas: "" }).dice, /hectáreas/);
  const r = guardarBit({ porHectarea: false, hectareas: 4 });
  assert.equal(r.eventos[0].datos.productos[0].dosis, 5);   // 20 kilos entre 4 hectáreas
  assert.equal(r.eventos[0].datos.comoVenia, "total");
});

test("las_unidades_de_la_bitacora_salen_por_hectarea_y_un_producto_sin_composicion_no_vale_cero", () => {
  const ev = guardarBit().eventos, entradas = bitacorasDe(ev);
  const sin = unidadesDeBitacora({ entradas, composiciones: composicionesDe([]) });
  assert.equal(sin.fechas, 0); assert.equal(sin.porHa.N, 0);
  assert.deepEqual(sin.sinComposicion.map(x => x.nombre).sort(), ["Fosfonitrato", "MKP", "N. Calcio"]);
  const comps = composicionesDe([comp("Fosfonitrato", { N: 31, P2O5: 4 }), comp("N. Calcio", { N: 15.5, Ca: 19 })]);
  const u = unidadesDeBitacora({ entradas, composiciones: comps });
  assert.equal(u.porHa.N, 18.6);      // 50 × 31 % + 20 × 15.5 %
  assert.equal(u.porHa.P2O5, 2);      // el MKP todavía no cuenta
  assert.equal(u.porHa.Ca, 3.8);
  assert.deepEqual(u.sinComposicion.map(x => x.nombre), ["MKP"]);
  assert.deepEqual(u.productos.map(p => [p.nombre, p.kgHa]), [["Fosfonitrato", 50], ["N. Calcio", 20], ["MKP", 20]]);
});

test("lo_escrito_con_el_mismo_nombre_que_un_articulo_del_almacen_usa_lo_que_ese_articulo_trae", () => {
  const comps = composicionesDe([composicionDeProducto({ insumoId: "i-fosfo", nombre: "FOSFONITRATO", composicion: { N: 31 }, ...ahora() }).evento]);
  assert.equal(composicionPara(comps, { nombre: "Fosfonitrato" })?.composicion.N, 31);
  assert.equal(composicionPara(comps, { insumoId: "i-otro", nombre: "Fosfonitrato" }), null, "otro artículo con ese nombre no se supone igual");
});

test("el_mismo_dia_y_producto_que_ya_es_una_aplicacion_de_verdad_no_se_cuenta_otra_vez_de_la_bitacora", () => {
  const entradas = bitacorasDe(guardarBit().eventos), comps = composicionesDe([comp("Fosfonitrato", { N: 31 })]);
  const aplicaciones = [{ id: "ap1", parcelaId: "p53", fecha: "2024-09-18", productos: [{ nombre: "FOSFONITRATO", total: 80, unidad: "kg" }] }];
  const u = unidadesDeBitacora({ entradas, composiciones: comps, aplicaciones });
  assert.equal(u.empalmes, 1);
  assert.equal(u.porHa.N, 9.3);       // sólo los 30 del 7 de octubre
});

test("lo_de_la_bitacora_que_cae_en_el_ciclo_de_hoy_se_suma_a_lo_aplicado_como_fertirriego", () => {
  const comps = composicionesDe([comp("Fosfonitrato", { N: 31 })]);
  const propias = unidadesAplicadas({ aplicaciones: [{ id: "a", parcelaId: "p53", fecha: "2024-11-01", tipo: "Fertirriego", productos: [{ nombre: "Fosfonitrato", total: 40, unidad: "kg" }] }], composiciones: comps, parcelaId: "p53", hectareas: 4 });
  assert.equal(propias.porNutriente.N.porHa, 3.1);
  const junto = conBitacora(propias, unidadesDeBitacora({ entradas: bitacorasDe(guardarBit().eventos), composiciones: comps, parcelaId: "p53", desde: "2024-09-01" }));
  assert.equal(junto.porNutriente.N.porHa, 18.6);            // 3.1 + 15.5
  assert.equal(junto.porNutriente.N.fertirriego, 74.4);      // 12.4 + 15.5 × 4 ha
  assert.equal(junto.aplicaciones, 3); assert.equal(junto.deBitacora, 2);
  assert.equal(conBitacora(propias, unidadesDeBitacora({ entradas: [], composiciones: comps })), propias);
});

test("los_ciclos_de_la_bitacora_se_ven_por_parcela_y_una_fecha_se_copia_a_la_orden_sin_guardarla", () => {
  const ev = [...guardarBit().eventos, ...guardarBit({ parcelaId: "p51", ciclo: "2023-24" }).eventos, comp("Fosfonitrato", { N: 31 })];
  const cs = ciclosDeBitacora(ev, { composiciones: composicionesDe(ev) });
  assert.deepEqual(cs.map(c => [c.parcelaId, c.ciclo, c.entradas.length, c.porHa.N]), [["p53", "2024-25", 2, 15.5], ["p51", "2023-24", 2, 15.5]]);
  const rs = renglonesDesdeBitacora(cs[0].entradas[0]);
  assert.deepEqual(rs, [{ parcelaId: "p53", insumoId: null, nombre: "Fosfonitrato", dosis: 20, unidad: "kg/ha" }, { parcelaId: "p53", insumoId: null, nombre: "N. Calcio", dosis: 20, unidad: "kg/ha" }]);
  assert.equal(renglonesDesdeBitacora(cs[0].entradas[0], ["a", "b"]).length, 4);
});

test("quitar_un_ciclo_de_la_bitacora_es_otro_hecho_con_su_porque_y_lo_puede_hacer_quien_no_corrige_hechos", () => {
  const ev = guardarBit().eventos;
  assert.match(retiroDeBitacora({ parcelaId: "p53", ciclo: "2024-25", motivo: " ", ...ahora() }).dice, /por qué/);
  const retiro = retiroDeBitacora({ parcelaId: "p53", ciclo: "2024-25", motivo: "ERA DE OTRA PARCELA", ...ahora() }).evento;
  assert.equal(retiro.estado, "vigente"); assert.equal(retiro.datos.motivo, "ERA DE OTRA PARCELA");
  assert.equal(bitacorasDe([...ev, retiro]).length, 0);
  assert.ok(ev.every(e => e.estado === "vigente"), "los hechos subidos no se tocan");
  // Otro ciclo de la misma parcela no se quita, y lo que se suba DESPUÉS del retiro vuelve a contar.
  assert.equal(bitacorasDe([...ev, ...guardarBit({ ciclo: "2023-24" }).eventos.map(e => ({ ...e, datos: { ...e.datos, dia: e.datos.dia.replace("2024", "2023") } })), retiro]).length, 2);
  const otraVez = guardarBit({ yaEstan: bitacorasDe([...ev, retiro]) });
  assert.equal(otraVez.eventos.length, 2);
  assert.equal(bitacorasDe([...ev, retiro, ...otraVez.eventos]).length, 2);
});

// LOS MICRONUTRIENTES: cuentan igual que los demás, en milésimas de kilo, y sólo se enseñan cuando alguien los dijo.
import { MICROS, TODOS, nutrientesConAlgo } from "./nutricion.js";
test("un_producto_que_dice_su_zinc_y_su_boro_los_aporta_en_gramos_y_el_que_no_lo_dice_no_aporta_ninguno", () => {
  const eventos = [comp("MEZCLA DE MICROS INVENTADA", { Zn: 6, B: 0.5, Fe: 4 }), comp("UREA INVENTADA", { N: 46 })];
  const aplicaciones = [{ id: "m1", parcelaId: "pm", tipo: "Fertirriego", fecha: "2026-11-01", productos: [{ nombre: "MEZCLA DE MICROS INVENTADA", dosis: 0.5, unidad: "kg/ha", total: 2 }, { nombre: "UREA INVENTADA", dosis: 50, unidad: "kg/ha", total: 200 }] }];
  const r = unidadesAplicadas({ aplicaciones, composiciones: composicionesDe(eventos), parcelaId: "pm", hectareas: 4 });
  assert.equal(r.porNutriente.Zn.total, 0.12, "2 kg × 6 %"); assert.equal(r.porNutriente.Zn.porHa, 0.03);
  assert.equal(r.porNutriente.B.porHa, 0.003, "medio gramo por kilo no se redondea a cero");   // 2 × 0.5 % ÷ 4
  assert.equal(r.porNutriente.Mn.total, 0, "nadie dijo manganeso"); assert.equal(r.porNutriente.N.porHa, 23);
  const meta = metaDe([metaDeCiclo({ parcelaId: "pm", metas: { N: 200, Zn: 1 }, fuente: "propia", ...ahora() }).evento], { parcelaId: "pm" });
  const b = balance({ meta, aplicado: r });
  assert.equal(b.length, TODOS.length);
  assert.equal(b.find(x => x.id === "Zn").falta, 0.97); assert.equal(b.find(x => x.id === "Zn").micro, true);
  assert.equal(b.find(x => x.id === "Mo").dice, "sin meta");
});
test("de_los_micronutrientes_solo_se_ensenan_los_que_traen_algo", () => {
  assert.deepEqual(nutrientesConAlgo({ N: 10, Zn: 0, B: 0.2 }).map(n => n.id), ["N", "P2O5", "K2O", "Ca", "Mg", "S", "B"]);
  assert.deepEqual(nutrientesConAlgo({}).length, 6); assert.equal(MICROS.length, 6);
});
