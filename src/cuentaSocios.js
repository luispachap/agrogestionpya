// ═════════════════════════════════════════════════════════════════
//  LA CUENTA DE CADA SOCIO CON EL RANCHO (Luis, 10 dic)
//
//  El sueldo de cada socio que paga el rancho es fijo por semana, se trabaje lo que se trabaje, salvo que alguien decida
//  un descuento (un castigo). A veces se paga y a veces no: hay que anotar puntual qué se le pagó a quién. Decisiones de
//  Luis (10 dic): la familia ve todo; se empieza de cero (lo de antes se acomoda por fuera); el sueldo es GASTO GENERAL
//  de administración. Sólo lo que paga el rancho: lo que a alguien se le paga por otro lado no entra aquí.
//
//  Tres hechos, cada uno un evento sensible (la base los sella con la cuenta que los sube):
//    socio_sueldo      cuánto gana por semana desde qué lunes (cambiar_reglas). Cambiarlo es otro igual con otro
//                      «desde»; dejar de cobrar es uno con cero. El de antes se queda.
//    socio_descuento   lo que se le quita de UNA semana, con su motivo y quién lo decidió (autorizar_pagos).
//                      Baja lo que generó esa semana: no se le debe ni es costo. Nunca nace solo.
//    socio_pago        lo que se le entregó, con fecha y cómo (autorizar_pagos). Pagar no es costo: baja la deuda.
//  Lo demás se CALCULA:
//    · Cada semana (lunes a domingo) genera su sueldo el SÁBADO, día de pago. Sólo las semanas cuyo sábado ya llegó.
//    · Lo que se le debe = lo generado − lo descontado − lo pagado. Puede salir negativo: se le adelantó.
//    · Los pagos tapan las semanas de la más vieja a la más nueva: así se sabe cuáles siguen pendientes.
//    · El costo es un renglón por semana, el sábado, como gasto general (no sube ninguna parcela).
//  QUIÉN LO VE lo decide la BASE (hoja 64): sólo superadministración, Dirección y quien tenga otorgado
//  `ver_cuenta_socios`. Ningún otro teléfono baja estos hechos, así que no hay pantalla que esconder.
// ═════════════════════════════════════════════════════════════════
import { nuevoEvento, vigentes, negado } from "./eventos.js";
import { sumarDinero, sumarDias, diaDeLaSemana, fechaDicha, fmt } from "./calculos.js";

export const T_SUELDO_SOCIO = "socio_sueldo", T_PAGO_SOCIO = "socio_pago", T_DESCUENTO_SOCIO = "socio_descuento";
export const TIPOS_DE_SOCIO = [T_SUELDO_SOCIO, T_PAGO_SOCIO, T_DESCUENTO_SOCIO];
// De la caja chica no: esa salida se anota en Caja chica y contaría dos veces en el flujo.
export const MEDIOS_DE_PAGO_SOCIO = { efectivo: "Efectivo", transferencia: "Transferencia" };
export const CONCEPTO_DE_COSTO = "sueldo_socio";
const limpio = (s) => String(s || "").trim();
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || "");
const centavos = (n) => Math.round(Number(n) * 100) / 100;
export const esLunes = (f) => esFecha(f) && diaDeLaSemana(f) === 1;
export const lunesDe = (f) => (esFecha(f) ? sumarDias(f, 1 - diaDeLaSemana(f)) : "");
export const sabadoDe = (lunes) => sumarDias(lunes, 5);
// El identificador de un socio sale de su nombre: dos teléfonos que dan de alta al mismo nombre dan de alta al mismo.
export const idDeSocio = (nombre) => "socio-" + limpio(nombre).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ordenDe = (a, b) => a.datos.desde.localeCompare(b.datos.desde) || String(a.cuando).localeCompare(String(b.cuando)) || a.id.localeCompare(b.id);

// El sueldo que valía una semana: el último dicho con «desde» hasta ese lunes.
function sueldoDeLaSemana(sueldos, lunes) {
  let v = null;
  for (const s of sueldos) if (s.datos.desde <= lunes) v = s;
  return v ? centavos(v.datos.monto) : 0;
}

// Poner (o cambiar) el sueldo semanal de un socio, desde un lunes.
export function ponerSueldo({ permitido, eventos = [], nombre, monto, desde, cuentaId = "", quien, cuando, fecha, azar }) {
  { const no = negado(quien, permitido, "El sueldo de un socio lo pone quien tiene permiso de cambiar las reglas."); if (no) return { ok: false, dice: no }; }
  const n = limpio(nombre); if (n.length < 2) return { ok: false, dice: "Falta de quién es el sueldo." };
  const m = centavos(monto);
  if (!(m >= 0) || String(monto ?? "").trim() === "") return { ok: false, dice: "Falta cuánto gana por semana (cero si deja de cobrar)." };
  if (!esLunes(desde)) return { ok: false, dice: "El sueldo empieza un lunes: escoge el lunes de la semana desde la que cuenta." };
  const socioId = idDeSocio(n), antes = vigentes(eventos).filter(e => e.tipo === T_SUELDO_SOCIO && e.datos.socioId === socioId).sort(ordenDe);
  if (!antes.length && m === 0) return { ok: false, dice: "Para dar de alta a alguien, su sueldo tiene que ser mayor que cero." };
  const vigente = sueldoDeLaSemana(antes, desde);
  if (antes.length && vigente === m) return { ok: false, dice: `${n} ya gana ${fmt(m)} por semana desde esa fecha.` };
  return { ok: true, evento: nuevoEvento({ tipo: T_SUELDO_SOCIO, cuando, fecha, quien, azar, datos: { socioId, nombre: n, monto: m, desde, ...(cuentaId ? { cuentaId } : {}), antes: antes.length ? vigente : null } }) };
}

// Lo que se le entregó. Puede pasar de lo que se le debe (un adelanto): se guarda y se dice.
export function pagarASocio({ permitido, eventos = [], socioId, monto, medio = "efectivo", nota = "", hoy, quien, cuando, fecha, azar }) {
  { const no = negado(quien, permitido, "El pago a un socio lo registra quien tiene permiso de autorizar pagos."); if (no) return { ok: false, dice: no }; }
  const c = cuentasDeSocios(eventos, hoy || fecha).find(x => x.socioId === socioId);
  if (!c) return { ok: false, dice: "No hay sueldo dado de alta para esa persona." };
  const m = centavos(monto);
  if (!(m > 0)) return { ok: false, dice: "Falta cuánto se le entregó." };
  if (!MEDIOS_DE_PAGO_SOCIO[medio]) return { ok: false, dice: "Falta cómo se le pagó." };
  const avisos = m > c.debe + 0.004 ? [c.debe > 0 ? `Se le deben ${fmt(c.debe)}; los otros ${fmt(m - c.debe)} quedan como adelanto.` : `No se le debía nada: los ${fmt(m)} quedan como adelanto.`] : [];
  return { ok: true, avisos, evento: nuevoEvento({ tipo: T_PAGO_SOCIO, cuando, fecha, quien, azar, datos: { socioId, nombre: c.nombre, monto: m, medio, nota: limpio(nota) } }) };
}

// Lo que se le quita de UNA semana. No pasa del sueldo de esa semana (menos lo ya descontado) y pide el porqué.
export function descontarASocio({ permitido, eventos = [], socioId, semana, monto, motivo, hoy, quien, cuando, fecha, azar }) {
  { const no = negado(quien, permitido, "Un descuento lo registra quien tiene permiso de autorizar pagos."); if (no) return { ok: false, dice: no }; }
  const c = cuentasDeSocios(eventos, hoy || fecha, { tambienEnCurso: true }).find(x => x.socioId === socioId);
  if (!c) return { ok: false, dice: "No hay sueldo dado de alta para esa persona." };
  const lunes = lunesDe(semana), s = c.semanas.find(x => x.lunes === lunes);
  if (!s) return { ok: false, dice: "Esa semana no le cuenta sueldo (antes de que empezara, o todavía no llega)." };
  const m = centavos(monto);
  if (!(m > 0)) return { ok: false, dice: "Falta cuánto se le descuenta." };
  if (m > s.generado + 0.004) return { ok: false, dice: `De esa semana le quedan ${s.generado}: no se le puede descontar más.` };
  if (limpio(motivo).length < 4) return { ok: false, dice: "Falta el motivo del descuento." };
  return { ok: true, evento: nuevoEvento({ tipo: T_DESCUENTO_SOCIO, cuando, fecha, quien, azar, datos: { socioId, nombre: c.nombre, semana: lunes, monto: m, motivo: limpio(motivo) } }) };
}

// LA CUENTA. `hoy` decide qué semanas ya generaron (su sábado llegó). Con `tambienEnCurso`, también la semana de hoy
// aunque su sábado no haya llegado (para poder descontar antes de pagar); esa no suma a lo que se debe.
export function cuentasDeSocios(eventos = [], hoy, { tambienEnCurso = false } = {}) {
  const v = vigentes(eventos);
  const sueldos = v.filter(e => e.tipo === T_SUELDO_SOCIO && esLunes(e.datos?.desde)).sort(ordenDe);
  const pagos = v.filter(e => e.tipo === T_PAGO_SOCIO), descuentos = v.filter(e => e.tipo === T_DESCUENTO_SOCIO);
  const ids = [...new Set(sueldos.map(s => s.datos.socioId))];
  return ids.map(socioId => {
    const mios = sueldos.filter(s => s.datos.socioId === socioId), ultimo = mios[mios.length - 1];
    const misPagos = pagos.filter(p => p.datos.socioId === socioId).sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.cuando).localeCompare(String(b.cuando)));
    const misDesc = descuentos.filter(d => d.datos.socioId === socioId);
    const semanas = [];
    for (let lunes = mios[0].datos.desde, k = 0; k < 600; lunes = sumarDias(lunes, 7), k++) {
      const sabado = sabadoDe(lunes), llego = sabado <= hoy;
      if (!llego && !(tambienEnCurso && lunes <= hoy)) break;
      const sueldo = sueldoDeLaSemana(mios, lunes);
      const desc = misDesc.filter(d => d.datos.semana === lunes), descontado = sumarDinero(desc.map(d => d.datos.monto));
      if (sueldo === 0 && !desc.length) continue;
      semanas.push({ lunes, sabado, sueldo, descontado, generado: sumarDinero(sueldo, -descontado), enCurso: !llego, descuentos: desc.map(d => ({ id: d.id, monto: d.datos.monto, motivo: d.datos.motivo, quien: d.quien?.nombre || "", fecha: d.fecha })) });
    }
    const cuentan = semanas.filter(s => !s.enCurso);
    const generado = sumarDinero(cuentan.map(s => s.generado)), descontado = sumarDinero(cuentan.map(s => s.descontado)), pagado = sumarDinero(misPagos.map(p => p.datos.monto));
    // Los pagos tapan las semanas de la más vieja a la más nueva.
    let bolsa = pagado;
    for (const s of cuentan) { const tapa = Math.min(bolsa, s.generado); s.pagado = centavos(tapa); s.falta = sumarDinero(s.generado, -tapa); bolsa = sumarDinero(bolsa, -tapa); }
    const pendientes = cuentan.filter(s => s.falta > 0);
    return {
      socioId, nombre: ultimo.datos.nombre, cuentaId: [...mios].reverse().find(s => s.datos.cuentaId)?.datos.cuentaId || "",
      semanalHoy: sueldoDeLaSemana(mios, lunesDe(hoy)), desde: mios[0].datos.desde,
      historialDeSueldo: mios.map(s => ({ id: s.id, desde: s.datos.desde, monto: s.datos.monto, antes: s.datos.antes, quien: s.quien?.nombre || "", fecha: s.fecha })),
      semanas, generado, descontado, pagado, debe: sumarDinero(generado, -pagado), adelanto: bolsa > 0 ? bolsa : 0,
      pendientes, pagos: misPagos.map(p => ({ id: p.id, fecha: p.fecha, monto: p.datos.monto, medio: p.datos.medio, nota: p.datos.nota || "", quien: p.quien?.nombre || "" })),
    };
  }).sort((a, b) => b.semanalHoy - a.semanalHoy || a.nombre.localeCompare(b.nombre));
}

// Para los costos: un renglón por semana ya generada, el sábado, como gasto general de administración.
export const renglonesDeSocios = (eventos = [], hoy) => cuentasDeSocios(eventos, hoy).flatMap(c => c.semanas.filter(s => !s.enCurso && s.generado !== 0).map(s => ({
  personaId: c.socioId, nombre: c.nombre, fecha: s.sabado, monto: s.generado, concepto: CONCEPTO_DE_COSTO, que: "Sueldo de socio",
  detalle: `semana del ${fechaDicha(s.lunes)}${s.descontado ? ` (sueldo ${fmt(s.sueldo)}, descuento ${fmt(s.descontado)})` : ""}`, evs: [] })));

// LA PREGUNTA DEL SÁBADO: de cada socio, su semana más vieja que sigue sin pagar (ya llegó su sábado).
export const semanasPorPagar = (eventos = [], hoy) => cuentasDeSocios(eventos, hoy).filter(c => c.pendientes.length)
  .map(c => ({ socioId: c.socioId, nombre: c.nombre, semana: c.pendientes[0], cuantas: c.pendientes.length, debe: c.debe }));
