// PARA DECIDIR (Luis, 19 dic): «1. costo real por hectárea de ajo, chile o frijol, con mano de obra, fertilizantes,
// agroquímicos, maquinaria, combustible y demás; 2. rentabilidad por parcela: cuánto produce, cuánto vale la cosecha y
// qué utilidad deja; 3. asociar cada aplicación, salida de almacén, trabajo de maquinaria y combustible a su parcela y
// cultivo; 4. comparar ciclos, detectar parcelas caras, identificar actividades que disparan costos y estimar
// presupuestos para la siguiente temporada».
//
// Todo sale de lo que ya se cuenta: cada renglón con su ciclo (`renglonesConCiclo`, la misma cuenta de los reportes y el
// cierre) y la báscula (`salidasDe`: lo que salió de cada parcela, con sus kilos y lo que vale). Aquí NO se suma dinero
// por otro lado, no se escribe nada y no se decide nada:
//   · las HECTÁREAS de una parcela en un ciclo son la superficie de su siembra en el Calendario; si no, las de la
//     parcela; si no hay, «sin hectáreas» — y el costo por hectárea de ese ciclo NO se calcula con las que sí (sería un
//     número falso): se dice cuáles faltan;
//   · una parcela con TRABAJOS SUELTOS de ese cultivo (`PARTE_SUELTA`) no se sembró de él: su costo sí es del ciclo, sus
//     hectáreas no entran al promedio, y se dice cuáles son;
//   · el VALOR de la cosecha es lo que dicen las salidas por báscula (kilos × precio por categoría); lo vendido sin
//     precio no vale cero, se dice; las ventas registradas son otra cifra y se enseñan aparte;
//   · comparar y presupuestar sólo con ciclos del mismo cultivo; el presupuesto es una ESTIMACIÓN (el costo por hectárea
//     de lo ya hecho), dice de dónde sale y nunca es una orden.
import { fmt, periodoCorto, sumarDinero } from "./calculos.js";
import { cultivoEn } from "./ciclos.js";
import { nombreDelCultivo } from "./ciclosDelRancho.js";

const r2 = (n) => Math.round(n * 100) / 100;
// TRABAJOS SUELTOS (23 dic, al ver los datos de verdad). En la raya cae de repente un día de «tomatillo» en una parcela que
// no tuvo tomatillo: una clave equivocada, o una rastra antes de decidir qué se sembraba. Contando las hectáreas de esas
// parcelas, el tomatillo 2026 salía a la mitad de lo que costó por hectárea, y el presupuesto de la siguiente temporada
// también. Suelta = lleva menos de la décima parte por hectárea que la que más llevó en ese ciclo (o de su costo, si no
// tiene hectáreas), no tiene cosecha ni ventas, y nadie dijo en el Calendario cuántas hectáreas se le sembraron.
export const PARTE_SUELTA = 0.1;
const conceptoDe = (r) => ({ manoDeObra: Number(r.que?.manoDeObra) || 0, insumos: Number(r.que?.insumos) || 0, maquinaria: Number(r.que?.maquinaria) || 0, otros: Number(r.que?.otros) || 0 });
export const CONCEPTOS_DE_COSTO = { manoDeObra: "Mano de obra", insumos: "Insumos (fertilizantes y agroquímicos)", maquinaria: "Maquinaria y combustible", otros: "Otros gastos" };

// Las hectáreas de una parcela en un ciclo: la siembra de ese cultivo en esa parcela que cae en las fechas del ciclo.
export function hectareasEnCiclo(parcelaId, ciclo, { siembras = [], parcelas = [] } = {}) {
  const cultivo = nombreDelCultivo(ciclo.cultivo);
  const suyas = siembras.filter(s => s.parcelaId === parcelaId && nombreDelCultivo(s.cultivoNombre) === cultivo && (Number(s.superficie) || 0) > 0);
  // La siembra de ESE ciclo: sembrada dentro de sus fechas (o hasta cinco meses antes de que empiece), la más cercana.
  const antesDe = (f, dias) => new Date(Date.parse(f) - dias * 864e5).toISOString().slice(0, 10);
  const enFechas = suyas.filter(s => s.fechaSiembra && (!ciclo.hasta || s.fechaSiembra <= ciclo.hasta) && (!ciclo.desde || s.fechaSiembra >= antesDe(ciclo.desde, 150)))
    .sort((a, b) => Math.abs(Date.parse(a.fechaSiembra) - Date.parse(ciclo.desde || a.fechaSiembra)) - Math.abs(Date.parse(b.fechaSiembra) - Date.parse(ciclo.desde || b.fechaSiembra)))[0];
  if (enFechas) return { ha: Number(enFechas.superficie), de: "la siembra del Calendario" };
  const p = parcelas.find(x => x.id === parcelaId), ha = p ? parseFloat(p.hectareas) || 0 : 0;
  return ha > 0 ? { ha, de: "las hectáreas de la parcela" } : { ha: null, de: "" };
}

// Lo que salió por báscula, con su ciclo: cada salida se pone en el ciclo como una venta de ese cultivo en esa fecha.
function cosechaPorCiclo(salidas = [], renglonesDeSalidas = []) {
  const m = new Map();
  salidas.forEach((s, i) => {
    const r = renglonesDeSalidas[i]; if (!r?.ciclo) return;
    const k = `${r.ciclo.clave}|${s.parcelaId || ""}`, x = m.get(k) || { kg: 0, valor: 0, sinPrecioKg: 0, sinPesar: 0, salidas: 0 };
    if (s.neto == null) x.sinPesar++; else { x.kg = Math.round((x.kg + s.neto) * 1000) / 1000; x.salidas++; }
    if (s.importe != null) x.valor = sumarDinero(x.valor, s.importe);
    x.sinPrecioKg = Math.round((x.sinPrecioKg + (s.sinPrecioKg || 0)) * 1000) / 1000;
    m.set(k, x);
  });
  return m;
}

export function analisisDelRancho(renglones = [], { siembras = [], parcelas = [], salidas = [], renglonesDeSalidas = [], nombreParcela = (id) => id, hoy = null, enLaTierra = new Set() } = {}) {
  const inicioDeRegistros = renglones.reduce((m, r) => r.tipo !== "ingreso" && r.fecha && (!m || r.fecha < m) ? r.fecha : m, null);
  const ciclos = new Map();
  for (const r of renglones) {
    if (!r.ciclo) continue;
    const c = ciclos.get(r.ciclo.clave) || { clave: r.ciclo.clave, nombre: r.ciclo.nombre, cultivo: r.cultivo, desde: r.ciclo.desde, hasta: r.ciclo.hasta, orden: r.ciclo.orden,
      costo: 0, ingresos: 0, conceptos: { manoDeObra: 0, insumos: 0, maquinaria: 0, otros: 0 }, jornadas: 0, actividades: new Map(), parcelas: new Map(), sinParcela: 0, primero: r.fecha, ultimo: r.fecha, momentos: {}, fechas: new Set() };
    ciclos.set(c.clave, c);
    if (r.fecha < c.primero) c.primero = r.fecha; if (r.fecha > c.ultimo) c.ultimo = r.fecha;
    const p = r.parcelaId ? (c.parcelas.get(r.parcelaId) || { parcelaId: r.parcelaId, costo: 0, ingresos: 0, conceptos: { manoDeObra: 0, insumos: 0, maquinaria: 0, otros: 0 }, actividades: new Map() }) : null;
    if (r.tipo === "ingreso") { c.ingresos = sumarDinero(c.ingresos, r.monto); if (p) p.ingresos = sumarDinero(p.ingresos, r.monto); }
    else {
      c.costo = sumarDinero(c.costo, r.monto); c.jornadas = r2(c.jornadas + (r.jornadas || 0));
      const q = conceptoDe(r), resto = sumarDinero(r.monto, -sumarDinero(q.manoDeObra, q.insumos, q.maquinaria, q.otros));
      if (resto) q.otros = sumarDinero(q.otros, resto);
      for (const k of Object.keys(q)) { c.conceptos[k] = sumarDinero(c.conceptos[k], q[k]); if (p) p.conceptos[k] = sumarDinero(p.conceptos[k], q[k]); }
      const mo = r.momento || "cultivo", mm = c.momentos[mo] || (c.momentos[mo] = { costo: 0, desde: r.fecha, hasta: r.fecha, actividades: new Map() });
      mm.costo = sumarDinero(mm.costo, r.monto); if (r.fecha < mm.desde) mm.desde = r.fecha; if (r.fecha > mm.hasta) mm.hasta = r.fecha;
      c.fechas.add(r.fecha);
      const a = r.actividad || "(sin actividad dicha)";
      mm.actividades.set(a, sumarDinero(mm.actividades.get(a) || 0, r.monto));
      c.actividades.set(a, sumarDinero(c.actividades.get(a) || 0, r.monto));
      if (p) { p.costo = sumarDinero(p.costo, r.monto); p.actividades.set(a, sumarDinero(p.actividades.get(a) || 0, r.monto)); } else c.sinParcela = sumarDinero(c.sinParcela, r.monto);
    }
    if (p) c.parcelas.set(r.parcelaId, p);
  }
  const cosecha = cosechaPorCiclo(salidas, renglonesDeSalidas);
  // Una parcela que ya cosechó pero no tiene ningún costo capturado también es del ciclo: si no, sus kilos no salían.
  for (const k of cosecha.keys()) { const i = k.lastIndexOf("|"), c = ciclos.get(k.slice(0, i)), pid = k.slice(i + 1);
    if (c && pid && !c.parcelas.has(pid)) c.parcelas.set(pid, { parcelaId: pid, costo: 0, ingresos: 0, conceptos: { manoDeObra: 0, insumos: 0, maquinaria: 0, otros: 0 }, actividades: new Map() }); }
  const lista = [...ciclos.values()].map(c => {
    const parcelasDe = [...c.parcelas.values()].map(p => {
      const h = hectareasEnCiclo(p.parcelaId, c, { siembras, parcelas }), co = cosecha.get(`${c.clave}|${p.parcelaId}`) || null;
      // Lo vendido, como en Finanzas: los ingresos de ese ciclo (ya traen lo de la báscula); si no hay, lo que vale lo que salió.
      const valor = co?.valor || 0, utilidad = sumarDinero(p.ingresos || valor, -p.costo);
      return { parcelaId: p.parcelaId, nombre: nombreParcela(p.parcelaId), costo: p.costo, ingresos: p.ingresos, conceptos: p.conceptos, ha: h.ha, haDe: h.de, sembrada: h.de === "la siembra del Calendario" || !!co || !!p.ingresos,
        porHa: h.ha ? r2(p.costo / h.ha) : null, kg: co?.kg || 0, kgHa: h.ha && co?.kg ? Math.round(co.kg / h.ha) : null, valorCosecha: co ? valor : null, sinPrecioKg: co?.sinPrecioKg || 0,
        utilidad: co || p.ingresos ? utilidad : null, utilidadHa: (co || p.ingresos) && h.ha ? r2(utilidad / h.ha) : null,
        actividades: [...p.actividades.entries()].map(([actividad, costo]) => ({ actividad, costo, porHa: h.ha ? r2(costo / h.ha) : null })).sort((a, b) => b.costo - a.costo) };
    }).sort((a, b) => (b.porHa ?? -1) - (a.porHa ?? -1) || b.costo - a.costo);
    const topeHa = Math.max(0, ...parcelasDe.map(p => p.porHa || 0)), topeCosto = Math.max(0, ...parcelasDe.map(p => p.costo));
    // (La que el Calendario tiene sembrada de este ciclo se dice así, aunque casi no lleve costo: no son trabajos sueltos.)
    for (const p of parcelasDe) p.enTierra = enLaTierra.has(`${c.clave}|${p.parcelaId}`);
    for (const p of parcelasDe) p.suelta = !p.sembrada && (p.ha ? p.porHa < topeHa * PARTE_SUELTA : p.costo < topeCosto * PARTE_SUELTA);
    const cuentan = parcelasDe.filter(p => !p.suelta), faltanHa = cuentan.filter(p => !p.ha).map(p => p.nombre);
    const ha = cuentan.length && !faltanHa.length ? r2(cuentan.reduce((s, p) => s + p.ha, 0)) : null;
    const kg = parcelasDe.reduce((s, p) => s + p.kg, 0), valor = parcelasDe.reduce((s, p) => sumarDinero(s, p.valorCosecha || 0), 0);
    // Por hectárea del ciclo: TODO su costo (también lo que no tiene parcela y los trabajos sueltos) entre las hectáreas
    // sembradas. Para decir que una parcela es cara se compara contra las otras parcelas, no contra eso.
    const promedioHa = ha ? r2(c.costo / ha) : null, entreParcelas = ha ? r2(sumarDinero(cuentan.map(p => p.costo)) / ha) : null;
    return { ...c, parcelas: parcelasDe.map(p => ({ ...p, vsPromedio: entreParcelas && p.porHa && !p.suelta ? r2(p.porHa / entreParcelas) : null })), ha, faltanHa, sinHa: cuentan.filter(p => !p.ha).map(p => ({ id: p.parcelaId, nombre: p.nombre })), porHa: promedioHa, promedioParcelas: entreParcelas, sueltas: parcelasDe.filter(p => p.suelta).map(p => p.nombre),
      conceptosHa: ha ? Object.fromEntries(Object.entries(c.conceptos).map(([k, v]) => [k, r2(v / ha)])) : null,
      kg, kgHa: ha && kg ? Math.round(kg / ha) : null, valorCosecha: parcelasDe.some(p => p.valorCosecha != null) ? valor : null,
      utilidad: sumarDinero(c.ingresos || valor, -c.costo), costoKg: kg ? r2(c.costo / kg) : null,
      actividades: [...c.actividades.entries()].map(([actividad, costo]) => ({ actividad, costo, porHa: ha ? r2(costo / ha) : null, parte: c.costo ? r2(costo / c.costo * 100) : 0 })).sort((a, b) => b.costo - a.costo) };
  });
  for (const c of lista) Object.assign(c, completitudDe(c, { inicioDeRegistros, hoy }));
  // Por cultivo, sus ciclos del más viejo al más nuevo, y cada uno contra el anterior.
  const porCultivo = new Map();
  for (const c of lista) { const k = nombreDelCultivo(c.cultivo); if (!porCultivo.has(k)) porCultivo.set(k, []); porCultivo.get(k).push(c); }
  const cultivos = [...porCultivo.entries()].map(([cultivo, cs]) => {
    cs.sort((a, b) => String(a.orden).localeCompare(String(b.orden), "es", { numeric: true }));
    const pares = (lista) => lista.slice(1).map((c, i) => compararCiclos(lista[i], c));
    // De entrada sólo se comparan ciclos capturados desde su inicio (completos o en proceso); con todos, si se pide.
    const comparaciones = pares(cs.filter(c => c.estado !== "incompleto")), comparacionesTodas = pares(cs);
    return { cultivo, ciclos: cs, comparaciones, comparacionesTodas, costo: cs.reduce((s, c) => sumarDinero(s, c.costo), 0) };
  }).sort((a, b) => b.costo - a.costo);
  return { ciclos: lista, cultivos };
}

// Un ciclo contra el anterior del mismo cultivo: cuánto cambió el total, por hectárea (si los dos la tienen) y QUÉ
// actividades lo movieron (las que más subieron y las que más bajaron). Por hectárea sólo si los dos ciclos la tienen:
// si no, la comparación es del total y se dice.
export function compararCiclos(antes, despues) {
  const porHa = antes.ha && despues.ha;
  const valor = (c, a) => { const x = c.actividades.find(y => y.actividad === a); return x ? (porHa ? x.porHa : x.costo) : 0; };
  const nombres = [...new Set([...antes.actividades, ...despues.actividades].map(x => x.actividad))];
  const cambios = nombres.map(a => ({ actividad: a, antes: valor(antes, a), despues: valor(despues, a) })).map(x => ({ ...x, cambio: r2(x.despues - x.antes) })).filter(x => x.cambio);
  const base = porHa ? "por hectárea" : "en total (falta saber las hectáreas de alguno de los dos)";
  const tA = porHa ? antes.porHa : antes.costo, tD = porHa ? despues.porHa : despues.costo;
  // Con qué fechas hay registros de cada uno: un ciclo con pocas semanas capturadas no se compara parejo con uno completo.
  const tramo = (c) => ({ desde: c.primero, hasta: c.ultimo });
  return { antes: antes.nombre, despues: despues.nombre, base, tramoAntes: tramo(antes), tramoDespues: tramo(despues), porHa: !!porHa, totalAntes: tA, totalDespues: tD, cambio: r2(tD - tA), pct: tA ? r2((tD - tA) / tA * 100) : null,
    subieron: cambios.filter(x => x.cambio > 0).sort((a, b) => b.cambio - a.cambio).slice(0, 5), bajaron: cambios.filter(x => x.cambio < 0).sort((a, b) => a.cambio - b.cambio).slice(0, 5) };
}

// Las parcelas cuyas hectáreas no entran al promedio del ciclo, dicho como es: sólo hubo trabajos sueltos de ese cultivo, o está
// sembrada y todavía casi no lleva costo. (El Calendario decía «en la tierra» y aquí «trabajos sueltos»: 23 dic.)
export function porQueNoPromedian(c) {
  const de = (enTierra) => c.parcelas.filter(p => p.suelta && !!p.enTierra === enTierra).map(p => p.nombre), sueltas = de(false), sembradas = de(true);
  if (!sueltas.length && !sembradas.length) return "";
  return `sin las hectáreas de ${[sueltas.length ? `${sueltas.join(", ")} (sólo trabajos sueltos de ese cultivo)` : "", sembradas.length ? `${sembradas.join(", ")} (${sembradas.length === 1 ? "sembrada" : "sembradas"}, pero todavía casi sin costo)` : ""].filter(Boolean).join(" y de ")}. Su costo sí está en el ciclo.`;
}

// LAS PARCELAS CARAS: dentro de UN ciclo (mismo cultivo, misma temporada), las que gastaron más por hectárea que el
// promedio de sus parcelas (sin las de trabajos sueltos). Sin hectáreas no se puede decir que una sea cara: se dice cuáles faltan.
export function parcelasCaras(ciclo, { desde = 1.15 } = {}) {
  return ciclo.parcelas.filter(p => p.vsPromedio && p.vsPromedio >= desde).map(p => ({ ...p, porQue: p.actividades.slice(0, 3).map(a => `${a.actividad} ${a.porHa != null ? `${fmt(a.porHa)}/ha` : fmt(a.costo)}`).join(", ") }));
}

// EL PRESUPUESTO DE LA SIGUIENTE TEMPORADA: el costo por hectárea, actividad por actividad, del último ciclo COMPLETO
// de ese cultivo con hectáreas (o el promedio de los últimos que se escojan), por las hectáreas que se van a sembrar. Es
// una estimación con lo ya hecho: no sabe de precios nuevos ni de lo que se piense cambiar, y lo dice.
export function presupuestoDe(cultivo, { cultivos = [], hectareas = 0, ciclos: claves = null } = {}) {
  const c = cultivos.find(x => x.cultivo === cultivo); if (!c) return { ok: false, dice: `No hay ningún ciclo de ${cultivo} con costos.` };
  const base = (claves ? c.ciclos.filter(x => claves.includes(x.clave)) : c.ciclos.filter(x => x.ha && x.estado === "completo").slice(-1)).filter(x => x.ha);
  if (!base.length && !claves && c.ciclos.some(x => x.ha)) return { ok: false, dice: `Todavía no hay un ciclo de ${cultivo} completo y con sus hectáreas: un ciclo a medias daría un presupuesto corto. Se puede escoger uno a mano, sabiendo eso.` };
  if (!base.length) return { ok: false, dice: `Ningún ciclo de ${cultivo} tiene sus hectáreas completas: sin ellas no se puede estimar por hectárea. Faltan: ${[...new Set(c.ciclos.flatMap(x => x.faltanHa))].join(", ") || "las hectáreas"}.` };
  const ha = Number(hectareas) || 0, acts = new Map();
  for (const x of base) for (const a of x.actividades) acts.set(a.actividad, (acts.get(a.actividad) || 0) + a.costo / x.ha / base.length);
  const renglones = [...acts.entries()].map(([actividad, porHa]) => ({ actividad, porHa: r2(porHa), total: ha ? r2(porHa * ha) : null })).sort((a, b) => b.porHa - a.porHa);
  // El total es la suma de sus renglones (cuadra con la tabla al centavo).
  const porHa = sumarDinero(...renglones.map(x => x.porHa)), total = ha ? sumarDinero(...renglones.map(x => x.total)) : null;
  return { ok: true, cultivo, hectareas: ha || null, porHa, total, renglones,
    base: base.map(x => x.nombre), dice: `Estimación con ${base.map(x => x.nombre).join(" y ")}: lo que costó por hectárea${base.length > 1 ? " en promedio" : ""}. No sabe de precios nuevos ni de lo que se piense hacer distinto.` };
}

// Para el renglón de una salida por báscula como venta de ese cultivo en esa fecha (así cae en el ciclo cosechado).
export const renglonDeSalida = (s) => ({ id: `bascula:${s.id}`, tipo: "ingreso", kilos: true, kg: s.neto, monto: 0, siembraId: s.siembraId || null, fecha: s.fecha, cultivo: nombreDelCultivo(s.cultivo), parcelaId: s.parcelaId || null, actividad: "Salida por báscula" });
export { cultivoEn };

// ¿QUÉ TANTO ESTÁ CAPTURADO UN CICLO? (Luis, 19 dic: «poner sólo ciclos completos o en proceso capturados desde el inicio…
// excluir los presumiblemente incompletos hasta que lo estén»). Lo dicen los momentos que tiene registrados:
//   · capturado desde el inicio: su preparación está, nada del campo o la cosecha llegó antes (con una semana de margen),
//     y el campo no empezó en el primer mes de registros de la app (ahí no se sabe si hubo algo antes);
//   · terminado: su temporada ya pasó, o ya tuvo cosecha y lleva dos meses sin nada;
//   · sin huecos: desde que empieza el campo, nunca más de HUECO_DIAS seguidos sin un registro.
// completo = las tres; en proceso = desde el inicio y sin huecos, todavía no termina; incompleto = lo demás, con su porqué.
export const HUECO_DIAS = 35;       // PROVISIONAL: más de cinco semanas sin nada es un hueco de captura
export const ORDEN_MOMENTOS = ["preparacion", "cultivo", "cosecha", "postcosecha"];
const masDias = (f, n) => new Date(Date.parse(f) + n * 864e5).toISOString().slice(0, 10);
export function completitudDe(c, { inicioDeRegistros = null, hoy = null } = {}) {
  const m = c.momentos || {}, porque = [];
  const prep = m.preparacion, despues = ["cultivo", "cosecha", "postcosecha"].map(k => m[k]?.desde).filter(Boolean).sort()[0];
  let desdeInicio = true;
  if (!prep) { desdeInicio = false; porque.push("no tiene registrada su preparación"); }
  else if (despues && masDias(despues, 7) < prep.desde) { desdeInicio = false; porque.push("hay trabajo del campo o de cosecha antes que su preparación"); }
  if (desdeInicio && inicioDeRegistros && (despues || c.primero) <= masDias(inicioDeRegistros, 30)) { desdeInicio = false; porque.push("el trabajo del campo ya iba cuando empiezan los registros: puede que falte lo de antes"); }
  // Los huecos se cuentan desde que empieza el campo: la preparación de tierras se hace a ratos, meses antes, y eso no es
  // un hueco de captura.
  const fechas = [...(c.fechas || [])].filter(f => !despues || f >= despues).sort(); let hueco = null;
  for (let i = 1; i < fechas.length; i++) { const d = (Date.parse(fechas[i]) - Date.parse(fechas[i - 1])) / 864e5; if (d > HUECO_DIAS && (!hueco || d > hueco.dias)) hueco = { dias: Math.round(d), desde: fechas[i - 1], hasta: fechas[i] }; }
  if (hueco) porque.push(`no hay nada ${periodoCorto(hueco.desde, hueco.hasta)} (${hueco.dias} días)`);
  const cosechado = !!(m.cosecha || m.postcosecha);
  const terminado = !!((c.hasta && hoy && c.hasta < hoy) || (cosechado && hoy && masDias(c.ultimo, 60) < hoy));
  const estado = desdeInicio && !hueco ? (terminado ? "completo" : "en_proceso") : "incompleto";
  if (estado === "incompleto" && !porque.length) porque.push("le falta parte de lo registrado");
  return { estado, porqueIncompleto: estado === "incompleto" ? porque : [], terminado, hueco };
}
export const ESTADOS_DE_CICLO = { completo: "Completo", en_proceso: "En proceso, desde el inicio", incompleto: "Incompleto" };

// LO QUE NO SE CAPTURÓ, ESTIMADO (Luis, 19 dic: «del ciclo pasado podrías estimar lo que no fue capturado una vez que sepas
// las hectáreas… obvio no sería lo más confiable»). Momento por momento: lo que costó por hectárea ese momento en el
// ciclo más reciente del mismo cultivo que lo tiene COMPLETO (un ciclo completo, o uno en proceso cuyo momento ya pasó
// porque empezó el siguiente), por las hectáreas de este ciclo; lo omitido es lo que eso pasa de lo registrado (si lo
// registrado ya es más, no se estima nada). NUNCA se suma a lo registrado: es otra cifra, con su base dicha, y no sabe
// de sueldos ni precios de otro año. Sin hectáreas o sin un ciclo de referencia, no hay estimación y se dice por qué.
export function estimacionDeLoFaltante(ciclo, { cultivos = [] } = {}) {
  if (ciclo.estado !== "incompleto") return { ok: false, dice: "Este ciclo está capturado desde su inicio: no hay nada que estimar." };
  if (!ciclo.ha) return { ok: false, dice: `Faltan las hectáreas de ${ciclo.faltanHa.join(", ") || "sus parcelas"}: sin ellas no se puede estimar.` };
  const otros = (cultivos.find(x => x.cultivo === nombreDelCultivo(ciclo.cultivo))?.ciclos || []).filter(x => x.clave !== ciclo.clave && x.ha && x.estado !== "incompleto");
  const cerrado = (x, k) => x.estado === "completo" || ORDEN_MOMENTOS.slice(ORDEN_MOMENTOS.indexOf(k) + 1).some(j => x.momentos?.[j]);
  const momentos = ORDEN_MOMENTOS.map(k => {
    const registrado = ciclo.momentos?.[k]?.costo || 0;
    const ref = [...otros].reverse().find(x => x.momentos?.[k] && cerrado(x, k));
    if (!ref) return { momento: k, registrado, base: null, estimado: null, omitido: null, dice: "no hay un ciclo de referencia con este momento completo" };
    const porHa = ref.momentos[k].costo / ref.ha, estimado = r2(porHa * ciclo.ha), omitido = Math.max(0, r2(estimado - registrado));
    return { momento: k, registrado, base: ref.nombre, porHa: r2(porHa), estimado, omitido };
  });
  const conBase = momentos.filter(x => x.base);
  if (!conBase.length) return { ok: false, momentos, dice: `Todavía no hay otro ciclo de ${nombreDelCultivo(ciclo.cultivo)} capturado desde su inicio y con hectáreas que sirva de referencia.` };
  const omitido = sumarDinero(...conBase.map(x => x.omitido));
  return { ok: true, momentos, omitido, registrado: ciclo.costo, conEstimado: sumarDinero(ciclo.costo, omitido), sinBase: momentos.filter(x => !x.base).map(x => x.momento),
    dice: `Estimación: lo que costó por hectárea cada momento en ${[...new Set(conBase.map(x => x.base))].join(" y ")}, por las ${ciclo.ha} ha de este ciclo. No sabe de sueldos ni precios de otro año ni de lo que se hizo distinto; no se suma a lo registrado.` };
}

