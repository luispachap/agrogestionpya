// EL SATÉLITE SEÑALA, LA GENTE TOMA FOTOS, LA IA SUGIERE, FITO DECIDE (Luis, 8 dic: «con el NDVI decir checa aquí en
// este cuadrante y sube una foto de X número de plantas… que la IA analice… y que Fito lo analice… con la anotación de
// dónde se sacó la muestra»).
//
//   · `puntosParaVisitar`: de una lectura del satélite, la zona que se ve más baja que el resto de la parcela (2 o 3
//     puntos separados) y UN punto sano de la misma parcela para comparar. Un índice es un INDICIO: la visita dice
//     «conviene verla», nunca qué tiene.
//   · `visita_campo` (evento): la parcela, la lectura de la que salió, los puntos y cuántas fotos pide cada uno.
//   · `muestra_campo` (evento): lo que trajo quien fue a un punto — fotos, lo que vio, dónde estaba el teléfono, quién.
//   · `diagnostico_campo` (evento): lo que dice Fito (o quien sepa). La IA, si se pide, es una HIPÓTESIS aparte
//     (`hipotesis_ia`), y nunca sustituye al diagnóstico.
import { nuevoEvento, vigentes } from "./eventos.js";

export const T_VISITA = "visita_campo", T_MUESTRA = "muestra_campo", T_DIAGNOSTICO = "diagnostico_campo", T_HIPOTESIS = "hipotesis_ia";
// PROVISIONAL (hasta verlo con Fito): cuánto más bajo que la mediana de la parcela tiene que estar una zona para
// proponer verla, cuántos puntos y qué tan separados.
export const DIFERENCIA_MINIMA = 0.08, PUNTOS = 3, SEPARACION_M = 30, FOTOS_POR_PUNTO = 4;
export const LO_QUE_SE_VE = { manchas: "Manchas en la hoja", amarillas: "Hojas amarillas", secas: "Puntas secas", caidas: "Plantas caídas o flojas", plaga: "Se ven insectos", falla: "Faltan plantas (huecos)", nada: "No se ve nada raro" };

const metros = (a, b) => { const R = 6371000, r = Math.PI / 180; const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r; const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
export const distanciaM = metros;
export function rumbo(a, b) { const r = Math.PI / 180; const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r); const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r); return (Math.atan2(y, x) / r + 360) % 360; }
export const rumboEnPalabras = (g) => ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"][Math.round(g / 45) % 8];

// `ind`: { valores (NaN donde no cuenta), dentro, ancho, alto, geo: { norte, oeste, dx, dy } }.
export function puntosParaVisitar(ind, { n = PUNTOS, diferencia = DIFERENCIA_MINIMA, separacion = SEPARACION_M } = {}) {
  const celdas = [];
  for (let y = 0; y < ind.alto; y++) for (let x = 0; x < ind.ancho; x++) {
    const i = y * ind.ancho + x, v = ind.valores[i];
    if (!ind.dentro[i] || !Number.isFinite(v)) continue;
    celdas.push({ v, lat: ind.geo.norte - (y + 0.5) * ind.geo.dy, lng: ind.geo.oeste + (x + 0.5) * ind.geo.dx });
  }
  if (celdas.length < 9) return { ok: false, dice: "Hay muy pocos cuadros limpios en esta lectura para decir dónde revisar." };
  const orden = [...celdas].sort((a, b) => a.v - b.v), mediana = orden[Math.floor(orden.length / 2)].v;
  const bajos = orden.filter(c => c.v <= mediana - diferencia);
  if (!bajos.length) return { ok: false, pareja: true, dice: "La parcela se ve pareja en esta lectura: no hay una zona más baja que valga la pena revisar." };
  const puntos = [];
  for (const c of bajos) { if (puntos.every(p => metros(p, c) >= separacion)) puntos.push({ ...c, tipo: "bajo" }); if (puntos.length >= n) break; }
  // El punto sano: el cuadro más cercano al percentil 75, lejos de los puntos bajos (para comparar en la misma parcela).
  const p75 = orden[Math.floor(orden.length * 0.75)].v;
  const sano = [...celdas].filter(c => c.v >= p75).sort((a, b) => Math.abs(a.v - p75) - Math.abs(b.v - p75)).find(c => puntos.every(p => metros(p, c) >= separacion * 2));
  if (sano) puntos.push({ ...sano, tipo: "sano" });
  const r = (x) => Math.round(x * 1e6) / 1e6;
  return { ok: true, mediana: Math.round(mediana * 1000) / 1000, puntos: puntos.map((p, i) => ({ n: i + 1, tipo: p.tipo, lat: r(p.lat), lng: r(p.lng), valor: Math.round(p.v * 1000) / 1000 })) };
}

export function nuevaVisita({ parcelaId, lectura, indice = "ndvi", puntos, fotos = FOTOS_POR_PUNTO, nota = "", quien, cuando, fecha, azar }) {
  if (!parcelaId) return { ok: false, dice: "Falta la parcela." };
  if (!Array.isArray(puntos) || !puntos.length) return { ok: false, dice: "Faltan los puntos a revisar." };
  return { ok: true, evento: nuevoEvento({ tipo: T_VISITA, cuando, fecha, quien, azar, datos: { parcelaId, lectura: lectura || null, indice, puntos, fotos, nota: String(nota || "").trim() } }) };
}

export function nuevaMuestra({ visitaId, punto, fotos = [], vio = [], nota = "", donde = null, quien, cuando, fecha, azar }) {
  if (!visitaId || !punto) return { ok: false, dice: "Falta de qué visita y de qué punto es." };
  if (!fotos.length) return { ok: false, dice: "Falta al menos una foto." };
  if (!vio.length) return { ok: false, dice: "Falta decir qué se vio (aunque sea «no se ve nada raro»)." };
  return { ok: true, evento: nuevoEvento({ tipo: T_MUESTRA, cuando, fecha, quien, azar, datos: { visitaId, punto, fotos, vio: vio.filter(v => LO_QUE_SE_VE[v]), nota: String(nota || "").trim(), donde } }) };
}

export function nuevoDiagnostico({ visitaId, dice, quien, cuando, fecha, azar }) {
  if (!visitaId) return { ok: false, dice: "Falta de qué visita es." };
  if (String(dice || "").trim().length < 3) return { ok: false, dice: "Falta escribir el diagnóstico." };
  return { ok: true, evento: nuevoEvento({ tipo: T_DIAGNOSTICO, cuando, fecha, quien, azar, datos: { visitaId, dice: String(dice).trim() } }) };
}

// Las visitas con lo que llevan: muestras por punto, diagnóstico (el último vale) e hipótesis de la IA.
export function visitasDe(eventos = []) {
  const v = vigentes(eventos);
  return v.filter(e => e.tipo === T_VISITA).map(e => {
    const muestras = v.filter(x => x.tipo === T_MUESTRA && x.datos.visitaId === e.id);
    const diag = v.filter(x => x.tipo === T_DIAGNOSTICO && x.datos.visitaId === e.id).sort((a, b) => String(b.cuando).localeCompare(String(a.cuando)))[0] || null;
    const hip = v.filter(x => x.tipo === T_HIPOTESIS && x.datos.visitaId === e.id);
    const hipDe = (muestraId) => hip.filter(h => h.datos.muestraId === muestraId).map(h => ({ ...h.datos, fecha: h.fecha, quien: h.quien?.nombre || "" }));
    const puntos = (e.datos.puntos || []).map(p => ({ ...p, muestras: muestras.filter(m => m.datos.punto === p.n).map(m => ({ id: m.id, ...m.datos, quien: m.quien?.nombre || "", fecha: m.fecha, hipotesis: hipDe(m.id) })) }));
    const faltan = puntos.filter(p => !p.muestras.length).length;
    // Una revisión de RUTINA (rutina.js) en la que nadie vio nada raro no espera diagnóstico: queda «sin novedad».
    const clase = e.datos.clase === "rutina" ? "rutina" : "satelite";
    const sinNovedad = clase === "rutina" && !faltan && puntos.every(p => p.muestras.every(m => (m.vio || []).every(k => k === "nada")));
    return { id: e.id, fecha: e.fecha, clase, parcelaId: e.datos.parcelaId, lectura: e.datos.lectura, indice: e.datos.indice, fotos: e.datos.fotos, nota: e.datos.nota, puntos, faltan,
      estado: diag ? "con_diagnostico" : faltan ? "por_visitar" : sinNovedad ? "sin_novedad" : "por_revisar", diagnostico: diag ? { dice: diag.datos.dice, quien: diag.quien?.nombre || "", fecha: diag.fecha } : null,
      pidio: e.quien?.nombre || "" };
  }).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

// ¿Salió borrosa u oscura? Se mide en el teléfono, gratis: la nitidez es la varianza del laplaciano de la imagen en
// grises; la luz, su brillo medio. Umbrales PROVISIONALES. `gris`: Uint8 de ancho × alto.
export const NITIDEZ_MINIMA = 60, BRILLO_MINIMO = 45;
export function revisarFoto(gris, ancho, alto) {
  let suma = 0, n = 0, s1 = 0, s2 = 0;
  for (let i = 0; i < gris.length; i++) suma += gris[i];
  for (let y = 1; y < alto - 1; y++) for (let x = 1; x < ancho - 1; x++) {
    const i = y * ancho + x, l = 4 * gris[i] - gris[i - 1] - gris[i + 1] - gris[i - ancho] - gris[i + ancho];
    s1 += l; s2 += l * l; n++;
  }
  const brillo = gris.length ? suma / gris.length : 0, varianza = n ? s2 / n - (s1 / n) ** 2 : 0;
  const problemas = [];
  if (brillo < BRILLO_MINIMO) problemas.push("Salió muy oscura: tómala con más luz o de espaldas al sol.");
  if (varianza < NITIDEZ_MINIMA) problemas.push("Salió borrosa: detén el teléfono quieto y toca la pantalla para enfocar.");
  return { sirve: problemas.length === 0, brillo: Math.round(brillo), nitidez: Math.round(varianza), problemas };
}

// Lo que devolvió la IA para una foto de planta, como HIPÓTESIS (nunca diagnóstico). Se guarda resumido.
export function nuevaHipotesis({ visitaId, muestraId, lectura, quien, cuando, fecha, azar }) {
  if (!visitaId || !muestraId || !lectura) return { ok: false, dice: "Falta la lectura." };
  const posibles = (lectura.posibles || []).slice(0, 3).map(p => ({ que: String(p.que || ""), porque: String(p.porque || ""), confianza: ["baja", "media", "alta"].includes(p.confianza) ? p.confianza : "baja" }));
  return { ok: true, evento: nuevoEvento({ tipo: T_HIPOTESIS, cuando, fecha, quien, azar, datos: { visitaId, muestraId, loQueSeVe: String(lectura.loQueSeVe || ""), posibles, queRevisar: (lectura.queRevisar || []).slice(0, 5).map(String), avisos: (lectura.avisos || []).map(String), modelo: lectura.uso?.modelo || "", microusd: lectura.uso?.microusd ?? null } }) };
}
