// LA NÓMINA SENCILLA DE LA BODEGA (Luis, 15 dic: «se les paga de la bodega… Benito lo ve… debe ser capaz de hacer
// todo lo que le permite el POS actual, y mejor»). El programa anterior traía la suya: la gente con su sueldo
// guardado, la semana, extras, faltas o descuentos, adelantos y bonos con motivo, pagar e imprimir recibo, y el pago
// caía solo a Gastos. Aquí es lo mismo, con hechos de la bodega (los ve quien ve la bodega; NO es Pagos al personal
// del rancho, que el perfil de bodega no ve):
//   `bod_empleado`  quién trabaja ahí y cuánto gana por semana (vale lo último dicho; quitarlo es `activo: false`).
//   `bod_adelanto`  dinero que se le dio antes del pago. Sale de la caja ese día.
//   `bod_nomina`    el pago de UNA semana a UNA persona: sueldo, extras, descuento, bono, lo que se le descuenta de
//                   adelantos y lo que se le entrega. Lleva escrito con qué se calculó.
// Reglas: lo entregado y los adelantos son gasto de la bodega por CÁLCULO (`gastosDe` en bodega.js: categoría
// «Nómina»), no otro registro. **Nada se descuenta solo**: el descuento lo escribe una persona con su motivo, y lo
// que debe de adelantos sólo se PROPONE. Un bono lleva motivo. Una semana se le paga una vez a cada quien (para
// corregir, se cancela con su porqué y se vuelve a pagar). El recibo dice que NO sustituye un CFDI de nómina.
import { nuevoEvento, vigentes, estaVigente } from "./eventos.js";
import { sumarDinero, sumarDias, diaDeLaSemana, fmt } from "./calculos.js";
import { T_EMPLEADO, T_ADELANTO, T_NOMINA } from "./bodega.js";

const limpio = (s) => String(s || "").trim().replace(/\s+/g, " ");
const sinAcentos = (s) => limpio(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const centavos = (n) => Math.round(Number(n) * 100) / 100;
const numero = (v) => { if (v === "" || v == null) return 0; const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[$,\s]/g, "")); return Number.isFinite(n) ? n : NaN; };
const porCuando = (a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id));
const deTipo = (eventos, tipo) => vigentes(eventos).filter(e => e.tipo === tipo).sort(porCuando);
const idNuevo = (prefijo, cuando, azar) => `${prefijo}${new Date(cuando).getTime().toString(36)}${(azar ?? Math.random()).toString(36).slice(2, 8).padEnd(6, "0")}`;
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(String(f || ""));

export const ORIGENES_DE_NOMINA = { caja: "Efectivo de la caja", transferencia: "Transferencia" };
// La semana va de lunes a domingo; se nombra por su lunes.
export const semanaDe = (fecha) => { const lunes = sumarDias(fecha, 1 - diaDeLaSemana(fecha)); return { semana: lunes, hasta: sumarDias(lunes, 6) }; };

export function empleadosDeBodega(eventos = []) {
  const m = new Map();
  for (const e of deTipo(eventos, T_EMPLEADO)) m.set(e.datos.empleadoId, { id: e.datos.empleadoId, nombre: e.datos.nombre, sueldoSemana: e.datos.sueldoSemana, activo: e.datos.activo !== false, desde: m.get(e.datos.empleadoId)?.desde || e.fecha });
  return [...m.values()].sort((a, b) => sinAcentos(a.nombre).localeCompare(sinAcentos(b.nombre)));
}
export function guardarEmpleado({ eventos = [], empleadoId = "", nombre, sueldoSemana, activo = true, quien, cuando, fecha, azar }) {
  const n = limpio(nombre), s = numero(sueldoSemana);
  if (n.length < 2) return { ok: false, dice: "Falta el nombre." };
  if (!(s > 0)) return { ok: false, dice: "Falta cuánto gana por semana." };
  const lista = empleadosDeBodega(eventos), actual = empleadoId ? lista.find(x => x.id === empleadoId) : null;
  if (empleadoId && !actual) return { ok: false, dice: "Esa persona ya no está." };
  if (activo !== false && lista.some(x => x.id !== empleadoId && x.activo && sinAcentos(x.nombre) === sinAcentos(n))) return { ok: false, dice: `Ya hay alguien que se llama ${n}.` };
  return { ok: true, evento: nuevoEvento({ tipo: T_EMPLEADO, cuando, fecha, quien, azar, datos: { empleadoId: empleadoId || idNuevo("be", cuando, azar), nombre: n, sueldoSemana: centavos(s), activo: activo !== false } }) };
}

// ADELANTO: se le da dinero antes del pago. Queda debiéndolo hasta que se le descuente en un pago.
export function darAdelanto({ eventos = [], empleadoId, monto, origen = "caja", comentario = "", quien, cuando, fecha, azar }) {
  const p = empleadosDeBodega(eventos).find(x => x.id === empleadoId), m = numero(monto);
  if (!p || !p.activo) return { ok: false, dice: "Escoge a quién se le da." };
  if (!(m > 0)) return { ok: false, dice: "Falta cuánto se le da." };
  if (!ORIGENES_DE_NOMINA[origen]) return { ok: false, dice: "Falta de dónde sale el dinero." };
  return { ok: true, evento: nuevoEvento({ tipo: T_ADELANTO, cuando, fecha, quien, azar, datos: { empleadoId, nombre: p.nombre, monto: centavos(m), origen, comentario: limpio(comentario) } }) };
}
// Lo que cada quien debe de adelantos: lo que se le dio menos lo que ya se le descontó en sus pagos. Lo cancelado no cuenta.
export function adelantosPendientes(eventos = []) {
  const m = new Map();
  for (const e of deTipo(eventos, T_ADELANTO)) m.set(e.datos.empleadoId, sumarDinero(m.get(e.datos.empleadoId) || 0, e.datos.monto));
  for (const e of deTipo(eventos, T_NOMINA)) if (e.datos.adelanto > 0) m.set(e.datos.empleadoId, sumarDinero(m.get(e.datos.empleadoId) || 0, -e.datos.adelanto));
  return m;
}
export function adelantosDe(eventos = [], { desde, hasta } = {}) {
  return (eventos || []).filter(e => e.tipo === T_ADELANTO && (!desde || e.fecha >= desde) && (!hasta || e.fecha <= hasta)).sort(porCuando)
    .map(e => ({ id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelado: !estaVigente(e), motivo: e.cancelado?.motivo || "", ...e.datos, _evento: e }));
}

// La cuenta de un pago, sin guardarlo: lo que la pantalla enseña mientras se llena. Todo lo que no es sueldo lo
// escribe una persona; aquí sólo se suma.
export function cuentaDeNomina({ sueldo, extras = 0, descuento = 0, bono = 0, adelanto = 0 }) {
  const bruto = sumarDinero(numero(sueldo), numero(extras), numero(bono));
  return { bruto, neto: sumarDinero(bruto, -numero(descuento), -numero(adelanto)) };
}
// PAGAR la semana de una persona.
export function pagarNomina({ eventos = [], empleadoId, semana, extras = 0, motivoExtras = "", descuento = 0, motivoDescuento = "", bono = 0, motivoBono = "", adelanto = 0, origen = "caja", quien, cuando, fecha, azar }) {
  const p = empleadosDeBodega(eventos).find(x => x.id === empleadoId);
  if (!p) return { ok: false, dice: "Escoge a quién se le paga." };
  if (!esFecha(semana) || diaDeLaSemana(semana) !== 1) return { ok: false, dice: "Falta de qué semana es el pago." };
  if (semana > fecha) return { ok: false, dice: "Esa semana todavía no empieza." };
  if (!ORIGENES_DE_NOMINA[origen]) return { ok: false, dice: "Falta de dónde sale el dinero." };
  const ex = numero(extras), de = numero(descuento), bo = numero(bono), ad = numero(adelanto);
  if ([ex, de, bo, ad].some(n => Number.isNaN(n) || n < 0)) return { ok: false, dice: "Hay una cantidad que no es un número." };
  if (de > 0 && limpio(motivoDescuento).length < 3) return { ok: false, dice: "Un descuento lleva su motivo (faltó tal día, por ejemplo)." };
  if (bo > 0 && limpio(motivoBono).length < 3) return { ok: false, dice: "Un bono lleva su motivo." };
  if (deTipo(eventos, T_NOMINA).some(e => e.datos.empleadoId === empleadoId && e.datos.semana === semana)) return { ok: false, dice: `A ${p.nombre} ya se le pagó esa semana. Para corregirlo, cancela ese pago con su porqué y vuelve a pagarle.` };
  const debe = adelantosPendientes(eventos).get(empleadoId) || 0;
  if (ad > debe + 0.001) return { ok: false, dice: ad > 0 && debe <= 0 ? `${p.nombre} no debe adelantos.` : `${p.nombre} sólo debe ${fmt(debe)} de adelantos.` };
  const c = cuentaDeNomina({ sueldo: p.sueldoSemana, extras: ex, descuento: de, bono: bo, adelanto: ad });
  if (c.neto < 0) return { ok: false, dice: "Los descuentos son más que lo que gana esa semana." };
  return { ok: true, evento: nuevoEvento({ tipo: T_NOMINA, cuando, fecha, quien, azar, datos: {
    empleadoId, nombre: p.nombre, semana, hasta: sumarDias(semana, 6), sueldo: p.sueldoSemana,
    extras: centavos(ex), ...(ex > 0 && limpio(motivoExtras) ? { motivoExtras: limpio(motivoExtras) } : {}),
    descuento: centavos(de), ...(de > 0 ? { motivoDescuento: limpio(motivoDescuento) } : {}),
    bono: centavos(bo), ...(bo > 0 ? { motivoBono: limpio(motivoBono) } : {}),
    adelanto: centavos(ad), bruto: c.bruto, neto: c.neto, origen } }) };
}
export function nominasDe(eventos = [], { desde, hasta } = {}) {
  return (eventos || []).filter(e => e.tipo === T_NOMINA && (!desde || e.datos.semana >= desde) && (!hasta || e.datos.semana <= hasta)).sort(porCuando)
    .map(e => ({ id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelado: !estaVigente(e), motivo: e.cancelado?.motivo || "", ...e.datos, _evento: e }));
}

// LA SEMANA: cada persona activa (y quien ya no está pero cobró esa semana), si ya se le pagó y cuánto debe de adelantos.
export function nominaDeLaSemana(eventos = [], semana) {
  const pagos = new Map(nominasDe(eventos, { desde: semana, hasta: semana }).filter(n => !n.cancelado).map(n => [n.empleadoId, n])), debe = adelantosPendientes(eventos);
  const gente = empleadosDeBodega(eventos).filter(p => p.activo || pagos.has(p.id));
  const renglones = gente.map(p => ({ ...p, pago: pagos.get(p.id) || null, debe: debe.get(p.id) || 0 }));
  const pagado = renglones.reduce((s, r) => sumarDinero(s, r.pago?.neto || 0), 0), porPagar = renglones.filter(r => !r.pago && r.activo);
  return { semana, hasta: sumarDias(semana, 6), renglones, pagado, faltan: porPagar.length, sueldosPorPagar: porPagar.reduce((s, r) => sumarDinero(s, r.sueldoSemana), 0) };
}

// El recibo, en renglones de texto (para imprimirlo en la misma impresora del ticket o mandarlo).
export function reciboDeNomina(n, { negocio = "", dinero = (x) => `$${Number(x).toFixed(2)}`, dia = (f) => f } = {}) {
  const r = (a, b) => `${a}: ${b}`;
  return [
    negocio, "RECIBO DE PAGO", r("Trabajador", n.nombre), r("Semana", `del ${dia(n.semana)} al ${dia(n.hasta)}`), "",
    r("Sueldo de la semana", dinero(n.sueldo)),
    n.extras > 0 ? r(`Extras${n.motivoExtras ? ` (${n.motivoExtras})` : ""}`, dinero(n.extras)) : "",
    n.bono > 0 ? r(`Bono (${n.motivoBono})`, dinero(n.bono)) : "",
    n.descuento > 0 ? r(`Descuento (${n.motivoDescuento})`, `−${dinero(n.descuento)}`) : "",
    n.adelanto > 0 ? r("Adelantos que se le descuentan", `−${dinero(n.adelanto)}`) : "",
    r("SE LE ENTREGA", dinero(n.neto)), r("Forma", ORIGENES_DE_NOMINA[n.origen] || n.origen), r("Pagó", `${n.quien} el ${dia(n.fecha)}`), "",
    "Recibí de conformidad:", "", "______________________________", n.nombre, "",
    "Recibo interno. No sustituye un CFDI de nómina.",
  ].filter((x, i, a) => x !== "" || (i > 0 && a[i - 1] !== "")).filter((x, i) => !(i === 0 && x === ""));
}
