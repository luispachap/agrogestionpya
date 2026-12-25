// ¿QUÉ PARCELA TENGO MÁS CERCA? (25 dic). Puro. Lo usa «Usar mi ubicación» en la captura de campo (planta, cuadrilla y externo; `partes/cercania.jsx`).
//   · Dónde está una parcela: la ubicación que se le escribió, o el centro de su límite en el mapa. De la que no se sabe NO se inventa: va al final, sin distancia.
//   · Si el teléfono no da la ubicación, se dice y la lista queda como estaba. Antes se suponía una en Sonora.
import { distKm } from "./calculos.js";
import { centroDe, limiteDe } from "./mapa.js";

const num = (x) => (x === "" || x == null ? NaN : Number(x));
export function dondeEstan(parcelas = [], limites = new Map()) {
  const m = new Map();
  for (const p of parcelas) {
    const lat = num(p?.lat), lng = num(p?.lng); if (Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng)) { m.set(p.id, { lat, lng }); continue; }
    const c = centroDe(limiteDe(limites, "parcela", p?.id)?.anillo || []); if (c) m.set(p.id, { lat: c[0], lng: c[1] });
  }
  return m;
}
export function porCercania(parcelas = [], donde = new Map(), yo = null) {
  const l = parcelas.map(parcela => { const d = yo && donde.get(parcela.id); return { parcela, km: d ? distKm(yo.lat, yo.lng, d.lat, d.lng) : null }; });
  return [...l.filter(x => x.km != null).sort((a, b) => a.km - b.km), ...l.filter(x => x.km == null)];
}
