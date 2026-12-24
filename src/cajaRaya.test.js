// La caja de la raya (23 dic): qué es cada renglón y qué cuenta. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cajaDeLaRaya, claseDeRenglon, decirQueEntro, loDichoDeLaCaja } from "./cajaRaya.js";

let n = 0; const ren = (lado, concepto, importe, mas = {}) => ({ clase: "caja_raya", lado, concepto, importe, fecha: "2026-10-10", semana: { desde: "2026-10-05", hasta: "2026-10-10" }, documento: "raya.xlsx", hoja: "10 OCT", renglon: ++n, llave: `k${n}`, ...mas });
const montos = (l) => l.map(x => [x.concepto, x.monto]);

test("cada_renglon_de_la_caja_dice_que_es_como_de_verdad_se_escribe", () => {
  const de = { fondo: ["ME DIO MIGUE PARA RAYAS", "MEDIO", "FITO ME DIO", "SAQUE DE BANCO", "DEJO MI PAPA", "PRESTAMOS PAPA", "PRESTO MI PAPA", "SAQUE DEL BANCO"], saldo: ["COMENSO LA SEMANA", "Inicio la semana con", "FALTO"], abono: ["PAGO FULANO SU PRESTAMO", "ABONO DE FULANO", "Prestamo Fulano"], prestado: ["PRESTE A FULANO", "Préstamo a Fulano", "LE DI PRESTAMO A FULANO"],
    raya: ["DE RAYAS", "RAYAS"], suma: ["TOTAL", "GASTADO"], gasto: ["LE DI A FULANO DEL GAS"], "": ["GAS", "FLETE", "BALEROS", "DE TOMATILLOS"] };
  for (const [clase, frases] of Object.entries(de)) for (const t of frases) assert.equal(claseDeRenglon(t), clase, `«${t}»`);
});

test("solo_cuentan_lo_que_se_gasto_lo_que_abonaron_y_lo_que_se_presto", () => {
  const c = cajaDeLaRaya([ren("entrada", "Inicio la semana con", 4900), ren("entrada", "SAQUE DE BANCO", 50000), ren("entrada", "Prestamo Fulano", 500), ren("salida", "Gas", 500), ren("salida", "Sueldo y Aguinaldo", 46000, { esLaRaya: true }), ren("salida", "Préstamo a Mengano", 300), ren("salida", "TOTAL", 46800)]);
  assert.deepEqual([montos(c.gastos), montos(c.abonos), montos(c.prestado)], [[["Gas", 500]], [["Prestamo Fulano", 500]], [["Préstamo a Mengano", 300]]]);
  assert.equal(c.fondos, 50000); assert.deepEqual([c.totalGastos, c.totalAbonos, c.totalOtras, c.porDecir.length], [500, 500, 0, 0]); assert.deepEqual(montos(c.dejaron), [["SAQUE DE BANCO", 50000]]);
});

test("una_hoja_con_los_lados_volteados_vale_por_el_total_que_escribio_menos_la_raya", () => {
  const c = cajaDeLaRaya([ren("salida", "ME DIO MIGUE PARA RAYAS", 50000), ren("salida", "ABONO DE FULANO", 200), ren("entrada", "GAS", 300), ren("entrada", "DE RAYAS", 47000), ren("entrada", "GASTADO", 47900)]);
  assert.deepEqual(montos(c.gastos), [["Gastos de la semana, según el total que escribió la hoja", 900]]); assert.equal(c.totalAbonos, 200);
});

test("lo_que_entro_sin_decir_de_que_no_es_ingreso_hasta_que_alguien_lo_dice", () => {
  const r = ren("entrada", "DE TOMATILLOS", 6000), sin = cajaDeLaRaya([r]); assert.deepEqual([sin.totalOtras, sin.porDecir.length, sin.otras[0].dicho], [6000, 1, ""]);
  const dice = (que, cuando) => decirQueEntro({ renglon: { llave: r.llave, concepto: r.concepto, monto: r.importe }, que, cultivo: "Tomatillo", quien: { id: "u1", nombre: "ADMIN DE PRUEBA" }, cuando, fecha: "2026-12-23", azar: 0.1 }).evento;
  const con = (...evs) => cajaDeLaRaya([r], loDichoDeLaCaja(evs)), venta = dice("venta", "2026-12-23T18:00:00Z");
  assert.deepEqual([con(venta).otras[0].dicho, con(venta).otras[0].cultivo, con(venta).porDecir.length], ["venta", "Tomatillo", 0]);
  const luego = con(venta, { ...dice("fondo", "2026-12-23T19:00:00Z"), id: "otro" }); assert.deepEqual([luego.otras.length, luego.fondos], [0, 6000], "vale lo último que se dijo");
  assert.equal(decirQueEntro({ renglon: { llave: "x" }, que: "quién sabe", quien: { id: "u" } }).ok, false);
});

test("el_mismo_renglon_no_cuenta_dos_veces_y_lo_que_regreso_se_resta", () => {
  const a = ren("entrada", "ME DIO MIGUE", 10000), b = ren("entrada", "REGRESE A MIGUE", 1000), g = ren("salida", "GAS", 100);
  const c = cajaDeLaRaya([a, b, g, { ...g }]); assert.deepEqual([c.fondos, c.totalGastos], [9000, 100]);
});
