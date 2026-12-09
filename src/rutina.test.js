import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rutaDeRevision, nuevaRutina, idDeRutina, nuevaFicha, fichasDe, fichaEnPalabras, ultimasRevisiones, REVISAR_CADA_DIAS } from "./rutina.js";
import { nuevaVisita, nuevaMuestra, visitasDe } from "./visitas.js";

const Q = { id: "u1", nombre: "Persona Uno", rol: "encargado" }, HOY = "2026-12-09";
const PARCELAS = [{ id: "pa", nombre: "Parcela A", cultivo: "Ajo" }, { id: "pb", nombre: "Parcela B", cultivo: "Ajo" }, { id: "pc", nombre: "Parcela C", cultivo: "Chile" }, { id: "pd", nombre: "Parcela D", cultivo: "En descanso" }, { id: "pe", nombre: "Parcela E" }];
const revision = (parcelaId, fecha, vio = ["nada"]) => {
  const v = nuevaRutina({ parcelaId, quien: Q, cuando: `${fecha}T15:00:00Z`, fecha }).evento;
  const m = nuevaMuestra({ visitaId: v.id, punto: 1, fotos: ["archivo:x.jpg"], vio, quien: Q, cuando: `${fecha}T15:10:00Z`, fecha, azar: "aa" }).evento;
  return [v, m];
};

test("la_ruta_pone_primero_lo_que_pidio_el_satelite_luego_lo_nunca_revisado_y_luego_lo_que_lleva_mas_dias", () => {
  const sat = nuevaVisita({ parcelaId: "pc", lectura: { dia: "2026-12-06" }, puntos: [{ n: 1, tipo: "bajo", lat: 23, lng: -102.9 }, { n: 2, tipo: "sano", lat: 23.001, lng: -102.9 }], quien: Q, cuando: "2026-12-07T15:00:00Z", fecha: "2026-12-07", azar: "s1" }).evento;
  const r = rutaDeRevision({ parcelas: PARCELAS, eventos: [sat, ...revision("pa", "2026-11-25"), ...revision("pc", "2026-12-08")], hoy: HOY });
  assert.deepEqual(r.lista.map(x => x.parcela), ["Parcela C", "Parcela B", "Parcela A"]);
  assert.match(r.lista[0].porque, /El satélite señaló 2 puntos por ver \(pasada del 2026-12-06\)/); assert.equal(r.lista[0].visitaPedida, sat.id);
  assert.match(r.lista[1].porque, /No tiene ninguna revisión registrada/);
  assert.match(r.lista[2].porque, /Lleva 14 días sin revisión registrada \(se revisa cada 7\)/);
  assert.equal(r.tocan, 3);
});

test("lo_que_no_tiene_cultivo_o_esta_en_descanso_no_se_manda_a_revisar", () => {
  const r = rutaDeRevision({ parcelas: PARCELAS, eventos: [], hoy: HOY });
  assert.deepEqual(r.sinCultivo.map(x => x.parcela), ["Parcela D", "Parcela E"]);
  assert.ok(!r.lista.some(x => ["pd", "pe"].includes(x.parcelaId)));
  const conCiclo = rutaDeRevision({ parcelas: PARCELAS, siembras: [{ id: "s1", parcelaId: "pe", cultivoNombre: "Frijol", fechaSiembra: "2026-10-01", estado: "activa" }], eventos: [], hoy: HOY });
  assert.equal(conCiclo.lista.find(x => x.parcelaId === "pe")?.cultivo, "Frijol");
});

test("la_revisada_hace_poco_no_toca_y_dice_en_cuantos_dias_y_la_de_hoy_queda_al_final", () => {
  const r = rutaDeRevision({ parcelas: PARCELAS.slice(0, 2), eventos: [...revision("pa", "2026-12-06"), ...revision("pb", HOY)], hoy: HOY });
  const a = r.lista.find(x => x.parcelaId === "pa"), b = r.lista.find(x => x.parcelaId === "pb");
  assert.equal(a.toca, false); assert.match(a.porque, /Revisada hace 3 días; le toca en 4/);
  assert.equal(b.hechaHoy, true); assert.match(b.porque, /Revisada hoy por Persona Uno/);
  assert.equal(r.lista[r.lista.length - 1].parcelaId, "pb"); assert.equal(r.tocan, 0); assert.equal(r.hechasHoy, 1);
  assert.equal(REVISAR_CADA_DIAS, 7);
});

test("la_revision_de_rutina_de_una_parcela_en_un_dia_es_un_solo_hecho_aunque_la_empiecen_dos_telefonos", () => {
  const a = nuevaRutina({ parcelaId: "pa", quien: Q, cuando: "2026-12-09T14:00:00Z", fecha: HOY }).evento, b = nuevaRutina({ parcelaId: "pa", quien: { id: "u2", nombre: "Otra" }, cuando: "2026-12-09T14:05:00Z", fecha: HOY }).evento;
  assert.equal(a.id, b.id); assert.equal(a.id, idDeRutina("pa", HOY));
  assert.equal(a.datos.clase, "rutina"); assert.deepEqual(a.datos.puntos, [{ n: 1, tipo: "rutina" }]);
});

test("una_revision_de_rutina_sin_nada_raro_queda_sin_novedad_y_con_algo_raro_espera_al_agronomo", () => {
  const limpia = visitasDe(revision("pa", HOY))[0], rara = visitasDe(revision("pb", HOY, ["amarillas"]))[0];
  assert.equal(limpia.clase, "rutina"); assert.equal(limpia.estado, "sin_novedad");
  assert.equal(rara.estado, "por_revisar");
  assert.equal(ultimasRevisiones(revision("pa", HOY)).get("pa").fecha, HOY);
});

test("la_ficha_de_la_parcela_guarda_lo_ultimo_que_se_dijo_de_cada_dato_y_lo_no_dicho_no_se_supone", () => {
  assert.equal(nuevaFicha({ parcelaId: "pa", quien: Q, cuando: "2026-12-09T14:00:00Z", fecha: HOY }).ok, false);
  assert.equal(nuevaFicha({ parcelaId: "pa", suelo: "lunar", quien: Q, cuando: "2026-12-09T14:00:00Z", fecha: HOY }).ok, false);
  const e1 = nuevaFicha({ parcelaId: "pa", suelo: "arcilloso", quien: Q, cuando: "2026-12-08T14:00:00Z", fecha: "2026-12-08", azar: "a" }).evento;
  const e2 = nuevaFicha({ parcelaId: "pa", ambiente: "invernadero", quien: Q, cuando: "2026-12-09T14:00:00Z", fecha: HOY, azar: "b" }).evento;
  const e3 = nuevaFicha({ parcelaId: "pa", suelo: "franco", quien: Q, cuando: "2026-12-09T15:00:00Z", fecha: HOY, azar: "c" }).evento;
  const f = fichasDe([e1, e2, e3]).get("pa");
  assert.equal(f.suelo, "franco"); assert.equal(f.ambiente, "invernadero");
  assert.equal(fichaEnPalabras(f), "suelo franco · invernadero"); assert.equal(fichaEnPalabras(null), "suelo y ambiente sin decir");
});

test("el_recorrido_no_dice_que_nadie_ha_ido_ni_lo_lee_ningun_modulo_de_dinero_ni_de_asistencia", () => {
  const codigo = readFileSync(new URL("./rutina.js", import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(codigo, /nadie ha ido|no la han revisado|abandonad/i);
  for (const f of ["resultado.js", "pagos.js", "cierreMes.js", "movimientos.js", "caja.js", "cuadrillas.js", "checador.js", "jornada.js"]) assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), "utf8"), /rutina\.js|expediente\.js/, f);
});
