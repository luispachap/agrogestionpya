// ============================================================
// DE LA RAYA AL COSTO (Luis, 10 dic 2026: «los costos son lo que busco meter; si quedan como históricos y no hacen
// nada, no sirve de nada»; y «que se sepa exactamente cuál fue el costo histórico, no que se acumule todo a la misma
// cosecha de diferentes ciclos»).
//
// De la raya semanal de 2026 (excelRayas.js → histórico) sale el COSTO DE MANO DE OBRA de esas fechas:
//  · Lo que se le PAGÓ a cada persona esa semana (la columna «PAGO», `raya_pago`) se reparte, parejo y al centavo
//    (`repartirDinero`), entre los días que esa misma persona tiene escritos en ese mismo renglón.
//  · Cada día va a donde dice su celda: el lugar (RA4, SF3…) → la parcela que una persona dijo que es (`clave_parcela`);
//    BOD → la bodega del cultivo escrito; GEN → general. Así cae en el CICLO que esa parcela tenía ESE día (ciclos.js lo
//    decide por fecha y parcela); nunca se carga «a la cosecha» en general.
//  · Una falta, un descanso o «sin» no se lleva parte. Vacaciones, incapacidad o el día festivo sí (se pagaron), pero no
//    van a ninguna parcela: quedan aparte, a la vista.
//  · Lo que no se puede ubicar (un lugar que nadie ha dicho qué parcela es, un día sin lugar, un pago sin días) NO se
//    reparte a ojo: queda «sin parcela», con su porqué. Cuando alguien liga el lugar, el costo se mueve solo (se calcula).
//  · Sólo es el EFECTIVO: lo dispersado por transferencia no viene en la raya. Cada renglón lo dice.
//  · Lo que ya está registrado en la app no se cuenta dos veces: desde el primer día con mano de obra registrada en la app,
//    la raya ya no se cuenta (sale en `noContado`).
//
// Los renglones que salen tienen la forma de una actividad contable (`_deRaya`), SIN `trabajadorId`: son costo, no un
// día que Pagos al personal deba pagar (ese dinero ya se entregó). No se guardan: se calculan cada vez.
// ============================================================

import { repartirDinero, sumarDinero } from "./calculos.js";
import { canonica, normalizarClave, entradaEn } from "./claves.js";
import { nombreDelCatalogo } from "./actividades.js";
import { cultivoEn } from "./ciclos.js";
import { nuevoEvento, vigentes } from "./eventos.js";
import { actividadDeTexto, ausenciaDeTexto, cultivoEnTexto, cultivoParecido, lugarEnTexto } from "./textoDeRaya.js";

const plano = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

// Qué fue cada día escrito.
const FALTA = /^(FALTA|FALTO|FNJ|FAJ|SIN|SN|DESCANS|NO VINO|NO TRABAJ)/;
const PAGADO_SIN_TRABAJO = /^(VAC|DE VACACION|VACA[CS]ION|INCA|IN CA|ICAPA|PERMISO|DIA (PRIMERO|1)\b|FESTIVO)/;
export function claseDeDia(r) {
  const act = plano(r.actividad || r.claves?.[0] || ""), texto = plano(r.observacion || r.escrito?.actividad || "");
  if (act === "FNJ" || act === "FAJ" || (!r.actividad && FALTA.test(texto))) return "falta";
  if (act === "VAC" || (!r.actividad && PAGADO_SIN_TRABAJO.test(texto))) return "pagado_sin_trabajo";
  return "trabajo";
}

// Lo que el día dice que costó (Luis, 10 dic: «cuando dice 10x350 es una cuadrilla: tantas personas a tanto diario»;
// «49X40 12X12» es destajo: tantas piezas a tanto). Sólo la PRIMERA opción de «17X350 O 19X350»; «35O» es 350.
export function importeDelDia(d) {
  const t = plano(d?.escrito?.actividad || d?.observacion || "").replace(/(\d)O(?=\d|\b)/g, "$10").split(/\s+O\s+/)[0];
  const partes = [...t.matchAll(/(\d+)\s*[X×*]\s*\$?(\d+(?:\.\d+)?)/g)].map(m => ({ n: Number(m[1]), precio: Number(m[2]) })).filter(x => x.n > 0 && x.precio > 0);
  return { monto: partes.reduce((a, x) => a + x.n * x.precio, 0), partes };
}
// Trabajo del rancho que no es de una parcela: GO = mantenimiento (arreglar maquinaria, partes, albañilería, reparar),
// GA = ganado (ordenar, moler, alimentar). «TRAC ALTO» dice QUÉ tractor: se anota, no se inventa un vehículo.
export function trabajoGeneralDe(d) {
  const act = plano(d?.actividad || d?.claves?.[0] || ""), texto = plano(d?.escrito?.actividad || d?.observacion || "");
  const maquina = (texto.match(/\bTRAC(?:TOR)?\b\s*(.*)$/) || [])[1];
  const queMaquina = maquina !== undefined ? `Tractor${maquina ? " " + maquina.toLowerCase().replace(/\bcavina\b/, "cabina").replace(/\bsin ca\b/, "sin cabina") : ""}` : "";
  if (/^G[O0]/.test(act) || /^(ARREGLA|REPARA|BANDA)(?! [CS]IN?TILLA)/.test(texto)) return { que: "mantenimiento", ...(queMaquina ? { maquina: queMaquina } : {}) };
  if (/^GA/.test(act)) return { que: "ganado" };
  return null;
}

// El cultivo como se escribió («AJOS», «9JO», «CHLES», «FRJ») → su nombre. Lo que no se reconoce se queda sin cultivo.
const FAMILIAS = [[/^TOMATILL/, "Tomatillo"], [/^(AJ|9J|2J|PAJ)/, "Ajo"], [/^CH[IL]/, "Chile"], [/^(FR[IJ]|FRJ)/, "Frijol"], [/^CEB|^D ?CEB/, "Cebolla"], [/^ALF/, "Alfalfa"], [/^MA[IÍ][ZS]|^MAB/, "Maíz"], [/^TRIG/, "Trigo"], [/^AVEN/, "Avena"], [/^TOMAT|^JITOM/, "Jitomate"]];
// Con lo que ya se dijo en «Claves de las rayas» (MA = Maíz amarillo, TR = Jitomate, CHLES = Chiles…) manda lo dicho; si
// no, la familia por cómo empieza. El nombre que sale es el del cultivo, no cómo se escribió («Chiles» → Chile).
export function cultivoConCatalogo(escrito, catalogo = new Map()) {
  const t = String(escrito || "").trim(), p = t.split(/\s+/);
  for (const intento of [t, p[0], p.slice(0, 2).join(" ")]) {
    if (!intento) continue;
    const e = catalogo.get(normalizarClave(intento).clave);
    if (e?.clase === "cultivo" && e.significado) return nombreDeCultivo(e.significado);
  }
  return cultivoDeRaya(t);
}
export function nombreDeCultivo(dicho) {
  const t = plano(dicho);
  if (/^MAIZ AMARILL/.test(t)) return "Maíz amarillo";
  if (/^MAIZ BLANC/.test(t)) return "Maíz blanco";
  return cultivoDeRaya(t) || String(dicho).trim();
}
export function cultivoDeRaya(escrito) {
  const t = plano(escrito).replace(/^\d+\s+/, "");
  for (const [re, nombre] of FAMILIAS) if (re.test(t)) return nombre;
  return "";
}

/* ── Las personas de la raya ── Un nombre escrito («BENITO TORRES») todavía no es una persona de la app. Una persona dice
   quién es (`persona_de_raya`): alguien del catálogo, o se da de alta como alguien que ya no trabaja. No cambia el costo
   (el costo va por lugar y fecha); deja ligado el historial a una persona. */
export const T_PERSONA_RAYA = "persona_de_raya";
export const llaveDeNombre = (n) => plano(n).replace(/[^A-Z ]/g, "").replace(/\s+/g, " ").trim();
export function personasDeRayaLigadas(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_PERSONA_RAYA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando))))
    m.set(e.datos.nombre, { nombre: e.datos.nombre, escrito: e.datos.escrito || e.datos.nombre, trabajadorId: e.datos.trabajadorId, quien: e.quien?.nombre || "", fecha: e.fecha || "" });
  return m;
}
// LA DISPERSIÓN QUE NO VIENE EN LA RAYA (Luis, 12 dic: «sí, mételas»). La raya trae sólo el efectivo; a quien además se le
// dispersa por transferencia, una persona dice cuánto por semana y desde qué semana (`dispersion_de_raya`). Es una
// ESTIMACIÓN (el importe de una lista de nómina, supuesto igual cada semana) y así se dice en cada renglón. Vale lo último
// dicho por persona y «desde»; con importe cero se quita. No es un pago ni mueve dinero: sólo completa el costo.
export const T_DISPERSION_RAYA = "dispersion_de_raya";
export function decirDispersionDeRaya({ nombre, monto, desde = "", hasta = "", fuente = "", quien, cuando, fecha, azar }) {
  const n = llaveDeNombre(nombre), m = Number(monto);
  if (!n) return { ok: false, dice: "Falta el nombre, como viene en la raya." };
  if (!Number.isFinite(m) || m < 0) return { ok: false, dice: "El importe por semana tiene que ser un número (cero para quitarla)." };
  if (desde && !/^\d{4}-\d{2}-\d{2}$/.test(desde)) return { ok: false, dice: "La fecha «desde» va como 2026-10-17." };
  if (hasta && !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) return { ok: false, dice: "La fecha «hasta» va como 2026-10-17." };
  return { ok: true, evento: nuevoEvento({ tipo: T_DISPERSION_RAYA, cuando, fecha, quien, azar, datos: { nombre: n, escrito: String(nombre).trim(), monto: m, desde, hasta, fuente: String(fuente || "").trim() } }) };
}
export function dispersionesDeRaya(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(x => x.tipo === T_DISPERSION_RAYA).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)))) {
    const d = e.datos, lista = (m.get(d.nombre) || []).filter(x => x.desde !== (d.desde || ""));
    if (Number(d.monto) > 0) lista.push({ nombre: d.nombre, escrito: d.escrito || d.nombre, monto: Number(d.monto), desde: d.desde || "", hasta: d.hasta || "", fuente: d.fuente || "", quien: e.quien?.nombre || "", fecha: e.fecha || "" });
    if (lista.length) m.set(d.nombre, lista); else m.delete(d.nombre);
  }
  return m;
}
// Lo dispersado a esa persona en la semana de ese pago: la regla con el «desde» más reciente que la cubre.
function dispersionDe(p, dispersiones) {
  const lista = dispersiones.get(llaveDeNombre(p.contraparte)); if (!lista) return 0;
  const dia = p.semana?.hasta || p.fecha || "";
  const r = lista.filter(x => (!x.desde || dia >= x.desde) && (!x.hasta || dia <= x.hasta)).sort((a, b) => b.desde.localeCompare(a.desde))[0];
  return r ? r.monto : 0;
}
// Pegado de un jalón: un renglón por persona, «NOMBRE, importe por semana, desde» (la fecha es opcional).
export function leerDispersionesPegadas(texto) {
  const ok = [], mal = [];
  for (const l of String(texto || "").split(/\n/).map(x => x.trim()).filter(Boolean)) {
    // El importe puede venir como $2,395.00: se busca el número al final (y la fecha después, si viene), no se parte por comas.
    const m = l.match(/^(.*?)[\s,;|]+\$?\s*(\d[\d,]*(?:\.\d+)?)(?:[\s,;|]+(\d{4}-\d{2}-\d{2}))?$/);
    const nombre = m ? m[1].replace(/[\s,;|]+$/, "").trim() : "", monto = m ? Number(m[2].replace(/,/g, "")) : NaN;
    if (!m || !nombre || !/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(nombre) || !Number.isFinite(monto)) mal.push(l); else ok.push({ nombre, monto, desde: m[3] || "" });
  }
  return { ok, mal };
}
export function ligarPersonaDeRaya({ nombre, trabajadorId, trabajadores = [], quien, cuando, fecha, azar }) {
  const n = llaveDeNombre(nombre);
  if (!n) return { ok: false, dice: "Falta el nombre." };
  if (!trabajadorId || !trabajadores.some(t => t.id === trabajadorId)) return { ok: false, dice: "Falta decir quién es." };
  return { ok: true, evento: nuevoEvento({ tipo: T_PERSONA_RAYA, cuando, fecha, quien, azar, datos: { nombre: n, escrito: String(nombre).trim(), trabajadorId } }) };
}
// La ficha de quien sale en la raya y ya no está en el catálogo: sin PIN, sin sueldo y como que ya no trabaja aquí
// (Luis, 10 dic: «alta como que ya no trabajan»). No entra a pagos, checador ni asistencia.
export function altaDeQuienYaNoTrabaja({ nombre, desde, hasta, id }) {
  const bonito = String(nombre).trim().toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());
  return { id, nombre: bonito, activo: false, estado: "baja", deRaya: true, rayaDesde: desde || null, rayaHasta: hasta || null, categoria: "jornalero", nota: `Sale en la raya de ${desde || "?"} a ${hasta || "?"}; se dio de alta para que su historial quede ligado. No trabaja aquí hoy.` };
}
// Quién del catálogo podría ser (sólo se PROPONE): el nombre o el apodo al principio del nombre escrito.
export function quienPodriaSer(nombre, trabajadores = []) {
  const t = llaveDeNombre(nombre).split(" ");
  return trabajadores.filter(x => {
    const n = llaveDeNombre(x.nombre).split(" ").filter(Boolean); if (!n.length || !t[0]) return false;
    if (n.join(" ") === t.join(" ")) return true;
    if (n.length >= 2 && n.every(p => t.includes(p))) return true;
    return n[0].length >= 4 && t[0].startsWith(n[0]) && (n.length === 1 || t.includes(n[1]));
  }).map(x => x.id);
}

/* ── El cálculo ── */
// El NOMBRE de la actividad de un día de la raya (Luis, 17 dic: al enseñarle el detalle a su papá salían «A08», «GO1»):
// la clave se lee con lo que una persona ya dijo que significa (`clave_aprendida`), en ESA fecha. Lo que nadie ha dicho
// se queda escrito como venía: no se inventa. La clave original no se pierde (`_deRaya.clave`).
const enPalabras = (t) => { const x = String(t || "").trim(); return x && x === x.toUpperCase() ? x.charAt(0) + x.slice(1).toLowerCase() : x; };
export function nombreDeActividad(escrita, catalogo = new Map(), fecha = null) {
  const c = String(escrita ?? "").trim();
  if (!c) return "";
  let e = entradaEn(catalogo.get(canonica(c, catalogo)), fecha);
  if (e?.significado && e.clase !== "ubicacion" && catalogo.has(normalizarClave(e.significado).clave)) e = entradaEn(catalogo.get(canonica(e.significado, catalogo)), fecha) || e;   // una clave que se dijo que es otra
  return e?.significado && e.clase !== "ubicacion" && e.clase !== "cultivo" ? nombreDelCatalogo(enPalabras(e.significado)) : c;   // y con el nombre del catálogo: «Deshierbar» es «Deshierbe»
}

// El nombre del día: la clave que una persona ya dijo; si no hay clave conocida, lo escrito leído por su verbo
// (`textoDeRaya.js`: «AFLOJA FRIJOL RA51» → Aflojar, «GO1 TRAC ALTO» → Reparar maquinaria, «VACASIONES» → Vacaciones);
// si tampoco, como venía.
export function nombreDelDia(d, cd = { clave: d?.actividad || "" }, catalogo = new Map(), fecha = null) {
  const porClave = cd.clave ? nombreDeActividad(cd.clave, catalogo, fecha) : "";
  if (porClave && porClave !== String(cd.clave).trim()) return porClave;
  const texto = d?.escrito?.actividad || d?.observacion || "";
  const lt = actividadDeTexto(texto) || (cd.clave ? actividadDeTexto(cd.clave) : null);
  if (lt) return lt.nombre;
  return porClave || texto || "Trabajo";
}

// UNA CLAVE MAL ESCRITA SE LEE POR LO QUE ESA PERSONA HIZO ESA SEMANA (Luis, 18 dic: «busca y relaciona por lógica, AA08 ha
// de ser que se les fue una A de más… A62 ha de ser A26 pero se fue chueco… 24 SF3 ha de ser A24… revisa con las demás
// actividades de la misma semana a ver si coincide»). Sólo para una clave que nadie ha dicho qué es: se prueban las
// formas en que se suele escribir mal (letra repetida, dos números volteados, el número sin la A) y se acepta UNA sola,
// y sólo si esa misma persona la escribió en otro día de la misma semana y es una clave conocida. Si no, se queda como
// venía. Lo escrito no cambia (`_deRaya.clave`) y queda dicho por qué se leyó así (`_deRaya.corregida`).
export function claveDelDia(d, semana = [], catalogo = new Map()) {
  const k = normalizarClave(d?.actividad || "").clave;
  if (k && catalogo.get(canonica(k, catalogo))) return { clave: d.actividad };
  const candidatas = new Set();
  if (k) {
    candidatas.add(k.replace(/^([A-Z])\1+/, "$1"));
    const m = k.match(/^([A-Z]+)(\d)(\d)$/); if (m) candidatas.add(`${m[1]}${m[3]}${m[2]}`);
  } else {   // sin clave leída: se busca en lo escrito («AA08 DJ1 AJOS», «24 SF3 AJOS», «INISIA A08 RA4»)
    // Un número suelto sólo es la clave sin su A si va PRIMERO («24 SF3»): «NARAN 1» es Naranjo 1, no A01.
    String(d?.escrito?.actividad || "").toUpperCase().split(/\s+/).forEach((t, i) => {
      if (/^\d{1,2}$/.test(t)) { if (i === 0) candidatas.add(`A${t.padStart(2, "0")}`); }
      else if (/^[A-Z]{1,3}\d{1,2}$/.test(t)) { const x = normalizarClave(t).clave; candidatas.add(x); candidatas.add(x.replace(/^([A-Z])\1+/, "$1")); }
    });
  }
  candidatas.delete(k);
  // Una clave que SÍ se conoce, escrita dentro del renglón («SF3 A12 SINTILLA AJOS»), es la del día: sólo se leyó mal la columna.
  if (!k) { const exactas = [...candidatas].filter(c => /^[A-Z]\d{2}$/.test(c) && catalogo.get(canonica(c, catalogo))?.clase === "actividad");
    if (exactas.length === 1) return { clave: exactas[0], corregida: { escrita: d?.escrito?.actividad || "", leida: exactas[0], porque: `La clave ${exactas[0]} venía escrita en el renglón.` } }; }
  const enLaSemana = new Set(semana.filter(x => x !== d).map(x => normalizarClave(x.actividad || "").clave).filter(Boolean));
  const buenas = [...candidatas].filter(c => enLaSemana.has(c) && catalogo.get(canonica(c, catalogo)));
  if (buenas.length !== 1) return { clave: d?.actividad || "" };
  return { clave: buenas[0], corregida: { escrita: d?.actividad || d?.escrito?.actividad || "", leida: buenas[0], porque: `La misma persona escribió ${buenas[0]} otros días de esa semana.` } };
}

export function costoDeLaRaya({ historico = [], catalogo = new Map(), ligas = new Map(), parcelas = [], siembras = [], desdeLaApp = null, dispersiones = new Map(), dispersadoExacto = null } = {}) {
  // Para los lugares escritos sin número («CARRETERA»): qué cultivo tenía cada parcela en una fecha. Primero el ciclo del
  // Calendario; si no hay, lo que la propia raya dice de esa parcela por su código con número (CA1, CA2), con un mes de margen.
  const deLaRaya = ciclosDeLaRaya({ historico, catalogo, ligas });
  const cultivoDeParcela = (pid, fecha) => {
    const c = cultivoEn(siembras, pid, fecha); if (c.cultivo) return c.cultivo;
    const m = (f, n) => new Date(Date.parse(f) + n * 864e5).toISOString().slice(0, 10);
    const cerca = (x) => m(x.desde, -30) <= fecha && fecha <= m(x.hasta, 30);
    // Primero lo escrito con el lugar exacto; si no, lo escrito con el lugar sin número que la incluye (NARANJO).
    for (const r of [deLaRaya.filter(x => x.parcelaId === pid && cerca(x)), deLaRaya.filter(x => (x.parcelaIds || []).includes(pid) && cerca(x))]) {
      const cs = [...new Set(r.map(x => x.cultivo))]; if (cs.length === 1) return cs[0]; if (cs.length > 1) return "";
    }
    return "";
  };
  const ctx = { catalogo, ligas, existe: new Set(parcelas.map(p => p.id)), nombre: new Map(parcelas.map(p => [p.id, p.nombre])), cultivoDeParcela, cultivoEnCalendario: (pid, fecha) => cultivoEn(siembras, pid, fecha).cultivo || "" };
  const pagos = historico.filter(h => h.clase === "raya_pago" && Number(h.monto) > 0);
  const dias = new Map();
  for (const h of historico) if (h.clase === "raya" && h.hoja && h.renglon) { const k = `${h.documento}|${h.hoja}|${h.renglon}`; if (!dias.has(k)) dias.set(k, []); dias.get(k).push(h); }
  const actividades = [], noContado = []; let total = 0, dispersado = 0, dispersadoDeLista = 0;
  for (const p of pagos) {
    const k = `${p.documento}|${p.hoja}|${p.renglon}`, suyos = (dias.get(k) || []).filter(d => d.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const base = { documento: p.documento, hoja: p.hoja, renglon: p.renglon, semana: p.semana || null, nombre: p.contraparte, pagoSemana: Number(p.monto), soloEfectivo: true };
    if (desdeLaApp && (p.semana?.desde || p.fecha) >= desdeLaApp) { noContado.push({ ...base, porque: `Desde el ${desdeLaApp} la mano de obra ya está registrada en la app: esta semana de la raya no se cuenta otra vez.` }); continue; }
    total = sumarDinero(total, p.monto);
    const cuentan = suyos.filter(d => claseDeDia(d) !== "falta");
    const renglon = (fecha, monto, destino, d, porque, cd = d ? claveDelDia(d, suyos, catalogo) : null) => actividades.push({
      id: `raya:${p.documento}:${p.hoja}:${p.renglon}:${fecha}`, fecha, tipo: d ? nombreDelDia(d, cd, catalogo, fecha) : (porque && /aguinaldo/i.test(porque) ? "Aguinaldo" : "Pago sin días escritos"), horas: null,
      trabajadorNombre: p.contraparte, insumos: [], costoInsumos: 0, costoMaq: 0, costoMO: monto, costoTotal: monto, ...destino,
      _deRaya: { ...base, escrito: d?.escrito?.actividad || "", clave: d?.actividad || "", ...(cd?.corregida ? { corregida: cd.corregida } : {}), lugar: d ? lugarDe(d) : "", cultivoEscrito: d?.cultivoEscrito || "", ...(porque ? { porque } : {}), ...(destino._eleccion ? { eleccion: destino._eleccion } : {}), ...(destino._cuenta ? { cuenta: destino._cuenta } : {}), ...(destino._general ? { general: destino._general } : {}), ...(destino._ausencia ? { ausencia: destino._ausencia } : {}), ...(destino._delTexto ? { delTexto: destino._delTexto } : {}), ...(!d ? { sinDias: true } : {}) } });
    // Un renglón cuyos días dicen «PRESTAMO» es dinero prestado, no trabajo: no es costo. Uno que dice «AGUINALDO» es una
    // prestación: costo de personal, pero de ninguna parcela.
    const texto = suyos.map(d => plano(d.observacion || d.escrito?.actividad || "")).join(" ");
    if (!suyos.some(d => d.actividad) && /P[RT]*E?STAMO/.test(texto)) { noContado.push({ ...base, porque: "Sus días dicen «préstamo»: es dinero prestado, no trabajo. No es costo (queda en el histórico)." }); total = sumarDinero(total, -p.monto); continue; }
    if (/AGUINALDO/.test(texto)) { renglon(p.semana?.hasta || p.fecha, Number(p.monto), { parcelaId: null }, null, "Es el aguinaldo: costo de personal, de ninguna parcela."); continue; }
    if (!cuentan.length) { renglon(p.semana?.hasta || p.fecha, Number(p.monto), { parcelaId: null }, null, suyos.length ? "Todos sus días dicen falta o descanso: lo pagado no se puede poner en ningún día." : "Lo pagado no trae días escritos en ese renglón."); continue; }
    // Lo dispersado de esa semana (estimado) se suma a lo pagado y se reparte igual que el efectivo.
    // Si la lista de nómina firmada de esa semana dice cuánto se le dispersó, vale ESO (exacto, aunque sea cero); si no,
    // la estimación de siempre (src/listaNomina.js).
    const exacto = typeof dispersadoExacto === "function" ? dispersadoExacto(p) : null;
    const extra = exacto ?? dispersionDe(p, dispersiones), pagado = sumarDinero(p.monto, extra);
    if (extra > 0) { base.dispersion = extra; base.estimado = exacto == null; if (exacto != null) base.deLista = true; base.soloEfectivo = false; total = sumarDinero(total, extra); dispersado = sumarDinero(dispersado, extra); if (exacto != null) dispersadoDeLista = sumarDinero(dispersadoDeLista, extra); }
    // Parejo entre sus días; pero si los días dicen cuánto costaron (cuadrilla «17X350», destajo «49X40»), en ESA proporción.
    const importes = cuentan.map(importeDelDia), conImporte = importes.some(x => x.monto > 0);
    const partes = repartirDinero(pagado, conImporte ? importes.map(x => x.monto) : cuentan.map(() => 1));
    cuentan.forEach((d, i) => {
      const clase = claseDeDia(d);
      if (clase === "pagado_sin_trabajo") return renglon(d.fecha, partes[i], { parcelaId: null, _ausencia: ausenciaDeTexto(d.observacion || d.escrito?.actividad || "") || (plano(d.actividad) === "VAC" ? "Vacaciones" : "Ausencia pagada") }, d, `Se pagó sin trabajar en una parcela (${d.observacion || d.escrito?.actividad || d.actividad}).`);
      const x = destinoDe(d, { ...ctx, semana: suyos }), im = importes[i];
      if (im.partes.length) x.destino._cuenta = im.partes.length === 1 ? { personas: im.partes[0].n, precio: im.partes[0].precio, escrito: im.monto } : { piezas: im.partes, escrito: im.monto };
      renglon(d.fecha, partes[i], x.destino, d, x.porque);
    });
  }
  // UNA ACTIVIDAD QUE SIEMPRE FUE DE UN CULTIVO (Luis, 18 dic: «acomódalo»): si cada vez que la raya escribió el cultivo de
  // «Sacar estacas» fue chile (tres o más días, ninguno de otro), los días de «Sacar estacas» sin cultivo en una parcela
  // que esas fechas no tiene ciclo en el Calendario son del chile. Dice en qué se basó; con dos cultivos no se escoge.
  const vistos = new Map();
  for (const a of actividades) { const c = a._deRaya?.delTexto?.cultivo && !a._deRaya.delTexto.cultivoPor ? a._deRaya.delTexto.cultivo : a._deRaya?.cultivoEscrito ? cultivoConCatalogo(a._deRaya.cultivoEscrito, catalogo) : "";
    if (!c || a.esBodega) continue; const m = vistos.get(a.tipo) || new Map(); m.set(c, (m.get(c) || 0) + 1); vistos.set(a.tipo, m); }
  for (const a of actividades) {
    if (a.cultivo || a.esBodega || !a.parcelaId || a._deRaya?.cultivoEscrito || a._deRaya?.ausencia || ctx.cultivoEnCalendario(a.parcelaId, a.fecha)) continue;
    const m = vistos.get(a.tipo); if (!m || m.size !== 1) continue;
    const [[c, n]] = [...m]; if (n < 3) continue;
    a.cultivo = c; a._deRaya.delTexto = { ...(a._deRaya.delTexto || {}), cultivo: c, cultivoPor: `«${a.tipo}» fue de ${c} las ${n} veces que la raya escribió el cultivo` };
  }
  const pendientes = actividades.filter(a => !a.parcelaId && !a.esBodega);
  return { actividades, noContado, total, dispersado, dispersadoDeLista, pendiente: sumarDinero(pendientes.map(a => a.costoTotal)), porLugar: porLugarPendiente(pendientes) };
}
export function lugarDe(d) { return plano(d.ubicacion || d.escrito?.ubicacion || (d.claves || []).slice(1)[0] || ""); }
function destinoDe(d, ctx) {
  const x = destinoSinTexto(d, ctx), texto = d.escrito?.actividad || d.observacion || "";
  // Lo leído del texto libre (Luis, 18 dic): el cultivo escrito dentro va en el renglón para que no quede «sin cultivo».
  const cultivoTexto = !d.cultivoEscrito && texto ? nombreDeCultivo(cultivoEnTexto(texto, ctx.catalogo) || cultivoParecido(texto, ctx.catalogo)) : "";
  if (cultivoTexto && !x.destino.esBodega) { x.destino.cultivo = cultivoTexto; x.destino._delTexto = { ...(x.destino._delTexto || {}), cultivo: cultivoTexto }; }
  // En una parcela que ese día no tiene ciclo en el Calendario, el cultivo que la propia raya escribió AHÍ esas fechas
  // (un mes antes o después): «QUITA HILO NARANJO» en las semanas de «PONE HILO NARA 1 CHI» es del chile.
  else if (x.destino.parcelaId && !x.destino.cultivo && !d.cultivoEscrito && !ctx.cultivoEnCalendario(x.destino.parcelaId, d.fecha)) {
    const c = ctx.cultivoDeParcela(x.destino.parcelaId, d.fecha);
    if (c) { x.destino.cultivo = c; x.destino._delTexto = { ...(x.destino._delTexto || {}), cultivo: c, cultivoPor: "lo que la raya escribió en esa parcela esas semanas" }; }
  }
  return x;
}
function destinoSinTexto(d, ctx) {
  const { catalogo, ligas, existe, nombre, cultivoDeParcela } = ctx;
  const texto = d.escrito?.actividad || d.observacion || "";
  const deColumna = lugarDe(d), enTexto = !deColumna && texto ? lugarEnTexto(texto, catalogo, ligas) : "";
  const escrito = deColumna || enTexto, lugar = escrito ? canonica(escrito, catalogo) : "", e = lugar ? catalogo.get(lugar) : null;
  // El cultivo: lo escrito después del lugar; en texto libre («APARTA CHILES BOD»), la palabra que lo nombra.
  const cultivo = cultivoConCatalogo(d.cultivoEscrito || "", catalogo) || cultivoEnTexto(texto, catalogo) || plano(texto).split(" ").map(cultivoDeRaya).find(Boolean) || "";
  const lt = !normalizarClave(d.actividad || "").clave || !catalogo.get(canonica(normalizarClave(d.actividad || "").clave, catalogo)) ? actividadDeTexto(texto || d.actividad || "") : null;
  const gral = trabajoGeneralDe(d) || (lt?.clase === "general" ? { que: lt.que, ...(lt.maquina ? { maquina: lt.maquina } : {}) } : null);
  if (gral && (!lugar || lt?.clase === "general")) return { destino: { parcelaId: null, esBodega: true, cultivoBodega: "__general__", _general: gral } };
  // Sin lugar ese día: el de los OTROS días de esa persona esa semana, si todos dicen el mismo (Luis, 18 dic: «relaciona
  // por lógica… con la misma semana»). Si dicen varios, no se escoge.
  if (!lugar && ctx.semana?.length) {
    const otros = [...new Set(ctx.semana.filter(x => x !== d && claseDeDia(x) === "trabajo").map(x => { const t = x.escrito?.actividad || x.observacion || ""; const l = lugarDe(x) || (t ? lugarEnTexto(t, catalogo, ligas) : ""); return l ? canonica(l, catalogo) : ""; }).filter(l => l && l !== "BOD" && l !== "GEN"))];
    if (otros.length === 1) { const r = destinoSinTexto({ ...d, ubicacion: otros[0] }, { catalogo, ligas, existe, nombre, cultivoDeParcela }); if (r.destino.parcelaId) { r.destino._delTexto = { lugar: otros[0], lugarPor: "los otros días de esa semana de la misma persona" }; return r; } }
  }
  if (!lugar) return { destino: { parcelaId: null }, porque: cultivo ? `El día no dice en qué lugar; dice ${cultivo}.` : "El día no dice en qué lugar." };
  if (enTexto) { const r = destinoSinTexto({ ...d, ubicacion: enTexto }, { catalogo, ligas, existe, nombre, cultivoDeParcela }); r.destino._delTexto = { lugar: enTexto }; return r; }
  if (lugar === "GEN" || e?.clase === "general") return { destino: { parcelaId: null, esBodega: true, cultivoBodega: "__general__" } };
  if (lugar === "BOD" || /BODEGA/.test(plano(e?.significado))) return cultivo ? { destino: { parcelaId: null, esBodega: true, cultivoBodega: cultivo } } : { destino: { parcelaId: null }, porque: `Trabajo en la bodega sin cultivo reconocible («${d.cultivoEscrito || "nada escrito"}»).` };
  const liga = ligas.get(lugar);
  if (!liga) return { destino: { parcelaId: null }, porque: `Falta decir qué parcela es «${lugar}».` };
  if (liga.tipo === "parcela" && existe.has(liga.parcelaId)) return { destino: { parcelaId: liga.parcelaId } };
  if (liga.tipo === "grupo") {
    const ids = (liga.parcelaIds || []).filter(id => existe.has(id));
    if (!ids.length) return { destino: { parcelaId: null }, porque: `Las parcelas que se dijeron para «${lugar}» ya no existen.` };
    const coincide = cultivo ? ids.filter(id => plano(cultivoDeParcela(id, d.fecha)) === plano(cultivo)) : [];
    const id = coincide[0] || ids[0];
    return { destino: { parcelaId: id, _eleccion: coincide.length ? `«${lugar}» sin número: ${nombre.get(id)}, que ese día tenía ${cultivo}.` : `«${lugar}» sin número: ${nombre.get(id)}, la que vale cuando el cultivo no lo decide${cultivo ? ` (ninguna tenía ${cultivo} ese día)` : ""}.` } };
  }
  if (liga.tipo === "no_es_parcela") return { destino: { parcelaId: null, esBodega: true, cultivoBodega: "__general__" } };
  return { destino: { parcelaId: null }, porque: liga.tipo === "parcela" ? `La parcela que se dijo para «${lugar}» ya no existe.` : `«${lugar}» se dijo que ${liga.tipo === "varias" ? "son varias parcelas" : "ya no se trabaja"}: no se reparte a ojo.` };
}
function porLugarPendiente(pendientes) {
  const m = new Map();
  for (const a of pendientes) { const k = a._deRaya.lugar || "(sin lugar)"; const x = m.get(k) || { lugar: k, monto: 0, dias: 0, porque: a._deRaya.porque || "" }; x.monto = sumarDinero(x.monto, a.costoTotal); x.dias++; m.set(k, x); }
  return [...m.values()].sort((a, b) => b.monto - a.monto);
}

// Desde qué día la app ya tiene mano de obra propia (checador, asignaciones, cuadrillas o actividad tecleada): de ahí en
// adelante la raya no se cuenta.
export function primerDiaDeLaApp(actividades = []) {
  const f = actividades.filter(a => !a._deRaya && (Number(a.costoMO) > 0) && a.fecha).map(a => a.fecha).sort();
  return f[0] || null;
}

/* ── Los ciclos que delata la raya ── Si en RA4 se escribió «AJOS» de diciembre a junio, ahí hubo ajo. Se PROPONE con sus
   fechas (primer y último día escrito; dos tramos si pasaron más de 45 días sin nada) y una persona lo da de alta en el
   Calendario. No se inventa la siembra ni la cosecha: son los días en que se trabajó ese cultivo ahí. */
export function ciclosDeLaRaya({ historico = [], catalogo = new Map(), ligas = new Map(), separacion = 45 } = {}) {
  const m = new Map();
  for (const h of historico) {
    if (h.clase !== "raya" || !h.fecha || claseDeDia(h) !== "trabajo") continue;
    // También lo escrito a mano: «PONE HILO NARA 1 CHI» dice lugar (Naranjo 1) y cultivo (chile).
    const texto = h.escrito?.actividad || h.observacion || "";
    const escrito = lugarDe(h) || (texto ? lugarEnTexto(texto, catalogo, ligas) : ""), lugar = escrito ? canonica(escrito, catalogo) : "";
    const cultivo = cultivoConCatalogo(h.cultivoEscrito || "", catalogo) || (texto ? nombreDeCultivo(cultivoEnTexto(texto, catalogo)) : "");
    if (!lugar || !cultivo || lugar === "BOD" || lugar === "GEN") continue;
    const k = `${lugar}|${cultivo}`; if (!m.has(k)) m.set(k, []); m.get(k).push(h.fecha);
  }
  const salen = [];
  for (const [k, fechas] of m) {
    const [lugar, cultivo] = k.split("|"), f = [...new Set(fechas)].sort(), liga = ligas.get(lugar);
    let ini = f[0], prev = f[0], n = 1;
    const cierra = (fin) => salen.push({ lugar, cultivo, desde: ini, hasta: fin, dias: n, parcelaId: liga?.tipo === "parcela" ? liga.parcelaId : null, ...(liga?.tipo === "grupo" ? { parcelaIds: liga.parcelaIds || [] } : {}) });
    for (const x of f.slice(1)) { if ((Date.parse(x) - Date.parse(prev)) / 864e5 > separacion) { cierra(prev); ini = x; n = 0; } prev = x; n++; }
    cierra(prev);
  }
  return salen.filter(c => c.dias >= 3).sort((a, b) => a.lugar.localeCompare(b.lugar, "es", { numeric: true }) || a.desde.localeCompare(b.desde));
}
