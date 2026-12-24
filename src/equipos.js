// ════════════════════════════════════════════════════════════════════════
//  CADA MÁQUINA, SU CENTRO DE COSTO (Luis y Migue, 23 dic)
//
//  «Asignarles sus refacciones y la mano de obra de sus reparaciones, para decidir: si algo se descompone mucho y
//  gastamos mucho en ese algo, o dura más tiempo descompuesto que funcionando, considerar mejor cambiarlo.»
//
//  Es una VISTA: no crea ningún costo. Junta lo que ya está registrado, cada peso una sola vez:
//    reparación   refacciones y aceites del almacén + taller y refacciones pagadas + el rato de quien la arregló
//                 (de la tabla del día) + los días de reparación escritos en la raya de antes («GO1 TRAC ALTO»)
//    uso          combustible + operador
//    fijo         seguro, tenencia, placas
//  Lo de la raya YA está en el costo del rancho como gasto general: aquí sólo se dice de qué máquina fue.
//
//  La descompostura es un hecho con su día; «ya quedó» es otro. De ahí salen los días parada. Lo que no se registró no se
//  supone: sin saber cuánto trabajó, no se dice que trabajó poco. Y la app NO decide cambiar una máquina: pone las señales
//  con su cuenta, y lo que falta para poder opinar.
// ════════════════════════════════════════════════════════════════════════
import { sumarDinero, sumarDias, nombreLlano, diaConNombre } from "./calculos.js";
import { nuevoEvento, vigentes } from "./eventos.js";
import { costoDeVehiculos, esCombustible, esReparacion } from "./vehiculos.js";

export const T_DESCOMPOSTURA = "descompostura", T_REPARADA = "maquina_reparada", T_MAQUINA_DE_RAYA = "maquina_de_raya";
export const TIPOS_DE_MAQUINA = { tractor: "Tractor", vehiculo: "Camioneta, carro o camión", cosechadora: "Trilladora o cosechadora", sembradora: "Sembradora", implemento: "Implemento (arado, rastra, manojeadora…)", remolque: "Remolque o traila", bomba: "Bomba, molino o motor", dron: "Dron", otro: "Otra cosa" };
export const EMOJI_DE_MAQUINA = { tractor: "🚜", vehiculo: "🚛", cosechadora: "🚜", sembradora: "🚜", implemento: "⚙️", remolque: "🚛", bomba: "⚙️", dron: "🚁", otro: "🔧" };
const limpio = (t) => String(t || "").trim().replace(/\s+/g, " ");
const esDia = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || "");
const diasDe = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 86400000);

// UN GASTO QUE FUE PARA UNA MÁQUINA (23 dic): el balero que llegó como factura en Papeles, como compra «sin decir qué fue»
// en el inicio o en Finanzas. Queda en la cuenta de ESA máquina, igual que si se hubiera capturado así desde el principio:
// el diésel como combustible, lo demás como refacciones. Ya no es de una parcela ni entra al almacén.
export function gastoDeMaquina(egreso, maquina) {
  if (!egreso) return { ok: false, dice: "Falta decir cuál gasto." };
  if (!maquina?.id) return { ok: false, dice: "Falta decir de qué máquina o vehículo." };
  if (egreso.entradaInvId || egreso.solicitudId || egreso.destinoInsumo === "inventario") return { ok: false, dice: "Eso ya entró al almacén: se le carga a la máquina cuando se le entregue (Entregas del almacén)." };
  const { destinoInsumo: _d, ...resto } = egreso, combustible = esCombustible(egreso.categoria, `${egreso.concepto || ""}`);
  return { ok: true, egreso: { ...resto, vehiculoId: maquina.id, parcelaId: null, categoria: combustible ? "combustible" : "refacciones" }, dice: `${egreso.concepto || "Ese gasto"} quedó en la cuenta de ${maquina.nombre}${combustible ? " como combustible" : " como refacciones"}.` };
}

// LO DICHO DE UNA MÁQUINA en una frase cualquiera («se descompuso el tractor azul», «compré un balero para la sembradora»).
// Se busca por el nombre con que está dada de alta. Con todas sus palabras, es ésa (la de nombre más largo, si dos caben);
// con la primera («el tractor») y sin otra que empate, también. Si puede ser más de una, no se adivina: null, y lo dicho se
// guarda como siempre.
const SIN_PESO = new Set(["de", "del", "la", "el", "los", "las", "con", "sin", "y", "para", "no", "num", "numero"]);
const llano = (t) => nombreLlano(t).toLowerCase(), palabras = (t) => llano(t).split(/[^a-z0-9]+/).filter(Boolean);
export function maquinaNombrada(frase, maquinaria = []) {
  const dichas = new Set(palabras(frase)); if (!dichas.size) return null;
  const l = (maquinaria || []).filter(m => m?.nombre).map(m => { const p = palabras(m.nombre).filter(x => !SIN_PESO.has(x)), si = p.filter(x => dichas.has(x)); return { m, n: si.length, todas: p.length > 0 && si.length === p.length, primera: dichas.has(p[0]) }; });
  const mejor = (c) => { const x = l.filter(c).sort((a, b) => b.n - a.n); return x.length && (x.length === 1 || x[0].n > x[1].n) ? x[0].m : null; };
  return l.some(x => x.todas) ? mejor(x => x.todas) : mejor(x => x.primera);
}
export const seDescompuso = (frase) => /descompus|no prende|no arranca|no jala|se poncho|se rompio|se quebro|se atasco|\bfallo\b|\bfalla\b|\btrono\b/.test(llano(frase));
// Parada: no se puede usar. Una ponchada o una falla sin decir que se paró se anota, pero no cuenta días parada.
const quedoParada = (frase) => /descompus|no prende|no arranca|no jala|se quebro|\btrono\b|\bparad[ao]\b/.test(llano(frase));

// ── La descompostura y su arreglo ───────────────────────────────────────────
export function descomposturasDe(eventos = [], maquinaId = null) {
  const v = vigentes(eventos), fin = new Map();
  for (const e of v) if (e.tipo === T_REPARADA) fin.set(e.datos.descomposturaId, e);
  return v.filter(e => e.tipo === T_DESCOMPOSTURA && (!maquinaId || e.datos.maquinaId === maquinaId))
    .map(e => { const f = fin.get(e.id) || null; return { id: e.id, evento: e, maquinaId: e.datos.maquinaId, falla: e.datos.falla, parada: e.datos.parada !== false, desde: e.fecha, hasta: f?.fecha || null, queSeHizo: f?.datos.queSeHizo || "", fin: f, quien: e.quien?.nombre || "" }; })
    .sort((a, b) => b.desde.localeCompare(a.desde) || b.id.localeCompare(a.id));
}
export const descomponerPorLoDicho = ({ frase, ...resto }) => descomponer({ ...resto, falla: frase, parada: quedoParada(frase) });
export function descomponer({ id = null, eventos = [], maquina, falla, parada = true, fecha, hoy, quien, cuando, azar }) {
  if (!maquina?.id) return { ok: false, dice: "Falta decir qué máquina." };
  if (!limpio(falla)) return { ok: false, dice: "Falta decir qué le pasó." };
  if (!esDia(fecha) || fecha > hoy) return { ok: false, dice: "El día en que se descompuso no puede ser después de hoy." };
  const abierta = descomposturasDe(eventos, maquina.id).find(d => !d.hasta && d.parada === !!parada);
  if (abierta) return { ok: false, dice: `«${maquina.nombre}» ya está ${abierta.parada ? "descompuesta" : "con una falla"} desde el ${diaConNombre(abierta.desde)} (${abierta.falla}). Si ya quedó, dilo primero.` };
  return { ok: true, evento: nuevoEvento({ ...(id ? { id } : {}), tipo: T_DESCOMPOSTURA, cuando, fecha, quien, azar, datos: { maquinaId: maquina.id, maquina: maquina.nombre, falla: limpio(falla), parada: !!parada } }) };
}
export function repararMaquina({ descompostura: d, fecha, queSeHizo = "", hoy, quien, cuando, azar }) {
  if (!d?.id) return { ok: false, dice: "Falta decir cuál descompostura." };
  if (d.hasta) return { ok: false, dice: `Ya estaba dicho que quedó el ${diaConNombre(d.hasta)}.` };
  if (!esDia(fecha) || fecha > hoy) return { ok: false, dice: "El día en que quedó no puede ser después de hoy." };
  if (fecha < d.desde) return { ok: false, dice: "No pudo quedar antes de descomponerse: revisa el día." };
  return { ok: true, evento: nuevoEvento({ tipo: T_REPARADA, cuando, fecha, quien, azar, datos: { descomposturaId: d.id, maquinaId: d.maquinaId, queSeHizo: limpio(queSeHizo) } }) };
}
// Los días que estuvo PARADA dentro de un periodo, sin contar dos veces un día con dos fallas. El día que quedó ya no cuenta,
// salvo que se haya descompuesto y arreglado el mismo día.
export function diasParada(lista, desde, hasta) {
  const s = new Set();
  for (const d of lista) {
    if (!d.parada) continue;
    const fin = d.hasta ? (d.hasta > d.desde ? sumarDias(d.hasta, -1) : d.hasta) : hasta;
    for (let f = d.desde < desde ? desde : d.desde; f <= fin && f <= hasta; f = sumarDias(f, 1)) s.add(f);
  }
  return s;
}

// ── De la raya de antes: qué máquina dice el texto ──────────────────────────
const plano = (t) => limpio(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const PALABRA = /TRACTOR|SUBURBAN|\bRAM\b|\bFORD\b|CHEVROLET|NISSAN|TOYOTA|CAMION|TROCA|\bCARROS?\b|\bMOTOS?\b|MOLINO|SEMBRADORA|MANOJEADORA|AFLOJADORA|SUBSUELO|CUCHILLA|TRAILA|ARADO|RASTRA|REMOLQUE|DESVARADORA|BANANA|TRILLADORA|COSECHADORA|FUMIGADORA|EMPACADORA|BORDEADORA|CULTIVADORA|\bBOMBA\b|\bPLANTA DE LUZ|GENERADOR/;
// «GO1 TRC ALTO CON CAVINA» → «Tractor alto con cabina». Regresa "" si el texto no habla de arreglar una máquina, y
// «?» si dice que se arregló maquinaria pero no cuál («GO1» solo, «MECANICO»).
export function maquinaDeTexto(texto) {
  let t = plano(texto).replace(/[.,;:]+/g, " ").replace(/\s+/g, " ").trim(); if (!t) return "";
  const go = /^G[O0]\s?1\b/.test(t) || /^G[O0]1/.test(t), arregla = /^(ARREGLA|REPARA|COMPONE|MANTENIMIENTO)/.test(t), para = /\bPARA (EL |LA |LOS |LAS )?(TR|DES|REMOL|SEMB|MANO|COSE|TRILL|CAM)/.test(t);
  if (/^MECANIC/.test(t)) return "?";
  if (!go && !arregla && !para) return "";
  t = para ? t.replace(/^.*\bPARA (EL |LA |LOS |LAS )?/, "") : t.replace(/^G[O0]\s?1\s*/, "").replace(/^(ARREGLA|REPARA|COMPONE|MANTENIMIENTO)[A-Z]*\s*/, "");
  t = t.replace(/^(AL?|DEL?|EL|LA|LOS|LAS) /, "").replace(/\b(TRACT?|TRCTOR|TRC|TRCT|TRATOR)\b/g, "TRACTOR").replace(/\bCAVINA\b|\bCAVIN\b|\bCABIN\b/g, "CABINA").replace(/\bSE[NM]BRADORAS?\b/g, "SEMBRADORA").replace(/\bMANA?O?[GJ]EDORAS?\b|\bMANOJEADORAS\b/g, "MANOJEADORA")
    .replace(/\bAFLOJADORAS\b/g, "AFLOJADORA").replace(/\bSU[RB] ?SUELO\b/g, "SUBSUELO").replace(/\bDESBARADORA\b/g, "DESVARADORA").replace(/\b(D|DE) AJOS?\b/g, "DE AJO").replace(/^AFLOJADORA DE AJO$/, "AFLOJADORA");
  if (/^ALTO\b/.test(t)) t = `TRACTOR ${t}`;
  if (/^TRACTOR\b/.test(t)) {
    t = t.replace(/ CON (CA?|K)$| CONK?$/, " CON CABINA").replace(/ SIN CA?$| SIN$/, " SIN CABINA").replace(/^TRACTOR (CON|SIN) CABINA ALTO$/, "TRACTOR ALTO $1 CABINA").replace(/^(TRACTOR \S+) CABINA$/, "$1 CON CABINA");
  }
  if (!t) return go ? "?" : "";
  if (!go && !PALABRA.test(t)) return "";       // «repara tarimas», «arregla tubería»: no es una máquina
  if (/TARIMA|TUBERIA|CINTILLA|CERCO/.test(t)) return "";
  return t.charAt(0) + t.slice(1).toLowerCase();
}
export const tipoDeNombre = (n) => { const t = plano(n); return /TRACTOR/.test(t) ? "tractor" : /SUBURBAN|\bRAM\b|FORD|CHEVROLET|NISSAN|TOYOTA|CAMION|TROCA|\bCARRO|\bMOTO/.test(t) ? "vehiculo" : /TRILLADORA|COSECHADORA/.test(t) ? "cosechadora" : /SEMBRADORA/.test(t) ? "sembradora" : /TRAILA|REMOLQUE/.test(t) ? "remolque" : /MOLINO|BOMBA|PLANTA DE LUZ|GENERADOR/.test(t) ? "bomba" : "implemento"; };
// A qué máquina se dijo que corresponde lo escrito: lo último que se dijo gana; si no, la que se llama igual.
export function ligasDeRaya(eventos = []) {
  const m = new Map();
  for (const e of vigentes(eventos).filter(e => e.tipo === T_MAQUINA_DE_RAYA).sort((a, b) => a.cuando.localeCompare(b.cuando) || a.id.localeCompare(b.id))) m.set(nombreLlano(e.datos.nombre), e.datos.maquinaId || null);
  return m;
}
export const ligarDeRaya = ({ nombre, maquinaId, quien, cuando, fecha, azar }) => nuevoEvento({ tipo: T_MAQUINA_DE_RAYA, cuando, fecha, quien, azar, datos: { nombre: limpio(nombre), maquinaId: maquinaId || null } });
// Los días de reparación escritos en la raya, cada uno con su máquina si ya se sabe.
export function reparacionesDeRaya({ actividades = [], eventos = [], maquinaria = [] }) {
  const ligas = ligasDeRaya(eventos), igual = new Map(maquinaria.map(m => [nombreLlano(m.nombre), m.id])), hay = new Set(maquinaria.map(m => m.id));
  const renglones = [], porNombre = new Map(); let sinDecir = { dias: 0, monto: 0 };
  for (const a of actividades) {
    const nombre = maquinaDeTexto(a._deRaya?.escrito); if (!nombre) continue;
    const monto = Number(a.costoMO) || 0;
    if (nombre === "?") { sinDecir = { dias: sinDecir.dias + 1, monto: sumarDinero(sinDecir.monto, monto) }; continue; }
    const k = nombreLlano(nombre), dicho = ligas.has(k), id = dicho ? ligas.get(k) : igual.get(k) || null, maquinaId = id && hay.has(id) ? id : null;
    renglones.push({ clase: "raya", fecha: a.fecha, quien: a.trabajadorNombre || "", que: `Reparación (raya): ${a._deRaya.escrito}`, monto, maquinaId, nombre });
    const x = porNombre.get(k) || { nombre, dias: 0, monto: 0, maquinaId, descartado: dicho && ligas.get(k) === null, primero: a.fecha, ultimo: a.fecha };
    x.dias++; x.monto = sumarDinero(x.monto, monto); if (a.fecha < x.primero) x.primero = a.fecha; if (a.fecha > x.ultimo) x.ultimo = a.fecha; porNombre.set(k, x);
  }
  return { renglones, nombres: [...porNombre.values()].sort((a, b) => b.monto - a.monto), sinDecir };
}

// ── La cuenta de cada máquina ───────────────────────────────────────────────
const ES_FIJO = /\bseguro\b|tenencia|refrendo|placas|verificaci[oó]n|engomado/i;
export const NOMBRE_DE_CLASE = { refacciones: "Refacciones, aceites y taller", manoReparacion: "Mano de obra de reparación", combustible: "Combustible", operador: "Operador", fijo: "Seguro, tenencia y placas", renta: "Renta" };
function claseDeRenglon(r, egreso) {
  if (r.clase === "raya") return "manoReparacion";
  if (r.clase === "operador") return esReparacion(r.que) && !r.beneficiaId ? "manoReparacion" : "operador";
  if (r.combustible || esCombustible(egreso?.categoria, r.que)) return "combustible";
  if (r.clase === "gasto" && ES_FIJO.test(r.que)) return "fijo";
  if (r.clase === "gasto" && egreso?.categoria === "maquinaria") return "renta";
  return "refacciones";
}
// El día de una persona en una máquina viene en pedazos (un corte cada uno): aquí se lee junto. La suma es la misma.
function unDiaUnRenglon(l) {
  const m = new Map(), salen = [];
  for (const r of l) {
    if (r.clase !== "operador") { salen.push(r); continue; }
    const k = [r.fecha, r.quien, r.que, r.beneficiaId || ""].join("|"), ya = m.get(k);
    if (ya) { ya.monto = sumarDinero(ya.monto, r.monto); ya.minutos = (ya.minutos || 0) + (r.minutos || 0); } else { const x = { ...r }; m.set(k, x); salen.push(x); }
  }
  return salen;
}
// Las VECES que se le metió mano: cada descompostura registrada, y lo reparado fuera de ellas juntando lo que quedó a tres
// días o menos (tres días seguidos en el mismo tractor es una reparación, no tres).
function vecesReparada(fechasReparacion, descomposturas, desde, hasta) {
  const enUna = (f) => descomposturas.some(d => f >= sumarDias(d.desde, -3) && f <= (d.hasta ? sumarDias(d.hasta, 3) : hasta));   // la refacción que se paga al otro día es del mismo arreglo
  let n = descomposturas.filter(d => d.desde <= hasta && (d.hasta || hasta) >= desde).length, ultima = null;
  for (const f of [...new Set(fechasReparacion)].filter(f => !enUna(f)).sort()) { if (!ultima || diasDe(ultima, f) > 3) n++; ultima = f; }
  return n;
}
export function cuentasDeMaquinas({ maquinaria = [], partes = [], consumos = [], egresos = [], viajes = [], actividades = [], eventos = [], raya = [], desde, hasta, pctRevisar = 50, vecesRevisar = 4 }) {
  const dentro = (f) => f >= desde && f <= hasta, eg = new Map(egresos.map(e => [e.id, e]));
  const costos = new Map(costoDeVehiculos({ vehiculos: maquinaria, partes, consumos, egresos, viajes, desde, hasta }).map(c => [c.vehiculoId, c]));
  const rr = reparacionesDeRaya({ actividades: raya, eventos, maquinaria });
  const inicioDe = (m, propios) => [m.desde, ...propios].filter(Boolean).sort()[0] || null;
  return maquinaria.map(m => {
    const c = costos.get(m.id), deRaya = rr.renglones.filter(r => r.maquinaId === m.id && dentro(r.fecha));
    const renglones = unDiaUnRenglon([...(c?.renglones || []), ...deRaya]).map(r => ({ ...r, tipo: claseDeRenglon(r, r.egresoId ? eg.get(r.egresoId) : null) })).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const por = Object.fromEntries(Object.keys(NOMBRE_DE_CLASE).map(k => [k, sumarDinero(...renglones.filter(r => r.tipo === k).map(r => Number(r.monto) || 0))]));
    const reparacion = sumarDinero(por.refacciones, por.manoReparacion), total = sumarDinero(...Object.values(por));
    const descomposturas = descomposturasDe(eventos, m.id), abierta = descomposturas.find(d => !d.hasta && d.parada) || descomposturas.find(d => !d.hasta) || null;
    // Cuándo trabajó: con operador, con su cuota en una actividad, o llevando gente.
    const trabajo = new Set([...renglones.filter(r => r.tipo === "operador").map(r => r.fecha), ...(c?.viajes || []).map(v => v.fecha), ...actividades.filter(a => a.maquinariaId === m.id && dentro(a.fecha)).map(a => a.fecha)]);
    const horas = Math.round((renglones.filter(r => r.tipo === "operador").reduce((s, r) => s + (r.minutos || 0), 0) / 60 + actividades.filter(a => a.maquinariaId === m.id && dentro(a.fecha)).reduce((s, a) => s + (Number(a.horas_maq) || 0), 0)) * 10) / 10;
    const parada = diasParada(descomposturas, desde, hasta);
    const primero = inicioDe({}, [...renglones.map(r => r.fecha), ...trabajo, ...descomposturas.filter(d => (d.hasta || hasta) >= desde).map(d => (d.desde < desde ? desde : d.desde))]);
    const veces = vecesReparada(renglones.filter(r => r.tipo === "manoReparacion" || r.tipo === "refacciones").map(r => r.fecha), descomposturas, desde, hasta);
    const vale = Number(m.valor_reposicion) || 0, pct = vale > 0 ? Math.round(reparacion / vale * 1000) / 10 : null;
    const x = { id: m.id, maquina: m, nombre: m.nombre, tipo: m.tipo, por, reparacion, uso: sumarDinero(por.combustible, por.operador), total, renglones, sinCosto: c?.sinCosto || 0, descomposturas, abierta, diasTrabajo: trabajo.size, ultimoTrabajo: [...trabajo].sort().at(-1) || null, horas, diasParada: parada.size, veces, primero, diasDeHistoria: primero ? diasDe(primero, hasta) + 1 : 0, vale, pct };
    return { ...x, ...opinionDe(x, { pctRevisar, vecesRevisar }) };
  }).sort((a, b) => (b.abierta?.parada ? 1 : 0) - (a.abierta?.parada ? 1 : 0) || b.senales.length - a.senales.length || b.reparacion - a.reparacion || a.nombre.localeCompare(b.nombre, "es"));
}
const pesos = (n) => "$" + Number(n).toLocaleString("es-MX", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const s = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// LAS SEÑALES, con su cuenta. No dicen «cámbiala»: dicen qué mirar. Y lo que falta para poder comparar.
function opinionDe(x, { pctRevisar, vecesRevisar }) {
  const senales = [], falta = [];
  if (x.pct != null && x.pct >= pctRevisar) senales.push(`En reparaciones lleva ${pesos(x.reparacion)}: ${x.pct}% de lo que cuesta reponerla (${pesos(x.vale)}).`);
  if (x.diasParada > 0 && x.diasTrabajo > 0 && x.diasParada > x.diasTrabajo) senales.push(`Más tiempo descompuesta que trabajando: ${s(x.diasParada, "día parada", "días parada")} contra ${s(x.diasTrabajo, "día", "días")} de trabajo registrado.`);
  if (x.veces >= vecesRevisar) senales.push(`Se le ha metido mano ${x.veces} veces.`);
  if (!x.total && !x.descomposturas.length && !x.diasTrabajo) falta.push("todavía no tiene nada registrado");
  else {
    if (!(x.vale > 0)) falta.push("cuánto costaría reponerla");
    if (!x.diasTrabajo) falta.push("los días que trabajó (se pintan en El día con esa máquina)");
    if (x.sinCosto > 0) falta.push(`el precio de ${s(x.sinCosto, "entrega", "entregas")} del almacén`);
    if (x.diasDeHistoria < 90) falta.push(`más historia: apenas ${s(x.diasDeHistoria, "día", "días")}`);
  }
  return { senales, falta, estado: x.abierta?.parada ? "parada" : x.abierta ? "con_falla" : "", revisar: senales.length > 0 };
}
export function totalesDeMaquinas(cuentas) {
  const S = (f) => sumarDinero(...cuentas.map(f));
  const siguen = cuentas.filter(c => c.maquina?.activo !== false);   // la que ya no tienen cuenta en lo gastado, no en lo que hay que atender
  return { reparacion: S(c => c.reparacion), uso: S(c => c.uso), total: S(c => c.total), paradas: siguen.filter(c => c.estado === "parada").length, revisar: siguen.filter(c => c.revisar).length };
}
// La hoja para imprimir o mandar (mismo formato de los demás reportes).
export function hojaDeMaquinas(cuentas, { periodo, sinDecir = null } = {}) {
  const $ = (n) => ({ dinero: n }), t = totalesDeMaquinas(cuentas), con = cuentas.filter(c => c.total || c.descomposturas.length || c.diasTrabajo);
  const secciones = [{ titulo: "Lo que costó cada una", tabla: { columnas: [{ t: "Máquina" }, { t: "Refacciones y taller", num: true }, { t: "Mano de obra de reparación", num: true }, { t: "Total en reparación", num: true }, { t: "Combustible y operador", num: true }, { t: "Todo", num: true }],
    filas: con.map(c => [c.nombre, $(c.por.refacciones), $(c.por.manoReparacion), $(c.reparacion), $(c.uso), $(c.total)]),
    total: ["Total", $(sumarDinero(...con.map(c => c.por.refacciones))), $(sumarDinero(...con.map(c => c.por.manoReparacion))), $(t.reparacion), $(t.uso), $(t.total)] } },
  { titulo: "Qué tanto falla", tabla: { columnas: [{ t: "Máquina" }, { t: "Veces reparada", num: true }, { t: "Días parada", num: true }, { t: "Días trabajados", num: true }, { t: "Cuesta reponerla", num: true }, { t: "Reparación contra reponerla", num: true }],
    filas: con.map(c => [c.nombre, c.veces || "—", c.diasParada || "—", c.diasTrabajo || "sin registro", c.vale ? $(c.vale) : "falta", c.pct == null ? "—" : `${c.pct}%`]) } }];
  const rev = con.filter(c => c.revisar && c.maquina?.activo !== false);
  if (rev.length) secciones.push({ titulo: "Las que conviene revisar", notas: rev.map(c => `${c.nombre}: ${c.senales.join(" ")}${c.falta.length ? ` Falta: ${c.falta.join("; ")}.` : ""}`) });
  return { titulo: "Maquinaria y vehículos", periodo, secciones, notas: [
    "Reparación: refacciones, aceites y taller, más la mano de obra de quien la arregló. Los días de reparación de la raya de antes ya están en el costo del rancho como gasto general: aquí sólo se dice de qué máquina fueron.",
    ...(sinDecir?.dias ? [`En la raya hay ${sinDecir.dias} días de mecánico o reparación (${pesos(sinDecir.monto)}) que no dicen qué máquina: no están en ninguna.`] : []),
    "Las señales no deciden por nadie: dicen qué vale la pena mirar."] };
}
