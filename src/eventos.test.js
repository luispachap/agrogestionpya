import { test } from "node:test";
import assert from "node:assert/strict";
import { nuevoEvento, cancelarEvento, corregirEvento, vigentes, sinRepetir, efectosDe, reglasDe, rastroDe, derivadosDe, cambioPermitido, idDeEvento, idDeEfecto } from "./eventos.js";

const LUIS = { id: "u1", nombre: "Luis", rol: "admin" };
const ev = (datos, mas = {}) => nuevoEvento({ tipo: "prueba", cuando: "2026-11-19T12:00:00Z", fecha: "2026-11-19", quien: LUIS, datos, ...mas });
reglasDe("prueba", (e) => [{ clase: "kilos", kilos: e.datos.kilos }, { clase: "kilos", kilos: 1 }]);

test("un_evento_sin_quien_cuando_o_dia_no_nace", () => {
  assert.throws(() => nuevoEvento({ tipo: "x", cuando: "2026-11-19T12:00:00Z", fecha: "2026-11-19", quien: {} }));
  assert.throws(() => nuevoEvento({ tipo: "x", cuando: "ayer", fecha: "2026-11-19", quien: LUIS }));
  assert.throws(() => nuevoEvento({ tipo: "x", cuando: "2026-11-19T12:00:00Z", fecha: "19/11/2026", quien: LUIS }));
  assert.throws(() => nuevoEvento({ tipo: "x", cuando: "2026-11-19T12:00:00Z", fecha: "2026-11-19", quien: LUIS, origen: "ev-1" }), "origen sin decir qué relación");
});

test("dos_aparatos_sin_senal_a_la_misma_hora_no_chocan_de_id", () => {
  const ids = new Set(Array.from({ length: 500 }, () => idDeEvento("marca", "2026-11-19T12:00:00Z")));
  assert.equal(ids.size, 500);
});

test("subir_dos_veces_el_mismo_evento_no_duplica_ni_el_evento_ni_su_costo", () => {
  const e = ev({ kilos: 40 });
  const dosVeces = [e, { ...e }, { ...e }];
  assert.equal(sinRepetir(dosVeces).length, 1);
  const efectos = efectosDe(dosVeces);
  assert.equal(efectos.length, 2);
  assert.equal(efectos.reduce((s, f) => s + f.kilos, 0), 41);
});

test("cada_efecto_dice_de_que_evento_salio_y_su_id_sale_del_evento", () => {
  const e = ev({ kilos: 40 });
  const [a, b] = efectosDe([e]);
  assert.equal(a.ev, e.id); assert.equal(a.id, idDeEfecto(e.id, "kilos", 0)); assert.equal(b.id, idDeEfecto(e.id, "kilos", 1));
  assert.equal(a.fecha, "2026-11-19");
  assert.deepEqual(efectosDe([e]).map(x => x.id), efectosDe([e]).map(x => x.id), "calcular otra vez da los mismos ids");
});

test("cancelar_pide_motivo_no_borra_y_quita_las_consecuencias", () => {
  const e = ev({ kilos: 40 });
  assert.equal(cancelarEvento(e, { motivo: " ", quien: LUIS, cuando: "2026-11-19T13:00:00Z" }).ok, false);
  const c = cancelarEvento(e, { motivo: "se capturó dos veces", quien: LUIS, cuando: "2026-11-19T13:00:00Z" });
  assert.ok(c.ok);
  assert.deepEqual(c.evento.datos, e.datos, "lo que decía sigue ahí");
  assert.equal(c.evento.cancelado.por.nombre, "Luis");
  assert.deepEqual(efectosDe([c.evento]), []);
  assert.equal(cancelarEvento(c.evento, { motivo: "otra vez", quien: LUIS, cuando: "2026-11-19T14:00:00Z" }).ok, false, "lo cancelado no se vuelve a cancelar");
});

test("corregir_deja_el_anterior_intacto_y_solo_cuenta_el_nuevo", () => {
  const e = ev({ kilos: 40 });
  const c = corregirEvento(e, { datos: { kilos: 45 } }, { motivo: "eran 45", quien: LUIS, cuando: "2026-11-19T15:00:00Z" });
  assert.ok(c.ok);
  assert.equal(c.anterior.datos.kilos, 40); assert.equal(c.anterior.corregidoPor, c.nuevo.id);
  assert.equal(c.nuevo.origen, e.id); assert.equal(c.nuevo.relacion, "corrige");
  const todos = [c.anterior, c.nuevo];
  assert.equal(vigentes(todos).length, 1);
  assert.equal(efectosDe(todos).reduce((s, f) => s + f.kilos, 0), 46, "no se suman los 40 viejos");
  assert.deepEqual(rastroDe(todos, c.nuevo.id).map(x => x.datos.kilos), [40, 45]);
  assert.deepEqual(rastroDe(todos, e.id).map(x => x.id), [e.id, c.nuevo.id], "desde el viejo también se llega al nuevo");
});

test("una_copia_vieja_de_otro_telefono_no_revive_un_evento_cancelado", () => {
  const e = ev({ kilos: 40 });
  const c = cancelarEvento(e, { motivo: "error", quien: LUIS, cuando: "2026-11-19T13:00:00Z" }).evento;
  assert.deepEqual(efectosDe([c, e]), []); assert.deepEqual(efectosDe([e, c]), []);
});

// 24 dic: dos teléfonos sin señal le pusieron el mismo precio a una salida y se contaba dos veces lo vendido.
test("si_dos_telefonos_corrigen_lo_mismo_sin_verse_vale_la_ultima_correccion_y_no_las_dos", () => {
  const e = nuevoEvento({ tipo: "x", cuando: "2026-11-10T18:00:00Z", fecha: "2026-11-10", quien: { id: "u" }, datos: { monto: 1 }, azar: 0.1 }), corrige = (monto, cuando, azar) => corregirEvento(e, { datos: { monto } }, { motivo: "Se supo", quien: { id: "u" }, cuando, azar });
  const A = corrige(2, "2026-12-01T18:00:00Z", 0.2), B = corrige(3, "2026-12-01T19:00:00Z", 0.3); for (const l of [[A.anterior, A.nuevo, B.nuevo], [B.nuevo, A.nuevo, B.anterior]]) assert.deepEqual(vigentes(l).map(x => x.datos.monto), [3]);
  const otra = corregirEvento(A.nuevo, { datos: { monto: 4 } }, { motivo: "Otra vez", quien: { id: "u" }, cuando: "2026-12-02T18:00:00Z", azar: 0.4 }); assert.deepEqual(vigentes([A.anterior, otra.anterior, otra.nuevo]).map(x => x.datos.monto), [4], "corregir lo corregido es una cadena, no dos");
  const cuelga = (azar) => nuevoEvento({ tipo: "y", cuando: "2026-11-11T18:00:00Z", fecha: "2026-11-11", quien: { id: "u" }, origen: e.id, relacion: "cuelga", azar, datos: {} }); assert.equal(vigentes([e, cuelga(0.5), cuelga(0.6)]).length, 3, "lo que cuelga de un hecho sin corregirlo no se quita");
});

// La revisión del 24 dic: comparar sólo las que corrigen al MISMO hecho no alcanzaba. En cuanto una de las dos se volvía a corregir, o se
// cancelaba, la otra reaparecía y se contaba otra vez.
test("de_un_hecho_corregido_en_dos_telefonos_vale_lo_ultimo_que_alguien_dijo_de_el_aunque_se_haya_corregido_varias_veces", () => {
  const T = (h) => `2026-12-01T${h}:00.000Z`, u = { id: "u" }, e = nuevoEvento({ tipo: "x", cuando: T("08:00"), fecha: "2026-12-01", quien: u, datos: { monto: 1 }, azar: 0.1 }), corrige = (de, monto, h, azar) => corregirEvento(de, { datos: { monto } }, { motivo: "Se supo", quien: u, cuando: T(h), azar }), cancela = (de, h) => cancelarEvento(de, { motivo: "Se regresó", quien: u, cuando: T(h) }).evento;
  const valen = (...l) => [l, [...l].reverse()].map(x => vigentes(x).map(y => y.datos.monto).join()), m1 = corrige(e, 2, "18:00", 0.2), l1 = corrige(e, 3, "19:00", 0.3), l2 = corrige(l1.nuevo, 4, "20:00", 0.4), m2 = corrige(m1.nuevo, 5, "18:05", 0.5);
  assert.deepEqual(valen(m1.anterior, m1.nuevo, l2.anterior, l2.nuevo), ["4", "4"], "Luis corrige la suya otra vez: la de Migue no reaparece");
  assert.deepEqual(valen(m1.anterior, m2.anterior, m2.nuevo, l1.nuevo), ["3", "3"], "Migue corrigió dos veces y Luis una, después: vale la de Luis");
  assert.deepEqual(valen(m1.anterior, m1.nuevo, cancela(l1.nuevo, "20:00")), ["", ""], "la que valía se canceló: no reaparece la otra");
  assert.deepEqual(valen(m1.anterior, l1.nuevo, cancela(m1.nuevo, "20:00")), ["", ""], "lo último que alguien dijo fue que se canceló");
  assert.deepEqual(valen(m1.anterior, l1.nuevo, cancela(m1.nuevo, "18:30")), ["3", "3"], "lo canceló y después el otro dijo cuánto fue");
  assert.deepEqual(valen(cancela(e, "20:00"), l1.nuevo), ["", ""], "se canceló el de siempre después de corregirlo en otro teléfono"); assert.deepEqual(valen(cancela(e, "18:00"), l1.nuevo), ["3", "3"]);
  assert.deepEqual(valen(l1.anterior, l2.anterior, l2.nuevo), ["4", "4"]); assert.deepEqual(valen(l2.nuevo), ["4", "4"], "aunque aquí no estén los de antes");
});

test("lo_que_cuelga_de_un_evento_sin_corregirlo_se_encuentra", () => {
  const retiro = ev({ kilos: 10 });
  const devol = ev({ kilos: 3 }, { origen: retiro.id, relacion: "devuelve", cuando: "2026-11-19T18:00:00Z" });
  assert.deepEqual(derivadosDe([retiro, devol], retiro.id).map(x => x.id), [devol.id]);
});

test("un_evento_guardado_solo_cambia_de_estado_nunca_de_contenido", () => {
  const e = ev({ kilos: 40, lugar: { a: 1, b: 2 } });
  assert.ok(cambioPermitido(e, cancelarEvento(e, { motivo: "x", quien: LUIS, cuando: "2026-11-19T13:00:00Z" }).evento));
  assert.ok(cambioPermitido(e, { ...e, datos: { lugar: { b: 2, a: 1 }, kilos: 40 } }), "el orden de los campos no es un cambio");
  assert.ok(!cambioPermitido(e, { ...e, datos: { ...e.datos, kilos: 400 } }));
  assert.ok(!cambioPermitido(e, { ...e, cuando: "2026-11-18T12:00:00.000Z" }));
  assert.ok(!cambioPermitido(e, { ...e, quien: { ...e.quien, id: "otro" } }));
});
