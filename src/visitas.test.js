import { test } from "node:test";
import assert from "node:assert/strict";
import { puntosParaVisitar, nuevaVisita, nuevaMuestra, nuevoDiagnostico, visitasDe, revisarFoto, distanciaM, rumbo, rumboEnPalabras } from "./visitas.js";

// Una parcela de 20 × 20 cuadros de 10 m con NDVI 0.7 y una esquina en 0.45.
function parcela(conMancha = true) {
  const ancho = 20, alto = 20, valores = new Float32Array(400), dentro = new Uint8Array(400).fill(1);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) valores[y * ancho + x] = conMancha && x < 5 && y < 5 ? 0.45 : 0.7 + ((x + y) % 3) * 0.01;
  return { valores, dentro, ancho, alto, geo: { norte: 23.0, oeste: -102.9, dx: 0.0000975, dy: 0.0000898 } };
}
const Q = { id: "u1", nombre: "AGRONOMO DE PRUEBA" };

test("la_zona_baja_da_puntos_separados_y_uno_sano_para_comparar", () => {
  const r = puntosParaVisitar(parcela());
  assert.equal(r.ok, true);
  const bajos = r.puntos.filter(p => p.tipo === "bajo"), sano = r.puntos.find(p => p.tipo === "sano");
  assert.ok(bajos.length >= 2 && bajos.length <= 3);
  assert.ok(bajos.every(p => p.valor === 0.45));
  assert.ok(sano && sano.valor > 0.69);
  for (let i = 0; i < bajos.length; i++) for (let j = i + 1; j < bajos.length; j++) assert.ok(distanciaM(bajos[i], bajos[j]) >= 30);
});

test("una_parcela_pareja_no_propone_visita", () => {
  const r = puntosParaVisitar(parcela(false));
  assert.equal(r.ok, false); assert.equal(r.pareja, true);
});

test("la_muestra_pide_foto_y_lo_que_se_vio", () => {
  const base = { visitaId: "v1", punto: 1, quien: Q, cuando: "2026-12-08T16:00:00Z", fecha: "2026-12-08" };
  assert.equal(nuevaMuestra({ ...base, vio: ["manchas"] }).ok, false);
  assert.equal(nuevaMuestra({ ...base, fotos: ["archivo:x.jpg"] }).ok, false);
  assert.equal(nuevaMuestra({ ...base, fotos: ["archivo:x.jpg"], vio: ["manchas", "inventado"] }).evento.datos.vio.length, 1);
});

test("la_visita_junta_sus_muestras_y_el_ultimo_diagnostico_vale", () => {
  const v = nuevaVisita({ parcelaId: "p1", puntos: [{ n: 1, tipo: "bajo", lat: 23, lng: -102.9 }, { n: 2, tipo: "sano", lat: 23.001, lng: -102.9 }], quien: Q, cuando: "2026-12-08T10:00:00Z", fecha: "2026-12-08", azar: 0.1 }).evento;
  const m = nuevaMuestra({ visitaId: v.id, punto: 1, fotos: ["archivo:a.jpg"], vio: ["amarillas"], quien: { id: "t1", nombre: "ANA" }, cuando: "2026-12-08T16:00:00Z", fecha: "2026-12-08", azar: 0.2 }).evento;
  let [x] = visitasDe([v, m]);
  assert.equal(x.estado, "por_visitar"); assert.equal(x.faltan, 1); assert.equal(x.puntos[0].muestras[0].quien, "ANA");
  const m2 = nuevaMuestra({ visitaId: v.id, punto: 2, fotos: ["archivo:b.jpg"], vio: ["nada"], quien: { id: "t1", nombre: "ANA" }, cuando: "2026-12-08T16:10:00Z", fecha: "2026-12-08", azar: 0.3 }).evento;
  [x] = visitasDe([v, m, m2]); assert.equal(x.estado, "por_revisar");
  const d1 = nuevoDiagnostico({ visitaId: v.id, dice: "Falta de agua en la orilla", quien: Q, cuando: "2026-12-09T10:00:00Z", fecha: "2026-12-09", azar: 0.4 }).evento;
  const d2 = nuevoDiagnostico({ visitaId: v.id, dice: "Pudrición blanca, confirmar con laboratorio", quien: Q, cuando: "2026-12-09T11:00:00Z", fecha: "2026-12-09", azar: 0.5 }).evento;
  [x] = visitasDe([v, m, m2, d1, d2]); assert.equal(x.estado, "con_diagnostico"); assert.match(x.diagnostico.dice, /Pudrición/);
});

test("una_foto_lisa_sale_borrosa_y_una_oscura_sale_oscura", () => {
  const lisa = new Uint8Array(100 * 100).fill(120);
  assert.equal(revisarFoto(lisa, 100, 100).sirve, false);
  const oscura = new Uint8Array(100 * 100).map((_, i) => (i % 2 ? 30 : 0));
  assert.ok(revisarFoto(oscura, 100, 100).problemas.some(p => /oscura/.test(p)));
  const buena = new Uint8Array(100 * 100).map((_, i) => ((i * 7919) % 256));
  assert.equal(revisarFoto(buena, 100, 100).sirve, true);
});

test("hacia_donde_ir", () => {
  assert.equal(rumboEnPalabras(rumbo({ lat: 23, lng: -102.9 }, { lat: 23.01, lng: -102.9 })), "norte");
  assert.equal(rumboEnPalabras(rumbo({ lat: 23, lng: -102.9 }, { lat: 23, lng: -102.89 })), "este");
});
