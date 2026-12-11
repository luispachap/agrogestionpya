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
const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
function listaDeDias(dias, hoy) {
  const n = dias.map(d => (d === hoy ? "hoy" : `${DIAS_CORTOS[new Date(`${d}T12:00:00`).getDay()]} ${Number(d.slice(8, 10))}`));
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`;
}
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
  // Lo mismo varios días seguidos va en UN renglón (Luis, 10 dic: «es muy alarmista»: tres cuadros rojos por el mismo
  // viento de la tarde). En el inicio el rojo se queda para lo que daña la planta (helada segura, granizo); viento y
  // lluvia van en ámbar. Cada renglón lleva su llave (`llave`) para que se pueda descartar.
  const todas = [...(a.rojas || []), ...(a.ambar || [])], grupos = new Map();
  for (const x of todas) { const g = grupos.get(x.que) || []; g.push(x); grupos.set(x.que, g); }
  const alertas = [...grupos.values()].slice(0, 3).map(g => {
    const x = g[0], dias = g.map(y => y.dia).sort(), daña = g.some(y => y.gravedad === "roja" && (y.que === "helada" || y.que === "granizo"));
    const max = Math.max(...g.map(y => Number(y.valor) || 0));
    const dice = g.length === 1 ? x.dice : `${x.que[0].toUpperCase()}${x.que.slice(1)} ${listaDeDias(dias, hoy)}${x.que === "viento fuerte" && max ? `: ráfagas de hasta ${Math.round(max)} km/h` : ""}${x.que === "helada" ? `: mínimas de hasta ${Math.min(...g.map(y => Number(y.valor)).filter(Number.isFinite))} °C` : ""}.`;
    return { nivel: daña ? "roja" : "ambar", que: x.que, dice, llave: `${x.que}:${dias.join(",")}` };
  });
  return { ok: true, dias: lista, alertas };
}
