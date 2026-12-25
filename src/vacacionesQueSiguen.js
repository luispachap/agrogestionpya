// ════════════════════════════════════════════════════════════════════════
//  ¿SIGUEN DE VACACIONES? (25 dic 2026)
//
//  Las vacaciones se ponen por día. Al ensayar la primera raya que se paga en la
//  app, ocho personas las tenían puestas hasta el miércoles y el sábado no tenían
//  nada: ese día no se les pagaba, y decirlo era abrir la hoja de cada una.
//
//  Se le pregunta a quien lleva el rancho, una vez por todos: de quien el último
//  día en que hay algo suyo fue de vacaciones y ese día no tiene nada registrado.
//  No pone nada sola: propone, y lo contesta una persona (con su nombre).
// ════════════════════════════════════════════════════════════════════════
import { festivoEn } from "./festivos.js";
import { registradosPorDia, ausenciasDe, registrarAusencia, leToca, T_AUSENCIA } from "./pagos.js";
import { vigentes } from "./eventos.js";
import { sumarDias, diaConNombre, juntar } from "./calculos.js";

// Un festivo o un descanso que se puso a todos no dice que alguien haya regresado.
const PUESTO_A_TODOS = ["festivo", "descanso"];

// [{ id, nombre, el }] — `el`: el último día en que hay algo de esa persona, que fue de vacaciones.
// Un festivo no gasta un día de vacaciones (LFT, art. 76), y de hace más de `atras` días ya no se supone nada.
export function quienesSiguen({ fecha, personas = [], eventos = [], actividades = [], asistencia = [], atras = 14 }) {
  if (!fecha || festivoEn(fecha)) return [];
  const desde = sumarDias(fecha, -atras), deEstosDias = vigentes(eventos).filter(e => e.fecha >= desde && e.fecha <= fecha), vac = ausenciasDe(deEstosDias, { desde, hasta: fecha }).filter(e => e.datos.clase === "vacaciones");
  if (!vac.length) return [];
  const hoy = registradosPorDia({ personas, eventos: deEstosDias, actividades, asistencia, desde: fecha, hasta: fecha }), algo = hoy.por.get(fecha) || new Set();
  const { por } = registradosPorDia({ personas, actividades, asistencia, desde, hasta: sumarDias(fecha, -1), eventos: deEstosDias.filter(e => !(e.tipo === T_AUSENCIA && PUESTO_A_TODOS.includes(e.datos?.clase))) });
  const dias = [...por.keys()].sort().reverse(), deVacaciones = new Set(vac.map(e => `${e.datos.trabajadorId}|${e.fecha}`));
  return hoy.gente.filter(p => !algo.has(p.id) && leToca(p, fecha) && (!p.fechaIngreso || p.fechaIngreso <= fecha))
    .map(p => ({ id: p.id, nombre: p.nombre, el: dias.find(f => por.get(f).has(p.id)) || null })).filter(x => x.el && deVacaciones.has(`${x.id}|${x.el}`));
}

// Ponérselas ese día a los que se dejaron (`menos`: quien ya regresó). Un registro por persona, como en la tabla.
export function ponerlesVacaciones({ fecha, gente = [], menos = [], quien, cuando, azar, semanaCerrada = false }) {
  if (semanaCerrada) return { ok: false, dice: "Esa semana ya está cerrada. Para cambiarla hay que reabrirla (con motivo)." };
  const van = gente.filter(p => !menos.includes(p.id)), eventos = []; if (!van.length) return { ok: false, dice: "No quedó nadie a quien ponérselas." };
  for (const [i, p] of van.entries()) { const r = registrarAusencia({ trabajadorId: p.id, desde: fecha, clase: "vacaciones", autorizo: quien?.nombre || "", quien, cuando, capturado: cuando, azar: azar != null ? azar + i / 1e7 : undefined }); if (!r.ok) return r; eventos.push(...r.eventos); }
  const uno = van.length === 1, dia = diaConNombre(fecha);
  return { ok: true, eventos, dice: `${uno ? `${van[0].nombre} queda de vacaciones el ${dia}` : `Quedan de vacaciones el ${dia}: ${juntar(van.map(p => p.nombre))}`}. Se ${uno ? "le" : "les"} paga en su semana y se descuenta de sus días.` };
}
