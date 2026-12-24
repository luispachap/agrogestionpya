// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  UN PAQUETE: LO QUE CLAUDE LE DA A LUIS PARA METER EN LA APP (Luis, 24 dic: «se me ocurre ponerte algo en la aplicación
//  para que yo pueda meterle lo que tú me des… yo sería tu API a AgroGestión»). Puro: no escribe ni lee nada del teléfono.
//
//  Es un TEXTO que se copia del chat y se pega aquí, un renglón por cosa, que cualquiera puede leer:
//
//    AGROGESTION 1 | paquete: deudas-del-chile | titulo: Lo que dio el cliente del chile
//    deuda | de: Fulano | dio: dinero | concepto: Préstamo | monto: 100000 | fecha: 2026-10-31 | se paga: cosecha
//    FIN | renglones: 1 | suma: 100000.00 | huella: 1a2b3c4d
//
//  LAS REGLAS
//   · El texto no guarda nada: propone. La app dice en palabras qué va a quedar, renglón por renglón, y Luis aprueba.
//   · Lo que se puede meter es una lista CERRADA (src/paqueteOperaciones.js), y cada cosa se arma con la función que su
//     pantalla ya usa. No hay permisos nuevos: escribe su sesión, y la base valida lo mismo de siempre.
//   · El último renglón dice cuántos son y cuánto suman: un texto copiado a medias no mete nada.
//   · Un renglón que ya se metió no se repite (el identificador sale de lo que dice). Lo que alguien ya había capturado por su
//     lado se dice, y sólo entra si Luis dice que es otro (o que es el mismo: entonces se liga y no cuenta dos veces). Lo que ya
//     había entrado y alguien canceló no revive callado: se dice quién y por qué.
//   · Cada registro dice de qué paquete salió (`dePaquete`) y quién lo metió. Un hecho (`paquete_metido`) lleva la lista de
//     todo lo que entró, y con ella se deshace completo: el dinero se cancela con su motivo, nunca se borra, y lo que alguien
//     ya cambió después se respeta y se dice. Ese hecho NO lleva cantidades ni nombres: la base se lo entrega a cualquiera que
//     lea el historial, y hay quien no puede ver las deudas. Lo que entró se dice con los registros mismos (`loQueMetio`). Un
//     identificador que no hizo el paquete puede traer un nombre escrito («cr-hoja-fulano-…»): ése va en clave.
//   · Cada registro se guarda UNA vez, con todo lo suyo (`juntarOps`): dos guardados del mismo en el mismo instante se cruzan en
//     la red y lo deshecho revivía.
//  Sólo lo ve la cuenta de Luis (`puedeMeterPaquetes`, src/acceso.js). Lo que mete queda a su nombre, como todo lo demás.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { fmt, sumarDinero, vivos, estaCancelado, marcarCancelado, saldoCredito, fechaCorta, nombreDelProveedor, usoDeSiembra } from "./calculos.js";
import { sha256Hex } from "./archivos.js";
import { nuevoEvento, vigentes, estaVigente, cancelarEvento, OPERACION_DE } from "./eventos.js";
import { nombreDeHecho } from "./nombresDeHechos.js";
import { T_CAJA_RAYA_DICHA, QUE_ENTRO } from "./cajaRaya.js";
import { T_PERSONA_RAYA } from "./costoRaya.js";
import { T_SALDO_INICIAL } from "./prestamos.js";
import { T_TRABAJO_RAYA } from "./trabajoDeRaya.js";
import { AJUSTES, TIPO_AJUSTE } from "./cuadrillas.js";
import { cambiosConEl, motivoPorLaOtra, reactivado } from "./deudas.js";
import { OPERACIONES_DE_PAQUETE } from "./paqueteOperaciones.js";

export const T_PAQUETE = "paquete_metido", VERSION_DE_PAQUETE = 1;
const llano = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const huellaDe = (t, n) => sha256Hex(new TextEncoder().encode(t)).slice(0, n);
const igual = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.005;

/* ════════════ EL TEXTO ════════════ */
const nombreDeCampo = (k) => String(k).replace(/_/g, " "), claveDeCampo = (k) => llano(k).replace(/ /g, "_");
// La coma sólo separa miles. «3,5» no se adivina: leerlo como 35 es peor que preguntar.
function cantidad(v) { const t = String(v ?? "").replace(/[$\s]/g, ""); return /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(t) ? Number(t.replace(/,/g, "")) : null; }
function dia(v) {
  const t = String(v ?? "").trim(), m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), f = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : t;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return null; const d = new Date(`${f}T12:00:00Z`); return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== f ? null : f;
}
// Un renglón: «operación | dato: valor | dato: valor». Lo que no se entiende se dice; nada se tira callado.
function leerRenglon(crudo, n) {
  const [op0, ...partes] = crudo.split("|").map(x => x.trim()), op = llano(op0), def = OPERACIONES_DE_PAQUETE[op], r = { n, crudo, op, nombre: def?.nombre || op0, campos: {}, mal: "" };
  const falla = (t) => { if (!r.mal) r.mal = t; };
  if (!def) falla(`La app no sabe hacer "${op0}". Quizá hace falta actualizarla.`);
  const dichos = new Map();
  for (const p of partes.filter(Boolean)) {
    const i = p.indexOf(":"); if (i < 1) { falla(`No se entiende "${p}".`); continue; }
    const k = claveDeCampo(p.slice(0, i)), v = p.slice(i + 1).trim(); if (dichos.has(k)) falla(`Trae dos veces "${nombreDeCampo(k)}".`); dichos.set(k, v);
  }
  r.monto = cantidad(dichos.get("monto")) || 0; if (!def) return r;
  for (const k of dichos.keys()) if (!def.campos[k]) falla(`La app no conoce "${nombreDeCampo(k)}" en ${def.nombre.toLowerCase()}. Quizá hace falta actualizarla.`);
  for (const [k, c] of Object.entries(def.campos)) {
    const v = dichos.get(k) ?? ""; if (!v) { if (c.si) falla(`Falta "${nombreDeCampo(k)}".`); continue; }
    if (c.t === "texto") r.campos[k] = v;
    else if (c.t === "fecha") { const f = dia(v); if (f) r.campos[k] = f; else falla(`"${nombreDeCampo(k)}" no es una fecha: ${v}.`); }
    else if (c.t === "uno") { const q = Object.entries(c.opciones).find(([o]) => llano(o) === llano(v)); if (q) r.campos[k] = q[1]; else falla(`"${nombreDeCampo(k)}" tiene que ser ${[...new Set(Object.keys(c.opciones))].slice(0, 12).join(", ")}; dice "${v}".`); }
    else { const x = cantidad(v); if (x == null || x < 0 || (c.t === "dinero" && c.si && !(x > 0))) falla(`"${nombreDeCampo(k)}" no es una cantidad: ${v}.`); else r.campos[k] = c.t === "dinero" ? sumarDinero(x) : x; }
  }
  return r;
}
const limpioDeRenglon = (l) => l.replace(/[\u00a0\u2007\u202f]/g, " ").replace(/[\u200b\u200e\u200f\ufeff]/g, "").replace(/\s+/g, " ").trim();

export function escribirPaquete({ id, titulo, renglones = [] }) {
  const v = (x) => limpioDeRenglon(String(x)).replace(/\|/g, "/"), cuerpo = [`AGROGESTION ${VERSION_DE_PAQUETE} | paquete: ${v(id)} | titulo: ${v(titulo)}`, ...renglones.map(({ op, ...c }) => [op, ...Object.entries(c).filter(([, x]) => x != null && x !== "").map(([k, x]) => `${nombreDeCampo(k)}: ${v(x)}`)].join(" | "))];
  return [...cuerpo, `FIN | renglones: ${renglones.length} | suma: ${sumarDinero(renglones.map(r => cantidad(r.monto) || 0)).toFixed(2)} | huella: ${huellaDe(cuerpo.join("\n"), 8)}`].join("\n");
}
// Hay aparatos que al copiar pegan todos los renglones en uno: se vuelven a partir donde empieza una operación con su primer dato
// («deuda | de:»). Una palabra suelta de un concepto no parte nada; y si algo no quedó, no salen la cuenta ni la suma.
const EMPIEZA = new RegExp(`\\s+(?=(?:AGROGESTION \\d+ ?\\| ?paquete|FIN ?\\| ?renglones|${Object.entries(OPERACIONES_DE_PAQUETE).map(([op, o]) => `${op} ?\\| ?${nombreDeCampo(Object.keys(o.campos)[0])}`).join("|")}):)`, "gi");
const esFin = (x) => /^fin *\|/.test(llano(x)), enRenglones = (t) => t.split(/\r?\n/).map(limpioDeRenglon).filter(x => x && !/^`{3}/.test(x)), primero = (v, re) => (String(v || "").match(re) || [""])[0];
// Se puede copiar el mensaje entero: se toma de AGROGESTION a FIN y lo demás no estorba.
export function leerPaquete(texto) {
  const no = (dice) => ({ ok: false, dice }), t = String(texto || ""), tal = enRenglones(t), l = tal.some(esFin) ? tal : enRenglones(tal.join(" ").replace(EMPIEZA, "\n")); if (!l.length) return no("Pega aquí lo que te dio Claude.");
  const empieza = (x) => /^agro ?gestion \d+ *\|/.test(llano(x)), i = l.findIndex(empieza); if (i < 0) return no("Ese texto no trae un paquete: empieza con AGROGESTION y acaba con FIN.");
  if (Number(llano(l[i]).match(/^agro ?gestion (\d+)/)[1]) > VERSION_DE_PAQUETE) return no("Ese paquete es de una versión más nueva de la app: actualízala y vuelve a pegarlo.");
  const j = l.findIndex((x, k) => k > i && esFin(x)); if (j < 0) return no("Se copió a medias: no llegó hasta el final (el renglón que dice FIN). Cópialo completo.");
  const datosDe = (x) => new Map(x.split("|").slice(1).map(p => { const k = p.indexOf(":"); return [claveDeCampo(p.slice(0, k)), p.slice(k + 1).trim()]; })), cab = datosDe(l[i]), fin = datosDe(l[j]);
  const renglones = l.slice(i + 1, j).filter(x => !x.startsWith("#")).map((x, k) => leerRenglon(x, k + 1)), suma = sumarDinero(renglones.map(r => r.monto)), son = Number(primero(fin.get("renglones"), /^\d+/)), debe = cantidad(primero(fin.get("suma"), /^\$? ?[\d,.]+/)), huella = primero(fin.get("huella"), /^\S+/);
  if (son !== renglones.length) return no(`Se copió a medias: trae ${renglones.length} ${renglones.length === 1 ? "renglón" : "renglones"} y son ${fin.get("renglones") || "?"}. Cópialo completo.`);
  if (debe == null || !igual(debe, suma)) return no(`El texto no cuadra: suma ${fmt(suma)} y debe sumar ${fmt(debe || 0)}. Cópialo otra vez.`);
  if (!renglones.length) return no("Ese paquete viene vacío.");
  const otros = l.slice(j + 1).filter(empieza).map(x => datosDe(x).get("titulo") || "sin título");
  const aviso = [huella && huella !== huellaDe(l.slice(i, j).join("\n"), 8) ? "Este texto no es exactamente el que te di: algo cambió al copiarlo o alguien lo corrigió. Revísalo antes de meterlo." : "",
    otros.length ? `Ahí vienen ${otros.length + 1} paquetes y éste es el primero. Al terminar, pega el que sigue: ${otros.map(t => `"${t}"`).join(", ")}.` : ""].filter(Boolean).join(" ");
  return { ok: true, id: cab.get("paquete") || "sin-nombre", titulo: cab.get("titulo") || "Paquete", renglones, suma, aviso };
}

/* ════════════ REVISARLO CONTRA LO QUE LA APP YA TIENE ════════════ */
export function aplicarA(datos, ops) {
  const d = { ...datos };
  for (const o of ops) { const l = Array.isArray(d[o.sec]) ? d[o.sec] : []; d[o.sec] = o.tipo === "del" ? l.filter(x => x.id !== o.id) : l.some(x => x.id === o.item.id) ? l.map(x => (x.id === o.item.id ? o.item : x)) : [...l, o.item]; }
  return d;
}
// Cada registro una sola vez, como queda al final: la deuda nace ya con lo que se le entregó, y deshacerla la guarda una vez.
export function juntarOps(ops) {
  const por = new Map();
  for (const o of ops) { const k = `${o.sec}|${o.tipo === "del" ? o.id : o.item.id}`, ya = por.get(k); if (!ya) por.set(k, o); else if (o.tipo === "del" && ya.tipo === "add") por.delete(k); else por.set(k, { ...o, tipo: o.tipo === "upd" && ya.tipo === "add" ? "add" : o.tipo }); }
  return [...por.values()];
}
const vive = (sec, x) => (sec === "eventos" ? estaVigente(x) : !estaCancelado(x));
// Quién lo canceló y por qué, sea un registro de dinero o un hecho. `SE_DESHIZO`: lo tachó deshacer un paquete, no una persona aparte.
const comoSeTacho = (y) => (y.cancelado && typeof y.cancelado === "object" ? { quien: y.cancelado.por?.nombre || "alguien", motivo: y.cancelado.motivo || "" } : { quien: y.canceladoPor || "alguien", motivo: y.motivoCancelacion || "" });
const SE_DESHIZO = 'Se deshizo "', punto = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
// Buscar por nombre: tiene que ser UNO. Si hay varios, se dice cuáles son.
function porNombre(lista, dicho, { que, una, otroNombre = () => "", enUso = () => true }) {
  if (!dicho) return { x: null };
  const t = llano(dicho), son = (l) => l.filter(y => llano(y.nombre) === t || llano(otroNombre(y)) === t), hallados = son(lista).length > 1 && son(lista.filter(enUso)).length === 1 ? son(lista.filter(enUso)) : son(lista);
  if (hallados.length === 1) return { x: hallados[0] };
  return { no: hallados.length ? `Hay ${hallados.length} ${que}s que se llaman "${dicho}" (${hallados.map(y => otroNombre(y) || y.nombre).join("; ")}): falta decir cuál.` : `No hay ${una ? "una" : "un"} ${que} que se llame "${dicho}".` };
}
// `paquete`: lo de `leerPaquete`. `sin`: renglones que se despalomearon. `con`: lo que Luis dijo de los que se parecen a algo ya
// capturado: "otro" (entra) o "mismo" (se liga con lo que ya estaba). Cada renglón se revisa sobre lo que dejaron los anteriores (las
// deudas y luego lo que se les baja).
// LO QUE YA ENTRÓ DESDE OTRO APARATO Y ÉSTE NO ACABA DE BAJAR: el hecho llega antes que los registros. Si se deja entrar, nace otra vez con
// otro identificador y al juntarse cuenta doble. El dinero no se borra nunca: si no está aquí, no ha bajado. Lo demás (una nota, una
// siembra) alguien pudo borrarlo a propósito: se espera sólo un rato.
const NUNCA_SE_BORRA = new Set(["creditos", "egresos", "ingresos"]), UN_RATO_MS = 15 * 60000;
function loQueFaltaBajar(previos, data, cuando) {
  const falta = new Set(), tiene = {}, estan = (sec) => (tiene[sec] ||= new Set((Array.isArray(data[sec]) ? data[sec] : []).map(y => y.id)));
  for (const e of previos) for (const h of e.datos.hechos || []) if (h.como === "nuevo" && !estan(h.sec).has(h.id) && (NUNCA_SE_BORRA.has(h.sec) || Math.abs(Date.parse(cuando) - Date.parse(e.capturado || e.cuando)) < UN_RATO_MS)) falta.add(`${h.sec}|${h.id}`);
  return falta;
}
const CON_SU_DIA = new Set(["deuda", "abono", "gasto", "ingreso", "caja de la raya"]);
export function revisarPaquete(paquete, { data, quien, hoy, cuando, permitido = () => undefined, sin = new Set(), con = new Set() }) {
  const previos = (data.eventos || []).filter(e => e?.tipo === T_PAQUETE), usados = new Set(previos.flatMap(e => (e.datos.hechos || []).map(h => `${h.sec}|${h.id}`))), veces = new Map(), puestos = new Set(), faltaBajar = loQueFaltaBajar(previos.filter(estaVigente), data, cuando);
  const autor = { rol: quien.rol || "", id: quien.id, nombre: quien.nombre || "" }, dijoDe = (num) => (con instanceof Map ? con.get(num) : con.has(num) ? "otro" : undefined); let w = data; const ops = [];
  const renglones = paquete.renglones.map(r => {
    const base = { n: r.n, op: r.op, nombre: r.nombre, avisos: [], ops: [], porque: "" }; if (r.mal) return { ...base, estado: "mal", dice: r.crudo, porque: r.mal };
    // El identificador sale de lo que dice el renglón: pegarlo otra vez es lo mismo. Dos renglones iguales son dos.
    const k0 = huellaDe(`${r.op}|${Object.entries(r.campos).map(([k, v]) => `${k}=${typeof v === "number" ? v : llano(v)}`).sort().join("|")}`, 12), n = (veces.get(k0) || 0) + 1; veces.set(k0, n);
    const huella = `pq-${k0}${n > 1 ? `-${n}` : ""}`, marca = { dePaquete: { id: paquete.id, renglon: r.n } }, hay = (sec, id) => (Array.isArray(w[sec]) ? w[sec] : []).find(y => y.id === id); let tachado = null, espera = false;
    // Lo que nació de este mismo renglón: si está vivo (o alguien lo corrigió), ya está. Si alguien lo canceló, se anota para decirlo.
    const busca = (sec, pre, { aunqueViva = false, h = huella } = {}) => { for (let v = 1, muerta = null; ; v++) { const id = `${pre}-${h}${v > 1 ? `-v${v}` : ""}`, y = hay(sec, id); if (y && (vive(sec, y) || y.corregidoPor)) { if (!aunqueViva) return { id, ya: y }; muerta = null; } else if (y) muerta = y; if (!y && faltaBajar.has(`${sec}|${id}`)) { espera = true; return { id }; } if (!y && !usados.has(`${sec}|${id}`)) { if (muerta) tachado = muerta; return { id }; } } };
    // Cada renglón, un instante después que el anterior: si dos hablan de lo mismo vale el de abajo, en cualquier teléfono.
    const x = { w, quien, hoy, cuando: new Date(Date.parse(cuando) + r.n).toISOString(), autor, marca, huella, // La ficha de un proveedor nuevo sale de su nombre: el mismo paquete en dos aparatos sin señal deja una.
      deNombre: (sec, pre, nombre) => { const antes = tachado, { id } = busca(sec, pre, { aunqueViva: true, h: `pq-${huellaDe(llano(nombre), 12)}` }); tachado = antes; return id; }, propio: (sec, pre) => busca(sec, pre), libre: (sec, pre) => busca(sec, pre, { aunqueViva: true }).id, yaSeTacho: (y) => { tachado = y; }, permitido: (tipo) => permitido(OPERACION_DE[tipo]), esDeEste: (id) => puestos.has(id),
      evento: (e, id) => ({ tipo: "add", sec: "eventos", item: { ...e, id, datos: { ...e.datos, ...marca } } }),
      parcela: (d) => porNombre(w.parcelas || [], d, { que: "parcela", una: true, otroNombre: (p) => { const r = (w.ranchos || []).find(y => y.id === p.ranchoId); return r ? `${p.nombre} — ${r.nombre}` : ""; }, enUso: (p) => p.activo !== false }),
      persona: (d) => porNombre([...(w.trabajadores || []), ...(w.encargados || [])], d, { que: "persona", una: true, otroNombre: (p) => p.nombreCompleto || "", enUso: (p) => p.activo !== false }),
      maquina: (d) => porNombre(w.maquinaria || [], d, { que: "máquina", una: true, enUso: (p) => p.activo !== false }), cultivo: (d) => porNombre(w.cultivos || [], d, { que: "cultivo" }) };
    const h = OPERACIONES_DE_PAQUETE[r.op].hacer(r.campos, x), t = !h.no && !h.ya && tachado ? comoSeTacho(tachado) : null, avisos = [...(h.avisos || [])]; let parecida = h.parecida || "", revive = false;
    // Lo que él mismo deshizo sí vuelve a entrar (se dice). Lo que alguien canceló no revive callado.
    if (t?.motivo.includes(SE_DESHIZO)) avisos.unshift(`Ya había entrado y se deshizo: ${punto(t.motivo.slice(t.motivo.indexOf(SE_DESHIZO)).replace(/^Se deshizo "[^"]*": /, ""))}`); else if (t) { revive = true; parecida = `Ya había entrado y ${t.quien} lo canceló: ${punto(t.motivo || "no dijo por qué")}${parecida ? ` ${parecida}` : ""}`; }
    if (espera && !h.no) return { ...base, estado: "espera", dice: h.dice || r.crudo, porque: "Ya entró desde otro aparato y éste todavía no lo termina de bajar. Espera un momento: en cuanto baje va a decir que ya está." };
    const estado = h.no ? "mal" : h.ya ? "ya" : parecida ? "parecida" : "lista", dijo = estado === "parecida" ? dijoDe(r.n) : undefined, mismo = dijo === "mismo" && !!h.mismo, s = { ...base, estado, dice: h.dice || r.crudo, porque: h.no || parecida, avisos, ops: (mismo ? h.mismo.ops : h.ops) || [] };
    if (estado === "parecida") s.opciones = { otro: revive ? "Sí va: que entre otra vez" : h.otro || "Es otro: que entre", ...(h.mismo ? { mismo: h.mismo.dice } : {}) };
    s.dijo = dijo; s.entra = (estado === "lista" && !sin.has(r.n)) || (estado === "parecida" && (dijo === "otro" || mismo));
    const dia = CON_SU_DIA.has(r.op) ? r.campos.fecha : r.op === "cancelar" ? s.ops[0]?.item.fecha : ""; s.ops = s.ops.map(o => ({ ...o, dia: dia || "" }));
    if (s.entra) { s.antes = w; w = aplicarA(w, s.ops); ops.push(...s.ops); for (const o of s.ops) puestos.add(o.item.id); }
    return s;
  });
  const cuantos = (e) => renglones.filter(y => y.estado === e).length;
  return { renglones, ops, entran: renglones.filter(y => y.entra).length, listos: cuantos("lista"), ya: cuantos("ya"), parecidos: cuantos("parecida"), malos: cuantos("mal"), esperan: cuantos("espera") };
}
// De qué años son las cuentas que mueve: un gasto del 20 de diciembre metido en enero mueve el año pasado, no éste.
export const aniosQueToca = (ops, hoy) => { const a = [...new Set(ops.map(o => String(o.dia || "").slice(0, 4)).filter(y => /^\d{4}$/.test(y)))].sort(); return a.length ? a : [String(hoy).slice(0, 4)]; };

/* ════════════ METERLO ════════════ */
// Qué le pasó a cada registro, para poder deshacerlo: nació, se le agregaron abonos, se canceló o le cambiaron unos datos. De un
// cambio se guardan SÓLO estos datos: de una ficha nunca se copia lo demás (lo que gana, su PIN).
const DATOS_QUE_CAMBIA = { parcelas: ["hectareas", "superficieAntes"], trabajadores: ["fechaIngreso"], encargados: ["fechaIngreso"], egresos: ["metodo", "metodoAntes", "creditoId"], creditos: ["egresoId", "recibido", "recibidoAntes"], ingresos: [] };
// Cómo quedó lo que nació y no es dinero, para saber si alguien lo cambió después: una huella, no lo que dice.
const COMO_QUEDO = { siembras: ["parcelaId", "cultivoNombre", "fechaSiembra", "superficie", "notas", "fechaCosechaReal", "estado"], bitacora: ["texto", "fecha", "parcelaId"], maquinaria: ["nombre", "tipo", "costo_hora", "valor_reposicion", "valor_compra", "ano_compra", "depreciacion_mes", "datosFisicos"], trabajadores: ["nombre", "nombreCompleto", "telefono", "activo"], proveedores: ["nombre", "telefono", "rfc", "correo", "contacto", "banco", "clabe", "notas"] };
const huellaDeComoQuedo = (sec, x) => huellaDe(JSON.stringify(COMO_QUEDO[sec].map(k => (x[k] === "" || x[k] == null ? null : x[k]))), 12);
const DE_PAQUETE = /-pq-[0-9a-f]{12}(-\d+)?(-v\d+)?$/, enClave = (id) => `#${huellaDe(String(id), 16)}`, refDe = (id) => (DE_PAQUETE.test(id) ? id : enClave(id)), EN_CLAVE = new WeakMap();
function encuentra(w, sec, ref) {
  const l = Array.isArray(w[sec]) ? w[sec] : []; if (String(ref)[0] !== "#") return l.find(x => x.id === ref);
  if (!EN_CLAVE.has(l)) EN_CLAVE.set(l, new Map(l.map(x => [enClave(x.id), x]))); return EN_CLAVE.get(l).get(ref);
}
function hechoDe(o, w, n) {
  const era = (w[o.sec] || []).find(x => x.id === o.item.id), h = { renglon: n, sec: o.sec, id: refDe(o.item.id) }; if (o.tipo === "add" && !era) return { ...h, como: "nuevo", ...(COMO_QUEDO[o.sec] ? { quedo: huellaDeComoQuedo(o.sec, o.item) } : {}) };
  if (o.sec === "eventos") return { ...h, como: "cancelado" }; if (o.item.cancelado && !era?.cancelado) return { ...h, como: "cancelado", en: o.item.canceladoEn };
  if (o.sec === "creditos") { const antes = new Set((era?.abonos || []).map(a => a.id)), abonos = (o.item.abonos || []).filter(a => !antes.has(a.id)); if (abonos.length) return { ...h, como: "abonos", abonos: abonos.map(a => refDe(a.id)) }; }
  const cambio = (DATOS_QUE_CAMBIA[o.sec] || []).filter(k => JSON.stringify(o.item[k] ?? null) !== JSON.stringify(era?.[k] ?? null));
  return { ...h, como: "cambio", antes: Object.fromEntries(cambio.map(k => [k, era?.[k] ?? null])), puso: Object.fromEntries(cambio.map(k => [k, o.item[k] ?? null])) };
}
// Devuelve lo que se guarda (`ops`, cada registro una vez) y lo que hay que anotar en la bitácora (`bitacora`: lo que se canceló).
export function meterPaquete(paquete, ctx) {
  const r = revisarPaquete(paquete, ctx), entran = r.renglones.filter(y => y.entra); if (!entran.length) return { ok: false, dice: "No hay nada que meter.", renglones: r.renglones };
  const hechos = [], bitacora = [];
  for (const y of entran) { let w = y.antes; for (const o of y.ops) { const era = (w[o.sec] || []).find(x => x.id === o.item.id); hechos.push(hechoDe(o, w, y.n)); if (o.sec !== "eventos" && o.item.cancelado && era && !era.cancelado) bitacora.push({ accion: "cancelo", sec: o.sec, registro: era, motivo: o.item.motivoCancelacion }); w = aplicarA(w, [o]); } }
  const evento = nuevoEvento({ tipo: T_PAQUETE, cuando: ctx.cuando, fecha: ctx.hoy, quien: ctx.quien, azar: ctx.azar, datos: { paquete: paquete.id, titulo: paquete.titulo, renglones: entran.length, de: paquete.renglones.length, hechos } });
  return { ok: true, metidos: entran.length, evento, ops: [...juntarOps(r.ops), { tipo: "add", sec: "eventos", item: evento }], bitacora, renglones: r.renglones };
}
export const paquetesMetidos = (eventos = []) => vigentes(eventos).filter(e => e.tipo === T_PAQUETE).sort((a, b) => String(b.cuando).localeCompare(String(a.cuando)))
  .map(e => ({ evento: e, id: e.datos.paquete, titulo: e.datos.titulo, renglones: e.datos.renglones, quien: e.quien?.nombre || "", fecha: e.fecha, cuando: e.cuando }));

/* ════════════ QUÉ METIÓ, DICHO CON LOS REGISTROS ════════════ */
const conSuDia = (que, x) => `${que}: ${x.concepto || "sin concepto"}, ${fmt(x.monto)}, del ${fechaCorta(x.fecha)}`, deLaParcela = (id, w) => (w.parcelas || []).find(p => p.id === id)?.nombre || "una parcela", deLaPersona = (id, w) => (w.trabajadores || []).find(t => t.id === id)?.nombre || "alguien";
const DICE_DE_HECHO = {
  [T_CAJA_RAYA_DICHA]: (d) => `Caja de la raya: "${d.escrito}", ${fmt(d.monto)}: ${(QUE_ENTRO[d.que] || d.que).toLowerCase()}${d.cultivo ? ` (${d.cultivo})` : ""}`,
  [T_PERSONA_RAYA]: (d, w) => `En la raya, ${d.nombre} es ${deLaPersona(d.trabajadorId, w)}`,
  [T_TRABAJO_RAYA]: (d, w) => `${d.escrito || "Los que no traen sus días"} en la raya, del ${fechaCorta(d.desde)} al ${fechaCorta(d.hasta)}: ${[d.actividad, d.donde === "parcela" ? `en ${deLaParcela(d.parcelaId, w)}` : d.donde === "general" ? "general del rancho" : d.donde === "bodega" ? "en la bodega" : "", d.cultivo].filter(Boolean).join(" ")}`,
  [T_SALDO_INICIAL]: (d) => `Lo que ${d.nombre} ya debía: ${fmt(d.monto)}, al ${fechaCorta(d.fechaCorte)}`,
  [TIPO_AJUSTE]: (d) => `Regla: ${AJUSTES[d.clave]?.nombre || d.clave}: ${AJUSTES[d.clave]?.opciones?.[d.valor] || d.valor}`,
};
const DICE_DE_REGISTRO = {
  creditos: (x, w) => conSuDia(`Deuda con ${nombreDelProveedor(x, w.proveedores) || "alguien"}`, x), egresos: (x) => conSuDia("Gasto", x), ingresos: (x) => conSuDia("Ingreso", x), proveedores: (x) => `Ficha de ${x.nombre}`, trabajadores: (x) => `Ficha de ${x.nombre}`,
  maquinaria: (x) => `Máquina: ${x.nombre}`, siembras: (x, w) => `Siembra: ${x.cultivoNombre} en ${deLaParcela(x.parcelaId, w)}, desde el ${fechaCorta(x.fechaSiembra)}`, bitacora: (x) => `Nota: ${x.texto}`, eventos: (x, w) => DICE_DE_HECHO[x.tipo]?.(x.datos || {}, w) || nombreDeHecho(x.tipo),
};
const desdeCuando = (x, h) => `${x.nombre} trabaja aquí desde el ${fechaCorta(h.puso.fechaIngreso)}`, DICE_DE_CAMBIO = { parcelas: (x, h) => `${x.nombre} mide ${h.puso.hectareas} hectáreas`, trabajadores: desdeCuando, encargados: desdeCuando };
// Un hecho que alguien corrigió después: lo que vale hoy es el último.
const alDia = (e, w) => { let y = e; for (let i = 0; y?.corregidoPor && i < 50; i++) y = (w.eventos || []).find(z => z.id === y.corregidoPor) || { ...y, corregidoPor: "" }; return y; };
const enElDato = (h, w) => { const x = encuentra(w, h.sec, h.id); return x?.corregidoPor ? alDia(x, w) : x; };
// Renglón por renglón, con lo que la app tiene HOY: si alguien ya canceló algo, se ve; lo que esta cuenta no puede ver, no sale.
export function loQueMetio(evento, w) {
  const por = new Map(); for (const h of evento?.datos?.hechos || []) { if (!por.has(h.renglon)) por.set(h.renglon, []); por.get(h.renglon).push(h); }
  return [...por].sort((a, b) => a[0] - b[0]).map(([renglon, hechos]) => {
    // El gasto de una deuda se dice con ella; y si la deuda (o el gasto) ya estaba y sólo se ligó, se dice lo que nació.
    const son = hechos.map(h => ({ h, x: enElDato(h, w) })).filter(y => y.x), deudas = new Set(son.filter(y => y.h.sec === "creditos" && y.h.como === "nuevo").map(y => y.x.id)), suyo = (y) => (y.h.sec === "egresos" && deudas.has(y.x.creditoId || y.h.puso?.creditoId)) || (y.h.sec === "creditos" && y.h.como === "cambio");
    const bajados = son.filter(y => y.h.como === "abonos"), otros = son.filter(y => y.h.como !== "abonos" && !suyo(y)), dicen = otros.filter(y => y.h.sec !== "proveedores").length ? otros.filter(y => y.h.sec !== "proveedores") : otros;
    if (bajados.length) { const suyos = new Set(bajados.flatMap(y => y.h.abonos)), abonos = bajados.flatMap(y => y.x.abonos || []).filter(a => suyos.has(refDe(a.id))), buenos = vivos(abonos); return { renglon, dice: `A ${nombreDelProveedor(bajados[0].x, w.proveedores) || "alguien"} se le bajaron ${fmt(sumarDinero(abonos.map(a => a.monto || 0)))} de su deuda`, cancelado: !buenos.length }; }
    if (!dicen.length) return { renglon, dice: "Eso ya no está en la app", cancelado: true };
    const cambia = (y) => (y.h.como === "cambio" && DICE_DE_CAMBIO[y.h.sec] ? DICE_DE_CAMBIO[y.h.sec](y.x, y.h) : `${y.h.como === "cancelado" ? "Se canceló: " : ""}${DICE_DE_REGISTRO[y.h.sec]?.(y.x, w) || "Un registro"}`);
    return { renglon, dice: `${dicen.map(cambia).join("; ")}${son.some(y => suyo(y) && y.h.sec === "egresos") ? " (y su gasto)" : son.some(suyo) ? " (de la deuda que ya estaba)" : ""}`, cancelado: dicen.every(y => y.h.como !== "cancelado" && !vive(y.h.sec, y.x)) };
  });
}
// Lo que pasó, para pegárselo de vuelta a Claude.
export const contarleAClaude = (p, w) => `Metido en AgroGestión el ${fechaCorta(p.fecha)}: "${p.titulo}" (${p.id}), ${p.renglones} de ${p.evento.datos.de}.\n${loQueMetio(p.evento, w).map(d => `${d.renglon}. ${d.dice}${d.cancelado ? " (ya está cancelado)" : ""}`).join("\n")}`;

/* ════════════ DESHACERLO COMPLETO ════════════ */
// ¿Alguien ya usó algo que nació del paquete? Entonces no se quita: sus cuentas se quedarían sin nombre.
const SE_USA = {
  proveedores: (id, w) => [...vivos(w.creditos || []), ...vivos(w.egresos || [])].some(x => x.proveedorId === id),
  trabajadores: (id, w) => vigentes(w.eventos || []).some(e => e.tipo !== T_PAQUETE && JSON.stringify(e.datos).includes(`"${id}"`)) || (w.actividades || []).some(a => a.trabajadorId === id),
  maquinaria: (id, w) => vivos(w.egresos || []).some(x => x.vehiculoId === id) || (w.actividades || []).some(a => a.maquinariaId === id) || vigentes(w.eventos || []).some(e => e.tipo !== T_PAQUETE && JSON.stringify(e.datos).includes(`"${id}"`)),
  siembras: (id, w) => usoDeSiembra(w, id).usada || vigentes(w.eventos || []).some(e => e.tipo !== T_PAQUETE && e.datos?.siembraId === id),
};
const NOMBRE_DE = { creditos: "La deuda", egresos: "El gasto", ingresos: "El ingreso", proveedores: "La ficha de", trabajadores: "La ficha de", encargados: "La ficha de", maquinaria: "La máquina", siembras: "La siembra de", parcelas: "La parcela", bitacora: "La nota" };
const comoSeLlama = (sec, x) => `${NOMBRE_DE[sec] || "Un registro"} ${x?.concepto || x?.nombre || x?.cultivoNombre || ""}`.trim(), DINERO_Y_HECHOS = new Set(["creditos", "egresos", "ingresos", "eventos"]);
export function deshacerPaquete(evento, { data, quien, cuando, motivo }) {
  const m = String(motivo || "").trim(); if (!m) return { ok: false, dice: "Falta por qué se deshace." }; if (evento?.tipo !== T_PAQUETE || !estaVigente(evento)) return { ok: false, dice: "Ese paquete ya se había deshecho." };
  const hechos = evento.datos.hechos || [], son = (sec, x) => hechos.some(h => h.sec === sec && h.id === refDe(x.id));
  // El dinero y los hechos nunca se borran: si aquí no están, es que este teléfono no ha terminado de bajarlos.
  const faltan = new Set(hechos.filter(h => DINERO_Y_HECHOS.has(h.sec) && !encuentra(data, h.sec, h.id)).map(h => `${h.sec}|${h.id}`)).size; if (faltan) return { ok: false, dice: `Este teléfono todavía no tiene ${faltan} de las cosas que entraron con ese paquete, y deshacerlo así lo dejaría a medias. Espera a que termine de bajar lo de la nube y vuelve a intentar.` };
  const ops = [], quedan = [], bitacora = [], por = `${SE_DESHIZO}${evento.datos.titulo}": ${m}`, nombre = quien.nombre || quien.id, firma = { motivo: por, quien: nombre, cuando }; let w = data;
  const pon = (o) => { ops.push(o); w = aplicarA(w, [o]); }, tacha = (sec, x) => { pon({ tipo: "upd", sec, item: marcarCancelado(x, firma) }); bitacora.push({ accion: "cancelo", sec, registro: x, motivo: por }); };
  // Una deuda a la que alguien ya le abonó se queda, y con ella su gasto: si no, se debería algo que no costó nada.
  const suyos = new Set(hechos.filter(h => h.como === "abonos").flatMap(h => h.abonos.map(a => `${h.id}|${a}`))), seQueda = (c) => !!c && !estaCancelado(c) && vivos(c.abonos || []).some(a => !suyos.has(`${refDe(c.id)}|${refDe(a.id)}`));
  const seQuedan = new Set(hechos.filter(h => h.sec === "creditos" && h.como === "nuevo").map(h => encuentra(data, h.sec, h.id)).filter(seQueda).map(c => c.id));
  for (const h of [...hechos].reverse()) {
    const x = encuentra(w, h.sec, h.id); if (!x) continue; const queda = (t) => quedan.push(`${comoSeLlama(h.sec, x)} ${t}`);
    if (h.sec === "eventos") {
      if (h.como !== "nuevo") { quedan.push("Lo que se canceló del historial no regresa solo: hay que capturarlo otra vez."); continue; }
      if (!estaVigente(x)) { if (x.corregidoPor && estaVigente(alDia(x, w))) quedan.push(`${DICE_DE_REGISTRO.eventos(alDia(x, w), w)}: alguien lo corrigió después y se queda.`); continue; }
      const r = cancelarEvento(x, { motivo: por, quien, cuando }); if (r.ok) pon({ tipo: "upd", sec: "eventos", item: r.evento }); continue;
    }
    if (h.como === "abonos") { const deEse = new Set(h.abonos), abonos = (x.abonos || []).map(a => (deEse.has(refDe(a.id)) && !estaCancelado(a) ? marcarCancelado(a, firma) : a)); pon({ tipo: "upd", sec: h.sec, item: { ...x, abonos, estado: saldoCredito({ ...x, abonos }).saldo <= 0 ? "pagado" : "activo" } }); continue; }
    if (h.como === "cancelado") {
      if (!estaCancelado(x)) continue; if (h.en && x.canceladoEn !== h.en) { queda(`se queda cancelado: ${x.canceladoPor || "alguien"} lo canceló por su lado (${x.motivoCancelacion || "no dijo por qué"}).`); continue; }
      pon({ tipo: "upd", sec: h.sec, item: reactivado(x, { quien: nombre, cuando }) }); bitacora.push({ accion: "reactivo", sec: h.sec, registro: x, motivo: x.motivoCancelacion }); continue;
    }
    if (h.como === "cambio") {
      if (h.sec === "egresos" && seQuedan.has(h.puso.creditoId)) continue;
      const igualito = Object.keys(h.puso).every(k => JSON.stringify(x[k] ?? null) === JSON.stringify(h.puso[k])); if (igualito) pon({ tipo: "upd", sec: h.sec, item: { ...x, ...h.antes } }); else queda("se deja como está: alguien la cambió después."); continue;
    }
    if (["creditos", "egresos", "ingresos"].includes(h.sec)) {
      if (estaCancelado(x) || (h.sec === "egresos" && seQuedan.has(x.creditoId))) continue;
      if (seQuedan.has(x.id)) { queda(`ya tiene abonos de después: se queda${x.egresoId ? ", con su gasto" : ""}.`); continue; }
      if (h.sec === "egresos" && x.entradaInvId) { queda("ya está ligado a su entrada al almacén: se queda, porque esa entrada cuenta por él."); continue; }
      tacha(h.sec, x); for (const y of cambiosConEl(h.sec, x, w, firma)) if (!son(y.sec, y.antes)) { pon({ tipo: "upd", sec: y.sec, item: y.item }); if (y.accion) bitacora.push({ accion: y.accion, sec: y.sec, registro: y.bitacora || y.antes, motivo: y.item.motivoCancelacion || motivoPorLaOtra(h.sec, por) }); }
      continue;
    }
    // Una ficha, una siembra, una máquina o una nota: si alguien ya la usó o la completó, se queda.
    const usada = SE_USA[h.sec]?.(x.id, w), otra = h.quedo && h.quedo !== huellaDeComoQuedo(h.sec, x);
    if (usada || otra) { if (h.sec !== "proveedores") queda(usada ? "ya tiene algo registrado: se queda." : "se queda como está: alguien la cambió después."); } else pon({ tipo: "del", sec: h.sec, id: x.id });
  }
  const c = cancelarEvento(evento, { motivo: m, quien, cuando }); if (!c.ok) return c;
  return { ok: true, ops: [...juntarOps(ops), { tipo: "upd", sec: "eventos", item: c.evento }], quedan, bitacora };
}
