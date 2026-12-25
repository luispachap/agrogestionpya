import { test } from "node:test";
import assert from "node:assert/strict";
import { loQuePaso, cabezaDeParcela, cuantosPorClase, textoDeNota, loUltimoAqui } from "./laParcela.js";

const P = { id: "pa1763500000000ab12cd3", nombre: "PARCELA INVENTADA", ranchoId: "ra1", hectareas: "4.5" };
const evt = (id, tipo, fecha, datos) => ({ id, tipo, fecha, cuando: fecha + "T10:00:00Z", datos, _validacion: "autorizado" });

test("la_pagina_de_la_parcela_junta_trabajo_aplicaciones_riegos_revisiones_y_notas_lo_mas_nuevo_primero", () => {
  const linea = loQuePaso({
    parcelaId: P.id, parcelas: [P],
    actividades: [
      { id: "a1", parcelaId: P.id, fecha: "2026-12-10", tipo: "Deshierbe", costoTotal: 300, _deRaya: { cuenta: { personas: 1 } } },
      { id: "a2", parcelaId: P.id, fecha: "2026-12-10", tipo: "Deshierbe", costoTotal: 300, _deRaya: { cuenta: { personas: 1 } } },
      { id: "a3", parcelaId: "otra", fecha: "2026-12-11", tipo: "Riego", costoTotal: 100 },
      { id: "a4", parcelaId: P.id, fecha: "2026-12-12", tipo: "Barbecho", costoTotal: 50, cancelado: true },
    ],
    aplicaciones: [{ id: "ap1", parcelaId: P.id, fecha: "2026-12-11", tipo: "Fungicida", productos: [{ nombre: "PRODUCTO INVENTADO" }] },
                   { id: "ap2", parcelaId: P.id, fecha: "2026-12-12", tipo: "Fungicida", cancelado: true }],
    bitacora: [{ id: "b1", parcelaId: P.id, fecha: "2026-12-09", tipo: "Plaga", texto: "Se ve trips en la orilla" }],
    eventos: [],
  });
  assert.deepEqual(linea.map(x => [x.fecha, x.clase]), [["2026-12-11", "aplicacion"], ["2026-12-10", "actividad"], ["2026-12-09", "nota"]]);
  assert.equal(linea[1].detalle, "2 personas", "un día de trabajo de varias personas es un solo renglón");
  assert.equal(linea[1].costo, 600);
  assert.equal(linea[0].detalle, "PRODUCTO INVENTADO");
  assert.deepEqual(cuantosPorClase(linea), { actividad: 1, aplicacion: 1, riego: 0, revision: 0, nota: 1 });
});

test("la_cabeza_de_la_parcela_dice_el_cultivo_de_hoy_y_de_donde_salio", () => {
  const s = { id: "s1", parcelaId: P.id, cultivoNombre: "Ajo", fechaSiembra: "2026-10-01", estado: "activa" };
  const c = cabezaDeParcela({ parcela: P, ranchos: [{ id: "ra1", nombre: "RANCHO INVENTADO" }], siembras: [s], hoy: "2026-12-17" });
  assert.equal(c.cultivo, "Ajo"); assert.equal(c.deDonde, "calendario"); assert.equal(c.dias, 77); assert.equal(c.hectareas, 4.5); assert.equal(c.rancho, "RANCHO INVENTADO");
  const sin = cabezaDeParcela({ parcela: { ...P, hectareas: 0, cultivo: "" }, siembras: [], hoy: "2026-12-17" });
  assert.equal(sin.cultivo, null, "lo que no se sabe no se inventa"); assert.equal(sin.deDonde, "nadie"); assert.equal(sin.hectareas, null);
  assert.equal(cabezaDeParcela({ parcela: { ...P, cultivo: "Maíz" }, siembras: [], hoy: "2026-12-17" }).deDonde, "anotado");
  assert.equal(cabezaDeParcela({ parcela: { ...P, cultivo: "En descanso" }, siembras: [], hoy: "2026-12-17" }).deDonde, "descanso", "que descansa no es un cultivo anotado: alguien dijo que no hay nada sembrado");
});

test("la_pagina_de_la_parcela_no_toca_dinero_ni_escribe_nada", async () => {
  const { readFileSync } = await import("node:fs");
  const t = readFileSync(new URL("./laParcela.js", import.meta.url), "utf8");
  assert.ok(!/\badd\(|\bupd\(|setData|pago_personal|egresos/.test(t));
});

test("una_revision_de_rutina_sale_con_lo_que_se_vio", () => {
  const vis = evt("vi1", "visita_campo", "2026-12-15", { parcelaId: P.id, clase: "rutina", puntos: [{ n: 1 }] });
  const mue = evt("mu1", "muestra_campo", "2026-12-15", { visitaId: "vi1", punto: 1, vio: ["plaga"] });
  const linea = loQuePaso({ parcelaId: P.id, parcelas: [P], eventos: [vis, mue] });
  assert.equal(linea.length, 1); assert.equal(linea[0].clase, "revision"); assert.match(linea[0].detalle, /agrónomo/);
});

test("una_nota_dicha_al_asistente_se_lee_en_la_parcela_y_no_sale_en_blanco", () => {
  // El asistente la guarda en `nota`; la que se escribe en la parcela, en `texto`.
  const l = loQuePaso({ parcelaId: "p1", bitacora: [{ id: "b1", parcelaId: "p1", fecha: "2026-12-01", nota: "Se vio plaga en la orilla" }, { id: "b2", parcelaId: "p1", fecha: "2026-12-02", texto: "Se regó de más" }] });
  assert.deepEqual(l.map(x => x.detalle), ["Se regó de más", "Se vio plaga en la orilla"]); assert.equal(textoDeNota(null), "");
});

// 25 dic: el trabajo de dos personas en una parcela decía el nombre de la primera con el dinero de las dos.
test("lo_que_se_hizo_en_una_parcela_dice_cuantos_fueron_y_no_solo_el_primero", () => {
  const act = (id, quien, mas = {}) => ({ id, parcelaId: P.id, fecha: "2026-12-22", tipo: "Limpieza", costoTotal: 500, trabajadorNombre: quien, registradoPor: { tipo: "trabajador", id: `t-${quien}`, nombre: quien }, _deEventos: ["x"], ...mas });
  const de = (actividades) => loQuePaso({ parcelaId: P.id, parcelas: [P], actividades }).map(x => [x.detalle, x.costo]);
  assert.deepEqual(de([act("a", "UNO"), act("b", "DOS")]), [["2 personas", 1000]]);
  assert.deepEqual(de([act("a", "UNO"), act("b", "UNO")]), [["UNO", 1000]], "la misma persona en dos cortes es una");
  assert.deepEqual(de([act("a", "CUADRILLA INVENTADA", { cuadrilla_personas: 12 })]), [["12 personas", 500]]);
  const raya = (id, quien, personas) => ({ id, parcelaId: P.id, fecha: "2026-12-10", tipo: "Deshierbe", costoTotal: 300, trabajadorNombre: quien, _deRaya: { cuenta: personas ? { personas } : undefined } });
  assert.deepEqual(de([raya("r1", "UNO"), raya("r2", "UNO"), raya("r3", "GRUPO", 10)]), [["11 personas", 900]], "en la raya también: dos renglones suyos el mismo día son una persona");
});

test("la_gente_que_esta_en_la_tabla_del_dia_sale_en_su_parcela_aunque_le_falten_sus_horas", () => {
  const ev = (id, fecha, ids, datos) => ({ id, tipo: "asignacion", estado: "vigente", cuando: `${fecha}T13:00:00.000Z`, capturado: `${fecha}T14:00:00.000Z`, fecha, quien: { id: "u1", nombre: "X" }, datos: { corte: "c1", trabajadorIds: ids, ...datos } });
  const l = loQuePaso({ parcelaId: P.id, parcelas: [P], actividades: [], eventos: [ev("e1", "2026-12-23", ["t1", "t2"], { parcelaId: P.id, actividad: "Aflojar hule" }), ev("e2", "2026-12-23", ["t3"], { parcelaId: "otra", actividad: "Riego" })] });
  assert.deepEqual(l.map(x => [x.fecha, x.clase, x.que, x.detalle, x.costo]), [["2026-12-23", "actividad", "Aflojar hule", "2 personas · falta su entrada y su salida", null]]);
});

test("lo_ultimo_que_se_trabajo_en_una_parcela_es_lo_ultimo_aunque_le_falten_sus_horas_o_nadie_haya_dicho_de_que_cultivo_era", () => {
  const act = (id, fecha, tipo, quien, parcelaId = "p1") => ({ id, fecha, tipo, parcelaId, trabajadorNombre: quien, costoMO: 1, costoTotal: 1, _deRaya: {} });
  const pinta = (id, fecha, ids, actividad) => ({ id, tipo: "asignacion", estado: "vigente", cuando: `${fecha}T13:00:00.000Z`, capturado: `${fecha}T14:00:00.000Z`, fecha, quien: { id: "u1", nombre: "X" }, datos: { corte: "c1", trabajadorIds: ids, parcelaId: "p1", actividad } });
  const ciclos = new Map([["p1", { nombre: "Frijol 2026", cultivo: "Frijol", hasta: "2026-11-21" }]]), con = (actividades, eventos = []) => loUltimoAqui({ parcelas: [{ id: "p1" }, { id: "p2" }], ciclos, actividades, eventos });
  const delCiclo = [act("a", "2026-11-21", "Trillar", "UNO")], pintado = [pinta("e1", "2026-12-23", ["t1", "t2"], "Aflojar hule"), pinta("e2", "2026-12-23", ["t3"], "Riego"), pinta("e3", "2026-12-20", ["t3"], "Riego")];
  assert.deepEqual(con(delCiclo).get("p1"), { que: "", fecha: "2026-11-21", sinHoras: false, ciclo: ciclos.get("p1") }); assert.equal(con(delCiclo).get("p2"), null, "de la que no se sabe nada no se dice nada");
  assert.deepEqual(con(delCiclo, pintado).get("p1"), { que: "Aflojar hule (2 personas) y Riego (1 persona)", fecha: "2026-12-23", sinHoras: true, ciclo: ciclos.get("p1") });
  // Un trabajo posterior del que nadie ha dicho de qué cultivo era: decía que lo último era lo del ciclo, de un mes antes.
  assert.deepEqual(con([...delCiclo, act("b", "2026-12-01", "Rastreo", "UNO"), act("c", "2026-12-01", "Rastreo", "DOS")]).get("p1"), { que: "Rastreo (2 personas)", fecha: "2026-12-01", sinHoras: false, ciclo: ciclos.get("p1") });
  assert.deepEqual(con([act("d", "2026-12-02", "Riego", "UNO", "p2")]).get("p2"), { que: "Riego (1 persona)", fecha: "2026-12-02", sinHoras: false, ciclo: null });
});

// 25 dic: el mapa decía «179 días desde la siembra» contando desde que se subsoló.
test("los_dias_de_una_siembra_de_la_raya_se_cuentan_desde_que_se_sembro_y_si_no_se_sabe_no_se_dicen", () => {
  const s = { id: "s1", parcelaId: P.id, cultivoNombre: "Ajo", fechaSiembra: "2026-06-29", fechaCosechaEstimada: "2027-07-31", estado: "activa", deLaRaya: { desde: "2026-06-29", hasta: "2026-11-13" } }, dias = (x) => cabezaDeParcela({ parcela: P, ranchos: [], siembras: [x], hoy: "2026-12-25" }).dias;
  assert.equal(dias({ ...s, _sembrado: { desde: "2026-08-28", hasta: "2026-09-17" } }), 119); assert.equal(dias({ ...s, _sembrado: null }), null);
});
