// HOY EN EL RANCHO, EN UNA PANTALLA (para Dirección). No calcula nada nuevo ni decide nada: JUNTA lo que hoy ya se
// registró —quién checó, en qué se trabajó, qué se gastó, qué se vendió, qué se aplicó y qué incidencias hay— y lo
// dice tal cual. Lo que no se registró no es un cero: es «no hay nada registrado hoy». De quien no checó no se dice
// «no vino»: se dice «sin registro de entrada».
import { resumenDelDia } from "./checador.js";
import { vivos, sumarDinero, sumarDias, diaDeLaSemana } from "./calculos.js";
import { registradosPorDia, diasSinNadie } from "./pagos.js";
import { pintadosSinMarcas, conSoloLaEntradaPuesta, cortesVigentes, instanteDeCorte } from "./cortes.js";
import { estadoDeSemana } from "./cierres.js";

const nombreDe = (lista, id) => (lista || []).find(x => x.id === id)?.nombre || "";

export function hoyEnElRancho({ eventos = [], trabajadores = [], encargados = [], actividades = [], parcelas = [], egresos = [], ingresos = [], movido = [], incidencias = [], aplicaciones = [], hoy, ahora } = {}) {
  const dia = resumenDelDia(eventos, trabajadores, { fecha: hoy, hoy, ahora });
  const checaron = new Set(dia.jornadas.map(j => j.trabajadorId));
  const deHoy = (actividades || []).filter(a => a && a.fecha === hoy && !a.cancelado && a.estado !== "rechazado");
  const grupos = new Map();
  const conActividad = new Set();
  for (const a of deHoy) {
    const quien = a.trabajadorId || a.registradoPor?.id || null;
    if (quien) conActividad.add(quien);
    const k = `${a.parcelaId || ""}|${a.tipo || a.actividad || ""}`;
    const g = grupos.get(k) || { parcelaId: a.parcelaId || null, parcela: nombreDe(parcelas, a.parcelaId) || (a.parcelaId ? "Parcela que no está en este aparato" : "Sin parcela"), actividad: a.tipo || a.actividad || "Sin decir", personas: new Set(), registros: 0 };
    if (quien) g.personas.add(quien); g.registros++; grupos.set(k, g);
  }
  const trabajos = [...grupos.values()].map(g => ({ parcelaId: g.parcelaId, parcela: g.parcela, actividad: g.actividad, personas: g.personas.size, registros: g.registros }))
    .sort((a, b) => b.personas - a.personas || a.parcela.localeCompare(b.parcela));
  const dinero = (lista) => { const l = vivos(lista).filter(x => x.fecha === hoy); return { cuantos: l.length, total: sumarDinero(l.map(x => x.monto || 0)), lista: l.map(x => ({ id: x.id, concepto: x.concepto || x.categoria || "", monto: x.monto || 0 })).sort((a, b) => b.monto - a.monto) }; };
  const apl = (aplicaciones || []).filter(a => a && a.fecha === hoy && !a.cancelado);
  const inc = (incidencias || []).filter(i => i && !i.cancelado && (i.fecha === hoy || i.estado === "pendiente"));
  const gente = [...trabajadores, ...encargados];
  return {
    gente: {
      adentro: dia.adentro.length, salieron: dia.salieron.length, porRevisar: dia.porRevisar.length, checaron: checaron.size,
      sinChecarConActividad: [...conActividad].filter(id => !checaron.has(id)).length,
      sinRegistro: dia.sinLlegar.filter(t => !conActividad.has(t.id)).length,
    },
    trabajos,
    gastos: dinero(egresos), ventas: dinero(ingresos),
    // Lo que se le pagó o prestó hoy a la gente (23 dic: un sábado de raya decía «ninguno»). No es gasto: es dinero que salió.
    pagos: (() => { const l = (movido || []).filter(m => m.fecha === hoy && m.lado === "sale" && ["nomina", "prestamos"].includes(m.grupo)); return { cuantos: l.length, total: sumarDinero(l.map(m => m.monto)), nomina: sumarDinero(l.filter(m => m.grupo === "nomina").map(m => m.monto)), prestamos: sumarDinero(l.filter(m => m.grupo === "prestamos").map(m => m.monto)) }; })(),
    aplicaciones: apl.map(a => ({ id: a.id, parcela: nombreDe(parcelas, a.parcelaId) || "Sin parcela", productos: (a.productos || []).map(p => p.nombre).filter(Boolean) })),
    incidencias: { deHoy: inc.filter(i => i.fecha === hoy).length, pendientes: inc.filter(i => i.estado === "pendiente").map(i => ({ id: i.id, dice: i.desc || i.descripcion || i.tipo || "", prioridad: i.prioridad || "", quien: nombreDe(gente, i.trabajadorId), fecha: i.fecha || "" })) },
    hayAlgo: checaron.size + deHoy.length + apl.length > 0,
  };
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
  return {
    atrasadosDeAntes,
    gente: gente.length,
    conAlgoHoy: (por.get(hoy) || new Set()).size,
    sinMarcasHoy: sinMarcas(hoy),
    hoySinNada: sinNadie.includes(hoy),
    atrasados: sinNadie.filter(f => f < hoy),
    sinMarcasAntes: antes.map(f => ({ fecha: f, cuantos: sinMarcas(f) })).filter(x => x.cuantos > 0),
    // Hoy sólo se dice cuando ya acabó el último corte: antes es lo normal (la salida va al final).
    sinSalidaHoy: yaAcaboHoy ? sinSalida(hoy) : 0,
    sinSalidaAntes: antes.map(f => ({ fecha: f, cuantos: sinSalida(f) })).filter(x => x.cuantos > 0),
  };
}
