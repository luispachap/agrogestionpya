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
import { sumarDinero, multiplicarDinero, sumarDias, fechaDicha, fmt } from "./calculos.js";

export const T_PRODUCTO = "bod_producto", T_PRECIO = "bod_precio", T_CLIENTE = "bod_cliente", T_VENTA = "bod_venta", T_NEGOCIO = "bod_negocio";
// Etapa 2 (13 dic): cobrar lo que quedó debiendo, entregar, los gastos y la caja del día.
export const T_COBRO = "bod_cobro", T_ENTREGA = "bod_entrega", T_GASTO = "bod_gasto", T_RETIRO = "bod_retiro", T_FONDO = "bod_fondo", T_CIERRE = "bod_cierre";
// Etapa 3 (14 dic): proveedores, compras a terceros, lo que llega del rancho en consignación y las existencias.
export const T_PROVEEDOR = "bod_proveedor", T_COMPRA = "bod_compra", T_PAGO_PROVEEDOR = "bod_pago_proveedor", T_ENTRADA = "bod_entrada", T_AJUSTE = "bod_ajuste", T_CONTEO = "bod_conteo";
// Etapa 7 (14 dic): lo que ya se debía el día que se dejó el programa anterior. Saldos con fecha de corte: no son ventas ni compras.
export const T_NOTA_ANTERIOR = "bod_nota_anterior", T_SALDO_PROVEEDOR = "bod_saldo_proveedor", T_HISTORICO = "bod_historico", T_SALDO_RANCHO = "bod_saldo_rancho";
// LA FOTO DE CADA PASO DEL PROGRAMA ANTERIOR (Luis, 20 dic: «tiene errores»). Cada vez que se pasa un respaldo queda qué
// notas debía cada cliente y cuánto, y cuánto se le debía a cada proveedor, ESE día. Una nota de un paso anterior que
// ya no viene en el último se pagó en el programa anterior; un proveedor que ya no viene, también.
export const T_CORTE_ANTERIOR = "bod_corte_anterior";
// Lo que cada cliente compraba en el programa anterior (14 dic): sólo sirve para proponer al vender. No es una venta ni entra a ninguna cuenta.
export const T_CLIENTE_ANTES = "bod_cliente_antes";
export const T_DIA_ANTES = "bod_dia_antes";
// Pedir factura desde los tickets (15 dic; src/facturasBodega.js): los datos fiscales de un cliente, la solicitud y con qué
// folio quedó hecha. No timbran nada ni calculan impuestos.
// La nómina sencilla de la bodega (15 dic; src/nominaBodega.js): su gente, los adelantos y el pago de cada semana.
// Corregir cómo se pagó una venta ya hecha, el mismo día (lo hacía el programa anterior: «cambiar forma de pago»).
export const T_FORMA = "bod_forma_corregida";
// Quitar una categoría de gasto de los botones, o volverla a poner (lo hacía el programa anterior). Vale lo último dicho.
export const T_CATEGORIA = "bod_categoria_gasto";
export const T_EMPLEADO = "bod_empleado", T_ADELANTO = "bod_adelanto", T_NOMINA = "bod_nomina";
export const T_FISCALES = "bod_cliente_fiscal", T_FACTURA_PEDIDA = "bod_factura_pedida", T_FACTURA_HECHA = "bod_factura_hecha";
export const TIPOS_DE_BODEGA = ["bod_mes_excel", T_CATEGORIA, T_DIA_ANTES, T_FORMA, T_EMPLEADO, T_ADELANTO, T_NOMINA, T_FISCALES, T_FACTURA_PEDIDA, T_FACTURA_HECHA, T_CLIENTE_ANTES, T_SALDO_RANCHO, T_NOTA_ANTERIOR, T_CORTE_ANTERIOR, T_SALDO_PROVEEDOR, T_HISTORICO, T_PRODUCTO, T_PRECIO, T_CLIENTE, T_VENTA, T_NEGOCIO, T_COBRO, T_ENTREGA, T_GASTO, T_RETIRO, T_FONDO, T_CIERRE, T_PROVEEDOR, T_COMPRA, T_PAGO_PROVEEDOR, T_ENTRADA, T_AJUSTE, T_CONTEO];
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
    m.set(e.datos.productoId, { id: e.datos.productoId, nombre: e.datos.nombre, categoria: e.datos.categoria || "", clase: e.datos.clase, activo: e.datos.activo !== false, desde: antes ? antes.desde : e.fecha,
      // El costo con que arranca lo comprado a terceros (viene del programa anterior): vale hasta la primera compra de aquí.
      // Cómo se VENDE (14 dic): varios artículos se enseñan como uno solo («Ajo») con su calibre, y el mismo calibre
      // puede ser del rancho o comprado. `enTicket` es el nombre que ve el cliente. Sin `grupo`, el artículo va solo.
      grupo: e.datos.grupo || "", variante: e.datos.variante || "", enTicket: e.datos.enTicket || "",
      costoInicial: e.datos.costoInicial > 0 ? e.datos.costoInicial : (antes ? antes.costoInicial : null) ?? null, _evento: e.id, cambios: (antes ? antes.cambios : 0) + (antes ? 1 : 0) });
  }
  return [...m.values()].sort((a, b) => sinAcentos(a.categoria).localeCompare(sinAcentos(b.categoria)) || sinAcentos(a.nombre).localeCompare(sinAcentos(b.nombre)));
}
export const categoriasDeBodega = (eventos = []) => [...new Set(catalogoDeBodega(eventos).map(p => p.categoria).filter(Boolean))];

// Dar de alta un producto, o cambiarlo (con `productoId`). Dos productos activos no llevan el mismo nombre.
export function guardarProducto({ eventos = [], productoId = "", nombre, categoria = "", clase, activo = true, grupo, variante, enTicket, quien, cuando, fecha, azar }) {
  const n = limpio(nombre);
  if (n.length < 2) return { ok: false, dice: "Falta el nombre del producto." };
  if (!CLASES[clase]) return { ok: false, dice: "Falta decir si el producto es del rancho o comprado a terceros." };
  const cat = catalogoDeBodega(eventos), actual = productoId ? cat.find(p => p.id === productoId) : null;
  if (productoId && !actual) return { ok: false, dice: "Ese producto ya no está en el catálogo." };
  const otro = cat.find(p => p.id !== productoId && p.activo && sinAcentos(p.nombre) === sinAcentos(n));
  if (otro && activo !== false) return { ok: false, dice: `Ya hay un producto que se llama ${otro.nombre}.` };
  // Lo que no se dice al cambiar un producto se queda como estaba (activarlo no le quita su grupo ni su calibre).
  const o = { grupo: limpio(grupo ?? actual?.grupo ?? ""), variante: limpio(variante ?? actual?.variante ?? ""), enTicket: limpio(enTicket ?? actual?.enTicket ?? "") };
  if (o.variante && !o.grupo) return { ok: false, dice: "Para ponerle calibre o presentación falta decir dentro de qué producto se vende (por ejemplo: Ajo)." };
  const datos = { productoId: productoId || idNuevo("bp", cuando, azar), nombre: n, categoria: limpio(categoria), clase, activo: activo !== false, ...(o.grupo ? { grupo: o.grupo } : {}), ...(o.variante ? { variante: o.variante } : {}), ...(o.enTicket ? { enTicket: o.enTicket } : {}) };
  if (actual && actual.nombre === datos.nombre && actual.categoria === datos.categoria && actual.clase === datos.clase && actual.activo === datos.activo && actual.grupo === o.grupo && actual.variante === o.variante && actual.enTicket === o.enTicket) return { ok: false, dice: "No cambió nada." };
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
  if (antes.precio === centavos(v)) return { ok: false, igual: true, dice: `${p.nombre} ya está a ${fmt(v)}.` };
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
    productoId: producto?.id || "", nombre: producto?.nombre || "", clase: producto?.clase || "", categoria: producto?.categoria || "", ...(producto?.enTicket ? { enTicket: producto.enTicket } : {}),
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
    if (dia.precio != null && x.precio < dia.precio) avisos.push(`${producto.nombre} va ${fmt(sumarDinero(dia.precio, -x.precio))} por kilo abajo del precio del día.`);
    hechos.push(x);
  }
  // Lo que hay y lo que costó: se AVISA, nunca se bloquea (el producto ya está en la báscula).
  const hay = existenciasDeBodega(eventos, fecha), pedido = new Map();
  for (const x of hechos) pedido.set(x.productoId, (pedido.get(x.productoId) || 0) + x.kilos);
  for (const [id, k] of pedido) {
    const e = hay.find(y => y.productoId === id); if (!e) continue;
    if (e.seSabe && k > e.kilos + 0.0005) avisos.push(`De ${e.nombre} hay ${Math.max(e.kilos, 0)} kg anotados y se venden ${Math.round(k * 1000) / 1000}: la existencia queda en negativo.`);
    const barato = hechos.find(x => x.productoId === id && e.costo != null && x.precio < e.costo);
    if (barato) avisos.push(`${e.nombre} se vende a ${fmt(barato.precio)} y costó ${fmt(e.costo)} en promedio: va abajo del costo.`);
  }
  const total = hechos.reduce((s, x) => sumarDinero(s, x.importe), 0);
  const con = pagaCon === "" || pagaCon == null ? null : numero(pagaCon);
  if (con != null && formaPago === "efectivo" && !(con >= total)) return { ok: false, dice: `Paga con menos de lo que es: son ${fmt(total)}.` };
  const datos = {
    folio: folioSiguiente(eventos, fecha, aparato), clienteId: cliente.id, cliente: cliente.nombre, renglones: hechos, total,
    kilos: Math.round(hechos.reduce((s, x) => s + x.kilos, 0) * 1000) / 1000, formaPago, entrega, quienLleva: limpio(quienLleva), nota: limpio(nota), aparato: String(aparato || ""),
    ...(con != null && formaPago === "efectivo" ? { pagaCon: centavos(con), cambio: sumarDinero(con, -total) } : {}),
  };
  return { ok: true, avisos, evento: nuevoEvento({ tipo: T_VENTA, cuando, fecha, quien, azar, datos }) };
}

// Una venta no se borra: se cancela con motivo (y queda a la vista, tachada).
// Con abonos no se cancela: ese dinero ya entró y se quedaría sin dueño (ni es de la nota ni se le debe). Primero se
// cancela el cobro, y ahí se dice qué pasó con el dinero.
export function cancelarVenta(evento, { eventos = [], motivo, quien, cuando }) {
  if (!evento || evento.tipo !== T_VENTA) return { ok: false, dice: "Eso no es una venta." };
  if (!estaVigente(evento)) return { ok: false, dice: "Esa venta ya estaba cancelada." };
  const abonado = cobradoPorVenta(eventos).get(evento.id) || 0;
  if (abonado > 0.004) return { ok: false, dice: `De ese ticket ya se cobraron $${abonado}: primero cancela ese cobro (en Por cobrar, «Ver los cobros») y luego la venta.` };
  if (limpio(motivo).length < 3) return { ok: false, dice: "Falta por qué se cancela." };
  return cancelarEvento(evento, { motivo: limpio(motivo), quien, cuando });
}

// Las ventas de un rango de días, con las canceladas marcadas (se enseñan, no cuentan).
// Si alguien corrigió cómo se pagó (`bod_forma_corregida`, el mismo día), vale la última corrección y la venta dice
// cómo estaba antes y por qué: todo lo que cuenta por forma de pago (caja, por cobrar, la cuenta con el rancho) lee de aquí.
export function ventasDe(eventos = [], { desde, hasta } = {}) {
  const corregidas = new Map(); for (const e of deTipo(eventos, T_FORMA)) corregidas.set(e.datos.ventaId, e);
  return ventasCrudas(eventos).filter(e => (!desde || e.fecha >= desde) && (!hasta || e.fecha <= hasta))
    .map(e => { const c = corregidas.get(e.id);
      return { id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelada: !estaVigente(e), motivo: e.cancelado?.motivo || "", ...e.datos,
        ...(c ? { formaPago: c.datos.formaPago, formaCorregida: { antes: e.datos.formaPago, motivo: c.datos.motivo, quien: c.quien?.nombre || "", cuando: c.cuando } } : {}), _evento: e }; });
}
// CORREGIR LA FORMA DE PAGO de una venta: sólo el MISMO día, antes de cerrar la caja y si no tiene cobros (después,
// lo que no se ha pagado se cobra en «Por cobrar», y lo demás se cancela con su porqué y se vuelve a hacer). Con motivo.
export function corregirFormaDePago({ eventos = [], ventaId, formaPago, motivo = "", quien, cuando, fecha, azar }) {
  const v = ventasDe(eventos).find(x => x.id === ventaId);
  if (!v) return { ok: false, dice: "Esa venta ya no está." };
  if (v.cancelada) return { ok: false, dice: "Esa venta está cancelada." };
  if (!FORMAS_DE_PAGO[formaPago]) return { ok: false, dice: "Falta la forma de pago." };
  if (formaPago === v.formaPago) return { ok: false, dice: "Ya está con esa forma de pago." };
  if (v.fecha !== fecha) return { ok: false, dice: "La forma de pago sólo se corrige el mismo día. Si no se ha pagado, se cobra en «Por cobrar»; si se capturó mal, se cancela con su porqué y se hace otra vez." };
  if (deTipo(eventos, T_CIERRE).some(e => e.fecha === fecha)) return { ok: false, dice: "La caja de hoy ya se cerró: corregirla cambiaría lo que se contó." };
  if (cobrosCrudos(eventos).some(e => estaVigente(e) && (e.datos.partes || []).some(p => p.ventaId === ventaId))) return { ok: false, dice: "Esa venta ya tiene cobros: primero se cancela el cobro." };
  if (limpio(motivo).length < 3) return { ok: false, dice: "Falta por qué se corrige." };
  return { ok: true, evento: nuevoEvento({ tipo: T_FORMA, cuando, fecha, quien, azar, datos: { ventaId, folio: v.folio, formaPago, antes: v.formaPago, motivo: limpio(motivo) } }) };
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
  if (k.size) return k;
  // Todavía no se ha vendido nada aquí: el orden sale de los dos últimos meses del programa anterior (por el nombre
  // del ticket y de quién era). Sólo acomoda los botones; no es una venta ni entra a ninguna cuenta.
  const meses = new Map(); for (const e of deTipo(eventos, T_HISTORICO)) meses.set(e.datos.mes, e.datos);
  const ultimos = [...meses.keys()].sort().slice(-2); if (!ultimos.length) return k;
  const porNombre = new Map(); for (const p of catalogoDeBodega(eventos)) if (p.activo) porNombre.set(`${sinAcentos(p.enTicket || p.nombre)}|${p.clase}`, p.id);
  for (const m of ultimos) for (const x of meses.get(m).productos || []) { const id = porNombre.get(`${sinAcentos(x.nombre)}|${x.origen}`); if (id) k.set(id, (k.get(id) || 0) + (Number(x.kilos) || 0)); }
  return k;
}
// Lo que ese cliente suele llevar: sus productos de los últimos 90 días, del que más al que menos. Mientras aquí no
// le hayan vendido lo suficiente, sigue lo que compraba en el programa anterior (por el nombre con que sale en el ticket).
export function loDeSiempre(eventos = [], clienteId, hoy, dias = 90) {
  if (!clienteId || clienteId === CLIENTE_GENERAL.id) return [];
  const desde = sumarDias(hoy, -dias), k = new Map();
  for (const v of ventasDe(eventos, { desde, hasta: hoy })) if (!v.cancelada && v.clienteId === clienteId) for (const r of v.renglones || []) k.set(r.productoId, (k.get(r.productoId) || 0) + 1);
  const suyos = [...k.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const antes = historiaDeClientes(eventos).get(clienteId);
  if (antes) { const porNombre = new Map(); for (const p of catalogoDeBodega(eventos)) if (p.activo) { const n = sinAcentos(p.enTicket || p.nombre); porNombre.set(n, [...(porNombre.get(n) || []), p.id]); }
    for (const x of antes.productos || []) for (const id of porNombre.get(sinAcentos(x.nombre)) || []) if (!suyos.includes(id)) suyos.push(id); }
  return suyos;
}
// Lo que cada cliente compraba antes (del respaldo del programa anterior). Vale lo del respaldo MÁS NUEVO de cada cliente.
export function historiaDeClientes(eventos = []) {
  const m = new Map();
  for (const e of deTipo(eventos, T_CLIENTE_ANTES)) { const ya = m.get(e.datos.clienteId); if (!ya || String(e.datos.hasta || "") >= String(ya.hasta || "")) m.set(e.datos.clienteId, e.datos); }
  return m;
}
// A QUIÉN SE LE VENDE MÁS (Luis, 14 dic: «a este cliente le vendes esto… los más frecuentes, más recientes»). Por
// cliente: cuántas veces compró en los últimos 90 días (aquí, más lo del programa anterior mientras su última compra
// de entonces tenga menos de 90 días), cuándo fue la última y qué suele llevar. `frecuente` = FRECUENTE_DESDE compras
// en 90 días (PROVISIONAL: lo dice la bodega). Sólo informa y acomoda: no cambia precios ni condiciones.
export const FRECUENTE_DESDE = 4;
export function clientesParaVender(eventos = [], hoy, dias = 90) {
  const desde = sumarDias(hoy, -dias), aqui = new Map(), antes = historiaDeClientes(eventos);
  for (const v of ventasDe(eventos, { hasta: hoy })) { if (v.cancelada || !v.clienteId || v.clienteId === CLIENTE_GENERAL.id) continue;
    const x = aqui.get(v.clienteId) || { veces: 0, ultima: "", total: 0 }; if (v.fecha >= desde) x.veces++; if (v.fecha > x.ultima) x.ultima = v.fecha; x.total++; aqui.set(v.clienteId, x); }
  return clientesDeBodega(eventos).filter(c => c.activo).map(c => {
    const a = aqui.get(c.id) || { veces: 0, ultima: "", total: 0 }, h = antes.get(c.id) || null;
    const deAntes = h && h.ultima >= desde ? h.ultimos90 || 0 : 0, veces = a.veces + deAntes, ultima = [a.ultima, h?.ultima || ""].sort().pop() || "";
    return { ...c, veces, ultima, compras: a.total + (h?.tickets || 0), frecuente: veces >= FRECUENTE_DESDE, suele: (h?.productos || []).slice(0, 3).map(x => x.nombre), deAntes: !!h && a.total === 0 };
  }).sort((x, y) => y.veces - x.veces || y.ultima.localeCompare(x.ultima) || sinAcentos(x.nombre).localeCompare(sinAcentos(y.nombre)));
}

// El ticket en texto: lo mismo sirve para imprimirlo que para mandarlo. Los importes ya vienen hechos.
export function ticketDe(venta, { negocio = "", direccion = "", leyenda = "", fmt = (n) => `$${Number(n).toFixed(2)}`, hora = "" } = {}) {
  const l = [];
  if (negocio) l.push(negocio);
  if (direccion) l.push(direccion);
  l.push(`Ticket ${venta.folio}`, `${venta.fecha}${hora ? " " + hora : ""}`, `Cliente: ${venta.cliente}`, "");
  for (const r of venta.renglones || []) { l.push(r.enTicket || r.nombre); l.push(`  ${r.kilos} kg x ${fmt(r.precio)} = ${fmt(r.importe)}`); }
  l.push("", `TOTAL ${fmt(venta.total)}`, `Pago: ${FORMAS_DE_PAGO[venta.formaPago] || venta.formaPago}`);
  if (venta.pagaCon != null) l.push(`Paga con ${fmt(venta.pagaCon)} · cambio ${fmt(venta.cambio)}`);
  if (venta.entrega === "por_entregar") l.push(`Por entregar${venta.quienLleva ? " · lleva " + venta.quienLleva : ""}`);
  if (venta.cancelada) l.push("", "*** CANCELADA ***");
  if (leyenda) l.push("", leyenda);
  return l.join("\n");
}

// ═════════════════════════════════════════════════════════════════
//  ETAPA 2: COBRAR, ENTREGAR, GASTOS Y LA CAJA DEL DÍA (13 dic)
//    bod_cobro     dinero que entra por ventas que quedaron a crédito o pendientes. UNA transferencia puede pagar
//                  varias notas: `partes` dice cuánto a cada una (de la más vieja a la más nueva).
//    bod_entrega   la venta que quedó por entregar ya se entregó.
//    bod_gasto     un gasto de la bodega: categoría de un toque, monto, de dónde salió y su comprobante.
//    bod_retiro    efectivo que SALE de la caja sin ser gasto: se llevó al rancho, al banco o lo tomó alguien.
//    bod_fondo     con cuánto efectivo empieza la caja (sólo hace falta la primera vez o para corregir).
//    bod_cierre    el cierre del día: lo esperado, lo contado y su diferencia, con comentario. Es una foto.
//  Lo esperado en caja se CALCULA: fondo + ventas en efectivo + cobros en efectivo − gastos pagados con la caja −
//  retiros. El fondo de hoy es lo CONTADO en el último cierre: nadie lo teclea cada mañana.
//  Las transferencias no pasan por la caja: caen a la cuenta de la familia (se dicen aparte, con cliente y ticket).
// ═════════════════════════════════════════════════════════════════
export const MEDIOS_DE_COBRO = { efectivo: "Efectivo", transferencia: "Transferencia" };
export const ORIGENES_DE_GASTO = { caja: "De la caja", transferencia: "Transferencia", otro: "Lo puso alguien de su bolsa" };
export const DESTINOS_DE_RETIRO = { rancho: "Se llevó al rancho", banco: "Se depositó al banco", otro: "Otro" };
// Lo que hoy teclean a mano en el programa anterior; las que la bodega agregue salen de sus propios gastos.
export const CATEGORIAS_DE_GASTO = ["Viáticos", "Lonches", "Flete", "Envíos", "Limpieza", "Bolsas y empaque", "Renta", "Luz", "Gastos generales"];

const cobrosCrudos = (eventos) => sinRepetir(eventos).filter(e => e.tipo === T_COBRO).sort(porCuando);

// Lo que se le ha cobrado a cada venta (sólo cobros vigentes).
function cobradoPorVenta(eventos) {
  const m = new Map();
  for (const e of deTipo(eventos, T_COBRO)) for (const p of e.datos.partes || []) m.set(p.ventaId, sumarDinero(m.get(p.ventaId) || 0, p.monto));
  return m;
}
// Las ventas a crédito o pendientes con lo que les falta. Una venta en efectivo o transferencia nació cobrada.
// Una nota que el cliente YA DEBÍA el día del corte (viene del programa anterior). No es una venta de este sistema:
// no cuenta en las ventas, en las existencias ni en el resultado. Sólo se cobra, igual que cualquier nota.
// La última foto que trae esa parte (`notas` o `proveedores`).
export function ultimaFotoDeAntes(eventos = [], parte) {
  return deTipo(eventos, T_CORTE_ANTERIOR).filter(e => Array.isArray(e.datos[parte])).map(e => e.datos)
    .sort((a, b) => String(a.corte).localeCompare(String(b.corte))).pop() || null;
}
// Lo que se debía de antes vale lo que dijo el ÚLTIMO respaldo: lo que una nota debía ese día (no lo del primero) y,
// si una nota de un paso anterior ya no venía, se pagó allá y ya no se debe.
export function notasAnteriores(eventos = []) {
  const foto = ultimaFotoDeAntes(eventos, "notas"), en = foto ? new Map(foto.notas.map(n => [n.id, n.debe])) : null;
  return deTipo(eventos, T_NOTA_ANTERIOR).filter(e => !en || en.has(e.id) || String(e.datos.corte || "") > String(foto.corte))
    .map(e => ({ id: e.id, folio: e.datos.folio, fecha: e.datos.fechaDeLaNota, cuando: e.cuando, clienteId: e.datos.clienteId, cliente: e.datos.cliente,
      total: en?.has(e.id) ? en.get(e.id) : e.datos.debe, formaPago: "credito", entrega: "entregado", renglones: [], deAntes: true, corte: foto && en.has(e.id) ? foto.corte : e.datos.corte, cancelada: false }));
}
// Si lo de antes se pasó en varias fechas SIN la foto de cada paso (así se pasó antes del 20 dic), la app no sabe qué
// notas de los primeros ya se pagaron allá: se dice, con el remedio. No se adivina.
export function avisoDeLoDeAntes(eventos = []) {
  const cortes = [...new Set(deTipo(eventos, T_NOTA_ANTERIOR).map(e => e.datos.corte).filter(Boolean))].sort();
  const foto = ultimaFotoDeAntes(eventos, "notas");
  if (cortes.length < 2 || (foto && foto.corte >= cortes[cortes.length - 1])) return null;
  return { cortes, dice: `Lo que deben los clientes de antes se pasó en ${cortes.length} fechas y la app no sabe cuáles notas de las primeras ya se pagaron en el programa anterior: puede estar de más. Para ponerlo al día, vuelve a pasar el último respaldo (Punto de venta → Ticket → Pasar los datos del programa anterior).` };
}
export function ventasPorCobrar(eventos = [], hoy = "") {
  const cobrado = cobradoPorVenta(eventos);
  return [...notasAnteriores(eventos), ...ventasDe(eventos).filter(v => !v.cancelada && POR_COBRAR.includes(v.formaPago))]
    .map(v => ({ ...v, cobrado: cobrado.get(v.id) || 0, falta: sumarDinero(v.total, -(cobrado.get(v.id) || 0)), dias: hoy ? Math.round((new Date(hoy + "T12:00:00Z") - new Date(v.fecha + "T12:00:00Z")) / 86400000) : null }))
    .filter(v => v.falta > 0.004);
}
// Por cliente: cuánto debe, cuántas notas y desde hace cuántos días la más vieja. Del que más debe al que menos.
export function cuentasPorCobrar(eventos = [], hoy = "") {
  const m = new Map();
  for (const v of ventasPorCobrar(eventos, hoy)) {
    const c = m.get(v.clienteId) || { clienteId: v.clienteId, cliente: v.cliente, debe: 0, notas: [], masVieja: v.fecha, dias: 0 };
    c.debe = sumarDinero(c.debe, v.falta); c.notas.push(v); if (v.fecha < c.masVieja) c.masVieja = v.fecha; c.dias = Math.max(c.dias, v.dias || 0); m.set(v.clienteId, c);
  }
  return [...m.values()].sort((a, b) => b.debe - a.debe || a.cliente.localeCompare(b.cliente));
}
export const saldoDeCliente = (eventos, clienteId, hoy = "") => cuentasPorCobrar(eventos, hoy).find(c => c.clienteId === clienteId)?.debe || 0;

// Cobrar: un importe que tapa las notas escogidas (o todas las del cliente), de la más vieja a la más nueva.
// No se cobra de más: lo que sobre se dice y no se guarda (un anticipo todavía no existe en este sistema).
export function cobrar({ eventos = [], clienteId, ventaIds = null, monto, medio, nota = "", hoy, quien, cuando, fecha, azar }) {
  if (!MEDIOS_DE_COBRO[medio]) return { ok: false, dice: "Falta cómo pagó: efectivo o transferencia." };
  const m = numero(monto);
  if (!(m > 0)) return { ok: false, dice: "Falta cuánto pagó." };
  let notas = ventasPorCobrar(eventos, hoy || fecha).filter(v => v.clienteId === clienteId);
  if (ventaIds) notas = notas.filter(v => ventaIds.includes(v.id));
  notas.sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.cuando).localeCompare(String(b.cuando)));
  if (!notas.length) return { ok: false, dice: "Ese cliente no tiene notas por cobrar." };
  const debe = notas.reduce((s, v) => sumarDinero(s, v.falta), 0);
  if (m > debe + 0.004) return { ok: false, dice: `Son ${fmt(debe)} lo que debe de esas notas; ${fmt(m - debe)} sobran.` };
  let resta = centavos(m); const partes = [];
  for (const v of notas) { if (resta <= 0) break; const p = Math.min(resta, v.falta); partes.push({ ventaId: v.id, folio: v.folio, monto: centavos(p) }); resta = sumarDinero(resta, -p); }
  return { ok: true, evento: nuevoEvento({ tipo: T_COBRO, cuando, fecha, quien, azar, datos: { clienteId, cliente: notas[0].cliente, monto: centavos(m), medio, partes, nota: limpio(nota) } }) };
}
export function cobrosDe(eventos = [], { desde, hasta } = {}) {
  return cobrosCrudos(eventos).filter(e => (!desde || e.fecha >= desde) && (!hasta || e.fecha <= hasta))
    .map(e => ({ id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelado: !estaVigente(e), motivo: e.cancelado?.motivo || "", ...e.datos, _evento: e }));
}

// Entregar lo que quedó por entregar. Vale el primer hecho vigente de esa venta.
const entregadas = (eventos) => new Set(deTipo(eventos, T_ENTREGA).map(e => e.datos.ventaId));
export function ventasPorEntregar(eventos = []) {
  const ya = entregadas(eventos);
  return ventasDe(eventos).filter(v => !v.cancelada && v.entrega === "por_entregar" && !ya.has(v.id));
}
export function entregar({ eventos = [], ventaId, quienLleva = "", quien, cuando, fecha, azar }) {
  const v = ventasPorEntregar(eventos).find(x => x.id === ventaId);
  if (!v) return { ok: false, dice: "Esa venta ya estaba entregada o no existe." };
  return { ok: true, evento: nuevoEvento({ id: `bod_entrega-${ventaId}`, tipo: T_ENTREGA, cuando, fecha, quien, azar, datos: { ventaId, folio: v.folio, quienLleva: limpio(quienLleva) || v.quienLleva || "" } }) };
}

// ── En reparto (lo dijo la bodega, 14 dic) ──────────────────────────────────
// El pedido por teléfono: se alista, lo lleva uno de los muchachos y el ticket queda pendiente de pago; al regresar
// trae el efectivo, o el cliente transfirió, o firmó y queda a crédito. Aquí es UN toque: entrega y cobro juntos.
export const REGRESOS = { efectivo: "Trajo el efectivo", transferencia: "El cliente transfirió", credito: "Firmó: queda a crédito" };
export function enReparto(eventos = [], hoy = "") {
  const falta = new Map(ventasPorCobrar(eventos, hoy).map(v => [v.id, v.falta]));
  return ventasPorEntregar(eventos).map(v => ({ ...v, falta: falta.get(v.id) || 0 })).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)));
}
// Quiénes han llevado pedidos, del que más al que menos: para escogerlo de un toque en vez de teclearlo.
export function repartidores(eventos = []) {
  const n = new Map();
  for (const v of ventasDe(eventos)) { const q = limpio(v.quienLleva); if (q && !v.cancelada) n.set(q, (n.get(q) || 0) + 1); }
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([nombre]) => nombre);
}
export function regresoDelReparto({ eventos = [], ventaId, como, quienLleva = "", hoy, quien, cuando, fecha, azar }) {
  const v = enReparto(eventos, hoy || fecha).find(x => x.id === ventaId);
  if (!v) return { ok: false, dice: "Ese pedido ya no está en reparto." };
  if (v.falta > 0.004 && !REGRESOS[como]) return { ok: false, dice: "Falta decir cómo quedó el pago: trajo el efectivo, transfirió o firmó." };
  const e = entregar({ eventos, ventaId, quienLleva, quien, cuando, fecha, azar });
  if (!e.ok) return e;
  const hechos = [{ ...e.evento, datos: { ...e.evento.datos, ...(v.falta > 0.004 ? { quedo: como } : {}) } }];
  if (v.falta > 0.004 && como !== "credito") {
    const c = cobrar({ eventos, clienteId: v.clienteId, ventaIds: [v.id], monto: v.falta, medio: como, nota: "Al regresar del reparto", hoy: hoy || fecha, quien, cuando, fecha, azar });
    if (!c.ok) return c;
    hechos.push(c.evento);
  }
  return { ok: true, eventos: hechos, venta: v, cobrado: hechos.length === 2 ? v.falta : 0 };
}

// ── Gastos ──────────────────────────────────────────────────────────────────
export function registrarGasto({ categoria, monto, origen = "caja", comentario = "", comprobante = "", pagado = true, quienPuso = "", quien, cuando, fecha, azar }) {
  const c = limpio(categoria);
  if (c.length < 2) return { ok: false, dice: "Falta en qué se gastó: escoge una categoría o escríbela." };
  const m = numero(monto);
  if (!(m > 0)) return { ok: false, dice: "Falta cuánto fue." };
  if (!ORIGENES_DE_GASTO[origen]) return { ok: false, dice: "Falta de dónde salió el dinero." };
  if (origen === "otro" && limpio(quienPuso).length < 2) return { ok: false, dice: "Falta quién lo puso de su bolsa." };
  return { ok: true, evento: nuevoEvento({ tipo: T_GASTO, cuando, fecha, quien, azar, datos: { categoria: c, monto: centavos(m), origen, comentario: limpio(comentario), pagado: pagado !== false, ...(origen === "otro" ? { quienPuso: limpio(quienPuso) } : {}), ...(comprobante ? { comprobante } : {}) } }) };
}
// Los gastos de la bodega. Además de los capturados, aquí SALEN SOLOS lo pagado de nómina y los adelantos a su gente
// (categoría «Nómina», `_deNomina`): es el mismo hecho visto como gasto, no otro registro, así que la caja, el
// reporte de gastos y el resultado los cuentan una vez y cancelarlos es cancelar el pago.
export const CATEGORIA_NOMINA = "Nómina";
export function gastosDe(eventos = [], { desde, hasta } = {}) {
  return sinRepetir(eventos).filter(e => (e.tipo === T_GASTO || e.tipo === T_NOMINA || e.tipo === T_ADELANTO) && (!desde || e.fecha >= desde) && (!hasta || e.fecha <= hasta)).sort(porCuando)
    .map(e => {
      const comun = { id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelado: !estaVigente(e), motivo: e.cancelado?.motivo || "", _evento: e };
      if (e.tipo === T_GASTO) return { ...comun, ...e.datos, id: e.id };
      const adelanto = e.tipo === T_ADELANTO;
      return { ...comun, categoria: CATEGORIA_NOMINA, monto: adelanto ? e.datos.monto : e.datos.neto, origen: e.datos.origen, pagado: true, _deNomina: adelanto ? "adelanto" : "pago",
        comentario: adelanto ? `Adelanto a ${e.datos.nombre}${e.datos.comentario ? `: ${e.datos.comentario}` : ""}` : `${e.datos.nombre}, semana del ${fechaDicha(e.datos.semana)}` };
    }).filter(g => g.monto > 0 || g._deNomina !== "pago");
}
// Las categorías que se ofrecen: primero las que la bodega más usa, luego las de siempre.
// Las categorías que se quitaron de los botones (por nombre sin acentos ni mayúsculas): vale lo último que se dijo.
export function categoriasQuitadas(eventos = []) {
  const m = new Map(); for (const e of deTipo(eventos, T_CATEGORIA)) m.set(sinAcentos(e.datos.categoria).toLowerCase(), e.datos);
  return [...m.values()].filter(d => d.quitada).map(d => d.categoria);
}
export function quitarCategoria({ eventos = [], categoria, quitada = true, quien, cuando, fecha, azar }) {
  const c = limpio(categoria);
  if (c.length < 2) return { ok: false, dice: "Falta qué categoría." };
  const ya = categoriasQuitadas(eventos).some(x => sinAcentos(x).toLowerCase() === sinAcentos(c).toLowerCase());
  if (ya === !!quitada) return { ok: false, dice: quitada ? "Esa categoría ya estaba quitada." : "Esa categoría ya está en los botones." };
  return { ok: true, evento: nuevoEvento({ tipo: T_CATEGORIA, cuando, fecha, quien, azar, datos: { categoria: c, quitada: !!quitada } }) };
}
// El último gasto capturado (no de nómina ni cancelado), para «Igual que la última vez»: sólo llena, se revisa y se guarda.
export function ultimoGasto(eventos = []) {
  const g = gastosDe(eventos).filter(x => !x.cancelado && !x._deNomina);
  return g.length ? g[g.length - 1] : null;
}
export function categoriasDeGasto(eventos = []) {
  const fuera = new Set(categoriasQuitadas(eventos).map(c => sinAcentos(c).toLowerCase())), dentro = (c) => !fuera.has(sinAcentos(c).toLowerCase());
  const n = new Map(); for (const g of gastosDe(eventos)) if (!g.cancelado && !g._deNomina) n.set(g.categoria, (n.get(g.categoria) || 0) + 1);   // la nómina se paga en su pestaña, no como gasto suelto
  const usadas = [...n.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  return [...usadas, ...CATEGORIAS_DE_GASTO.filter(c => !usadas.some(u => sinAcentos(u) === sinAcentos(c)))].filter(dentro);
}
export function resumenDeGastos(eventos = [], desde, hasta = desde) {
  const g = gastosDe(eventos, { desde, hasta }).filter(x => !x.cancelado), por = new Map();
  for (const x of g) { const c = por.get(x.categoria) || { categoria: x.categoria, movimientos: 0, total: 0, deCaja: 0 }; c.movimientos++; c.total = sumarDinero(c.total, x.monto); if (x.origen === "caja" && x.pagado) c.deCaja = sumarDinero(c.deCaja, x.monto); por.set(x.categoria, c); }
  const filas = [...por.values()].sort((a, b) => b.total - a.total);
  return { movimientos: g.length, total: filas.reduce((s, c) => sumarDinero(s, c.total), 0), deCaja: filas.reduce((s, c) => sumarDinero(s, c.deCaja), 0), pendiente: g.filter(x => !x.pagado).reduce((s, x) => sumarDinero(s, x.monto), 0), porCategoria: filas };
}

// ── La caja del día ─────────────────────────────────────────────────────────
export function retirar({ monto, destino, nota = "", quien, cuando, fecha, azar }) {
  const m = numero(monto);
  if (!(m > 0)) return { ok: false, dice: "Falta cuánto salió de la caja." };
  if (!DESTINOS_DE_RETIRO[destino]) return { ok: false, dice: "Falta a dónde fue ese efectivo." };
  if (destino === "otro" && limpio(nota).length < 3) return { ok: false, dice: "Falta decir a dónde fue." };
  return { ok: true, evento: nuevoEvento({ tipo: T_RETIRO, cuando, fecha, quien, azar, datos: { monto: centavos(m), destino, nota: limpio(nota) } }) };
}
export function ponerFondo({ monto, motivo = "", quien, cuando, fecha, azar }) {
  const m = numero(monto);
  if (!(m >= 0) || String(monto ?? "").trim() === "") return { ok: false, dice: "Falta con cuánto efectivo empieza la caja." };
  return { ok: true, evento: nuevoEvento({ tipo: T_FONDO, cuando, fecha, quien, azar, datos: { monto: centavos(m), fecha, motivo: limpio(motivo) } }) };
}
const cierresDe = (eventos) => deTipo(eventos, T_CIERRE).sort((a, b) => a.datos.fecha.localeCompare(b.datos.fecha) || porCuando(a, b));
export const cierresGuardados = (eventos = []) => cierresDe(eventos).map(e => ({ id: e.id, quien: e.quien?.nombre || "", cuando: e.cuando, ...e.datos })).reverse();

// Con cuánto empieza un día: un fondo dicho ESE día manda; si no, lo contado en el último cierre anterior; si no hay
// ninguno, no se sabe (no es cero).
export function fondoDe(eventos = [], fecha) {
  const dicho = deTipo(eventos, T_FONDO).filter(e => e.datos.fecha === fecha).pop();
  if (dicho) return { monto: centavos(dicho.datos.monto), de: "dicho", fecha };
  const antes = cierresDe(eventos).filter(e => e.datos.fecha < fecha).pop();
  if (antes) return { monto: centavos(antes.datos.contado), de: "cierre", fecha: antes.datos.fecha };
  return { monto: null, de: "", fecha: "" };
}
// La cuenta del día. Todo sale de los hechos; lo cancelado no cuenta.
export function cajaDelDia(eventos = [], fecha) {
  const v = resumenDeVentas(eventos, fecha), fondo = fondoDe(eventos, fecha);
  const cobros = cobrosDe(eventos, { desde: fecha, hasta: fecha }).filter(c => !c.cancelado);
  const suma = (l) => l.reduce((s, x) => sumarDinero(s, x.monto), 0);
  const cobrosEfectivo = suma(cobros.filter(c => c.medio === "efectivo")), cobrosTransferencia = suma(cobros.filter(c => c.medio === "transferencia"));
  const gastos = gastosDe(eventos, { desde: fecha, hasta: fecha }).filter(g => !g.cancelado);
  const gastosDeCaja = suma(gastos.filter(g => g.origen === "caja" && g.pagado));
  const retiros = deTipo(eventos, T_RETIRO).filter(e => e.fecha === fecha).map(e => ({ id: e.id, quien: e.quien?.nombre || "", ...e.datos }));
  const compras = comprasDe(eventos, { desde: fecha, hasta: fecha }).filter(c => !c.cancelada);
  const comprasDeCaja = compras.filter(c => c.pago === "caja").reduce((t, c) => sumarDinero(t, c.total), 0);
  const pagosAProveedores = pagosAProveedoresDe(eventos, { desde: fecha, hasta: fecha }).filter(x => !x.cancelado);
  const pagosDeCaja = suma(pagosAProveedores.filter(x => x.medio === "caja"));
  const entradas = sumarDinero(v.porForma.efectivo, cobrosEfectivo), salidas = sumarDinero(gastosDeCaja, suma(retiros), comprasDeCaja, pagosDeCaja);
  const cierre = cierresDe(eventos).filter(e => e.datos.fecha === fecha).pop() || null;
  return {
    fecha, fondo, ventas: v, ventasEfectivo: v.porForma.efectivo, ventasTransferencia: v.porForma.transferencia, ventasCredito: sumarDinero(v.porForma.credito, v.porForma.pendiente),
    cobrosEfectivo, cobrosTransferencia, cobros, gastos, gastosDeCaja, gastosTotal: suma(gastos), retiros, retirado: suma(retiros),
    compras, comprasDeCaja, compradoTotal: compras.reduce((t, c) => sumarDinero(t, c.total), 0), pagosAProveedores, pagosDeCaja,
    // Lo que cayó a la cuenta de la familia sin pasar por la caja.
    transferencias: sumarDinero(v.porForma.transferencia, cobrosTransferencia),
    esperado: fondo.monto == null ? null : sumarDinero(fondo.monto, entradas, -salidas), movimiento: sumarDinero(entradas, -salidas),
    cierre: cierre && { id: cierre.id, quien: cierre.quien?.nombre || "", cuando: cierre.cuando, ...cierre.datos },
  };
}
// EL REPORTE DEL DÍA, en texto, para mandarlo al grupo o imprimirlo (el programa anterior sacaba un PDF del día).
// Es la misma cuenta de la Caja, dicha en renglones: no calcula nada nuevo.
export function reporteDelDia(eventos = [], fecha, { negocio = "", dinero = (n) => `$${Number(n).toFixed(2)}`, dia = (f) => f } = {}) {
  const k = cajaDelDia(eventos, fecha), v = k.ventas, l = [];
  if (negocio) l.push(negocio);
  l.push(`REPORTE DEL DÍA · ${dia(fecha)}`, "");
  l.push(`Vendido: ${dinero(v.total)} en ${v.tickets} ${v.tickets === 1 ? "ticket" : "tickets"} (${v.kilos} kg)`);
  for (const [f, lb] of Object.entries(FORMAS_DE_PAGO)) if (v.porForma[f]) l.push(`  ${lb}: ${dinero(v.porForma[f])}`);
  l.push(`  Producto del rancho: ${dinero(v.porClase.rancho)} · de terceros: ${dinero(v.porClase.terceros)}`);
  if (v.canceladas) l.push(`  Canceladas: ${v.canceladas}`);
  if (k.cobrosEfectivo || k.cobrosTransferencia) l.push("", `Cobrado de notas anteriores: ${dinero(sumarDinero(k.cobrosEfectivo, k.cobrosTransferencia))} (efectivo ${dinero(k.cobrosEfectivo)}, transferencia ${dinero(k.cobrosTransferencia)})`);
  if (k.gastos.length) { l.push("", `Gastos: ${dinero(k.gastosTotal)} (de la caja ${dinero(k.gastosDeCaja)})`); const c = new Map(); for (const g of k.gastos) c.set(g.categoria, sumarDinero(c.get(g.categoria) || 0, g.monto)); for (const [cat, t] of c) l.push(`  ${cat}: ${dinero(t)}`); }
  if (k.compras.length) l.push("", `Compras: ${dinero(k.compradoTotal)} (de la caja ${dinero(k.comprasDeCaja)})`);
  if (k.pagosDeCaja) l.push(`Pagado a proveedores con la caja: ${dinero(k.pagosDeCaja)}`);
  if (k.retirado) l.push(`Efectivo que salió de la caja: ${dinero(k.retirado)}`);
  if (k.transferencias) l.push("", `Transferencias que cayeron a la cuenta: ${dinero(k.transferencias)}`);
  l.push("");
  if (k.esperado == null) l.push("Caja: falta decir con cuánto empezó.");
  else if (k.cierre) l.push(`Caja: se esperaban ${dinero(k.cierre.esperado)}, se contaron ${dinero(k.cierre.contado)}${Math.abs(k.cierre.diferencia) > 0.004 ? `, diferencia ${dinero(k.cierre.diferencia)}${k.cierre.comentario ? ` (${k.cierre.comentario})` : ""}` : ", sin diferencia"}. Cerró ${k.cierre.quien}.`);
  else l.push(`Caja: se esperan ${dinero(k.esperado)} en efectivo (todavía sin cerrar).`);
  const porCobrar = ventasPorCobrar(eventos, fecha); if (porCobrar.length) l.push(`Por cobrar en total: ${dinero(porCobrar.reduce((t, x) => sumarDinero(t, x.falta), 0))} en ${porCobrar.length} ${porCobrar.length === 1 ? "nota" : "notas"}.`);
  return l;
}
// Cerrar el día: se cuenta el efectivo y queda la foto. Una diferencia pide su comentario. Cerrar otra vez el mismo
// día es otra versión (la anterior se queda); lo que llegue después se ve comparando contra la cuenta de hoy.
export function cerrarCaja({ eventos = [], contado, comentario = "", quien, cuando, fecha, azar }) {
  const c = cajaDelDia(eventos, fecha);
  if (c.fondo.monto == null) return { ok: false, dice: "Falta decir con cuánto efectivo empezó la caja (sólo se pide la primera vez)." };
  const n = numero(contado);
  if (!(n >= 0) || String(contado ?? "").trim() === "") return { ok: false, dice: "Falta el efectivo contado." };
  const diferencia = sumarDinero(n, -c.esperado);
  if (Math.abs(diferencia) > 0.004 && limpio(comentario).length < 3) return { ok: false, dice: `Hay una diferencia de ${fmt(diferencia)}: escribe en el comentario qué pasó (o que no se sabe).` };
  const version = cierresDe(eventos).filter(e => e.datos.fecha === fecha).length + 1;
  return { ok: true, evento: nuevoEvento({ tipo: T_CIERRE, cuando, fecha, quien, azar, datos: {
    fecha, version, fondo: c.fondo.monto, esperado: c.esperado, contado: centavos(n), diferencia, comentario: limpio(comentario),
    ventasEfectivo: c.ventasEfectivo, ventasTransferencia: c.ventasTransferencia, ventasCredito: c.ventasCredito, cobrosEfectivo: c.cobrosEfectivo, cobrosTransferencia: c.cobrosTransferencia,
    gastosDeCaja: c.gastosDeCaja, gastosTotal: c.gastosTotal, retirado: c.retirado, comprasDeCaja: c.comprasDeCaja, pagosDeCaja: c.pagosDeCaja, tickets: c.ventas.tickets, vendido: c.ventas.total } }) };
}
// Lo que cambió después de cerrar: la cuenta de hoy contra la foto.
export function diferenciaContraElCierre(eventos = [], fecha) {
  const c = cajaDelDia(eventos, fecha);
  if (!c.cierre || c.esperado == null) return null;
  const d = sumarDinero(c.esperado, -c.cierre.esperado);
  return Math.abs(d) > 0.004 ? { antes: c.cierre.esperado, ahora: c.esperado, diferencia: d } : null;
}

// ═════════════════════════════════════════════════════════════════
//  Etapa 3 (14 dic): PROVEEDORES, COMPRAS, LO QUE LLEGA DEL RANCHO Y LAS EXISTENCIAS
//
//    bod_proveedor        a quién le compra la bodega. SÓLO terceros: el rancho no es un proveedor (su mercancía está
//                         en consignación y su cuenta va aparte, en la etapa que sigue).
//    bod_compra           una compra a un tercero: renglones en kilos con su precio, y cómo se pagó (con efectivo de la
//                         caja, por transferencia o a crédito). UN solo lugar: mete los kilos y, si fue a crédito, la deuda.
//    bod_pago_proveedor   un abono a lo que se le debe a un proveedor. No pasa de lo que se debe.
//    bod_entrada          lo que llega DEL RANCHO, en consignación: kilos de un producto del rancho. No lleva precio:
//                         no es una compra. Su costo (producción + flete) llega con la cuenta rancho–bodega.
//    bod_ajuste           una merma, una devolución o un faltante, SIEMPRE con causa ("no se sabe" es una causa).
//    bod_conteo           lo contado: "a esta hora había TANTO". Es absoluto: dos conteos iguales no ajustan dos veces.
//  La existencia se CALCULA recorriendo los hechos en el orden en que pasaron; nadie la escribe. Puede quedar en
//  negativo, y se dice: vender no se bloquea.
// ═════════════════════════════════════════════════════════════════
export const PAGOS_DE_COMPRA = { caja: "Con efectivo de la caja", transferencia: "Por transferencia", credito: "A crédito (se le queda debiendo)" };
export const MEDIOS_DE_PAGO_A_PROVEEDOR = { caja: "Con efectivo de la caja", transferencia: "Por transferencia" };
// Cada causa dice hacia dónde mueve los kilos. `libre` deja escoger (un ajuste que no es ninguna de las otras).
export const CAUSAS_DE_AJUSTE = {
  merma: { nombre: "Merma (se echó a perder, se secó)", signo: -1 },
  devolucion_cliente: { nombre: "Lo regresó un cliente", signo: 1 },
  devolucion_proveedor: { nombre: "Se le regresó al proveedor", signo: -1 },
  regreso_al_rancho: { nombre: "Se regresó al rancho", signo: -1 },
  no_se_sabe: { nombre: "Falta y no se sabe por qué", signo: -1 },
  otro: { nombre: "Otra cosa", signo: 0 },
};
const kilosDe = (v) => { const k = numero(v); return Number.isFinite(k) ? Math.round(k * 1000) / 1000 : NaN; };

// ── Proveedores ─────────────────────────────────────────────────────────────
export function proveedoresDeBodega(eventos = []) {
  const m = new Map();
  for (const e of deTipo(eventos, T_PROVEEDOR)) m.set(e.datos.proveedorId, { id: e.datos.proveedorId, nombre: e.datos.nombre, telefono: e.datos.telefono || "", nota: e.datos.nota || "", activo: e.datos.activo !== false, _evento: e.id });
  return [...m.values()].sort((a, b) => sinAcentos(a.nombre).localeCompare(sinAcentos(b.nombre)));
}
export function guardarProveedor({ eventos = [], proveedorId = "", nombre, telefono = "", nota = "", activo = true, quien, cuando, fecha, azar }) {
  const n = limpio(nombre);
  if (n.length < 2) return { ok: false, dice: "Falta el nombre del proveedor." };
  const lista = proveedoresDeBodega(eventos), actual = proveedorId ? lista.find(p => p.id === proveedorId) : null;
  if (proveedorId && !actual) return { ok: false, dice: "Ese proveedor ya no está." };
  const otro = lista.find(p => p.id !== proveedorId && p.activo && sinAcentos(p.nombre) === sinAcentos(n));
  if (otro && activo !== false) return { ok: false, dice: `Ya hay un proveedor que se llama ${otro.nombre}.` };
  const datos = { proveedorId: proveedorId || idNuevo("bv", cuando, azar), nombre: n, telefono: limpio(telefono), nota: limpio(nota), activo: activo !== false };
  if (actual && actual.nombre === datos.nombre && actual.telefono === datos.telefono && actual.nota === datos.nota && actual.activo === datos.activo) return { ok: false, dice: "No cambió nada." };
  return { ok: true, evento: nuevoEvento({ tipo: T_PROVEEDOR, cuando, fecha, quien, azar, datos }) };
}

// ── Compras ─────────────────────────────────────────────────────────────────
// Lo del rancho no se compra: llega en consignación (recibirDelRancho). Por eso aquí sólo entran productos de terceros.
export function registrarCompra({ eventos = [], proveedorId, renglones = [], pago, comprobante = "", nota = "", quien, cuando, fecha, azar }) {
  if (!esFecha(fecha)) return { ok: false, dice: "Falta el día de la compra." };
  const proveedor = proveedoresDeBodega(eventos).find(p => p.id === proveedorId);
  if (!proveedor) return { ok: false, dice: "Falta decir a qué proveedor se le compró." };
  if (!renglones.length) return { ok: false, dice: "Falta agregar lo que se compró." };
  if (!PAGOS_DE_COMPRA[pago]) return { ok: false, dice: "Falta cómo se pagó la compra." };
  const cat = catalogoDeBodega(eventos), hechos = [];
  for (const r of renglones) {
    const producto = cat.find(p => p.id === r.productoId);
    if (!producto) return { ok: false, dice: "Uno de los productos ya no está en el catálogo." };
    if (producto.clase !== "terceros") return { ok: false, dice: `${producto.nombre} es del rancho: no se compra, se recibe en consignación (Existencias → Llegó del rancho).` };
    const k = kilosDe(r.kilos), precio = numero(r.precio);
    if (!(k > 0)) return { ok: false, dice: `Faltan los kilos de ${producto.nombre}.` };
    if (!(precio > 0)) return { ok: false, dice: `Falta a cuánto se compró el kilo de ${producto.nombre}.` };
    hechos.push({ productoId: producto.id, nombre: producto.nombre, kilos: k, precio: centavos(precio), importe: multiplicarDinero(centavos(precio), k) });
  }
  const total = hechos.reduce((t, x) => sumarDinero(t, x.importe), 0);
  return { ok: true, evento: nuevoEvento({ tipo: T_COMPRA, cuando, fecha, quien, azar, datos: {
    proveedorId: proveedor.id, proveedor: proveedor.nombre, renglones: hechos, total, kilos: Math.round(hechos.reduce((t, x) => t + x.kilos, 0) * 1000) / 1000, pago, nota: limpio(nota), ...(comprobante ? { comprobante } : {}) } }) };
}
export function comprasDe(eventos = [], { desde, hasta } = {}) {
  return sinRepetir(eventos).filter(e => e.tipo === T_COMPRA && (!desde || e.fecha >= desde) && (!hasta || e.fecha <= hasta)).sort(porCuando)
    .map(e => ({ id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelada: !estaVigente(e), motivo: e.cancelado?.motivo || "", ...e.datos, _evento: e }));
}
// EL RECIBO DE UNA COMPRA (15 dic; el programa anterior lo imprimía y la bodega lo engrapa a la nota del proveedor):
// proveedor, lo comprado con kilos, costo y total, y cuánto había de cada cosa ANTES y DESPUÉS de esa entrada. Las
// existencias salen de recorrer lo anotado hasta ese momento; si antes no se había contado, lo dice.
export function reciboDeCompra(compra, { eventos = [], negocio = "", direccion = "", dinero = (n) => `$${Number(n).toFixed(2)}`, dia = (f) => f, hora = "" } = {}) {
  const antes = (eventos || []).filter(e => e.id !== compra.id && String(e.cuando) <= String(compra.cuando)), hay = new Map(existenciasDeBodega(antes).map(x => [x.productoId, x]));
  const r3 = (n) => Math.round(n * 1000) / 1000, l = [];
  if (negocio) l.push(negocio);
  if (direccion) l.push(direccion);
  l.push("", "RECIBO DE COMPRA / ENTRADA", `Folio: ${String(compra.id).slice(-7).toUpperCase()}`, `${dia(compra.fecha)}${hora ? ` · ${hora}` : ""}`, "");
  l.push(`Proveedor: ${compra.proveedor}`, `Productos: ${compra.renglones.length}`, `Pago: ${PAGOS_DE_COMPRA[compra.pago] || compra.pago}`, "");
  for (const r of compra.renglones) l.push(r.nombre, `  ${r.kilos} kg x ${dinero(r.precio)} = ${dinero(r.importe)}`);
  l.push("", `IMPORTE ${dinero(compra.total)}`, "", "EXISTENCIAS");
  const yaSumado = new Map();
  for (const r of compra.renglones) { const h = hay.get(r.productoId), previo = yaSumado.get(r.productoId) || 0;
    yaSumado.set(r.productoId, previo + r.kilos);
    l.push(`${r.nombre}:`, h && h.seSabe ? `  ${r3(h.kilos + previo)} kg -> ${r3(h.kilos + previo + r.kilos)} kg` : `  +${r.kilos} kg (falta contar lo que había)`); }
  if (compra.nota) l.push("", `Nota: ${compra.nota}`);
  if (compra.cancelada) l.push("", `CANCELADA: ${compra.motivo}`);
  l.push("", `Registró: ${compra.quien}`, "Recibo interno de inventario.");
  return l;
}
export function pagosAProveedoresDe(eventos = [], { desde, hasta } = {}) {
  return sinRepetir(eventos).filter(e => e.tipo === T_PAGO_PROVEEDOR && (!desde || e.fecha >= desde) && (!hasta || e.fecha <= hasta)).sort(porCuando)
    .map(e => ({ id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelado: !estaVigente(e), motivo: e.cancelado?.motivo || "", ...e.datos, _evento: e }));
}
// Lo que se le debía a cada proveedor al pasar del programa anterior: SÓLO lo del último paso. Un proveedor que venía
// en uno anterior y ya no viene, se le pagó allá (Luis, 20 dic: seguía saliendo uno que ya no se debía).
const saldosAlCorte = (eventos) => {
  const l = deTipo(eventos, T_SALDO_PROVEEDOR), foto = ultimaFotoDeAntes(eventos, "proveedores");
  const ultimo = [foto?.corte || "", ...l.map(e => String(e.datos.corte || ""))].reduce((a, b) => (b > a ? b : a), "");
  const m = new Map(); for (const e of l) if (String(e.datos.corte || "") === ultimo) m.set(e.datos.proveedorId, e); return m;
};
// Lo que se le debe a cada proveedor: lo que ya se le debía al corte + lo comprado a crédito − lo abonado. Sólo terceros.
export function saldosDeProveedores(eventos = [], hoy = "") {
  const m = new Map(), de = (id, nombre) => { if (!m.has(id)) m.set(id, { proveedorId: id, proveedor: nombre, comprado: 0, pagado: 0, debe: 0, compras: 0, desde: "" }); return m.get(id); };
  // Lo que ya se le debía el día del corte (del programa anterior): vale el último dicho por proveedor.
  for (const [id, e] of saldosAlCorte(eventos)) { const x = de(id, e.datos.proveedor); x.comprado = sumarDinero(x.comprado, e.datos.debe); x.alCorte = e.datos.debe; x.corte = e.datos.corte; if (!x.desde || e.datos.corte < x.desde) x.desde = e.datos.corte; }
  for (const c of comprasDe(eventos)) if (!c.cancelada && c.pago === "credito") { const x = de(c.proveedorId, c.proveedor); x.comprado = sumarDinero(x.comprado, c.total); x.compras++; if (!x.desde || c.fecha < x.desde) x.desde = c.fecha; }
  for (const p of pagosAProveedoresDe(eventos)) if (!p.cancelado) { const x = de(p.proveedorId, p.proveedor); x.pagado = sumarDinero(x.pagado, p.monto); }
  const nombres = new Map(proveedoresDeBodega(eventos).map(p => [p.id, p.nombre]));
  return [...m.values()].map(x => ({ ...x, proveedor: nombres.get(x.proveedorId) || x.proveedor, debe: sumarDinero(x.comprado, -x.pagado), dias: hoy && x.desde ? Math.round((new Date(hoy) - new Date(x.desde)) / 864e5) : null }))
    .filter(x => Math.abs(x.debe) > 0.004).sort((a, b) => b.debe - a.debe);
}
export const saldoDeProveedor = (eventos, proveedorId) => saldosDeProveedores(eventos).find(x => x.proveedorId === proveedorId)?.debe || 0;
export function pagarAProveedor({ eventos = [], proveedorId, monto, medio, nota = "", quien, cuando, fecha, azar }) {
  const proveedor = proveedoresDeBodega(eventos).find(p => p.id === proveedorId);
  if (!proveedor) return { ok: false, dice: "Falta decir a qué proveedor." };
  const m = numero(monto);
  if (!(m > 0)) return { ok: false, dice: "Falta cuánto se le paga." };
  if (!MEDIOS_DE_PAGO_A_PROVEEDOR[medio]) return { ok: false, dice: "Falta con qué se le paga." };
  const debe = saldoDeProveedor(eventos, proveedorId);
  if (!(debe > 0)) return { ok: false, dice: `A ${proveedor.nombre} no se le debe nada.` };
  if (m > debe + 0.004) return { ok: false, dice: `Es más de lo que se le debe: son ${fmt(debe)}.` };
  return { ok: true, evento: nuevoEvento({ tipo: T_PAGO_PROVEEDOR, cuando, fecha, quien, azar, datos: { proveedorId, proveedor: proveedor.nombre, monto: centavos(m), medio, nota: limpio(nota), quedaDebiendo: sumarDinero(debe, -m) } }) };
}
// A cuánto se le ha comprado un producto, compra por compra (el histórico de compra).
export function historialDeCompra(eventos = [], productoId) {
  return comprasDe(eventos).filter(c => !c.cancelada).flatMap(c => c.renglones.filter(r => r.productoId === productoId).map(r => ({ fecha: c.fecha, proveedor: c.proveedor, kilos: r.kilos, precio: r.precio }))).reverse();
}

// ── Lo que llega del rancho, ajustes y conteo ───────────────────────────────
export function recibirDelRancho({ eventos = [], productoId, kilos, cajas = "", origen = "", nota = "", quien, cuando, fecha, azar }) {
  const producto = catalogoDeBodega(eventos).find(p => p.id === productoId);
  if (!producto) return { ok: false, dice: "Falta decir qué producto llegó." };
  if (producto.clase !== "rancho") return { ok: false, dice: `${producto.nombre} es de terceros: entra con su compra (Compras), no como llegada del rancho.` };
  const k = kilosDe(kilos);
  if (!(k > 0)) return { ok: false, dice: "Faltan los kilos que llegaron." };
  const c = cajas === "" || cajas == null ? null : numero(cajas);
  return { ok: true, evento: nuevoEvento({ tipo: T_ENTRADA, cuando, fecha, quien, azar, datos: { productoId, nombre: producto.nombre, kilos: k, ...(c > 0 ? { cajas: Math.round(c) } : {}), origen: limpio(origen), nota: limpio(nota) } }) };
}
export function ajustarExistencia({ eventos = [], productoId, kilos, causa, sube = null, nota = "", quien, cuando, fecha, azar }) {
  const producto = catalogoDeBodega(eventos).find(p => p.id === productoId);
  if (!producto) return { ok: false, dice: "Falta decir de qué producto." };
  const c = CAUSAS_DE_AJUSTE[causa];
  if (!c) return { ok: false, dice: "Falta la causa. Si no se sabe, escoge 'Falta y no se sabe por qué'." };
  const k = kilosDe(kilos);
  if (!(k > 0)) return { ok: false, dice: "Faltan los kilos." };
  if (causa === "otro" && limpio(nota).length < 3) return { ok: false, dice: "Falta escribir qué pasó." };
  if (causa === "otro" && sube == null) return { ok: false, dice: "Falta decir si eso sube o baja lo que hay." };
  const signo = c.signo || (sube ? 1 : -1);
  return { ok: true, evento: nuevoEvento({ tipo: T_AJUSTE, cuando, fecha, quien, azar, datos: { productoId, nombre: producto.nombre, kilos: Math.round(signo * k * 1000) / 1000, causa, nota: limpio(nota) } }) };
}
export function contarExistencia({ eventos = [], productoId, kilos, nota = "", quien, cuando, fecha, azar }) {
  const producto = catalogoDeBodega(eventos).find(p => p.id === productoId);
  if (!producto) return { ok: false, dice: "Falta decir qué producto se contó." };
  if (String(kilos ?? "").trim() === "") return { ok: false, dice: "Falta lo que se contó (si no hay nada, escribe 0)." };
  const k = kilosDe(kilos);
  if (!(k >= 0)) return { ok: false, dice: "Lo contado no puede ser menos que cero." };
  return { ok: true, evento: nuevoEvento({ tipo: T_CONTEO, cuando, fecha, quien, azar, datos: { productoId, nombre: producto.nombre, kilos: k, nota: limpio(nota) } }) };
}

// ── Las existencias ─────────────────────────────────────────────────────────
// Se recorren los hechos de cada producto en el orden en que pasaron. Un conteo pone el número (y deja dicho cuánto
// difería); lo demás suma o resta. El costo de lo comprado es el promedio de lo que había y lo que entra.
// Los movimientos de cada producto, en el orden en que pasaron. De aquí salen la existencia y el costo de cada momento.
function movimientosPorProducto(eventos) {
  const m = new Map();
  const de = (id) => { if (!m.has(id)) m.set(id, { movs: [] }); return m.get(id); };
  for (const e of vigentes(eventos)) {
    if (e.tipo === T_VENTA) for (const r of e.datos.renglones || []) de(r.productoId).movs.push({ e, clase: "venta", kilos: -r.kilos });
    else if (e.tipo === T_COMPRA) for (const r of e.datos.renglones || []) de(r.productoId).movs.push({ e, clase: "compra", kilos: r.kilos, precio: r.precio });
    else if (e.tipo === T_ENTRADA) de(e.datos.productoId).movs.push({ e, clase: "entrada", kilos: e.datos.kilos });
    else if (e.tipo === T_AJUSTE) de(e.datos.productoId).movs.push({ e, clase: "ajuste", kilos: e.datos.kilos });
    else if (e.tipo === T_CONTEO) de(e.datos.productoId).movs.push({ e, clase: "conteo", kilos: e.datos.kilos });
  }
  for (const x of m.values()) x.movs.sort((a, b) => porCuando(a.e, b.e));
  return m;
}
// LO QUE COSTABA CADA COSA EL DÍA EN QUE SALIÓ. De lo de terceros, el costo promedio que llevaba el producto justo antes
// de cada venta o merma (llave `<evento>|<producto>`). Una compra posterior no lo cambia: sale de recorrer los
// movimientos en su orden. Sin ninguna compra antes, no se sabe (no está en el mapa): no es cero.
export function costosAlSalir(eventos = []) {
  const cat = catalogoDeBodega(eventos), clase = new Map(cat.map(p => [p.id, p.clase])), arranque = new Map(cat.map(p => [p.id, p.costoInicial])), sale = new Map();
  for (const [id, { movs }] of movimientosPorProducto(eventos)) {
    if (clase.get(id) !== "terceros") continue;
    let kilos = 0, costo = arranque.get(id) ?? null;
    for (const x of movs) {
      if (x.clase === "conteo") { kilos = x.kilos; continue; }
      if (x.clase === "compra") { const antes = Math.max(kilos, 0); costo = costo == null || antes <= 0 ? x.precio : centavos((antes * costo + x.kilos * x.precio) / (antes + x.kilos)); }
      else if ((x.clase === "venta" || x.clase === "ajuste") && costo != null) sale.set(`${x.e.id}|${id}`, costo);
      kilos += x.kilos;
    }
  }
  return sale;
}
export function existenciasDeBodega(eventos = [], hoy = "") {
  const cat = catalogoDeBodega(eventos), m = movimientosPorProducto(eventos);
  const r3 = (n) => Math.round(n * 1000) / 1000, hace28 = hoy ? sumarDias(hoy, -27) : "";
  return cat.map(p => {
    const movs = m.get(p.id)?.movs || [];
    let kilos = 0, costo = p.clase === "terceros" ? p.costoInicial ?? null : null, entro = 0, vendido = 0, ajustado = 0, vendido28 = 0, ultimaVenta = "", ultimoConteo = null, primera = "";
    for (const x of movs) {
      if (!primera) primera = x.e.fecha;
      if (x.clase === "conteo") { ultimoConteo = { fecha: x.e.fecha, contado: x.kilos, habia: r3(kilos), diferencia: r3(x.kilos - kilos), quien: x.e.quien?.nombre || "" }; kilos = x.kilos; continue; }
      if (x.clase === "compra") { const antes = Math.max(kilos, 0); costo = costo == null || antes <= 0 ? x.precio : centavos((antes * costo + x.kilos * x.precio) / (antes + x.kilos)); entro += x.kilos; }
      else if (x.clase === "entrada") entro += x.kilos;
      else if (x.clase === "venta") { vendido += -x.kilos; if (hace28 && x.e.fecha >= hace28 && x.e.fecha <= hoy) vendido28 += -x.kilos; if (x.e.fecha > ultimaVenta) ultimaVenta = x.e.fecha; }
      else ajustado += x.kilos;
      kilos += x.kilos;
    }
    // Lo que se vende por semana sale de los últimos 28 días (o de los que lleve, si lleva menos; mínimo una semana).
    const dias = hoy && primera ? Math.min(28, Math.max(7, Math.round((new Date(hoy) - new Date(primera)) / 864e5) + 1)) : 28;
    const porSemana = vendido28 > 0 ? r3(vendido28 / (dias / 7)) : 0;
    const alcanza = porSemana > 0 ? Math.round((Math.max(kilos, 0) / porSemana) * 10) / 10 : null;
    // "Sin registro" no es cero: de un producto al que nunca le entró nada ni se contó no se sabe cuánto hay.
    const seSabe = movs.some(x => x.clase !== "venta");
    return { productoId: p.id, nombre: p.nombre, categoria: p.categoria, clase: p.clase, activo: p.activo, seSabe, kilos: r3(kilos), negativo: kilos < -0.0005, entro: r3(entro), vendido: r3(vendido), ajustado: r3(ajustado),
      costo: p.clase === "terceros" ? costo : null, costoDeArranque: p.clase === "terceros" && costo != null && !movs.some(x => x.clase === "compra"), porSemana, semanasQueAlcanza: seSabe ? alcanza : null, seAcaba: seSabe && alcanza != null && alcanza < 1,
      ultimaVenta, diasSinVender: hoy && ultimaVenta ? Math.round((new Date(hoy) - new Date(ultimaVenta)) / 864e5) : null, ultimoConteo, movimientos: movs.length };
  });
}
export const existenciaDe = (eventos, productoId, hoy = "") => existenciasDeBodega(eventos, hoy).find(x => x.productoId === productoId) || null;
// Lo último que se movió de un producto, para verlo en su ficha.
export function movimientosDe(eventos = [], productoId, cuantos = 30) {
  const l = [];
  for (const e of sinRepetir(eventos)) {
    const vivo = estaVigente(e), base = { id: e.id, fecha: e.fecha, cuando: e.cuando, quien: e.quien?.nombre || "", cancelado: !vivo, _evento: e };
    if (e.tipo === T_VENTA) for (const r of e.datos.renglones || []) { if (r.productoId === productoId) l.push({ ...base, clase: "venta", kilos: -r.kilos, dice: `Venta ${e.datos.folio} · ${e.datos.cliente}` }); }
    else if (e.tipo === T_COMPRA) for (const r of e.datos.renglones || []) { if (r.productoId === productoId) l.push({ ...base, clase: "compra", kilos: r.kilos, dice: `Compra a ${e.datos.proveedor} a ${fmt(r.precio)} el kilo` }); }
    else if (e.datos?.productoId !== productoId) continue;
    else if (e.tipo === T_ENTRADA) l.push({ ...base, clase: "entrada", kilos: e.datos.kilos, dice: `Llegó del rancho${e.datos.origen ? ` (${e.datos.origen})` : ""}` });
    else if (e.tipo === T_AJUSTE) l.push({ ...base, clase: "ajuste", kilos: e.datos.kilos, dice: `${CAUSAS_DE_AJUSTE[e.datos.causa]?.nombre || "Ajuste"}${e.datos.nota ? `: ${e.datos.nota}` : ""}` });
    else if (e.tipo === T_CONTEO) l.push({ ...base, clase: "conteo", kilos: e.datos.kilos, dice: "Se contó" });
  }
  return l.sort((a, b) => porCuando(b._evento, a._evento)).slice(0, cuantos);
}
// Cuánto deja un producto de terceros: su precio del día contra lo que costó en promedio. De lo del rancho todavía no
// se sabe (su costo llega con la cuenta rancho–bodega): no se dice un margen inventado.
export function margenDe(eventos = [], productoId, fecha) {
  const x = existenciaDe(eventos, productoId, fecha), dia = precioEn(eventos, productoId, fecha).precio;
  if (!x || x.clase !== "terceros" || x.costo == null || dia == null) return null;
  return { costo: x.costo, precio: dia, porKilo: sumarDinero(dia, -x.costo), abajoDelCosto: dia < x.costo };
}
