// ════════════════════════════════════════════════════════════════════════
//  EL DÍA QUE NO SE TRABAJÓ PARA NADIE (Luis y Migue, 23 dic 2026)
//
//  Dos casos: un festivo de ley (festivos.js) o un día que en el rancho no se trabajó (llovió, la fiesta del pueblo). Antes
//  se decía persona por persona: 22 veces «descanso autorizado». Aquí se dice UNA vez y queda en cada quien que no tenga
//  NADA registrado ese día, con la misma ausencia pagada de siempre (`registrarAusencia`): se paga en su semana y su costo
//  sigue la regla de los festivos o de los descansos. No es otra cuenta.
//
//  Lo que no se hace solo:
//   · poner el descanso: se propone, y lo toca una persona (se puede dejar puesto desde antes);
//   · pagar el doble a quien sí trabajó en un festivo de ley (LFT, art. 75): se dice cuánto es, y lo decide quien autoriza
//     cómo se paga un día (`decidirJornada`, con nombre y motivo). Su costo se va a la parcela donde trabajó.
//  Un festivo no gasta un día de vacaciones (art. 76: se cuentan en días laborables): si alguien tiene vacaciones puestas
//  ese día, se dice y se cambia con historial.
// ════════════════════════════════════════════════════════════════════════
import { festivoEn, festivosEntre } from "./festivos.js";
import { registradosPorDia, ausenciasDe, registrarAusencia, leToca, T_AUSENCIA } from "./pagos.js";
import { decidirJornada, decisionesDeJornada, TIPO_ASIGNACION } from "./cuadrillas.js";
import { TIPO_MARCA } from "./checador.js";
import { corregirEvento, cancelarEvento, vigentes } from "./eventos.js";
import { sueldoVigente, sumarDinero, sumarDias, diaConNombre, diaDeLaSemana } from "./calculos.js";

export const juntos = (l) => (l.length <= 1 ? l.join("") : `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}`);

// DE QUIÉN NO HAY NADA EN TODA LA SEMANA, aunque de los demás sí (25 dic): ponerle ese día es pagárselo, y puede que no esté viniendo. Se dice y se
// pregunta por ellos aparte. Un festivo o un descanso que se puso a todos no dice que alguien esté viniendo; con un solo día registrado todavía no se sabe.
function sinNadaEnLaSemana(faltan, fecha, { personas, eventos, actividades, asistencia }) {
  const lunes = sumarDias(fecha, 1 - diaDeLaSemana(fecha)), { por } = registradosPorDia({ personas, actividades, asistencia, desde: lunes, hasta: sumarDias(lunes, 6), eventos: eventos.filter(e => !(e.tipo === T_AUSENCIA && ["festivo", "descanso"].includes(e.datos?.clase))) });
  const dias = [...por.keys()].filter(f => f !== fecha), sin = dias.length < 2 ? [] : faltan.filter(p => dias.filter(f => leToca(p, f) && (!p.fechaIngreso || p.fechaIngreso <= f)).length > 1 && !dias.some(f => por.get(f).has(p.id)));
  return sin;
}
// Cómo está ese día: a quién le falta (le tocaba venir y no tiene nada), a quién ya se le puso, quién tiene vacaciones y
// quién sí trabajó (con lo que se le pagaría si se le da el doble, y si alguien ya lo decidió).
export function comoEstaElDia({ fecha, personas = [], eventos = [], actividades = [], asistencia = [] }) {
  const { gente, por } = registradosPorDia({ personas, eventos, actividades, asistencia, desde: fecha, hasta: fecha });
  const algo = por.get(fecha) || new Set(), aus = ausenciasDe(eventos, { desde: fecha, hasta: fecha }), conAus = new Set(aus.map(e => e.datos.trabajadorId)), dec = decisionesDeJornada(eventos);
  // En el orden de la lista: los registros se guardan en el mismo instante y salían en cualquier orden (24 dic).
  const lugar = new Map(gente.map((p, i) => [p.id, i])), deClase = (c) => aus.filter(e => e.datos.clase === c && lugar.has(e.datos.trabajadorId)).sort((a, b) => lugar.get(a.datos.trabajadorId) - lugar.get(b.datos.trabajadorId));
  // Cómo se paga un día se decide sobre su JORNADA (que checó o que se le pintó el día). A quien sólo se le tecleó una
  // actividad en otra pantalla, o hizo un destajo, esa decisión no le movería el pago: se le da como bono, y se dice.
  const conJornada = new Set(vigentes(eventos).filter(e => e.fecha === fecha && (e.tipo === TIPO_MARCA || e.tipo === TIPO_ASIGNACION)).flatMap(e => [e.datos?.trabajadorId, ...(e.datos?.trabajadorIds || [])]));
  const faltan = gente.filter(p => !algo.has(p.id) && leToca(p, fecha) && (!p.fechaIngreso || p.fechaIngreso <= fecha));
  return {
    fecha, festivo: festivoEn(fecha), faltan, sinSemana: sinNadaEnLaSemana(faltan, fecha, { personas, eventos, actividades, asistencia }),
    puestos: deClase("festivo"), vacaciones: deClase("vacaciones"),
    trabajaron: gente.filter(p => algo.has(p.id) && !conAus.has(p.id)).map(p => {
      const sueldo = sueldoVigente(p, fecha).sueldo, porDia = (p.modalidadPago || "dia") === "dia" && conJornada.has(p.id);
      return { persona: p, porDia, sueldo, doble: porDia ? sumarDinero(sueldo, sueldo) : null, decidido: dec.get(`${p.id}|${fecha}`)?.datos.pago || null };
    }),
  };
}

// Poner ese día como descansado y pagado a quien no tiene nada registrado. `causa`: por qué no se trabajó (en un festivo de
// ley ya se sabe). Un registro por persona: si alguien sí vino, se le quita sólo a él.
// `menos`: a quienes no (de quien no hay nada en toda la semana, si así se contesta).
export function ponerDiaSinTrabajo({ dia, causa = "", menos = [], quien, cuando, azar, semanaCerrada = false }) {
  const { fecha, festivo } = dia || {}, faltan = (dia?.faltan || []).filter(p => !menos.includes(p.id)), fuera = (dia?.faltan || []).filter(p => menos.includes(p.id)).map(p => p.nombre);
  if (!fecha) return { ok: false, dice: "Falta de qué día se trata." };
  if (semanaCerrada) return { ok: false, dice: "Esa semana ya está cerrada. Para cambiarla hay que reabrirla (con motivo)." };
  if (!faltan?.length) return { ok: false, dice: "Ese día no hay a quién ponérselo: todos tienen algo registrado." };
  const eventos = []; let k = 0;
  for (const p of faltan) {
    const r = registrarAusencia({ trabajadorId: p.id, desde: fecha, clase: festivo ? "festivo" : "descanso", causa: causa || festivo?.nombre || "", autorizo: quien?.nombre || "", quien, cuando, capturado: cuando, azar: azar != null ? azar + (k++) / 1e7 : undefined });
    if (!r.ok) return r;
    eventos.push(...r.eventos);
  }
  return { ok: true, eventos, dice: `Listo: el ${diaConNombre(fecha)} queda como ${festivo ? `festivo (${festivo.nombre})` : "descanso pagado"} para ${eventos.length === 1 ? "una persona" : `${eventos.length} personas`}. Se les paga su día y no se le carga a ninguna parcela.${fuera.length ? ` A ${juntos(fuera)} no se ${fuera.length === 1 ? "le" : "les"} puso.` : ""}` };
}
// Siempre sí se trabajó: se quita a todos, con motivo. Queda cancelado, no borrado.
export function quitarDiaSinTrabajo({ dia, motivo, quien, cuando, semanaCerrada = false }) {
  if (semanaCerrada) return { ok: false, dice: "Esa semana ya está cerrada. Para cambiarla hay que reabrirla (con motivo)." };
  if (!dia?.puestos?.length) return { ok: false, dice: "Ese día no está puesto como festivo a nadie." };
  const cambios = [];
  for (const e of dia.puestos) { const r = cancelarEvento(e, { motivo, quien, cuando }); if (!r.ok) return r; cambios.push(r.evento); }
  return { ok: true, cambios };
}
// A quien tenía vacaciones ese día: el festivo no le gasta una. Se corrige con historial (la vacación queda «corregida»).
export function vacacionesPorFestivo({ dia, quien, cuando, azar, semanaCerrada = false }) {
  if (!dia?.festivo) return { ok: false, dice: "Ese día no es de descanso obligatorio." };
  if (semanaCerrada) return { ok: false, dice: "Esa semana ya está cerrada. Para cambiarla hay que reabrirla (con motivo)." };
  if (!dia.vacaciones.length) return { ok: false, dice: "Ese día nadie tiene vacaciones puestas." };
  const pares = []; let k = 0;
  for (const e of dia.vacaciones) {
    const r = corregirEvento(e, { datos: { clase: "festivo", paga: true, causa: dia.festivo.nombre } }, { motivo: `Es festivo de ley (${dia.festivo.nombre}): no gasta un día de vacaciones`, quien, cuando, azar: azar != null ? azar + (k++) / 1e7 : undefined });
    if (!r.ok) return r;
    pares.push({ anterior: r.anterior, nuevo: r.nuevo });
  }
  return { ok: true, pares };
}
// Quién trabajó en un festivo de ley: se decide UNA vez para los que faltan. `pago`: "festivo" (su día y además el doble,
// lo que pide la ley) o "completo" (como un día cualquiera; ahí se pide el porqué).
export function decidirFestivoTrabajado({ dia, pago, motivo = "", permitido, quien, cuando, azar, semanaCerrada = false }) {
  if (!dia?.festivo) return { ok: false, dice: "Ese día no es de descanso obligatorio." };
  const faltan = dia.trabajaron.filter(t => t.porDia && !t.decidido); if (!faltan.length) return { ok: false, dice: "Ya está decidido para todos los que trabajaron ese día." };
  const eventos = []; let k = 0;
  for (const t of faltan) {
    const r = decidirJornada({ permitido, trabajadorId: t.persona.id, fecha: dia.fecha, situacion: "festivo", pago, motivo: String(motivo).trim() || (pago === "festivo" ? `Trabajó en ${dia.festivo.nombre}, descanso de ley (LFT, art. 75)` : ""), quien, cuando, azar: azar != null ? azar + (k++) / 1e7 : undefined, semanaCerrada });
    if (!r.ok) return r;
    eventos.push(r.evento);
  }
  return { ok: true, eventos, deMas: pago === "festivo" ? sumarDinero(faltan.map(t => t.doble)) : 0 };
}

// Qué festivos se enseñan hoy: los de los próximos días (se puede dejar puesto) y los que acaban de pasar, mientras algo
// falte por decir. De un festivo en que nadie de los que faltan tiene por qué venir (un domingo) no se pregunta nada, ni de
// uno en que el rancho todavía no llevaba aquí su trabajo (nada registrado en las dos semanas de antes).
// Los que pasaron se recuerdan ésta y la semana pasada completas, como cualquier día sin registrar (`elTrabajoDeHoy`).
export const ANTES = 3;
export function festivosPorDecir({ hoy, antes = ANTES, ...resto }) {
  return festivosEntre(sumarDias(hoy, -6 - diaDeLaSemana(hoy)), sumarDias(hoy, antes)).filter(f => registradosPorDia({ ...resto, desde: sumarDias(f.fecha, -14), hasta: f.fecha }).por.size > 0)
    .map(f => comoEstaElDia({ fecha: f.fecha, ...resto })).filter(faltaDecir);
}
// Puesto a los demás, de quien no hay nada en toda la semana ya no se sigue preguntando.
export const faltaDecir = (d) => !!d && (d.faltan.length > (d.puestos.length ? (d.sinSemana || []).length : 0) || (!!d.festivo && (d.vacaciones.length > 0 || d.trabajaron.some(t => t.porDia && !t.decidido))));
