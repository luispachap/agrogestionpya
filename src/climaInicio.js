// EL CLIMA EN EL INICIO (Luis, 7 dic: «que revise el clima y lo muestre… la probabilidad de lluvia… para que no anden
// buscando en otro lado, y junto con lo demás ayude a tomar decisiones»).
//
// No es otro pronóstico: es el mismo de El día (`clima.js`, Open-Meteo, sin llave), resumido para quien abre la app en
// la mañana. Lo que agrega aquí: de DÓNDE se pide (el rancho con coordenadas o, si no hay, el centro de un límite
// dibujado en el mapa; nunca un lugar supuesto) y los cuatro días en una línea cada uno. Las alertas son las de
// `alertasDelClima` (helada, viento, lluvia que para el trabajo). No ordena, no bloquea; sin pronóstico, lo dice.
import { interpretarPronostico, alertasDelClima, diaEnPalabras, UMBRALES } from "./clima.js";
import { limitesDe, centroDe } from "./mapa.js";

// De dónde pedir el clima. Primero un rancho con coordenadas (las puso alguien a propósito); después el centro de un
// límite de rancho o de parcela del mapa. Sin ninguno: null, y la tarjeta dice qué falta.
export function dondePedirClima({ ranchos = [], parcelas = [], eventos = [] } = {}) {
  const conCoords = (ranchos || []).find(r => Number.isFinite(Number(r?.lat)) && Number.isFinite(Number(r?.lng)) && r.lat !== null && r.lng !== null && r.lat !== "" && r.lng !== "");
  if (conCoords) return { lat: Number(conCoords.lat), lon: Number(conCoords.lng), de: `el rancho ${conCoords.nombre || ""}`.trim() };
  const limites = limitesDe(eventos || []);
  const nombre = (tipo, id) => ((tipo === "rancho" ? ranchos : parcelas) || []).find(x => x.id === id)?.nombre || "";
  for (const tipo of ["rancho", "parcela"]) {
    for (const l of limites.values()) {
      if (!l.anillo || l.de?.tipo !== tipo) continue;
      const c = centroDe(l.anillo);
      if (c) return { lat: c[0], lon: c[1], de: `${tipo === "rancho" ? "el rancho" : "la parcela"} ${nombre(tipo, l.de.id)} (su límite en el mapa)`.replace(/\s+\(/, " (").trim() };
    }
  }
  return null;
}

const nivelHelada = (min) => (min === null || min === undefined ? null : min <= UMBRALES.heladaSegura ? "helada" : min <= UMBRALES.riesgoDeHelada ? "riesgo" : null);

// Los días que se enseñan, en palabras. Sólo lo que trae el pronóstico: un dato que falta sale como null, no como cero.
export function resumenDelClima(pronostico, { hoy, dias = 4, ahora = null } = {}) {
  const p = interpretarPronostico(pronostico);
  if (!p.ok) return { ok: false, dice: p.porque, dias: [], alertas: [] };
  const lista = p.dias.filter(d => !hoy || d.dia >= hoy).slice(0, dias).map(d => ({
    dia: d.dia,
    nombre: diaEnPalabras(d.dia, hoy),
    max: d.tempMax, min: d.tempMin,
    probLluvia: d.lluviaProb, mm: d.lluviaMm,
    viento: d.vientoMax, rafaga: d.rafagaMax,
    cielo: d.cielo,
    helada: nivelHelada(d.tempMin),
  }));
  const a = alertasDelClima(pronostico, { hoy, ahora });
  const alertas = [...(a.rojas || []), ...(a.ambar || [])].slice(0, 3).map(x => ({ nivel: x.gravedad, que: x.que, dice: x.dice }));
  return { ok: true, dias: lista, alertas };
}
