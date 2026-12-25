// LO QUE SE CUENTA HABLANDO, ¿CUENTA? (25 dic). Se confirmaba, decía «quedó en Actividades» y no le contaba a nadie: el trabajo quedaba a nombre de quien lo confirmó —un administrador— y
// ni el costo ni el pago toman lo de un administrador; y la cosecha quedaba en un registro aparte, sin fecha ni identificador, donde 40 cajas se leían como 40 kilos y se perdían al sincronizar.
// Aquí se sigue el camino completo: contarlo, confirmarlo y ver que llegue a su cuenta. Nombres y cifras inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entenderLoDicho } from "./voz.js";
import { confirmarDelChat } from "./operaciones.js";
import { normalizeData } from "./normalizar.js";
import { loQueFaltaDeLaSemana } from "./semanaDePago.js";
import { porCiclo, cosechadoEntre } from "./porCiclo.js";
import { totalCosecha, unirCosecha, sellarSueldoDelDia, cancelarRegistroDeCosecha } from "./calculos.js";
import { inventarioDeCosecha } from "./ciclos.js";
import { esFiado, fiadosSinDeuda } from "./deudas.js";
import { dineroQueSeMovio } from "./dineroMovido.js";
import { salidasDeCajaAlFlujo, estadoDeSalida } from "./caja.js";

const HOY = "2026-12-23", CUANDO = `${HOY}T18:00:00.000Z`, SEM = { desde: "2026-12-21", hasta: "2026-12-27" };
const persona = (id, nombre, mas = {}) => ({ id, nombre, sueldo_dia: 400, activo: true, modalidadPago: "dia", sinPrestaciones: true, ...mas });
const base = (mas = {}) => ({ parcelas: [{ id: "p4", nombre: "Rancho 4", hectareas: 2 }, { id: "p53", nombre: "El 53", hectareas: 1 }], trabajadores: [persona("t1", "Beltrano"), persona("t2", "Zutano")], encargados: [{ id: "e1", nombre: "Mengano", sueldo_dia: 500 }],
  siembras: [{ id: "s4", parcelaId: "p4", cultivoNombre: "Ajo", fechaSiembra: "2026-09-20", estado: "activa", fechaCosechaEstimada: "2027-05-20" }], actividades: [], cosechas: [], egresos: [], ingresos: [], eventos: [], ...mas });
const gente = (d) => [...d.trabajadores.map(t => ({ ...t, rol: "trabajador" })), ...d.encargados.map(t => ({ ...t, rol: "encargado" }))], admin = { id: "u1", nombre: "Administración", rol: "admin" };
let n = 0;
// Como lo hace la pantalla: lo confirma, y escribe lo que `confirmarDelChat` devuelve.
function cuenta(datos, texto, quien = admin) {
  const mensaje = { id: `msj${++n}`, canal: "chat", de: quien, cuando: CUANDO, propuestas: entenderLoDicho({ texto, personas: gente(datos), parcelas: datos.parcelas, insumos: [], hoy: HOY }).propuestas.map(p => ({ ...p, id: `msj${n}:${p.i}` })) }, d = structuredClone(datos);
  for (const pr of mensaje.propuestas) {
    const r = confirmarDelChat({ mensaje, propuesta: pr, quien, hoy: HOY, cuando: CUANDO, parcelas: d.parcelas, eventos: d.eventos, cosechas: d.cosechas, siembras: d.siembras }); assert.equal(r.ok, true, `${texto}: ${r.dice}`);
    for (const e of r.escrituras) { const x = e.coleccion === "actividades" ? sellarSueldoDelDia({ id: `a${d.actividades.length}`, ...e.registro }, d.trabajadores) : { id: `x${n}`, ...e.registro }; d[e.coleccion] = e.corrige ? d[e.coleccion].map(y => (y.id === x.id ? x : y)) : [...(d[e.coleccion] || []), x]; }
  }
  return d;
}
const toca = (d, id) => loQueFaltaDeLaSemana(normalizeData(structuredClone(d)), { ...SEM, hoy: HOY, ahora: `${HOY}T23:00:00Z` }).personas.find(p => p.id === id)?.registrado ?? 0;

test("un_trabajo_contado_le_cuenta_a_quien_trabajo_en_su_pago_y_en_el_costo_de_su_parcela", () => {
  const d = cuenta(base(), "Ayer Beltrano y Zutano anduvieron deshierbando en Rancho 4 de 7 a 3"); assert.equal(d.actividades.length, 2);
  const x = normalizeData(structuredClone(d)); assert.deepEqual(x.actividadesContables.map(a => [a.fecha, a.tipo, a.costoMO]), [["2026-12-22", "Deshierbe", 400], ["2026-12-22", "Deshierbe", 400]], "el costo del día de cada quien");
  assert.deepEqual([toca(d, "t1"), toca(d, "t2"), toca(base(), "t1")], [400, 400, 0], "y lo que le toca en Pagos al personal");
  assert.equal(porCiclo(x).renglones.filter(r => r.tipo === "costo" && r.parcelaId === "p4").reduce((s, r) => s + r.monto, 0), 800, "y a su parcela, en los reportes");
  for (const a of d.actividades) assert.deepEqual([a.registradoPor.tipo, a.registradoEnNombrePor.id, a.siembraId], ["planta", "u1", "s4"], "queda a nombre de quien trabajó, y dice quién lo capturó");
});
test("lo_de_un_encargado_queda_como_de_encargado_y_medio_dia_no_se_duplica", () => {
  const d = cuenta(base(), "Hoy Mengano anduvo regando en Rancho 4 ocho horas"); assert.deepEqual([d.actividades[0].registradoPor.tipo, d.actividades[0].registradoPor.id], ["encargado", "e1"]);
  const dos = cuenta(cuenta(base(), "Hoy Beltrano anduvo en Rancho 4 cuatro horas"), "Hoy Beltrano anduvo en El 53 cuatro horas"), x = normalizeData(structuredClone(dos)); assert.deepEqual(x.actividadesContables.map(a => a.costoMO), [200, 200], "su día se reparte entre las dos parcelas"); assert.equal(toca(dos, "t1"), 400);
});
test("una_cosecha_contada_queda_en_la_cosecha_de_su_parcela", () => {
  const d = cuenta(base(), "Ayer cosechamos 40 cajas en Rancho 4"), c = d.cosechas[0]; assert.deepEqual([d.cosechas.length, c.id, c.unidad, c.cultivo, totalCosecha(c)], [1, "cos-p4", "cajas", "Ajo", 40]);
  assert.deepEqual([c.registros[0].fecha, c.registros[0].cantidad, c.registros[0].unidad, c.registros[0].siembraId, !!c.registros[0].id], ["2026-12-22", 40, "cajas", "", true], "de qué siembra es sale de su fecha, como los costos: no se escoge una"); assert.equal(cosechadoEntre(normalizeData(structuredClone(d)), "2026-12-22", "2026-12-22").dice, "40 cajas");
  const mas = cuenta(d, "Cosechamos 25 cajas en Rancho 4"); assert.deepEqual([mas.cosechas.length, totalCosecha(mas.cosechas[0])], [1, 65], "la segunda se suma a la misma"); assert.equal(totalCosecha(unirCosecha(d.cosechas[0], mas.cosechas[0])), 65, "y no se pierde al juntar lo de dos teléfonos");
  assert.equal(cancelarRegistroDeCosecha(mas.cosechas[0], mas.cosechas[0].registros[1].id, { motivo: "se contó dos veces", quien: "Uno", cuando: CUANDO }).ok, true, "y se puede cancelar");
});
test("lo_cosechado_en_otra_unidad_no_se_suma_como_si_fuera_la_misma", () => {
  const kilos = cuenta(base(), "Cosechamos 500 kilos en Rancho 4"); assert.equal(kilos.cosechas[0].unidad, "kg"); const ton = cuenta(kilos, "Cosechamos 2 toneladas en Rancho 4"); assert.equal(totalCosecha(ton.cosechas[0]), 2500, "las toneladas se pasan a kilos");
  const cajas = cuenta(kilos, "Cosechamos 40 cajas en Rancho 4"); assert.equal(totalCosecha(cajas.cosechas[0]), 500, "40 cajas no son 40 kilos"); const x = normalizeData(structuredClone(cajas)); assert.equal(cosechadoEntre(x, HOY, HOY).dice, "500 kg · 40 cajas");
  assert.deepEqual(inventarioDeCosecha({ cosecha: cajas.cosechas[0], parcelaId: "p4", hectareas: 2 }).enOtraUnidad, [{ unidad: "cajas", cantidad: 40 }], "y se dice aparte");
});
// Con qué se pagó se dice en la misma frase: «en efectivo», «fiado», «de la caja chica». Sólo se entendía si se aclaraba después, y no llegaba al flujo.
test("con_que_se_pago_un_gasto_contado_llega_a_su_cuenta", () => {
  const de = (texto) => { const d = cuenta(base({ cajachica: [{ id: "f", tipo: "entrada", concepto: "Fondo", monto: 2000, fecha: "2026-12-21" }] }), texto), x = normalizeData(structuredClone(d)); return { d, e: d.egresos.at(-1), movs: dineroQueSeMovio({ ...x, hoy: HOY }).movs }; };
  const c = de("Compramos 500 pesos de clavos en efectivo"); assert.deepEqual([c.e.metodo, c.movs.find(m => m.id === c.e.id)?.medio], ["efectivo", "efectivo"], "¿cuánto efectivo salió? lo cuenta"); assert.equal(de("Pagamos 900 pesos de luz por transferencia").e.metodo, "transferencia"); assert.equal(de("Compramos 500 pesos de clavos").e.metodo ?? "", "");
  const f = de("Compramos 3 bultos de urea en 1500 pesos fiados"); assert.equal(esFiado(f.e), true); assert.equal(fiadosSinDeuda(f.d.egresos, []).length, 1, "y Deudas lo enseña para decir a quién se le debe");
});
test("lo_pagado_de_la_caja_chica_sale_de_la_caja_y_cuenta_una_vez", () => {
  const d = cuenta(base({ cajachica: [{ id: "f", tipo: "entrada", concepto: "Fondo", monto: 2000, fecha: "2026-12-21" }] }), "Compramos 300 pesos de clavos para Rancho 4 de la caja chica"); assert.deepEqual([d.egresos.length, d.cajachica.length], [1, 2]);
  const [e, m] = [d.egresos[0], d.cajachica[1]]; assert.deepEqual([m.tipo, m.clase, m.monto, m.parcelaId, e.cajachicaId, e.id, e.monto, e.parcelaId], ["salida", "gasto_parcela", 300, "p4", m.id, `eg-${m.id}`, 300, "p4"], "la salida y su gasto ligado, como los deja Caja chica");
  assert.deepEqual(salidasDeCajaAlFlujo(d.cajachica, { egresos: d.egresos, eventos: [] }), [], "en el flujo cuenta por su gasto, una vez"); assert.equal(estadoDeSalida(m, { egresos: d.egresos, eventos: [] }).via, "gasto");
});
test("confirmado_en_dos_telefonos_sin_senal_es_un_solo_registro", () => {
  for (const texto of ["Compramos 500 pesos de clavos", "Hoy Beltrano y Zutano anduvieron en Rancho 4 ocho horas", "Cosechamos 40 cajas en Rancho 4", "Se cayó un poste", "Hace falta un filtro", "Hay mucha hierba en Rancho 4", "Compramos 300 pesos de clavos de la caja chica"]) {
    const d = base({ cajachica: [] }), mensaje = { id: "msj1766000000000ab1", canal: "chat", de: admin, cuando: CUANDO, propuestas: entenderLoDicho({ texto, personas: gente(d), parcelas: d.parcelas, insumos: [], hoy: HOY }).propuestas.map(p => ({ ...p, id: `m:${p.i}` })) };
    const ids = () => mensaje.propuestas.flatMap(pr => confirmarDelChat({ mensaje, propuesta: pr, quien: admin, hoy: HOY, cuando: CUANDO, parcelas: d.parcelas }).escrituras.map(e => `${e.coleccion}:${e.registro.id}${e.coleccion === "cosechas" ? `/${e.registro.registros[0].id}` : ""}`)), a = ids();
    assert.ok(a.length && a.every(x => !/undefined/.test(x)), `${texto}: ${a}`); assert.deepEqual(ids(), a, texto); assert.equal(new Set(a).size, a.length, texto);
  }
});
