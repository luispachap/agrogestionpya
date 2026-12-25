// ════════════════════════════════════════════════════════════════════════
//  PAGOS AL PERSONAL — lo que corresponde, lo entregado y lo pendiente
//
//  Tres cosas que no se confunden:
//    lo que corresponde   sale de lo que YA se registró (checador, cuadrillas,
//                         ausencias con pago). Aquí no se captura otra vez.
//    lo entregado         cada pago es un evento (`pago_personal`): a quién, de
//                         qué semana, cuánto, por qué medio, con qué comprobante.
//    lo pendiente         la resta. No se guarda: se calcula.
//  Un pago NO genera costo: el costo ya nació cuando se trabajó.
//
//  Reglas del rancho (19 nov), y las que dependen de una persona:
//  · Permiso o descanso AUTORIZADO: se paga el día. Lleva causa y quién autorizó.
//  · Falta sin autorizar ni justificar: no se paga. Se puede justificar después,
//    y eso CORRIGE con historial (el registro anterior no se borra).
//  · Salir antes del horario NO descuenta nada solo. Queda "por revisar" y una
//    persona decide, con nombre y motivo (`decision_jornada`, en cuadrillas.js).
//  · El calendario de asistencia es de cada quien (hay quien no viene los
//    sábados porque estudia) y es distinto del periodo de pago, que es semanal.
//  · A una cuadrilla se le entrega al RESPONSABLE. Eso no marca pagado a cada
//    integrante: lo que el responsable reparte adentro no lo sabe la app.
//  · Las horas adicionales se registran. Reconocerlas es otra decisión; dejarlas
//    registradas no las da por saldadas.
//  · Un recibo interno NO sustituye un CFDI de nómina ni ningún documento que
//    la ley pida. Lo dice el propio recibo.
// ════════════════════════════════════════════════════════════════════════
import { nuevoEvento, vigentes, corregirEvento, rastroDe, negado } from "./eventos.js";
import { sumarDinero, sueldoVigente, sumarDias, fmt, DIAS_DE_SIEMPRE, diaDeLaSemana } from "./calculos.js";
import { festivoEn } from "./festivos.js";
export { DIAS_DE_SIEMPRE, diaDeLaSemana };

export const T_AUSENCIA = "ausencia", T_PAGO = "pago_personal", T_RECIBO = "recibo_personal", T_HORAS = "horas_reconocidas";
const PUEDE = ["admin", "encargado"];
const limpio = (s) => String(s || "").trim();
export const CLASES_AUSENCIA = {
  permiso: { nombre: "Permiso autorizado", paga: true, pideAutoriza: true },
  descanso: { nombre: "Descanso autorizado", paga: true, pideAutoriza: true },
  justificada: { nombre: "Ausencia justificada", paga: null, pideAutoriza: true },   // si se paga, lo dice quien la justifica
  falta: { nombre: "Falta sin justificar", paga: false, pideAutoriza: false },
  // Se pagan en su semana, pero su costo NO nace ese día: se fue generando como prestación.
  vacaciones: { nombre: "Vacaciones", paga: true, pideAutoriza: true, sinCausa: true },
  // Descanso obligatorio de ley (art. 74): se paga su día y no hace falta que nadie lo autorice. Se pone para todos de un
  // toque (`diaFestivo.js`). A quien sí trabajó no se le pone: su día se decide aparte.
  festivo: { nombre: "Día festivo", paga: true, pideAutoriza: false, sinCausa: true },
};
export const SITUACIONES_SALIDA = { terminada: "Terminó su jornada", autorizada: "Salida autorizada", justificada: "Causa justificada", abandono: "Abandonó el trabajo", otra: "Otra situación" };
export const MEDIOS_DE_PAGO = { efectivo: "Efectivo", transferencia: "Transferencia", cheque: "Cheque", otro: "Otro" };
export const CLASES_DE_PERSONAL = { planta: "Trabajador de planta", cuadrilla: "Cuadrilla (entrega al responsable)", independiente: "Trabajador temporal independiente" };

// ── El calendario de cada quien ────────────────────────────────────────────
// 1 = lunes … 7 = domingo. Si no se ha dicho nada: de lunes a sábado.
export const leToca = (trabajador, fecha) => (Array.isArray(trabajador?.diasAsistencia) && trabajador.diasAsistencia.length ? trabajador.diasAsistencia : DIAS_DE_SIEMPRE).includes(diaDeLaSemana(fecha));
// Asistencia por calendario (encargados): periodos { desde, hasta } en que su día se paga por estar en su calendario.
// Apagarla cierra el periodo; lo anterior sigue valiendo como estaba.
export const porCalendario = (persona, fecha) => (persona?.calendario || []).some(p => p?.desde && fecha >= p.desde && (!p.hasta || fecha <= p.hasta));
export const calendarioActivo = (persona, hoy) => (persona?.calendario || []).find(p => p?.desde && !p.hasta || (p?.hasta && p.hasta >= hoy)) || null;
// Se activa persona por persona, con fecha de inicio, y queda quién lo activó. Nunca para todos a la vez.
export function activarCalendario(persona, { desde, hoy, quien }) {
  if (quien?.rol !== "admin") return { ok: false, dice: "El pago por calendario lo activa un administrador." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde || "")) return { ok: false, dice: "Falta desde qué día." };
  if (calendarioActivo(persona, hoy > desde ? hoy : desde)) return { ok: false, dice: "Ya lo tiene activo." };
  if (porCalendario(persona, desde)) return { ok: false, dice: "Ese día ya está dentro de un periodo anterior." };
  return { ok: true, persona: { ...persona, calendario: [...(persona.calendario || []), { desde, activo: { por: quien.nombre || quien.id, el: hoy } }] } };
}
export function cerrarCalendario(persona, { hasta, hoy, quien }) {
  const act = calendarioActivo(persona, hoy);
  if (quien?.rol !== "admin") return { ok: false, dice: "El pago por calendario lo quita un administrador." };
  if (!act) return { ok: false, dice: "No lo tiene activo." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(hasta || "") || hasta < act.desde) return { ok: false, dice: "El último día no puede ser antes de que empezó." };
  return { ok: true, persona: { ...persona, calendario: persona.calendario.map(p => (p === act ? { ...p, hasta, cerro: { por: quien.nombre || quien.id, el: hoy } } : p)) } };
}
// LO QUE SE VA A NECESITAR para pagarle al personal una semana. Es una ESTIMACIÓN para planear el dinero (la pantalla Semana
// y el inicio de Finanzas), no lo que corresponde: eso sale de lo registrado, en Pagos al personal. Cada quien con su sueldo
// VIGENTE por los días que le toca venir según su calendario (no seis fijos), y sólo quien sigue activo (una baja no cuenta).
// A quien no tiene sueldo por día (destajo, o falta el dato) no se le estima un cero: se dice que no se puede estimar.
export function necesidadDeLaSemana({ trabajadores = [], encargados = [], desde, hasta }) {
  const dias = diasEntre(desde, hasta), renglones = [], sinEstimar = [];
  for (const [clase, lista] of [["trabajador", trabajadores], ["encargado", encargados]]) for (const p of lista || []) {
    if (!p || p.activo === false || (p.fechaIngreso && p.fechaIngreso > hasta)) continue;
    if (p.modalidadPago === "destajo") { sinEstimar.push({ id: p.id, nombre: p.nombre, clase, porque: "cobra a destajo: depende de lo que haga" }); continue; }
    const vienen = dias.filter(f => (!p.fechaIngreso || f >= p.fechaIngreso) && (clase === "encargado" && porCalendario(p, f) ? true : leToca(p, f)));
    const montos = vienen.map(f => sueldoVigente(p, f)), ultimo = montos.at(-1) || sueldoVigente(p, hasta), sueldo = ultimo.promedio ?? ultimo.sueldo;   // el de su ficha: el sábado se lleva los centavos que sobran de la semana
    if (!(sueldo > 0)) { sinEstimar.push({ id: p.id, nombre: p.nombre, clase, porque: "no tiene sueldo por día en su ficha" }); continue; }
    renglones.push({ id: p.id, nombre: p.nombre, clase, dias: vienen.length, fechas: vienen, sueldo, monto: sumarDinero(montos.map(m => m.sueldo)), estimado: montos.some(m => m.estimado) });
  }
  const suma = (c) => sumarDinero(renglones.filter(r => r.clase === c).map(r => r.monto));
  return { desde, hasta, renglones, sinEstimar, trabajadores: suma("trabajador"), encargados: suma("encargado"), total: sumarDinero(renglones.map(r => r.monto)) };
}
export const diasEntre = (desde, hasta) => { const l = []; for (let f = desde; f <= hasta && l.length < 400; f = sumarDias(f, 1)) l.push(f); return l; };

// ── Ausencias ──────────────────────────────────────────────────────────────
export function registrarAusencia({ trabajadorId, desde, hasta, clase, paga, causa = "", autorizo = "", quien, cuando, capturado, azar }) {
  const c = CLASES_AUSENCIA[clase];
  if (!PUEDE.includes(quien?.rol)) return { ok: false, dice: "Una ausencia la registra un encargado o un administrador." };
  if (!trabajadorId) return { ok: false, dice: "Falta decir de quién." };
  if (!c) return { ok: false, dice: "Falta decir qué fue: permiso, descanso, festivo, ausencia justificada o falta." };
  if (!desde || (hasta && hasta < desde)) return { ok: false, dice: "Faltan las fechas." };
  if (c.pideAutoriza && !limpio(autorizo)) return { ok: false, dice: "Falta decir quién lo autorizó." };
  if (clase !== "falta" && !c.sinCausa && !limpio(causa)) return { ok: false, dice: "Falta la causa." };
  if (clase === "justificada" && typeof paga !== "boolean") return { ok: false, dice: "Falta decidir si esos días se pagan." };
  const sePaga = c.paga == null ? paga : c.paga; let k = 0;
  return { ok: true, eventos: diasEntre(desde, hasta || desde).map(fecha => nuevoEvento({ tipo: T_AUSENCIA, cuando: `${fecha}T12:00:00-06:00`, fecha, capturado: capturado || cuando, quien, azar: azar != null ? azar + (k++) / 1e9 : undefined,
    datos: { trabajadorId, clase, paga: sePaga, causa: limpio(causa) || (clase === "festivo" ? festivoEn(fecha)?.nombre || "" : ""), autorizo: limpio(autorizo) } })) };
}
// Una falta que después se justifica: nace un registro nuevo que apunta al
// anterior. El anterior queda "corregido", con lo que decía.
export function justificarFalta(evento, { causa, paga, autorizo, quien, cuando, azar }) {
  if (evento?.tipo !== T_AUSENCIA) return { ok: false, dice: "Eso no es una ausencia." };
  if (!PUEDE.includes(quien?.rol)) return { ok: false, dice: "Esto lo hace un encargado o un administrador." };
  if (!limpio(causa)) return { ok: false, dice: "Falta la justificación." };
  if (!limpio(autorizo)) return { ok: false, dice: "Falta decir quién la aceptó." };
  if (typeof paga !== "boolean") return { ok: false, dice: "Falta decidir si ese día se paga." };
  return corregirEvento(evento, { datos: { clase: "justificada", paga, causa: limpio(causa), autorizo: limpio(autorizo) } }, { motivo: `Se justificó después: ${limpio(causa)}`, quien, cuando, azar });
}
export const ausenciasDe = (eventos, { desde, hasta } = {}) => vigentes(eventos).filter(e => e.tipo === T_AUSENCIA && (!desde || e.fecha >= desde) && (!hasta || e.fecha <= hasta));

// ── La semana de una persona de planta, día por día ────────────────────────
// `devengado`: lo que salió del checador (manoDeObra). `actividades`: las
// tecleadas a mano de antes (su mano de obra ya viene en cero si ese día checó).
// `modo`: "checador" (planta: si le tocaba y no hay nada, es una pregunta) ·
//         "calendario" (encargado con asistencia administrativa: el día de su
//         calendario se paga salvo ausencia sin pago; si checó, manda el checador) ·
//         "actividades" (lo de antes: sólo cuenta lo que registró; no se pregunta).
// `asistencia`: el pase de lista a mano. NO da pago por sí solo (no dice en qué trabajó), pero quien fue marcado presente
// no puede salir como «no vino»: sale como presente sin detalle (`presentesSinDetalle`).
// Cómo se cuenta la semana de cada quien: la planta checa; un encargado, por su calendario si lo tiene o por lo que registró.
export const modoDeSemana = (p, esEncargado) => (!esEncargado ? "checador" : (p?.calendario || []).length ? "calendario" : "actividades");
export function semanaDe({ trabajador, desde, hasta, hoy, devengado = [], actividades = [], ausencias = [], asistencia = [], modo = "checador" }) {
  const dias = diasEntre(desde, hasta).map(fecha => {
    const dev = devengado.filter(d => d.trabajadorId === trabajador.id && d.fecha === fecha);
    const acts = actividades.filter(a => !a._deEventos && a.registradoPor?.id === trabajador.id && a.fecha === fecha && (Number(a.costoMO) || 0) > 0);
    const aus = ausencias.find(e => e.datos.trabajadorId === trabajador.id && e.fecha === fecha);
    const base = { fecha, leToca: leToca(trabajador, fecha) };
    // Un destajo NO es su día: si además hay una actividad tecleada con su día (y no checó), se le deben las dos cosas, y
    // así las cuenta también el costo. Antes el destajo tapaba al día: se le pagaba de menos y las dos cuentas no cuadraban.
    const soloDestajo = dev.length > 0 && acts.length > 0 && dev.every(d => (d.partes || []).length > 0 && d.partes.every(p => p.modalidad === "destajo"));
    if (dev.length > 0) return { ...base, estado: "trabajo", origen: "checador", ...(dev.some(d => d.festivo) ? { festivo: true } : {}), monto: sumarDinero(dev.map(d => d.monto), soloDestajo ? acts.map(a => a.costoMO) : []), minutos: dev.reduce((s, d) => s + (d.minutos || 0), 0), provisional: dev.some(d => d.provisional), evs: dev.flatMap(d => d.partes.flatMap(p => p.evs)) };
    if (acts.length > 0) return { ...base, estado: "trabajo", origen: "actividad", monto: sumarDinero(acts.map(a => a.costoMO)), minutos: null, evs: [] };
    if (aus) {
      const v = sueldoVigente(trabajador, fecha);
      return { ...base, estado: aus.datos.paga ? "ausencia_pagada" : "ausencia_sin_pago", clase: aus.datos.clase, causa: aus.datos.causa, autorizo: aus.datos.autorizo, monto: aus.datos.paga ? v.sueldo : 0, estimado: aus.datos.paga && v.estimado, ev: aus.id, evs: [aus.id] };
    }
    if (fecha > hoy) return { ...base, estado: "futuro", monto: 0 };
    if (modo === "calendario" && base.leToca && porCalendario(trabajador, fecha)) {
      const v = sueldoVigente(trabajador, fecha);
      return { ...base, estado: "calendario", monto: v.sueldo, estimado: v.estimado };
    }
    if (modo !== "checador") return { ...base, estado: "no_le_toca", monto: 0 };
    // No vino y nadie ha dicho qué pasó. NO es una falta todavía: es una pregunta.
    const lista = asistencia.find(a => a.trabajadorId === trabajador.id && a.fecha === fecha && a.presente === true);
    if (lista) return { ...base, estado: "sin_registro", paseLista: true, monto: 0 };
    return { ...base, estado: base.leToca ? "sin_registro" : "no_le_toca", monto: 0 };
  });
  // DE QUIEN YA NO TRABAJA AQUÍ NO SE PREGUNTA POR QUÉ NO VINO (Migue, 23 dic: la hoja para firmar traía a los dados de
  // baja). Sólo si esa semana sí trabajó o tuvo una ausencia, y sólo por los días de antes de irse.
  if (trabajador.activo === false || trabajador._porBaja) {
    const hasta_ = trabajador.fechaBaja || trabajador.fuera?.desde || "", estuvo = dias.some(d => ["trabajo", "calendario", "ausencia_pagada", "ausencia_sin_pago"].includes(d.estado));
    for (const d of dias) if (d.estado === "sin_registro" && !d.paseLista && !(estuvo && hasta_ && d.fecha < hasta_)) d.estado = "no_le_toca";
  }
  return { trabajadorId: trabajador.id, dias, corresponde: sumarDinero(dias.map(d => d.monto)), trabajados: dias.filter(d => d.estado === "trabajo").length,
    pagadosSinTrabajar: dias.filter(d => d.estado === "ausencia_pagada").length, porCalendario: dias.filter(d => d.estado === "calendario").length, sinPago: dias.filter(d => d.estado === "ausencia_sin_pago").length,
    sinRegistro: dias.filter(d => d.estado === "sin_registro").map(d => d.fecha), presentesSinDetalle: dias.filter(d => d.paseLista).map(d => d.fecha), provisional: dias.some(d => d.provisional) };
}

// ── Los días que nadie registró ────────────────────────────────────────────
// Un día en que le tocaba venir a la gente y de NADIE hay nada —ni checó, ni se le pintó, ni tiene actividad, ni
// ausencia, ni pase de lista— no son veintitrés personas que «no vinieron y nadie ha dicho por qué»: es un día que no
// se registró en la app (todavía no acaba, o se empezó a usar a media semana). Salió al recorrer la primera semana
// (5 dic): cada mañana, hasta que alguien registraba el día, la app decía que no había venido nadie. Se pregunta UNA
// vez por día, no una por persona. No cambia el pago: ese día sigue sin contar hasta que se registre o se diga qué pasó.
// Con menos de `minimo` personas no se supone nada: si de una sola persona no hay nada, la pregunta es por ella.
const DICEN_ALGO_DEL_DIA = new Set(["marca", "asignacion", "destajo", T_AUSENCIA]);
const deQuienes = (e) => [e.datos?.trabajadorId, ...(e.datos?.trabajadorIds || []), ...(e.datos?.produccion || []).map(x => x?.trabajadorId)].filter(Boolean);
// De quién hay ALGO cada día (una marca, una celda pintada, un destajo, una actividad tecleada, una ausencia o el pase de
// lista). No dice que trabajó ni que se le paga: sólo que ese día alguien registró algo de esa persona.
export function registradosPorDia({ personas = [], eventos = [], actividades = [], asistencia = [], desde, hasta } = {}) {
  const gente = (personas || []).filter(p => p && p.activo !== false && !p._porBaja), ids = new Set(gente.map(p => p.id)), por = new Map();
  const anota = (f, id) => { if (!f || f < desde || f > hasta || !ids.has(id)) return; if (!por.has(f)) por.set(f, new Set()); por.get(f).add(id); };
  // Una celda de la tabla cuenta mientras siga pintada: a quien se puso por error y se borró no se le registró nada (23 dic: a
  // una persona se le puso y se le quitó, y el inicio seguía diciendo que había registro de ella).
  const celdas = new Map(), despues = (a, b) => (String(a.capturado || "").localeCompare(String(b.capturado || "")) || String(a.id).localeCompare(String(b.id))) > 0;
  for (const e of vigentes(eventos)) {
    if (e.datos?.corte && (e.tipo === "asignacion" || e.datos.borra)) {
      if (e.fecha >= desde && e.fecha <= hasta) for (const id of deQuienes(e)) { const k = `${e.fecha}|${id}|${e.datos.corte}`, ya = celdas.get(k); if (!ya || despues(e, ya)) celdas.set(k, e); }
    } else if (DICEN_ALGO_DEL_DIA.has(e.tipo)) for (const id of deQuienes(e)) anota(e.fecha, id);
  }
  for (const [k, e] of celdas) if (!e.datos.borra) { const [f, id] = k.split("|"); anota(f, id); }
  for (const a of actividades || []) if (a && !a.cancelado && a.estado !== "rechazado") anota(a.fecha, a.registradoPor?.id || a.trabajadorId);
  for (const a of asistencia || []) if (a && a.presente === true) anota(a.fecha, a.trabajadorId);
  return { gente, por };
}
export function diasSinNadie({ desde, hasta, hoy, minimo = 3, ...resto } = {}) {
  if (!desde || !hasta || !hoy) return [];
  const { gente, por } = registradosPorDia({ ...resto, desde, hasta });
  return diasEntre(desde, hasta > hoy ? hoy : hasta).filter(f => !por.has(f) && gente.filter(p => leToca(p, f) && (!p.fechaIngreso || p.fechaIngreso <= f)).length >= minimo);
}

// LAS AUSENCIAS IGUALES DE UNA PERSONA, EN UN RENGLÓN (25 dic: ocho de vacaciones una semana eran cuarenta renglones): la misma clase, causa, pago y quien la
// autorizó. Una falta va sola (se justifica una por una) y la que se corrigió también (lo dice). → [{ e, eventos, dias }]
export function ausenciasJuntas(ausencias = []) {
  const por = new Map(); for (const e of ausencias) { const d = e.datos, k = d.clase === "falta" || e.origen ? e.id : JSON.stringify([d.trabajadorId, d.clase, !!d.paga, d.causa || "", d.autorizo || ""]); if (!por.has(k)) por.set(k, []); por.get(k).push(e); }
  return [...por.values()].map(l => { const eventos = [...l].sort((a, b) => a.fecha.localeCompare(b.fecha)); return { e: eventos[0], eventos, dias: eventos.map(x => x.fecha) }; });
}
// LOS DÍAS SEGUIDOS SIN NADA DE UNA PERSONA, EN UN RENGLÓN (25 dic): de quien no hay nada cuatro días seguidos o más se dice una vez, no una por día. Con pocos
// días cada uno pudo ser por otra cosa y va solo. `lista`: [{ t, fecha }], por persona y en orden. → [{ t, desde, hasta, dias }]
export function enTramos(lista = [], minimo = 4) {
  const juntos = []; for (const x of lista) { const u = juntos[juntos.length - 1]; if (u && u.t.id === x.t.id && sumarDias(u.fechas[u.fechas.length - 1], 1) === x.fecha) u.fechas.push(x.fecha); else juntos.push({ t: x.t, fechas: [x.fecha] }); }
  return juntos.flatMap(({ t, fechas }) => (fechas.length >= minimo ? [{ t, desde: fechas[0], hasta: fechas[fechas.length - 1], dias: fechas.length }] : fechas.map(f => ({ t, desde: f, hasta: f, dias: 1 }))));
}

// ── Cuadrillas y temporales: a quién se le entrega ─────────────────────────
// Una cuadrilla = una cuenta, la de su responsable. Un temporal independiente =
// su propia cuenta. `partes`: los pagos que salen de `costoDeCuadrillas`.
const llaveDe = (s) => limpio(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ");
export function cuentasDeCuadrillas(partes, { desde, hasta } = {}) {
  const m = new Map();
  for (const p of partes || []) {
    if (p.clase !== "pago" || (desde && p.fecha < desde) || (hasta && p.fecha > hasta)) continue;
    const ind = !!p.independiente;
    const id = ind ? `ind:${llaveDe(p.persona)}` : `cq:${p.cuadrillaId || llaveDe(p.cuadrilla)}`;
    if (!m.has(id)) m.set(id, { a: { tipo: ind ? "independiente" : "cuadrilla", id, nombre: ind ? p.persona : p.cuadrilla }, responsable: ind ? "" : p.responsable, renglones: [], integrantes: new Set(), corresponde: 0 });
    const c = m.get(id); c.renglones.push(p); c.corresponde = sumarDinero(c.corresponde, p.monto);
    if (!p.grupo) c.integrantes.add(p.persona);
    if (!ind && p.responsable) c.responsable = p.responsable;
  }
  return [...m.values()].map(c => ({ ...c, integrantes: [...c.integrantes] })).sort((x, y) => x.a.nombre.localeCompare(y.a.nombre));
}

// ── Los pagos ──────────────────────────────────────────────────────────────
// `ademas`: esa semana ya venía pagada en la raya de Excel y esto es ADEMÁS de aquello (la diferencia). Sin la marca, el pago de la app y el
// renglón de la raya son el mismo dinero (`entregasDeLaRaya`, dineroMovido.js).
export function registrarPago({ permitido, a, desde, hasta, monto, medio, recibe = "", comprobante = null, nota = "", corresponde = null, ademas = false, quien, cuando, fecha, azar }) {
  const m = Number(monto);
  { const no = negado(quien, permitido, "Un pago lo registra un administrador."); if (no) return { ok: false, dice: no }; }
  if (!a?.id || !a?.tipo) return { ok: false, dice: "Falta decir a quién se le pagó." };
  if (!desde || !hasta) return { ok: false, dice: "Falta la semana que se está pagando." };
  if (!(m > 0)) return { ok: false, dice: "Falta cuánto se entregó." };
  if (!MEDIOS_DE_PAGO[medio]) return { ok: false, dice: "Falta por qué medio se pagó." };
  if (a.tipo === "cuadrilla" && !limpio(recibe)) return { ok: false, dice: "Falta el nombre del responsable que recibió el dinero." };
  const avisos = [];
  if (corresponde != null && m > corresponde + 0.004) avisos.push(`Se están entregando ${fmt(m)} y de esa semana quedaban ${fmt(corresponde)} pendientes. Se registra igual; revisa que no sea un pago doble.`);
  if (!comprobante) avisos.push("Quedó sin comprobante. Se puede pagar así, pero no hay con qué probar la entrega.");
  return { ok: true, avisos, evento: nuevoEvento({ tipo: T_PAGO, cuando, fecha, quien, azar, datos: { a: { tipo: a.tipo, id: a.id, nombre: limpio(a.nombre) }, desde, hasta, monto: Math.round(m * 100) / 100, medio, recibe: limpio(recibe), ...(comprobante ? { comprobante } : {}), nota: limpio(nota), ...(ademas ? { ademas: true } : {}) } }) };
}
// Un mismo pago en partes: lo dispersado (por transferencia) y lo que se entrega en efectivo, en una sola captura. Cada
// parte es su propio pago con su medio —el flujo y la conciliación del banco ven cada una donde sí pasó— y el aviso de
// «más de lo pendiente» se hace sobre la suma.
export function registrarPagoEnPartes({ partes = [], corresponde = null, azar, ...resto }) {
  const vivas = (partes || []).filter(p => Number(p.monto) > 0);
  if (!vivas.length) return { ok: false, dice: "Falta cuánto se entregó." };
  const eventos = []; let k = 0;
  for (const p of vivas) {
    const r = registrarPago({ ...resto, monto: p.monto, medio: p.medio, corresponde: null, azar: azar != null ? azar + (k++) / 1e9 : undefined });
    if (!r.ok) return r;
    eventos.push(r.evento);
  }
  const total = sumarDinero(eventos.map(e => e.datos.monto)), avisos = [];
  if (corresponde != null && total > corresponde + 0.004) avisos.push(`Se están entregando ${fmt(total)} y de esa semana quedaban ${fmt(corresponde)} pendientes. Se registra igual; revisa que no sea un pago doble.`);
  if (!resto.comprobante) avisos.push("Quedó sin comprobante. Se puede pagar así, pero no hay con qué probar la entrega.");
  return { ok: true, eventos, total, avisos };
}
// ── EL SÁBADO DE UN JALÓN (Luis, 7 dic: «la mayoría son en parte con dispersión por transferencia, pero todos tienen
// efectivo»). Se propone, por persona, lo que se le dispersó la semana pasada como transferencia (sin pasar de lo que
// falta) y el resto en efectivo; una persona lo revisa y lo registra todo con un toque. NO toca los abonos a préstamo:
// esos se aplican antes, en el renglón de cada quien, y nunca se descuentan solos.
//   renglones: [{ a, pendiente }] · anteriores: pagos de la semana anterior (`comoSePago`: los de la app, y los de la raya de Excel, que sólo traen de quién son)
//   sinDecir: a quién se le dispersó en la raya con un nombre que nadie ha ligado. Si uno, y sólo uno, de la lista se llama igual (`llave`), va en su
//   renglón como pregunta (`quiza`: lo que se le dispersó y lo que se propone, sin pasar de lo que falta); no se le pone solo.
export function propuestaDePagos(renglones = [], { anteriores = [], sinDecir = [], llave = String } = {}) {
  const transfPrevia = (a) => sumarDinero(anteriores.filter(p => p.datos?.a?.id === a.id && (!p.datos.a.tipo || p.datos.a.tipo === a.tipo) && p.datos.medio === "transferencia").map(p => p.datos.monto));
  const seLlaman = (n) => renglones.filter(r => llave(r.a.nombre) === n).length, quizaDe = (r) => { const n = llave(r.a.nombre), x = sinDecir.filter(s => llave(s.nombre) === n); return x.length === 1 && seLlaman(n) === 1 && x[0].transferencia > 0 ? { nombre: x[0].nombre, transferencia: Math.min(x[0].transferencia, r.pendiente), disperso: x[0].transferencia } : null; };
  return renglones.filter(r => r.pendiente > 0.004).map(r => {
    const antes = transfPrevia(r.a), transferencia = antes > 0 ? Math.min(antes, r.pendiente) : 0;
    return { a: r.a, quiza: antes > 0 ? null : quizaDe(r), pendiente: r.pendiente, debe: r.debe || 0, acuerdo: r.acuerdo || "", transferencia, efectivo: sumarDinero(r.pendiente, -transferencia), deLaSemanaPasada: antes > 0, recortada: antes > r.pendiente + 0.004 };
  });
}
// La lista con lo que la persona escribió encima (`escrito`: { id: { transferencia?, efectivo? } }, sólo lo que tocó). Lo propuesto se arma cada vez de lo
// que hay: con la lista abierta, un abono, un pago o una ausencia puestos después le llegan (25 dic: pagaba lo de antes). El efectivo que nadie tocó es
// lo que falte después de la transferencia.
export const conLoEscrito = (filas = [], escrito = {}) => filas.map(f => { const e = escrito[f.a.id] || {}, t = e.transferencia ?? (f.transferencia ? String(f.transferencia) : "");
  return { ...f, transferencia: t, efectivo: e.efectivo ?? String(Math.max(0, sumarDinero(f.pendiente, -Math.max(0, Number(t) || 0)))) }; });
// Registrar los pagos de todos. Cada persona queda con SUS pagos (uno por medio), como si se hubieran registrado uno por
// uno: la base valida cada uno con la cuenta de quien los registra. Una fila en cero se salta.
export function registrarPagosDeTodos({ filas = [], desde, hasta, permitido, quien, cuando, fecha, azar }) {
  const eventos = [], avisos = []; let k = 0, personas = 0;
  for (const f of filas) {
    const partes = [{ medio: "transferencia", monto: Number(f.transferencia) || 0 }, { medio: "efectivo", monto: Number(f.efectivo) || 0 }];
    if (partes.some(p => p.monto < 0)) return { ok: false, dice: `A ${f.a.nombre} le quedó un importe negativo: revísalo.` };
    if (!partes.some(p => p.monto > 0)) continue;
    const r = registrarPagoEnPartes({ permitido, a: f.a, desde, hasta, partes, corresponde: f.pendiente, nota: "Pago de la semana, registrado con los de todos", quien, cuando, fecha, azar: azar != null ? azar + (k += 10) / 1e7 : undefined });
    if (!r.ok) return { ok: false, dice: `${f.a.nombre}: ${r.dice}` };
    eventos.push(...r.eventos); personas++;
    avisos.push(...r.avisos.filter(x => !/sin comprobante/.test(x)).map(x => `${f.a.nombre}: ${x}`));
  }
  if (!eventos.length) return { ok: false, dice: "No hay ningún importe que registrar." };
  return { ok: true, eventos, personas, avisos, total: sumarDinero(eventos.map(e => e.datos.monto)), porMedio: entregadoPorMedio(eventos) };
}
// LA LISTA DE RAYA FIRMADA es el comprobante de la semana (Luis, 7 dic: los recibos de nómina no se firman; se firma la
// lista). Su foto se guarda como un hecho de la semana: otra foto después es otra versión y la de antes se queda.
export const T_LISTA_FIRMADA = "lista_firmada";
export function guardarListaFirmada({ desde, hasta, foto, nota = "", quien, cuando, fecha, azar }) {
  if (!desde || !hasta) return { ok: false, dice: "Falta la semana." };
  if (!foto) return { ok: false, dice: "Falta la foto de la lista firmada." };
  return { ok: true, evento: nuevoEvento({ tipo: T_LISTA_FIRMADA, cuando, fecha, quien, azar, datos: { desde, hasta, foto, nota: limpio(nota) } }) };
}
export const listasFirmadasDe = (eventos, desde, hasta) => vigentes(eventos).filter(e => e.tipo === T_LISTA_FIRMADA && e.datos.desde === desde && e.datos.hasta === hasta).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)));
// Lo entregado en la semana, por medio: la hoja que se firma enseña aparte lo dispersado y lo que se dio en efectivo.
export function entregadoPorMedio(pagos = []) {
  const r = { transferencia: 0, efectivo: 0, otro: 0 };
  for (const p of pagos) { const k = p.datos?.medio === "transferencia" ? "transferencia" : p.datos?.medio === "efectivo" ? "efectivo" : "otro"; r[k] = sumarDinero(r[k], p.datos?.monto || 0); }
  return r;
}

// ── Los préstamos en la hoja de la semana ──────────────────────────────────
// Lo que una persona debía al terminar una semana: lo entregado hasta ese día menos lo abonado hasta ese día. El abono
// descontado de una semana cuenta en ESA semana aunque se capture después; lo de antes de la app, desde su fecha de corte.
export function deudaAlCierre(prestamos = [], trabajadorId, hasta) {
  let total = 0;
  for (const p of prestamos || []) {
    if (p.trabajadorId !== trabajadorId || p.cancelado || p.estado === "rechazado") continue;
    if (!p._deEventos) { if ((p.fecha || "") <= hasta) total = sumarDinero(total, Math.max(0, sumarDinero(p.monto || 0, -(p.abonado || 0)))); continue; }
    const entregado = p.saldoInicial ? ((p.saldoInicial.fechaCorte || "") <= hasta ? p.monto || 0 : 0) : sumarDinero((p.entregas || []).filter(e => (e.fecha || "") <= hasta).map(e => e.monto));
    const abonado = sumarDinero((p._abonos || []).filter(a => ((a.semana ? a.semana.hasta : a.fecha) || "") <= hasta).map(a => a.monto));
    total = sumarDinero(total, Math.max(0, sumarDinero(entregado, -abonado)));
  }
  return total;
}
// Lo que se le prestó en la semana (no lo que ya debía): cuánto, cómo se entregó y en cuántas semanas lo paga.
export function prestadoEnLaSemana(prestamos = [], trabajadorId, desde, hasta) {
  return (prestamos || []).filter(p => p._deEventos && !p.saldoInicial && p.trabajadorId === trabajadorId && !p.cancelado)
    .flatMap(p => (p.entregas || []).filter(e => e.fecha >= desde && e.fecha <= hasta).map(e => ({ monto: e.monto, medio: e.medio, abonoSemanal: p.autorizacion?.abonoSemanal ?? null, condiciones: p.autorizacion?.condiciones || "" })));
}
export const pagosA = (eventos, a, { desde, hasta } = {}) => vigentes(eventos).filter(e => e.tipo === T_PAGO && e.datos.a.id === a.id && e.datos.a.tipo === a.tipo && (!desde || e.datos.desde === desde) && (!hasta || e.datos.hasta === hasta));
// Lo que corresponde, lo entregado y lo que falta. `descuentos`: lo que no se le entrega aunque lo ganó (retención, abono a su préstamo).
export function saldoDe({ corresponde, descuentos = 0, pagos = [] }) {
  const neto = sumarDinero(corresponde, -descuentos), entregado = sumarDinero(pagos.map(p => p.datos.monto));
  const pendiente = Math.round((neto - entregado) * 100) / 100;
  return { corresponde, descuentos, neto, entregado, pendiente, estado: entregado === 0 ? (neto > 0 ? "sin_pagar" : "nada") : pendiente > 0.004 ? "parcial" : pendiente < -0.004 ? "de_mas" : "pagado" };
}

// UN ABONO ESCRITO Y SIN PONER NO ES UN ABONO (25 dic). Lo que se escribía en el renglón de alguien bajaba el total a pagar, salía en la hoja que se
// firma y en el cierre, y el préstamo seguía igual; y «Pagar a todos» pagaba completo. Cuenta hasta que se pone (`abonar`). Aquí sólo se limita, en
// centavos: ni más de lo que debe, ni más de lo que le queda de lo que ganó.
export const abonoPorPoner = (escrito, { mo = 0, retencion = 0, yaDescontado = 0, saldoPrestamo = 0 } = {}) =>
  Math.max(0, Math.min(Math.round((Number(escrito) || 0) * 100) / 100, saldoPrestamo, Math.max(0, sumarDinero(mo, -retencion, -yaDescontado))));

// ── Abonos a un préstamo: cada uno es un movimiento ────────────────────────
// El saldo de un préstamo NO se escribe: se calcula de sus abonos. Cada abono es
// un evento (`abono_prestamo`) con su propio identificador, así que dos aparatos
// sin señal que abonan al mismo préstamo dejan DOS abonos (los dos cuentan, y
// ninguno pisa al otro), y el mismo abono subido dos veces es uno solo. Un abono
// mal capturado se cancela o se corrige como cualquier evento: queda su historial.
// `abonado` en el préstamo guardado es sólo el punto de partida (lo que ya traía).
export const T_ABONO = "abono_prestamo";
export const abonosDe = (eventos, prestamoId) => vigentes(eventos).filter(e => e.tipo === T_ABONO && (!prestamoId || e.datos.prestamoId === prestamoId));
// Los préstamos con su saldo calculado. `eventos`: basta pasar los de tipo abono.
export function saldosDePrestamos(prestamos, eventos) {
  const por = new Map();
  for (const e of abonosDe(eventos)) { if (!por.has(e.datos.prestamoId)) por.set(e.datos.prestamoId, []); por.get(e.datos.prestamoId).push(e); }
  return (prestamos || []).map(p => {
    const evs = (por.get(p.id) || []).sort((a, b) => a.cuando.localeCompare(b.cuando));
    if (evs.length === 0) return p;
    const abonado = sumarDinero(p.abonado || 0, evs.map(e => e.datos.monto)), saldo = sumarDinero(p.monto || 0, -abonado);
    return { ...p, abonado, estado: saldo <= 0 || p.estado === "pagado" ? "pagado" : p.estado, _abonadoBase: p.abonado || 0, _estadoBase: p.estado, _abonos: evs.map(e => ({ ev: e.id, fecha: e.fecha, monto: e.datos.monto, semana: e.datos.semana || null, nota: e.datos.nota || "", por: e.quien?.nombre || "" })),
      // Se abonó más de lo que debía (dos aparatos a la vez, por ejemplo): no se recorta ni se esconde.
      ...(saldo < -0.004 ? { _deMas: -saldo } : {}) };
  });
}
// Al guardar el préstamo (cancelarlo, editar su nota) no se guarda lo calculado: su `abonado` y su `estado` de base se quedan como estaban.
export function paraGuardarPrestamo(p) {
  if (!p || p._abonos === undefined) return p;
  const { _abonadoBase, _estadoBase, _abonos, _deMas, ...resto } = p;
  return { ...resto, abonado: _abonadoBase, estado: _estadoBase };
}
// Abonar a los préstamos de una persona, el más viejo primero. `prestamos`: los suyos, activos, YA con saldo calculado.
// `semana` { desde, hasta }: si el abono sale de lo que ganó esa semana (así lo encuentra el cálculo de la semana, sin importar el orden).
export function abonar({ permitido, prestamos, monto, semana = null, nota = "", quien, cuando, fecha, azar }) {
  let resto = Math.round(Number(monto) * 100) / 100; const eventos = []; let k = 0;
  { const no = negado(quien, permitido, "Un abono a un préstamo lo registra un administrador."); if (no) return { ok: false, dice: no }; }
  if (!(resto > 0)) return { ok: false, dice: "Falta cuánto se abona." };
  for (const pr of [...(prestamos || [])].sort((a, b) => (a.fecha || "").localeCompare(b.fecha || ""))) {
    const saldo = Math.max(0, sumarDinero(pr.monto || 0, -(pr.abonado || 0))), abono = Math.min(saldo, resto);
    if (!(abono > 0)) continue;
    eventos.push(nuevoEvento({ tipo: T_ABONO, cuando, fecha, quien, azar: azar != null ? azar + (k++) / 1e9 : undefined, datos: { prestamoId: pr.id, trabajadorId: pr.trabajadorId, monto: abono, ...(semana ? { semana: { desde: semana.desde, hasta: semana.hasta } } : {}), nota: limpio(nota) } }));
    resto = sumarDinero(resto, -abono);
  }
  if (eventos.length === 0) return { ok: false, dice: "Esa persona no tiene saldo de préstamo al que abonarle." };
  return { ok: true, eventos, abonado: sumarDinero(eventos.map(e => e.datos.monto)), sobrante: resto, avisos: resto > 0 ? [`Sobraron ${fmt(resto)}: no se abona más de lo que debe.`] : [] };
}
// Lo abonado por una persona con cargo a UNA semana. (Lee también los abonos que antes se anotaban dentro del préstamo.)
export const abonosDeSemana = (eventos, prestamos, trabajadorId, desde, hasta) => abonosDe(eventos).filter(e => e.datos.trabajadorId === trabajadorId && e.datos.semana?.desde === desde && e.datos.semana?.hasta === hasta).map(e => ({ id: e.id, fecha: e.fecha, monto: e.datos.monto, prestamoId: e.datos.prestamoId }))
  .concat((prestamos || []).filter(p => p.trabajadorId === trabajadorId && !p.cancelado).flatMap(p => (p.abonos || []).filter(a => a.semana?.desde === desde && a.semana?.hasta === hasta).map(a => ({ ...a, prestamoId: p.id }))));

// ── Recibos internos ───────────────────────────────────────────────────────
// Un recibo emitido no se modifica. Si algo cambia, se emite OTRO, con el
// número de versión siguiente y diciendo a cuál sustituye; el anterior se queda.
export const LEYENDA_RECIBO = "Recibo interno de control. No es un CFDI de nómina ni sustituye ningún comprobante o documento que la ley exija.";
export const LEYENDA_CUADRILLA = "Constancia de entrega al responsable de la cuadrilla. No acredita el pago individual a cada integrante ni sustituye las obligaciones laborales o fiscales que correspondan.";
export const recibosDe = (eventos, a, { desde, hasta } = {}) => vigentes(eventos).filter(e => e.tipo === T_RECIBO && e.datos.a.id === a.id && e.datos.a.tipo === a.tipo && (!desde || e.datos.desde === desde) && (!hasta || e.datos.hasta === hasta)).sort((x, y) => x.datos.version - y.datos.version);
export function emitirRecibo({ permitido, eventos, a, clase, desde, hasta, conceptos, saldo, pagos = [], autorizaciones = [], responsable = "", motivo = "", pdf = null, quien, cuando, fecha, azar }) {
  { const no = negado(quien, permitido, "Un recibo lo emite un administrador."); if (no) return { ok: false, dice: no }; }
  if (!a?.id || !CLASES_DE_PERSONAL[clase]) return { ok: false, dice: "Falta decir de quién es el recibo." };
  if (!Array.isArray(conceptos) || conceptos.length === 0) return { ok: false, dice: "No hay nada que recibir en esa semana." };
  const previos = recibosDe(eventos, a, { desde, hasta }); const ultimo = previos[previos.length - 1];
  if (ultimo && !limpio(motivo)) return { ok: false, dice: "Ya hay un recibo de esa semana. Para emitir otro hay que decir qué cambió." };
  const version = (ultimo?.datos.version || 0) + 1;
  return { ok: true, evento: nuevoEvento({ tipo: T_RECIBO, cuando, fecha, quien, azar, origen: ultimo?.id || null, relacion: ultimo ? "sustituye" : null,
    datos: { a: { tipo: a.tipo, id: a.id, nombre: limpio(a.nombre) }, clase, desde, hasta, version, sustituye: ultimo ? ultimo.datos.version : null, motivo: limpio(motivo), responsable: limpio(responsable),
      // La foto del momento: lo que decía cuando se emitió. Lo que cambie después NO lo cambia.
      conceptos: conceptos.map(c => ({ fecha: c.fecha, que: c.que, monto: c.monto, como: c.como || "" })), saldo: { ...saldo },
      pagos: pagos.map(p => ({ ev: p.id, fecha: p.fecha, monto: p.datos.monto, medio: p.datos.medio, recibe: p.datos.recibe || "", comprobante: p.datos.comprobante || null })), autorizaciones,
      leyenda: clase === "cuadrilla" ? LEYENDA_CUADRILLA : LEYENDA_RECIBO,
      // El archivo PDF de ESTA versión (lo arma quien llama, con `pdf(datos)`): se guarda junto con la foto de los datos.
      ...(typeof pdf === "function" ? { pdf: pdf({ version, sustituye: ultimo ? ultimo.datos.version : null, motivo: limpio(motivo) }) } : {}) } }) };
}
// ¿Lo que dice el último recibo sigue siendo lo que hoy se calcula? Si no, se avisa: el recibo NO se cambia solo.
export function reciboAlDia(recibo, saldoHoy) {
  if (!recibo) return { hay: false };
  const s = recibo.datos.saldo;
  const cambio = Math.abs((s.corresponde || 0) - saldoHoy.corresponde) > 0.004 || Math.abs((s.entregado || 0) - saldoHoy.entregado) > 0.004;
  return { hay: true, alDia: !cambio, dice: cambio ? `El recibo versión ${recibo.datos.version} decía ${fmt(s.corresponde)} ganado y ${fmt(s.entregado)} entregado; hoy son ${fmt(saldoHoy.corresponde)} y ${fmt(saldoHoy.entregado)}. El recibo no se cambia: si hace falta, se emite otro.` : "" };
}

// ── Horas adicionales: registradas no es reconocidas, y reconocidas no es pagadas ──
export function reconocerHoras({ permitido, trabajadorId, desde, hasta, horas, tratamiento, autorizo, quien, cuando, fecha, azar }) {
  const h = Number(horas);
  { const no = negado(quien, permitido, "Reconocer horas lo hace un administrador."); if (no) return { ok: false, dice: no }; }
  if (!trabajadorId || !desde || !hasta) return { ok: false, dice: "Falta de quién y de qué fechas." };
  if (!(h > 0)) return { ok: false, dice: "Falta cuántas horas se reconocen." };
  if (!limpio(tratamiento)) return { ok: false, dice: "Falta decir qué se va a hacer con ellas." };
  if (!limpio(autorizo)) return { ok: false, dice: "Falta quién lo autoriza." };
  return { ok: true, evento: nuevoEvento({ tipo: T_HORAS, cuando, fecha, quien, azar, datos: { trabajadorId, desde, hasta, horas: h, tratamiento: limpio(tratamiento), autorizo: limpio(autorizo) } }) };
}
// Por trabajador: lo registrado (sale solo de las marcas), lo reconocido, y lo que sigue sin tratar.
export function cuentaDeHoras(adicionales, eventos, { trabajadorId, desde, hasta } = {}) {
  const mias = (adicionales || []).filter(h => (!trabajadorId || h.trabajadorId === trabajadorId) && (!desde || h.fecha >= desde) && (!hasta || h.fecha <= hasta));
  const rec = vigentes(eventos).filter(e => e.tipo === T_HORAS && (!trabajadorId || e.datos.trabajadorId === trabajadorId) && (!desde || e.datos.hasta >= desde) && (!hasta || e.datos.desde <= hasta));
  const registradas = mias.reduce((s, h) => s + h.minutos, 0), reconocidas = Math.round(rec.reduce((s, e) => s + e.datos.horas, 0) * 60);
  return { dias: mias, registradas, reconocidas, sinTratar: Math.max(0, registradas - reconocidas), reconocimientos: rec.map(e => ({ ev: e.id, ...e.datos, por: e.quien?.nombre || "" })) };
}
export { rastroDe };
