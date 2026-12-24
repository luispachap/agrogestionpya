// QUIÉN CAMBIÓ QUÉ DATO, Y CUÁNDO (src/campos.js) y cómo se unen dos versiones de un registro de dinero. Datos inventados.
// Lo que se cuida: que lo que hace uno en su teléfono no deshaga, sin decirlo, lo que otro acababa de cambiar en el suyo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { conSusCampos, unirCampos, leFaltanCampos } from "./campos.js";
import { marcarCancelado, UNIONES_DE_REGISTROS, vivos, saldoCredito } from "./calculos.js";
import { reactivado, abonarDeuda, conSuEstado } from "./deudas.js";
import { mezclarConNube } from "./sincroniza.js";

const H = (h) => `2026-12-24T${h}:00.000Z`, toca = (tabla, antes, cambio, h) => ({ ...conSusCampos(tabla, antes, { ...antes, ...cambio }, H(h)), _actualizado: H(h) });
// Las dos maneras de juntarlas: en cuál teléfono cae primero no cambia lo que queda.
const juntas = (tabla, a, b) => [[a, b], [b, a]].map(([x, y]) => { const u = UNIONES_DE_REGISTROS[tabla], g = String(x._actualizado) >= String(y._actualizado) ? [x, y] : [y, x]; return [u.unir(...g), u.unir(x, y)]; }).flat();

test("dos_personas_le_cambian_datos_distintos_al_mismo_gasto_y_quedan_los_dos", () => {
  const g = { id: "e1", monto: 5000, concepto: "Renta", parcelaId: "", _actualizado: H("10:00") }, a = toca("egresos", g, { monto: 4500 }, "11:00"), b = toca("egresos", g, { parcelaId: "p1" }, "12:00");
  for (const u of juntas("egresos", a, b)) assert.deepEqual([u.monto, u.parcelaId], [4500, "p1"]);
  // El mismo dato: vale el último que lo dijo.
  const c = toca("egresos", g, { monto: 4700 }, "12:30"); for (const u of juntas("egresos", a, c)) assert.equal(u.monto, 4700);
  // Quitar un dato también es cambiarlo, y lo que no se tocó no se anota.
  const q = toca("egresos", { ...g, parcelaId: "p1" }, { parcelaId: "" }, "13:00"); assert.deepEqual(q._campos, { parcelaId: H("13:00") }); assert.equal(conSusCampos("egresos", g, { ...g, parcelaId: null }, H("13:00"))._campos, undefined, "vacío y nada es lo mismo");
  assert.equal(conSusCampos("egresos", undefined, g, H("13:00")), g, "lo recién nacido no lleva nada"); assert.equal(conSusCampos("parcelas", g, { ...g, monto: 1 }, H("13:00"))._campos, undefined, "sólo lo de dinero");
});

test("un_abono_hecho_en_otro_telefono_no_regresa_el_monto_corregido_ni_suelta_la_deuda_de_su_gasto", () => {
  const cr = { id: "cr1", monto: 5000, fecha: "2026-12-10", abonos: [], estado: "activo", _actualizado: H("10:00") }, corregida = toca("creditos", cr, { ...conSuEstado({ ...cr, monto: 4500 }), egresoId: "eg1", recibido: "cosas" }, "11:00");
  const abonada = toca("creditos", cr, abonarDeuda(cr, { id: "ab1", monto: 1000, fecha: "2026-12-20" }).credito, "12:00"); assert.equal(abonada._campos, undefined, "abonar no cambia ningún otro dato");
  for (const u of juntas("creditos", corregida, abonada)) assert.deepEqual([u.monto, u.egresoId, u.recibido, saldoCredito(u).saldo], [4500, "eg1", "cosas", 3500]);
  const m = mezclarConNube({ creditos: [corregida] }, { creditos: [abonada] }); assert.equal(m.datos.creditos[0].monto, 4500); assert.deepEqual(m.porSubir.map(x => x.registro.monto), [4500], "a la nube, que se quedó con el monto de antes, se le dice");
  assert.deepEqual(mezclarConNube(m.datos, { creditos: [m.porSubir[0].registro] }).porSubir, [], "y ya que lo sabe, no se le vuelve a mandar");
});

test("lo_reactivado_a_proposito_no_se_vuelve_a_tachar_porque_la_cancelacion_llegue_tarde", () => {
  const g = { id: "e1", monto: 5000, _actualizado: H("10:00") }, tachado = marcarCancelado({ ...g, _actualizado: H("11:00") }, { motivo: "Repetido", quien: "Migue", cuando: H("11:00") }), vivo = { ...reactivado(tachado, { quien: "Luis", cuando: H("12:00") }), _actualizado: H("12:00") };
  // Al que lo canceló se le perdió la respuesta y su teléfono lo manda otra vez, o le corrige algo creyéndolo tachado.
  const otraVez = { ...tachado, _actualizado: H("15:00") }, tocado = toca("egresos", tachado, { destino: "rancho" }, "15:00");
  for (const t of ["egresos", "ingresos", "cajachica", "prestamos", "creditos", "aplicaciones"]) { for (const u of juntas(t, vivo, otraVez)) assert.ok(!u.cancelado, t); for (const u of juntas(t, vivo, tocado)) assert.deepEqual([!!u.cancelado, t !== "egresos" || u.destino], [false, t !== "egresos" || "rancho"], t); }
  assert.deepEqual(mezclarConNube({ egresos: [vivo] }, { egresos: [otraVez] }).porSubir.map(x => !!x.registro.cancelado), [false], "si la nube se quedó con lo tachado, se le dice que ya se había reactivado");
  // Cancelarlo otra vez, después, sí vale.
  const ahoraSi = marcarCancelado({ ...vivo, _actualizado: H("16:00") }, { motivo: "Ahora sí", quien: "Luis", cuando: H("16:00") }); for (const u of juntas("egresos", ahoraSi, otraVez)) assert.equal(u.motivoCancelacion, "Ahora sí"); for (const u of juntas("egresos", ahoraSi, vivo)) assert.equal(u.motivoCancelacion, "Ahora sí");
});

test("un_pago_de_verdad_no_desaparece_porque_otro_cancelo_la_deuda_sin_saberlo", () => {
  const cr = { id: "cr1", monto: 20000, fecha: "2026-12-01", abonos: [], estado: "activo", _actualizado: H("10:00") }, cancelada = marcarCancelado({ ...cr, _actualizado: H("11:00") }, { motivo: "Ya no se debe", quien: "Luis", cuando: H("11:00") });
  const abonada = { ...abonarDeuda(cr, { id: "ab1", monto: 5000, fecha: "2026-12-24", quien: { id: "u2", nombre: "Migue" } }).credito, _actualizado: H("12:00") };
  const son = juntas("creditos", cancelada, abonada); for (const u of son) { assert.ok(!u.cancelado, "la deuda vuelve a contar"); assert.equal(saldoCredito(u).abonado, 5000); const h = u.historialCancelacion.at(-1); assert.deepEqual([h.motivo, h.por, h.porAbono], ["Ya no se debe", "Luis", ["ab1"]], "y queda dicho que se había cancelado y por qué volvió"); }
  // Juntarlas otra vez, con cualquiera de las de antes, da lo mismo.
  for (const u of son) for (const x of [cancelada, abonada, ...son]) for (const y of juntas("creditos", u, x)) assert.deepEqual([!!y.cancelado, vivos(y.abonos).length, y.historialCancelacion.length], [false, 1, 1]);
  // Si quien la canceló ya veía ese abono, sabía lo que hacía: sigue cancelada. Y si el abono que llega está cancelado, también.
  const sabiendo = marcarCancelado({ ...abonada, _actualizado: H("13:00") }, { motivo: "Repetida", quien: "Luis", cuando: H("13:00") }); for (const u of juntas("creditos", sabiendo, abonada)) assert.ok(u.cancelado);
  const sinAbono = { ...abonada, abonos: abonada.abonos.map(a => marcarCancelado(a, { motivo: "No era", quien: "Migue", cuando: H("12:30") })) }; for (const u of juntas("creditos", cancelada, sinAbono)) assert.ok(u.cancelado);
});

test("si_la_deuda_vuelve_por_un_abono_su_gasto_vuelve_con_ella", () => {
  const cr = { id: "cr1", monto: 5000, fecha: "2026-12-01", abonos: [], estado: "activo", egresoId: "eg1", _actualizado: H("10:00") }, eg = { id: "eg1", monto: 5000, metodo: "credito", creditoId: "cr1", _actualizado: H("10:00") }, F = { quien: "Luis", cuando: H("11:00") };
  const crC = marcarCancelado({ ...cr, _actualizado: H("11:00") }, { motivo: "Repetida", ...F }), egC = marcarCancelado({ ...eg, _actualizado: H("11:00") }, { motivo: "Se canceló su deuda: Repetida", ...F }), crA = { ...abonarDeuda(cr, { id: "ab1", monto: 1000, fecha: "2026-12-24" }).credito, _actualizado: H("12:00") };
  const m = mezclarConNube({ creditos: [crC], egresos: [egC] }, { creditos: [crA], egresos: [egC] }), [e] = m.datos.egresos; assert.deepEqual([!!m.datos.creditos[0].cancelado, !!e.cancelado], [false, false]); assert.ok(m.porSubir.some(x => x.tabla === "egresos" && !x.registro.cancelado));
  assert.deepEqual(mezclarConNube(m.datos, { creditos: m.datos.creditos, egresos: m.datos.egresos }).porSubir, []);
  // Un gasto que alguien canceló por su lado se queda cancelado.
  const suyo = marcarCancelado({ ...eg, _actualizado: H("11:00") }, { motivo: "No era de aquí", ...F }); assert.ok(mezclarConNube({ creditos: [crC], egresos: [suyo] }, { creditos: [crA], egresos: [suyo] }).datos.egresos[0].cancelado);
});

test("unir_campos_no_toca_lo_que_no_trae_nada_nuevo", () => {
  const a = { id: "e1", monto: 1 }, b = { id: "e1", monto: 2 }; assert.equal(unirCampos(a, b), a); assert.equal(leFaltanCampos(a, b), false); assert.equal(leFaltanCampos({ ...a, _campos: { monto: H("10:00") } }, { ...b, _campos: { monto: H("11:00") } }), true);
});
