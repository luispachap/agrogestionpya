// METER TODO DE UN TOQUE (Luis, 10 dic: «lo de las propuestas se me hace una aberración… mete todo tú, que al cabo sí
// entendiste»). Lo que antes se contestaba clave por clave, lugar por lugar y persona por persona en «De la raya al costo»,
// aquí sale junto con lo que la app ya sabe, y se guarda cuando UNA persona toca el botón:
//   · las claves de actividad, como las dice el catálogo de la propia hoja (A16 = Regar…), si todavía no se dijeron;
//   · cada lugar a su parcela (RA4 = Rancho 4, DEJ3 = Don José 3, NA1 = Naranjo 1…) o, sin número («CARRETERA»), a «una de»
//     las que se llaman así: cada día va a la que tenía ese cultivo;
//   · cada persona a quien del catálogo se llama así (uno solo) o, si no hay, de alta como que ya no trabaja (sin PIN ni sueldo);
//   · los ciclos que se ven en la raya cuyo cultivo es UNO solo del catálogo (Chile con dos chiles no se escoge).
// Lo que no se puede proponer se queda por decir, con su nombre. Todo es evento o registro de siempre: se corrige después.
import { sumarDinero, fmt } from "./calculos.js";
import { catalogoDeClaves, aprenderClave, ligarParcela, canonica, ligasDeParcelas, referenciasDeClaves } from "./claves.js";
import { ciclosDeLaRaya, lugarDe, llaveDeNombre, personasDeRayaLigadas, ligarPersonaDeRaya, altaDeQuienYaNoTrabaja, quienPodriaSer } from "./costoRaya.js";
import { siembraDeRaya, mismoCiclo, juntarTramos, cabeEnOtro } from "./siembras.js";
import { salidasDe } from "./salidas.js";
import { BODEGA_GENERAL, nombreDeBodega, queGeneralEs } from "./cuadrillas.js";

const plano = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const partes = (t) => { const x = plano(t); return { letras: x.replace(/\d+/g, ""), num: (x.match(/\d+/) || [""])[0] }; };
const dentro = (corta, larga) => { if (!corta || !larga || corta[0] !== larga[0]) return false; let i = 0; for (const ch of larga) if (ch === corta[i]) i++; return i === corta.length; };

// Los lugares que salen en la raya (sin bodega ni general), con lo que se escribió ahí.
export function lugaresDeLaRaya(historico = [], catalogo = new Map()) {
  const m = new Map();
  for (const h of historico) {
    if (h.clase !== "raya" || !h.fecha) continue;
    const l = lugarDe(h); if (!l || l === "BOD" || l === "GEN") continue;
    const k = canonica(l, catalogo), x = m.get(k) || { clave: k, dias: 0 }; x.dias++; m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.dias - a.dias);
}

// La parcela que PROBABLEMENTE es (o «grupo:id,id» para un lugar sin número). Vacío = no se sabe.
export function propuestaDeLugar(clave, { ranchos = [], parcelas = [], catalogo = new Map() } = {}) {
  const r = ranchos.find(x => plano(x.clave) === plano(clave)) || ranchos.find(x => plano(x.clave) === plano(clave).replace(/^RA(5\d)$/, "R$1"));
  const deR = r ? parcelas.filter(p => p.ranchoId === r.id) : [];
  if (deR.length === 1) return deR[0].id;
  const mismo = r ? parcelas.filter(p => plano(p.nombre) === plano(r.nombre)) : []; if (mismo.length === 1) return mismo[0].id;
  const sig = catalogo.get(clave)?.significado, porNombre = parcelas.filter(p => (sig && plano(p.nombre) === plano(sig)) || plano(p.nombre) === plano(clave));
  if (porNombre.length === 1) return porNombre[0].id;
  const { letras, num } = partes(clave);
  if (num) {
    const r2 = ranchos.filter(x => x.clave && partes(x.clave).num === num && dentro(partes(x.clave).letras, letras));
    const p2 = r2.length === 1 ? parcelas.filter(p => plano(p.nombre) === plano(r2[0].nombre) || p.ranchoId === r2[0].id) : [];
    if (p2.length === 1) return p2[0].id;
    const p3 = parcelas.filter(p => { const n = partes(p.nombre); return n.num === num && dentro(letras, n.letras); });
    if (p3.length === 1) return p3[0].id;
    // RA50, RA51, RA53: «El 50», «El 51», «El 53».
    const p4 = parcelas.filter(p => { const n = partes(p.nombre); return n.num === num && n.letras === "EL"; });
    if (p4.length === 1 && /^R/.test(letras)) return p4[0].id;
    // Escrita con otra vocal (Luis: DEJ3 es DJ3 = Don José 3): se comparan sólo las consonantes.
    const cons = (x) => x.replace(/[AEIOU]/g, "");
    const p5 = parcelas.filter(p => { const n = partes(p.nombre); return n.num === num && dentro(cons(letras), cons(n.letras)); });
    if (p5.length === 1) return p5[0].id;
    return "";
  }
  if (letras.length < 3) return "";
  const grupo = parcelas.filter(p => { const n = partes(p.nombre); return n.num && n.letras === letras; }).sort((a, b) => Number(partes(a.nombre).num) - Number(partes(b.nombre).num));
  return grupo.length >= 2 ? `grupo:${grupo.map(p => p.id).join(",")}` : "";
}

// Las personas de la raya: nombre escrito, semanas, lo pagado y de cuándo a cuándo.
export function personasDeLaRaya(historico = []) {
  const m = new Map();
  for (const p of historico) {
    if (p.clase !== "raya_pago") continue;
    const k = llaveDeNombre(p.contraparte); if (!k) continue;
    const x = m.get(k) || { nombre: k, escrito: p.contraparte, semanas: 0, total: 0, desde: p.semana?.desde || p.fecha, hasta: p.semana?.hasta || p.fecha };
    x.semanas++; x.total = sumarDinero(x.total, p.monto || 0);
    const d = p.semana?.desde || p.fecha, h = p.semana?.hasta || p.fecha; if (d && d < x.desde) x.desde = d; if (h && h > x.hasta) x.hasta = h;
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

// El cultivo del catálogo de la app para un cultivo de la raya: igual de nombre, el único que empieza así, o el jitomate
// (en el rancho es el tomate rojo). Si hay varios (Chile de árbol y Chile mirasol) no se escoge.
export function cultivoDelCatalogo(nombre, cultivos = []) {
  const n = plano(nombre); if (!n) return null;
  const igual = cultivos.filter(c => plano(c.nombre) === n); if (igual.length === 1) return igual[0];
  if (n === "JITOMATE") { const t = cultivos.filter(c => plano(c.nombre) === "TOMATEROJO"); if (t.length === 1) return t[0]; }
  const empiezan = cultivos.filter(c => plano(c.nombre).startsWith(n)); return empiezan.length === 1 ? empiezan[0] : null;
}

// «Chile» a secas, con dos chiles en el catálogo: no se escoge por la persona... salvo que ya esté dicho en otro lado: lo que salió por
// la báscula de ESA parcela ese año dice cuál era (23 dic: el chile, lo más grande del año, estaba en Finanzas y no en el Calendario,
// ni en Parcelas, ni en el reporte de variedades). `opciones` son los que podrían ser, para que la persona diga cuál.
export const cultivosPosibles = (nombre, cultivos = []) => { const n = plano(nombre); return n ? cultivos.filter(c => plano(c.nombre).startsWith(n)) : []; };
export function cultivoDelCiclo(c, { cultivos = [], salidas = [] } = {}) {
  const directo = cultivoDelCatalogo(c.cultivo, cultivos); if (directo) return directo;
  const pueden = cultivosPosibles(c.cultivo, cultivos), anio = String(c.hasta || c.desde || "").slice(0, 4);
  const salieron = pueden.filter(x => salidas.some(s => s.parcelaId && s.parcelaId === c.parcelaId && String(s.fecha || "").slice(0, 4) === anio && plano(s.cultivo) === plano(x.nombre)));
  return salieron.length === 1 ? salieron[0] : null;
}

// Los cultivos que trae la raya y el Calendario no tiene, listos para darse de alta. Los usan «Meter todo» y el propio Calendario.
export function ciclosQueFaltan(ciclos = [], { cultivos = [], siembras = [], salidas = [], quien = null, fecha } = {}) {
  const juntos = juntarTramos(ciclos), faltan = [], noSe = [];
  for (const c of juntos) {
    if (!c.parcelaId || cabeEnOtro(c, juntos)) continue;
    const cu = cultivoDelCiclo(c, { cultivos, salidas });
    if (!cu) { noSe.push(`${c.cultivo} en ${c.lugar}`); continue; }
    if ([...siembras, ...faltan].some(x => !x.cancelado && x.estado !== "cancelada" && x.parcelaId === c.parcelaId && mismoCiclo(x, c, cu.id))) continue;
    faltan.push(siembraDeRaya(c, cu, { quien, hoy: fecha }));
  }
  return { faltan, noSe };
}
// Las mismas, por cultivo y con sus parcelas: para la pantalla que lee el Calendario y, sin decirlo, parecía completa (Variedades).
export function fueraDelCalendario(data, fecha) {
  const m = new Map(), nombre = new Map((data?.parcelas || []).map(p => [p.id, p.nombre]));
  for (const s of ciclosQueFaltan(data?.costoRaya?.ciclos, { cultivos: data?.cultivos || [], siembras: data?.siembras || [], salidas: salidasDe(data?.eventos || []), fecha }).faltan) {
    const l = m.get(s.cultivoNombre) || [], p = nombre.get(s.parcelaId); if (p && !l.includes(p)) l.push(p); m.set(s.cultivoNombre, l);
  }
  return [...m].map(([cultivo, parcelas]) => ({ cultivo, parcelas }));
}

// TODO lo que se hará, sin guardar nada: para enseñarlo antes y para hacerlo.
export function acomodoDeLaRaya({ historico = [], eventos = [], parcelas = [], ranchos = [], trabajadores = [], cultivos = [], siembras = [], quien, cuando = new Date().toISOString(), fecha, unico }) {
  const nuevos = [], altas = [], ciclosNuevos = [], noSe = { lugares: [], ciclos: [], personas: [] };
  let t = Date.parse(cuando) || Date.now();
  const s = () => ({ quien, cuando: new Date(t++).toISOString(), fecha });
  const evs = [...eventos], cat = () => catalogoDeClaves(evs), pon = (e) => { evs.push(e); nuevos.push(e); };
  // 1) Las claves de actividad que dice la propia hoja.
  const refs = referenciasDeClaves(historico);
  let claves = 0;
  for (const [clave, lista] of refs) {
    const r = lista.find(x => x.clase === "actividad" && !x.aliasDe && !x.sinCodigo); if (!r || cat().get(clave)) continue;
    const x = aprenderClave({ catalogo: cat(), clave, clase: "actividad", significado: r.significado, deReferencia: { clave, documento: r.fuentes?.[0]?.documento || "" }, ...s() });
    if (x.ok) { pon(x.evento); claves++; }
  }
  // 2) Cada lugar a su parcela.
  let lugares = 0;
  const yaLigadas = ligasDeParcelas(evs);
  for (const l of lugaresDeLaRaya(historico, cat())) {
    if (yaLigadas.has(l.clave)) continue;
    const valor = propuestaDeLugar(l.clave, { ranchos, parcelas, catalogo: cat() });
    if (!valor) { noSe.lugares.push(l.clave); continue; }
    const grupo = valor.startsWith("grupo:"), ids = grupo ? valor.slice(6).split(",") : [valor], nombres = ids.map(id => parcelas.find(p => p.id === id)?.nombre).filter(Boolean);
    const previo = cat().get(l.clave);
    if (!previo || (previo.clase !== "ubicacion" && previo.clase !== "general")) {
      const x = aprenderClave({ catalogo: cat(), clave: l.clave, clase: "ubicacion", significado: grupo ? `Una de: ${nombres.join(", ")}` : nombres[0], ...s() });
      if (!x.ok) { noSe.lugares.push(l.clave); continue; } pon(x.evento);
    }
    const y = ligarParcela({ catalogo: cat(), clave: l.clave, tipo: grupo ? "grupo" : "parcela", ...(grupo ? { parcelaIds: ids } : { parcelaId: ids[0] }), parcelas, ...s() });
    if (y.ok) { pon(y.evento); lugares++; } else noSe.lugares.push(l.clave);
  }
  // 3) Las personas.
  // A quien del catálogo se parecen DOS o más nombres distintos («Rafa» con tres Rafas) no se le liga ninguno: no se
  // escoge. Quien no se parece a nadie y salió en las últimas ocho semanas de la raya probablemente sigue trabajando (con
  // otro nombre en la app): no se da de alta como baja, se queda por decir.
  const ligadas = personasDeRayaLigadas(evs), gente = personasDeLaRaya(historico).filter(p => !ligadas.has(p.nombre));
  const idDe = (x) => (x && typeof x === "object" ? x.id : x);
  const candidato = new Map(gente.map(p => { const pr = quienPodriaSer(p.escrito, trabajadores); return [p.nombre, pr.length === 1 ? idDe(pr[0]) : null]; }));
  const veces = {}; for (const id of candidato.values()) if (id) veces[id] = (veces[id] || 0) + 1;
  const ultima = gente.reduce((m, p) => (p.hasta > m ? p.hasta : m), ""), corte = ultima ? new Date(Date.parse(ultima) - 56 * 864e5).toISOString().slice(0, 10) : "";
  let lista = [...trabajadores], ligadasA = 0;
  for (const p of gente) {
    let id = candidato.get(p.nombre);
    if (id && veces[id] > 1) { noSe.personas.push(`${p.escrito} (se parece a otros nombres de la raya)`); continue; }
    if (!id && p.hasta >= corte) { noSe.personas.push(`${p.escrito} (salió en las últimas semanas: ¿quién es en la app?)`); continue; }
    if (!id) { const n = altaDeQuienYaNoTrabaja({ nombre: p.escrito, desde: p.desde, hasta: p.hasta, id: `tr${unico()}` }); altas.push(n); lista = [...lista, n]; id = n.id; }
    else ligadasA++;
    const z = ligarPersonaDeRaya({ nombre: p.escrito, trabajadorId: id, trabajadores: lista, ...s() }); if (z.ok) pon(z.evento);
  }
  // 4) Los ciclos, ya con los lugares dichos.
  const ligas = ligasDeParcelas(evs), salidas = salidasDe(evs);
  const r = ciclosQueFaltan(ciclosDeLaRaya({ historico, catalogo: cat(), ligas }), { cultivos, siembras, salidas, quien, fecha });
  ciclosNuevos.push(...r.faltan); noSe.ciclos.push(...r.noSe);
  return { eventos: nuevos, trabajadores: altas, siembras: ciclosNuevos, cuenta: { claves, lugares, personas: ligadasA, altas: altas.length, ciclos: ciclosNuevos.length }, noSe };
}

// En palabras, antes (lo que se va a hacer) y después (lo que se hizo).
export function resumenDelAcomodo(a) {
  const c = a.cuenta, x = [];
  if (c.claves) x.push(`${c.claves} claves de actividad como las dice la hoja`);
  if (c.lugares) x.push(`${c.lugares} lugares a su parcela`);
  if (c.personas || c.altas) x.push(`${c.personas} personas a su ficha y ${c.altas} de alta como que ya no trabajan`);
  if (c.ciclos) x.push(`${c.ciclos} ciclos en el Calendario`);
  return x.length ? `Se meten ${x.join(", ")}.` : "No hay nada nuevo que acomodar.";
}
export function dichoDelAcomodo(a) {
  const n = a.noSe, falta = [];
  if (n.lugares.length) falta.push(`lugares sin parcela: ${n.lugares.join(", ")}`);
  if (n.ciclos.length) falta.push(`ciclos sin cultivo único (${[...new Set(n.ciclos.map(x => x.split(" en ")[0]))].join(", ")}: hay más de uno así en el catálogo)`);
  if (n.personas.length) falta.push(`${n.personas.length} personas por decir quién son`);
  return `Listo. ${resumenDelAcomodo(a).replace("Se meten", "Quedaron")}${falta.length ? ` Queda: ${falta.join("; ")}.` : ""}`;
}

// LAS ÚLTIMAS ACTIVIDADES DEL INICIO también enseñan lo que salió de la raya (Luis, 10 dic: «lo que ya está hecho de las
// rayas debería aparecer como últimas actividades… en parte es de este ciclo de ajos»). Un renglón por día, lugar y
// actividad (la raya trae uno por persona y día), con cuántas personas y lo que costó; la clave se dice con su nombre.
// Lo general de la raya no es la bodega, salvo que ella misma diga que fue ahí. (`deBodega`: ya venía junto, con su respuesta.)
const generalDeBodega = (a) => a.deBodega ?? (a._deRaya ? queGeneralEs(a) === "bodega" : !a.deRaya), enCual = (a) => `bodega:${a.cultivoBodega || ""}${a.cultivoBodega === BODEGA_GENERAL && !generalDeBodega(a) ? ":rancho" : ""}`;
export const lugarDeActividad = (a, nombreParcela = () => "") => (a.parcelaId && nombreParcela(a.parcelaId)) || (a.esBodega ? (a.cultivoBodega === BODEGA_GENERAL && !generalDeBodega(a) ? "General" : nombreDeBodega(a.cultivoBodega)) : "Sin parcela");
const nombreDeTipo = (tipo, deRaya, catalogo) => { const sig = deRaya ? catalogo.get(tipo)?.significado : null; return (sig ? sig.charAt(0).toUpperCase() + sig.slice(1).toLowerCase() : tipo) || "Trabajo"; };
// «17 personas» de una cuadrilla por día; de un destajo, cuántas piezas y a cuánto.
const deCuantos = (cuenta) => (cuenta?.piezas ? cuenta.piezas.map(p => `${p.n} a ${fmt(p.precio)}`).join(" y ") : cuenta?.personas > 1 ? `${cuenta.personas} personas` : "");
// Las mismas juntas (día, lugar y actividad), con quiénes: es lo que enseña Movimientos al tocar «Ver todo».
export function trabajoPorDia(actividades = [], { catalogo = new Map(), quien = () => "" } = {}) {
  const g = new Map();
  for (const a of actividades) {
    if (!a?.fecha || a.cancelado || !(Number(a.costoTotal) > 0)) continue;
    const k = `${a.fecha}|${a.parcelaId || (a.esBodega ? enCual(a) : "sin")}|${a.tipo || ""}`;
    let x = g.get(k); if (!x) { x = { id: k, fecha: a.fecha, tipo: nombreDeTipo(a.tipo, !!a._deRaya, catalogo), parcelaId: a.parcelaId || null, esBodega: !!a.esBodega, cultivoBodega: a.cultivoBodega || "", deRaya: !!a._deRaya, ...(a.esBodega ? { deBodega: generalDeBodega(a) } : {}), costoTotal: 0, personas: [] }; g.set(k, x); }
    x.costoTotal = sumarDinero(x.costoTotal, Number(a.costoTotal) || 0);
    const q = quien(a) || a.trabajadorNombre || "", ya = q && x.personas.find(p => p.quien === q);
    if (ya) ya.monto = sumarDinero(ya.monto, a.costoTotal); else x.personas.push({ id: a.id, quien: q, monto: Number(a.costoTotal) || 0, nota: deCuantos(a._deRaya?.cuenta) });
  }
  return [...g.values()];
}
// `quien(a)`: cómo se llama quien la hizo; con él, cada renglón dice quiénes fueron (`quienes`). Lo rechazado no se hizo.
export function ultimasActividades(actividades = [], { catalogo = new Map(), cuantas = 4, quien: nombreDe = null } = {}) {
  const g = new Map();
  for (const a of actividades) {
    if (!a?.fecha || a.cancelado || a.estado === "rechazado") continue;
    const donde = a.parcelaId || (a.esBodega ? enCual(a) : "sin");
    const k = `${a.fecha}|${donde}|${a.tipo || ""}`, x = g.get(k) || { ...a, id: k, costoTotal: 0, gente: new Map(), quienes: new Set(), deRaya: !!a._deRaya };
    x.costoTotal = sumarDinero(x.costoTotal, Number(a.costoTotal) || 0);
    // Cuántos fueron: cada persona una vez, y un grupo por los que eran. (25 dic: de lo hecho en la app no se contaba, y la parcela decía el nombre del primero con el dinero de todos.)
    const quien = a._deRaya ? a.trabajadorNombre || a.id : a.registradoPor?.id || a.trabajadorId || a.trabajadorNombre || "";
    if (quien) x.gente.set(quien, Math.max(x.gente.get(quien) || 0, Number(a._deRaya ? a._deRaya.cuenta?.personas : a.cuadrilla_personas) || 1));
    const nombre = nombreDe?.(a); if (nombre) x.quienes.add(nombre);
    g.set(k, x);
  }
  return [...g.values()].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.costoTotal - a.costoTotal).slice(0, cuantas).map(({ gente, quienes, ...x }) => {
    return { ...x, ...(nombreDe ? { quienes: [...quienes] } : {}), personas: [...gente.values()].reduce((s, n) => s + n, 0), tipo: nombreDeTipo(x.tipo, x.deRaya, catalogo) };
  });
}
