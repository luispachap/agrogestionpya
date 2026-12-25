// HOY EN EL RANCHO, EN UNA PANTALLA (para Dirección). No calcula nada nuevo ni decide nada: JUNTA lo que hoy ya se
// registró —quién checó, en qué se trabajó, qué se gastó, qué se vendió, qué se aplicó y qué incidencias hay— y lo
// dice tal cual. Lo que no se registró no es un cero: es «no hay nada registrado hoy». De quien no checó no se dice
// «no vino»: se dice «sin registro de entrada».
import { resumenDelDia } from "./checador.js";
import { vivos, sumarDinero, sumarDias, diaDeLaSemana } from "./calculos.js";
import { registradosPorDia, diasSinNadie, ausenciasDe, CLASES_AUSENCIA } from "./pagos.js";
import { pintadosSinMarcas, conSoloLaEntradaPuesta, cortesVigentes, instanteDeCorte, celdasDelDia } from "./cortes.js";
import { estadoDeSemana } from "./cierres.js";
import { vigentes } from "./eventos.js";
import { esSoloConsumo } from "./movimientos.js";
import { nombreDeBodega } from "./cuadrillas.js";
import { festivoEn } from "./festivos.js";

const nombreDe = (lista, id) => (lista || []).find(x => x.id === id)?.nombre || "";
// Lo de la gente en palabras, para el inicio de Dirección y para quien se lo pregunta al asistente.
export const porqueSinRegistro = (g) => (g.festivo ? `es festivo: ${g.festivo}` : "no se sabe si vinieron");
const mayuscula = (t) => (t ? t[0].toUpperCase() + t.slice(1) : "");
export const decirDeLaGenteEnUna = (g) => mayuscula(decirDeLaGente(g).filter(x => g.conAlgo || !x.startsWith("nadie")).join(" · "));
export const decirDeLaGente = (g) => [
  g.checaron ? `${g.checaron} ${g.checaron === 1 ? "checó" : "checaron"} entrada${g.pasado ? "" : ` (${g.adentro} ${g.adentro === 1 ? "sigue" : "siguen"} adentro)`}` : g.pasado ? "nadie checó entrada" : "nadie ha checado entrada",
  g.sinMarcas ? `${g.sinMarcas} en la tabla del día sin su entrada y su salida` : "", g.sinChecarConActividad ? `${g.sinChecarConActividad} con trabajo registrado sin checar` : "",
  g.porRevisar ? `${g.porRevisar} con marcas por revisar` : "", ...(g.explicados || []).map(x => `${x.clase.toLowerCase()}: ${x.cuantos}`), g.sinRegistro ? `${g.sinRegistro} sin ningún registro (${porqueSinRegistro(g)})` : ""].filter(Boolean);

//
// ES LA MISMA CUENTA QUE LA DE «EL TRABAJO DE HOY» (23 dic: a la misma hora el inicio de la administración decía «hay registro
// de 18 de 22 personas» y el de Dirección «nadie ha checado» y «no hay trabajo registrado hoy»). Lo pintado en la tabla es
// trabajo registrado aunque todavía no tenga su entrada y su salida —eso se dice aparte—, y de quien está de vacaciones o con
// permiso sí hay registro: su día ya está explicado.
export function hoyEnElRancho({ eventos = [], trabajadores = [], encargados = [], actividades = [], asistencia = [], parcelas = [], egresos = [], ingresos = [], movido = [], incidencias = [], aplicaciones = [], hoy, ahora, deVerdad = hoy } = {}) {
  // `hoy` es el día que se mira; `deVerdad`, el de hoy cuando se mira otro («¿qué se hizo ayer?»): quien no checó su salida ayer no «sigue adentro».
  const dia = resumenDelDia(eventos, trabajadores, { fecha: hoy, hoy: deVerdad, ahora });
  const checaron = new Set(dia.jornadas.map(j => j.trabajadorId));
  const deHoy = (actividades || []).filter(a => a && a.fecha === hoy && !a.cancelado && a.estado !== "rechazado" && !esSoloConsumo(a));
  const grupos = new Map();
  const conActividad = new Set();
  // El lugar se dice con el mismo nombre venga de la tabla o de lo ya trabajado, y así queda en un solo renglón.
  const lugarDe = (v) => (v.parcelaId ? nombreDe(parcelas, v.parcelaId) || "Parcela que no está en este aparato" : v.bodega ? nombreDeBodega(v.bodega === true ? "" : v.bodega) : v.vehiculoId ? v.vehiculo || "Un vehículo" : "Sin parcela");
  const pon = (v, actividad, quien) => {
    const k = `${v.parcelaId || (v.bodega ? `b:${v.bodega}` : v.vehiculoId || "")}|${actividad || ""}`, g = grupos.get(k) || { parcelaId: v.parcelaId || null, parcela: lugarDe(v), actividad: actividad || "Sin decir", personas: new Set(), registros: 0 };
    if (quien) g.personas.add(quien); g.registros++; grupos.set(k, g);
  };
  for (const a of deHoy) {
    const quien = a.trabajadorId || a.registradoPor?.id || null; if (quien) conActividad.add(quien);
    pon({ parcelaId: a.parcelaId, bodega: a.esBodega ? a.cultivoBodega || true : "" }, a.tipo || a.actividad, quien);
  }
  // Lo pintado de quien todavía no tiene marcas (con marcas, sus actividades ya salieron de ahí; lo hecho a una máquina no es actividad y sale de la tabla).
  const pintados = new Set();
  for (const [k, cel] of celdasDelDia(eventos, { fecha: hoy })) {
    const id = k.split("|")[0], v = cel.valor; if (!v || (conActividad.has(id) && !v.vehiculoId)) continue;
    if (!conActividad.has(id)) pintados.add(id);
    pon(v, v.actividad, id);
  }
  const comoSeLlama = new Map([...(trabajadores || []), ...(encargados || [])].map(p => [p?.id, p?.nombre]));
  const trabajos = [...grupos.values()].map(g => ({ parcelaId: g.parcelaId, parcela: g.parcela, actividad: g.actividad, personas: g.personas.size, registros: g.registros, nombres: [...g.personas].map(id => comoSeLlama.get(id)).filter(Boolean).sort((a, b) => a.localeCompare(b, "es")) }))
    .sort((a, b) => b.personas - a.personas || a.parcela.localeCompare(b.parcela));
  const dinero = (lista) => { const l = vivos(lista).filter(x => x.fecha === hoy); return { cuantos: l.length, total: sumarDinero(l.map(x => x.monto || 0)), lista: l.map(x => ({ id: x.id, concepto: x.concepto || x.categoria || "", monto: x.monto || 0 })).sort((a, b) => b.monto - a.monto) }; };
  const apl = (aplicaciones || []).filter(a => a && a.fecha === hoy && !a.cancelado);
  const inc = (incidencias || []).filter(i => i && !i.cancelado && (i.fecha === hoy || i.estado === "pendiente"));
  const gente = [...trabajadores, ...encargados];
  const activos = (trabajadores || []).filter(p => p && p.activo !== false && !p._porBaja), conAlgo = registradosPorDia({ personas: activos, eventos, actividades: deHoy, asistencia, desde: hoy, hasta: hoy }).por.get(hoy) || new Set();
  // De quien no trabajó pero ya se dijo por qué: cuántos de cada cosa (vacaciones, permiso…).
  const porque = new Map(); for (const e of ausenciasDe(eventos, { desde: hoy, hasta: hoy })) { const id = e.datos?.trabajadorId; if (!checaron.has(id) && !conActividad.has(id) && !pintados.has(id) && activos.some(p => p.id === id)) porque.set(id, CLASES_AUSENCIA[e.datos.clase]?.nombre || "Ausencia"); }
  const explicados = [...porque.values()].reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map()), nombres = (l) => l.map(p => p.nombre || "Sin nombre").sort((a, b) => a.localeCompare(b, "es"));
  return {
    gente: {
      total: activos.length, festivo: festivoEn(hoy)?.nombre || "", conAlgo: conAlgo.size, sinMarcas: [...pintados].filter(id => !checaron.has(id)).length, explicados: [...explicados].map(([clase, cuantos]) => ({ clase, cuantos })),
      adentro: dia.adentro.length, salieron: dia.salieron.length, porRevisar: dia.porRevisar.length, checaron: checaron.size,
      sinChecarConActividad: [...conActividad].filter(id => !checaron.has(id)).length,
      sinRegistro: activos.filter(p => !conAlgo.has(p.id)).length, pasado: hoy < deVerdad,
      // Con sus nombres, para quien pregunta «¿quién vino?».
      quienes: { con: nombres(activos.filter(p => conAlgo.has(p.id) && !porque.has(p.id))), explicados: [...explicados.keys()].map(clase => ({ clase, nombres: nombres(activos.filter(p => porque.get(p.id) === clase)) })), sin: nombres(activos.filter(p => !conAlgo.has(p.id))) },
    },
    trabajos,
    gastos: dinero(egresos), ventas: dinero(ingresos),
    // Lo que se le pagó o prestó hoy a la gente (23 dic: un sábado de raya decía «ninguno»). No es gasto: es dinero que salió.
    pagos: (() => { const l = (movido || []).filter(m => m.fecha === hoy && m.lado === "sale" && ["nomina", "prestamos"].includes(m.grupo)); return { cuantos: l.length, total: sumarDinero(l.map(m => m.monto)), nomina: sumarDinero(l.filter(m => m.grupo === "nomina").map(m => m.monto)), prestamos: sumarDinero(l.filter(m => m.grupo === "prestamos").map(m => m.monto)) }; })(),
    aplicaciones: apl.map(a => ({ id: a.id, parcela: nombreDe(parcelas, a.parcelaId) || "Sin parcela", productos: (a.productos || []).map(p => p.nombre).filter(Boolean) })),
    incidencias: { deHoy: inc.filter(i => i.fecha === hoy).length, pendientes: inc.filter(i => i.estado === "pendiente").map(i => ({ id: i.id, dice: i.desc || i.descripcion || i.tipo || "", prioridad: i.prioridad || "", quien: nombreDe(gente, i.trabajadorId), fecha: i.fecha || "" })) },
    hayAlgo: checaron.size + deHoy.length + apl.length + conAlgo.size + pintados.size > 0,
  };
}

// EL ÚLTIMO DÍA QUE SE TRABAJÓ, Y EN QUÉ (Parcelas → «Ahora en el campo»). Esa parte sólo leía las fases con avance reportado a
// mano y decía «nada reportado en proceso» con el personal repartido en cuatro lugares (23 dic). Sale de lo mismo que el inicio.
export function loUltimoDelCampo({ eventos = [], actividades = [], parcelas = [], hoy } = {}) {
  let fecha = "";
  for (const a of actividades || []) if (a && a.fecha <= hoy && a.fecha > fecha && !a.cancelado && a.estado !== "rechazado" && !esSoloConsumo(a) && (a.parcelaId || a.esBodega)) fecha = a.fecha;
  for (const e of vigentes(eventos)) if (e.tipo === "asignacion" && e.fecha <= hoy && e.fecha > fecha) fecha = e.fecha;
  if (!fecha) return null;
  const { trabajos } = hoyEnElRancho({ eventos: eventos.filter(e => e?.fecha === fecha), actividades, parcelas, hoy: fecha, ahora: `${fecha}T23:59:59.000Z` });
  return trabajos.length ? { fecha, trabajos } : null;
}

// EL TRABAJO DE HOY, PARA QUIEN LLEVA EL RANCHO (inicio del administrador). Al registrar el primer día «Para empezar» se
// apaga, y en el inicio ya no quedaba nada que dijera dónde se registra el día siguiente (recorrido de la primera
// semana, 5 dic): había que saber que la tabla vive en Equipos → El día → Por cortes. Aquí se JUNTA lo de hoy —de cuántas
// personas hay algo, a cuántas pintadas les falta su entrada y su salida— y los días de ESTA semana que nadie registró o
// que se quedaron sin marcas. No decide nada ni calcula dinero: dice lo que hay y lleva a la tabla de ese día.
// A QUIÉN LE FALTA LA SALIDA: si el día se registró antes de que acabara el último corte, la tabla pone sólo la entrada
// («la salida se pone al final»). Mientras es HOY su tiempo corre (provisional) y se ve en la parcela; al cambiar el día,
// una entrada sin salida es «no se sabe cuánto tiempo»: el día sí cuenta para el pago, pero su costo ya NO llega a
// ninguna parcela (queda «por aclarar»). Si nadie vuelve a esa tabla, el costo de ese día se queda en el aire.
export function elTrabajoDeHoy({ eventos = [], personas = [], actividades = [], asistencia = [], hoy, ahora } = {}) {
  if (!hoy) return null;
  const lunes = sumarDias(hoy, 1 - diaDeLaSemana(hoy));
  // Para lo de cada día basta lo de estas dos semanas: con un año de registros, recorrerlos todos unas cuarenta veces
  // se sentía al abrir el inicio. Las reglas (los cortes) y los cierres sí se leen de todos los eventos.
  const todos = eventos, lunesPasado = sumarDias(lunes, -7), domingoPasado = sumarDias(lunes, -1);
  eventos = (todos || []).filter(e => e && e.fecha >= lunesPasado);
  const base = { personas, eventos, actividades, asistencia, desde: lunes, hasta: hoy };
  const { gente, por } = registradosPorDia(base);
  const sinNadie = diasSinNadie({ ...base, hoy });
  const sinMarcas = (f) => pintadosSinMarcas(eventos, { fecha: f, personas: gente, hoy, ahora, actividades }).length;
  // Lo pintado sin marcas y lo que se quedó sin salida se recuerda SIETE días, aunque ya sea otra semana: el sábado que
  // se registró antes de las 5 se arregla el lunes. (Los días que NADIE registró son sólo los de esta semana: los de
  // antes de empezar a usar la app no son atrasos, y aquí sólo sale lo que alguien sí empezó a registrar.)
  const antes = []; for (let k = 7; k >= 1; k--) antes.push(sumarDias(hoy, -k));
  const ids = gente.map(p => p.id), sinSalida = (f) => conSoloLaEntradaPuesta(eventos, { fecha: f, trabajadorIds: ids }).length;
  const cortes = cortesVigentes(todos, hoy), finDeHoy = cortes.length ? instanteDeCorte(hoy, cortes[cortes.length - 1].hasta) : null;
  const yaAcaboHoy = !!ahora && !!finDeHoy && new Date(ahora).toISOString() >= finDeHoy;
  // LA SEMANA PASADA. El sábado que nadie registró (se pagó de memoria y se olvidó) ya no salía en ningún lado al
  // empezar otra semana: ese día se quedaba sin costo y sin pago registrado. Se recuerda toda esta semana, sólo si esa
  // semana sí se usó la app y nadie la cerró (cerrarla es haberla visto: su tabla ya no se pinta sin reabrirla). Los
  // días ANTERIORES al primero que se registró esa semana no son atrasos: son de antes de empezar a usarla.
  const pasada = { ...base, desde: lunesPasado, hasta: domingoPasado };
  const primero = [...registradosPorDia(pasada).por.keys()].sort()[0] || null;
  const atrasadosDeAntes = primero && estadoDeSemana(todos, lunesPasado, domingoPasado).estado !== "cerrada" ? diasSinNadie({ ...pasada, hoy }).filter(f => f > primero) : [];
  // Un festivo de ley que nadie registró no es un día que se olvidó: tiene su propia tarjeta (se descansó, o a quién se le paga el doble).
  return {
    atrasadosDeAntes: atrasadosDeAntes.filter(f => !festivoEn(f)),
    gente: gente.length,
    conAlgoHoy: (por.get(hoy) || new Set()).size,
    sinMarcasHoy: sinMarcas(hoy),
    hoySinNada: sinNadie.includes(hoy),
    atrasados: sinNadie.filter(f => f < hoy && !festivoEn(f)),
    sinMarcasAntes: antes.map(f => ({ fecha: f, cuantos: sinMarcas(f) })).filter(x => x.cuantos > 0),
    // Hoy sólo se dice cuando ya acabó el último corte: antes es lo normal (la salida va al final).
    sinSalidaHoy: yaAcaboHoy ? sinSalida(hoy) : 0,
    sinSalidaAntes: antes.map(f => ({ fecha: f, cuantos: sinSalida(f) })).filter(x => x.cuantos > 0),
  };
}
