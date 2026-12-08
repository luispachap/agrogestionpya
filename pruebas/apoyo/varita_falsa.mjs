// Fabrica UNA imagen de satélite DE MENTIRA para la varita (no es de ningún lugar): dos parcelas pegadas, con caminos
// alrededor, monte parejo afuera y un manchón de nube. Uso: node varita_falsa.mjs <carpeta> → varita.tif y catalogo.json
import { writeFileSync } from "node:fs";
import { tiff } from "./geotiff_a_mano.mjs";
const carpeta = process.argv[2], W = 150, H = 150, oeste = -102.7065, norte = 22.9067, res = 0.00009;
const dn = (r) => Math.round(r * 10000 + 1000);   // pasada nueva: trae el desfase de 1000
// rojo, verde, azul, infrarrojo (reflectancia) y lo que dice el satélite de cada cuadro
const AJO = [0.05, 0.09, 0.04, 0.40], BARBECHO = [0.18, 0.15, 0.12, 0.22], CAMINO = [0.27, 0.26, 0.25, 0.29], MONTE = [0.11, 0.10, 0.08, 0.26];
const que = (x, y) => {
  if (x >= 112 && x < 135 && y >= 15 && y < 38) return [MONTE, 9];                    // nube
  if (y >= 55 && y < 90 && x >= 45 && x < 75) return [AJO, 4];                       // parcela A: 30 × 35 cuadros
  if (y >= 55 && y < 90 && x >= 75 && x < 105) return [BARBECHO, 5];                 // parcela B, pegada a la A
  if (y >= 53 && y < 92 && x >= 43 && x < 107) return [CAMINO, 5];                   // camino de dos cuadros alrededor
  return [MONTE, 4];
};
const surco = (x, y) => 1 + 0.03 * Math.sin(x * 1.3 + y * 0.4);
const banda = (f) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => f(x, y)));
const b = (k) => banda((x, y) => dn(que(x, y)[0][k] * surco(x, y)));
writeFileSync(`${carpeta}/varita.tif`, tiff([b(2), b(1), b(0), b(3), banda((x, y) => que(x, y)[1]), banda(() => 255)], { W, H, bits: 16, oeste, norte, res }));
const cubre = { type: "Polygon", coordinates: [[[-103, 22], [-102, 22], [-102, 23.5], [-103, 23.5], [-103, 22]]] };
const esc = (id, utc, nubes) => ({ id, geometry: cubre, properties: { datetime: utc, "eo:cloud_cover": nubes, platform: "sentinel-2c", "s2:processing_baseline": "05.13", "s2:nodata_pixel_percentage": 0 } });
writeFileSync(`${carpeta}/catalogo.json`, JSON.stringify({ type: "FeatureCollection", features: [esc("S2C_VARITA_20261114", "2026-11-14T17:27:00Z", 3.2), esc("S2B_VARITA_20261119", "2026-11-19T17:27:00Z", 71.0), esc("S2A_VARITA_20260820", "2026-08-20T17:27:00Z", 1.0), esc("S2C_VARITA_20260510", "2026-05-10T17:27:00Z", 0.0), esc("S2B_VARITA_20260402", "2026-04-02T17:27:00Z", 22.0)] }));
// Lo que miden las dos parcelas de verdad (en este dibujo), para que la prueba compare.
const mN = 110760, mE = 102640;   // metros por grado cerca de 22.9° N
writeFileSync(`${carpeta}/medidas.json`, JSON.stringify({ A: (30 * res * mE) * (35 * res * mN) / 1e4, B: (30 * res * mE) * (35 * res * mN) / 1e4, oeste, norte, res }));
console.log("varita falsa lista");
