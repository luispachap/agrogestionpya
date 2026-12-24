// ════════════════════════════════════════════════════════════════════════
//  EL AGUINALDO DE TODOS, EN UNA SOLA HOJA (23 dic 2026)
//
//  La ley pide pagarlo antes del 20 de diciembre (LFT, art. 87). Con prestaciones.js ya se podía determinar y pagar, pero de
//  una persona a la vez: para veintidós eran como doscientos toques, y en la app no estaba registrado el de nadie. Aquí se ve
//  el de todos con su cuenta, se deja dicho y se registra pagado de un jalón.
//
//  NO es otra cuenta: cada quien queda con su `prestacion_determinada` y su `pago_prestacion`, los de siempre, que la base
//  valida uno por uno. Lo ya generado no se vuelve a cargar al costo; pagar no es costo.
//
//  Lo que no se hace solo: la cifra se PROPONE (los días que le tocan por su salario diario, con la cuenta a la vista) y la
//  confirma una persona con su nombre. No calcula impuestos ni sustituye el CFDI de nómina.
//
//  Si la hoja de la semana ya trae lo que de verdad se dio (`dicho`, aguinaldoDeHoja.js), vale eso y no los quince días de ley:
//  se enseña a cada quien, y lo que falta por pagar es sólo lo que la hoja deja pendiente.
// ════════════════════════════════════════════════════════════════════════
import { proponer, determinar, pagarPrestacion, determinadasDe, pagosDePrestacion, T_DETERMINADA, T_PAGO_PRESTACION } from "./prestaciones.js";
import { sinValidar } from "./eventos.js";
import { sumarDinero } from "./calculos.js";
import { faltaDeLaHoja } from "./aguinaldoDeHoja.js";

// De qué año se habla: en noviembre y diciembre, el del año; en enero y febrero, el que acaba de pasar. Los demás meses no sale.
export const anioDelAguinaldo = (hoy) => { const m = Number(String(hoy || "").slice(5, 7)), a = Number(String(hoy || "").slice(0, 4)); return m >= 11 ? a : m >= 1 && m <= 2 ? a - 1 : null; };
export const LIMITE_DE_LEY = (anio) => `${anio}-12-20`;
const esDe = (anio) => (e) => e.datos?.concepto === "aguinaldo" && String(e.datos?.periodo) === String(anio);

// `cuentas`: las de `data.prestaciones` (ahí está quién no genera aquí y quién ya salió, con su baja).
// `corte`: hasta qué día se cuenta. Quien sigue trabajando recibe el año completo, o su parte desde que entró.
export function hojaDeAguinaldo({ anio, corte = `${anio}-12-31`, personas = [], cuentas = [], eventos = [], reglas = {}, remuneraciones = null, dicho = null } = {}) {
  const { pendientes } = sinValidar(eventos), cuenta = new Map(cuentas.map(c => [c.personaId, c])), mio = esDe(anio), enLaHoja = new Map((dicho?.filas || []).filter(d => d.personaId).map(d => [d.personaId, d]));
  const filas = personas.filter(p => p && p.activo !== false && !p._porBaja && !cuenta.get(p.id)?.liquidacion && !p.prestaciones?.sin).map(p => {
    const prop = proponer(p, "aguinaldo", String(anio), corte, reglas, (remuneraciones && remuneraciones.get && remuneraciones.get(p.id)) || []);
    const deEl = (tipo) => pendientes.filter(e => e.tipo === tipo && e.datos?.personaId === p.id && mio(e));
    const det = determinadasDe(eventos, p.id).find(mio) || deEl(T_DETERMINADA).pop() || null, pagos = [...pagosDePrestacion(eventos, p.id).filter(mio), ...deEl(T_PAGO_PRESTACION)];
    const pagado = sumarDinero(pagos.map(x => x.datos.monto));
    return { id: p.id, persona: p, nombre: p.nombre, propuesto: prop.ok ? prop.monto : null, dias: prop.ok ? prop.dias : null, base: prop.ok ? prop.base : null, explica: prop.explica || "", porque: prop.ok ? "" : prop.dice, revisar: prop.revisar || "",
      det, monto: det ? det.datos.monto : null, deHoja: !det && !pagos.length ? enLaHoja.get(p.id) || null : null, pagos, pagado, falta: det ? Math.max(0, sumarDinero(det.datos.monto, -pagado)) : null, porValidar: [det, ...pagos].some(e => e && pendientes.includes(e)) };
  }).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));
  // Quien no trabajó ese año (entró después) no es que le falte: no le toca.
  const leToca = filas.filter(f => f.det || f.deHoja || f.propuesto != null || !/no trabajó en ese periodo/.test(f.porque));
  const sinDecir = leToca.filter(f => !f.det);
  // Quien salió ese año también tiene derecho a su parte (art. 87: esté o no trabajando a la fecha). Va en su finiquito; si
  // no tiene uno registrado, se dice quién es para que no se olvide.
  const salieron = personas.filter(p => p && (p.activo === false || p._porBaja) && !p.prestaciones?.sin && !cuenta.get(p.id)?.liquidacion && String(p.fechaBaja || p.fuera?.desde || "").slice(0, 4) === String(anio)).map(p => p.nombre).sort((a, b) => String(a).localeCompare(String(b), "es"));
  const h = { anio, corte, limite: LIMITE_DE_LEY(anio), filas: leToca, dicho }, porRegistrar = faltaDeLaHoja(h, dicho);
  return { ...h, porRegistrar, faltaSegunHoja: sumarDinero(porRegistrar.filas.filter(x => x.d.pendiente).map(x => x.d.neto)), salieron, sinDecir, sinCifra: sinDecir.filter(f => f.propuesto == null && !f.deHoja), porPagar: leToca.filter(f => f.falta > 0),
    total: sumarDinero(leToca.map(f => f.monto ?? f.deHoja?.monto ?? f.propuesto ?? 0)), pagado: sumarDinero(leToca.map(f => f.pagado)), falta: sumarDinero(leToca.map(f => f.falta || 0)), propuestoSinDecir: sumarDinero(sinDecir.filter(f => !f.deHoja).map(f => f.propuesto || 0)) };
}

// Dejar dicho cuánto es el de cada quien que todavía no lo tiene. `montos`: lo que la persona corrigió (por id); lo demás va
// con lo propuesto. A quien no se le puede proponer una cifra y nadie se la puso, no se le inventa: se dice quién es.
export function decirAguinaldo({ filas, montos = {}, anio, corte, permitido, eventos = [], autorizo, quien, cuando, fecha, azar }) {
  const nuevos = [], sin = []; let k = 0;
  for (const f of filas.filter(x => !x.det)) {
    const puesto = montos[f.id], m = puesto === undefined || puesto === "" ? f.deHoja?.monto ?? f.propuesto : Number(puesto);
    if (!(m > 0)) { sin.push(f.nombre); continue; }
    const r = determinar({ permitido, eventos, persona: f.persona, concepto: "aguinaldo", periodo: String(anio), corte, monto: m, dias: f.dias, base: f.base,
      calculo: f.propuesto == null ? "" : `${Math.abs(m - f.propuesto) < 0.005 ? "Propuesta de la app" : "La app proponía"}: ${f.propuesto} = ${f.explica}`, autorizo, quien, cuando, fecha, azar: azar != null ? azar + (k++) / 1e7 : undefined });
    if (!r.ok) return r;
    nuevos.push(r.evento);
  }
  if (!nuevos.length) return { ok: false, dice: sin.length ? `Falta poner cuánto es para ${sin.join(", ")}.` : "El aguinaldo de todos ya está dicho." };
  return { ok: true, eventos: nuevos, personas: nuevos.length, total: sumarDinero(nuevos.map(e => e.datos.monto)), sin };
}

// Ya se les pagó: a los marcados (`ids`) se les registra lo que falta, con el día y con qué se les dio. A quien no tenía dicho
// su importe se le deja dicho en el mismo toque. Pagado otro día: el hecho lleva SU día, y cuándo se capturó va aparte.
export function pagarAguinaldo({ hoja, ids, montos = {}, dia, hoy, medio, comprobante = null, permitidoDeterminar, permitidoPagar, eventos = [], autorizo, quien, cuando, azar }) {
  const deEstos = hoja.filas.filter(f => ids.has(f.id)); if (!deEstos.length) return { ok: false, dice: "Falta marcar a quién se le pagó." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia || "")) return { ok: false, dice: "Falta qué día se les pagó." };
  if (dia > hoy) return { ok: false, dice: "Ese día todavía no llega: se registra cuando ya se pagó." };
  if (!String(medio || "").trim()) return { ok: false, dice: "Falta con qué se les pagó: transferencia o efectivo." };
  let dichos = [], sin = [];
  if (deEstos.some(f => !f.det)) {
    const r = decirAguinaldo({ filas: deEstos, montos, anio: hoja.anio, corte: hoja.corte, permitido: permitidoDeterminar, eventos, autorizo, quien, cuando, fecha: hoy, azar });
    if (!r.ok && !deEstos.some(f => f.falta > 0)) return r;
    if (r.ok) { dichos = r.eventos; sin = r.sin; } else sin = deEstos.filter(f => !f.det).map(f => f.nombre);
  }
  const pagos = []; let k = 0;
  for (const f of deEstos) {
    const det = f.det || dichos.find(e => e.datos.personaId === f.id); if (!det) continue;
    const falta = f.det ? f.falta : det.datos.monto; if (!(falta > 0)) continue;
    const r = pagarPrestacion({ permitido: permitidoPagar, eventos, determinada: det, persona: f.persona, concepto: "aguinaldo", periodo: String(hoja.anio), monto: falta, medio, comprobante, nota: `Aguinaldo de ${hoja.anio}`,
      quien, cuando: dia === hoy ? cuando : `${dia}T12:00:00-06:00`, capturado: cuando, fecha: dia, azar: azar != null ? azar + 0.5 + (k++) / 1e7 : undefined });
    if (!r.ok) return r;
    pagos.push(r.evento);
  }
  if (!pagos.length) return { ok: false, dice: "A los que marcaste ya no se les debe nada de aguinaldo." };
  return { ok: true, eventos: [...dichos, ...pagos], personas: pagos.length, total: sumarDinero(pagos.map(e => e.datos.monto)), sin };
}

// La lista para que firmen, con el formato de los reportes. Una columna para la firma.
export function hojaParaFirmar(h, { dinero = (x) => ({ dinero: x }) } = {}) {
  const [a, m, d] = String(h.corte).split("-"), corte = `${d}/${m}/${a}`;
  return { titulo: `Aguinaldo ${h.anio}`, periodo: `Del 1 de enero al 31 de diciembre de ${h.anio}`, estado: "lista para firmar",
    secciones: [{ titulo: "Recibí mi aguinaldo", tabla: { firma: true, columnas: [{ t: "Nombre" }, { t: "Días", num: true }, { t: "Salario diario", num: true }, { t: "Aguinaldo", num: true }, { t: "Firma" }],
      filas: h.filas.map(f => [f.nombre, f.dias ?? "", f.base != null ? dinero(f.base) : "", dinero(f.monto ?? f.propuesto ?? 0), ""]), total: ["Total", "", "", dinero(h.total), ""] },
      notas: [`Días contados hasta el ${corte}. El salario diario es el sueldo de la semana entre 7. Importes antes de retenciones.`] }],
    notas: ["Lista interna: no sustituye el CFDI de nómina."] };
}
