import { test } from "node:test";
import assert from "node:assert/strict";
import { corregirEvento } from "./eventos.js";
import { datosDeFicha, fichaDePozo, pozosDe, pozoDeParcela, nuevoRiego, leerRiego, riegosDe, ultimoRiego, trabajosDeRiego, riegosSinParcela, nuevoReciboCFE, cruzarConCFE } from "./riego.js";

const Q = { id: "u1", nombre: "ADMIN DE PRUEBA" };
const ev = (r) => { assert.equal(r.ok, true, r.dice); return r.evento; };
const pozo = ev(fichaDePozo({ nombre: "POZO INVENTADO", parcelaIds: ["p1"], lps: 25, lpsDe: "aforo", kw: 55, tarifaKwh: 1.2, quien: Q, cuando: "2026-12-01T10:00:00Z", fecha: "2026-12-01", azar: 0.1 }));
const parcelas = [{ id: "p1", nombre: "PARCELA UNO", hectareas: 9 }, { id: "p2", nombre: "PARCELA DOS", hectareas: 4 }];

test("sin_saber_de_donde_salio_el_gasto_no_se_guarda", () => {
  assert.equal(fichaDePozo({ nombre: "X", lps: 25, quien: Q, cuando: "2026-12-01T10:00:00Z", fecha: "2026-12-01" }).ok, false);
  assert.equal(fichaDePozo({ nombre: "X", quien: Q, cuando: "2026-12-01T10:00:00Z", fecha: "2026-12-01" }).ok, true, "sin gasto se puede: queda «no se sabe»");
});

test("de_cinco_horas_de_bomba_salen_litros_lamina_kwh_y_costo", () => {
  const r = leerRiego(ev(nuevoRiego({ parcelaId: "p1", pozoId: pozo.id, horas: 5, quien: Q, cuando: "2026-12-05T10:00:00Z", fecha: "2026-12-05" })), { pozos: pozosDe([pozo]), parcelas });
  assert.equal(r.litros, 450000);         // 25 L/s × 3600 × 5
  assert.equal(r.lamina, 5);              // 450,000 L / 90,000 m²
  assert.equal(r.kwh, 275);
  assert.equal(r.costo, 330);
  assert.deepEqual(r.faltan, []);
});

test("sin_aforo_los_litros_no_se_saben_no_se_suponen_por_el_tubo", () => {
  const sin = ev(fichaDePozo({ nombre: "POZO SIN AFORO", parcelaIds: ["p2"], kw: 30, quien: Q, cuando: "2026-12-01T10:00:00Z", fecha: "2026-12-01", azar: 0.2 }));
  const r = leerRiego(ev(nuevoRiego({ parcelaId: "p2", pozoId: sin.id, horas: 4, quien: Q, cuando: "2026-12-05T10:00:00Z", fecha: "2026-12-05" })), { pozos: pozosDe([sin]), parcelas });
  assert.equal(r.litros, null); assert.equal(r.lamina, null);
  assert.equal(r.kwh, 120); assert.equal(r.costo, null);
  assert.ok(r.faltan.some(f => /aforo/.test(f)) && r.faltan.some(f => /kWh/.test(f)));
});

test("el_pozo_de_una_parcela_y_los_dias_desde_el_ultimo_riego", () => {
  assert.equal(pozoDeParcela(pozosDe([pozo]), "p1").nombre, "POZO INVENTADO");
  const rs = riegosDe([pozo, ev(nuevoRiego({ parcelaId: "p1", pozoId: pozo.id, horas: 5, quien: Q, cuando: "2026-12-01T10:00:00Z", fecha: "2026-12-01" }))], { pozos: pozosDe([pozo]), parcelas });
  const u = ultimoRiego(rs, parcelas, "2026-12-08");
  assert.equal(u[0].parcela, "PARCELA DOS"); assert.equal(u[0].dias, null, "nunca regada va primero y lo dice");
  assert.equal(u[1].dias, 7);
});

test("horas_fuera_de_rango_no_entran", () => {
  assert.equal(nuevoRiego({ parcelaId: "p1", pozoId: "x", horas: 30, quien: Q, cuando: "2026-12-05T10:00:00Z", fecha: "2026-12-05" }).ok, false);
});

test("el_recibo_de_cfe_se_cruza_con_las_horas_y_avisa_sin_acusar", () => {
  const pz = pozosDe([pozo]);
  const rs = riegosDe([ev(nuevoRiego({ parcelaId: "p1", pozoId: pozo.id, horas: 10, quien: Q, cuando: "2026-11-10T10:00:00Z", fecha: "2026-11-10" }))], { pozos: pz, parcelas });
  const recibo = ev(nuevoReciboCFE({ pozoId: pozo.id, desde: "2026-11-01", hasta: "2026-11-30", kwh: 1100, importe: 1320, quien: Q, cuando: "2026-12-02T10:00:00Z", fecha: "2026-12-02" }));
  const c = cruzarConCFE(recibo, rs, pz);
  assert.equal(c.kwhCalculado, 550);
  assert.equal(c.cuadra, false);
  assert.match(c.dice, /faltan unas 10 horas/);
  assert.ok(!/robo|rob/i.test(c.dice));
  const ok = cruzarConCFE(ev(nuevoReciboCFE({ pozoId: pozo.id, desde: "2026-11-01", hasta: "2026-11-30", kwh: 600, quien: Q, cuando: "2026-12-02T10:00:00Z", fecha: "2026-12-02" })), rs, pz);
  assert.equal(ok.cuadra, true);
});

test("corregir_la_ficha_del_pozo_no_deja_huerfanos_sus_riegos", () => {
  const r = ev(nuevoRiego({ parcelaId: "p1", pozoId: pozosDe([pozo])[0].id, horas: 5, quien: Q, cuando: "2026-12-05T10:00:00Z", fecha: "2026-12-05" }));
  const c = corregirEvento(pozo, { datos: datosDeFicha(pozo, { lps: 30 }) }, { motivo: "Aforo nuevo", quien: Q, cuando: "2026-12-06T10:00:00Z", azar: 0.3 });
  const pz = pozosDe([c.anterior, c.nuevo]);
  assert.equal(pz.length, 1); assert.equal(pz[0].lps, 30);
  assert.equal(leerRiego(r, { pozos: pz, parcelas }).litros, 540000);
});

import { gastoDelRecibo, egresoDelRecibo } from "./riego.js";
test("el_recibo_de_la_luz_encuentra_su_gasto_aunque_se_haya_tecleado_aparte", () => {
  const recibo = { id: "r1", datos: { importe: 4321.5, desde: "2026-10-01", hasta: "2026-10-31" } }, g = (mas) => ({ id: "e", fecha: "2026-11-20", monto: 4321.5, concepto: "LUZ", ...mas });
  assert.equal(gastoDelRecibo(recibo, [g()])?.id, "e", "mismo importe, a veinte días"); assert.equal(gastoDelRecibo(recibo, [g({ fecha: "2026-12-20" })]), null, "a cincuenta días ya no"); assert.equal(gastoDelRecibo(recibo, [g({ cancelado: true })]), null, "uno cancelado no es su gasto");
  assert.equal(gastoDelRecibo(recibo, [g({ reciboCfeId: "otro" })]), null, "ese gasto ya es de otro recibo"); assert.equal(gastoDelRecibo(recibo, [g(), g({ id: "suyo", monto: 1, reciboCfeId: "r1" })])?.id, "suyo", "el ligado manda");
  const e = egresoDelRecibo(recibo, "UNO", { fecha: "2026-11-05" }); assert.deepEqual([e.monto, e.fecha, gastoDelRecibo(recibo, [e])?.id], [4321.5, "2026-11-05", e.id]);
});

// 25 dic: con un año de riegos en la raya, la app contestaba «no hay ningún riego registrado» y ponía todas las parcelas sin riego: sólo leía lo anotado en Riego.
test("el_trabajo_de_regar_de_la_raya_y_de_la_tabla_del_dia_dice_cuando_se_rego", () => {
  const actividades = [{ id: "a", tipo: "Riego", parcelaId: "p1", fecha: "2026-12-04", costoMO: 5, _deRaya: {} }, { id: "b", tipo: "Riego", parcelaId: "p1", fecha: "2026-12-04", costoMO: 5, _deRaya: {} }, { id: "c", tipo: "Deshierbe", parcelaId: "p1", fecha: "2026-12-06", costoMO: 5 },
    { id: "d", tipo: "Riego", parcelaId: "", fecha: "2026-12-07", costoMO: 5, _deRaya: {} }, { id: "e", tipo: "Riego", parcelaId: "p1", fecha: "2026-12-07", costoMO: 5, cancelado: true }, { id: "f", tipo: "Reparar sistema de riego", parcelaId: "p2", fecha: "2026-12-07", costoMO: 5 }];
  const tabla = { id: "e1", tipo: "asignacion", estado: "vigente", cuando: "2026-12-05T13:00:00.000Z", capturado: "2026-12-05T14:00:00.000Z", fecha: "2026-12-05", quien: Q, datos: { corte: "c1", trabajadorIds: ["t1"], parcelaId: "p2", actividad: "Riego" } };
  const t = trabajosDeRiego({ actividades, eventos: [tabla] }); assert.deepEqual(t, [{ parcelaId: "p1", fecha: "2026-12-04" }, { parcelaId: "p2", fecha: "2026-12-05" }], "un renglón por parcela y día; sin parcela no se sabe de cuál, y arreglar la tubería no es regar");
  // Los que no dicen en qué parcela pueden ser de cualquiera: se cuentan los días, para no asegurar que una lleva tanto sin regarse.
  const sin = [...actividades, { id: "g", tipo: "Riego", fecha: "2026-12-07", costoMO: 5, _deRaya: {} }, { id: "h", tipo: "Riego", fecha: "2026-12-03", costoMO: 5, _deRaya: {} }];
  assert.deepEqual(riegosSinParcela({ actividades: sin }), { dias: 2, ultimo: "2026-12-07" }); assert.deepEqual(riegosSinParcela({ actividades: sin, despuesDe: "2026-12-04" }), { dias: 1, ultimo: "2026-12-07" }); assert.deepEqual(riegosSinParcela({ actividades: [] }), { dias: 0, ultimo: "" });
  const anotado = riegosDe([pozo, ev(nuevoRiego({ parcelaId: "p1", pozoId: pozo.id, horas: 5, quien: Q, cuando: "2026-12-01T10:00:00Z", fecha: "2026-12-01" }))], { pozos: pozosDe([pozo]), parcelas });
  const u = new Map(ultimoRiego(anotado, parcelas, "2026-12-08", t).map(x => [x.parcelaId, [x.ultimo, x.dias, x.lamina, x.deTrabajo]]));
  assert.deepEqual(u.get("p1"), ["2026-12-04", 4, null, true], "lo último es el trabajo, y ése no dice cuánta agua fue"); assert.deepEqual(u.get("p2"), ["2026-12-05", 3, null, true]);
  assert.deepEqual(ultimoRiego(anotado, parcelas, "2026-12-08", [{ parcelaId: "p1", fecha: "2026-12-01" }]).find(x => x.parcelaId === "p1"), { parcelaId: "p1", parcela: "PARCELA UNO", ultimo: "2026-12-01", dias: 7, lamina: 5, deTrabajo: false }, "el mismo día manda lo anotado, que trae el agua");
});
