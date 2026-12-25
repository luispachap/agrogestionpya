// El sábado de un jalón: la transferencia de la semana pasada se propone, el resto en efectivo, y la lista firmada es el
// comprobante de la semana. Nada se descuenta solo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { acuerdoDe } from "./prestamos.js";
import { abonoPorPoner, propuestaDePagos, conLoEscrito, registrarPagosDeTodos, registrarPago, guardarListaFirmada, listasFirmadasDe, pagosA, saldoDe } from "./pagos.js";

const ADMIN = { id: "u1", nombre: "Luis", rol: "admin" }, ENC = { id: "enc1", nombre: "Encargado", rol: "encargado" };
const ANA = { tipo: "trabajador", id: "t-ana", nombre: "Ana" }, BETO = { tipo: "trabajador", id: "t-beto", nombre: "Beto" }, CHUY = { tipo: "trabajador", id: "t-chuy", nombre: "Chuy" };
const ANTES = { desde: "2026-11-30", hasta: "2026-12-06" }, ESTA = { desde: "2026-12-07", hasta: "2026-12-13" };
const pago = (a, monto, medio, sem = ANTES) => registrarPago({ permitido: true, a, ...sem, monto, medio, quien: ADMIN, cuando: "2026-12-05T20:00:00Z", fecha: "2026-12-05", azar: Math.random() }).evento;
const sello = { permitido: true, quien: ADMIN, cuando: "2026-12-12T20:00:00Z", fecha: "2026-12-12", azar: 0.3 };

test("se_propone_la_transferencia_de_la_semana_pasada_y_el_resto_en_efectivo", () => {
  const anteriores = [pago(ANA, 2000, "transferencia"), pago(ANA, 1500, "efectivo"), pago(BETO, 3500, "efectivo")];
  const p = propuestaDePagos([{ a: ANA, pendiente: 3500 }, { a: BETO, pendiente: 3200 }, { a: CHUY, pendiente: 0 }], { anteriores });
  assert.equal(p.length, 2, "a quien no se le debe nada no se le propone pago");
  assert.deepEqual([p[0].transferencia, p[0].efectivo, p[0].deLaSemanaPasada], [2000, 1500, true]);
  assert.deepEqual([p[1].transferencia, p[1].efectivo, p[1].deLaSemanaPasada], [0, 3200, false], "quien sólo cobró en efectivo sigue en efectivo");
});

test("si_esta_semana_se_le_debe_menos_que_lo_dispersado_la_transferencia_no_pasa_de_lo_que_falta", () => {
  const p = propuestaDePagos([{ a: ANA, pendiente: 1200 }], { anteriores: [pago(ANA, 2000, "transferencia")] });
  assert.deepEqual([p[0].transferencia, p[0].efectivo, p[0].recortada], [1200, 0, true]);
});

// 25 dic: lo que se escribía en el renglón bajaba el total, salía en la hoja que se firma y en el cierre, y el préstamo seguía igual; y aquí se pagaba completo.
test("un_abono_escrito_y_sin_poner_no_pasa_de_lo_que_debe_ni_de_lo_que_gano", () => {
  const gano = { mo: 583.33, retencion: 0, yaDescontado: 0, saldoPrestamo: 2000 };
  assert.equal(abonoPorPoner("300", gano), 300);
  assert.equal(abonoPorPoner("300.005", gano), 300.01, "en centavos");
  assert.equal(abonoPorPoner("900", gano), 583.33, "no más de lo que ganó");
  assert.equal(abonoPorPoner("900", { ...gano, retencion: 83.33, yaDescontado: 200 }), 300, "ni de lo que le queda después de su retención y de lo ya abonado");
  assert.equal(abonoPorPoner("900", { ...gano, saldoPrestamo: 150 }), 150, "ni de lo que debe");
  for (const nada of ["", null, undefined, "-50", "x", "0"]) assert.equal(abonoPorPoner(nada, gano), 0);
});
test("en_pagar_a_todos_se_dice_lo_que_debe_cada_quien_y_en_que_quedo", () => {
  const p = propuestaDePagos([{ a: ANA, pendiente: 3500, debe: 1500, acuerdo: "El sábado, de sus vacaciones" }, { a: BETO, pendiente: 3200 }]);
  assert.deepEqual(p.map(x => [x.debe, x.acuerdo, x.efectivo]), [[1500, "El sábado, de sus vacaciones", 3500], [0, "", 3200]], "se dice; no se descuenta solo");
  const deuda = (condiciones, abonoSemanal = null, mas = {}) => ({ estado: "activo", monto: 1000, abonado: 0, autorizacion: { condiciones, abonoSemanal }, ...mas });
  assert.equal(acuerdoDe([deuda("Empieza a pagar en mayo"), deuda("Empieza a pagar en mayo"), deuda(" Lo rebaja del aguinaldo. ")]), "Empieza a pagar en mayo · Lo rebaja del aguinaldo", "cada cosa una vez");
  assert.equal(acuerdoDe([deuda("Se paga en 2 semanas", 500)]), "Se paga en 2 semanas", "lo de por semana ya lo dice «Abono acordado»");
  assert.equal(acuerdoDe([deuda("Ya acabó", null, { estado: "pagado" }), deuda("Todo abonado", null, { abonado: 1000 }), deuda(""), { estado: "activo", monto: 5 }]), "", "de lo que ya no debe no se dice nada");
});

// Quien viene en la raya con un nombre que nadie ha ligado: si uno de la lista se llama igual, se pregunta en SU renglón; no se le pone solo.
// 25 dic: con la lista de «Pagar a todos» abierta, el abono que se le ponía abajo a alguien no le llegaba: el total de la semana ya lo descontaba y aquí se le pagaba completo.
test("con_la_lista_abierta_un_abono_o_un_pago_puesto_despues_le_llega_y_lo_que_se_escribio_se_respeta", () => {
  const anteriores = [pago(ANA, 2000, "transferencia")], lista = (deAna, deBeto, escrito) => conLoEscrito(propuestaDePagos([{ a: ANA, pendiente: deAna }, { a: BETO, pendiente: deBeto }], { anteriores }), escrito).map(f => [f.a.nombre, f.pendiente, f.transferencia, f.efectivo]);
  assert.deepEqual(lista(3500, 3200, {}), [["Ana", 3500, "2000", "1500"], ["Beto", 3200, "", "3200"]]);
  assert.deepEqual(lista(2000, 3200, {}), [["Ana", 2000, "2000", "0"], ["Beto", 3200, "", "3200"]], "a Ana se le puso un abono de $1,500 con la lista abierta");
  assert.deepEqual(lista(3500, 0, {}), [["Ana", 3500, "2000", "1500"]], "a Beto ya se le pagó aparte: sale de la lista");
  // La transferencia escrita se queda, y el efectivo que nadie tocó es lo que falte. El efectivo escrito no se mueve: su renglón dice que ya no cuadra.
  assert.deepEqual(lista(3500, 3200, { [BETO.id]: { transferencia: "1200" } })[1], ["Beto", 3200, "1200", "2000"]);
  assert.deepEqual(lista(3500, 3000, { [BETO.id]: { transferencia: "1200" } })[1], ["Beto", 3000, "1200", "1800"]);
  assert.deepEqual(lista(3500, 3000, { [BETO.id]: { efectivo: "3200" } })[1], ["Beto", 3000, "", "3200"]);
  assert.deepEqual(lista(3500, 3200, { [ANA.id]: { transferencia: "" } })[0], ["Ana", 3500, "", "3500"], "borrarla es pagarle todo en efectivo, no volver a la propuesta");
});
test("a_quien_se_llama_igual_que_en_la_raya_se_le_pregunta_y_no_se_le_pone_solo", () => {
  const llave = (n) => String(n).toUpperCase().trim(), sinDecir = [{ nombre: "BETO", transferencia: 2516.6 }, { nombre: "OTRO", transferencia: 900 }], filas = [{ a: ANA, pendiente: 3500 }, { a: BETO, pendiente: 3200 }, { a: CHUY, pendiente: 1000 }];
  const p = propuestaDePagos(filas, { sinDecir, llave });
  assert.deepEqual(p.map(x => [x.quiza, x.transferencia]), [[null, 0], [{ nombre: "BETO", transferencia: 2516.6, disperso: 2516.6 }, 0], [null, 0]]);
  assert.deepEqual(propuestaDePagos([{ a: BETO, pendiente: 1000 }], { sinDecir, llave })[0].quiza, { nombre: "BETO", transferencia: 1000, disperso: 2516.6 }, "se propone no más de lo que se le debe, y se dice lo que de veras se le dispersó");
  assert.equal(propuestaDePagos(filas, { sinDecir, llave, anteriores: [pago(BETO, 500, "transferencia")] })[1].quiza, null, "a quien ya se le sabe su transferencia no se le pregunta");
  assert.ok(propuestaDePagos([...filas, { a: { ...ANA, id: "t-beto2", nombre: "Beto" }, pendiente: 10 }], { sinDecir, llave }).every(x => !x.quiza), "si dos se llaman igual, no se adivina");
  assert.ok(propuestaDePagos(filas).every(x => x.quiza === null));
});

test("registrar_los_de_todos_deja_a_cada_quien_sus_pagos_por_medio_y_su_pendiente_en_cero", () => {
  const filas = propuestaDePagos([{ a: ANA, pendiente: 3500 }, { a: BETO, pendiente: 3200 }], { anteriores: [pago(ANA, 2000, "transferencia")] });
  const r = registrarPagosDeTodos({ filas, ...ESTA, ...sello });
  assert.equal(r.ok, true, r.dice);
  assert.equal(r.personas, 2);
  assert.equal(r.eventos.length, 3, "Ana en dos partes, Beto en una");
  assert.deepEqual(r.porMedio, { transferencia: 2000, efectivo: 4700, otro: 0 });
  assert.equal(r.total, 6700);
  assert.equal(new Set(r.eventos.map(e => e.id)).size, 3, "cada pago con su identificador");
  assert.equal(saldoDe({ corresponde: 3500, pagos: pagosA(r.eventos, ANA, ESTA) }).pendiente, 0);
  assert.ok(r.eventos.every(e => !e.datos.descuento), "no se descuenta nada");
  assert.equal(r.avisos.length, 0, "no se repite «sin comprobante» por cada uno: el comprobante es la lista firmada");
});

test("sin_permiso_no_se_registra_ninguno_y_una_fila_en_cero_se_salta", () => {
  const filas = [{ a: ANA, pendiente: 100, transferencia: 0, efectivo: 100 }, { a: BETO, pendiente: 50, transferencia: 0, efectivo: 0 }];
  assert.equal(registrarPagosDeTodos({ filas, ...ESTA, ...sello, permitido: false, quien: ENC }).ok, false);
  const r = registrarPagosDeTodos({ filas, ...ESTA, ...sello });
  assert.equal(r.personas, 1);
  assert.equal(registrarPagosDeTodos({ filas: [{ a: ANA, pendiente: 100, transferencia: 150, efectivo: -50 }], ...ESTA, ...sello }).ok, false, "un importe negativo no entra");
  const de_mas = registrarPagosDeTodos({ filas: [{ a: ANA, pendiente: 100, transferencia: 100, efectivo: 50 }], ...ESTA, ...sello });
  assert.match(de_mas.avisos.join(" "), /Ana: Se están entregando .*150.*quedaban .*100/, "entregar de más se registra y se dice");
});

test("la_lista_firmada_es_un_hecho_de_la_semana_y_otra_foto_no_borra_la_anterior", () => {
  assert.equal(guardarListaFirmada({ ...ESTA, foto: null, ...sello }).ok, false);
  const a = guardarListaFirmada({ ...ESTA, foto: "archivo:aaa.jpg", ...sello }), b = guardarListaFirmada({ ...ESTA, foto: "archivo:bbb.jpg", nota: "la otra hoja", ...sello, cuando: "2026-12-12T21:00:00Z", azar: 0.4 });
  const l = listasFirmadasDe([a.evento, b.evento], ESTA.desde, ESTA.hasta);
  assert.deepEqual(l.map(e => e.datos.foto), ["archivo:aaa.jpg", "archivo:bbb.jpg"]);
  assert.equal(listasFirmadasDe([a.evento], ANTES.desde, ANTES.hasta).length, 0);
});
