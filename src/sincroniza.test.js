import { test } from "node:test";
import assert from "node:assert/strict";
import { mezclarConNube, planDeSubida, comoEstaLaCuenta, puedeLigarTelefono, vinculoDe, abrePantallasSola, tocaBajarMensajes, mensajesQueFaltan } from "./sincroniza.js";
import { marcarCancelado } from "./calculos.js";
import { reactivado } from "./deudas.js";

test("lo_borrado_en_otro_telefono_se_quita_de_este_y_no_revive", () => {
  const local = { tareas: [{ id: "t1", titulo: "regar", _actualizado: "2026-11-01T10:00:00Z" }, { id: "t2", titulo: "podar" }] };
  const nube = { tareas: [{ id: "t1", titulo: "regar", _actualizado: "2026-11-02T10:00:00Z", _borrado: "2026-11-02T10:00:00Z" }, { id: "t2", titulo: "podar" }] };
  const r = mezclarConNube(local, nube);
  assert.deepEqual(r.datos.tareas.map(t => t.id), ["t2"]);
  assert.equal(r.quitados, 1);
});

test("una_lapida_de_algo_que_este_telefono_nunca_tuvo_no_agrega_nada", () => {
  const r = mezclarConNube({ tareas: [] }, { tareas: [{ id: "x", _borrado: "2026-11-02T10:00:00Z" }, { id: "y" }] });
  assert.deepEqual(r.datos.tareas.map(t => t.id), ["y"]);
});

test("lo_capturado_sin_senal_no_se_pierde_al_bajar_la_nube", () => {
  const local = { actividades: [{ id: "nuevo", horas: 8, _actualizado: "2026-11-03T08:00:00Z" }] };
  const nube = { actividades: [{ id: "viejo", horas: 4, _actualizado: "2026-11-01T08:00:00Z" }], _fallas: [], _topes: [] };
  assert.deepEqual(mezclarConNube(local, nube).datos.actividades.map(a => a.id).sort(), ["nuevo", "viejo"]);
});

test("en_los_dos_lados_gana_el_mas_reciente_y_el_empate_es_de_lo_local", () => {
  const local = { egresos: [{ id: "e1", monto: 200, _actualizado: "2026-11-03T08:00:00Z" }, { id: "e2", monto: 5, _actualizado: "2026-11-01T08:00:00Z" }] };
  const nube = { egresos: [{ id: "e1", monto: 100, _actualizado: "2026-11-02T08:00:00Z" }, { id: "e2", monto: 9, _actualizado: "2026-11-02T08:00:00Z" }] };
  const m = Object.fromEntries(mezclarConNube(local, nube).datos.egresos.map(e => [e.id, e.monto]));
  assert.deepEqual(m, { e1: 200, e2: 9 });
});

test("si_la_nube_trae_una_tabla_vacia_lo_local_no_se_toca", () => {
  const local = { trabajadores: [{ id: "t1" }] };
  assert.deepEqual(mezclarConNube(local, { trabajadores: [] }).datos.trabajadores, [{ id: "t1" }]);
});

// 25 dic: al despertar el teléfono con mala señal no se alcanzaba a renovar la entrada, y arriba decía «ninguna cuenta está ligada aquí».
test("no_poder_renovar_la_entrada_por_mala_senal_no_es_que_falte_la_cuenta", () => {
  assert.equal(comoEstaLaCuenta({ conSesion: true, guardada: "u1" }), "lista");
  assert.equal(comoEstaLaCuenta({ conSesion: false, guardada: "u1" }), "sin_respuesta", "la cuenta sigue en el teléfono: se reintenta sola");
  assert.equal(comoEstaLaCuenta({ conSesion: false, guardada: null }), "ninguna");
});

test("sin_cuenta_ligada_la_cola_espera_y_lo_dice_en_vez_de_gastar_intentos", () => {
  const p = planDeSubida({ nubeConfigurada: true, enLinea: true, hayCuenta: false, pendientes: 7 });
  assert.equal(p.subir, false); assert.equal(p.motivo, "sin_cuenta");
  assert.match(p.dice, /7 capturas.*SIN subir/);
  assert.equal(planDeSubida({ nubeConfigurada: true, enLinea: false, hayCuenta: true, pendientes: 2 }).motivo, "sin_senal");
  assert.equal(planDeSubida({ nubeConfigurada: true, enLinea: true, hayCuenta: true, pendientes: 2 }).subir, true);
  assert.equal(planDeSubida({ nubeConfigurada: true, enLinea: true, hayCuenta: false, pendientes: 0 }).dice, "");
});

test("solo_la_cuenta_de_un_encargado_se_queda_ligada_al_telefono_de_campo", () => {
  const enc = { cuenta: true, role: "encargado", id: "u-enc", nombre: "ENCARGADO DE PRUEBA" };
  assert.equal(puedeLigarTelefono(enc), true);
  assert.deepEqual(vinculoDe(enc, "2026-11-19T00:00:00Z"), { cuentaId: "u-enc", nombre: "ENCARGADO DE PRUEBA", desde: "2026-11-19T00:00:00Z" });
  // un superadministrador NO: sería dejar la llave de todo en el campo
  assert.equal(puedeLigarTelefono({ cuenta: true, role: "admin", superadmin: true, id: "u1" }), false);
  // alguien que entró con PIN no tiene cuenta que ligar
  assert.equal(puedeLigarTelefono({ role: "encargado", id: "enc-pin" }), false);
  assert.equal(vinculoDe({ role: "trabajador", id: "t1" }), null);
});

test("con_el_telefono_ligado_la_cuenta_sube_pero_no_abre_pantallas_sola", () => {
  assert.equal(abrePantallasSola({ cuentaId: "u-enc" }), false);
  assert.equal(abrePantallasSola(null), true);
});

// ── Lo de otros aparatos llega sin tener que salir y volver a entrar (cierre de la versión 1.0) ──
import { tocaBajar, CADA_CUANTO_BAJAR_MS } from "./sincroniza.js";
test("lo_que_capturo_otro_aparato_se_vuelve_a_bajar_cada_rato_y_no_solo_al_entrar", () => {
  const t0 = 1_000_000;
  assert.equal(tocaBajar({ ahora: t0, ultima: 0 }), true, "la primera vez, siempre");
  assert.equal(tocaBajar({ ahora: t0 + 60_000, ultima: t0 }), false, "recién bajado no se repite");
  assert.equal(tocaBajar({ ahora: t0 + CADA_CUANTO_BAJAR_MS, ultima: t0 }), true, "pasado el rato, sí");
  assert.equal(tocaBajar({ ahora: t0 + CADA_CUANTO_BAJAR_MS * 3, ultima: t0, enLinea: false }), false, "sin señal no hay de dónde");
  assert.equal(tocaBajar({ ahora: t0 + CADA_CUANTO_BAJAR_MS * 3, ultima: t0, visible: false }), false, "con la app escondida no gasta datos");
});

import { esFallaDeRed } from "./sincroniza.js";
test("con_mala_senal_una_subida_sin_respuesta_no_gasta_intentos_pero_un_rechazo_de_la_base_si", () => {
  assert.equal(esFallaDeRed(new TypeError("Failed to fetch")), true);
  assert.equal(esFallaDeRed({ message: "NetworkError when attempting to fetch resource." }), true);
  assert.equal(esFallaDeRed({ message: "Load failed" }), true);                       // así lo dice Safari
  assert.equal(esFallaDeRed({ code: "42501", message: "new row violates row-level security policy" }), false);
  assert.equal(esFallaDeRed({ code: "23505", message: "duplicate key" }), false);
  assert.equal(esFallaDeRed({ status: 401, message: "JWT expired" }), false);
  assert.equal(esFallaDeRed(null), false);
});

test("dos_registros_distintos_con_el_mismo_identificador_no_se_pierde_ninguno_el_de_este_telefono_se_reubica", () => {
  const mio = { id: "eg1", monto: 99999, concepto: "el mío", _nace: "bbb", _actualizado: "2026-11-19T10:00:05Z" };
  const deLaNube = { id: "eg1", monto: 111, concepto: "el del otro teléfono", _nace: "aaa", _actualizado: "2026-11-19T10:00:00Z" };
  const m = mezclarConNube({ egresos: [mio] }, { egresos: [deLaNube] }, { nuevoId: (id) => id + "-otro" });
  assert.deepEqual(m.datos.egresos.map(e => [e.id, e.monto]).sort(), [["eg1", 111], ["eg1-otro", 99999]]);
  assert.deepEqual(m.reubicados, [{ tabla: "egresos", de: "eg1", a: "eg1-otro" }]);
  const subir = m.porSubir.find(x => x.registro.id === "eg1-otro");
  assert.equal(subir.registro._nace, "bbb"); assert.equal(subir.registro._reubicadoDe, "eg1");
  const otraVez = mezclarConNube(m.datos, { egresos: [deLaNube, subir.registro] }, { nuevoId: (id) => id + "-otro" });
  assert.equal(otraVez.datos.egresos.length, 2, "ya resuelto, no se vuelve a mover"); assert.deepEqual(otraVez.reubicados, []);
});
test("el_mismo_registro_o_uno_de_antes_sin_marca_se_mezcla_como_siempre", () => {
  const a = { id: "eg1", monto: 1, _nace: "aaa", _actualizado: "2026-11-19T10:00:00Z" }, b = { ...a, monto: 2, _actualizado: "2026-11-19T11:00:00Z" };
  assert.deepEqual(mezclarConNube({ egresos: [a] }, { egresos: [b] }).datos.egresos.map(e => e.monto), [2]);
  assert.equal(mezclarConNube({ egresos: [{ id: "x", monto: 1 }] }, { egresos: [{ id: "x", monto: 2, _nace: "n", _actualizado: "2026-11-19T11:00:00Z" }] }).reubicados.length, 0);
});

test("mezclar_dos_veces_lo_mismo_reubica_con_el_mismo_identificador_y_no_duplica_el_gasto", () => {
  // React puede llamar dos veces la mezcla al rehacer un render: con un identificador al azar salían dos reubicados del
  // mismo gasto y los dos subían. Pasó con la máquina cargada (auditoria_identidad, 7 dic).
  const mio = { id: "eg1764200000000ab12cd3", concepto: "GASTO DEL OTRO TELEFONO", monto: 99999, _nace: "bbb" };
  const deLaNube = { id: "eg1764200000000ab12cd3", concepto: "GASTO DE UN TELEFONO", monto: 111, _nace: "aaa" };
  const a = mezclarConNube({ egresos: [mio] }, { egresos: [deLaNube] }), b = mezclarConNube({ egresos: [mio] }, { egresos: [deLaNube] });
  assert.equal(a.reubicados[0].a, b.reubicados[0].a);
  assert.notEqual(a.reubicados[0].a, mio.id);
  const otro = mezclarConNube({ egresos: [{ ...mio, _nace: "ccc" }] }, { egresos: [deLaNube] });
  assert.notEqual(otro.reubicados[0].a, a.reubicados[0].a, "otro registro distinto se reubica en otro lado");
});

// 24 dic: el que no se había enterado de la cancelación corregía después el mismo gasto, su versión era la más nueva, y lo cancelado
// volvía a contar sin que nadie lo dijera.
test("lo_cancelado_no_revive_porque_otro_telefono_lo_toco_sin_saberlo", () => {
  const g = { id: "e1", monto: 4800, concepto: "Renta", _actualizado: "2026-12-24T10:00:00Z" }, tachado = marcarCancelado({ ...g, _actualizado: "2026-12-24T11:00:00Z" }, { motivo: "Repetido", quien: "Migue", cuando: "2026-12-24T11:00:00.000Z" }), tocado = { ...g, parcelaId: "p1", _actualizado: "2026-12-24T12:00:00Z" };
  for (const [tabla] of [["egresos"], ["ingresos"], ["cajachica"], ["prestamos"], ["creditos"], ["aplicaciones"]]) {
    const uno = mezclarConNube({ [tabla]: [tachado] }, { [tabla]: [tocado] }), [x] = uno.datos[tabla]; assert.deepEqual([x.cancelado, x.motivoCancelacion, x.canceladoPor, x.parcelaId], [true, "Repetido", "Migue", "p1"], `${tabla}: sigue cancelado, con lo que el otro le puso`); assert.deepEqual(uno.porSubir.map(y => [y.tabla, y.registro.cancelado]), [[tabla, true]], "y a la nube, que lo traía vivo, se le dice");
    const dos = mezclarConNube({ [tabla]: [tocado] }, { [tabla]: [tachado] }); assert.equal(dos.datos[tabla][0].cancelado, true, `${tabla}: en el teléfono que no sabía, también`);
  }
  const vivo = { ...reactivado(tachado, { quien: "Luis", cuando: "2026-12-24T13:00:00.000Z" }), _actualizado: "2026-12-24T13:00:00Z" }, tres = mezclarConNube({ egresos: [tachado] }, { egresos: [vivo] }); assert.equal(tres.datos.egresos[0].cancelado, false, "lo que alguien reactivó a propósito sí queda vivo"); assert.deepEqual(tres.porSubir, []);
  const otraVez = marcarCancelado({ ...vivo, _actualizado: "2026-12-24T14:00:00Z" }, { motivo: "Ahora sí", quien: "Luis", cuando: "2026-12-24T14:00:00.000Z" }); assert.equal(mezclarConNube({ egresos: [{ ...vivo, _actualizado: "2026-12-24T15:00:00Z" }] }, { egresos: [otraVez] }).datos.egresos[0].motivoCancelacion, "Ahora sí");
});

// 24 dic: se corrigió dos veces seguidas con mala señal; la primera salió tarde y en la nube parecía más nueva que la segunda, que seguía en
// camino: la bajada regresaba lo de antes en la pantalla, y si se cerraba la app ahí se quedaba.
test("lo_que_este_telefono_todavia_no_sube_no_se_lo_pisa_lo_que_baja", () => {
  const v = { id: "v1", nota: "la segunda", _actualizado: "2026-12-24T20:00:03.000Z" }, deLaNube = { id: "v1", nota: "la primera", _actualizado: "2026-12-24T20:00:04.000+00:00" }, pendiente = (sec, id) => sec === "vehiculos" && id === "v1";
  assert.equal(mezclarConNube({ vehiculos: [v] }, { vehiculos: [deLaNube] }, { pendiente }).datos.vehiculos[0].nota, "la segunda"); assert.equal(mezclarConNube({ vehiculos: [v] }, { vehiculos: [deLaNube] }).datos.vehiculos[0].nota, "la primera", "lo que no está pendiente, como siempre");
  assert.equal(mezclarConNube({ vehiculos: [v] }, { vehiculos: [{ ...deLaNube, _borrado: "2026-12-24T20:00:05Z" }] }, { pendiente }).datos.vehiculos.length, 0, "lo borrado, borrado");
  // Una deuda pendiente sí se entera del abono de otro, y no se manda dos veces: ya va subiendo.
  const cr = { id: "cr1", monto: 5000, abonos: [], _actualizado: "2026-12-24T20:00:03.000Z" }, m = mezclarConNube({ creditos: [cr] }, { creditos: [{ ...cr, monto: 9000, abonos: [{ id: "ab1", monto: 100, fecha: "2026-12-24" }], _actualizado: "2026-12-24T20:00:04.000+00:00" }] }, { pendiente: () => true });
  assert.deepEqual([m.datos.creditos[0].monto, m.datos.creditos[0].abonos.length, m.porSubir], [5000, 1, []]);
});

test("los_mensajes_se_preguntan_cada_5_segundos_en_mensajes_y_cada_30_fuera_y_nunca_escondida_o_sin_señal", () => {
  assert.equal(tocaBajarMensajes({ ahora: 10000, ultima: 0, enMensajes: true }), true);
  assert.equal(tocaBajarMensajes({ ahora: 10000, ultima: 6000, enMensajes: true }), false);
  assert.equal(tocaBajarMensajes({ ahora: 11000, ultima: 6000, enMensajes: true }), true);
  assert.equal(tocaBajarMensajes({ ahora: 30000, ultima: 6000, enMensajes: false }), false);
  assert.equal(tocaBajarMensajes({ ahora: 36000, ultima: 6000, enMensajes: false }), true);
  assert.equal(tocaBajarMensajes({ ahora: 99999, ultima: 0, enMensajes: true, visible: false }), false);
  assert.equal(tocaBajarMensajes({ ahora: 99999, ultima: 0, enMensajes: true, enLinea: false }), false);
});

test("de_lo_que_llega_solo_cuenta_lo_nuevo_o_lo_mas_reciente_y_el_mismo_mensaje_no_cuenta_otra_vez", () => {
  const mio = { id: "m1", texto: "Ya regamos la 53", _actualizado: "2026-12-08T10:00:00Z" };
  const llegan = [{ id: "m1", texto: "Ya regamos la 53", _actualizado: "2026-12-08T10:00:03Z" }, { id: "m2", texto: "Enterado", _actualizado: "2026-12-08T10:01:00Z" }];
  assert.deepEqual(mensajesQueFaltan([mio], llegan).map(m => m.id), ["m2"], "mi mensaje, tal cual lo subí, no es novedad aunque la base le ponga otra hora");
  assert.deepEqual(mensajesQueFaltan([mio], [{ ...mio, propuestas: [{ id: "p1" }], _actualizado: "2026-12-08T10:05:00Z" }]).map(m => m.id), ["m1"], "si el otro lo cambió (confirmó algo), sí");
  assert.deepEqual(mensajesQueFaltan([{ ...mio, texto: "Ya regamos la 53 y la 51", _actualizado: "2026-12-08T10:09:00Z" }], llegan.slice(0, 1)), [], "lo que yo cambié después no lo pisa lo viejo de la nube");
  assert.deepEqual(mensajesQueFaltan([mio], [{ ...mio, _borrado: "2026-12-08T11:00:00Z" }]).map(m => m.id), ["m1"], "una lápida sí llega");
  assert.deepEqual(mensajesQueFaltan([], [{ id: "m9", _borrado: "2026-12-08T11:00:00Z" }]), []);
});
