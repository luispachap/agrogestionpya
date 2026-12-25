// EL CRUCE DEL SAT CONTRA LO CAPTURADO (Luis, 7 dic: «adelante»). Ya bajan los XML del SAT (descarga masiva o un ZIP);
// lo siguiente es la pregunta del contador al cerrar el mes: ¿cada factura que recibimos tiene su gasto?, ¿cada gasto
// tiene su factura?, ¿cada factura que emitimos tiene su venta? Puro: lee la bandeja y lo capturado, y DICE.
//
// Reglas:
// · No registra nada. Lo único que se puede hacer desde aquí lo decide una persona: LIGAR una factura a un gasto (o a
//   una venta) que ya estaba capturado sin su folio fiscal, o decir que un gasto NO tiene factura. Ligar sólo anota el
//   folio en el registro; el importe y lo demás no cambian.
// · Ligar por folio fiscal es seguro. Por importe, fecha y nombre sólo se PROPONE, con el criterio en palabras: dos
//   pagos del mismo importe también cuadran perfecto. Si cuadran varios, se enseñan todos y ninguno va marcado.
// · Lo anterior al inicio de operaciones no se cruza (es histórico): se cuenta y ya.
// · Una factura en dólares no se cruza: el importe no se convierte solo. Se dice.
// · Las notas de crédito, los complementos de pago y los recibos de nómina no son gastos nuevos: van aparte, como
//   referencia. Los recibos de nómina NUNCA se cruzan con los pagos al personal (son otra cosa: el recibo interno no
//   sustituye el CFDI, y el CFDI no es lo que se le entregó).
// · Un gasto sin factura no es un problema a esconder: es un gasto no deducible. Lo grave es que nadie sepa que existe.
// · Sólo baja lo VIGENTE del SAT; si el emisor la cancela después, aquí no se sabe. Se dice.
import { sumarDinero, vivos, delRancho, diasEntre } from "./calculos.js";
import { normalizar } from "./lectura.js";
import { situar } from "./importacion.js";
import { esConsumoDeAlmacen } from "./resultado.js";

export const DIAS_DE_HOLGURA = 7;          // una factura y su gasto rara vez caen el mismo día
const centavos = (n) => Math.round((Number(n) || 0) * 100);
const delMes = (fecha, mes) => !!fecha && String(fecha).slice(0, 7) === mes;
const PALABRAS_VACIAS = new Set(["SA", "DE", "CV", "S", "A", "C", "V", "RL", "SC", "SAPI", "SPR", "RI", "DEL", "LA", "EL", "LOS", "LAS", "Y", "COMERCIAL", "GRUPO", "CIA", "SERVICIOS"]);
const palabras = (t) => new Set(normalizar(t).replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(p => p.length >= 3 && !PALABRAS_VACIAS.has(p)));
// ¿El nombre de la factura y el del registro hablan de lo mismo? Basta una palabra que diga algo (no «S.A. de C.V.»).
function mismoNombre(a, b) { const A = palabras(a), B = palabras(b); for (const p of A) if (B.has(p)) return p; return null; }

// Las facturas de la bandeja (una por folio fiscal: el XML y su PDF son la misma), con su dirección. Si una se descartó, la copia que llega
// después (el ZIP del año, bajado otra vez) no la revive: lo que ya se dijo de ella vale. Se regresa en «Facturas».
export function facturasDeLaBandeja(documentos = [], rfcsPropios = []) {
  const propios = new Set(rfcsPropios.map(r => String(r).toUpperCase()).filter(Boolean)), m = new Map(), fuera = new Map();
  for (const d of documentos) if (d.estado === "descartado" && d.descartado && d.cfdi?.uuid && !(fuera.get(d.cfdi.uuid) > d.descartado)) fuera.set(d.cfdi.uuid, d.descartado);
  for (const d of documentos) {
    const c = d.cfdi; if (!c?.uuid || d.estado === "error") continue;
    if (d.estado !== "descartado" && d.recibido > fuera.get(c.uuid)) continue;
    const ya = m.get(c.uuid); if (ya && !(ya.doc.estado === "descartado" && d.estado !== "descartado")) continue;
    let direccion;
    if (c.tipo === "nomina") direccion = "nomina";
    else if (propios.size === 0) direccion = c.clase === "cfdi_ingreso" ? "emitida" : "recibida";
    else if (propios.has(c.emisor.rfc) && !propios.has(c.receptor.rfc)) direccion = "emitida";
    else if (propios.has(c.receptor.rfc)) direccion = "recibida";
    else direccion = "ajena";
    m.set(c.uuid, { ...c, direccion, doc: { id: d.id, nombre: d.nombre, estado: d.estado, motivo: d.motivo || "" } });
  }
  return [...m.values()];
}

// Los registros a los que podría corresponder una factura sin folio ligado: mismo importe al centavo, cerca en fecha y,
// si se puede, con el nombre. Devuelve los candidatos con su criterio en palabras. (También «Facturas»: src/facturasDeUnJalon.js.)
export const nombreDelGasto = (e) => [e.proveedor, e.concepto].filter(Boolean).join(" ");
export function candidatosPara(f, registros, { nombreDe, importeDe }) {
  const r = [];
  for (const x of registros) {
    if (x.uuid) continue;
    if (centavos(importeDe(x)) !== centavos(f.total)) continue;
    const dias = f.fecha && x.fecha ? Math.abs(diasEntre(f.fecha, x.fecha)) : null;
    if (dias == null || dias > DIAS_DE_HOLGURA) continue;
    const contraparte = f.direccion === "emitida" ? f.receptor : f.emisor;
    const nombre = mismoNombre(contraparte.nombre, nombreDe(x));
    r.push({ registro: x, dias, nombre, criterio: ["mismo importe al centavo", dias === 0 ? "el mismo día" : `${dias} día${dias === 1 ? "" : "s"} de diferencia`, nombre ? `el nombre coincide («${nombre.toLowerCase()}»)` : "el nombre no coincide"].join(" · ") });
  }
  // Primero los que coinciden de nombre y los más cercanos; si alguno coincide de nombre, los que no, ni se enseñan.
  r.sort((a, b) => (!!b.nombre - !!a.nombre) || a.dias - b.dias);
  return r.some(c => c.nombre) ? r.filter(c => c.nombre) : r;
}

// El cruce de un mes (AAAA-MM).
//   documentos: bandejaDe(eventos) · egresos, ingresos: los de siempre · rfcsPropios: RFC de los titulares · inicio: fecha de inicio
export function cruceDelMes({ documentos = [], egresos = [], ingresos = [], rfcsPropios = [], inicio = null, mes }) {
  const facturas = facturasDeLaBandeja(documentos, rfcsPropios).filter(f => delMes(f.fecha, mes));
  const gastosVivos = vivos(egresos), ventasVivas = vivos(ingresos);
  const porUuid = (lista) => { const m = new Map(); for (const x of lista) if (x.uuid) m.set(String(x.uuid).toUpperCase(), x); return m; };
  const gastoDe = porUuid(gastosVivos), ventaDe = porUuid(ventasVivas);
  const libresGasto = gastosVivos.filter(e => !e.uuid && !esConsumoDeAlmacen(e)), libresVenta = ventasVivas.filter(i => !i.uuid);
  const nombreVenta = (i) => [i.cliente, i.concepto].filter(Boolean).join(" ");
  const importeVenta = (i) => i.montoBruto ?? i.monto;

  const r = { mes, recibidas: { ligadas: [], posibles: [], sinGasto: [], descartadas: [] }, emitidas: { ligadas: [], posibles: [], sinVenta: [], descartadas: [] },
    referencia: [], nomina: 0, historicas: 0, enOtraMoneda: [], ajenas: [], gastosSinFactura: [], gastosSinFacturaDicho: [], ventasSinFactura: [] };
  const propuestoA = new Map();      // id del registro → folios que lo proponen (un mismo gasto no se liga a dos facturas)

  for (const f of facturas) {
    if (f.direccion === "nomina") { r.nomina++; continue; }
    // Lo de antes del inicio no se cruza… salvo la que ya es gasto (o venta): ésa cuenta, y se dice con cuál (24 dic, «Facturas»).
    if (situar(f.fecha, inicio) !== "operacion" && !(f.tipo === "ingreso" && (f.direccion === "emitida" ? ventaDe : gastoDe).has(f.uuid))) { r.historicas++; continue; }
    if (f.direccion === "ajena") { r.ajenas.push(f); continue; }
    if (f.tipo !== "ingreso") { r.referencia.push(f); continue; }      // nota de crédito, complemento de pago, traslado…
    if (f.moneda && f.moneda !== "MXN") { r.enOtraMoneda.push(f); continue; }
    const lado = f.direccion === "emitida" ? r.emitidas : r.recibidas;
    const ligado = (f.direccion === "emitida" ? ventaDe : gastoDe).get(f.uuid);
    if (ligado) { lado.ligadas.push({ factura: f, registro: ligado }); continue; }
    if (f.doc.estado === "descartado") { lado.descartadas.push({ factura: f, motivo: f.doc.motivo }); continue; }
    const c = f.direccion === "emitida" ? candidatosPara(f, libresVenta, { nombreDe: nombreVenta, importeDe: importeVenta }) : candidatosPara(f, libresGasto, { nombreDe: nombreDelGasto, importeDe: (e) => e.monto });
    if (c.length) { lado.posibles.push({ factura: f, candidatos: c }); for (const x of c) propuestoA.set(x.registro.id, [...(propuestoA.get(x.registro.id) || []), f.uuid]); }
    else (f.direccion === "emitida" ? lado.sinVenta : lado.sinGasto).push({ factura: f, porIncorporar: f.doc.estado === "propuesto" });
  }
  // Un registro que cuadra con dos facturas: se dice en las dos (ninguna va marcada).
  for (const lado of [r.recibidas, r.emitidas]) for (const p of lado.posibles) p.candidatos = p.candidatos.map(c => ({ ...c, tambienDe: (propuestoA.get(c.registro.id) || []).filter(u => u !== p.factura.uuid) }));

  // Los gastos del mes sin factura: los del rancho (no lo personal ni un traspaso), que son dinero que salió a un tercero
  // (no lo que nace de usar el almacén). Los que alguien ya dijo «no tiene factura» van aparte.
  for (const e of delRancho(egresos)) {
    if (!delMes(e.fecha, mes) || e.uuid || esConsumoDeAlmacen(e)) continue;
    const item = { registro: e, quizaEs: propuestoA.get(e.id) || [] };
    (e.sinFactura ? r.gastosSinFacturaDicho : r.gastosSinFactura).push(item);
  }
  for (const i of delRancho(ingresos)) {
    if (!delMes(i.fecha, mes) || i.uuid) continue;
    r.ventasSinFactura.push({ registro: i, quizaEs: propuestoA.get(i.id) || [] });
  }

  const suma = (lista, de) => sumarDinero(lista.map(de));
  const tot = (x) => Number(x.factura?.total) || 0, mon = (x) => Number(x.registro?.monto) || 0;
  r.totales = {
    recibidas: r.recibidas.ligadas.length + r.recibidas.posibles.length + r.recibidas.sinGasto.length + r.recibidas.descartadas.length,
    recibidasMonto: suma([...r.recibidas.ligadas, ...r.recibidas.posibles, ...r.recibidas.sinGasto, ...r.recibidas.descartadas], tot),
    sinGastoMonto: suma(r.recibidas.sinGasto, tot),
    emitidas: r.emitidas.ligadas.length + r.emitidas.posibles.length + r.emitidas.sinVenta.length + r.emitidas.descartadas.length,
    emitidasMonto: suma([...r.emitidas.ligadas, ...r.emitidas.posibles, ...r.emitidas.sinVenta, ...r.emitidas.descartadas], tot),
    sinVentaMonto: suma(r.emitidas.sinVenta, tot),
    gastosSinFacturaMonto: suma([...r.gastosSinFactura, ...r.gastosSinFacturaDicho], mon),
    ventasSinFacturaMonto: suma(r.ventasSinFactura, (x) => Number(x.registro.montoBruto ?? x.registro.monto) || 0),
  };
  // Un gasto que ya sale propuesto para una factura no se cuenta dos veces: se resuelve al ligarlo (o al decir que no es).
  r.pendientes = r.recibidas.posibles.length + r.recibidas.sinGasto.length + r.emitidas.posibles.length + r.emitidas.sinVenta.length + r.gastosSinFactura.filter(g => !g.quizaEs.length).length;
  r.sinFacturas = facturas.length === 0;
  return r;
}

// Los meses que tienen algo que cruzar (facturas o gastos), del más reciente al más viejo.
export function mesesConMovimiento({ documentos = [], egresos = [], ingresos = [] } = {}) {
  const s = new Set();
  for (const d of documentos) if (d.cfdi?.fecha) s.add(d.cfdi.fecha.slice(0, 7));
  for (const x of [...vivos(egresos), ...vivos(ingresos)]) if (x.fecha) s.add(String(x.fecha).slice(0, 7));
  return [...s].filter(m => /^\d{4}-\d{2}$/.test(m)).sort().reverse();
}

// Ligar una factura a un gasto o venta que ya estaba capturado. Devuelve EL CAMBIO para `upd` (sólo agrega el folio y
// quién lo ligó; el importe no cambia). Revisa que el registro siga libre y que el importe siga cuadrando.
export function ligarFactura(factura, registro, { quien = null, fecha = "", criterio = "" } = {}) {
  if (!factura?.uuid || !registro?.id) return { ok: false, dice: "Falta la factura o el registro." };
  if (registro.cancelado) return { ok: false, dice: "Ese registro está cancelado." };
  if (registro.uuid && String(registro.uuid).toUpperCase() !== factura.uuid) return { ok: false, dice: "Ese registro ya tiene otra factura." };
  const importe = factura.direccion === "emitida" ? (registro.montoBruto ?? registro.monto) : registro.monto;
  if (centavos(importe) !== centavos(factura.total)) return { ok: false, dice: "El importe ya no cuadra con la factura: revísalo antes de ligar." };
  const contraparte = factura.direccion === "emitida" ? { rfcReceptor: factura.receptor.rfc } : { rfcEmisor: factura.emisor.rfc, aNombreDe: factura.receptor.rfc, tieneComprobanteFiscal: true, ...Object.fromEntries(["iva", "ieps", "retenido"].filter(k => factura[k] > 0).map(k => [k, factura[k]])) };   // con su IVA: cuenta igual que una que entró por su XML
  return { ok: true, cambio: { uuid: factura.uuid, ...contraparte, ...(registro.sinFactura ? { sinFactura: null } : {}),
    ligadoAlSat: { por: quien?.nombre || "", rol: quien?.rol || "", fecha, criterio: criterio || "lo dijo una persona" } } };
}

// Decir que un gasto NO tiene factura (no deducible). No cambia el importe; se puede deshacer ligándole una factura.
export function sinFacturaDicho(registro, { quien = null, fecha = "", nota = "" } = {}) {
  if (!registro?.id) return { ok: false, dice: "Falta el gasto." };
  if (registro.uuid) return { ok: false, dice: "Ese gasto ya tiene su factura." };
  return { ok: true, cambio: { sinFactura: { por: quien?.nombre || "", fecha, nota: String(nota || "").trim().slice(0, 200) } } };
}
