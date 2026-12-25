// EL RECORRIDO DE RUTINA (Luis, 9 dic: «cuando alguien esté recorriendo los cultivos, que la aplicación pida fotos…
// decir éste de acá no lo han recorrido en más tiempo… si hay cosas en base al satélite que diga aquí ocupa revisión,
// pues manda ahí mismo; pero para revisiones de rutina, hacer una rutina de revisión»).
//
// No es otro sistema: una revisión de rutina es una VISITA de siempre (`visita_campo`, visitas.js) de clase `rutina`,
// con un solo punto sin coordenadas (la parcela entera) y las mismas fotos guiadas que revisa el teléfono. Lo que este
// módulo agrega es DECIR A DÓNDE IR HOY:
//   · primero donde el satélite ya pidió ver (una visita con puntos sin visitar);
//   · después lo que nunca se ha revisado, y luego lo que lleva más días sin revisión.
// Cada renglón dice su porqué. La app propone el orden; quien recorre decide. Y «sin revisión registrada» no es «nadie
// ha ido»: es que nadie la dejó anotada aquí.
//
// LA FICHA DE LA PARCELA (`parcela_ficha`): tipo de suelo y si es campo abierto, malla o invernadero. Es un evento (el
// agrónomo da de alta eventos; de la parcela sólo corrige hectáreas y cultivo), el último vale y los anteriores quedan.
// Lo que no se ha dicho es «sin decir», nunca un tipo supuesto.
import { EN_DESCANSO, fechaDicha } from "./calculos.js";
import { nuevoEvento, vigentes } from "./eventos.js";
import { cultivoEn } from "./ciclos.js";
import { visitasDe, T_VISITA } from "./visitas.js";

export const T_FICHA = "parcela_ficha";
// PROVISIONAL hasta que Fito diga cada cuánto se recorre cada cultivo.
export const REVISAR_CADA_DIAS = 7, FOTOS_DE_RUTINA = 4;
export const SUELOS = { arcilloso: "Arcilloso (barro)", franco: "Franco", arenoso: "Arenoso", limoso: "Limoso", calichoso: "Con caliche", otro: "Otro" };
export const AMBIENTES = { abierto: "Campo abierto", malla: "Malla sombra", invernadero: "Invernadero", vivero: "Vivero o almácigo" };
export const GUIA_DE_RUTINA = ["El cultivo visto desde la orilla, que se vean varios surcos", "Una planta completa, a un paso de distancia", "Una hoja de cerca (por los dos lados si se puede)", "El suelo junto a la planta, que se vea la humedad"];
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000);

export function nuevaFicha({ parcelaId, suelo = "", ambiente = "", nota = "", quien, cuando, fecha, azar }) {
  if (!parcelaId) return { ok: false, dice: "Falta la parcela." };
  if (suelo && !SUELOS[suelo]) return { ok: false, dice: "Ese tipo de suelo no está en la lista." };
  if (ambiente && !AMBIENTES[ambiente]) return { ok: false, dice: "Falta decir si es campo abierto, malla, invernadero o vivero." };
  if (!suelo && !ambiente) return { ok: false, dice: "Falta decir el suelo o dónde está el cultivo." };
  return { ok: true, evento: nuevoEvento({ tipo: T_FICHA, cuando, fecha, quien, azar, datos: { parcelaId, suelo: suelo || null, ambiente: ambiente || null, nota: String(nota || "").trim() } }) };
}
// La ficha vigente de cada parcela: de cada dato, lo último que alguien dijo (decir sólo el suelo no borra el ambiente).
export function fichasDe(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_FICHA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)))) {
    const d = e.datos || {}, antes = m.get(d.parcelaId) || { parcelaId: d.parcelaId, suelo: null, ambiente: null };
    m.set(d.parcelaId, { ...antes, suelo: d.suelo || antes.suelo, ambiente: d.ambiente || antes.ambiente, quien: e.quien?.nombre || "", fecha: e.fecha });
  }
  return m;
}
export const fichaEnPalabras = (f) => [f?.suelo ? `suelo ${SUELOS[f.suelo].toLowerCase()}` : "", f?.ambiente ? AMBIENTES[f.ambiente].toLowerCase() : ""].filter(Boolean).join(" · ") || "suelo y ambiente sin decir";

// Cuándo fue la última vez que alguien dejó una revisión (una muestra con fotos) de cada parcela, de rutina o no.
export function ultimasRevisiones(eventos = []) {
  const m = new Map();
  for (const v of visitasDe(eventos)) for (const p of v.puntos) for (const x of p.muestras) {
    const a = m.get(v.parcelaId);
    if (!a || x.fecha > a.fecha) m.set(v.parcelaId, { fecha: x.fecha, quien: x.quien, visita: v.id, clase: v.clase || "satelite" });
  }
  return m;
}

// ¿Tiene cultivo hoy? Un ciclo vigente, o el cultivo anotado (que no sea «en descanso»). Sin ninguno, no se manda a
// revisar: no hay qué ver.
function cultivoDeHoy(parcela, siembras, hoy) {
  const c = cultivoEn(siembras || [], parcela.id, hoy);
  if (c.estado !== "sin_ciclo") return c.cultivos.join(" y ");
  const anotado = String(parcela.cultivo || "").trim();
  return anotado && anotado !== EN_DESCANSO ? anotado : null;
}

// A DÓNDE IR HOY. `cada`: cada cuántos días toca revisar (regla provisional). Devuelve TODAS las parcelas con cultivo,
// en orden, cada una con su porqué; `toca` dice si ya le toca. Las que no tienen cultivo van aparte, sin pedir nada.
export function rutaDeRevision({ parcelas = [], siembras = [], eventos = [], hoy, cada = REVISAR_CADA_DIAS } = {}) {
  const visitas = visitasDe(eventos), ultimas = ultimasRevisiones(eventos), sinCultivo = [], lista = [];
  for (const p of (parcelas || []).filter(q => q && q.activo !== false)) {
    const cultivo = cultivoDeHoy(p, siembras, hoy);
    if (!cultivo) { sinCultivo.push({ parcelaId: p.id, parcela: p.nombre }); continue; }
    const pedida = visitas.find(v => v.parcelaId === p.id && v.clase !== "rutina" && v.estado === "por_visitar") || null;
    const u = ultimas.get(p.id) || null, dias = u ? diasEntre(u.fecha, hoy) : null;
    const deHoy = visitas.find(v => v.parcelaId === p.id && v.clase === "rutina" && v.fecha === hoy) || null;
    const hechaHoy = !!u && u.fecha === hoy;
    let orden, porque, toca;
    if (pedida) { orden = 0; toca = true; porque = `El satélite señaló ${pedida.faltan} punto${pedida.faltan === 1 ? "" : "s"} por ver${pedida.lectura?.dia ? ` (pasada del ${fechaDicha(pedida.lectura.dia)})` : ""}.`; }
    else if (hechaHoy) { orden = 4; toca = false; porque = `Revisada hoy${u.quien ? ` por ${u.quien}` : ""}.`; }
    else if (!u) { orden = 1; toca = true; porque = "No tiene ninguna revisión registrada."; }
    else if (dias >= cada) { orden = 2; toca = true; porque = `Lleva ${dias} días sin revisión registrada (se revisa cada ${cada}).`; }
    else { orden = 3; toca = false; porque = `Revisada hace ${dias} día${dias === 1 ? "" : "s"}; le toca en ${cada - dias}.`; }
    lista.push({ parcelaId: p.id, parcela: p.nombre, cultivo, dias, ultima: u?.fecha || null, toca, hechaHoy, porque, orden, visitaPedida: pedida?.id || null, visitaDeHoy: deHoy?.id || null });
  }
  lista.sort((a, b) => a.orden - b.orden || (b.dias ?? 99999) - (a.dias ?? 99999) || a.parcela.localeCompare(b.parcela));
  return { lista, tocan: lista.filter(x => x.toca).length, hechasHoy: lista.filter(x => x.hechaHoy).length, sinCultivo, cada };
}

// La visita de rutina de una parcela en un día es UN hecho con nombre propio: dos teléfonos que la empiezan sin señal
// dejan la misma.
export const idDeRutina = (parcelaId, fecha) => `${T_VISITA}-rutina-${parcelaId}-${fecha}`;
export function nuevaRutina({ parcelaId, quien, cuando, fecha }) {
  if (!parcelaId) return { ok: false, dice: "Falta la parcela." };
  return { ok: true, evento: nuevoEvento({ id: idDeRutina(parcelaId, fecha), tipo: T_VISITA, cuando, fecha, quien, datos: { parcelaId, clase: "rutina", lectura: null, indice: null, puntos: [{ n: 1, tipo: "rutina" }], fotos: FOTOS_DE_RUTINA, nota: "" } }) };
}
