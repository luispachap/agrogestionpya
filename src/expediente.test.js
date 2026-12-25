import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expedienteDe, textoDelExpediente, costoMaximo, enDolares, nuevaRecomendacion, nuevaRevision, recomendacionesDe, expedientesDeLaSemana, MAX_FOTOS, PRECIOS, UNIDADES_FIJAS, UNIDADES_POR_FOTO } from "./expediente.js";
import { nuevaRutina, nuevaFicha } from "./rutina.js";
import { nuevaMuestra, nuevoDiagnostico } from "./visitas.js";
import { analisisNuevo } from "./nutricion.js";

const Q = { id: "u1", nombre: "PERSONA CON NOMBRE", rol: "encargado" }, FITO = { id: "u2", nombre: "AGRONOMO DE PRUEBA", rol: "agronomo" }, HOY = "2026-12-09";
const P = { id: "pa", nombre: "Parcela A", hectareas: 4, cultivo: "Ajo" };
const revision = (fecha, vio, fotos, nota = "", azar = "m") => {
  const v = nuevaRutina({ parcelaId: "pa", quien: Q, cuando: `${fecha}T15:00:00Z`, fecha }).evento;
  return [v, nuevaMuestra({ visitaId: v.id, punto: 1, fotos, vio, nota, quien: Q, cuando: `${fecha}T15:10:00Z`, fecha, azar }).evento];
};
const DATA = () => ({
  parcelas: [P, { id: "pb", nombre: "Parcela B", cultivo: "Ajo" }, { id: "pc", nombre: "Parcela C" }],
  siembras: [{ id: "s1", parcelaId: "pa", cultivoNombre: "Ajo", variedadNombre: "Perla", fechaSiembra: "2026-10-01", estado: "activa" }],
  inventario: [{ id: "i1", nombre: "Mancozeb 80", ingredienteActivo: "mancozeb" }],
  aplicaciones: [{ id: "a1", fecha: "2026-12-02", parcelaId: "pa", tipo: "Fumigación", productos: [{ id: "i1", nombre: "Mancozeb 80", dosis: 2, unidad: "kg/ha" }], costo: 99999 },
    { id: "a2", fecha: "2026-10-01", parcelaId: "pa", tipo: "Vieja", productos: [] }, { id: "a3", fecha: "2026-12-03", parcelaId: "pa", tipo: "Cancelada", productos: [], cancelado: { motivo: "x" } }],
  eventos: [
    ...revision("2026-12-05", ["nada"], ["archivo:f1.jpg"], "", "m1"), ...revision("2026-12-08", ["amarillas", "secas"], ["archivo:f2.jpg", "archivo:f3.jpg", "archivo:f4.jpg"], "en la orilla norte", "m2"),
    ...revision("2026-11-20", ["plaga"], ["archivo:viejo.jpg"], "", "m0"),
    nuevaFicha({ parcelaId: "pa", suelo: "arcilloso", ambiente: "abierto", quien: FITO, cuando: "2026-12-01T15:00:00Z", fecha: "2026-12-01", azar: "f" }).evento,
    analisisNuevo({ parcelaId: "pa", clase: "suelo", fechaMuestra: "2026-09-15", ppm: { N: 12, P2O5: 30 }, disponible: { N: 40 }, quien: FITO, cuando: "2026-09-20T15:00:00Z", fecha: "2026-09-20", azar: "an" }).evento,
    analisisNuevo({ parcelaId: "pa", clase: "hoja", fechaMuestra: "2026-11-30", ppm: { K2O: 2.1 }, quien: FITO, cuando: "2026-12-01T16:00:00Z", fecha: "2026-12-01", azar: "ah" }).evento,
  ],
});

test("el_expediente_junta_lo_de_la_semana_y_lo_del_mes_de_esa_parcela_sin_lo_cancelado_ni_lo_viejo", () => {
  const x = expedienteDe({ parcela: P, data: DATA(), hoy: HOY });
  assert.equal(x.cultivo, "Ajo"); assert.equal(x.variedad, "Perla"); assert.equal(x.diasDesdeSiembra, 69);
  assert.equal(x.suelo, "Arcilloso (barro)"); assert.equal(x.ambiente, "Campo abierto");
  assert.deepEqual(x.revisiones.map(r => r.fecha), ["2026-12-05", "2026-12-08"]);
  assert.deepEqual(x.aplicaciones.map(a => a.tipo), ["Fumigación"]); assert.equal(x.aplicaciones[0].productos[0].ingrediente, "mancozeb");
  assert.deepEqual(x.analisis.map(a => a.clase), ["suelo", "hoja"]);
  assert.equal(x.semana, "2026-12-07"); assert.equal(x.hayMaterial, true);
});

test("viajan_a_lo_mas_tres_fotos_y_primero_las_de_donde_se_vio_algo", () => {
  const x = expedienteDe({ parcela: P, data: DATA(), hoy: HOY });
  assert.equal(x.fotos.length, MAX_FOTOS); assert.equal(x.fotosEnTotal, 4);
  assert.deepEqual(x.fotos, ["archivo:f2.jpg", "archivo:f3.jpg", "archivo:f4.jpg"]);
});

test("lo_que_falta_se_dice_y_viaja_y_no_registrado_no_es_no_hecho", () => {
  const x = expedienteDe({ parcela: P, data: DATA(), hoy: HOY }), t = textoDelExpediente(x);
  assert.ok(x.falta.includes("No hay análisis de agua.")); assert.ok(x.falta.some(f => /No hay riegos registrados.*puede que sí se regó y no se anotó/.test(f)));
  assert.match(t, /LO QUE FALTA \(no lo supongas\):\n- No hay análisis de agua\./);
  const vacia = expedienteDe({ parcela: { id: "pz", nombre: "Parcela Z" }, data: { parcelas: [], eventos: [] }, hoy: HOY });
  assert.equal(vacia.hayMaterial, false);
  assert.ok(vacia.falta.includes("No se ha dicho qué hay sembrado.") && vacia.falta.includes("La parcela no tiene hectáreas.") && vacia.falta.includes("No se ha dicho el tipo de suelo."));
});

test("en_lo_que_viaja_no_van_nombres_de_personas_ni_dinero", () => {
  const d = DATA(); d.eventos.push(nuevoDiagnostico({ visitaId: d.eventos[2].id, dice: "Falta de riego en la orilla", quien: FITO, cuando: "2026-12-08T20:00:00Z", fecha: "2026-12-08", azar: "d" }).evento);
  const t = textoDelExpediente(expedienteDe({ parcela: P, data: d, hoy: HOY }));
  assert.doesNotMatch(t, /PERSONA CON NOMBRE|AGRONOMO DE PRUEBA|99999|\$/);
  assert.match(t, /Hojas amarillas, Puntas secas\. Nota: en la orilla norte\. 3 fotos/);
  assert.match(t, /2026-12-02 Fumigación: Mancozeb 80 \(mancozeb\) 2 kg\/ha/);
  assert.match(t, /LO QUE EL AGRÓNOMO DEL RANCHO HA DIAGNOSTICADO AQUÍ:\n- 2026-12-08: Falta de riego en la orilla/);
});

test("lo_mas_que_puede_costar_es_lo_mismo_que_aparta_el_servidor", () => {
  const x = expedienteDe({ parcela: P, data: DATA(), hoy: HOY }), t = textoDelExpediente(x);
  const esperado = (p) => Math.ceil((UNIDADES_FIJAS + Math.ceil(t.length / 2) + UNIDADES_POR_FOTO * 3) * p.entrada + p.maxSalida * p.salida);
  assert.equal(costoMaximo(x, "economico"), esperado(PRECIOS.economico)); assert.equal(costoMaximo(x, "superior"), esperado(PRECIOS.superior));
  assert.equal(enDolares(costoMaximo(x, "economico")), "menos de un centavo de dólar"); assert.match(enDolares(costoMaximo(x, "superior")), /^hasta 0\.0[2-9] dólares$/);
  const servidor = readFileSync(new URL("../supabase/functions/opinion-agronomica/nucleo.ts", import.meta.url), "utf8");
  for (const n of ["economico: { modelo: \"claude-haiku-5-5\", entrada: 0.10, salida: 0.50, maxSalida: 6000 }", "superior: { modelo: \"claude-sonnet-5-6\", entrada: 2, salida: 10, maxSalida: 6000 }", "UNIDADES_FIJAS = 1800, UNIDADES_POR_FOTO = 1700", "MAX_TEXTO = 7000, MAX_FOTOS = 3"]) assert.ok(servidor.includes(n), n);
});

const RESPUESTA = { resumen: "Puntas amarillas en la orilla norte.", recomendaciones: [
  { que: "Revisar el riego de la orilla norte", fundamento: "No hay riegos registrados y se vieron puntas secas.", basado_en: ["revisión del 2026-12-08"], confianza: "media", falta: ["análisis de agua"] },
  { que: "Valorar un fungicida preventivo", fundamento: "Ya pasaron 7 días del mancozeb.", basado_en: ["aplicación del 2026-12-02"], confianza: "inventada", falta: [] }, { que: "", fundamento: "vacía" }],
  revisar: ["foto de la raíz"], avisos: [], uso: { modelo: "claude-haiku-5-5", microusd: 2100 } };

test("la_recomendacion_se_guarda_como_propuesta_con_que_se_le_mando_y_una_confianza_rara_es_baja", () => {
  const x = expedienteDe({ parcela: P, data: DATA(), hoy: HOY });
  const r = nuevaRecomendacion({ expediente: x, respuesta: RESPUESTA, quien: FITO, cuando: "2026-12-09T18:00:00Z", fecha: HOY, azar: "r" });
  assert.equal(r.ok, true); const d = r.evento.datos;
  assert.equal(d.recomendaciones.length, 2); assert.equal(d.recomendaciones[1].confianza, "baja"); assert.deepEqual(d.recomendaciones[0].basadoEn, ["revisión del 2026-12-08"]);
  assert.deepEqual([d.conQue.revisiones, d.conQue.fotos, d.conQue.aplicaciones, d.conQue.riegos], [2, 3, 1, 0]); assert.equal(d.semana, "2026-12-07");
  assert.equal(nuevaRecomendacion({ expediente: x, respuesta: { recomendaciones: [] }, quien: FITO, cuando: "2026-12-09T18:00:00Z", fecha: HOY }).ok, false);
});

test("el_agronomo_decide_una_por_una_modificar_pide_como_queda_y_vale_la_ultima_decision", () => {
  const x = expedienteDe({ parcela: P, data: DATA(), hoy: HOY });
  const rec = nuevaRecomendacion({ expediente: x, respuesta: RESPUESTA, quien: FITO, cuando: "2026-12-09T18:00:00Z", fecha: HOY, azar: "r" }).evento;
  assert.equal(nuevaRevision({ recomendacionId: rec.id, n: 0, decision: "modificada", dice: "", quien: FITO, cuando: "2026-12-09T19:00:00Z", fecha: HOY }).ok, false);
  assert.equal(nuevaRevision({ recomendacionId: rec.id, n: 0, decision: "quizá", quien: FITO, cuando: "2026-12-09T19:00:00Z", fecha: HOY }).ok, false);
  const a = nuevaRevision({ recomendacionId: rec.id, n: 0, decision: "aceptada", quien: FITO, cuando: "2026-12-09T19:00:00Z", fecha: HOY, azar: "1" }).evento;
  const b = nuevaRevision({ recomendacionId: rec.id, n: 0, decision: "modificada", dice: "Regar mañana y revisar el gotero", quien: FITO, cuando: "2026-12-09T19:30:00Z", fecha: HOY, azar: "2" }).evento;
  const c = nuevaRevision({ recomendacionId: rec.id, n: 1, decision: "ignorada", quien: FITO, cuando: "2026-12-09T19:40:00Z", fecha: HOY, azar: "3" }).evento;
  let l = recomendacionesDe([rec]); assert.equal(l[0].porRevisar, 2);
  l = recomendacionesDe([rec, a, b, c]);
  assert.equal(l[0].porRevisar, 0); assert.equal(l[0].recomendaciones[0].revision.decision, "modificada"); assert.equal(l[0].recomendaciones[0].revision.dice, "Regar mañana y revisar el gotero");
  assert.equal(l[0].recomendaciones[0].historial[0].decision, "aceptada"); assert.equal(l[0].recomendaciones[1].revision.decision, "ignorada");
  // Y lo decidido viaja en el expediente siguiente, para que la IA no repita lo mismo.
  const d = DATA(); d.eventos.push(rec, a, b, c);
  assert.match(textoDelExpediente(expedienteDe({ parcela: P, data: d, hoy: "2026-12-15" })), /«Revisar el riego de la orilla norte» → modificada: Regar mañana y revisar el gotero/);
});

test("solo_se_ofrece_expediente_de_parcelas_con_cultivo_y_con_algo_de_la_semana_y_se_dice_si_ya_se_mando", () => {
  const d = DATA(); let l = expedientesDeLaSemana({ data: d, hoy: HOY });
  assert.deepEqual(l.map(x => x.parcela), ["Parcela A"]); assert.equal(l[0].yaMandado, null);
  const rec = nuevaRecomendacion({ expediente: l[0], respuesta: RESPUESTA, quien: FITO, cuando: "2026-12-09T18:00:00Z", fecha: HOY, azar: "r" }).evento; d.eventos.push(rec);
  assert.equal(expedientesDeLaSemana({ data: d, hoy: HOY })[0].yaMandado, rec.id);
});

test("una_recomendacion_no_es_diagnostico_ni_crea_nada_y_el_modulo_no_llama_a_nadie", () => {
  const codigo = readFileSync(new URL("./expediente.js", import.meta.url), "utf8");
  assert.doesNotMatch(codigo, /fetch\(|supabase|functions\.invoke|\badd\(|\bupd\(|diagnostico_campo|"aplicaciones"\s*,|indicaciones/);
  const servidor = readFileSync(new URL("../supabase/functions/opinion-agronomica/nucleo.ts", import.meta.url), "utf8");
  assert.match(servidor, /NO recetes dosis/); assert.match(servidor, /reservar_ia_mes/); assert.match(servidor, /OPERACION = "opinion_agronomica"/);
  const pantalla = readFileSync(new URL("./pantallas/Visitas.jsx", import.meta.url), "utf8");
  assert.equal((pantalla.match(/pedirOpinion\(/g) || []).length, 1, "la IA se pide en un solo lugar: el botón");
  assert.doesNotMatch(pantalla, /useEffect\([^)]*pedirOpinion/);
});

test("lo_que_se_rego_segun_el_trabajo_registrado_tambien_va_en_el_expediente_sin_inventar_horas", () => {
  const x = expedienteDe({ parcela: P, data: { ...DATA(), actividadesContables: [{ id: "r1", tipo: "Riego", parcelaId: P.id, fecha: "2026-12-04", costoMO: 1, _deRaya: {} }] }, hoy: HOY });
  assert.deepEqual(x.riegos, [{ fecha: "2026-12-04", horas: null, lamina: null }]); assert.equal(x.falta.some(f => /No hay riegos registrados/.test(f)), false); assert.ok(x.falta.some(f => /no dicen cuántas horas/.test(f)));
});

// 25 dic: a la IA le llegaba «Sembrado el 2026-06-29 (hace 179 días)» de un ajo que se sembró en septiembre: ese día empezó a trabajarse la tierra.
test("el_expediente_dice_cuando_se_sembro_y_no_cuando_se_empezo_a_trabajar_la_tierra", () => {
  const de = (mas) => { const d = DATA(); d.siembras = [{ id: "s1", parcelaId: "pa", cultivoNombre: "Ajo", fechaSiembra: "2026-06-29", fechaCosechaEstimada: "2027-07-31", estado: "activa", deLaRaya: { desde: "2026-06-29", hasta: "2026-11-13" }, ...mas }]; return expedienteDe({ parcela: P, data: d, hoy: HOY }); };
  const x = de({ _sembrado: { desde: "2026-08-28", hasta: "2026-09-17" } }); assert.equal(x.fechaSiembra, "2026-08-28"); assert.equal(x.diasDesdeSiembra, 103); assert.match(textoDelExpediente(x), /Sembrado del 2026-08-28 al 2026-09-17 \(hace 103 días que se empezó a sembrar\)/);
  const no = de({ _sembrado: null }); assert.equal(no.fechaSiembra, ""); assert.equal(no.diasDesdeSiembra, null); assert.doesNotMatch(textoDelExpediente(no), /Sembrado/); assert.ok(no.falta.some(f => /No hay siembra registrada: esa tierra se trabaja desde el 2026-06-29/.test(f)), no.falta.join("|"));
});
