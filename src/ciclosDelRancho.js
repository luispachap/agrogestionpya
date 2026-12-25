// LOS CICLOS DEL RANCHO (Luis, 18 dic: «pon los ciclos… que salga segregado todo»; en Resultados, en cada parcela, en
// los reportes y el cierre de mes, y en las ventas). Un CICLO es un cultivo en una temporada: «Ajo 2025-2026»,
// «Frijol jun–nov 2026». Cada costo y cada ingreso del rancho cae en UN ciclo (o, si no se sabe de qué cultivo es,
// en «sin cultivo», a la vista). Nada se reparte para que cuadre y nada se cuenta dos veces: la suma de los ciclos más
// lo sin cultivo es exacta lo que entró.
//
// CÓMO SE SABE EL CULTIVO DE UN RENGLÓN (en este orden):
//   1. el que escribió la raya o el que dice el registro (bodega de un cultivo, venta de un cultivo);
//   2. el ciclo que tenía la parcela ESE día (`siembras`). Si ese día había dos cultivos (uno terminando y otro
//      empezando): cosecha y postcosecha → al que ya estaba; preparación → al que empieza; lo demás se reparte como
//      siempre (src/ciclos.js), en centavos exactos;
//   3. PREPARACIÓN DE TIERRAS (Luis, 18 dic: «cuenta la preparación de tierras»): un trabajo en una parcela que no tenía
//      ciclo ese día es del ciclo que esa parcela empezó DESPUÉS (hasta 150 días); si nadie empezó, del que acababa de
//      terminar si es cosecha o postcosecha (hasta 90 días). Si no, sin cultivo.
// CÓMO SE SABE LA TEMPORADA:
//   · Ajo: de agosto a julio, por su MOMENTO (src/cicloAgricola.js): cosecha y postcosecha al ciclo que se cosechó,
//     preparación (semilla y tierras) al que empieza, lo demás por su fecha. Una venta de ajo es del ciclo cosechado.
//   · Los demás cultivos: por temporada, de su primer trabajo (con la preparación) a su último (con la cosecha y
//     postcosecha). Dos temporadas del mismo cultivo se separan cuando pasan más de 60 días sin trabajo de él.
//     Una venta es de la temporada que estaba ese día o, si ya terminó, de la última que empezó antes.
// Sólo AGRUPA lo que ya se cuenta: no escribe nada, no cambia importes, cierres ni parcelas.
import { recordar } from "./recordar.js";
import { EN_DESCANSO, sumarDinero, repartirDinero, delRancho } from "./calculos.js";
import { estadoDeCompra } from "./compras.js";
import { yaEsCosto, claseDeInsumo } from "./resultado.js";
import { siembrasEn, rangoDeSiembra, COLA_DE_COSECHA_DIAS } from "./ciclos.js";
import { naceDeLaRaya } from "./siembras.js";
import { cicloDelAjo, momentoDe, MOMENTOS } from "./cicloAgricola.js";
import { cultivoConCatalogo, nombreDeCultivo } from "./costoRaya.js";
import { cultivoParecido } from "./textoDeRaya.js";
import { queGeneralEs } from "./cuadrillas.js";
import { quienLoHizo, esCuadrilla, TOPE_DE_UN_DIA } from "./porPersona.js";

export const SEPARACION_DIAS = 60, PREPARACION_DIAS = 150;
// Cómo se llama cada momento en la tarjeta de ciclos: aquí la preparación es de semilla Y de tierras.
export const MOMENTOS_DEL_CICLO = { preparacion: "Preparación (semilla y tierras)", cultivo: "En el campo", cosecha: "Cosecha", postcosecha: "Postcosecha" };
export { MOMENTOS };
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const dias = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
const plano = recordar((t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim());
const esDeCosecha = (m) => m === "cosecha" || m === "postcosecha";

// El nombre de un cultivo, el mismo se escriba como se escriba («AJOS», «Ajo morado», «PAJ» son Ajo).
export function nombreDelCultivo(t) {
  const x = String(t || "").trim(); if (!x || x === "__general__" || x === EN_DESCANSO) return "";
  if (/^p?ajo|^paj$/.test(plano(x).replace(/\s+/g, ""))) return "Ajo";
  return nombreDeCultivo(x) || x;
}
const esAjo = (c) => c === "Ajo";

// El cultivo que escribió la raya, como venga: «M/A», «M|A» y «MA» son Maíz amarillo; «17X350 AJO» es Ajo (lo de antes es
// la cuadrilla); «D AJOS», «DE FRIJOL», «GAN AJOS» traen el cultivo al final. Sólo cuenta lo que el catálogo de claves o
// la familia del nombre reconocen: lo demás NO es un cultivo (el renglón va por su parcela, o a «sin cultivo»).
export function cultivoEscrito(texto, catalogo = new Map()) {
  const t = String(texto || "").toUpperCase().trim(); if (!t) return "";
  const limpio = t.replace(/\d+\s*X\s*\d+(\.\d+)?/g, " ").replace(/\+?\s*FLETE\b/g, " ").replace(/\s+/g, " ").trim();   // «TM10 X 350+FLETE» es TM
  const sinRayas = (x) => x.replace(/\s*[|/\\]\s*/g, "");
  const partes = limpio.split(" ").filter(Boolean);
  const intentos = [t, limpio, sinRayas(limpio), ...partes.map(sinRayas), ...partes.slice(1).map((_, i) => sinRayas(partes.slice(i + 1).join(" ")))];
  for (const x of intentos) { if (!x || /^\d+$/.test(x) || x.length < 2) continue; const c = cultivoConCatalogo(x, catalogo); if (c) return nombreDelCultivo(c); }
  const parecido = cultivoParecido(t, catalogo);   // mal escrito: AAJOS, ACHILES, FRUJOL, T(M…
  return parecido ? nombreDelCultivo(parecido) : "";
}

// Jornadas = días de una persona. Una cuadrilla dice cuántas personas; con horas, ocho horas son una jornada. Un corte de la bitácora es
// su parte del día (`peso`): los tres de un día son una jornada, no tres (24 dic).
// De lo pagado a destajo («300X12»: cajas a $12), por un flete o de golpe a un grupo no se sabe cuántas personas fueron: cero, y el reporte dice cuánto dinero
// es. El destajo de uno solo, si cabe en lo que gana una persona, sí es su día.
function jornadasDe(a, mo) {
  if (!(mo > 0) || a._deRaya?.ausencia || a._deRaya?.sinDias || /^flete\b/i.test(a.tipo || "")) return 0;
  const parte = Number(a._deRaya?.peso) || 1;
  if (a._deRaya && !(a._deRaya.cuenta?.personas > 0) && (mo > TOPE_DE_UN_DIA || (a._deRaya.cuenta?.piezas && esCuadrilla(a.trabajadorNombre)))) return 0;
  const p = Number(a._deRaya?.cuenta?.personas || a.cuadrilla_personas) || 0; if (p > 0 || parte < 1) return Math.round((p || 1) * parte * 10000) / 10000;
  const h = Number(a.horas_trab || a.horas) || 0; if (h > 0 && !a._deRaya) return Math.round((h / 8) * 100) / 100;
  return 1;
}
function insumosDe(lista) {
  return (lista || []).filter(x => x && (x.nombre || x.articulo)).map(x => ({ nombre: String(x.nombre || x.articulo).trim(), cantidad: Number(x.cantidad ?? x.total) || 0, unidad: x.unidad || "", costo: x.costo == null ? null : Number(x.costo) || 0, ...(x.emoji ? { emoji: x.emoji } : {}) }));
}
// POR QUÉ un renglón no tiene ciclo, dicho como se entiende (Luis, 18 dic: «revisa lo que pones como que no tiene
// categoría»). Cada costo sin cultivo cae en UNO de estos apartados; ninguno se reparte entre los ciclos.
export const APARTADOS = {
  mantenimiento: "Mantenimiento y reparaciones", ganado: "Ganado y pastura", general: "Trabajo general del rancho",
  ausencia: "Ausencias pagadas (vacaciones, incapacidad, festivos)", personal: "Pagos al personal sin día escrito (aguinaldo…)",
  bodega: "Trabajo general de la bodega", parcela: "En una parcela sin cultivo dicho esas fechas", sinLugar: "Sin lugar ni cultivo escrito",
  compras: "Insumos comprados para producción que no dicen para qué cultivo", ventas: "Ventas e ingresos sin cultivo dicho",
};
export function apartadoDe(r) {
  if (r.tipo === "ingreso") return "ventas";
  if (r.general) return ["mantenimiento", "ganado", "bodega"].includes(r.generalQue) ? r.generalQue : "general";
  if (r.ausencia) return "ausencia";
  if (r.sinDias) return "personal";
  if (r.compraDirecta) return "compras";
  if (r.enBodega) return "bodega";
  if (r.parcelaId) return "parcela";
  return "sinLugar";
}

// Lo que se cuenta, con la forma que este módulo lee. Las mismas fuentes que «Resultado por cultivo».
export function registrosDe(data = {}, { catalogo = new Map() } = {}) {
  const r = [], quien = quienLoHizo(data);
  for (const a of data.actividadesContables || data.actividades || []) {
    if (!a || a.cancelado || a._cancelado) continue;
    const mo = Number(a.costoMO) || 0, maq = Number(a.costoMaq) || 0, ins = Number(a.costoInsumos) || 0, monto = sumarDinero(mo, maq, ins);
    if (!monto) continue;
    const general = !!a.esBodega && a.cultivoBodega === "__general__";
    const escrito = a._deRaya?.cultivoEscrito ? cultivoEscrito(a._deRaya.cultivoEscrito, catalogo) : "";
    const dr = a._deRaya || null;
    r.push({ id: a.id, tipo: "costo", monto, fecha: a.fecha, que: { manoDeObra: mo, maquinaria: maq, insumos: ins },
      cultivo: general ? "" : (a.esBodega ? nombreDelCultivo(a.cultivoBodega) : "") || (dr?.delTexto?.forzado ? nombreDelCultivo(a.cultivo) : "") || escrito || nombreDelCultivo(a.cultivo),
      parcelaId: a.esBodega ? null : a.parcelaId || null, siembraId: a.siembraId || null, enBodega: !!a.esBodega, general,
      ...(general ? { generalQue: queGeneralEs(a), ...(dr?.general?.maquina ? { maquina: dr.general.maquina } : {}) } : {}),
      ...(dr?.ausencia ? { ausencia: dr.ausencia } : {}), ...(dr?.sinDias ? { sinDias: true } : {}),
      actividad: a.tipo || "", momento: momentoDe(a), fuente: { tipo: a.tipo, _deRaya: { cultivoEscrito: a._deRaya?.cultivoEscrito || "" } }, deRaya: !!a._deRaya,
      // Para el reporte completo: quién, cuántas jornadas (días de una persona; una cuadrilla «17X350» son 17) y qué insumos.
      persona: quien(a), jornadas: jornadasDe(a, mo), insumos: insumosDe(a.insumos),
      escrito: dr?.escrito || "", porque: dr?.porque || dr?.corregida?.porque || "" });
  }
  const aplicaciones = new Map((data.aplicaciones || []).map(x => [x.id, x]));
  // Un gasto capturado que dice su parcela o su cultivo (24 dic: los costales del chile contaban en Resultados y el ciclo del chile no
  // los tenía). Lo que entró al almacén cuenta cuando se usa, y lo de una máquina va en la cuenta de esa máquina. Un insumo que se usó
  // directo en producción sin decir en qué también entra, en su apartado: es costo de producción y los ciclos no decían que les faltaba.
  for (const e of delRancho(data.egresosContables || data.egresos || [])) if (yaEsCosto(e) && (e.parcelaId || e.cultivo || claseDeInsumo(e) === "produccion")) {
    const ap = e.aplicacionId ? aplicaciones.get(e.aplicacionId) : null;
    r.push({ id: e.id, tipo: "costo", monto: Number(e.monto) || 0, fecha: e.fecha, que: ap || e.categoria === "insumos" ? { insumos: Number(e.monto) || 0 } : { otros: Number(e.monto) || 0 }, cultivo: nombreDelCultivo(ap ? ap.cultivo : e.cultivo), parcelaId: e.parcelaId || null,
      siembraId: ap?.siembraId || (e._de === "semilla" && e.siembraId) || null, actividad: ap ? (ap.tipo ? `Aplicación: ${ap.tipo}` : "Aplicación") : e.concepto || "", momento: { momento: e._de === "semilla" ? "cosecha" : "cultivo", por: "gasto" },
      insumos: ap ? insumosDe((ap.productos || []).map(p => ({ nombre: p.nombre, cantidad: p.total, unidad: String(p.unidad || "").replace(/\/ha$/, ""), costo: p.costoUnit != null ? (Number(p.costoUnit) || 0) * (Number(p.total) || 0) : null }))) : [],
      categoria: e.categoria || "", ...(e.parcelaId || e.cultivo ? {} : { compraDirecta: true }) });
  }
  for (const c of data.compras || []) if (c.estado === "aprobada" && c.parcelaId) {
    // Sólo lo que NO es mercancía del almacén: la mercancía es costo cuando se usa (contarla también al comprarla era doble).
    const gasto = estadoDeCompra(c, data.almacen?.recibidas || []).gasto || 0;
    r.push({ id: c.id, tipo: "costo", monto: gasto, fecha: c.fecha, que: { otros: gasto }, cultivo: "", parcelaId: c.parcelaId, actividad: "Compra", momento: { momento: "cultivo", por: "gasto" } });
  }
  // El insumo que se usó antes de saber su precio (o cuyo precio cambió después): la diferencia es de donde se usó y del día que se usó. Resultados y el
  // cierre la traían y los ciclos no: lo usado sin precio les costaba cero para siempre (24 dic). `ajuste`: para decir qué parte se supo después.
  const trabajos = new Map((data.actividadesContables || data.actividades || []).map(a => [a.id, a]));
  for (const x of data.ajustesValuacion?.lista || []) if (x.destino?.tipo === "parcela" && x.destino.id) {
    const t = x.actividadId ? trabajos.get(x.actividadId) : null;
    r.push({ id: `ajuste:${x.ev}`, tipo: "costo", monto: x.diferencia, fecha: x.fecha, que: { insumos: x.diferencia }, cultivo: nombreDelCultivo(t?.cultivo), parcelaId: x.destino.id, siembraId: t?.siembraId || null,
      actividad: t?.tipo || x.destino.actividad || "Insumos", momento: t ? momentoDe(t) : { momento: "cultivo", por: "almacen" }, insumos: [{ nombre: x.articulo, unidad: x.unidad || "", cantidad: t || x.original != null ? 0 : x.cantidad, costo: x.diferencia }], ajuste: x });
  }
  // Lo que se vendió (src/dineroMovido.js): lo capturado y además la báscula y lo que tomó la bodega. Un ingreso sin parcela ni
  // cultivo también entra, en «sin cultivo dicho»: antes se quedaba fuera sin decirlo y los ciclos no sumaban el total.
  for (const g of delRancho(data.ingresosContables || data.ingresos || [])) r.push({ id: g.id, tipo: "ingreso", monto: Number(g.monto) || 0, fecha: g.fecha, cultivo: nombreDelCultivo(g.cultivo), parcelaId: g.parcelaId || null, actividad: g.concepto || "" });
  return r.filter(x => x.monto && x.fecha);
}

// Lo que se escribió de cada parcela con su cultivo, en orden de fecha.
function dichosPorParcela(registros) {
  const m = new Map();
  for (const x of registros) if (x.cultivo && x.parcelaId && x.tipo === "costo") { if (!m.has(x.parcelaId)) m.set(x.parcelaId, []); m.get(x.parcelaId).push({ fecha: x.fecha, cultivo: x.cultivo }); }
  for (const l of m.values()) l.sort((a, b) => a.fecha.localeCompare(b.fecha));
  return m;
}

// ¿De qué cultivo es? Devuelve las partes: [{ cultivo, parte (1 o menos si se reparte), como, momento }].
function cultivosDe(x, siembras, dichos = new Map()) {
  const m = x.momento?.momento || "cultivo";
  if (x.cultivo) return [{ cultivo: x.cultivo, parte: 1, como: "dicho", momento: m }];
  if (!x.parcelaId) return [];
  if (x.siembraId) { const s = siembras.find(y => y.id === x.siembraId); if (s) return [{ cultivo: nombreDelCultivo(s.cultivoNombre), parte: 1, como: "ciclo", momento: m }]; }
  const en = siembrasEn(siembras, x.parcelaId, x.fecha);
  if (en.length) {
    const nombres = [...new Set(en.map(s => nombreDelCultivo(s.cultivoNombre)))];
    if (nombres.length === 1) return [{ cultivo: nombres[0], parte: 1, como: "ciclo", momento: m }];
    const porInicio = [...en].sort((a, b) => rangoDeSiembra(a).ini.localeCompare(rangoDeSiembra(b).ini));
    if (x.tipo === "ingreso" || esDeCosecha(m)) return [{ cultivo: nombreDelCultivo(porInicio[0].cultivoNombre), parte: 1, como: "el que ya estaba", momento: m }];
    if (m === "preparacion") return [{ cultivo: nombreDelCultivo(porInicio.at(-1).cultivoNombre), parte: 1, como: "el que empieza", momento: m }];
    // Por la superficie de cada uno, igual que al capturarlo y en las pólizas (`partesDe`); si a alguno no se le sabe, a partes iguales.
    const sup = nombres.map(c => en.filter(s => nombreDelCultivo(s.cultivoNombre) === c).reduce((t, s) => t + (parseFloat(s.superficie) || 0), 0)), todas = en.every(s => parseFloat(s.superficie) > 0) ? sup.reduce((a, b) => a + b, 0) : 0;
    return nombres.map((c, i) => ({ cultivo: c, parte: todas ? sup[i] / todas : 1 / nombres.length, como: "repartido", momento: m }));
  }
  // Sin ciclo ese día: preparación de tierras del que viene, o cola de cosecha del que se fue.
  const suyas = siembras.filter(s => s.parcelaId === x.parcelaId && s.estado !== "cancelada").map(s => ({ s, ...rangoDeSiembra(s) }));
  if (x.tipo !== "ingreso") {
    const viene = suyas.filter(y => y.ini > x.fecha && dias(x.fecha, y.ini) <= PREPARACION_DIAS).sort((a, b) => a.ini.localeCompare(b.ini))[0];
    if (viene) return [{ cultivo: nombreDelCultivo(viene.s.cultivoNombre), parte: 1, como: "preparación de tierras", momento: "preparacion" }];
  }
  const fue = suyas.filter(y => y.fin < x.fecha && dias(y.fin, x.fecha) <= COLA_DE_COSECHA_DIAS).sort((a, b) => b.fin.localeCompare(a.fin))[0];
  if (fue && (x.tipo === "ingreso" || esDeCosecha(m))) return [{ cultivo: nombreDelCultivo(fue.s.cultivoNombre), parte: 1, como: "cosecha del que terminó", momento: m }];
  // Y si esa parcela no tiene siembra dada de alta, lo que dicen sus propios renglones: quitar el hule o juntar la cintilla es de
  // lo último que se trabajó ahí; preparar la tierra, de lo siguiente (23 dic: se iban a un cultivo llamado «En descanso»).
  const l = dichos.get(x.parcelaId) || [];
  if (x.tipo === "ingreso" || esDeCosecha(m)) { const u = l.filter(y => y.fecha <= x.fecha && dias(y.fecha, x.fecha) <= COLA_DE_COSECHA_DIAS).at(-1); if (u) return [{ cultivo: u.cultivo, parte: 1, como: "lo último que se trabajó ahí", momento: m }]; }
  else if (m === "preparacion") { const u = l.find(y => y.fecha > x.fecha && dias(x.fecha, y.fecha) <= PREPARACION_DIAS); if (u) return [{ cultivo: u.cultivo, parte: 1, como: "preparación de tierras", momento: m }]; }
  return [];
}

const nombreDeTemporada = (cultivo, desde, hasta) => {
  const [a1, m1] = [desde.slice(0, 4), MESES[Number(desde.slice(5, 7)) - 1]], [a2, m2] = [hasta.slice(0, 4), MESES[Number(hasta.slice(5, 7)) - 1]];
  return a1 === a2 ? `${cultivo} ${m1 === m2 ? m1 : `${m1}–${m2}`} ${a1}` : `${cultivo} ${m1} ${a1}–${m2} ${a2}`;
};

// LAS TEMPORADAS DE LOS DEMÁS CULTIVOS (Luis, 18 dic: «una sola temporada al año… en los últimos meses son la cosecha y
// postcosecha, al igual que inicios de año; por eso tienes que distinguir entre actividades de cosecha y de presiembra,
// siembra y mantenimiento… en todos los cultivos»). Cada cultivo tiene UNA temporada por año, que empieza con su primera
// siembra o plantación de ese año. Entonces:
//   · cosecha y postcosecha (y las ventas) → la última temporada que ya había empezado (lo de enero es de la del año
//     pasado; si no hay ninguna antes, a la del año anterior, con su nombre);
//   · preparación → la temporada que empieza después;
//   · lo demás (siembra y mantenimiento) → la temporada en curso; pero si ya se acabó su cosecha y la siguiente todavía
//     no empieza, es de la siguiente (trabajar la tierra vacía es para lo que viene).
// Un cultivo sin ninguna siembra ni plantación registrada se parte, como antes, cuando pasan más de 60 días sin trabajo.
// Luis, 18 dic: el chile «dura mucho»: empieza con la hechura de la planta (almácigos, o la que se manda hacer a un
// invernadero) y luego se planta donde va. Por eso los almácigos también abren la temporada.
export const ES_SIEMBRA = /^(siembra|sembra|plantar|planta |trasplant|almacig|almarsig|almasig|hechura de planta)/;
const esCosechaR = (r) => r.tipo === "ingreso" || esDeCosecha(r.momento);
// UNA SIEMBRA DICHA EN EL CALENDARIO TAMBIÉN ABRE LA TEMPORADA (23 dic): la alfalfa se había dicho sembrada en abril y su ciclo se
// llamaba «Alfalfa dic 2026», por el primer día que alguien la trabajó. Las que salieron de la raya traen el primer día de trabajo,
// no el de siembra: ésas no cuentan, salvo que alguien les haya corregido la fecha.
const siembraDicha = (s) => !!s && s.estado !== "cancelada" && /^\d{4}-\d{2}-\d{2}$/.test(s.fechaSiembra || "") && !naceDeLaRaya(s);
function temporadas(renglones, siembras = []) {
  const por = new Map();
  for (const r of renglones) if (!esAjo(r.cultivo) && r.tipo === "costo") { if (!por.has(r.cultivo)) por.set(r.cultivo, []); por.get(r.cultivo).push(r); }
  const t = new Map();
  for (const [c, rs] of por) {
    const inicios = new Map();
    for (const r of rs) if (ES_SIEMBRA.test(plano(r.actividad))) { const y = r.fecha.slice(0, 4); if (!inicios.has(y) || r.fecha < inicios.get(y)) inicios.set(y, r.fecha); }
    for (const s of siembras) if (siembraDicha(s) && nombreDelCultivo(s.cultivoNombre) === c) { const y = s.fechaSiembra.slice(0, 4); if (!inicios.has(y) || s.fechaSiembra < inicios.get(y)) inicios.set(y, s.fechaSiembra); }
    if (inicios.size) {
      const lista = [...inicios.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([y, inicio]) => ({ clave: `${c}|${y}`, nombre: `${c} ${y}`, inicio, anio: y, porSiembra: true }));
      t.set(c, lista);
    } else {
      const f = [...new Set(rs.filter(r => r.como !== "preparación de tierras").map(r => r.fecha))].sort(), lista = [];
      if (!f.length) continue;
      let ini = f[0], prev = f[0];
      for (const x of f.slice(1)) { if (dias(prev, x) > SEPARACION_DIAS) { lista.push({ desde: ini, hasta: prev }); ini = x; } prev = x; }
      lista.push({ desde: ini, hasta: prev });
      // La primera siembra o plantación de ese tramo: antes de eso, en los primeros meses del año, se está terminando la
      // temporada ANTERIOR (quitar hilo y estacas en enero es de los tomates del año pasado).
      const trabajo = rs.filter(r => !esCosechaR(r) && ES_SIEMBRA.test(plano(r.actividad))).map(r => r.fecha).sort();   // la temporada nueva empieza al sembrar o plantar
      t.set(c, lista.map(x => ({ ...x, inicio: x.desde, clave: `${c}|${x.desde}`, nombre: nombreDeTemporada(c, x.desde, x.hasta), primerTrabajo: trabajo.find(f => f >= x.desde && f <= x.hasta) || null })));
    }
  }
  // LO VENDIDO DE UN CULTIVO QUE NO TIENE NI UN COSTO REGISTRADO también es de su ciclo: la salida dice qué se vendió (23 dic: caía en
  // «sin cultivo dicho: nadie escribió de qué era»). De enero a abril es lo que quedó del año pasado, como en los demás.
  for (const r of renglones) if (!esAjo(r.cultivo) && r.tipo === "ingreso" && !por.has(r.cultivo) && r.fecha) {
    const y = String(Number(r.fecha.slice(0, 4)) - (Number(r.fecha.slice(5, 7)) <= 4 ? 1 : 0)), l = t.get(r.cultivo) || [];
    if (!l.some(x => x.anio === y)) t.set(r.cultivo, [...l, { clave: `${r.cultivo}|${y}`, nombre: `${r.cultivo} ${y}`, inicio: `${y}-05-01`, anio: y, porSiembra: true }].sort((a, b) => a.anio.localeCompare(b.anio)));
  }
  return t;
}
// La temporada de un renglón. `finCosecha` (de la primera pasada) dice cuándo acabó la cosecha de cada temporada.
function temporadaDe(lista = [], r, finCosecha = new Map()) {
  if (!lista.length) return null;
  if (!lista[0].porSiembra) {   // sin siembras: por fechas, como antes
    const dentro = lista.find(t => r.fecha >= t.desde && r.fecha <= t.hasta);
    if (dentro && esCosechaR(r) && Number(r.fecha.slice(5, 7)) <= 4 && (!dentro.primerTrabajo || r.fecha < dentro.primerTrabajo)) {
      const y = String(Number(r.fecha.slice(0, 4)) - 1), c = dentro.clave.split("|")[0];
      return { clave: `${c}|${y}`, nombre: `${c} ${y}`, inicio: `${y}-01-01`, desde: `${y}-01-01`, hasta: `${y}-12-31`, anterior: true };
    }
    if (dentro) return dentro;
    if (!esCosechaR(r) && (r.como === "preparación de tierras" || r.momento === "preparacion")) { const viene = lista.find(t => t.desde > r.fecha); if (viene) return viene; }
    return [...lista].reverse().find(t => t.desde <= r.fecha) || lista[0];
  }
  const antes = [...lista].reverse().find(t => t.inicio <= r.fecha), despues = lista.find(t => t.inicio > r.fecha);
  if (esCosechaR(r)) {
    if (antes) return antes;
    const y = String(Number(lista[0].anio) - 1), c = lista[0].clave.split("|")[0];
    return { clave: `${c}|${y}`, nombre: `${c} ${y}`, inicio: `${y}-01-01`, anio: y, porSiembra: true, anterior: true };
  }
  if (r.momento === "preparacion" || r.como === "preparación de tierras") return despues || antes;
  if (!antes) return despues;
  const fin = finCosecha.get(antes.clave);
  return fin && r.fecha > fin && despues ? despues : antes;
}

// EL RESULTADO POR CICLO. `mes` («2026-07») sólo cuenta lo de ese mes, con los ciclos de siempre.
// CADA RENGLÓN CON SU CICLO: lo que usa la tarjeta de ciclos y el diseñador de reportes (src/disenador.js). Un renglón que
// se reparte entre dos cultivos sale en dos partes que suman exacto. `ciclo` = null es «sin cultivo».
export function renglonesConCiclo(registros = [], { siembras = [] } = {}) {
  const partidos = [], dichos = dichosPorParcela(registros);
  for (const x of registros) {
    const partes = cultivosDe(x, siembras, dichos);
    if (!partes.length) { partidos.push({ ...x, cultivo: "", monto: x.monto, como: "sin cultivo" }); continue; }
    const pesos = partes.map(p => p.parte), que = Object.fromEntries(Object.entries(x.que || {}).map(([k, v]) => [k, partes.length === 1 ? [v] : repartirDinero(v, pesos)]));
    // Si lo que lo compone suma el total, cada parte es la suma de lo suyo: así el centavo que sobra no deja una parte sin cuadrar.
    const exacto = partes.length > 1 && x.que && sumarDinero(...Object.values(x.que).map(v => Number(v) || 0)) === x.monto;
    const montos = partes.length === 1 ? [x.monto] : exacto ? pesos.map((_, i) => sumarDinero(...Object.values(que).map(v => v[i]))) : repartirDinero(x.monto, pesos);
    partes.forEach((p, i) => { const mm = p.como === "preparación de tierras" || !x.fuente ? { momento: p.momento, por: x.momento?.por } : momentoDe(x.fuente, p.cultivo);
      const reparte = partes.length > 1 ? { jornadas: Math.round((x.jornadas || 0) * p.parte * 100) / 100, insumos: (x.insumos || []).map(z => ({ ...z, cantidad: Math.round(z.cantidad * p.parte * 1000) / 1000, costo: z.costo == null ? null : repartirDinero(z.costo, pesos)[i] })) } : {};
      partidos.push({ ...x, ...reparte, porDecir: mm.por === "por_decir", cultivo: p.cultivo, como: p.como, monto: montos[i], momento: mm.momento, partes: partes.length,
      que: partes.length === 1 ? x.que : Object.fromEntries(Object.entries(que).map(([k, v]) => [k, v[i]])) }); });
  }
  const temps = temporadas(partidos.filter(r => r.cultivo), siembras);
  const finCosecha = new Map();
  for (const r of partidos) if (r.cultivo && !esAjo(r.cultivo) && esCosechaR(r)) { const t = temporadaDe(temps.get(r.cultivo), r); if (t && (!finCosecha.has(t.clave) || r.fecha > finCosecha.get(t.clave))) finCosecha.set(t.clave, r.fecha); }
  return partidos.map(r => {
    let c = null;
    if (esAjo(r.cultivo)) { const k = cicloDelAjo(r.fecha, r.tipo === "ingreso" ? "postcosecha" : r.momento || "cultivo"); if (k) c = { clave: `Ajo|${k.fin}`, nombre: k.nombre, desde: k.desde, hasta: k.hasta, orden: String(k.fin) }; }
    else if (r.cultivo) { const t = temporadaDe(temps.get(r.cultivo), r, finCosecha); if (t) c = { clave: t.clave, nombre: t.nombre, desde: t.inicio, hasta: t.hasta || "", orden: t.inicio }; }
    return { ...r, ciclo: c };
  });
}

export function ciclosDelRancho(registros = [], { siembras = [], mes = null, renglones = null } = {}) {
  const ciclos = new Map(), sinCultivo = { costo: 0, ingresos: 0, deLaBodega: 0, n: 0, enBodega: 0, general: 0, sinLugar: 0, conParcela: 0, apartados: {} };
  let costo = 0, ingresos = 0;
  for (const r of renglones || renglonesConCiclo(registros, { siembras })) {
    if (mes && String(r.fecha).slice(0, 7) !== mes) continue;
    const campo = r.tipo === "ingreso" ? "ingresos" : "costo";
    if (campo === "costo") costo = sumarDinero(costo, r.monto); else ingresos = sumarDinero(ingresos, r.monto);
    const c = r.ciclo;
    if (!c) {
      sinCultivo[campo] = sumarDinero(sinCultivo[campo], r.monto); sinCultivo.n++;
      if (campo === "costo") { const k = r.general ? "general" : r.parcelaId ? "conParcela" : r.enBodega ? "enBodega" : "sinLugar"; sinCultivo[k] = sumarDinero(sinCultivo[k], r.monto); }
      if (campo === "ingresos" && String(r.id).startsWith("bodega-")) sinCultivo.deLaBodega = sumarDinero(sinCultivo.deLaBodega, r.monto);
      const ap = apartadoDe(r); sinCultivo.apartados[ap] = sumarDinero(sinCultivo.apartados[ap] || 0, r.monto);
      continue;
    }
    if (!ciclos.has(c.clave)) ciclos.set(c.clave, { ...c, cultivo: r.cultivo, costo: 0, ingresos: 0, momentos: Object.fromEntries(Object.keys(MOMENTOS).map(k => [k, 0])),
      manoDeObra: 0, insumos: 0, maquinaria: 0, otros: 0, enBodega: 0, sinLugar: 0, deRaya: 0, preparacionDeTierras: 0, parcelas: new Map(), porDecir: new Map(), n: 0, primero: r.fecha, ultimo: r.fecha });
    const y = ciclos.get(c.clave); y.n++;
    y[campo] = sumarDinero(y[campo], r.monto);
    if (r.fecha < y.primero) y.primero = r.fecha; if (r.fecha > y.ultimo) y.ultimo = r.fecha;
    if (r.parcelaId) { const p = y.parcelas.get(r.parcelaId) || { parcelaId: r.parcelaId, costo: 0, ingresos: 0 }; p[campo] = sumarDinero(p[campo], r.monto); y.parcelas.set(r.parcelaId, p); }
    if (campo === "costo") {
      const mm = MOMENTOS[r.momento] ? r.momento : "cultivo"; y.momentos[mm] = sumarDinero(y.momentos[mm], r.monto);
      for (const k of ["manoDeObra", "insumos", "maquinaria", "otros"]) if (r.que?.[k]) y[k] = sumarDinero(y[k], r.que[k]);
      if (r.enBodega) y.enBodega = sumarDinero(y.enBodega, r.monto); else if (!r.parcelaId) y.sinLugar = sumarDinero(y.sinLugar, r.monto);
      if (r.deRaya) y.deRaya = sumarDinero(y.deRaya, r.monto);
      if (r.como === "preparación de tierras") y.preparacionDeTierras = sumarDinero(y.preparacionDeTierras, r.monto);
      if (r.porDecir && esAjo(r.cultivo) && r.como !== "preparación de tierras") { const k = r.actividad || "(sin nombre)"; y.porDecir.set(k, sumarDinero(y.porDecir.get(k) || 0, r.monto)); }
    }
  }
  const lista = [...ciclos.values()].map(y => ({ ...y, utilidad: sumarDinero(y.ingresos, -y.costo), parcelas: [...y.parcelas.values()].sort((a, b) => b.costo - a.costo),
    porDecir: [...y.porDecir.entries()].map(([actividad, monto]) => ({ actividad, monto })).sort((a, b) => b.monto - a.monto) }))
    .sort((a, b) => a.cultivo.localeCompare(b.cultivo, "es") || b.orden.localeCompare(a.orden));
  const suma = (k) => sumarDinero(...lista.map(y => y[k]), sinCultivo[k]);
  return { ciclos: lista, sinCultivo, costo, ingresos, utilidad: sumarDinero(ingresos, -costo), cuadra: suma("costo") === costo && suma("ingresos") === ingresos };
}

// CADA PARCELA CON SUS CICLOS (Reportes → Por parcela), del más nuevo al más viejo, con qué se hizo en cada uno y lo que nadie ha
// dicho de qué cultivo es. Suma exacto lo de la parcela. Antes esa pantalla repartía por las fechas de la siembra y un chile
// trabajado mientras había una siembra de tomatillo salía como tomatillo; y la parcela sin siembra salía sin nada (23 dic).
export function porParcelaYCiclo(renglones = []) {
  const P = new Map(), extiende = (x, f) => { if (!x.desde || f < x.desde) x.desde = f; if (!x.hasta || f > x.hasta) x.hasta = f; };
  for (const r of renglones) {
    if (!r.parcelaId) continue;
    let p = P.get(r.parcelaId); if (!p) { p = { parcelaId: r.parcelaId, costo: 0, ingresos: 0, ciclos: new Map(), sin: { costo: 0, ingresos: 0, n: 0, desde: "", hasta: "" } }; P.set(r.parcelaId, p); }
    const campo = r.tipo === "ingreso" ? "ingresos" : "costo"; p[campo] = sumarDinero(p[campo], r.monto);
    if (!r.ciclo) { p.sin[campo] = sumarDinero(p.sin[campo], r.monto); p.sin.n++; extiende(p.sin, r.fecha); continue; }
    let c = p.ciclos.get(r.ciclo.clave); if (!c) { c = { clave: r.ciclo.clave, nombre: r.ciclo.nombre, cultivo: r.cultivo, orden: r.ciclo.orden || "", costo: 0, ingresos: 0, n: 0, desde: "", hasta: "", actividades: new Map() }; p.ciclos.set(r.ciclo.clave, c); }
    c[campo] = sumarDinero(c[campo], r.monto); c.n++; extiende(c, r.fecha);
    if (campo === "costo") { const k = r.actividad || "Trabajo"; c.actividades.set(k, sumarDinero(c.actividades.get(k) || 0, r.monto)); }
  }
  for (const p of P.values()) p.ciclos = [...p.ciclos.values()].map(c => ({ ...c, resultado: sumarDinero(c.ingresos, -c.costo), actividades: [...c.actividades].map(([actividad, costo]) => ({ actividad, costo })).sort((x, y) => y.costo - x.costo) })).sort((x, y) => y.hasta.localeCompare(x.hasta) || y.costo - x.costo);
  return P;
}

// EL CULTIVO QUE DICE CADA RENGLÓN (el que escribió la raya, o el de su registro), por su identificador; el que no dice, no sale.
// Lo usa el reporte de UNA siembra: lo que dice ser de otro cultivo no es suyo aunque caiga en sus fechas. Se arma una vez por
// lista: con miles de renglones, hacerlo por cada siembra tardaba.
const DICHOS = new WeakMap();
export function cultivosDichos(actividades, traerCatalogo = () => new Map()) {
  if (!actividades || typeof actividades !== "object") return new Map();
  let m = DICHOS.get(actividades); if (m) return m;
  m = new Map(); const catalogo = traerCatalogo();
  for (const a of actividades) {
    const c = (a?._deRaya?.delTexto?.forzado ? nombreDelCultivo(a.cultivo) : "") || (a?._deRaya?.cultivoEscrito ? cultivoEscrito(a._deRaya.cultivoEscrito, catalogo) : "") || nombreDelCultivo(a?.cultivo);
    if (c) m.set(a.id, c);
  }
  DICHOS.set(actividades, m); return m;
}

// Los ciclos de UNA parcela: lo que esa parcela llevó en cada uno.
export function ciclosDeParcela(resultado, parcelaId) {
  return (resultado?.ciclos || []).map(c => { const p = c.parcelas.find(x => x.parcelaId === parcelaId); return p ? { clave: c.clave, nombre: c.nombre, cultivo: c.cultivo, costo: p.costo, ingresos: p.ingresos, utilidad: sumarDinero(p.ingresos, -p.costo) } : null; }).filter(Boolean);
}
