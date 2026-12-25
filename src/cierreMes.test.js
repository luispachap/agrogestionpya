import { test } from "node:test";
import assert from "node:assert/strict";
import { costoDelMes, cerrarMes, reabrirMes, estadoDeMes, ajustesPosteriores, mesesCerrados, nombreDeGasto, sumarTrabajoGeneral, NOMBRE_DE_GASTO } from "./cierreMes.js";

const ADMIN = { id: "u1", nombre: "Luis", rol: "admin" }, ENC = { id: "e1", nombre: "Enc", rol: "encargado" };
const c = (h) => `2026-12-02T${h}:00-06:00`, HOY = "2026-12-02";
const PARCELAS = [{ id: "p1", nombre: "La Loma" }, { id: "p2", nombre: "El Bajío" }];
const ACTS = [{ parcelaId: "p1", fecha: "2026-11-05", costoTotal: 1000 }, { parcelaId: "p1", fecha: "2026-11-30", costoTotal: 500 }, { parcelaId: "p2", fecha: "2026-11-10", costoTotal: 300 }, { parcelaId: "p1", fecha: "2026-12-01", costoTotal: 9999 }, { parcelaId: "p1", fecha: "2026-10-31", costoTotal: 7777 }];
const IND = { partes: [{ parcelaId: "p1", fecha: "2026-11-30", monto: 200, fuente: "vehiculos" }, { parcelaId: "p2", fecha: "2026-11-18", monto: 50, fuente: "personal" }, { parcelaId: "p2", fecha: "2026-12-01", monto: 999, fuente: "personal" }],
  pendientes: [{ fecha: "2026-11-18", monto: 600, fuente: "personal" }, { fecha: "2026-10-18", monto: 111, fuente: "personal" }], noProduccion: [{ fuente: "personal", monto: 30, detalle: [{ fecha: "2026-11-02", monto: 30 }] }] };
const costo = (mas = {}) => costoDelMes({ mes: "2026-11", parcelas: PARCELAS, actividades: ACTS, egresos: [{ parcelaId: "p2", fecha: "2026-11-12", monto: 100 }, { fecha: "2026-11-05", monto: 900, categoria: "servicios" }, { fecha: "2026-11-20", monto: 300, categoria: "servicios" }, { fecha: "2026-11-21", monto: 200, categoria: "administrativo" },
  { fecha: "2026-11-08", monto: 5000, categoria: "insumos", destinoInsumo: "inventario", concepto: "Compra de insumo: UREA" }, { fecha: "2026-11-09", monto: 700, categoria: "servicios", vehiculoId: "v1" }, { fecha: "2026-12-01", monto: 888, categoria: "servicios" }], compras: [{ parcelaId: "p1", fecha: "2026-11-03", monto: 40, estado: "aprobada" }, { parcelaId: "p1", fecha: "2026-11-03", monto: 4000, estado: "pendiente" }], indirectos: IND, ...mas });
const cerrar = (eventos, mas = {}) => cerrarMes({ eventos, costo: costo(), hoy: HOY, quien: ADMIN, cuando: c("09:00"), fecha: HOY, ...mas });

test("el_costo_del_mes_separa_directo_indirecto_y_completo_por_parcela_y_solo_cuenta_lo_de_ese_mes", () => {
  const k = costo();
  assert.deepEqual(k.renglones.map(r => [r.nombre, r.directo, r.indirecto, r.completo]), [["El Bajío", 400, 50, 450], ["La Loma", 1540, 200, 1740]]);
  assert.equal(k.directo, 1940); assert.equal(k.indirecto, 250); assert.equal(k.completo, 2190);
  assert.equal(k.pendiente, 600, "lo pendiente de distribuir se dice aparte; no se reparte para que cuadre"); assert.equal(k.noProduccion, 30);
});

test("los_gastos_generales_van_aparte_de_las_parcelas_y_el_total_del_rancho_no_cuenta_nada_dos_veces", () => {
  const k = costo();
  assert.deepEqual(k.generales.porCategoria, [{ categoria: "servicios", monto: 1200, n: 2 }, { categoria: "administrativo", monto: 200, n: 1 }]);
  assert.equal(k.generales.total, 1400, "lo del vehículo ya viene en los indirectos y no se repite aquí");
  assert.equal(k.paraAlmacen, 5000, "una compra para el almacén no es gasto hasta que se usa"); assert.equal(k.completo, 2190, "los gastos generales no se reparten a las parcelas");
  assert.equal(k.rancho, 2190 + 600 + 30 + 1400, "producción + pendiente de distribuir + no producción + generales; la compra del almacén queda fuera");
  const c1 = cerrar([]).evento;
  assert.equal(c1.datos.rancho, 4220); assert.equal(c1.datos.generales.total, 1400);
  const a = ajustesPosteriores(c1, costo({ egresos: [{ fecha: "2026-11-25", monto: 150, categoria: "otro" }] }));
  assert.equal(a.hay, true); assert.equal(a.generales, 150 - 1400);
});

test("un_mes_no_se_cierra_antes_de_que_termine_ni_dos_veces_y_lo_cierra_quien_tiene_el_permiso", () => {
  assert.equal(cerrar([], { hoy: "2026-11-30" }).ok, false);
  assert.equal(cerrar([], { quien: ENC }).ok, false);
  assert.equal(cerrar([], { permitido: false }).ok, false, "entrar como administrador en un aparato sin el permiso no basta");
  assert.equal(cerrar([], { quien: ENC, permitido: true }).ok, true);
  const r = cerrar([]);
  assert.ok(r.ok); assert.equal(r.evento.datos.completo, 2190); assert.equal(r.evento.datos.pendiente, 600); assert.match(r.avisos[0], /1 importe pendiente de distribuir\. Queda anotado/);
  assert.equal(estadoDeMes([r.evento], "2026-11").estado, "cerrado"); assert.equal(estadoDeMes([r.evento], "2026-10").estado, "abierto");
  assert.equal(cerrar([r.evento]).ok, false); assert.deepEqual(mesesCerrados([r.evento]), ["2026-11"]);
});

test("una_compra_capturada_tarde_no_cambia_la_foto_del_cierre_sale_como_ajuste_posterior", () => {
  const c1 = cerrar([]).evento;
  const hoy = costo({ actividades: [...ACTS, { parcelaId: "p1", fecha: "2026-11-20", costoTotal: 250 }], indirectos: { ...IND, partes: [...IND.partes, { parcelaId: "p2", fecha: "2026-11-18", monto: 600, fuente: "personal" }], pendientes: IND.pendientes.slice(1) } });
  const a = ajustesPosteriores(c1, hoy);
  assert.equal(a.hay, true);
  assert.deepEqual(a.lista.map(x => [x.nombre, x.directo, x.indirecto, x.era, x.es]), [["El Bajío", 0, 600, 450, 1050], ["La Loma", 250, 0, 1740, 1990]]);
  assert.equal(a.total, 850); assert.equal(a.pendiente, -600, "lo que estaba pendiente ya se distribuyó");
  assert.equal(c1.datos.completo, 2190, "las cifras originales siguen ahí"); assert.equal(ajustesPosteriores(c1, costo()).hay, false);
});

test("reabrir_pide_motivo_y_el_cierre_nuevo_es_otra_version_la_anterior_se_conserva", () => {
  const c1 = cerrar([]).evento;
  assert.equal(reabrirMes({ eventos: [c1], mes: "2026-11", motivo: "", quien: ADMIN, cuando: c("10:00"), fecha: HOY }).ok, false);
  assert.equal(reabrirMes({ eventos: [], mes: "2026-11", motivo: "x", quien: ADMIN, cuando: c("10:00"), fecha: HOY }).ok, false);
  const re = reabrirMes({ eventos: [c1], mes: "2026-11", motivo: "llegó la factura del diésel", quien: ADMIN, cuando: c("10:00"), fecha: HOY }).evento;
  assert.equal(estadoDeMes([c1, re], "2026-11").estado, "reabierto");
  assert.equal(cerrar([c1, re], { cuando: c("11:00") }).ok, false, "el cierre nuevo dice qué cambió");
  const c2 = cerrar([c1, re], { cuando: c("11:00"), motivo: "con el diésel" }).evento;
  const s = estadoDeMes([c1, re, c2], "2026-11");
  assert.equal(s.estado, "cerrado"); assert.equal(s.cierre.version, 2); assert.equal(s.cierres.length, 2); assert.equal(c2.origen, c1.id);
});

test("el_trabajo_de_bodega_entra_al_cierre_el_de_un_cultivo_como_directo_y_el_general_como_gasto_general", () => {
  const actividades = [{ fecha: "2026-11-10", parcelaId: "p1", costoTotal: 1000 },
    { fecha: "2026-11-11", parcelaId: "", esBodega: true, cultivoBodega: "Ajo", costoTotal: 800 }, { fecha: "2026-11-12", parcelaId: "", esBodega: true, cultivoBodega: "Ajo", costoTotal: 200 },
    { fecha: "2026-11-13", parcelaId: "", esBodega: true, cultivoBodega: "__general__", costoTotal: 300 }, { fecha: "2026-11-14", parcelaId: "", costoTotal: 50 }, { fecha: "2026-12-01", parcelaId: "", esBodega: true, cultivoBodega: "Ajo", costoTotal: 9999 }];
  const k = costoDelMes({ mes: "2026-11", parcelas: [{ id: "p1", nombre: "Uno" }], actividades, egresos: [{ fecha: "2026-11-05", monto: 900, categoria: "servicios" }] });
  assert.equal(k.completo, 1000, "la parcela no sube por el trabajo de bodega");
  assert.deepEqual(k.bodega, { porCultivo: [{ cultivo: "Ajo", monto: 1000, n: 2 }], total: 1000 });
  assert.deepEqual(k.generales.porCategoria, [{ categoria: "servicios", monto: 900, n: 1 }, { categoria: "bodega_general", monto: 300, n: 1 }]);
  assert.deepEqual(k.sinParcela, { total: 50, n: 1, insumosDirectos: 0 }, "una actividad sin parcela ni bodega queda a la vista");
  assert.equal(k.rancho, 1000 + 1000 + 300 + 50 + 900, "antes el total del rancho salía corto: no veía nada sin parcela");
});

test("una_compra_del_personal_sin_parcela_tambien_entra_al_cierre_como_gasto_general_o_como_compra_del_almacen", () => {
  const compras = [{ fecha: "2026-11-06", monto: 300, estado: "aprobada", descripcion: "Refacciones" }, { fecha: "2026-11-07", monto: 999, estado: "pendiente" }, { fecha: "2026-11-08", monto: 250, estado: "aprobada", parcelaId: "p1" },
    { id: "co-urea", fecha: "2026-11-09", monto: 5000, estado: "aprobada", afectaInventario: true, items: [{ insumoId: "urea", cantidad: 10 }] }];
  const k = costoDelMes({ mes: "2026-11", parcelas: [{ id: "p1", nombre: "Uno" }], compras });
  assert.equal(k.directo, 250, "la que trae parcela sigue siendo directa de esa parcela");
  assert.deepEqual(k.generales.porCategoria, [{ categoria: "compras_personal", monto: 300, n: 1 }], "la pendiente no cuenta; la aprobada sin parcela es gasto general");
  assert.equal(k.porValuar, 5000, "la mercancía que todavía no se recibe ni se valúa no es gasto ni inventario: está por valuar"); assert.equal(k.paraAlmacen, 0); assert.equal(k.rancho, 550);
  const ya = costoDelMes({ mes: "2026-11", parcelas: [{ id: "p1", nombre: "Uno" }], compras, recibidas: [{ compraId: compras[3].id, i: 0, cantidad: 10, costoUnit: 480, valor: 4800 }] });
  assert.equal(ya.paraAlmacen, 4800, "ya recibida y valuada: es inventario"); assert.equal(ya.porValuar, 0);
  assert.equal(ya.generales.porCategoria.find(g => g.categoria === "compras_personal").monto, 500, "y lo que sobra del comprobante (un flete) es gasto general");
});

test("un_gasto_de_insumos_no_se_supone_del_almacen_si_nadie_lo_dijo_queda_por_clasificar", () => {
  const eg = (mas) => ({ fecha: "2026-11-10", monto: 1000, categoria: "insumos", ...mas });
  const k = costoDelMes({ mes: "2026-11", egresos: [eg({}), eg({ destinoInsumo: "inventario" }), eg({ destinoInsumo: "general" }), eg({ destinoInsumo: "produccion" }), eg({ destinoInsumo: "otro" })] });
  assert.equal(k.porClasificar.monto, 1000); assert.equal(k.porClasificar.n, 1);
  assert.equal(k.paraAlmacen, 1000, "sólo lo que se dijo que entró al almacén");
  assert.equal(k.generales.porCategoria.find(c => c.categoria === "insumos_general").monto, 1000);
  assert.equal(k.generales.porCategoria.find(c => c.categoria === "otro").monto, 1000);
  assert.equal(k.sinParcela.insumosDirectos, 1000, "lo usado directo en producción es costo, aunque no diga parcela");
  assert.equal(k.rancho, 3000, "lo por clasificar y lo del almacén no están en el total");
});

test("un_periodo_que_no_es_un_mes_se_cuenta_con_las_mismas_reglas_y_dos_meses_juntos_suman_lo_de_cada_uno", () => {
  const base = { parcelas: PARCELAS, actividades: ACTS, egresos: [{ parcelaId: "p2", fecha: "2026-11-12", monto: 100 }, { fecha: "2026-11-05", monto: 900, categoria: "servicios" }, { fecha: "2026-12-01", monto: 888, categoria: "servicios" },
    { fecha: "2026-11-08", monto: 5000, categoria: "insumos", destinoInsumo: "inventario" }], indirectos: IND };
  const nov = costoDelMes({ mes: "2026-11", ...base }), dic = costoDelMes({ mes: "2026-12", ...base }), oct = costoDelMes({ mes: "2026-10", ...base });
  const tres = costoDelMes({ desde: "2026-10-01", hasta: "2026-12-31", ...base });
  assert.equal(tres.rancho, oct.rancho + nov.rancho + dic.rancho, "un trimestre es la suma de sus tres meses: ni un peso más, ni uno menos");
  assert.equal(tres.paraAlmacen, 5000, "lo comprado para el almacén se enseña aparte");
  assert.ok(tres.rancho < 5000 + oct.rancho + nov.rancho + dic.rancho, "y no se suma como gasto: cuenta cuando se usa");
  const semana = costoDelMes({ desde: "2026-11-24", hasta: "2026-11-30", ...base });
  assert.equal(semana.completo, 500 + 200, "la semana sólo cuenta sus siete días: la actividad del 30 y su indirecto");
  assert.equal(semana.desde, "2026-11-24"); assert.equal(semana.hasta, "2026-11-30");
  assert.equal(nov.desde, undefined, "el cierre de un mes entero guarda la misma foto de siempre");
});

// 25 dic: el cierre de mes decía «caja_raya» y el asistente «almacen uso general»: la clave con que se guarda, no el nombre.
test("los_gastos_generales_salen_con_su_nombre_y_no_con_su_clave", () => {
  assert.equal(nombreDeGasto("caja_raya"), "gastos chicos de la caja de la raya"); assert.equal(nombreDeGasto("bodega_general"), "trabajo general de la bodega"); assert.equal(nombreDeGasto("almacen_uso_general"), "insumos de uso general del rancho");
  assert.equal(nombreDeGasto("otra_cosa_nueva"), "otra cosa nueva", "lo que no tiene nombre, al menos sin rayas bajas"); assert.equal(nombreDeGasto(""), "sin decir de qué");
});

// 25 dic: «¿cuánto se ha gastado en la bodega este año?» contaba como «trabajos generales de bodega» los que eran del rancho: supervisar,
// el chofer, los mandados, arreglar maquinaria y el ganado. De la bodega era una parte muy chica.
test("el_trabajo_general_del_rancho_no_se_le_carga_a_la_bodega", () => {
  const g = (costoTotal, dr) => ({ fecha: "2026-11-13", parcelaId: null, esBodega: true, cultivoBodega: "__general__", costoTotal, ...(dr ? { _deRaya: dr } : {}) });
  const k = costoDelMes({ mes: "2026-11", actividades: [g(500, { lugar: "GEN" }), g(120, { general: { que: "general" } }), g(300, { general: { que: "mantenimiento" } }), g(200, { general: { que: "ganado" } }), g(100, { lugar: "BOD", general: { que: "bodega" } }), g(50)] });
  assert.deepEqual(k.generales.porCategoria.map(x => [nombreDeGasto(x.categoria), x.monto, x.n]), [["trabajo general del rancho", 620, 2], ["mantenimiento y reparaciones", 300, 1], ["ganado y pastura", 200, 1], ["trabajo general de la bodega", 150, 2]]);
  assert.equal(k.generales.total, 1270); assert.equal(k.rancho, 1270, "es el mismo dinero, con su nombre");
  assert.equal(sumarTrabajoGeneral(k.generales), 1270, "lo que en Resultados va dentro de la nómina"); assert.equal(sumarTrabajoGeneral(null), 0);
});
test("cada_categoria_de_gasto_que_puede_llegar_al_cierre_tiene_su_nombre", async () => {
  const { CATEGORIAS_DE_EGRESO } = await import("./categoriasDeDinero.js"), deInsumos = "insumos";   // «insumos» nunca llega así: llega como almacén, producción, uso general u otro
  for (const k of [...CATEGORIAS_DE_EGRESO.map(c => c[0]).filter(c => c !== deInsumos), "insumos_general", "maquinaria_no_productiva", "maquinaria_diferencia", "laboral_bajas", "bonos", "sueldos_socios", "caja_chica", "caja_raya", "compras_personal", "almacen_mermas", "almacen_ajustes"]) assert.ok(NOMBRE_DE_GASTO[k] && !/_/.test(NOMBRE_DE_GASTO[k]), `falta el nombre de «${k}»`);
});
