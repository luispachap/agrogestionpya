// La hoja de envíos de una cosecha (Luis, 20 dic: «las ventas del chile»). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerHojaDeEnvios, proponerParcelaDeEnvio, salidasDeLaHoja, resumenDeEnvios, fechaDeCelda, categoriaDe, idDeEnvio, loQueYaSeDijoDeLaHoja } from "./hojaDeEnvios.js";
import { corregirEvento, vigentes } from "./eventos.js";
import { nuevaSalida, leerSalida, salidasDe, netoDePesada } from "./salidas.js";
import { rendimientoPorBascula } from "./rendimiento.js";
import * as hoja from "./hojaDeEnvios.js";
import fs from "node:fs";

const HOJAS = [
  { nombre: "Cosecha total", filas: [[null, null, "Superficie (Has)", "1eras"], [null, "Parcela Uno", 10, 500], [null, "La Otra", 5, null]] },
  { nombre: "Cliente A", filas: [["Cosecha de chiles 2026"], [null, "Cliente", "CLIENTE DE PRUEBA"], [null, "Envíos", null, null, null, null, null, null, null, "Pagos"],
    ["Parcela", "Fecha", "Tipo", "Bultos", "Peso", "Precio", "Subtotal", "Peso unitario", null, "Fecha", "Concepto / Tipo", "Monto", null, -100, null, "Parcela", "Tipo", "Peso total"],
    ["Parcela Uno", 46325, "2da", 10, 300, 40, 12000, 30, null, 46325, "Adeudo", 50000, null, null, null, "Parcela Uno", "1era", 500],
    ["Parcela Uno", 46325, "1era", 12, 500, 90, 45000, 41.6, null, "2026-10-31", "Prestamo", 10000],
    ["La Otra", "2026-11-03", "1era", 5, 200.5, 90, 18045, 40],
    ["La Otra", "no es fecha", "1era", 5, 100, 90]] },
  { nombre: "Bodega", filas: [["Cosecha de chiles 2026"], [null, null, "Cliente", "BODEGA DE PRUEBA"], [null, "Parcela", "Fecha", "Tipo", "Bultos", "Peso", "Precio"], [null, "Parcela Uno", "2026-11-05", "1era", 54, 540, null]] },
];
const PARCELAS = [{ id: "p1", nombre: "Parcela Uno", hectareas: 10 }, { id: "p2", nombre: "Rancho 1" }, { id: "p3", nombre: "Rancho 10" }, { id: "p4", nombre: "Otra 1" }, { id: "p5", nombre: "Otra 2" }];
const QUIEN = { id: "u1", nombre: "Admin de prueba" };

test("la_hoja_de_envios_se_lee_por_cliente_parcela_y_dia_con_sus_categorias", () => {
  const l = leerHojaDeEnvios(HOJAS);
  assert.equal(l.cultivoEscrito, "chiles");
  assert.deepEqual(l.envios.map(x => [x.cliente, x.parcela, x.fecha, x.categorias.map(c => [c.categoria, c.kg, c.precioKg, c.bultos])]), [
    ["CLIENTE DE PRUEBA", "Parcela Uno", "2026-10-30", [["Segunda", 300, 40, 10], ["Primera", 500, 90, 12]]],
    ["CLIENTE DE PRUEBA", "La Otra", "2026-11-03", [["Primera", 200.5, 90, 5]]],
    ["BODEGA DE PRUEBA", "Parcela Uno", "2026-11-05", [["Primera", 540, null, 54]]]]);
  assert.deepEqual(resumenDeEnvios(l.envios), { envios: 3, kg: 1540.5, importe: 12000 + 45000 + 18045, sinPrecioKg: 540 });
  assert.deepEqual(l.pagos.map(p => [p.concepto, p.monto, p.fecha]), [["Adeudo", 50000, "2026-10-30"], ["Prestamo", 10000, "2026-10-31"]]);
  assert.deepEqual(l.hectareas, [{ parcela: "Parcela Uno", ha: 10 }, { parcela: "La Otra", ha: 5 }]);
  assert.equal(l.descartadas.length, 1, "el renglón sin fecha legible no entra, y se dice");
  assert.equal(leerHojaDeEnvios([{ nombre: "x", filas: [["a", "b"]] }]), null);
});

test("las_fechas_y_los_tipos_de_la_hoja_se_leen_como_se_escriben_aqui", () => {
  assert.deepEqual([46325, "2026-10-30 00:00:00", "30/10/2026", new Date(Date.UTC(2026, 9, 30)), "ayer", 12].map(fechaDeCelda), ["2026-10-30", "2026-10-30", "2026-10-30", "2026-10-30", null, null]);
  assert.deepEqual(["1era", "1eras", "2da", "3era", "Pintos", "Rezaga"].map(categoriaDe), ["Primera", "Primera", "Segunda", "Tercera", "Pintos", "Rezaga"]);
});

test("la_parcela_de_un_envio_solo_se_propone_si_casa_con_una", () => {
  assert.equal(proponerParcelaDeEnvio("parcela uno", PARCELAS), "p1");
  assert.equal(proponerParcelaDeEnvio("R1", PARCELAS), "p2", "R1 es Rancho 1, no Rancho 10");
  assert.equal(proponerParcelaDeEnvio("Otra", PARCELAS), "", "con dos que podrían ser, no se escoge");
  assert.equal(proponerParcelaDeEnvio("Lugar que no está", PARCELAS), "");
});

test("los_envios_entran_como_salidas_con_peso_ya_neto_y_subirlos_dos_veces_no_duplica", () => {
  const l = leerHojaDeEnvios(HOJAS);
  const p = salidasDeLaHoja({ lectura: l, parcelaDe: { "PARCELA UNO": "p1" }, cultivo: "Chile de prueba" });
  assert.equal(p.listas.length, 2); assert.equal(p.sinParcela.length, 1, "el envío cuya parcela nadie ha dicho se queda fuera");
  const eventos = p.listas.map(x => { const r = nuevaSalida({ id: x.id, datos: x.datos, quien: QUIEN, cuando: `${x.fecha}T18:00:00.000Z`, fecha: x.fecha }); assert.ok(r.ok, r.dice); return r.evento; });
  assert.equal(eventos[0].id, idDeEnvio(l.envios[0]));
  const s = salidasDe(eventos).find(x => x.fecha === "2026-10-30");
  assert.deepEqual([s.neto, s.clasificado, s.sinClasificar, s.importe, s.sinBascula, s.cliente], [800, 800, 0, 57000, true, "CLIENTE DE PRUEBA"]);
  assert.equal(leerSalida(eventos[1]).importe, null, "sin precio, el importe no se sabe: no es cero");
  const r = rendimientoPorBascula(salidasDe(eventos), PARCELAS)[0];
  assert.deepEqual([r.kg, r.kgHa, r.salidas], [1340, 134, 2]);
  const otra = salidasDeLaHoja({ lectura: l, parcelaDe: { "PARCELA UNO": "p1", "LA OTRA": "p4" }, cultivo: "Chile de prueba", eventos });
  assert.deepEqual([otra.listas.length, otra.yaEstan.length], [1, 2]);
});

test("una_pesada_con_peso_neto_dicho_vale_y_una_de_bascula_sigue_igual", () => {
  assert.equal(netoDePesada({ neto: 1250.5 }), 1250.5);
  assert.equal(netoDePesada({ bruto: 9000, tara: 4000 }), 5000);
  assert.equal(netoDePesada({ bruto: 9000, tara: 9500, neto: 100 }), null, "si se dio báscula, manda la báscula");
  assert.equal(netoDePesada({}), null);
});

test("la_hoja_de_envios_no_crea_ingresos_cobros_ni_prestamos", () => {
  const codigo = fs.readFileSync(new URL("./hojaDeEnvios.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
  assert.deepEqual([...codigo.matchAll(/import \{([^}]*)\} from "([^"]+)"/g)].map(m => m[2]), ["./salidas.js", "./calculos.js"], "sólo lee las salidas que ya hay y hace cuentas: propone, no guarda"); assert.ok(!/nuevoEvento|nuevaSalida|corregirEvento|cancelarEvento/.test(codigo));
  assert.ok(!/ingresos|pago_personal|prestamo_|creditos|egresos/.test(codigo));
  assert.deepEqual(Object.keys(hoja).sort(), ["categoriaDe", "fechaDeCelda", "idDeEnvio", "leerHojaDeEnvios", "loQueYaSeDijoDeLaHoja", "proponerParcelaDeEnvio", "resumenDeEnvios", "salidasDeLaHoja"]);
});
// 24 dic: Luis subió la hoja, dijo cuál parcela es «San Gabino», y al subirla otra vez (para guardar las deudas) se lo volvía a preguntar.
test("subir_la_hoja_otra_vez_se_acuerda_de_que_parcela_era_cada_nombre_y_de_su_cultivo", () => {
  const l = leerHojaDeEnvios(HOJAS), { listas } = salidasDeLaHoja({ lectura: l, parcelaDe: { "PARCELA UNO": "p1", "LA OTRA": "p5" }, cultivo: "Chile mirasol", eventos: [] });
  const eventos = listas.map(x => nuevaSalida({ id: x.id, datos: x.datos, quien: QUIEN, cuando: `${x.fecha}T18:00:00.000Z`, fecha: x.fecha }).evento); assert.equal(eventos.length, 3);
  assert.deepEqual(loQueYaSeDijoDeLaHoja(l, eventos), { parcelaDe: { "PARCELA UNO": "p1", "LA OTRA": "p5" }, cultivo: "Chile mirasol" });
  const otra = salidasDeLaHoja({ lectura: l, parcelaDe: {}, cultivo: "", eventos }); assert.deepEqual([otra.listas.length, otra.yaEstan.length, otra.sinParcela.length], [0, 3, 0], "un envío que ya está no pide su parcela");
  const c = corregirEvento(eventos[1], { datos: { parcelaId: "p4" } }, { motivo: "Era la otra", quien: QUIEN, cuando: "2026-11-20T18:00:00.000Z" }); assert.equal(c.ok, true, c.dice);
  assert.equal(loQueYaSeDijoDeLaHoja(l, vigentes([eventos[0], c.anterior, c.nuevo, eventos[2]])).parcelaDe["LA OTRA"], "p4", "si alguien la corrigió, vale la corregida");
  const revuelta = eventos.map((e, i) => (i ? e : { ...e, datos: { ...e.datos, cultivo: "Tomatillo" } })); assert.equal(loQueYaSeDijoDeLaHoja(l, revuelta).cultivo, "", "si están de dos cultivos, no se adivina");
  assert.deepEqual(loQueYaSeDijoDeLaHoja(l, []), { parcelaDe: {}, cultivo: "" });
});

// 24 dic: la hoja se vuelve a subir con el precio que faltaba o un peso corregido, y la app decía «ya estaban» y se quedaba con lo de antes.
test("al_volver_a_subir_la_hoja_se_ofrece_poner_lo_que_cambio_y_lo_que_ya_sabe_la_app_no_se_pierde", () => {
  const envio = (categorias, mas = {}) => ({ hoja: "CLIENTE", cliente: "Cliente Uno", parcela: "Parcela Uno", fecha: "2026-11-05", categorias, ...mas }), de = (envios, eventos) => salidasDeLaHoja({ lectura: { envios }, parcelaDe: { "PARCELA UNO": "p1" }, cultivo: "Chile", eventos });
  const mete = (x) => nuevaSalida({ id: x.id, datos: x.datos, quien: QUIEN, cuando: `${x.fecha}T18:00:00.000Z`, fecha: x.fecha }).evento, sinPrecio = [{ categoria: "Primera", kg: 500, precioKg: 60 }, { categoria: "Rezaga", kg: 40 }], conPrecio = [{ categoria: "Primera", kg: 500, precioKg: 60 }, { categoria: "Rezaga", kg: 40, precioKg: 20 }];
  const e0 = mete(de([envio(sinPrecio)], []).listas[0]); assert.deepEqual([de([envio(sinPrecio)], [e0]).yaEstan.length, de([envio(sinPrecio)], [e0]).cambian.length], [1, 0]);
  const r = de([envio(conPrecio)], [e0]); assert.deepEqual([r.yaEstan.length, r.listas.length, r.cambian.length], [0, 0, 1]); assert.deepEqual([r.cambian[0].salida.importe, r.cambian[0].importe, r.cambian[0].dice], [30000, 30800, ["Rezaga: sin precio → $20"]]);
  // Se corrige la salida: conserva su parcela, su cliente y sus cobros; y ya no se vuelve a ofrecer.
  const c = corregirEvento(e0, { datos: r.cambian[0].datos }, { motivo: "Lo dice la hoja", quien: QUIEN, cuando: "2026-12-24T18:00:00.000Z", azar: 0.4 }), evs = [c.anterior, c.nuevo], s = salidasDe(evs); assert.deepEqual([s.length, s[0].importe, s[0].parcelaId, s[0].neto, s[0].antes.includes(e0.id)], [1, 30800, "p1", 540, true]); assert.equal(de([envio(conPrecio)], evs).cambian.length, 0);
  // Subir la versión vieja no le quita el precio que ya se supo; un peso distinto sí se ofrece, con su neto.
  assert.deepEqual([de([envio(sinPrecio)], evs).cambian.length, de([envio(sinPrecio)], evs).yaEstan.length], [0, 1]); const p = de([envio([{ categoria: "Primera", kg: 520, precioKg: 60 }, { categoria: "Rezaga", kg: 40 }])], evs).cambian[0]; assert.deepEqual([p.datos.pesadas, p.datos.categorias.map(q => q.precioKg), p.dice], [[{ neto: 560, sinBascula: true }], [60, 20], ["Primera: 500 → 520 kg"]]);
  // Si a esa salida ya le pusieron su ticket de báscula, el peso de la báscula no se toca. Y una cancelada no se vuelve a ofrecer.
  const t = { ...e0, datos: { ...e0.datos, pesadas: [{ bruto: 1540, tara: 1000, ticket: "x" }] } }; assert.equal(de([envio([{ categoria: "Primera", kg: 520, precioKg: 60 }, { categoria: "Rezaga", kg: 40 }])], [t]).cambian[0].datos.pesadas, undefined);
  assert.deepEqual([de([envio(conPrecio)], [{ ...e0, estado: "cancelado" }]).cambian.length, de([envio(conPrecio)], [{ ...e0, estado: "cancelado" }]).listas.length], [0, 0]);
});
