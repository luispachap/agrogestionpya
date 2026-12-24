import { test } from "node:test";
import assert from "node:assert/strict";
import { subirRegistro, mismoRegistro } from "./subir.js";
import { versionAlNacer } from "./subirEvento.js";
import { marcarCancelado } from "./calculos.js";

// Una base de imitación con las reglas que importan aquí (hojas 22, 35 y 56), hechas como las hace PostgreSQL:
//  · un evento sólo NACE vigente, y esa regla se revisa también cuando un upsert acaba actualizando;
//  · la bitácora de auditoría no tiene regla para cambiar: un upsert de algo que ya estaba se rechaza;
//  · quien no puede editar, al actualizar no toca nada (cero renglones, sin error);
//  · un identificador ocupado por otro registro (otra marca de nacimiento) no se pisa.
function base({ puedeEditar = true } = {}) {
  const t = {}; const pasos = [];
  const tabla = (n) => (t[n] ||= new Map());
  const rls = (n) => ({ data: null, error: { code: "42501", message: `new row violates row-level security policy for table "${n}"` } });
  const ocupado = (n, id) => ({ data: null, error: { code: "23505", message: `identificador_ocupado: ya existe otro registro con el identificador "${id}" en ${n}.` } });
  const nace = (f) => f?.datos?._nace ?? null;
  return {
    t, pasos, fila: (n, id) => tabla(n).get(id),
    cliente: {
      upsert: async (n, f, { soloFaltantes = false } = {}) => {
        pasos.push(`upsert${soloFaltantes ? "-alta" : ""} ${n}`);
        if (n === "eventos" && f.estado !== "vigente") return rls(n);          // la regla de nacer, siempre
        const ya = tabla(n).get(f.id);
        if (ya && soloFaltantes) return { data: [], error: null };              // ya estaba: no se toca
        if (ya && (n === "auditoria" || !puedeEditar)) return rls(n);            // camino de actualizar sin permiso
        if (ya && nace(ya) && nace(ya) !== nace(f)) return ocupado(n, f.id);
        tabla(n).set(f.id, f); return { data: [f], error: null };
      },
      insert: async (n, f) => { pasos.push(`insert ${n}`); if (tabla(n).has(f.id)) return { data: null, error: { code: "23505", message: "duplicate key" } }; if (n === "eventos" && f.estado !== "vigente") return rls(n); tabla(n).set(f.id, f); return { data: [f], error: null }; },
      update: async (n, f) => {
        pasos.push(`update ${n}`);
        const ya = tabla(n).get(f.id);
        if (!ya || !puedeEditar || n === "auditoria") return { data: [], error: null };
        if (n === "eventos" && ya.estado !== "vigente") return { data: [ya], error: null };   // lo ya cancelado no se mueve
        tabla(n).set(f.id, f); return { data: [f], error: null };
      },
      leer: async (n, id) => { pasos.push(`leer ${n}`); return { data: tabla(n).get(id) || null, error: null }; },
    },
  };
}
const marca = { id: "ev-marca-mi3k2q1-abc1234", tipo: "marca", fecha: "2026-11-24", estado: "vigente", sentido: "entrada", _nace: "n-1" };
const renglon = { id: "a1795222807822b1rzyng3", fecha: "2026-11-24", tabla: "egresos", registroId: "e1", accion: "cancelo", quien: "Admin", _nace: "n-a" };

test("un_evento_vigente_se_da_de_alta_una_sola_vez", async () => {
  const b = base(); await subirRegistro(b.cliente, "eventos", marca);
  assert.deepEqual(b.pasos, ["upsert-alta eventos"]); assert.equal(b.fila("eventos", marca.id).estado, "vigente");
});
test("una_marca_corregida_que_ya_estaba_en_la_base_se_actualiza_y_no_se_rechaza", async () => {
  const b = base(); await subirRegistro(b.cliente, "eventos", marca);
  await subirRegistro(b.cliente, "eventos", { ...marca, estado: "corregido", corregidoPor: "ev-marca-2" });
  assert.deepEqual(b.pasos, ["upsert-alta eventos", "update eventos"], "no se intenta con upsert: la base lo rechazaba siempre");
  assert.equal(b.fila("eventos", marca.id).estado, "corregido");
});
test("un_evento_creado_y_cancelado_sin_senal_primero_nace_vigente_y_luego_se_cancela", async () => {
  const b = base();
  await subirRegistro(b.cliente, "eventos", { ...marca, estado: "cancelado", cancelado: { motivo: "PIN prestado", por: { id: "c1" }, cuando: "2026-11-24T17:00:00Z" } });
  assert.deepEqual(b.pasos, ["update eventos", "upsert-alta eventos", "update eventos"]);
  const f = b.fila("eventos", marca.id);
  assert.equal(f.estado, "cancelado"); assert.equal(f.datos.cancelado.motivo, "PIN prestado");
});
test("si_la_cuenta_no_puede_editar_el_evento_es_un_rechazo_y_no_falta_de_senal", async () => {
  const b = base({ puedeEditar: false }); await subirRegistro(b.cliente, "eventos", marca);
  await assert.rejects(() => subirRegistro(b.cliente, "eventos", { ...marca, estado: "cancelado", cancelado: { motivo: "x" } }), (e) => e.code === "42501");
  assert.equal(b.fila("eventos", marca.id).estado, "vigente", "lo de la base no cambió");
});
test("la_version_al_nacer_quita_solo_lo_que_trae_la_cancelacion_o_la_correccion", () => {
  const v = versionAlNacer({ id: "e", tipo: "marca", estado: "corregido", corregidoPor: "e2", cancelado: null, datos: { a: 1 }, _nace: "n1" });
  assert.deepEqual(v, { id: "e", tipo: "marca", estado: "vigente", datos: { a: 1 }, _nace: "n1" });
});

/* ── Con mala señal la base guarda y la respuesta no llega: el teléfono vuelve a subir lo mismo ── */
test("un_evento_que_ya_subio_y_se_vuelve_a_subir_no_se_rechaza_aunque_la_cuenta_no_pueda_editar", async () => {
  const b = base({ puedeEditar: false });                     // como el agrónomo: crea eventos, no los edita
  await subirRegistro(b.cliente, "eventos", marca);
  const otra = await subirRegistro(b.cliente, "eventos", marca);
  assert.equal(otra.id, marca.id, "regresa el que ya estaba, con su sello");
  assert.deepEqual(b.pasos, ["upsert-alta eventos", "upsert-alta eventos", "leer eventos"]);
});
test("un_renglon_de_la_bitacora_que_ya_subio_no_se_rechaza_al_reintentar", async () => {
  const b = base();
  await subirRegistro(b.cliente, "auditoria", renglon);
  await subirRegistro(b.cliente, "auditoria", renglon);       // antes: upsert → camino de actualizar → la base lo rechazaba
  assert.equal(b.t.auditoria.size, 1);
});
test("una_cancelacion_que_ya_subio_y_se_vuelve_a_subir_no_se_rechaza", async () => {
  const b = base(); await subirRegistro(b.cliente, "eventos", marca);
  const cancelado = { ...marca, estado: "cancelado", cancelado: { motivo: "PIN prestado" } };
  await subirRegistro(b.cliente, "eventos", cancelado);
  await subirRegistro(b.cliente, "eventos", cancelado);
  assert.equal(b.fila("eventos", marca.id).estado, "cancelado");
});
test("otro_registro_en_el_mismo_identificador_se_dice_como_ocupado_y_no_se_da_por_subido", async () => {
  for (const [tabla, r] of [["eventos", marca], ["auditoria", renglon]]) {
    const b = base(); await subirRegistro(b.cliente, tabla, r);
    await assert.rejects(() => subirRegistro(b.cliente, tabla, { ...r, _nace: "otra-marca" }), (e) => /identificador_ocupado/.test(e.message), tabla);
  }
  assert.equal(mismoRegistro({ id: "x" }, { id: "x", _nace: "n" }), true, "sin marca guardada no hay nada que cuidar (igual que la base)");
});
test("un_registro_comun_se_sube_encima_alta_o_correccion", async () => {
  const b = base(); const g = { id: "e1795222807822b1rzyng3", fecha: "2026-11-24", monto: 300, _nace: "n-e" };
  await subirRegistro(b.cliente, "compras", g); await subirRegistro(b.cliente, "compras", { ...g, monto: 350 });
  assert.equal(b.fila("compras", g.id).datos.monto, 350); assert.deepEqual(b.pasos, ["upsert compras", "upsert compras"]);
});

/* ── Quien puede dar de alta y no corregir (el agrónomo con las actividades, el encargado con los externos) ── */
const actividad = { id: "act1795222807822b1rzyng3", parcelaId: "pa1", fecha: "2026-11-24", tipo: "Riego", horas: 6, trabajadorId: "t1", _nace: "n-act" };
test("una_actividad_que_ya_subio_y_se_reintenta_no_se_rechaza_aunque_la_cuenta_solo_pueda_dar_de_alta", async () => {
  const b = base({ puedeEditar: false });
  await subirRegistro(b.cliente, "actividades", actividad);
  assert.equal(await subirRegistro(b.cliente, "actividades", { ...actividad, _actualizado: "2026-11-24T20:00:00Z" }), null);
  assert.deepEqual(b.pasos, ["upsert actividades", "upsert actividades", "leer actividades"]);
});
test("una_correccion_de_quien_solo_puede_dar_de_alta_se_dice_como_rechazo_y_no_como_subida", async () => {
  const b = base({ puedeEditar: false });
  await subirRegistro(b.cliente, "actividades", actividad);
  await assert.rejects(() => subirRegistro(b.cliente, "actividades", { ...actividad, horas: 8 }), (e) => e.code === "42501");
  assert.equal(b.fila("actividades", actividad.id).datos.horas, 6, "lo de la base no cambió");
});
test("otro_registro_en_el_identificador_de_quien_solo_puede_dar_de_alta_se_dice_como_ocupado", async () => {
  const b = base({ puedeEditar: false });
  await subirRegistro(b.cliente, "actividades", actividad);
  await assert.rejects(() => subirRegistro(b.cliente, "actividades", { ...actividad, _nace: "n-otro" }), (e) => e.code === "23505");
});

test("subir_una_correccion_hecha_sin_saber_que_ya_se_habia_cancelado_no_lo_revive_en_la_nube", async () => {
  const b = base(), g = { id: "e1", fecha: "2026-12-01", concepto: "Renta", monto: 4800 }; await subirRegistro(b.cliente, "egresos", marcarCancelado(g, { motivo: "Repetido", quien: "Migue", cuando: "2026-12-24T11:00:00.000Z" }));
  await subirRegistro(b.cliente, "egresos", { ...g, parcelaId: "p1" }); const f = b.fila("egresos", "e1").datos; assert.deepEqual([f.cancelado, f.motivoCancelacion, f.canceladoPor], [true, "Repetido", "Migue"]);
  await subirRegistro(b.cliente, "egresos", { ...g, cancelado: false, historialCancelacion: [{ en: "2026-12-24T11:00:00.000Z" }] }); assert.equal(b.fila("egresos", "e1").datos.cancelado, false, "reactivarlo a propósito sí");
});
test("lo_que_acaba_de_nacer_en_este_telefono_sube_sin_preguntar_primero", async () => {
  const b = base(), g = { id: "e2", fecha: "2026-12-01", concepto: "Gas", monto: 80 }; await subirRegistro(b.cliente, "egresos", { ...g, _nace: "n-1" }, { nuevo: true }); assert.deepEqual(b.pasos, ["upsert egresos"]);
  b.pasos.length = 0; await subirRegistro(b.cliente, "egresos", { ...g, id: "e3" }, { nuevo: true }); assert.deepEqual(b.pasos, ["leer egresos", "upsert egresos"], "si su identificador no es de este momento, otro teléfono pudo haberlo subido");
});

// ── Volver a mandar lo que iba en camino cuando se cerró la app (src/camino.js) ──
const enLaBase = (b, tabla, id, datos, actualizado, mas = {}) => { (b.t[tabla] ||= new Map()).set(id, { id, datos, actualizado, ...mas }); };
test("al_rescatar_un_registro_que_no_llego_se_sube", async () => {
  const b = base(); await subirRegistro(b.cliente, "vehiculos", { id: "v1", placas: "A1", _actualizado: "2026-12-24T20:00:00.000Z" }, { rescate: true }); assert.ok(b.fila("vehiculos", "v1"));
});
test("al_rescatar_no_se_le_encima_lo_viejo_a_lo_que_alguien_corrigio_despues", async () => {
  // El guardado sí había llegado y sólo se perdió la respuesta; mientras, otro teléfono lo corrigió.
  const b = base(); enLaBase(b, "vehiculos", "v1", { nota: "corregido por otro" }, "2026-12-24T21:00:00.000+00:00");
  await subirRegistro(b.cliente, "vehiculos", { id: "v1", nota: "lo que yo había puesto", _actualizado: "2026-12-24T20:00:00.000Z" }, { rescate: true });
  assert.equal(b.fila("vehiculos", "v1").datos.nota, "corregido por otro"); assert.deepEqual(b.pasos, ["leer vehiculos"]);
  // Si lo mío es más nuevo que lo de la nube, sí sube.
  await subirRegistro(b.cliente, "vehiculos", { id: "v1", nota: "lo mío, después", _actualizado: "2026-12-24T22:00:00.000Z" }, { rescate: true }); assert.equal(b.fila("vehiculos", "v1").datos.nota, "lo mío, después");
});
test("al_rescatar_un_credito_no_se_pierde_ni_el_abono_de_aqui_ni_la_correccion_de_alla", async () => {
  const b = base(), ab = (id, monto) => ({ id, monto, fecha: "2026-12-24" }); enLaBase(b, "creditos", "cr1", { nota: "corregida allá", abonos: [ab("a1", 100)] }, "2026-12-24T21:00:00.000+00:00");
  await subirRegistro(b.cliente, "creditos", { id: "cr1", nota: "la de aquí", abonos: [ab("a2", 200)], _actualizado: "2026-12-24T20:00:00.000Z" }, { rescate: true });
  const f = b.fila("creditos", "cr1"), abonos = f.abonos || f.datos.abonos; assert.deepEqual(abonos.map(a => a.id).sort(), ["a1", "a2"]); assert.equal(f.nota ?? f.datos.nota, "corregida allá");
});
test("al_rescatar_no_revive_lo_que_alguien_borro", async () => {
  const b = base(); enLaBase(b, "vehiculos", "v1", { nota: "x" }, "2026-12-24T19:00:00.000+00:00", { borrado: "2026-12-24T20:30:00.000+00:00" });
  await subirRegistro(b.cliente, "vehiculos", { id: "v1", nota: "x", _actualizado: "2026-12-24T20:00:00.000Z" }, { rescate: true }); assert.deepEqual(b.pasos, ["leer vehiculos"]);
});
test("al_rescatar_no_se_da_por_subido_lo_que_choca_con_OTRO_registro_del_mismo_identificador", async () => {
  // La base lo había rechazado y esa respuesta fue la que se perdió: es otro registro, no una versión más nueva del mío.
  const b = base(); enLaBase(b, "vehiculos", "v1", { nota: "el de otro", _nace: "n-otro" }, "2026-12-24T21:00:00.000+00:00");
  await assert.rejects(subirRegistro(b.cliente, "vehiculos", { id: "v1", nota: "el mío", _nace: "n-mio", _actualizado: "2026-12-24T20:00:00.000Z" }, { rescate: true }), (e) => e.code === "23505");
  assert.equal(b.fila("vehiculos", "v1").datos.nota, "el de otro");
});
test("para_saber_cual_es_mas_nuevo_cuenta_cuando_lo_toco_la_persona_y_no_cuando_salio", async () => {
  // Con mala señal, la primera corrección ($4,500) salió tarde: en la nube trae una hora posterior a la segunda ($450), que se quedó en camino.
  const b = base(), T = (h) => `2026-12-24T${h}Z`; enLaBase(b, "vehiculos", "v1", { nota: "4500", _tocado: T("20:00:00.000") }, "2026-12-24T20:00:04.000+00:00");
  await subirRegistro(b.cliente, "vehiculos", { id: "v1", nota: "450", _tocado: T("20:00:03.000"), _actualizado: T("20:00:03.000") }, { rescate: true }); assert.equal(b.fila("vehiculos", "v1").datos.nota, "450");
  // Lo que sale de la cola con lo de antes no se le encima a lo que alguien dijo después, aunque salga al último.
  await subirRegistro(b.cliente, "vehiculos", { id: "v1", nota: "4500", _tocado: T("20:00:00.000"), _actualizado: T("20:00:00.000") }, { rescate: true }); assert.equal(b.fila("vehiculos", "v1").datos.nota, "450");
  enLaBase(b, "egresos", "e1", { monto: 4500, _tocado: T("20:00:00.000"), _campos: { monto: T("20:00:00.000") } }, "2026-12-24T20:00:04.000+00:00");
  await subirRegistro(b.cliente, "egresos", { id: "e1", monto: 450, _tocado: T("20:00:03.000"), _actualizado: T("20:00:03.000"), _campos: { monto: T("20:00:03.000") } }, { rescate: true }); const f = b.fila("egresos", "e1"); assert.equal(Number(f.monto ?? f.datos.monto), 450);
});
