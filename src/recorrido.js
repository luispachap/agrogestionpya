// ============================================================
//  AgroGestión — El recorrido de parcelas (Luis, 7 dic: «me voy a ir yo al rancho a registrar todo»).
//
//  En el rancho, parcela por parcela: su límite en el mapa (con la varita, trazado o caminado), sus hectáreas, su
//  cultivo y una foto. Las piezas ya existían sueltas; esto sólo dice en qué orden ir y qué le falta a cada una.
//
//  Puro y sin guardar nada propio: lo que falta se CALCULA de lo que ya está (límites, parcelas, siembras), así que el
//  recorrido se retoma solo (al recargar, en otro teléfono, otro día) y nunca dice «hecha» de algo que no está.
//  Saltarse una es sólo de esta vuelta: no se guarda.
// ============================================================
import { limiteDe, centroDe, metrosPorGrado } from "./mapa.js";

export const LO_QUE_SE_PIDE = ["límite", "hectáreas", "cultivo"];   // la foto se ofrece, pero no deja una parcela «a medias»

const deAlta = (xs = []) => xs.filter(x => x && !x.cancelado && !x.baja && x.activa !== false);
const nombreNatural = (a, b) => String(a || "").localeCompare(String(b || ""), "es", { numeric: true, sensitivity: "base" });

// Dónde está una parcela: el centro de su límite o, si no tiene, el punto que se le capturó. Sin nada: no se sabe.
export function dondeEsta(parcela, limites) {
  const l = limiteDe(limites, "parcela", parcela.id);
  if (l) return { lat: centroDe(l.anillo)[0], lng: centroDe(l.anillo)[1], de: "limite" };
  const lat = Number(parcela.lat), lng = Number(parcela.lng);
  return parcela.lat != null && parcela.lat !== "" && Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? { lat, lng, de: "punto" } : null;
}

// Qué le falta a una parcela. El cultivo no falta si tiene un ciclo (lo dice el Calendario).
export function faltaDe(parcela, { limites, siembras = [] } = {}) {
  const falta = [];
  if (!limiteDe(limites, "parcela", parcela.id)) falta.push("límite");
  if (!(Number(parcela.hectareas) > 0)) falta.push("hectáreas");
  const conCiclo = (siembras || []).some(s => s && !s.cancelado && s.parcelaId === parcela.id);
  if (!String(parcela.cultivo || "").trim() && !conCiclo) falta.push("cultivo");
  return { falta, sinFoto: !parcela.foto };
}

const distancia = (a, b) => { const m = metrosPorGrado((a.lat + b.lat) / 2); return Math.hypot((a.lat - b.lat) * m.norte, (a.lng - b.lng) * m.este); };

// La lista del recorrido de un rancho (o de todos). De entrada en orden de rancho y nombre; con «desde» (dónde estás),
// de la más cercana a la siguiente más cercana, para no ir y venir. Las que no se sabe dónde están van al final.
export function listaDelRecorrido({ parcelas = [], ranchos = [], limites = new Map(), siembras = [], rancho = "", desde = null } = {}) {
  const nombreRancho = (id) => ranchos.find(r => r.id === id)?.nombre || "";
  let lista = deAlta(parcelas).filter(p => !rancho || p.ranchoId === rancho).map(p => ({ id: p.id, nombre: p.nombre || "", rancho: nombreRancho(p.ranchoId), donde: dondeEsta(p, limites), ...faltaDe(p, { limites, siembras }) }));
  lista.sort((a, b) => nombreNatural(a.rancho, b.rancho) || nombreNatural(a.nombre, b.nombre));
  if (desde && Number.isFinite(desde.lat) && Number.isFinite(desde.lng)) {
    const conLugar = lista.filter(x => x.donde), sinLugar = lista.filter(x => !x.donde), orden = [];
    let aqui = desde;
    while (conLugar.length) { let k = 0; for (let i = 1; i < conLugar.length; i++) if (distancia(aqui, conLugar[i].donde) < distancia(aqui, conLugar[k].donde)) k = i; const x = conLugar.splice(k, 1)[0]; orden.push(x); aqui = x.donde; }
    lista = [...orden, ...sinLugar];
  } else lista = [...lista.filter(x => x.donde), ...lista.filter(x => !x.donde)];
  return lista;
}

// La que sigue: la primera DESPUÉS de la actual (dando la vuelta) a la que le falte algo y que no se haya saltado en
// esta vuelta. null = ya no queda ninguna.
export function siguienteDelRecorrido(lista, actualId = null, saltadas = []) {
  const n = lista.length, i0 = actualId ? lista.findIndex(x => x.id === actualId) : -1;
  for (let k = 1; k <= n; k++) { const x = lista[(i0 + k + n) % n]; if (x.falta.length && !saltadas.includes(x.id) && x.id !== actualId) return x.id; }
  return null;
}

export function resumenDelRecorrido(lista) {
  const porFalta = Object.fromEntries(LO_QUE_SE_PIDE.map(f => [f, lista.filter(x => x.falta.includes(f)).length]));
  return { total: lista.length, completas: lista.filter(x => !x.falta.length).length, porFalta, sinFoto: lista.filter(x => x.sinFoto).length, sinLugar: lista.filter(x => !x.donde).length };
}
