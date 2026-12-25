// EL EXPEDIENTE DE LA SEMANA Y LO QUE RECOMIENDA LA IA (Luis, 9 dic: «con la info de la semana, haz el recorrido, toma
// fotos de todo y mandamos expedientes a la IA, la IA recomienda cosas, Fito revisa recomendaciones y fundamentos y con
// base en todo eso y su criterio decide si modificar eso, ignorarlo o tomarlo como viene»).
//
//   · `expedienteDe`: JUNTA lo que la app ya sabe de una parcela (no calcula nada nuevo): cultivo, ficha, lo que se vio
//     en los recorridos de la semana y sus fotos, lo aplicado y lo regado en el último mes, sus análisis, lo que leyó
//     el satélite, y lo que el agrónomo decidió antes. Lo que FALTA se dice (`falta`), y viaja: la IA tiene que saber
//     qué no sabe. No lleva nombres de personas ni dinero.
//   · `recomendacion_ia` (evento): lo que contestó la IA para esa parcela y esa semana, con qué se le mandó. Es una
//     PROPUESTA con su fundamento y su confianza; no es diagnóstico, no crea tareas ni aplicaciones, no mueve nada.
//   · `revision_recomendacion` (evento): lo que decidió quien sabe, recomendación por recomendación — `aceptada` (como
//     viene), `modificada` (con lo que se va a hacer, en sus palabras) o `ignorada` (con su porqué si lo quiere decir).
//     La última decisión vale; las anteriores quedan. Aceptar tampoco hace nada solo: lo que se haga se manda o se
//     registra en su pantalla de siempre.
// La IA se llama SÓLO cuando una persona lo pide, viendo antes lo más que puede costar, y pasa por el tope del mes.
import { nuevoEvento, vigentes } from "./eventos.js";
import { sumarDias, diaDeLaSemana, estaCancelado, EN_DESCANSO } from "./calculos.js";
import { cultivoEn } from "./ciclos.js";
import { sembradoEl } from "./siembras.js";
import { visitasDe, LO_QUE_SE_VE } from "./visitas.js";
import { fichasDe, SUELOS, AMBIENTES } from "./rutina.js";
import { analisisDe } from "./nutricion.js";
import { riegosDe, pozosDe, trabajosDeRiego } from "./riego.js";

export const T_RECOMENDACION = "recomendacion_ia", T_REVISION = "revision_recomendacion";
export const DECISIONES = { aceptada: "Tomada como viene", modificada: "Modificada", ignorada: "Ignorada" };
export const MAX_FOTOS = 3, DIAS_DE_HISTORIA = 30, MAX_TEXTO = 7000;
// Los mismos precios de la función del servidor (`opinion-agronomica/nucleo.ts`): si cambian, se cambian en los dos.
export const PRECIOS = { economico: { entrada: 0.10, salida: 0.50, maxSalida: 6000, dice: "económica" }, superior: { entrada: 2, salida: 10, maxSalida: 6000, dice: "superior" } };
export const UNIDADES_FIJAS = 1800, UNIDADES_POR_FOTO = 1700;
const lunesDe = (f) => sumarDias(f, 1 - diaDeLaSemana(f));
const r1 = (n) => Math.round(Number(n) * 10) / 10;
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000);

export function expedienteDe({ parcela, data = {}, hoy, dias = 7 } = {}) {
  if (!parcela?.id) return null;
  const eventos = data.eventos || [], desde = sumarDias(hoy, -(dias - 1)), atras = sumarDias(hoy, -DIAS_DE_HISTORIA);
  const ciclo = cultivoEn(data.siembras || [], parcela.id, hoy), siembra = ciclo.siembras?.[0] || null;
  const anotado = String(parcela.cultivo || "").trim();
  const cultivo = ciclo.estado !== "sin_ciclo" ? ciclo.cultivos.join(" y ") : (anotado && anotado !== EN_DESCANSO ? anotado : "");
  const ficha = fichasDe(eventos).get(parcela.id) || null;
  const visitas = visitasDe(eventos).filter(v => v.parcelaId === parcela.id);
  const revisiones = [], fotos = [];
  for (const v of visitas) for (const p of v.puntos) for (const m of p.muestras) {
    if (m.fecha < desde || m.fecha > hoy) continue;
    const raro = (m.vio || []).some(k => k !== "nada");
    revisiones.push({ fecha: m.fecha, clase: v.clase === "rutina" ? "rutina" : (p.tipo === "sano" ? "punto sano que señaló el satélite" : "zona baja que señaló el satélite"), vio: (m.vio || []).map(k => LO_QUE_SE_VE[k]).filter(Boolean), nota: m.nota || "", fotos: (m.fotos || []).length });
    for (const f of m.fotos || []) fotos.push({ ref: f, fecha: m.fecha, raro });
  }
  revisiones.sort((a, b) => a.fecha.localeCompare(b.fecha));
  // Primero las fotos de donde se vio algo, y de lo más reciente.
  fotos.sort((a, b) => Number(b.raro) - Number(a.raro) || b.fecha.localeCompare(a.fecha));
  const inv = data.inventario || [];
  const aplicaciones = (data.aplicaciones || []).filter(a => a && !estaCancelado(a) && a.parcelaId === parcela.id && a.fecha >= atras && a.fecha <= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(a => ({ fecha: a.fecha, tipo: a.tipo || "aplicación", productos: (a.productos || []).map(p => { const art = inv.find(i => i.id === p.id || i.nombre === p.nombre); return { nombre: p.nombre, dosis: p.dosis ?? null, unidad: p.unidad || "", ingrediente: art?.ingredienteActivo || art?.ingrediente || "" }; }) }));
  const anotados = riegosDe(eventos, { pozos: pozosDe(eventos), parcelas: data.parcelas || [] }).filter(r => r.parcelaId === parcela.id && r.fecha >= atras && r.fecha <= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(r => ({ fecha: r.fecha, horas: r.horas ?? null, lamina: r.lamina ?? null }));
  // Los días que se regó según el trabajo registrado: sin horas de bomba. El día que ya está anotado en Riego no se repite.
  const deTrabajo = trabajosDeRiego({ actividades: data.actividadesContables || data.actividades || [], eventos }).filter(t => t.parcelaId === parcela.id && t.fecha >= atras && t.fecha <= hoy && !anotados.some(r => r.fecha === t.fecha)).map(t => ({ fecha: t.fecha, horas: null, lamina: null }));
  const riegos = [...anotados, ...deTrabajo].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const an = analisisDe(eventos, parcela.id), analisis = ["suelo", "agua", "hoja"].map(c => an.find(a => a.clase === c)).filter(Boolean)
    .map(a => ({ clase: a.clase, fechaMuestra: a.fechaMuestra, ppm: a.ppm || {}, disponible: a.disponible || {}, nota: a.nota || "" }));
  const satelite = vigentes(eventos).filter(e => e.tipo === "lectura_satelital" && e.datos?.parcelaId === parcela.id).map(e => e.datos).sort((a, b) => String(a.dia).localeCompare(String(b.dia))).slice(-4)
    .map(d => ({ dia: d.dia, indices: Object.fromEntries(Object.entries(d.indices || {}).map(([k, v]) => [k, v?.mediana ?? v?.media ?? null]).filter(([, v]) => v !== null)) }));
  const diagnosticos = visitas.filter(v => v.diagnostico).slice(0, 3).map(v => ({ fecha: v.diagnostico.fecha, dice: v.diagnostico.dice }));
  const antes = recomendacionesDe(eventos).filter(r => r.parcelaId === parcela.id).slice(0, 2).flatMap(r => r.recomendaciones.filter(x => x.revision).map(x => ({ semana: r.semana, que: x.que, decision: x.revision.decision, dice: x.revision.dice || "" })));
  const falta = [];
  if (!cultivo) falta.push("No se ha dicho qué hay sembrado.");
  const sembrado = sembradoEl(siembra);
  if (siembra && !sembrado) falta.push(siembra.fechaSiembra ? `No hay siembra registrada: esa tierra se trabaja desde el ${siembra.fechaSiembra}.` : "El ciclo no tiene fecha de siembra.");
  if (!(Number(parcela.hectareas) > 0)) falta.push("La parcela no tiene hectáreas.");
  if (!ficha?.suelo) falta.push("No se ha dicho el tipo de suelo.");
  if (!revisiones.length) falta.push(`Nadie dejó una revisión de esta parcela en los últimos ${dias} días.`);
  else if (!fotos.length) falta.push("Las revisiones de la semana no traen fotos.");
  if (!analisis.some(a => a.clase === "suelo")) falta.push("No hay análisis de suelo.");
  if (!analisis.some(a => a.clase === "agua")) falta.push("No hay análisis de agua.");
  if (!riegos.length) falta.push(`No hay riegos registrados en los últimos ${DIAS_DE_HISTORIA} días (puede que sí se regó y no se anotó).`);
  else if (deTrabajo.length) falta.push("Los riegos que salen del trabajo registrado no dicen cuántas horas trabajó la bomba.");
  if (!aplicaciones.length) falta.push(`No hay aplicaciones registradas en los últimos ${DIAS_DE_HISTORIA} días.`);
  return {
    parcelaId: parcela.id, parcela: parcela.nombre, hectareas: Number(parcela.hectareas) || null, cultivo,
    variedad: siembra?.variedadNombre || "", fechaSiembra: sembrado, finDeSiembra: sembrado && siembra._sembrado?.hasta > sembrado ? siembra._sembrado.hasta : "", diasDesdeSiembra: sembrado ? diasEntre(sembrado, hoy) : null,
    suelo: ficha?.suelo ? SUELOS[ficha.suelo] : "", ambiente: ficha?.ambiente ? AMBIENTES[ficha.ambiente] : "",
    desde, hasta: hoy, semana: lunesDe(hoy), revisiones, fotos: fotos.slice(0, MAX_FOTOS).map(f => f.ref), fotosEnTotal: fotos.length,
    aplicaciones, riegos, analisis, satelite, diagnosticos, antes, falta,
    hayMaterial: revisiones.length > 0 || aplicaciones.length > 0 || anotados.length > 0,
  };
}

// Lo que viaja, en texto. Sin nombres de personas, sin dinero.
export function textoDelExpediente(x) {
  const partes = (o) => Object.entries(o || {}).filter(([, v]) => v !== null && v !== "" && v !== undefined).map(([k, v]) => `${k} ${v}`).join(", ");
  const L = [];
  L.push(`PARCELA: ${x.parcela}${x.hectareas ? ` (${x.hectareas} ha)` : ""}. Cultivo: ${x.cultivo || "sin decir"}${x.variedad ? `, variedad ${x.variedad}` : ""}${x.fechaSiembra ? x.finDeSiembra ? `. Sembrado del ${x.fechaSiembra} al ${x.finDeSiembra} (hace ${x.diasDesdeSiembra} días que se empezó a sembrar)` : `. Sembrado el ${x.fechaSiembra} (hace ${x.diasDesdeSiembra} días)` : ""}.`);
  L.push(`Suelo: ${x.suelo || "sin decir"}. Ambiente: ${x.ambiente || "sin decir"}.`);
  L.push(`REVISIONES EN CAMPO del ${x.desde} al ${x.hasta}:`);
  L.push(...(x.revisiones.length ? x.revisiones.map(r => `- ${r.fecha} (${r.clase}): ${r.vio.join(", ") || "no dijo qué vio"}${r.nota ? `. Nota: ${r.nota}` : ""}. ${r.fotos} foto${r.fotos === 1 ? "" : "s"}.`) : ["- Ninguna."]));
  L.push(`APLICACIONES de los últimos ${DIAS_DE_HISTORIA} días:`);
  L.push(...(x.aplicaciones.length ? x.aplicaciones.map(a => `- ${a.fecha} ${a.tipo}: ${a.productos.map(p => `${p.nombre}${p.ingrediente ? ` (${p.ingrediente})` : ""}${p.dosis !== null ? ` ${p.dosis} ${p.unidad}` : ""}`).join("; ") || "sin productos anotados"}.`) : ["- Ninguna registrada."]));
  L.push(`RIEGOS de los últimos ${DIAS_DE_HISTORIA} días:`);
  L.push(...(x.riegos.length ? x.riegos.map(r => `- ${r.fecha}${r.horas !== null ? `, ${r1(r.horas)} h de bomba` : ""}${r.lamina !== null ? `, lámina ${r1(r.lamina)} mm` : ""}.`) : ["- Ninguno registrado."]));
  L.push("ANÁLISIS:");
  L.push(...(x.analisis.length ? x.analisis.map(a => `- De ${a.clase}, muestra del ${a.fechaMuestra}${partes(a.ppm) ? `. ppm: ${partes(a.ppm)}` : ""}${partes(a.disponible) ? `. Disponible kg/ha: ${partes(a.disponible)}` : ""}${a.nota ? `. Nota: ${a.nota}` : ""}.`) : ["- Ninguno."]));
  if (x.satelite.length) { L.push("SATÉLITE (mediana del índice dentro de la parcela; es un indicio, no dice la causa):"); L.push(...x.satelite.map(s => `- ${s.dia}: ${partes(s.indices)}.`)); }
  if (x.diagnosticos.length) { L.push("LO QUE EL AGRÓNOMO DEL RANCHO HA DIAGNOSTICADO AQUÍ:"); L.push(...x.diagnosticos.map(d => `- ${d.fecha}: ${d.dice}`)); }
  if (x.antes.length) { L.push("LO QUE EL AGRÓNOMO DECIDIÓ SOBRE RECOMENDACIONES ANTERIORES:"); L.push(...x.antes.map(a => `- Semana del ${a.semana}: «${a.que}» → ${DECISIONES[a.decision].toLowerCase()}${a.dice ? `: ${a.dice}` : ""}.`)); }
  L.push("LO QUE FALTA (no lo supongas):"); L.push(...(x.falta.length ? x.falta.map(f => `- ${f}`) : ["- Nada señalado."]));
  return L.join("\n").slice(0, MAX_TEXTO);
}

// Lo más que puede costar mandar ESTE expediente, en millonésimas de dólar (lo mismo que aparta el servidor).
export function costoMaximo(x, nivel = "economico") {
  const p = PRECIOS[nivel] || PRECIOS.economico, texto = textoDelExpediente(x);
  return Math.ceil((UNIDADES_FIJAS + Math.ceil(texto.length / 2) + UNIDADES_POR_FOTO * Math.min(MAX_FOTOS, x.fotos.length)) * p.entrada + p.maxSalida * p.salida);
}
export const enDolares = (micro) => { const d = micro / 1e6; return d < 0.01 ? "menos de un centavo de dólar" : `hasta ${d.toFixed(2)} dólares`; };

const CONFIANZAS = ["baja", "media", "alta"];
const lista = (v, n, largo = 300) => (Array.isArray(v) ? v : []).map(s => String(s ?? "").trim().slice(0, largo)).filter(Boolean).slice(0, n);
export function nuevaRecomendacion({ expediente, respuesta, nivel = "economico", quien, cuando, fecha, azar }) {
  if (!expediente?.parcelaId) return { ok: false, dice: "Falta de qué parcela es." };
  const recs = (Array.isArray(respuesta?.recomendaciones) ? respuesta.recomendaciones : []).map(r => ({
    que: String(r?.que ?? "").trim().slice(0, 400), fundamento: String(r?.fundamento ?? "").trim().slice(0, 700), basadoEn: lista(r?.basadoEn ?? r?.basado_en, 6, 200),
    confianza: CONFIANZAS.includes(r?.confianza) ? r.confianza : "baja", falta: lista(r?.falta, 5, 200) })).filter(r => r.que).slice(0, 5);
  const resumen = String(respuesta?.resumen ?? "").trim().slice(0, 700);
  if (!recs.length && !resumen) return { ok: false, dice: "La IA no devolvió nada que se pueda usar." };
  return { ok: true, evento: nuevoEvento({ tipo: T_RECOMENDACION, cuando, fecha, quien, azar, datos: {
    parcelaId: expediente.parcelaId, semana: expediente.semana, desde: expediente.desde, hasta: expediente.hasta, nivel,
    conQue: { revisiones: expediente.revisiones.length, fotos: Math.min(MAX_FOTOS, expediente.fotos.length), aplicaciones: expediente.aplicaciones.length, riegos: expediente.riegos.length, analisis: expediente.analisis.map(a => a.clase), falta: expediente.falta },
    resumen, recomendaciones: recs, revisar: lista(respuesta?.revisar, 6), avisos: lista(respuesta?.avisos, 4),
    modelo: respuesta?.uso?.modelo || "", microusd: respuesta?.uso?.microusd ?? null } }) };
}

export function nuevaRevision({ recomendacionId, n, decision, dice = "", quien, cuando, fecha, azar }) {
  if (!recomendacionId || !Number.isInteger(n) || n < 0) return { ok: false, dice: "Falta de cuál recomendación es." };
  if (!DECISIONES[decision]) return { ok: false, dice: "Falta decir si se toma como viene, se modifica o se ignora." };
  const t = String(dice || "").trim();
  if (decision === "modificada" && t.length < 4) return { ok: false, dice: "Falta escribir cómo queda: qué se va a hacer en lugar de lo que propuso la IA." };
  return { ok: true, evento: nuevoEvento({ tipo: T_REVISION, cuando, fecha, quien, azar, datos: { recomendacionId, n, decision, dice: t } }) };
}

// Las recomendaciones con lo que se decidió de cada una. De cada renglón vale la última decisión; las anteriores quedan
// en `historial`.
export function recomendacionesDe(eventos = []) {
  const v = vigentes(eventos), revs = v.filter(e => e.tipo === T_REVISION).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)));
  return v.filter(e => e.tipo === T_RECOMENDACION).map(e => {
    const d = e.datos || {};
    const recomendaciones = (d.recomendaciones || []).map((r, n) => {
      const mias = revs.filter(x => x.datos.recomendacionId === e.id && x.datos.n === n), ult = mias[mias.length - 1] || null;
      return { ...r, n, revision: ult ? { decision: ult.datos.decision, dice: ult.datos.dice || "", quien: ult.quien?.nombre || "", fecha: ult.fecha } : null,
        historial: mias.slice(0, -1).map(x => ({ decision: x.datos.decision, dice: x.datos.dice || "", quien: x.quien?.nombre || "", fecha: x.fecha })) };
    });
    return { id: e.id, fecha: e.fecha, cuando: e.cuando, pidio: e.quien?.nombre || "", parcelaId: d.parcelaId, semana: d.semana, desde: d.desde, hasta: d.hasta, nivel: d.nivel, conQue: d.conQue || {}, resumen: d.resumen || "",
      recomendaciones, revisar: d.revisar || [], avisos: d.avisos || [], modelo: d.modelo || "", microusd: d.microusd ?? null, porRevisar: recomendaciones.filter(r => !r.revision).length };
  }).sort((a, b) => String(b.cuando).localeCompare(String(a.cuando)));
}

// Qué parcelas tienen con qué armar expediente esta semana, y cuáles ya se mandaron (no se ofrece mandar dos veces la
// misma semana sin que alguien lo pida a propósito).
export function expedientesDeLaSemana({ data = {}, hoy } = {}) {
  const ya = new Map(recomendacionesDe(data.eventos || []).filter(r => r.semana === lunesDe(hoy)).map(r => [r.parcelaId, r]));
  return (data.parcelas || []).map(p => expedienteDe({ parcela: p, data, hoy })).filter(x => x && x.cultivo && x.hayMaterial)
    .map(x => ({ ...x, yaMandado: ya.get(x.parcelaId)?.id || null }))
    .sort((a, b) => b.revisiones.length - a.revisiones.length || a.parcela.localeCompare(b.parcela));
}
