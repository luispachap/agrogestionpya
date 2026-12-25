// ════════════════════════════════════════════════════════════════════════
//  LA SEMANA DE PAGO, PERSONA POR PERSONA (25 dic 2026)
//
//  Lo que le corresponde a cada quien de lo registrado, lo que no se le entrega
//  aunque lo ganó (su retención y sus abonos), lo que ya se le dio (en la app o
//  con la raya de Excel) y lo que falta. La sacaba Pagos al personal para ella
//  sola; ¿Alcanza?, el inicio de Finanzas, ¿Cómo vamos? y el asistente le
//  restaban lo pagado al sueldo completo de todos, y ya con todos pagados
//  seguían pidiendo los días de quien no vino y lo que se abonó a un préstamo.
//
//  No guarda nada y no registra ningún pago: se calcula de lo registrado.
// ════════════════════════════════════════════════════════════════════════
import { quienesChecan } from "./inicial.js";
import { sumarDinero, sumarDias, vivos, sueldoVigente, periodoCorto, juntar, diaConNombre, diasConNombre } from "./calculos.js";
import { festivoEn } from "./festivos.js";
import { manoDeObra, ajusteVigente } from "./cuadrillas.js";
import { pintadosSinMarcas } from "./cortes.js";
import { costoDeCuadrillas } from "./eventuales.js";
import { cuentasDeSocios } from "./cuentaSocios.js";
import { pagadoConLaRaya } from "./dineroMovido.js";
import { llaveDeNombre } from "./costoRaya.js";
import { estadoDeSemana } from "./cierres.js";
import { vigentes } from "./eventos.js";
import { T_PAGO, T_ABONO, T_AUSENCIA, semanaDe, modoDeSemana, ausenciasDe, diasSinNadie, pagosA, abonosDeSemana, saldoDe, cuentasDeCuadrillas, necesidadDeLaSemana } from "./pagos.js";

const YA_SE_SABE = new Set(["trabajo", "calendario", "ausencia_pagada", "ausencia_sin_pago"]);
// El personal con sueldo: de planta y encargados.
export const personalDeLaSemana = (data) => [...(data.trabajadores || []).map(t => ({ ...t, _tipo: "planta" })), ...(data.encargados || []).map(e => ({ ...e, _tipo: "encargado" }))];

// Lo de la semana que sirve para todos, y `de(persona)`: la cuenta de cada quien.
//   nadie       los días que nadie registró (se dicen una vez, no son gente que no vino)
//   (`de(p).restoDeLaHoja`: lo que la hoja de Excel le pagó sin decir de qué días; `quizaEnLaHoja`: un pago de la hoja a alguien que se llama igual y nadie ha ligado)
//   sinMarcas   día → quienes están pintados en la tabla y no tienen entrada ni salida: ese día todavía no les cuenta
export function semanaDePago(data, { desde, hasta, hoy, ahora }) {
  // Sólo lo de esa semana, y los pagos y abonos, apartados una vez: con un año de rayas, buscarlos en todo por cada persona tardaba más que la cuenta.
  const eventos = data.eventos || [], delDinero = vigentes(eventos).filter(e => e.tipo === T_PAGO || e.tipo === T_ABONO), actividades = (data.actividadesContables || data.actividades || []).filter(a => a.fecha >= desde && a.fecha <= hasta), prestamosVivos = vivos(data.prestamos);
  const mo = manoDeObra(eventos, quienesChecan(data), { desde, hasta, hoy, ahora }), ausencias = ausenciasDe(eventos, { desde, hasta }), raya = pagadoConLaRaya(data, { desde, hasta });
  const nadie = new Set(diasSinNadie({ personas: data.trabajadores, eventos, actividades: data.actividades, asistencia: data.asistencia, desde, hasta, hoy }).filter(f => !raya.fechas.has(f)));
  const sinMarcas = new Map(), gente = (data.trabajadores || []).filter(t => t && t.activo !== false && !t._porBaja);
  for (let f = desde; f <= hasta && f <= hoy; f = sumarDias(f, 1)) { const ids = pintadosSinMarcas(eventos, { fecha: f, personas: gente, hoy, ahora, actividades: data.actividades }); if (ids.length) sinMarcas.set(f, new Set(ids)); }
  const de = (p) => {
    // actividadesContables trae el costoMO ya repartido por día (la misma lógica de los reportes): 3 actividades en un día = UN sueldo, no tres.
    const acts = actividades.filter(a => a.registradoPor?.id === p.id);
    // UNA sola cuenta de lo que corresponde: día por día, del checador, de lo tecleado antes, o de una ausencia que se paga.
    // `deLaHoja`: los días que sólo trae la hoja de Excel, se le haya pagado con ella o en la app (si se hicieron las dos cosas, el dinero es uno).
    const enRaya = raya.por.get(p.id) || null, deLaHoja = enRaya || raya.pagadosEnLaApp.get(p.id) || null, enSuRaya = new Set((deLaHoja?.trabajos || []).filter(x => !x.sinDias).map(x => x.fecha)), restoDeLaHoja = sumarDinero((deLaHoja?.trabajos || []).filter(x => x.sinDias).map(x => x.monto));
    const semApp = semanaDe({ trabajador: p, desde, hasta, hoy, devengado: mo.devengado, actividades, ausencias, asistencia: data.asistencia || [], modo: modoDeSemana(p, p._tipo === "encargado") });
    // Y los días que sólo están en la raya de Excel (`pagadoConLaRaya`): sin ellos, una semana pagada con la raya decía «le corresponde $0,
    // pendiente −$1,950» (24 dic). Los que ya registró la app no se suman otra vez.
    const sem = enSuRaya.size ? { ...semApp, sinRegistro: semApp.sinRegistro.filter(f => !enSuRaya.has(f)), dias: semApp.dias.filter(d => d.estado !== "sin_registro" || !enSuRaya.has(d.fecha)) } : semApp;
    const corresponde = sumarDinero(sem.corresponde, deLaHoja?.toco || 0), dias = sem.trabajados + enSuRaya.size;
    // Retención del trabajador (porcentaje sobre lo ganado). Es COSTO de la empresa de todos modos, pero no se le entrega al trabajador.
    const retPct = parseFloat(p.retencion_pct) || 0, retencion = Math.round(corresponde * retPct / 100 * 100) / 100;
    const a = { tipo: p._tipo === "encargado" ? "encargado" : "trabajador", id: p.id, nombre: p.nombre };
    // Si esa semana ya se le pagó con la raya de Excel, eso ES su pago: antes la semana salía entera por pagar (24 dic).
    const pagos = [...pagosA(delDinero, a, { desde, hasta }), ...(enRaya?.pagos || [])];
    // El abono vive en el préstamo con su semana: da igual si el pago se registró antes o después. El que traía la raya y nadie registró
    // en Préstamos tampoco se le entregó.
    const abonos = abonosDeSemana(delDinero, prestamosVivos, p.id, desde, hasta), enPrestamos = abonos.length ? sumarDinero(abonos.map(x => x.monto)) : sumarDinero(pagos.map(x => x.datos.descuento || 0));
    const yaDescontado = sumarDinero(enPrestamos, Math.max(0, sumarDinero(deLaHoja?.abono || 0, -enPrestamos)));
    const faltanMarcas = sem.sinRegistro.filter(f => sinMarcas.get(f)?.has(p.id)), sinExplicar = sem.sinRegistro.filter(f => !nadie.has(f) && !faltanMarcas.includes(f));
    return { p, a, acts, mo: corresponde, dias, sem, enSuRaya, sinExplicar, faltanMarcas, pagos, enRaya, deLaHoja, restoDeLaHoja, quizaEnLaHoja: deLaHoja ? null : raya.sinLigar.find(x => llaveDeNombre(x.nombre) === llaveDeNombre(p.nombre)) || null, retPct, retencion, yaDescontado, saldo: saldoDe({ corresponde, descuentos: sumarDinero(retencion, yaDescontado), pagos }) };
  };
  return { desde, hasta, hoy, mo, ausencias, raya, nadie, sinMarcas, de };
}

// LO QUE NO VA EN LA CUENTA, dicho antes de pagar (25 dic; al ensayar la primera raya que se paga en la app): a ocho personas con vacaciones puestas hasta
// el miércoles, y el sábado sin decir, «Pagar a todos» les proponía un día menos y no lo decía. `cuentas`: las de `semana.de(p)` de quien sale en la lista.
//   deTodos      los días que a nadie le cuentan (nadie los registró) o que les falta la entrada y la salida      dias     los que se arreglan en su tabla
//   dePersonas   a quiénes no les cuenta cuál día, y quiénes no tienen nada en la semana      cuantas   cuántas personas son      de(id)   lo de una, para su renglón
// La semana que se pagó con la raya de Excel no se pregunta: ésa ya se pagó.
export function loQueNoVa(semana, cuentas, { hoy }) {
  const nada = { deTodos: [], dias: [], dePersonas: [], cuantas: 0, de: () => "" }; if (semana.raya.personas > 0 || semana.raya.pagadosEnLaApp.size > 0) return nada;
  const uno = (l, a, b) => (l.length === 1 ? a : b), dias = [...semana.nadie].filter(f => f <= hoy).sort(), atrasados = dias.filter(f => f !== hoy && !festivoEn(f));
  const deTodos = [
    ...(dias.includes(hoy) && !festivoEn(hoy) ? [`Hoy (${diaConNombre(hoy)}) todavía no está registrado: no va en la cuenta de nadie.`] : []),
    ...(atrasados.length ? [`El ${diasConNombre(atrasados)} no ${uno(atrasados, "está registrado: no va", "están registrados: no van")} en la cuenta de nadie.`] : []),
    ...dias.filter(f => festivoEn(f)).map(f => `El ${diaConNombre(f)} es descanso de ley (${festivoEn(f).nombre}) y falta ponerlo: no va en la cuenta de nadie.`),
    ...[...semana.sinMarcas.keys()].sort().map(f => { const k = semana.sinMarcas.get(f).size; return `El ${diaConNombre(f)} hay ${k === 1 ? "1 persona pintada" : `${k} personas pintadas`} en la tabla sin entrada ni salida: ese día todavía no ${k === 1 ? "le" : "les"} cuenta.`; }),
  ];
  const con = cuentas.filter(c => c.sinExplicar.length > 0), tieneAlgo = (c) => c.saldo.entregado > 0 || c.faltanMarcas.length > 0 || c.sem.dias.some(d => YA_SE_SABE.has(d.estado)), sinNada = con.filter(c => !tieneAlgo(c)), grupos = new Map();
  for (const c of con) if (tieneAlgo(c)) { const k = c.sinExplicar.join(); if (!grupos.has(k)) grupos.set(k, { dias: c.sinExplicar, quienes: [] }); grupos.get(k).quienes.push(c.p.nombre); }
  const dePersonas = [
    ...[...grupos.values()].map(g => `A ${juntar(g.quienes)} no ${uno(g.quienes, "le", "les")} ${uno(g.dias, "cuenta", "cuentan")} el ${diasConNombre(g.dias)}: nadie ha dicho qué pasó ${uno(g.dias, "ese día", "esos días")}.`),
    ...(sinNada.length ? [`${juntar(sinNada.map(c => c.p.nombre))} no ${uno(sinNada, "tiene", "tienen")} nada registrado esta semana: no se ${uno(sinNada, "le", "les")} paga nada.`] : []),
  ];
  const de = (id) => { const c = cuentas.find(x => x.p.id === id), f = c ? [...c.sinExplicar, ...c.faltanMarcas].sort() : []; return f.length ? `No ${uno(f, "va", "van")} el ${diasConNombre(f)}: ${c.faltanMarcas.length && !c.sinExplicar.length ? "le falta su entrada y su salida" : "falta decir qué pasó"}.` : ""; };
  return { deTodos, dias: [...new Set([...dias, ...semana.sinMarcas.keys()])].sort(), dePersonas, cuantas: con.length, de };
}

// LO DE UNA PERSONA, para ella («Mis días»): la misma cuenta de quien le paga. Hacía la suya aparte, y a quien abonó a su préstamo o tiene retención
// le seguía diciendo que le faltaba ese dinero (25 dic). Los bonos son los suyos de esa semana y los que se le deben de antes.
export function miSemana(data, { id, desde, hasta, hoy, ahora }) {
  const p = (data.trabajadores || []).find(t => t?.id === id), c = p ? semanaDePago(data, { desde, hasta, hoy, ahora }).de({ ...p, _tipo: "planta" }) : null;
  return { desde, hasta, corresponde: c?.mo || 0, dias: c?.dias || 0, entregado: c?.saldo.entregado || 0, retencion: c?.retencion || 0, abono: c?.yaDescontado || 0, falta: Math.max(0, c?.saldo.pendiente || 0),
    bonos: p ? (data.bonos || []).filter(b => b.personaId === id && (b.pendiente > 0.004 || (b.hasta >= desde && b.hasta <= hasta))) : [] };
}

// Lo de las cuadrillas y los temporales de esa semana.
function lasCuadrillas(data, { desde, hasta, raya }) {
  const eventos = data.eventos || [], S = (l) => sumarDinero(l);
  const cq = cuentasDeCuadrillas(costoDeCuadrillas(eventos, { desde, hasta, criterioFlete: ajusteVigente(eventos, "criterio_flete").valor }).partes, { desde, hasta }).map(c => saldoDe({ corresponde: c.corresponde, pagos: pagosA(eventos, c.a, { desde, hasta }) }));
  return { corresponde: S(cq.map(c => c.corresponde)), entregado: sumarDinero(S(cq.map(c => c.entregado)), raya.cuadrillas), falta: Math.max(0, sumarDinero(S(cq.map(c => Math.max(0, c.pendiente))), -raya.cuadrillas)) };
}

// LO QUE SE QUEDÓ SIN PAGAR DE SEMANAS ANTERIORES, la más nueva primero: de lo registrado, sin agregarle días a nadie. Al llegar el lunes nadie lo decía:
// el inicio, ¿Alcanza? y el asistente sólo leen la semana que corre (25 dic). La que se pagó con la raya de Excel no sale: ésa ya se pagó.
export function semanasSinPagar(data, { hoy, ahora, semanas = 4 } = {}) {
  const lunes = sumarDias(hoy, -((new Date(`${hoy}T12:00:00Z`).getUTCDay() + 6) % 7)), sale = [];
  for (let k = 1; k <= semanas; k++) {
    const desde = sumarDias(lunes, -7 * k), hasta = sumarDias(desde, 6), enEsa = (x) => x.fecha >= desde && x.fecha <= hasta;
    // Una semana que sólo trae la raya de Excel no tiene nada por pagar: no se hace la cuenta de cada quien.
    if (!(data.actividadesContables || []).some(a => !a._deRaya && enEsa(a)) && !(data.eventos || []).some(e => e.tipo === T_AUSENCIA && enEsa(e))) continue;
    const s = semanaDePago(data, { desde, hasta, hoy, ahora });
    const debe = personalDeLaSemana(data).filter(Boolean).map(p => s.de(p)).filter(c => c.saldo.pendiente > 1), cuadrillas = lasCuadrillas(data, s).falta;
    const falta = Math.max(0, sumarDinero(sumarDinero(debe.map(c => c.saldo.pendiente)), -s.raya.sinDecir));
    if (falta > 1 || cuadrillas > 1) sale.push({ desde, hasta, falta: falta > 1 ? falta : 0, cuantas: falta > 1 ? debe.filter(c => !(c.quizaEnLaHoja?.ganado >= c.saldo.pendiente)).length : 0, cuadrillas });
  }
  return sale;
}

// LO QUE FALTA PAGARLE AL PERSONAL DE ESA SEMANA: lo registrado que no se le ha entregado, más el sueldo de los días que todavía no se registran
// (los que vienen, el que nadie ha capturado, el de quien está pintado sin entrada ni salida). De quien no hay nada registrado un día en que
// los demás sí tienen, su sueldo se sigue contando mientras no se le haya pagado a la mayoría (puede ser que falte capturarlo); después, no.
//   total       lo que cuesta pagar la semana (lo registrado y lo estimado)      pagado   lo entregado, en la app o con la raya de Excel
//   descuentos  lo que no se entrega: retención y abonos a préstamos             falta    lo que todavía hay que entregar
//   estimado    si en esas cifras hay días que no están registrados: `porRegistrar`   sinEstimar   a quién no se le puede calcular lo que viene
export function loQueFaltaDeLaSemana(data, { desde, hasta, hoy, ahora }) {
  const s = semanaDePago(data, { desde, hasta, hoy, ahora }), n = necesidadDeLaSemana({ trabajadores: data.trabajadores || [], encargados: data.encargados || [], desde, hasta }), suyo = new Map(n.renglones.map(r => [r.id, r]));
  // Ya cerrada, o pagada con la hoja de Excel (que paga la semana completa), no se le agregan días: sólo lo que quedó pendiente.
  const cerrada = estadoDeSemana(data.eventos || [], desde, hasta).estado === "cerrada" || s.raya.personas > 0 || s.raya.pagadosEnLaApp.size > 0;
  const cuentas = personalDeLaSemana(data).filter(Boolean).map(p => {
    const c = s.de(p), r = suyo.get(p.id) || null, sabido = new Map(c.sem.dias.filter(d => YA_SE_SABE.has(d.estado)).map(d => [d.fecha, d]));
    const vienen = r && !cerrada ? r.fechas : [], porRegistrar = [], dudosos = [];
    for (const f of vienen) if (!sabido.has(f) && !c.enSuRaya.has(f)) (f > hoy || s.nadie.has(f) || c.faltanMarcas.includes(f) ? porRegistrar : dudosos).push(f);
    // Quien sigue adentro: lo que lleva hoy, hasta completar su día.
    const alDia = cerrada ? 0 : sumarDinero([...sabido.values()].filter(d => d.provisional).map(d => Math.max(0, sumarDinero(sueldoVigente(p, d.fecha).sueldo, -d.monto))));
    return { id: p.id, nombre: p.nombre, clase: p._tipo === "encargado" ? "encargado" : "trabajador", sueldo: r?.sueldo || 0, sueldoEstimado: !!r?.estimado, dias: sabido.size + c.enSuRaya.size, restoDeLaHoja: c.restoDeLaHoja, registrado: c.mo, porRegistrar, dudosos, alDia, p, saldo: c.saldo, quizaEnLaHoja: c.quizaEnLaHoja };
  });
  const S = (l) => sumarDinero(l), cobraron = cuentas.filter(c => c.saldo.entregado > 0).length + s.raya.personas - s.raya.por.size, yaSePago = cobraron * 2 > cuentas.filter(c => c.registrado > 0).length;
  const personas = cuentas.map(({ dudosos, alDia, p, saldo, porRegistrar, ...c }) => {
    const dias = !yaSePago && !(saldo.entregado > 0) ? [...porRegistrar, ...dudosos].sort() : porRegistrar, estimado = sumarDinero(alDia, dias.map(f => sueldoVigente(p, f).sueldo));
    return { ...c, porRegistrar: dias, estimado, total: sumarDinero(c.registrado, estimado), descuentos: saldo.descuentos, pagado: saldo.entregado, sinTapar: Math.max(0, sumarDinero(saldo.pendiente, estimado)), falta: Math.max(0, sumarDinero(saldo.pendiente, estimado, -(c.quizaEnLaHoja?.ganado || 0))) };   // a quien ya se le pagó por adelantado, no se le pide otra vez ese día
  }).filter(c => c.total > 0 || c.pagado > 0);
  const suma = (k, clase) => S(personas.filter(x => !clase || x.clase === clase).map(x => x[k]));
  // Las cuadrillas y los temporales: lo registrado de esta semana y lo que se le ha entregado a su responsable (o lo que trajo la raya).
  const cuadrillas = lasCuadrillas(data, s);
  // Lo pagado en la hoja a quien nadie ha dicho quién es tapa lo que falte de los demás; lo que pase de eso también es de la semana.
  const { sinDecir, abonoSinDecir } = s.raya, porCobrar = suma("sinTapar");
  return { desde, hasta, personas, sinEstimar: n.sinEstimar, trabajadores: suma("total", "trabajador"), encargados: suma("total", "encargado"), total: sumarDinero(suma("total"), Math.max(0, sumarDinero(sinDecir, -porCobrar))), pagado: sumarDinero(suma("pagado"), sinDecir, -abonoSinDecir), enLaRaya: sumarDinero(s.raya.total, -s.raya.cuadrillas),
    descuentos: sumarDinero(suma("descuentos"), abonoSinDecir), falta: Math.max(0, sumarDinero(porCobrar, -sinDecir)), sinDecir, estimado: personas.some(c => c.estimado > 0), porRegistrar: [...new Set(personas.flatMap(c => c.porRegistrar))].sort(), cuadrillas };
}

// LO DEMÁS QUE LA APP SABE QUE HAY QUE ENTREGARLE A ALGUIEN, cada cosa con la cuenta de su pantalla (25 dic: ¿Alcanza? no lo contaba, y podía contestar
// que alcanzaba con un finiquito o un préstamo ya autorizado por entregar). El aguinaldo va por su lado (`aguinaldoEn`), y las vacaciones se pagan en su semana.
export function loDemasPorEntregar(data, hoy) {
  const l = [], S = (xs) => sumarDinero(xs.map(x => Math.max(0, Number(x) || 0))), pon = (de, concepto, monto) => { if (monto > 0.004) l.push({ de, concepto, monto }); }, cuentas = data.prestaciones?.cuentas || [];
  for (const s of semanasSinPagar(data, { hoy, ahora: new Date().toISOString() })) l.push({ de: "semanas", concepto: `Semana ${periodoCorto(s.desde, s.hasta)}, sin pagar`, monto: sumarDinero(s.falta, s.cuadrillas), desde: s.desde, hasta: s.hasta });
  pon("prestamos", "Préstamos autorizados por entregar", S(vivos(data.prestamos).filter(p => p._deEventos).map(p => p.porEntregar)));
  pon("bonos", "Bonos por pagar", S((data.bonos || []).map(b => b.pendiente)));
  // La prima vacacional que ya se dijo cuánto es, menos lo que se le ha pagado de ese año. Con una baja, va dentro de su finiquito.
  pon("prima", "Primas vacacionales por pagar", S(cuentas.filter(c => !c.liquidacion).flatMap(c => (c.conceptos.prima?.determinadas || []).map(d => sumarDinero(d.datos.monto, -sumarDinero(c.conceptos.prima.pagos.filter(p => p.datos.periodo === d.datos.periodo).map(p => p.datos.monto)))))));
  pon("bajas", "Finiquitos y liquidaciones por pagar", S(cuentas.map(c => c.liquidacion?.pendiente)));
  // El sueldo de un socio: las semanas que ya llegaron a su sábado y no se han pagado, y la que va corriendo.
  pon("socios", "Sueldo de los socios por pagar", S(cuentasDeSocios(data.eventos || [], hoy, { tambienEnCurso: true }).map(c => sumarDinero(c.debe, sumarDinero(c.semanas.filter(s => s.enCurso).map(s => s.generado))))));
  return l;
}
