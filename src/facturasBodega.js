// PEDIR FACTURA DESDE LOS TICKETS (Luis, 12 dic: «dicen ah necesito la factura de estos tickets y me llega a mí y ya
// genero la factura»; construido el 15 dic). Hoy la bodega le manda los tickets por WhatsApp a quien factura y éste
// vuelve a teclear todo. Aquí:
//   1. Los datos fiscales de un cliente se guardan UNA vez (`bod_cliente_fiscal`; vale lo último dicho).
//   2. La bodega marca tickets y pide la factura (`bod_factura_pedida`): queda ARMADA con una foto de los datos
//      fiscales de ese momento, los tickets y los conceptos tal como se vendieron.
//   3. Quien factura la hace donde siempre y aquí sólo dice con qué RFC salió y su folio fiscal (`bod_factura_hecha`).
// Reglas: un ticket no se pide dos veces; un ticket cancelado no se factura; nada se borra (una solicitud se cancela
// con su porqué y sus tickets quedan libres). **Aquí no se timbra, no se calculan impuestos y no se mueve dinero**:
// los importes son los del ticket. Ningún módulo de dinero lee esto (hay prueba).
import { nuevoEvento, vigentes, estaVigente } from "./eventos.js";
import { sumarDinero, fechaDicha } from "./calculos.js";
import { T_FISCALES, T_FACTURA_PEDIDA, T_FACTURA_HECHA, ventasDe, clientesDeBodega, CLIENTE_GENERAL } from "./bodega.js";

const limpio = (s) => String(s || "").trim().replace(/\s+/g, " ");
const porCuando = (a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id));
const deTipo = (eventos, tipo) => vigentes(eventos).filter(e => e.tipo === tipo).sort(porCuando);

// Los que más se usan al facturar producto del campo; «otro» deja escribir la clave del SAT.
export const REGIMENES = { "601": "General de Ley Personas Morales", "603": "Personas Morales con Fines no Lucrativos", "605": "Sueldos y Salarios", "606": "Arrendamiento", "612": "Personas Físicas con Actividades Empresariales y Profesionales", "616": "Sin obligaciones fiscales", "621": "Incorporación Fiscal", "625": "Plataformas Tecnológicas", "626": "Régimen Simplificado de Confianza (RESICO)" };
export const USOS = { G01: "Adquisición de mercancías", G03: "Gastos en general", S01: "Sin efectos fiscales", CP01: "Pagos" };
const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/, FOLIO = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/;
export const rfcLimpio = (s) => String(s || "").toUpperCase().replace(/[\s-]/g, "");
export const folioLimpio = (s) => String(s || "").toUpperCase().trim();

// ¿Están completos los datos para facturarle? Devuelve los datos ya limpios o qué falta, en palabras.
export function revisarFiscales(d = {}) {
  const rfc = rfcLimpio(d.rfc), razon = limpio(d.razon), cp = limpio(d.cp), regimen = limpio(d.regimen), uso = limpio(d.uso).toUpperCase(), correo = limpio(d.correo);
  if (!RFC.test(rfc)) return { ok: false, dice: rfc ? "Ese RFC no tiene la forma de un RFC (12 o 13 letras y números)." : "Falta el RFC." };
  if (razon.length < 3) return { ok: false, dice: "Falta el nombre o razón social, como viene en su constancia." };
  if (!/^\d{5}$/.test(cp)) return { ok: false, dice: "Falta el código postal de su domicilio fiscal (5 números)." };
  if (!/^\d{3}$/.test(regimen)) return { ok: false, dice: "Falta su régimen fiscal." };
  if (!/^[A-Z]{1,2}\d{2}$/.test(uso)) return { ok: false, dice: "Falta para qué va a usar la factura (uso del CFDI)." };
  if (correo && !/^\S+@\S+\.\S+$/.test(correo)) return { ok: false, dice: "Ese correo no parece un correo." };
  return { ok: true, fiscales: { rfc, razon, cp, regimen, uso, correo } };
}

// Los datos fiscales de cada cliente: vale lo último que se dijo.
export function fiscalesDeClientes(eventos = []) {
  const m = new Map();
  for (const e of deTipo(eventos, T_FISCALES)) m.set(e.datos.clienteId, { ...e.datos.fiscales, _evento: e.id, cuando: e.cuando, quien: e.quien?.nombre || "" });
  return m;
}
export function guardarFiscales({ eventos = [], clienteId, fiscales, quien, cuando, fecha, azar }) {
  if (!clienteId || clienteId === CLIENTE_GENERAL.id) return { ok: false, dice: "Al cliente general no se le guardan datos fiscales: da de alta al cliente con su nombre." };
  if (!clientesDeBodega(eventos).some(c => c.id === clienteId)) return { ok: false, dice: "Ese cliente ya no está." };
  const r = revisarFiscales(fiscales); if (!r.ok) return r;
  return { ok: true, evento: nuevoEvento({ tipo: T_FISCALES, cuando, fecha, quien, azar, datos: { clienteId, fiscales: r.fiscales } }) };
}

// Todas las solicitudes, de la más nueva a la más vieja, cada una con cómo va: pedida · hecha · cancelada.
export function facturasPedidas(eventos = []) {
  const hechas = new Map(); for (const e of deTipo(eventos, T_FACTURA_HECHA)) hechas.set(e.datos.pedidoId, e);
  return (eventos || []).filter(e => e.tipo === T_FACTURA_PEDIDA).sort(porCuando).reverse().map(e => {
    const h = hechas.get(e.id) || null, viva = estaVigente(e);
    return { id: e.id, fecha: e.fecha, cuando: e.cuando, pidio: e.quien?.nombre || "", ...e.datos, estado: !viva ? "cancelada" : h ? "hecha" : "pedida", motivo: e.cancelado?.motivo || "",
      hecha: h && viva ? { ...h.datos, fecha: h.fecha, quien: h.quien?.nombre || "", _evento: h } : null, _evento: e };
  });
}
// De cada ticket, en qué solicitud VIVA está (pedida o hecha). Uno cancelado deja libres sus tickets.
export function facturaDeVentas(eventos = []) {
  const m = new Map();
  for (const p of facturasPedidas(eventos)) if (p.estado !== "cancelada") for (const t of p.tickets || []) m.set(t.ventaId, p);
  return m;
}
// Los tickets de un cliente que todavía se pueden pedir: vivos, suyos y sin solicitud. Del más nuevo al más viejo.
export function ventasParaFacturar(eventos = [], clienteId, { desde } = {}) {
  const ya = facturaDeVentas(eventos);
  return ventasDe(eventos, { desde }).filter(v => !v.cancelada && v.clienteId === clienteId && !ya.has(v.id)).sort((a, b) => String(b.cuando).localeCompare(String(a.cuando)));
}

// Los conceptos tal como se vendieron: mismo producto y mismo precio van en un renglón. Importes del ticket, sin impuestos.
function conceptosDe(ventas) {
  const m = new Map();
  for (const v of ventas) for (const r of v.renglones || []) {
    const nombre = r.enTicket || r.nombre, k = `${nombre}|${r.precio}`, c = m.get(k) || { nombre, kilos: 0, precio: r.precio, importe: 0 };
    c.kilos = Math.round((c.kilos + (Number(r.kilos) || 0)) * 1000) / 1000; c.importe = sumarDinero(c.importe, r.importe); m.set(k, c);
  }
  return [...m.values()];
}
// PEDIR: los tickets marcados de UN cliente, con sus datos fiscales (los guardados, o los que se dicten ahí si es el
// cliente general). Devuelve el hecho, que ya lleva todo lo que necesita quien factura.
export function pedirFactura({ eventos = [], ventaIds = [], fiscales = null, nota = "", quien, cuando, fecha, azar }) {
  const ids = [...new Set(ventaIds)]; if (!ids.length) return { ok: false, dice: "Marca al menos un ticket." };
  const todas = new Map(ventasDe(eventos).map(v => [v.id, v])), ventas = ids.map(id => todas.get(id));
  if (ventas.some(v => !v)) return { ok: false, dice: "Uno de esos tickets ya no está." };
  if (ventas.some(v => v.cancelada)) return { ok: false, dice: "Un ticket cancelado no se factura." };
  const clientes = [...new Set(ventas.map(v => v.clienteId))];
  if (clientes.length > 1) return { ok: false, dice: "Una factura es de un solo cliente: esos tickets son de varios." };
  const ya = facturaDeVentas(eventos), repetido = ventas.find(v => ya.has(v.id));
  if (repetido) return { ok: false, dice: `El ticket ${repetido.folio} ya está en otra solicitud de factura.` };
  const clienteId = clientes[0], guardados = fiscalesDeClientes(eventos).get(clienteId);
  const r = revisarFiscales(fiscales || guardados || {}); if (!r.ok) return { ok: false, dice: guardados || fiscales ? r.dice : "Faltan los datos fiscales de ese cliente." };
  const tickets = ventas.sort((a, b) => String(a.cuando).localeCompare(String(b.cuando))).map(v => ({ ventaId: v.id, folio: v.folio, fecha: v.fecha, total: v.total, formaPago: v.formaPago }));
  const total = tickets.reduce((s, t) => sumarDinero(s, t.total), 0);
  return { ok: true, evento: nuevoEvento({ tipo: T_FACTURA_PEDIDA, cuando, fecha, quien, azar, datos: { clienteId, cliente: ventas[0].cliente || "", fiscales: r.fiscales, tickets, conceptos: conceptosDe(ventas), total, nota: limpio(nota) } }) };
}

// HECHA: con qué RFC salió y su folio fiscal. El mismo folio no sirve para dos solicitudes.
export function marcarFacturada({ eventos = [], pedidoId, emisor = {}, folio, fechaFactura, quien, cuando, fecha, azar }) {
  const p = facturasPedidas(eventos).find(x => x.id === pedidoId);
  if (!p) return { ok: false, dice: "Esa solicitud ya no está." };
  if (p.estado === "cancelada") return { ok: false, dice: "Esa solicitud está cancelada." };
  if (p.estado === "hecha") return { ok: false, dice: "Esa solicitud ya tiene su factura." };
  const rfc = rfcLimpio(emisor.rfc), nombre = limpio(emisor.nombre), f = folioLimpio(folio);
  if (!RFC.test(rfc)) return { ok: false, dice: "Falta con qué RFC se facturó." };
  if (!FOLIO.test(f)) return { ok: false, dice: "Falta el folio fiscal: son 36 letras y números con guiones, como viene en la factura." };
  if (deTipo(eventos, T_FACTURA_HECHA).some(e => e.datos.folio === f)) return { ok: false, dice: "Ese folio fiscal ya está puesto en otra solicitud." };
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(String(fechaFactura || "")) ? fechaFactura : fecha;
  return { ok: true, evento: nuevoEvento({ tipo: T_FACTURA_HECHA, cuando, fecha, quien, azar, datos: { pedidoId, emisor: { id: emisor.id || "", rfc, nombre }, folio: f, fechaFactura: dia, total: p.total } }) };
}

// Lo facturado DESDE AQUÍ en un año, por RFC que facturó. No es lo facturado de verdad en el SAT: es lo que pasó por
// estas solicitudes. Sirve para ver a quién le toca (el tope del régimen lo cuida quien factura).
export function facturadoPorEmisor(eventos = [], anio) {
  const m = new Map();
  for (const p of facturasPedidas(eventos)) { if (p.estado !== "hecha" || String(p.hecha.fechaFactura).slice(0, 4) !== String(anio)) continue;
    const x = m.get(p.hecha.emisor.rfc) || { rfc: p.hecha.emisor.rfc, nombre: p.hecha.emisor.nombre, total: 0, facturas: 0 }; x.total = sumarDinero(x.total, p.total); x.facturas++; if (p.hecha.emisor.nombre) x.nombre = p.hecha.emisor.nombre; m.set(x.rfc, x); }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

// La solicitud en texto, para copiarla o mandarla: lo mismo que se ve en pantalla.
export function textoDeSolicitud(p, { dinero = (n) => `$${Number(n).toFixed(2)}` } = {}) {
  const f = p.fiscales || {};
  const arriba = [`FACTURA PARA ${f.razon}`, `RFC ${f.rfc} · CP ${f.cp} · Régimen ${f.regimen}${REGIMENES[f.regimen] ? ` (${REGIMENES[f.regimen]})` : ""} · Uso ${f.uso}${USOS[f.uso] ? ` (${USOS[f.uso]})` : ""}`, f.correo ? `Mandar a: ${f.correo}` : ""].filter(Boolean);
  const abajo = [...(p.conceptos || []).map(c => `${c.nombre}: ${c.kilos} kg a ${dinero(c.precio)} = ${dinero(c.importe)}`), `Total: ${dinero(p.total)}`, `Tickets: ${(p.tickets || []).map(t => `${t.folio} (${fechaDicha(t.fecha)})`).join(", ")}`, p.nota ? `Nota: ${p.nota}` : ""].filter(Boolean);
  return [...arriba, "", ...abajo].join("\n");
}
