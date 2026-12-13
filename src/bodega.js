// ═════════════════════════════════════════════════════════════════
//  EL PUNTO DE VENTA DE LA BODEGA, etapa 1 (Luis, 12–13 dic; el diseño completo está en docs/POS.md)
//
//  Sustituye al programa anterior de la bodega. Va dentro de AgroGestión: la misma app y la misma base.
//  Esta etapa trae el catálogo, el precio del día, los clientes con su precio especial y la VENTA con su ticket.
//  Todavía NO trae caja, cobranza, compras, inventario ni resultados: esas son las etapas que siguen, y hasta
//  entonces ningún módulo de dinero del rancho lee estos hechos (hay prueba).
//
//  Cada cosa es un evento, como todo lo nuevo:
//    bod_producto   un producto del catálogo. Cambiarlo es OTRO evento con el mismo `productoId`: vale el último.
//                   `clase` dice de quién es la mercancía: `rancho` (está en consignación: sigue siendo del rancho
//                   hasta que se vende; no hay venta interna) o `terceros` (compra y venta de la bodega).
//    bod_precio     el PRECIO DEL DÍA de un producto, por kilo, desde una fecha. Si un día no se toca, sigue el
//                   anterior. Cada uno se queda: ése es el histórico de precios.
//    bod_cliente    un cliente. Su precio especial se guarda como DIFERENCIA contra el precio del día (−2 pesos,
//                   o −3 %), no como precio fijo: así sigue al precio del día.
//    bod_venta      una venta: renglones en kilos (se pesa y se teclea), cada uno con el precio del día, la
//                   diferencia y el precio final; forma de pago; entrega; folio. No se borra: se cancela con motivo.
//  Quien manda en la bodega vende, cambia precios y cancela sin pedir autorización: todo queda con su nombre.
// ═════════════════════════════════════════════════════════════════
import { nuevoEvento, vigentes, sinRepetir, cancelarEvento, estaVigente } from "./eventos.js";
import { sumarDinero, multiplicarDinero, sumarDias } from "./calculos.js";

export const T_PRODUCTO = "bod_producto", T_PRECIO = "bod_precio", T_CLIENTE = "bod_cliente", T_VENTA = "bod_venta", T_NEGOCIO = "bod_negocio";
export const TIPOS_DE_BODEGA = [T_PRODUCTO, T_PRECIO, T_CLIENTE, T_VENTA, T_NEGOCIO];
export const esDeBodega = (tipo) => String(tipo || "").startsWith("bod_");

export const CLASES = { rancho: "Del rancho (en consignación)", terceros: "De terceros (comprado)" };
export const FORMAS_DE_PAGO = { efectivo: "Efectivo", transferencia: "Transferencia", credito: "Crédito", pendiente: "Pendiente de pago" };
// Lo que todavía no es dinero recibido.
export const POR_COBRAR = ["credito", "pendiente"];
export const ENTREGAS = { entregado: "Entregado", por_entregar: "Por entregar" };
export const CLIENTE_GENERAL = { id: "general", nombre: "Cliente general" };
// Los botones de siempre para bajar o subir el precio a un cliente.
export const DIFERENCIAS_RAPIDAS = [-3, -2, -1, 0, 1];

const limpio = (s) => String(s || "").trim().replace(/\s+/g, " ");
const sinAcentos = (s) => limpio(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || "");
const centavos = (n) => Math.round(Number(n) * 100) / 100;
const numero = (v) => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) ? n : NaN; };
const idNuevo = (prefijo, cuando, azar) => `${prefijo}${new Date(cuando).getTime().toString(36)}${(azar ?? Math.random()).toString(36).slice(2, 8).padEnd(6, "0")}`;
// El orden de los hechos de una misma cosa: por cuándo pasó; a igual instante, por identificador (igual en todos los aparatos).
const porCuando = (a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.capturado).localeCompare(String(b.capturado)) || a.id.localeCompare(b.id);
const deTipo = (eventos, tipo) => vigentes(eventos).filter(e => e.tipo === tipo).sort(porCuando);

// ── El catálogo ─────────────────────────────────────────────────────────────
export function catalogoDeBodega(eventos = []) {
  const m = new Map();
  for (const e of deTipo(eventos, T_PRODUCTO)) {
    const antes = m.get(e.datos.productoId);
    m.set(e.datos.productoId, { id: e.datos.productoId, nombre: e.datos.nombre, categoria: e.datos.categoria || "", clase: e.datos.clase, activo: e.datos.activo !== false, desde: antes ? antes.desde : e.fecha, _evento: e.id, cambios: (antes ? antes.cambios : 0) + (antes ? 1 : 0) });
  }
  return [...m.values()].sort((a, b) => sinAcentos(a.categoria).localeCompare(sinAcentos(b.categoria)) || sinAcentos(a.nombre).localeCompare(sinAcentos(b.nombre)));
}
export const categoriasDeBodega = (eventos = []) => [...new Set(catalogoDeBodega(eventos).map(p => p.categoria).filter(Boolean))];

// Dar de alta un producto, o cambiarlo (con `productoId`). Dos productos activos no llevan el mismo nombre.
export function guardarProducto({ eventos = [], productoId = "", nombre, categoria = "", clase, activo = true, quien, cuando, fecha, azar }) {
  const n = limpio(nombre);
  if (n.length < 2) return { ok: false, dice: "Falta el nombre del producto." };
  if (!CLASES[clase]) return { ok: false, dice: "Falta decir si el producto es del rancho o comprado a terceros." };
  const cat = catalogoDeBodega(eventos), actual = productoId ? cat.find(p => p.id === productoId) : null;
  if (productoId && !actual) return { ok: false, dice: "Ese producto ya no está en el catálogo." };
  const otro = cat.find(p => p.id !== productoId && p.activo && sinAcentos(p.nombre) === sinAcentos(n));
  if (otro && activo !== false) return { ok: false, dice: `Ya hay un producto que se llama ${otro.nombre}.` };
  const datos = { productoId: productoId || idNuevo("bp", cuando, azar), nombre: n, categoria: limpio(categoria), clase, activo: activo !== false };
  if (actual && actual.nombre === datos.nombre && actual.categoria === datos.categoria && actual.clase === datos.clase && actual.activo === datos.activo) return { ok: false, dice: "No cambió nada." };
  return { ok: true, evento: nuevoEvento({ tipo: T_PRODUCTO, cuando, fecha, quien, azar, datos }) };
}

// ── El precio del día ───────────────────────────────────────────────────────
const preciosDe = (eventos, productoId) => deTipo(eventos, T_PRECIO).filter(e => e.datos.productoId === productoId)
  .sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha) || porCuando(a, b));

// El precio que vale un día: el último puesto con fecha hasta ese día. Sin ninguno: `precio: null` (no es cero).
export function precioEn(eventos, productoId, fecha) {
  let v = null;
  for (const e of preciosDe(eventos, productoId)) if (e.datos.fecha <= fecha) v = e;
  if (!v) return { precio: null, desde: "", deHoy: false, eventoId: "" };
  return { precio: centavos(v.datos.precio), desde: v.datos.fecha, deHoy: v.datos.fecha === fecha, eventoId: v.id, quien: v.quien?.nombre || "" };
}
// La tabla de la mañana: cada producto activo con su precio y desde cuándo vale.
export function preciosDelDia(eventos = [], fecha) {
  return catalogoDeBodega(eventos).filter(p => p.activo).map(p => ({ ...p, ...precioEn(eventos, p.id, fecha) }));
}
// Todo lo que ha valido un producto, del más nuevo al más viejo, con quién lo puso.
export function historialDePrecios(eventos = [], productoId) {
  return preciosDe(eventos, productoId).map(e => ({ fecha: e.datos.fecha, precio: centavos(e.datos.precio), quien: e.quien?.nombre || "", cuando: e.cuando, eventoId: e.id })).reverse();
}
// Poner el precio de un día. El mismo precio que ya valía no se guarda otra vez.
export function ponerPrecio({ eventos = [], productoId, precio, fecha, quien, cuando, azar }) {
  const p = catalogoDeBodega(eventos).find(x => x.id === productoId);
  if (!p) return { ok: false, dice: "Ese producto no está en el catálogo." };
  if (!esFecha(fecha)) return { ok: false, dice: "Falta de qué día es el precio." };
  const v = numero(precio);
  if (!(v > 0)) return { ok: false, dice: `Falta el precio por kilo de ${p.nombre}.` };
  const antes = precioEn(eventos, productoId, fecha);
  if (antes.precio === centavos(v)) return { ok: false, igual: true, dice: `${p.nombre} ya está a ${centavos(v)}.` };
  return { ok: true, evento: nuevoEvento({ tipo: T_PRECIO, cuando, fecha, quien, azar, datos: { productoId, nombre: p.nombre, precio: centavos(v), fecha, antes: antes.precio } }) };
}

// ── Los clientes ────────────────────────────────────────────────────────────
// La diferencia contra el precio del día: en pesos por kilo o en porcentaje. Cero = el precio del día.
export function leerDiferencia(d) {
  if (d == null || d === "") return { tipo: "$", valor: 0 };
  if (typeof d === "number") return { tipo: "$", valor: centavos(d) };
  const tipo = d.tipo === "%" ? "%" : "$", valor = numero(d.valor);
  return { tipo, valor: Number.isFinite(valor) ? centavos(valor) : 0 };
}
export const diferenciaEnPalabras = (d) => { const x = leerDiferencia(d); return x.valor === 0 ? "precio del día" : `${x.valor > 0 ? "+" : "−"}${x.tipo === "%" ? Math.abs(x.valor) + " %" : "$" + Math.abs(x.valor)} por kilo`; };
// El precio que resulta. Nunca sale negativo ni en cero: eso es un error de dedo, no un precio.
export function precioFinal(precioDia, diferencia) {
  const d = leerDiferencia(diferencia), base = numero(precioDia);
  if (!(base > 0)) return null;
  const p = d.tipo === "%" ? centavos(base * (1 + d.valor / 100)) : sumarDinero(base, d.valor);
  return p > 0 ? p : null;
}

export function clientesDeBodega(eventos = []) {
  const m = new Map();
  for (const e of deTipo(eventos, T_CLIENTE)) m.set(e.datos.clienteId, { id: e.datos.clienteId, nombre: e.datos.nombre, telefono: e.datos.telefono || "", diferencia: leerDiferencia(e.datos.diferencia), pagoHabitual: e.datos.pagoHabitual || "", seLeLleva: !!e.datos.seLeLleva, activo: e.datos.activo !== false, _evento: e.id });
  return [...m.values()].sort((a, b) => sinAcentos(a.nombre).localeCompare(sinAcentos(b.nombre)));
}
export function guardarCliente({ eventos = [], clienteId = "", nombre, telefono = "", diferencia = null, pagoHabitual = "", seLeLleva = false, activo = true, quien, cuando, fecha, azar }) {
  const n = limpio(nombre);
  if (n.length < 2) return { ok: false, dice: "Falta el nombre del cliente." };
  if (sinAcentos(n) === sinAcentos(CLIENTE_GENERAL.nombre)) return { ok: false, dice: "El cliente general ya existe: es el de quien no da su nombre." };
  if (pagoHabitual && !FORMAS_DE_PAGO[pagoHabitual]) return { ok: false, dice: "Esa forma de pago no existe." };
  const lista = clientesDeBodega(eventos), actual = clienteId ? lista.find(c => c.id === clienteId) : null;
  if (clienteId && !actual) return { ok: false, dice: "Ese cliente ya no está." };
  const otro = lista.find(c => c.id !== clienteId && c.activo && sinAcentos(c.nombre) === sinAcentos(n));
  if (otro && activo !== false) return { ok: false, dice: `Ya hay un cliente que se llama ${otro.nombre}.` };
  const d = leerDiferencia(diferencia);
  if (d.tipo === "%" && d.valor <= -100) return { ok: false, dice: "Un descuento de 100 % o más no es un precio." };
  return { ok: true, evento: nuevoEvento({ tipo: T_CLIENTE, cuando, fecha, quien, azar, datos: { clienteId: clienteId || idNuevo("bc", cuando, azar), nombre: n, telefono: limpio(telefono), diferencia: d, pagoHabitual, seLeLleva: !!seLeLleva, activo: activo !== false } }) };
}

// ── Lo que dice el ticket ───────────────────────────────────────────────────
// El nombre del negocio, su dirección y la leyenda del ticket. Vale lo último que se dijo.
export function negocioDe(eventos = []) {
  const e = deTipo(eventos, T_NEGOCIO).pop();
  return { negocio: e?.datos.negocio || "", direccion: e?.datos.direccion || "", leyenda: e?.datos.leyenda || "" };
}
export function guardarNegocio({ eventos = [], negocio, direccion = "", leyenda = "", quien, cuando, fecha, azar }) {
  const d = { negocio: limpio(negocio), direccion: limpio(direccion), leyenda: limpio(leyenda) };
  if (d.negocio.length < 2) return { ok: false, dice: "Falta el nombre que sale en el ticket." };
  const a = negocioDe(eventos);
  if (a.negocio === d.negocio && a.direccion === d.direccion && a.leyenda === d.leyenda) return { ok: false, dice: "No cambió nada." };
  return { ok: true, evento: nuevoEvento({ tipo: T_NEGOCIO, cuando, fecha, quien, azar, datos: d }) };
}

// ── La venta ────────────────────────────────────────────────────────────────
const ventasCrudas = (eventos) => sinRepetir(eventos).filter(e => e.tipo === T_VENTA).sort(porCuando);

// El folio lleva el día, algo del aparato y el consecutivo de ESE aparato ese día: dos aparatos sin señal no lo repiten.
export function folioSiguiente(eventos = [], fecha, aparato = "") {
  const a = String(aparato || "").replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "A";
  const base = `${fecha.slice(2, 4)}${fecha.slice(5, 7)}${fecha.slice(8, 10)}-${a}`;
  const n = ventasCrudas(eventos).filter(e => String(e.datos.folio || "").startsWith(base + "-")).length;
  return `${base}-${String(n + 1).padStart(3, "0")}`;
}

// Un renglón ya con sus cuentas. `precio` tecleado a mano manda sobre la diferencia (y la diferencia se recalcula en pesos).
export function renglonDe({ producto, kilos, precioDia, diferencia = null, precio = null }) {
  const k = numero(kilos);
  const d = leerDiferencia(diferencia);
  let final = precio != null && precio !== "" ? numero(precio) : precioFinal(precioDia, d);
  final = Number.isFinite(final) && final > 0 ? centavos(final) : null;
  const dif = precio != null && precio !== "" && final != null && precioDia > 0 ? { tipo: "$", valor: sumarDinero(final, -precioDia) } : d;
  return {
    productoId: producto?.id || "", nombre: producto?.nombre || "", clase: producto?.clase || "", categoria: producto?.categoria || "",
    kilos: Number.isFinite(k) ? Math.round(k * 1000) / 1000 : NaN, precioDia: precioDia == null ? null : centavos(precioDia), diferencia: dif, precio: final,
    importe: final != null && k > 0 ? multiplicarDinero(final, k) : null,
  };
}

// Armar la venta. No bloquea por vender debajo del precio del día: quien manda en la bodega decide; se avisa.
export function prepararVenta({ eventos = [], renglones = [], clienteId = CLIENTE_GENERAL.id, formaPago, entrega = "entregado", quienLleva = "", pagaCon = "", nota = "", aparato = "", quien, cuando, fecha, azar }) {
  if (!esFecha(fecha)) return { ok: false, dice: "Falta el día de la venta." };
  if (!renglones.length) return { ok: false, dice: "Falta agregar lo que se vende." };
  if (!FORMAS_DE_PAGO[formaPago]) return { ok: false, dice: "Falta cómo paga." };
  if (!ENTREGAS[entrega]) return { ok: false, dice: "Falta decir si ya se entregó." };
  const cat = catalogoDeBodega(eventos), clientes = clientesDeBodega(eventos);
  const cliente = clienteId === CLIENTE_GENERAL.id ? CLIENTE_GENERAL : clientes.find(c => c.id === clienteId);
  if (!cliente) return { ok: false, dice: "Ese cliente no está dado de alta." };
  if (POR_COBRAR.includes(formaPago) && cliente.id === CLIENTE_GENERAL.id) return { ok: false, dice: "Para dejarlo a crédito o pendiente hace falta decir a qué cliente: al cliente general no se le puede cobrar después." };
  const hechos = [], avisos = [];
  for (const r of renglones) {
    const producto = cat.find(p => p.id === r.productoId);
    if (!producto) return { ok: false, dice: "Uno de los productos ya no está en el catálogo." };
    const dia = precioEn(eventos, producto.id, fecha);
    const x = renglonDe({ producto, kilos: r.kilos, precioDia: dia.precio, diferencia: r.diferencia ?? cliente.diferencia, precio: r.precio });
    if (!(x.kilos > 0)) return { ok: false, dice: `Faltan los kilos de ${producto.nombre}.` };
    if (x.precio == null) return { ok: false, dice: dia.precio == null ? `${producto.nombre} no tiene precio: ponlo en Precios del día o escríbelo en la venta.` : `El precio de ${producto.nombre} no puede quedar en cero.` };
    if (dia.precio != null && !dia.deHoy) x.precioDe = dia.desde;        // se vendió con el precio que venía de antes
    if (dia.precio != null && x.precio < dia.precio) avisos.push(`${producto.nombre} va ${sumarDinero(dia.precio, -x.precio)} por kilo abajo del precio del día.`);
    hechos.push(x);
  }
  const total = hechos.reduce((s, x) => sumarDinero(s, x.importe), 0);
  const con = pagaCon === "" || pagaCon == null ? null : numero(pagaCon);
  if (con != null && formaPago === "efectivo" && !(con >= total)) return { ok: false, dice: `Paga con menos de lo que es: son ${total}.` };
  const datos = {
    folio: folioSiguiente(eventos, fecha, aparato), clienteId: cliente.id, cliente: cliente.nombre, renglones: hechos, total,
    kilos: Math.round(hechos.reduce((s, x) => s + x.kilos, 0) * 1000) / 1000, formaPago, entrega, quienLleva: limpio(quienLleva), nota: limpio(nota), aparato: String(aparato || ""),
    ...(con != null && formaPago === "efectivo" ? { pagaCon: centavos(con), cambio: sumarDinero(con, -total) } : {}),
  };
  return { ok: true, avisos, evento: nuevoEvento({ tipo: T_VENTA, cuando, fecha, quien, azar, datos }) };
}

// Una venta no se borra: se cancela con motivo (y queda a la vista, tachada).
export function cancelarVenta(evento, { motivo, quien, cuando }) {
  if (!evento || evento.tipo !== T_VENTA) return { ok: false, dice: "Eso no es una venta." };
  if (!estaVigente(evento)) return { ok: false, dice: "Esa venta ya estaba cancelada." };
  if (limpio(motivo).length < 3) return { ok: false, dice: "Falta por qué se cancela." };
  return cancelarEvento(evento, { motivo: limpio(motivo), quien, cuando });
}

// Las ventas de un rango de días, con las canceladas marcadas (se enseñan, no cuentan).
export function ventasDe(eventos = [], { desde, hasta } = {}) {
  return ventasCrudas(eventos).filter(e => (!desde || e.fecha >= desde) && (!hasta || e.fecha <= hasta))
    .map(e => ({ id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelada: !estaVigente(e), motivo: e.cancelado?.motivo || "", ...e.datos, _evento: e }));
}

// Lo del día: cuánto se vendió y cómo; lo cancelado no cuenta.
export function resumenDeVentas(eventos = [], fecha, hasta = fecha) {
  const v = ventasDe(eventos, { desde: fecha, hasta }).filter(x => !x.cancelada);
  const porForma = Object.fromEntries(Object.keys(FORMAS_DE_PAGO).map(f => [f, 0])), porClase = { rancho: 0, terceros: 0 };
  let total = 0, kilos = 0;
  for (const x of v) {
    total = sumarDinero(total, x.total); kilos += x.kilos || 0; porForma[x.formaPago] = sumarDinero(porForma[x.formaPago] || 0, x.total);
    for (const r of x.renglones || []) if (porClase[r.clase] != null) porClase[r.clase] = sumarDinero(porClase[r.clase], r.importe);
  }
  return {
    tickets: v.length, total, kilos: Math.round(kilos * 1000) / 1000, porForma, porClase,
    porCobrar: v.filter(x => POR_COBRAR.includes(x.formaPago)), porEntregar: v.filter(x => x.entrega === "por_entregar"),
    canceladas: ventasDe(eventos, { desde: fecha, hasta }).filter(x => x.cancelada).length,
  };
}

// Lo más vendido en los últimos días (por kilos), para ponerlo arriba en la pantalla de venta.
export function masVendidos(eventos = [], hoy, dias = 30) {
  const desde = sumarDias(hoy, -dias), k = new Map();
  for (const v of ventasDe(eventos, { desde, hasta: hoy })) if (!v.cancelada) for (const r of v.renglones || []) k.set(r.productoId, (k.get(r.productoId) || 0) + r.kilos);
  return k;
}
// Lo que ese cliente suele llevar: sus productos de los últimos 90 días, del que más al que menos.
export function loDeSiempre(eventos = [], clienteId, hoy, dias = 90) {
  if (!clienteId || clienteId === CLIENTE_GENERAL.id) return [];
  const desde = sumarDias(hoy, -dias), k = new Map();
  for (const v of ventasDe(eventos, { desde, hasta: hoy })) if (!v.cancelada && v.clienteId === clienteId) for (const r of v.renglones || []) k.set(r.productoId, (k.get(r.productoId) || 0) + 1);
  return [...k.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

// El ticket en texto: lo mismo sirve para imprimirlo que para mandarlo. Los importes ya vienen hechos.
export function ticketDe(venta, { negocio = "", direccion = "", leyenda = "", fmt = (n) => `$${Number(n).toFixed(2)}`, hora = "" } = {}) {
  const l = [];
  if (negocio) l.push(negocio);
  if (direccion) l.push(direccion);
  l.push(`Ticket ${venta.folio}`, `${venta.fecha}${hora ? " " + hora : ""}`, `Cliente: ${venta.cliente}`, "");
  for (const r of venta.renglones || []) { l.push(r.nombre); l.push(`  ${r.kilos} kg x ${fmt(r.precio)} = ${fmt(r.importe)}`); }
  l.push("", `TOTAL ${fmt(venta.total)}`, `Pago: ${FORMAS_DE_PAGO[venta.formaPago] || venta.formaPago}`);
  if (venta.pagaCon != null) l.push(`Paga con ${fmt(venta.pagaCon)} · cambio ${fmt(venta.cambio)}`);
  if (venta.entrega === "por_entregar") l.push(`Por entregar${venta.quienLleva ? " · lleva " + venta.quienLleva : ""}`);
  if (venta.cancelada) l.push("", "*** CANCELADA ***");
  if (leyenda) l.push("", leyenda);
  return l.join("\n");
}
