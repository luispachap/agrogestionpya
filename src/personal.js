// ════════════════════════════════════════════════════════════════════════
//  PERSONAL: LO QUE SE PAGA Y NO ES UNA ACTIVIDAD EN UNA PARCELA
//
//  Un permiso pagado, un descanso, una espera por instrucciones, el día de un
//  encargado que no registró actividad: se pagan, así que son costo, pero NO
//  son trabajo hecho en una parcela. Aquí nacen como costo INDIRECTO de
//  personal, cada uno con su causa, y de aquí salen también las prestaciones.
//
//  Qué se hace con cada concepto es una política del rancho (AJUSTES `ind_*`):
//    actividades   se reparte en proporción al costo de las actividades de ESA
//                  persona en ESE mes. Sin actividades con qué medir → pendiente.
//    pendiente     se queda por distribuir hasta que alguien decida.
//    fuera         no corresponde a producción: se dice cuánto es y no se reparte.
//  No todos los conceptos llevan el mismo trato, y ninguno se fuerza.
//  El tiempo «por aclarar» nunca se reparte solo: sigue siendo una pregunta.
// ════════════════════════════════════════════════════════════════════════
import { sumarDinero, repartirDinero, sueldoVigente, sumarDias, diaDe, fechaDicha, fmt, mesEnPalabras } from "./calculos.js";
import { leToca, porCalendario } from "./pagos.js";

export const CONCEPTOS_PERSONAL = {
  permiso: "Permiso pagado", descanso: "Descanso pagado", festivo: "Día festivo que se descansó", justificada: "Ausencia justificada que se paga",
  espera: "Espera por instrucciones", traslado: "Traslado", mantenimiento: "Mantenimiento o limpieza general",
  vacaciones: "Vacaciones de quien todavía no tiene cuenta de prestaciones", inactividad: "Inactividad confirmada", otra: "Otra causa", encargado: "Día de un encargado sin actividad registrada",
  por_aclarar: "Tiempo por aclarar",
};
export const POLITICAS = {
  actividades: "Repartir según el costo de las actividades de esa persona en el mes",
  pendiente: "Dejarlo pendiente de distribuir",
  fuera: "No es de producción: no se reparte",
};
// De la causa que se dio al aclarar el tiempo, al concepto.
const DE_CAUSA = { espera: "espera", traslado: "traslado", mantenimiento: "mantenimiento", descanso_autorizado: "descanso", inactividad: "inactividad", otra: "otra" };

// Con qué se mide: lo que costó cada persona en cada parcela, mes por mes.
//   partes        la mano de obra del checador (las que tienen parcela)
//   actividades   lo tecleado a mano que sí cuenta su mano de obra
export function baseDePersonas({ partes = [], actividades = [] }) {
  const m = new Map();
  const pon = (id, fecha, parcelaId, monto) => {
    if (!id || !parcelaId || !(monto > 0)) return;
    const k = `${id}|${fecha.slice(0, 7)}`; if (!m.has(k)) m.set(k, new Map());
    m.get(k).set(parcelaId, sumarDinero(m.get(k).get(parcelaId) || 0, monto));
  };
  for (const p of partes) pon(p.trabajadorId, p.fecha, p.parcelaId, p.monto);
  for (const a of actividades) if (!a._deEventos && a.registradoPor?.id && a.fecha) pon(a.registradoPor.id, a.fecha, a.parcelaId, Number(a.costoMO) || 0);
  return m;
}

// Los días (o ratos) pagados que no están en ninguna parcela.
//   personas     trabajadores y encargados (éstos con `_tipo: "encargado"`)
//   partes       mano de obra del checador, completa (con y sin parcela)
//   ausencias    eventos `ausencia` vigentes
//   sinCuenta    de quién NO se puede calcular su cuenta de prestaciones (le falta la fecha de ingreso, o su ficha dice que
//                no genera). Sus vacaciones no se fueron generando como costo, así que cuentan el día que se pagan: si no,
//                era dinero que se entregaba y no aparecía en ningún costo.
export const ultimoDiaDe = (p) => p?.fechaBaja || (p?.activo === false ? p?.fuera?.desde || diaDe(p?._actualizado) : "") || "";
export function pagadoSinActividad({ personas = [], partes = [], actividades = [], ausencias = [], hoy, sinCuenta = new Set() }) {
  const items = [], sinSueldo = [];
  const porId = new Map(personas.map(p => [p.id, p]));
  const conTrabajo = new Set(partes.map(p => `${p.trabajadorId}|${p.fecha}`));
  // Días con una actividad TECLEADA que ya carga su mano de obra. Si esa persona además checó ese día y nadie la
  // asignó en Equipos de trabajo, su tiempo «sin asignar» NO es otro costo: es el mismo día, que la actividad tecleada
  // ya dijo dónde fue. Antes se contaba dos veces (una en la parcela y otra aquí): un día de $400 costaba $800.
  const conTecleado = new Set();
  for (const a of actividades) if (!a._deEventos && a.registradoPor?.id && (Number(a.costoMO) || 0) > 0) { conTrabajo.add(`${a.registradoPor.id}|${a.fecha}`); conTecleado.add(`${a.registradoPor.id}|${a.fecha}`); }
  const conAusencia = new Set();
  for (const e of ausencias) {
    const k = `${e.datos.trabajadorId}|${e.fecha}`; conAusencia.add(k);
    // Vacaciones: se pagan en su semana, pero su costo ya se fue generando como prestación. Aquí no entran.
    if (!e.datos.paga || (e.datos.clase === "vacaciones" && !sinCuenta.has(e.datos.trabajadorId)) || conTrabajo.has(k)) continue;
    const p = porId.get(e.datos.trabajadorId); if (!p) continue;
    const v = sueldoVigente(p, e.fecha);
    if (!(v.sueldo > 0)) { sinSueldo.push({ personaId: p.id, nombre: p.nombre, fecha: e.fecha }); continue; }
    items.push({ personaId: p.id, nombre: p.nombre, fecha: e.fecha, concepto: e.datos.clase, causa: e.datos.causa || "", monto: v.sueldo, estimado: v.estimado === true, evs: [e.id] });
  }
  for (const x of partes) {
    if (x.parcelaId || x.vehiculoId || x.bodega || !(x.monto > 0)) continue;
    if (conTecleado.has(`${x.trabajadorId}|${x.fecha}`)) continue;
    const p = porId.get(x.trabajadorId);
    items.push({ personaId: x.trabajadorId, nombre: p?.nombre || "", fecha: x.fecha, concepto: x.causa ? DE_CAUSA[x.causa] || "otra" : "por_aclarar", causa: x.nota || (x.sinHoras ? "checó entrada y no se sabe cuánto tiempo estuvo" : ""), monto: x.monto, estimado: !!x.estimado, evs: x.evs || [], minutos: x.minutos ?? null });
  }
  // Encargados con asistencia por calendario: su día se paga aunque no haya actividad registrada.
  for (const e of personas) {
    if (e._tipo !== "encargado" || !(e.calendario || []).length) continue;
    const primero = e.calendario.map(p => p.desde).filter(Boolean).sort()[0];
    // Hasta su último día: a quien ya no trabaja aquí no se le sigue cargando su día aunque nadie haya apagado su calendario.
    const ultimo = ultimoDiaDe(e), tope = ultimo && ultimo < hoy ? ultimo : hoy;
    for (let f = primero; f && f <= tope; f = sumarDias(f, 1)) {
      const k = `${e.id}|${f}`;
      if (!porCalendario(e, f) || !leToca(e, f) || conTrabajo.has(k) || conAusencia.has(k)) continue;
      const v = sueldoVigente(e, f);
      if (!(v.sueldo > 0)) { sinSueldo.push({ personaId: e.id, nombre: e.nombre, fecha: f }); continue; }
      items.push({ personaId: e.id, nombre: e.nombre, fecha: f, concepto: "encargado", causa: "", monto: v.sueldo, estimado: v.estimado === true, evs: [] });
    }
  }
  return { items, sinSueldo };
}

// Reparte UN importe entre las parcelas donde esa persona trabajó ese mes.
// Si no hay con qué medir, no reparte: dice por qué.
export function repartirPorActividades(item, base) {
  const b = base.get(`${item.personaId}|${item.fecha.slice(0, 7)}`);
  const total = b ? sumarDinero([...b.values()]) : 0;
  if (!(total > 0)) return { partes: [], porque: `${item.nombre || "Esa persona"} no tiene actividades en parcelas en ${mesEnPalabras(item.fecha)} con qué medir el reparto.` };
  const ids = [...b.keys()], signo = item.monto < 0 ? -1 : 1;
  const montos = repartirDinero(Math.abs(item.monto), ids.map(id => b.get(id)));
  return { porque: "", partes: ids.map((parcelaId, i) => ({ parcelaId, fecha: item.fecha, monto: signo * montos[i], personaId: item.personaId, concepto: item.concepto, evs: item.evs || [], estimado: !!item.estimado, ...(item.dias ? { dias: item.dias } : {}),
    base: `en proporción al costo de sus actividades de ${mesEnPalabras(item.fecha)}: ${fmt(b.get(parcelaId))} de ${fmt(total)}`, explica: item.explica })).filter(p => p.monto !== 0) };
}

// Arma una fuente de indirectos con la política de cada concepto.
//   politica(concepto) → "actividades" | "pendiente" | "fuera" | "general"
function armar({ fuente, nombre, items, base, politica, texto, categoriaGeneral = "" }) {
  const partes = [], pendientes = [], detalle = []; let fuera = 0;
  for (const it of items) {
    const item = { ...it, explica: texto(it) };
    const pol = it.concepto === "por_aclarar" ? "pendiente" : politica(it.concepto, it);
    // "general": gasto general del rancho (no de producción y no se reparte). Va con lo que no es de producción, marcado, y con a quién y a qué evento corresponde.
    if (pol === "fuera" || pol === "general") { fuera = sumarDinero(fuera, it.monto); detalle.push({ mes: it.fecha.slice(0, 7), fecha: it.fecha, persona: it.nombre, personaId: it.personaId, concepto: it.concepto, monto: it.monto, que: item.explica, evs: it.evs || [], ...(it.dias ? { dias: it.dias } : {}), ...(it.causa ? { causa: it.causa } : {}), ...(pol === "general" ? { general: true, categoria: categoriaGeneral || fuente } : {}) }); continue; }
    const r = pol === "actividades" ? repartirPorActividades(item, base) : { partes: [], porque: it.concepto === "por_aclarar" ? "Falta aclarar qué hizo en ese tiempo. Mientras no se aclare, no se reparte." : "La regla del rancho para este concepto es dejarlo pendiente." };
    if (r.partes.length) partes.push(...r.partes);
    else pendientes.push({ fecha: it.fecha, mes: it.fecha.slice(0, 7), monto: it.monto, personaId: it.personaId, persona: it.nombre, concepto: it.concepto, porque: r.porque, que: item.explica, evs: it.evs || [], ...(it.dias ? { dias: it.dias } : {}) });
  }
  return { fuente, nombre, partes, pendientes, noProduccion: fuera, detalleNoProduccion: detalle };
}
export const fuentePersonal = ({ items, base, politica }) => armar({ fuente: "personal", nombre: "Personal: pagado sin actividad en parcela", items, base, politica,
  texto: (it) => `${it.nombre || "Alguien"} · ${CONCEPTOS_PERSONAL[it.concepto] || it.concepto} del ${fechaDicha(it.fecha)}${it.causa ? ` (${it.causa})` : ""}` });
// `renglones`: los de `renglonesAlCosto` de prestaciones.js. Todos llevan la misma política (`ind_prestaciones`).
export const fuentePrestaciones = ({ renglones, base, politica }) => armar({ fuente: "prestaciones", nombre: "Prestaciones (aguinaldo, vacaciones y prima)", items: renglones, base, politica: () => politica,
  texto: (it) => `${it.nombre || "Alguien"} · ${it.que} · ${it.detalle}` });
// Lo que nace al terminar una relación de trabajo y NO es una prestación que ya se venía generando
// (prima de antigüedad, indemnizaciones). `renglones`: los de `renglonesDeBajas`. Regla: `ind_bajas`.
export const fuenteBajas = ({ renglones, base, politica }) => armar({ fuente: "bajas", nombre: "Terminaciones de la relación de trabajo", items: renglones, base, politica: () => politica, categoriaGeneral: "laboral_bajas",
  texto: (it) => `${it.nombre || "Alguien"} · ${it.que} · ${it.detalle}` });
// Bonos e incentivos (`renglones`: los de `renglonesDeBonos`). Cada bono trae SU tratamiento de costo, que se decidió al otorgarlo.
export const fuenteBonos = ({ renglones, base }) => armar({ fuente: "bonos", nombre: "Bonos e incentivos al personal", items: renglones, base, politica: (_c, it) => it.tratamiento, categoriaGeneral: "bonos",
  texto: (it) => `${it.nombre || "Alguien"} · ${it.que} · ${it.detalle}` });
// Los sueldos de los socios (`renglonesDeSocios`): gasto general de administración, siempre. No suben ninguna parcela.
export const fuenteSocios = ({ renglones, base }) => armar({ fuente: "socios", nombre: "Sueldos de los socios", items: renglones, base, politica: () => "general", categoriaGeneral: "sueldos_socios",
  texto: (it) => `${it.nombre || "Un socio"} · ${it.que} · ${it.detalle}` });
