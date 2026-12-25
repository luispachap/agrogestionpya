// «¿Alcanza para la raya?», al asistente: la misma respuesta de la pantalla ¿Alcanza?, y nunca «alcanza» sin saber el saldo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entenderPregunta, contestar } from "./consultas.js";
import { saldosDeBolsas } from "./vigilancia.js";

const HOY = "2026-12-26", PORPAGAR = [{ de: "raya", concepto: "Raya de la semana (lo que falta entregar)", monto: "62688.99" }, { de: "luz", concepto: "Luz de los pozos", monto: "" }, { de: "deuda", concepto: "Proveedor inventado (se vence el 26 dic)", monto: "10000" }];
const pregunta = (frase, data = {}, { pantallas = ["aldia", "contabilidad"], porPagar = PORPAGAR } = {}) => { const e = entenderPregunta(frase); return e && contestar(e, { data, hoy: HOY, pantallasDelRol: pantallas, porPagarDeLaSemana: () => porPagar, rol: "admin" }); };
const bolsa = (nombre, monto, fechaCorte) => ({ id: nombre, nombre, ...(monto == null ? {} : { saldoInicial: { monto, fechaCorte } }) });

test("si_alcanza_para_la_raya_se_contesta_con_la_cuenta_de_su_pantalla", () => {
  const con = { bolsas: [bolsa("Banco inventado", 80000, "2026-12-24"), bolsa("Efectivo", 5000, "2026-12-26")] };
  for (const f of ["¿Alcanza para la raya?", "¿Nos alcanza para el sábado?", "¿me alcanza el dinero para pagar la semana?", "alcanza para la raya", "¿va a alcanzar para la raya?", "¿Completamos la raya?", "¿alcanza?"]) {
    const r = pregunta(f, con); assert.equal(r?.consulta, "alcanza", f); assert.equal(r.irA, "aldia");
    assert.equal(r.texto, "Alcanza. Hay $85,000 y se necesitan $72,688.99: sobran $12,311.01.\nLo que hay:\n· Banco inventado: $80,000 al 24 dic 2026, hace 2 días.\n· Efectivo: $5,000, al día de hoy.\nPor pagar esta semana:\n· Raya de la semana (lo que falta entregar): $62,688.99\n· Proveedor inventado (se vence el 26 dic): $10,000");
  }
  assert.match(pregunta("¿Alcanza para la raya?", { bolsas: [bolsa("Efectivo", 50000, HOY)] }).texto, /^Falta\. Hay \$50,000 y se necesitan \$72,688\.99: faltan \$22,688\.99\./);
});

test("sin_saber_el_saldo_no_se_dice_que_alcanza", () => {
  const nada = pregunta("¿Alcanza para la raya?"); assert.equal(nada.sinDatos, true); assert.match(nada.texto, /^No sé tu saldo\. No hay ninguna bolsa registrada/); assert.match(nada.texto, /Por pagar esta semana:\n· Raya de la semana \(lo que falta entregar\): \$62,688\.99/);
  assert.match(pregunta("¿Alcanza para la raya?", { bolsas: [bolsa("Banco inventado", 90000, "2026-11-20")] }).texto, /^No sé tu saldo\. No se puede contestar: el saldo de Banco inventado es de hace 36 días/);
  assert.match(pregunta("¿Alcanza para la raya?", { bolsas: [bolsa("Efectivo", 100, HOY)] }, { porPagar: [] }).texto, /^Alcanza\. .*\nLo que hay:\n· Efectivo: \$100, al día de hoy\.\nDe lo que la app sabe, no falta nada por pagar esta semana\.$/s);
});

test("cuanto_dinero_hay_dice_los_saldos_y_de_cuando_son", () => {
  const con = { bolsas: [bolsa("Banco inventado", 80000, "2026-12-24"), bolsa("Tarjeta inventada")] };
  for (const f of ["¿Cuánto dinero hay?", "¿Cuánto hay en el banco?", "¿cuánto dinero tenemos?", "¿Cuánto efectivo hay?", "saldo del banco", "¿Qué saldo tenemos en las cuentas?"]) { const r = pregunta(f, con); assert.equal(r?.consulta, "alcanza", f); assert.equal(r.texto, "De lo que se sabe hay $80,000:\n· Banco inventado: $80,000 al 24 dic 2026, hace 2 días.\n· De Tarjeta inventada no se sabe el saldo.", f); }
  assert.match(pregunta("¿Cuánto dinero hay?").texto, /^No hay ninguna bolsa registrada, así que no se sabe cuánto dinero hay\./);
  assert.equal(pregunta("¿Cuánto dinero hay?", con, { pantallas: ["eldia"] }).clase, "sin_permiso", "los saldos no son de todos los perfiles");
});

test("lo_que_no_pregunta_por_el_dinero_no_se_contesta_con_los_saldos", () => {
  for (const f of ["¿alcanza la urea para la aplicación?", "¿Cuánto dinero salió esta semana?", "¿cuánto efectivo necesito para la raya?", "¿Cuánto hay de frijol?", "¿cuánto hay en la bodega?", "ya alcanzamos a terminar Rancho 4", "¿completamos la siembra?"]) assert.notEqual(entenderPregunta(f)?.consulta, "alcanza", f);
});

test("el_saldo_de_una_bolsa_sale_de_su_ultimo_estado_de_cuenta_o_de_su_saldo_inicial", () => {
  const estado = (periodo, saldoFinal, ultima, mas = {}) => ({ confiable: true, periodo, saldoFinal, movimientos: [{ fecha: `${periodo}-03` }, { fecha: ultima }], ...mas });
  const data = { bolsas: [{ id: "b1", nombre: "Banco inventado", saldoInicial: { monto: 100, fechaCorte: "2026-10-31" } }, { id: "b2", nombre: "Otro banco" }, { id: "b3", nombre: "Caja fuerte", saldoInicial: { monto: 700, fechaCorte: "2026-12-01" } }, { id: "b4", nombre: "Sin nada" }],
    estados_cuenta: [estado("2026-11", 900, "2026-11-28", { bolsaId: "b1" }), estado("2026-10", 800, "2026-10-30", { bolsaId: "b1" }), estado("2026-12", 50, "2026-12-10", { banco: "OTRO" }), estado("2026-12", 9999, "2026-12-20", { bolsaId: "b3", confiable: false })] };
  assert.deepEqual(saldosDeBolsas(data), [{ nombre: "Banco inventado", saldo: 900, saldoAl: "2026-11-28" }, { nombre: "Otro banco", saldo: 50, saldoAl: "2026-12-10" }, { nombre: "Caja fuerte", saldo: 700, saldoAl: "2026-12-01" }, { nombre: "Sin nada", saldo: null, saldoAl: null }]);
  assert.equal(saldosDeBolsas({ bolsas: [{ id: "b1", nombre: "B", saldoInicial: { monto: 5, fechaCorte: "2026-12-15" } }], estados_cuenta: [estado("2026-11", 900, "2026-11-28", { bolsaId: "b1" })] })[0].saldo, 5, "un saldo inicial más nuevo que el último estado manda"); assert.deepEqual(saldosDeBolsas({}), []);
});
