// ════════════════════════════════════════════════════════════════════════
//  LA APP PREGUNTA Y ELLOS SÓLO CONTESTAN (Luis, 5 dic)
//
//  «Yo no tengo los datos; los que deberían usarla son mis hermanos.» Lo que le falta al sistema casi siempre lo sabe
//  alguien de memoria: qué hay sembrado, cuánto mide una parcela, desde cuándo trabaja una persona, para qué fue una
//  compra. En vez de esperar a que esa persona encuentre la pantalla donde se llena, la app se lo PREGUNTA a quien lo
//  sabe, de una en una, y contestar es un toque o un número.
//
//  Reglas que no se rompen:
//   · No inventa preguntas: cada una sale de algo que de verdad falta (lo mismo que dicen «Qué falta», el Inventario o
//     Finanzas → Resultados). Contestada, deja de salir sola: no hay lista de «ya contestadas» que cuidar.
//   · No inventa respuestas: «no sé» es saltar, y nada se guarda sin que la persona lo diga. Lo que es de seguridad
//     (la etiqueta de un producto) se pide como número, nunca con botones que propongan un valor.
//   · Cada respuesta se guarda con la MISMA forma que deja su pantalla (una siembra como la del Calendario, un gasto
//     clasificado como en Finanzas), a nombre de quien contestó.
//   · A cada quien lo suyo: lo del campo es del agrónomo; lo de la gente y el dinero, de la administración. Al
//     administrador le salen también las del campo, al final y dicho de quién son, por si las sabe.
//
//  Es puro: `preguntasDe` dice qué preguntar y `contestar` dice QUÉ ESCRIBIR. La pantalla sólo pinta y guarda.
// ════════════════════════════════════════════════════════════════════════
import { queFalta } from "./arranque.js";
import { claseDeInsumo, DESTINOS_DE_INSUMO } from "./resultado.js";
import { renglonesAplicables } from "./lectura.js";
import { siembraNueva } from "./ciclos.js";
import { fmt, estaCancelado, vivos, periodoEnPalabras, sumarDias } from "./calculos.js";
import { proponerConciliacion } from "./banco.js";
import { semanasPorPagar, pagarASocio, T_SUELDO_SOCIO } from "./cuentaSocios.js";
import { gastoDeMaquina } from "./equipos.js";

const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const mesEnPalabras = (m) => (/^\d{4}-\d{2}$/.test(m || "") ? `${MES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}` : "");
// «3 de diciembre» (y el año sólo si no es el de hoy): una fecha dicha como se dice, no como se guarda.
export const diaEnPalabras = (f, hoy = "") => (/^\d{4}-\d{2}-\d{2}$/.test(f || "") ? `${Number(f.slice(8))} de ${MES[Number(f.slice(5, 7)) - 1]}${f.slice(0, 4) !== String(hoy).slice(0, 4) ? ` de ${f.slice(0, 4)}` : ""}` : "");
// Lo que queda anotado en una parcela de la que se dijo «no hay nada sembrado». Es lo que la persona contestó, no un
// cultivo: los costos que caigan ahí salen con ese nombre (una parcela sin ningún ciclo usa su cultivo anotado).
export const EN_DESCANSO = "En descanso";
// De quién es cada clase de pregunta. El primero es quien la sabe; a los demás les sale después, dicho de quién es.
export const CLASES = {
  destino:   { de: ["admin"], dice: "Dinero por clasificar" },
  socio:     { de: ["admin"], dice: "Los sueldos de los socios" },
  banco:     { de: ["admin"], dice: "Un movimiento del banco" },
  ingreso:   { de: ["admin"], dice: "La gente" },
  etiqueta:  { de: ["agronomo", "admin"], dice: "La etiqueta de un producto" },
  siembra:   { de: ["agronomo", "admin"], dice: "Qué hay sembrado" },
  hectareas: { de: ["agronomo", "admin"], dice: "Cuánto mide" },
};
const DE_QUIEN = { agronomo: "el agrónomo", admin: "la administración" };
// El orden en que salen. `etiquetaYa` es la etiqueta de un producto que YA SE APLICÓ: es seguridad de personas (hoy la app
// le dice «no se sabe» a quien va a entrar a esa parcela), así que va antes que todo lo demás del campo.
// A la administración: primero la compra por clasificar (es dinero y lo sabe de memoria); después lo del campo, que también
// suele saber; la fecha de ingreso de cada quien va DESPUÉS, porque casi siempre hay que ir a buscarla en un papel y una
// pregunta que no se puede contestar de memoria, puesta al frente, hace que se cierre la tarjeta y ya no se vea lo demás.
// Los movimientos del banco van después de lo del campo: pueden ser muchos (un mes entero) y no deben tapar lo demás.
// Los sueldos de los socios van justo después: se saben de memoria y, si no se dicen, la cuenta de la familia se atrasa.
const ORDEN = { admin: ["destino", "socio", "etiquetaYa", "siembra", "hectareas", "banco", "ingreso", "etiqueta"], agronomo: ["etiquetaYa", "siembra", "hectareas", "etiqueta"] };
const CON_ETIQUETA = ["agroquimico", "nutricion"];   // lo mismo que señala el Inventario («Falta de la etiqueta»)
const vivo = (x) => x && x.activo !== false && !x.cancelado && !x._borrado;

// Los meses que se ofrecen para «¿en qué mes se sembró?»: el de hoy y los ocho anteriores, del más reciente al más viejo.
export function mesesHacia(hoy, cuantos = 9) {
  const [a, m] = String(hoy || "").split("-").map(Number); if (!a || !m) return [];
  return Array.from({ length: cuantos }, (_, i) => { const n = a * 12 + (m - 1) - i; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`; });
}

// QUÉ SE LE PREGUNTA A ESTE PERFIL, en orden. Cada pregunta trae lo que la pantalla necesita para pintarla y `id` fijo
// (la misma cosa que falta = la misma pregunta, en cualquier teléfono).
export function preguntasDe(data = {}, { rol, hoy } = {}) {
  const orden = ORDEN[rol]; if (!orden) return [];
  const f = queFalta({ parcelas: data.parcelas, siembras: data.siembras, trabajadores: data.trabajadores, encargados: data.encargados });
  const parcelas = (data.parcelas || []).filter(vivo), ranchoDe = new Map(parcelas.map(p => [p.id, p.ranchoId || ""]));
  const nombreRancho = (id) => (data.ranchos || []).find(r => r.id === id)?.nombre || "";
  const deOtro = (clase) => (CLASES[clase].de[0] === rol ? null : DE_QUIEN[CLASES[clase].de[0]]);
  const por = { destino: [], socio: [], banco: [], ingreso: [], etiquetaYa: [], etiqueta: [], siembra: [], hectareas: [] };

  // ── Qué hay sembrado: la parcela de la que nunca se ha dicho nada (ni ciclo ni cultivo anotado) ──
  const sinCultivo = f.parcelas.filter(x => x.falta.includes("cultivo"));
  // Los cultivos se ofrecen con el más usado primero (por las siembras y los cultivos ya anotados: no es una suposición,
  // es lo que ya se dijo); a igual uso, en el orden del catálogo. La tarjeta enseña los primeros y deja abrir los demás.
  const usos = new Map();
  for (const sb of (data.siembras || []).filter(vivo)) usos.set(sb.cultivoId, (usos.get(sb.cultivoId) || 0) + 1);
  const anotados = new Map(); for (const pa of parcelas) if (pa.cultivo) anotados.set(pa.cultivo, (anotados.get(pa.cultivo) || 0) + 1);
  const cultivos = (data.cultivos || []).filter(c => vivo(c) && c.nombre).map((c, i) => ({ id: c.id, nombre: c.nombre, emoji: c.emoji || "", _uso: (usos.get(c.id) || 0) + (anotados.get(c.nombre) || 0), _i: i }))
    .sort((a, b) => b._uso - a._uso || a._i - b._i).map(({ _uso, _i, ...c }) => c);
  for (const x of sinCultivo) {
    const rancho = ranchoDe.get(x.id), otras = sinCultivo.filter(y => y.id !== x.id);
    const delRancho = rancho ? otras.filter(y => ranchoDe.get(y.id) === rancho) : [];
    por.siembra.push({
      id: `siembra:${x.id}`, clase: "siembra", sobre: { sec: "parcelas", id: x.id, nombre: x.nombre }, forma: "cultivo",
      texto: `¿Qué hay sembrado en ${x.nombre}?`, cultivos, meses: mesesHacia(hoy),
      // Lo mismo en las demás que tampoco lo tienen dicho: las de su rancho, o todas. Sólo se ofrece; lo marca la persona.
      tambien: [
        ...(delRancho.length && delRancho.length < otras.length ? [{ id: "rancho", dice: delRancho.length === 1 ? `la otra de ${nombreRancho(rancho) || "su rancho"} (${delRancho[0].nombre})` : `las otras ${delRancho.length} de ${nombreRancho(rancho) || "su rancho"}`, parcelas: delRancho.map(y => y.id) }] : []),
        ...(otras.length ? [{ id: "todas", dice: otras.length === 1 ? `la otra que falta (${otras[0].nombre})` : `las otras ${otras.length} que faltan`, parcelas: otras.map(y => y.id) }] : []),
      ],
    });
  }

  // ── Cuánto mide ──
  for (const x of f.parcelas.filter(y => y.falta.includes("hectáreas")))
    por.hectareas.push({ id: `hectareas:${x.id}`, clase: "hectareas", sobre: { sec: "parcelas", id: x.id, nombre: x.nombre }, forma: "numero", unidad: "hectáreas", texto: `¿Cuántas hectáreas tiene ${x.nombre}?` });

  // ── La etiqueta de un producto: reentrada y carencia. Primero los que ya se aplicaron (son los que hoy dicen «no se sabe») ──
  const aplicados = new Set((data.aplicaciones || []).filter(a => a && !a.cancelado).flatMap(a => (a.productos || []).map(p => p.insumoId)));
  const sinEtiqueta = (data.inventario || []).filter(i => vivo(i) && CON_ETIQUETA.includes(i.cat) && (i.reentradaDias == null || i.carenciaDias == null));
  for (const i of [...sinEtiqueta.filter(x => aplicados.has(x.id)), ...sinEtiqueta.filter(x => !aplicados.has(x.id))]) {
    const pide = [i.reentradaDias == null && "reentrada", i.carenciaDias == null && "carencia"].filter(Boolean);
    por[aplicados.has(i.id) ? "etiquetaYa" : "etiqueta"].push({ id: `etiqueta:${i.id}`, clase: "etiqueta", sobre: { sec: "inventario", id: i.id, nombre: i.nombre }, forma: "etiqueta", pide,
      texto: `¿Qué dice la etiqueta de ${i.nombre}?`, ayuda: `${aplicados.has(i.id) ? "Ya se aplicó y la app no puede decir cuándo se puede volver a entrar. " : ""}Días completos, como dice la etiqueta (si viene en horas: hasta 24 h es 1 día). Cero también es una respuesta.` });
  }

  // ── Desde cuándo trabaja cada quien (sin eso no se le calculan aguinaldo ni vacaciones) ──
  for (const x of f.personas.filter(y => y.falta.includes("fecha de ingreso")))
    por.ingreso.push({ id: `ingreso:${x.sec}:${x.id}`, clase: "ingreso", sobre: { sec: x.sec, id: x.id, nombre: x.nombre }, forma: "fecha", texto: `¿Desde cuándo trabaja ${x.nombre} en el rancho?`, ayuda: "Su fecha de ingreso. Sin ella no se le pueden calcular aguinaldo ni vacaciones." });

  // ── Dinero por clasificar: una compra de insumos de la que nadie ha dicho qué fue (casi siempre, una factura subida) ──
  const lecturaDe = new Map((data.lecturas || []).map(l => [l.id, l])), maquinas = (data.maquinaria || []).filter(vivo);
  for (const e of (data.egresos || []).filter(x => x && !estaCancelado(x) && x.personal !== true && claseDeInsumo(x) === "por_clasificar").sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))) {
    const rs = e.origenLectura ? renglonesAplicables(lecturaDe.get(e.origenLectura)).sirven : [];
    por.destino.push({ id: `destino:${e.id}`, clase: "destino", sobre: { sec: "egresos", id: e.id, nombre: e.concepto || "Compra" }, forma: "destino",
      texto: `${e.concepto || "Una compra"} por ${fmt(e.monto)}${diaEnPalabras(e.fecha, hoy) ? `, del ${diaEnPalabras(e.fecha, hoy)}` : ""}: ¿qué pasó con eso?`,
      detalle: rs.slice(0, 4).map(r => `${r.cantidad} ${r.unidad || ""} ${r.concepto}`.replace(/\s+/g, " ").trim()).concat(rs.length > 4 ? [`…y ${rs.length - 4} renglón(es) más`] : []),
      // Si hay máquinas dadas de alta, también pudo ser una refacción o un aceite para una de ellas (Luis y Migue, 23 dic).
      opciones: [...Object.entries(DESTINOS_DE_INSUMO).slice(0, 2), ...(maquinas.length ? [["maquina", "Fue para una máquina o vehículo"]] : []), ...Object.entries(DESTINOS_DE_INSUMO).slice(2)].map(([v, l]) => ({ v, l })),
      maquinas: maquinas.map(m => ({ id: m.id, nombre: m.nombre })),
      parcelas: parcelas.map(p => ({ id: p.id, nombre: p.nombre })) });
  }

  // ── La semana de un socio que ya se generó (llegó su sábado) y nadie ha dicho que se pagó (Luis, 10 dic) ──
  for (const x of semanasPorPagar(data.eventos || [], hoy)) {
    const s = x.semana, ultimo = [...(data.eventos || [])].filter(e => e.tipo === T_SUELDO_SOCIO && e.datos?.socioId === x.socioId && e.estado !== "cancelado").pop();
    if (!ultimo) continue;
    por.socio.push({ id: `socio:${x.socioId}:${s.lunes}`, clase: "socio", forma: "socio", sobre: { sec: "eventos", id: ultimo.id, nombre: x.nombre }, socioId: x.socioId, semana: s.lunes, falta: s.falta,
      texto: `¿Ya se le pagó a ${x.nombre} su semana ${periodoEnPalabras(s.lunes, sumarDias(s.lunes, 6)).replace(/ de \d{4}$/, "")}?`,
      detalle: [`${s.falta === s.generado ? "Son" : "Le faltan"} ${fmt(s.falta)}${x.cuantas > 1 ? ` · tiene ${x.cuantas} semanas sin pagar (${fmt(x.debe)})` : ""}`] });
  }

  // ── Un movimiento del banco SIN EXPLICACIÓN (de un estado de cuenta que cuadró): ninguno se queda sin nombre ──
  for (const p of movimientosPorExplicar(data, hoy)) por.banco.push(p);

  return orden.flatMap(grupo => por[grupo].map(p => ({ ...p, deOtro: deOtro(p.clase) })));
}

// LOS MOVIMIENTOS DEL BANCO QUE NADIE HA EXPLICADO, como preguntas (Luis, 6 dic; punto 8 del plan). Sólo de estados de
// cuenta CONFIABLES (los que no cuadraron no alimentan nada). Lo que se ofrece, sin escoger por la persona: lo ya
// capturado que cuadra (con el criterio en palabras; si hay varios, todos y ninguno marcado), «es personal», «traspaso
// entre cuentas nuestras» u «otra cosa» con lo que la persona escriba. El movimiento del banco no se edita: sólo se le
// anota qué fue, igual que en la pantalla del banco. Del más reciente al más viejo (lo reciente se recuerda mejor).
const montoDe = (m) => (Number(m.cargo) > 0 ? Number(m.cargo) : Number(m.abono) || 0);
function movimientosPorExplicar(data, hoy) {
  const estados = (data.estados_cuenta || []).filter(e => e && e.confiable && !estaCancelado(e) && !e._borrado);
  const yaConciliados = estados.flatMap(e => (e.movimientos || []).map(m => m.conciliadoCon).filter(Boolean));
  const egresos = vivos(data.egresos || []), ingresos = vivos(data.ingresos || []);
  const salida = [];
  for (const e of estados) (e.movimientos || []).forEach((m, i) => {
    if (!m || m.conciliadoCon || m.explicacion || !(montoDe(m) > 0)) return;
    const esSalida = Number(m.cargo) > 0, cuenta = [e.banco, e.cuenta].filter(Boolean).join(" ");
    const r = proponerConciliacion({ movimiento: { ...m, cargo: Number(m.cargo) || 0, abono: Number(m.abono) || 0 }, candidatos: (esSalida ? egresos : ingresos).map(c => ({ ...c, proveedor: c.proveedor || "", cliente: c.cliente || "" })), yaConciliados });
    const propuestas = r.hay ? (r.varias ? r.propuestas : [r.propuesta]) : [];
    salida.push({
      id: `banco:${e.id}:${i}`, clase: "banco", forma: "banco", _fecha: m.fecha || "",
      sobre: { sec: "estados_cuenta", id: e.id, nombre: cuenta || "Estado de cuenta" },
      mov: { i, fecha: m.fecha, concepto: m.concepto, saldo: m.saldo ?? null },
      texto: `${esSalida ? "Salieron" : "Entraron"} ${fmt(montoDe(m))} ${esSalida ? "de" : "a"} ${cuenta || "la cuenta"}${diaEnPalabras(m.fecha, hoy) ? ` el ${diaEnPalabras(m.fecha, hoy)}` : ""}: ¿qué fue?`,
      detalle: m.concepto ? [`Dice el banco: «${String(m.concepto).slice(0, 120)}»`] : [],
      candidatos: propuestas.map(x => ({ id: x.candidato.id, dice: `${x.candidato.concepto || x.candidato.categoria || (esSalida ? "Gasto" : "Ingreso")} · ${fmt(x.candidato.monto)}${x.candidato.fecha ? ` · ${diaEnPalabras(x.candidato.fecha, hoy)}` : ""}`, porque: x.dice })),
      varias: propuestas.length > 1, esSalida,
    });
  });
  return salida.sort((a, b) => String(b._fecha).localeCompare(String(a._fecha))).map(({ _fecha, ...p }) => p);
}

const entero = (v) => (String(v ?? "").trim() !== "" && /^\d+$/.test(String(v).trim()) ? Number(v) : null);
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// CUÁNTAS FALTAN se cuenta con las SUYAS; si no tiene ninguna propia, con las que sabe mejor otra persona (a la
// administración, las del campo). Lo usan la tarjeta y el renglón que la deja volver a poner: dicen lo mismo.
export function cuantasFaltan(lista) {
  const todas = Array.isArray(lista) ? lista : [];
  const mias = todas.filter(x => !x.deOtro).length;
  return { mias, cuantas: mias || todas.length, delCampo: !mias && todas.length > 0 };
}

export const idDeSiembraDicha = (parcelaId, cultivoId, mes) => `si-dicho-${parcelaId}-${cultivoId}-${mes}`;

// QUÉ SE ESCRIBE con una respuesta. No guarda nada: devuelve `escribir` (alta o corrección, en orden) y lo que se le
// dice a la persona. Lo que no se puede guardar se dice con su porqué (`ok: false`), y no se guarda a medias.
export function contestar(pregunta, respuesta = {}, { data = {}, quien, hoy, ahora, puede } = {}) {
  const no = (dice) => ({ ok: false, dice, escribir: [] });
  if (!pregunta || !CLASES[pregunta.clase]) return no("No se reconoce la pregunta.");
  if (!CLASES[pregunta.clase].de.includes(quien?.rol)) return no("Esta pregunta no es para este perfil.");
  const de = (sec, id) => (data[sec] || []).find(x => x.id === id);
  const reg = de(pregunta.sobre.sec, pregunta.sobre.id);
  if (!reg) return no("Eso ya no existe: quizá alguien lo quitó.");

  if (pregunta.clase === "socio") {
    const vigente = semanasPorPagar(data.eventos || [], hoy).find(x => x.socioId === pregunta.socioId);
    if (!vigente || vigente.semana.lunes !== pregunta.semana) return no("Esa semana ya está anotada como pagada.");
    const monto = respuesta.completa ? vigente.semana.falta : Number(String(respuesta.monto ?? "").replace(",", "."));
    if (!(monto > 0)) return no("Escribe cuánto se le entregó.");
    const r = pagarASocio({ permitido: puede ? puede("autorizar_pagos") : undefined, eventos: data.eventos || [], socioId: pregunta.socioId, monto, medio: respuesta.medio || "efectivo",
      nota: "contestado en la pregunta del inicio", hoy, quien, cuando: ahora || new Date().toISOString(), fecha: hoy });
    if (!r.ok) return no(r.dice);
    return { ok: true, escribir: [{ accion: "add", sec: "eventos", registro: r.evento }], dice: `Anotado: se le pagaron ${fmt(monto)} a ${pregunta.sobre.nombre}.${r.avisos?.length ? " " + r.avisos.join(" ") : ""}` };
  }

  if (pregunta.clase === "siembra") {
    if (respuesta.descanso) return { ok: true, escribir: [{ accion: "upd", sec: "parcelas", registro: { ...reg, cultivo: EN_DESCANSO } }], dice: `Anotado: en ${reg.nombre} no hay nada sembrado por ahora. Cuando se siembre, se dice en el Calendario.` };
    const cul = (data.cultivos || []).find(c => c.id === respuesta.cultivoId);
    if (!cul) return no("Falta decir qué cultivo es.");
    if (!/^\d{4}-\d{2}$/.test(respuesta.mes || "")) return no("Falta decir en qué mes se sembró.");
    if (respuesta.mes > String(hoy || "").slice(0, 7)) return no("Ese mes todavía no llega: lo que se va a sembrar se planea en el Calendario.");
    // Sólo las que SIGUEN sin dato: si otra persona ya contestó alguna, no se le pone encima.
    const f = queFalta({ parcelas: data.parcelas, siembras: data.siembras });
    const faltan = new Set(f.parcelas.filter(x => x.falta.includes("cultivo")).map(x => x.id));
    if (!faltan.has(reg.id)) return no(`De ${reg.nombre} ya se dijo qué hay sembrado.`);
    const destinos = [reg.id, ...[...new Set(respuesta.tambien || [])].filter(id => id !== reg.id && faltan.has(id))];
    const escribir = [];
    for (const id of destinos) {
      const p = de("parcelas", id); if (!p) continue;
      // «En tal parcela hay tal cultivo, sembrado tal mes» es UN hecho con nombre propio: lleva identificador fijo. Si dos
      // personas lo contestan en dos teléfonos sin señal (el agrónomo y la administración saben lo mismo), queda una siembra,
      // no dos. Si contestan distinto, quedan las dos a la vista en el Calendario, para que alguien diga cuál es.
      escribir.push({ accion: "add", sec: "siembras", registro: siembraNueva({ id: idDeSiembraDicha(id, cul.id, respuesta.mes), parcelaId: id, cultivo: cul, variedadId: respuesta.variedadId || "", fechaSiembra: `${respuesta.mes}-01`, quien }) });
      escribir.push({ accion: "upd", sec: "parcelas", registro: { ...p, cultivo: cul.nombre } });
    }
    const n = destinos.length;
    return { ok: true, escribir, dice: `Anotado: ${cul.nombre} en ${n === 1 ? reg.nombre : `${n} parcelas`}, sembrado en ${mesEnPalabras(respuesta.mes)}. Las fechas y la variedad se afinan en el Calendario.` };
  }

  if (pregunta.clase === "hectareas") {
    const h = Number(String(respuesta.hectareas ?? "").replace(",", "."));
    if (!(h > 0)) return no("Escribe cuántas hectáreas son (un número mayor que cero).");
    if (h > 2000) return no("Son demasiadas hectáreas para una sola parcela: revisa el número.");
    return { ok: true, escribir: [{ accion: "upd", sec: "parcelas", registro: { ...reg, hectareas: Math.round(h * 100) / 100 } }], dice: `Anotado: ${reg.nombre} tiene ${Math.round(h * 100) / 100} ha.` };
  }

  if (pregunta.clase === "etiqueta") {
    const re = entero(respuesta.reentradaDias), ca = entero(respuesta.carenciaDias);
    const escritoRe = String(respuesta.reentradaDias ?? "").trim() !== "", escritoCa = String(respuesta.carenciaDias ?? "").trim() !== "";
    if ((escritoRe && re === null) || (escritoCa && ca === null)) return no("Los días van en números enteros, sin letras ni decimales.");
    if (re === null && ca === null) return no("Escribe al menos uno de los dos datos de la etiqueta.");
    if ((re ?? 0) > 365 || (ca ?? 0) > 365) return no("Más de un año no puede ser: revisa el número.");
    const cambio = { ...(re !== null && reg.reentradaDias == null ? { reentradaDias: re } : {}), ...(ca !== null && reg.carenciaDias == null ? { carenciaDias: ca } : {}) };
    if (!Object.keys(cambio).length) return no(`La etiqueta de ${reg.nombre} ya estaba capturada.`);
    const partes = [cambio.reentradaDias != null && `reentrada ${cambio.reentradaDias} día(s)`, cambio.carenciaDias != null && `carencia al corte ${cambio.carenciaDias} día(s)`].filter(Boolean);
    return { ok: true, escribir: [{ accion: "upd", sec: "inventario", registro: { ...reg, ...cambio } }], dice: `Anotado de ${reg.nombre}: ${partes.join(" y ")}.` };
  }

  if (pregunta.clase === "ingreso") {
    const fecha = String(respuesta.fecha || "");
    if (!FECHA.test(fecha) || isNaN(new Date(`${fecha}T12:00:00Z`).getTime())) return no("Escribe la fecha completa: día, mes y año.");
    if (fecha > String(hoy || "")) return no("La fecha de ingreso no puede ser después de hoy.");
    if (fecha < "1950-01-01") return no("Esa fecha es demasiado antigua: revisa el año.");
    return { ok: true, escribir: [{ accion: "upd", sec: pregunta.sobre.sec, registro: { ...reg, fechaIngreso: fecha } }], dice: `Anotado: ${reg.nombre} trabaja en el rancho desde el ${diaEnPalabras(fecha, "")}.` };
  }

  if (pregunta.clase === "destino") {
    if (claseDeInsumo(reg) !== "por_clasificar") return no("Ese gasto ya lo clasificó alguien.");
    if (respuesta.destino === "maquina") {
      const g = gastoDeMaquina(reg, (data.maquinaria || []).find(m => m.id === respuesta.maquinaId)); if (!g.ok) return no(g.dice);
      return { ok: true, escribir: [{ accion: "upd", sec: "egresos", registro: { ...g.egreso, clasificadoPor: quien?.nombre || "", clasificadoEn: ahora || "", clasificadoAl: "contestar la pregunta del inicio" } }], dice: `Anotado: ${g.dice}` };
    }
    if (!DESTINOS_DE_INSUMO[respuesta.destino]) return no("Falta decir qué pasó con esa compra.");
    const parcela = respuesta.destino === "produccion" ? de("parcelas", respuesta.parcelaId) : null;
    if (respuesta.destino === "produccion" && !parcela) return no("Si se usó directo, falta decir en qué parcela.");
    const registro = { ...reg, destinoInsumo: respuesta.destino, ...(parcela ? { parcelaId: parcela.id } : {}), clasificadoPor: quien?.nombre || "", clasificadoEn: ahora || "", clasificadoAl: "contestar la pregunta del inicio" };
    const fue = respuesta.destino === "produccion" ? `se usó directo en ${parcela.nombre}` : respuesta.destino === "inventario" ? "entró al almacén (cuenta como costo cuando se use)" : respuesta.destino === "general" ? "fue de uso general del rancho" : "no era un insumo: queda como otro gasto";
    return { ok: true, escribir: [{ accion: "upd", sec: "egresos", registro }], dice: `Anotado: ${reg.concepto || "esa compra"} ${fue}.`, cargarAlAlmacen: respuesta.destino === "inventario" && !!reg.origenLectura };
  }
  if (pregunta.clase === "banco") {
    const movs = reg.movimientos || [], { i, fecha, concepto, saldo } = pregunta.mov || {};
    const m = movs[i];
    // El renglón tiene que ser el mismo que se preguntó (fecha, concepto y saldo), no otro que quedó en su lugar.
    if (!m || m.fecha !== fecha || m.concepto !== concepto || (m.saldo ?? null) !== (saldo ?? null)) return no("Ese movimiento ya no está igual en el estado de cuenta: ábrelo en Banco.");
    if (m.conciliadoCon || m.explicacion) return no("Ese movimiento ya lo explicó alguien.");
    let cambio;
    if (respuesta.tipo === "capturado") {
      const vigente = movimientosPorExplicar(data, hoy).find(x => x.id === pregunta.id);
      const c = (vigente?.candidatos || []).find(x => x.id === respuesta.id);
      if (!c) return no("Ese registro ya no cuadra con el movimiento (o ya se ligó a otro).");
      const registro = [...(data.egresos || []), ...(data.ingresos || [])].find(x => x.id === c.id);
      cambio = { conciliadoCon: c.id, tieneComprobante: !!registro?.uuid, criterio: c.porque };
    } else if (respuesta.tipo === "personal") cambio = { explicacion: "Personal: no es del rancho", destino: "personal" };
    else if (respuesta.tipo === "traspaso") cambio = { explicacion: "Traspaso entre cuentas nuestras", traspaso: true };
    else if (respuesta.tipo === "otro") {
      const t = String(respuesta.texto || "").trim();
      if (t.length < 3) return no("Escribe qué fue, aunque sea en pocas palabras.");
      cambio = { explicacion: t.slice(0, 300) };
    } else return no("Falta decir qué fue.");
    const anotado = { ...cambio, anotadoPor: quien?.nombre || "", anotadoEn: ahora || "", anotadoAl: "contestar la pregunta del inicio" };
    const dice = cambio.conciliadoCon ? "Anotado: ese movimiento es lo que ya estaba capturado." : cambio.destino === "personal" ? "Anotado como personal: no cuenta para el rancho y el estado de cuenta sigue cuadrando." : cambio.traspaso ? "Anotado como traspaso entre cuentas nuestras: no es ingreso ni gasto." : "Anotado. Si es un gasto o un ingreso del rancho que no está capturado, captúralo en Finanzas.";
    return { ok: true, escribir: [{ accion: "upd", sec: "estados_cuenta", registro: { ...reg, movimientos: movs.map((x, k) => (k === i ? { ...x, ...anotado } : x)) } }], dice };
  }
  return no("No se reconoce la pregunta.");
}
