// Fabrica recortes de satélite DE MENTIRA para las pruebas de navegador (no son imágenes de ningún lugar).
// Uso: node recortes_falsos.mjs <carpeta>   → escribe <carpeta>/<escena>.tif, <escena>-color.tif y catalogo.json
import { writeFileSync } from "node:fs";
import { fromArrayBuffer } from "geotiff";
import { tiff } from "./geotiff_a_mano.mjs";
const carpeta = process.argv[2], W = 22, H = 24, oeste = -102.7007, norte = 22.9017, res = 0.00009375;
// reflectancias (rojo, infrarrojo, infrarrojo de 20 m, onda corta) y qué dice el satélite de cada cuadro
const ESCENAS = [
  { id: "S2A_FALSA_20261005", utc: "2026-10-05T17:27:00Z", nubes: 2.1, plataforma: "sentinel-2a", rojo: 0.14, nir: 0.22, swir: 0.30, scl: () => 5 },          // suelo: NDVI ≈ 0.22
  { id: "S2B_FALSA_20261020", utc: "2026-10-20T17:27:00Z", nubes: 96.0, plataforma: "sentinel-2b", rojo: 0.50, nir: 0.52, swir: 0.40, scl: () => 9 },        // todo nube
  { id: "S2A_FALSA_20261104", utc: "2026-11-04T17:27:00Z", nubes: 12.4, plataforma: "sentinel-2a", rojo: 0.07, nir: 0.33, swir: 0.20, scl: (x) => (x < 13 ? 8 : 4) },   // media parcela tapada
  { id: "S2C_FALSA_20261114", utc: "2026-11-14T17:27:00Z", nubes: 0.4, plataforma: "sentinel-2c", rojo: 0.05, nir: 0.38, swir: 0.18, scl: () => 4 },         // cultivo: NDVI ≈ 0.77
];
const dn = (r) => Math.round(r * 10000 + 1000);
for (const e of ESCENAS) {
  const banda = (f) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => f(x, y)));
  // una franja un poco más verde al oriente, para que la capa no salga de un solo color
  const nir = banda((x) => dn(e.nir + (x > 14 ? 0.05 : 0)));
  const analisis = [banda(() => dn(e.rojo)), nir, nir, banda(() => dn(e.swir)), banda((x) => e.scl(x)), banda(() => 255)];
  writeFileSync(`${carpeta}/${e.id}.tif`, tiff(analisis, { W, H, bits: 16, oeste, norte, res }));
  const gris = Math.min(180, Math.round(e.rojo * 400)), color = [banda(() => gris + 40), banda(() => gris + 70), banda(() => gris + 30), banda(() => 255)];
  writeFileSync(`${carpeta}/${e.id}-color.tif`, tiff(color, { W, H, bits: 8, oeste, norte, res }));
}
const cubre = { type: "Polygon", coordinates: [[[-103, 22], [-102, 22], [-102, 23.5], [-103, 23.5], [-103, 22]]] };
writeFileSync(`${carpeta}/catalogo.json`, JSON.stringify({ type: "FeatureCollection", features: ESCENAS.map(e => ({ id: e.id, geometry: cubre, properties: { datetime: e.utc, "eo:cloud_cover": e.nubes, platform: e.plataforma, "s2:processing_baseline": "05.13", "s2:nodata_pixel_percentage": 0 } })) }));
const leido = (await import("node:fs")).readFileSync(`${carpeta}/${ESCENAS[3].id}.tif`);
const img = await (await fromArrayBuffer(leido.buffer.slice(leido.byteOffset, leido.byteOffset + leido.byteLength))).getImage(), d = await img.readRasters();
console.log("recortes falsos:", ESCENAS.length, "| ejemplo", img.getWidth() + "x" + img.getHeight(), "bandas", d.length, d[0].constructor.name, "origen", img.getOrigin().slice(0, 2), "res", img.getResolution().slice(0, 2), "| rojo", d[0][0], "nir", d[1][0], "scl", d[4][0], "máscara", d[5][0]);
