// ¿QUÉ PARCELA TENGO MÁS CERCA? (25 dic). En la captura de campo, «Usar mi ubicación» enseñaba «NaNkm» en las parcelas sin coordenadas —en el rancho, todas—, y si el teléfono no daba la
// ubicación la app inventaba una en Sonora («Ubicación demo») y ordenaba las parcelas por qué tan lejos quedaban de ahí. Coordenadas inventadas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dondeEstan, porCercania } from "./cercania.js";
import { guardarLimite, limitesDe } from "./mapa.js";

const P = [{ id: "a", nombre: "Lejos", lat: 23.2, lng: -102.9 }, { id: "b", nombre: "Sin ubicación" }, { id: "c", nombre: "Con su límite" }, { id: "d", nombre: "Cerca", lat: 23.001, lng: -102.9 }], YO = { lat: 23, lng: -102.9 };
const limite = guardarLimite({ de: { tipo: "parcela", id: "c" }, anillo: [[23.01, -102.901], [23.012, -102.901], [23.012, -102.899], [23.01, -102.899]], fuente: "dibujado", parcelas: P, quien: { id: "u1", nombre: "Prueba" }, cuando: "2026-12-01T12:00:00Z", fecha: "2026-12-01", azar: 0.1 });

test("de_una_parcela_sin_ubicacion_no_se_inventa_a_cuanto_queda", () => {
  assert.equal(limite.ok, true, limite.dice); const donde = dondeEstan(P, limitesDe([limite.evento])); assert.deepEqual([...donde.keys()].sort(), ["a", "c", "d"], "la escrita, o el centro de su límite en el mapa");
  const l = porCercania(P, donde, YO); assert.deepEqual(l.map(x => x.parcela.id), ["d", "c", "a", "b"], "las que se saben, de la más cercana a la más lejana; las demás al final");
  assert.deepEqual(l.map(x => x.km == null ? null : Math.round(x.km * 10) / 10), [0.1, 1.2, 22.2, null]);
});
test("sin_ubicacion_del_telefono_la_lista_queda_como_estaba", () => { assert.deepEqual(porCercania(P, dondeEstan(P), null).map(x => [x.parcela.id, x.km]), [["a", null], ["b", null], ["c", null], ["d", null]]); assert.equal(dondeEstan([{ id: "x", lat: "", lng: "" }, { id: "y", lat: 0, lng: 0 }]).size, 0); });
test("ninguna_pantalla_supone_donde_esta_la_gente", () => { const t = readFileSync(new URL("./partes/campo.jsx", import.meta.url), "utf8"); assert.doesNotMatch(t, /simulado|Ubicación demo|29\.09|-111\.04/); });
