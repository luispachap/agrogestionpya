// PASAR LOS DATOS DEL PROGRAMA ANTERIOR DE LA BODEGA (Luis, 14 dic: «cambia la regla… no estoy en contra de que haya
// nombres, sólo que no hubiera en el código»). El programa anterior baja un respaldo: UN archivo JSON con todo
// (`data`: products, customers, sales, debtPayments, suppliers, supplierPurchases, supplierPayments, inventoryLots,
// inventoryMovements, expenses…). Aquí se LEE (puro, sin IA, en el aparato) y se PROPONE qué pasar:
//
//   · productos, clientes y proveedores: tal cual, sin los de prueba. Un producto que llegó del rancho Y de terceros
//     se vuelve DOS (en este sistema un producto es de uno o de otro): «X» del rancho y «X (comprado)».
//   · lo que cada cliente ya debía (nota por nota) y lo que se le debía a cada proveedor de terceros: SALDOS con fecha
//     de corte (`bod_nota_anterior`, `bod_saldo_proveedor`). No son ventas ni compras de este sistema.
//   · el precio de hoy de cada producto, como precio del día.
//   · lo vendido de antes, mes por mes y de quién era (del rancho o de terceros: cada venta dice de qué lote salió y
//     cada lote su proveedor): al HISTÓRICO (`bod_historico`), sin nombres. No crea ventas, cobros ni gastos.
//
// Lo comprado a terceros arranca con el costo por kilo que le tenía el programa (`costoInicial` del producto): así,
// después del conteo inicial, su margen no dice «no se sabe» hasta la primera compra. Lo del rancho no lleva costo.
// Reglas: quién es «el rancho» entre los proveedores del programa lo DICE una persona (se propone el que se llama así,
// palabra completa: «RANCHEROS» no es «RANCHO»); las existencias NO se copian (se arrancan con conteo físico); la
// cuenta con el rancho arranca con el saldo del programa (Luis, 14 dic: «deja el saldo del programa»): lo que le
// «compró» menos lo que le «abonó», como `bod_saldo_rancho` (se puede desmarcar para empezar de cero); de los
// usuarios del programa no se lee nada (traen su contraseña cifrada); nada se pasa dos veces (identificadores fijos, y
// lo que ya existe con ese nombre se respeta). Los nombres viven en los DATOS, nunca en este código.
import { nuevoEvento } from "./eventos.js";
import { sumarDinero, fmt, diaDe, fechaDicha } from "./calculos.js";
import { T_PRODUCTO, T_PRECIO, T_CLIENTE, T_PROVEEDOR, T_NOTA_ANTERIOR, T_SALDO_PROVEEDOR, T_HISTORICO, T_SALDO_RANCHO, T_CLIENTE_ANTES, T_DIA_ANTES, T_CORTE_ANTERIOR, CLIENTE_GENERAL,
  catalogoDeBodega, clientesDeBodega, proveedoresDeBodega, precioEn } from "./bodega.js";

const limpio = (s) => String(s ?? "").trim().replace(/\s+/g, " ");
const llave = (s) => limpio(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const pegado = (s) => llave(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const centavos = (n) => Math.round(num(n) * 100) / 100;
const kilos = (n) => Math.round(num(n) * 1000) / 1000;
const dia = (s) => diaDe(s) || "";      // su hora viene en la de Londres: una venta de las 8 de la noche es de ese día, no del siguiente
const suMes = (s) => dia(s).slice(0, 7);
const esLista = (x) => Array.isArray(x);

export const PARTES = { catalogo: "Productos y su precio de hoy", clientes: "Clientes", proveedores: "Proveedores", notas: "Lo que deben los clientes", saldos: "Lo que se debe a proveedores", cuentaRancho: "La cuenta con el rancho, con el saldo del programa", historico: "Lo vendido antes, por mes", historia: "Qué compraba cada cliente (para proponerlo al vender)", dias: "Lo vendido cada día (para el calendario y el pronóstico)" };

export function esRespaldoDelPos(obj) {
  const d = obj && obj.data;
  return !!d && esLista(d.products) && esLista(d.customers) && esLista(d.sales);
}

// El cliente de quien no da su nombre: no se pasa, es el «Cliente general» de aquí.
const esGeneral = (nombre) => /^(publico|cliente)( en)? general$|^general$|^publico$|^mostrador$/.test(llave(nombre));
const esDePrueba = (p) => /^nuevo producto$/.test(llave(p.name)) || !limpio(p.name);
// Se propone como «el rancho» al proveedor que se llama así, palabra completa.
const pareceRancho = (nombre) => /(^|[^a-z])rancho($|[^a-z])/.test(llave(nombre));

// Los nombres que el programa usa como origen de la mercancía (proveedores y lo escrito en cada entrada).
export function origenesDe(obj) {
  const d = obj.data, m = new Map(), de = (n) => { const k = llave(n); if (!k) return null; if (!m.has(k)) m.set(k, { llave: k, nombre: limpio(n), kilos: 0, entradas: 0, propuesto: pareceRancho(n) }); return m.get(k); };
  for (const s of d.suppliers || []) de(s.name);
  for (const l of d.inventoryLots || []) { const x = de(l.provider); if (x) { x.kilos = kilos(x.kilos + num(l.qtyInitial)); x.entradas++; } }
  return [...m.values()].sort((a, b) => b.kilos - a.kilos || a.nombre.localeCompare(b.nombre));
}

// Lee el respaldo. `ranchos`: las llaves de los orígenes que SON el rancho (lo dice la persona); sin decirlo, lo propuesto.
export function leerRespaldo(obj, { ranchos = null } = {}) {
  if (!esRespaldoDelPos(obj)) return { ok: false, dice: "Ese archivo no es un respaldo del programa de la bodega." };
  const d = obj.data, avisos = [];
  const origenes = origenesDe(obj);
  const sonRancho = new Set(ranchos ? ranchos.map(llave) : origenes.filter(o => o.propuesto).map(o => o.llave));
  const esRancho = (n) => sonRancho.has(llave(n));
  const hasta = dia(obj.exportedAt) || (d.sales.map(s => dia(s.createdAt)).sort().pop() || "");

  // De qué origen entró cada artículo (por nombre) y de qué lote salió cada venta.
  const lote = new Map((d.inventoryLots || []).map(l => [l.id, l]));
  const entro = new Map();
  for (const l of d.inventoryLots || []) { const k = llave(l.itemName), x = entro.get(k) || { rancho: 0, terceros: 0 }; x[esRancho(l.provider) ? "rancho" : "terceros"] += num(l.qtyInitial); entro.set(k, x); }

  // Productos. Uno con entradas de los dos lados se vuelve dos. Lo comprado a terceros arranca con el costo que le
  // tenía el programa (su último costo por kilo): vale hasta la primera compra de aquí. Lo del rancho no lleva costo.
  const costoDe = new Map((d.inventoryItems || []).filter(i => num(i.unitCost) > 0).map(i => [llave(i.name), centavos(i.unitCost)]));
  const productos = [], porNombre = new Map();
  for (const p of d.products || []) {
    if (esDePrueba(p)) continue;
    const k = llave(p.name), e = entro.get(k) || { rancho: 0, terceros: 0 };
    const precio = num(p.price) > 0 ? centavos(p.price) : null, base = { categoria: limpio(p.category) === "General" ? "" : limpio(p.category), precio, activo: p.active !== false };
    const clases = e.rancho > 0 && e.terceros > 0 ? ["rancho", "terceros"] : e.rancho > 0 ? ["rancho"] : ["terceros"];
    const suyos = {};
    for (const clase of clases) {
      const nombre = clases.length === 2 && clase === "terceros" ? `${limpio(p.name)} (comprado)` : limpio(p.name);
      // Cómo se vende: «AJO #8» es el calibre #8 de AJO; lo demás va con su nombre. Los dos del mismo calibre (del
      // rancho y comprado) comparten grupo y calibre, y en el ticket los dos dicen el nombre de siempre.
      const cal = limpio(p.name).match(/^(.*\S)\s+(#\s*\d+\S*)$/), venta = { grupo: cal ? cal[1] : limpio(p.name), variante: cal ? cal[2].replace(/\s+/g, "") : "", enTicket: limpio(p.name) };
      const x = { ...base, ...venta, clave: `${pegado(p.name)}${clases.length === 2 ? "-" + clase : ""}`, nombre, clase, kilosEntraron: kilos(e[clase]), sinEntradas: !(e.rancho > 0 || e.terceros > 0), partido: clases.length === 2, costoInicial: clase === "terceros" ? costoDe.get(k) ?? null : null };
      productos.push(x); suyos[clase] = x;
    }
    porNombre.set(k, suyos);
  }

  // Clientes (sin el general ni los archivados).
  const clientes = [], clienteDe = new Map();
  for (const c of d.customers || []) {
    if (esGeneral(c.name) || !limpio(c.name)) continue;
    const x = { clave: pegado(c.name), nombre: limpio(c.name), telefono: limpio(c.phone), activo: c.active !== false && !c.archivedAt };
    if (clienteDe.has(llave(c.name))) continue;
    clienteDe.set(llave(c.name), x); clientes.push(x);
  }

  // Lo que cada cliente ya debe: nota por nota (lo vendido sin pagar menos sus abonos).
  const abonado = new Map();
  for (const a of d.debtPayments || []) if (a.targetSaleId) abonado.set(a.targetSaleId, sumarDinero(abonado.get(a.targetSaleId) || 0, num(a.amount)));
  const notas = [];
  for (const s of d.sales) {
    if (s.collectionStatus === "Pagado") continue;
    const debe = sumarDinero(num(s.total), -(abonado.get(s.id) || 0));
    if (!(debe > 0.004)) continue;
    const nombre = limpio(s.customer?.name);
    if (esGeneral(nombre) || !nombre) { avisos.push(`La nota ${s.folio} del ${fechaDicha(dia(s.createdAt))} está sin pagar y no dice de qué cliente es: no se pasa.`); continue; }
    if (!clienteDe.has(llave(nombre))) { const x = { clave: pegado(nombre), nombre, telefono: limpio(s.customer?.phone), activo: true }; clienteDe.set(llave(nombre), x); clientes.push(x); }
    notas.push({ ventaAnterior: s.id, folio: s.folio, fecha: dia(s.createdAt), clienteClave: clienteDe.get(llave(nombre)).clave, cliente: nombre, total: centavos(s.total), debe });
  }
  notas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.folio - b.folio);

  // Qué compraba cada cliente: cuántas veces, cuándo fue la última, qué productos y a qué precio la última vez. Con
  // eso la pantalla de venta sabe desde el primer día quién es frecuente y qué suele llevar. El cliente general no entra.
  const deCliente = new Map(), dias90 = hasta ? new Date(new Date(`${hasta}T12:00:00Z`).getTime() - 90 * 86400000).toISOString().slice(0, 10) : "";
  for (const s of d.sales) {
    const nombre = limpio(s.customer?.name); if (esGeneral(nombre) || !nombre) continue;
    const c = clienteDe.get(llave(nombre)); if (!c) continue;
    const f = dia(s.createdAt), x = deCliente.get(c.clave) || { clienteClave: c.clave, cliente: c.nombre, tickets: 0, ultimos90: 0, total: 0, primera: f, ultima: f, formas: {}, productos: new Map() };
    x.tickets++; if (f >= dias90) x.ultimos90++; x.total = sumarDinero(x.total, num(s.total));
    if (f < x.primera) x.primera = f; if (f > x.ultima) x.ultima = f;
    const m = llave(s.paymentMethod) || "otro"; x.formas[m] = (x.formas[m] || 0) + 1;
    for (const i of s.items || []) {
      if (i.isReturn || !(num(i.qty) > 0)) continue;
      const n = limpio(i.productSnapshot?.name); if (!n) continue;
      const pr = x.productos.get(llave(n)) || { nombre: n, veces: 0, kilos: 0, precio: null, cuando: "" };
      pr.veces++; pr.kilos = kilos(pr.kilos + num(i.qty));
      if (f >= pr.cuando && num(i.price) > 0) { pr.precio = centavos(i.price); pr.cuando = f; }
      x.productos.set(llave(n), pr);
    }
    deCliente.set(c.clave, x);
  }
  const FORMA = { efectivo: "efectivo", transferencia: "transferencia", credito: "credito", pendiente: "pendiente" };
  const historia = [...deCliente.values()].map(x => ({ ...x, forma: FORMA[Object.entries(x.formas).sort((a, b) => b[1] - a[1])[0]?.[0]] || "", formas: undefined, productos: [...x.productos.values()].sort((a, b) => b.veces - a.veces || b.kilos - a.kilos).slice(0, 8) })).sort((a, b) => b.tickets - a.tickets);

  // Lo vendido cada día y quién compró: con eso el calendario y el pronóstico funcionan desde el primer día. Sólo días
  // completos (el del respaldo puede ir a medias). El cliente general cuenta en la venta, no como cliente.
  const porDia = new Map();
  for (const s of d.sales) {
    const f = dia(s.createdAt); if (!f || (hasta && f >= hasta)) continue;
    const x = porDia.get(f) || { fecha: f, ventas: 0, tickets: 0, clientes: new Set() };
    x.ventas = sumarDinero(x.ventas, num(s.total)); x.tickets++;
    const nombre = limpio(s.customer?.name), c = nombre && !esGeneral(nombre) ? clienteDe.get(llave(nombre)) : null; if (c) x.clientes.add(c.clave);
    porDia.set(f, x);
  }
  const dias = [...porDia.values()].sort((a, b) => a.fecha.localeCompare(b.fecha)).map(x => ({ ...x, clientes: [...x.clientes] }));

  // Proveedores: los de terceros con lo que se les debe; los que son el rancho van a la cuenta con el rancho.
  const comprado = new Map(), pagado = new Map(), porMedio = {};
  for (const c of d.supplierPurchases || []) comprado.set(llave(c.supplierName), sumarDinero(comprado.get(llave(c.supplierName)) || 0, num(c.amount)));
  for (const p of d.supplierPayments || []) {
    pagado.set(llave(p.supplierName), sumarDinero(pagado.get(llave(p.supplierName)) || 0, num(p.amount)));
    if (esRancho(p.supplierName)) { const m = llave(p.paymentMethod) === "transferencia" ? "transferencia" : "efectivo"; porMedio[m] = sumarDinero(porMedio[m] || 0, num(p.amount)); }
  }
  const proveedores = [], saldos = []; let leCompro = 0, leAbono = 0;
  for (const s of d.suppliers || []) {
    const k = llave(s.name), c = comprado.get(k) || 0, p = pagado.get(k) || 0;
    if (esRancho(s.name)) { leCompro = sumarDinero(leCompro, c); leAbono = sumarDinero(leAbono, p); continue; }
    const x = { clave: pegado(s.name), nombre: limpio(s.name), telefono: limpio(s.phone), nota: limpio(s.notes), activo: s.active !== false };
    proveedores.push(x);
    const debe = sumarDinero(c, -p);
    if (debe > 0.004) saldos.push({ proveedorClave: x.clave, proveedor: x.nombre, debe });
    else if (debe < -0.004) avisos.push(`A ${x.nombre} el programa le tiene pagado ${fmt(-debe)} de más: no se pasa como saldo; hay que verlo con él.`);
  }
  saldos.sort((a, b) => b.debe - a.debe);

  // Lo vendido, mes por mes y de quién era. El importe de cada kilo es el precio de su renglón en esa venta.
  const ventas = new Map(d.sales.map(s => [s.id, s])), deshechos = new Set((d.inventoryMovements || []).map(m => m.reverseOf).filter(Boolean));
  const meses = new Map(), mesDe = (m) => { if (!meses.has(m)) meses.set(m, { mes: m, ventas: 0, tickets: 0, porForma: {}, gastos: 0, rancho: { kilos: 0, importe: 0 }, terceros: { kilos: 0, importe: 0 }, sinOrigen: 0, productos: new Map() }); return meses.get(m); };
  for (const s of d.sales) { const x = mesDe(suMes(s.createdAt)); x.ventas = sumarDinero(x.ventas, num(s.total)); x.tickets++; const f = llave(s.paymentMethod) || "otro"; x.porForma[f] = sumarDinero(x.porForma[f] || 0, num(s.total)); }
  for (const g of d.expenses || []) { const x = mesDe(suMes(g.date || g.createdAt)); x.gastos = sumarDinero(x.gastos, num(g.amount)); }
  for (const m of d.inventoryMovements || []) {
    if (m.type !== "Venta" || m.reverseOf || deshechos.has(m.id)) continue;
    const s = ventas.get(m.saleId); if (!s) continue;
    const suyos = (s.items || []).filter(i => llave(i.productSnapshot?.name) === llave(m.itemName)), k = suyos.reduce((t, i) => t + num(i.qty), 0);
    const precio = k > 0 ? suyos.reduce((t, i) => t + num(i.total), 0) / k : 0, x = mesDe(suMes(s.createdAt));
    for (const u of m.lotUsages || []) {
      const o = esRancho(lote.get(u.lotId)?.provider) ? "rancho" : "terceros";
      x[o].kilos = kilos(x[o].kilos + num(u.qty)); x[o].importe = centavos(x[o].importe + num(u.qty) * precio);
      const pk = `${llave(m.itemName)}|${o}`, pr = x.productos.get(pk) || { nombre: limpio(m.itemName), origen: o, kilos: 0, importe: 0 };
      pr.kilos = kilos(pr.kilos + num(u.qty)); pr.importe = centavos(pr.importe + num(u.qty) * precio); x.productos.set(pk, pr);
    }
  }
  const historico = [...meses.values()].sort((a, b) => a.mes.localeCompare(b.mes)).map(x => ({ ...x, sinOrigen: centavos(x.ventas - x.rancho.importe - x.terceros.importe), productos: [...x.productos.values()].sort((a, b) => b.importe - a.importe) }));
  const suma = (f) => historico.reduce((t, x) => sumarDinero(t, f(x)), 0);

  return { ok: true, hasta, desde: historico[0] ? d.sales.map(s => dia(s.createdAt)).sort()[0] : "", origenes: origenes.map(o => ({ ...o, esRancho: sonRancho.has(o.llave) })),
    productos, clientes, proveedores, notas, saldos, historico, historia, dias, avisos,
    cuentaRancho: { leCompro, leAbono, porMedio, saldo: sumarDinero(leCompro, -leAbono) },
    totales: { ventas: suma(x => x.ventas), tickets: historico.reduce((t, x) => t + x.tickets, 0), delRancho: suma(x => x.rancho.importe), deTerceros: suma(x => x.terceros.importe), kilosDelRancho: kilos(historico.reduce((t, x) => t + x.rancho.kilos, 0)), kilosDeTerceros: kilos(historico.reduce((t, x) => t + x.terceros.kilos, 0)), gastos: suma(x => x.gastos), debenClientes: notas.reduce((t, n) => sumarDinero(t, n.debe), 0), seDebeAProveedores: saldos.reduce((t, n) => sumarDinero(t, n.debe), 0) } };
}

// QUÉ ESCRIBIR. `partes`: cuáles de PARTES se pasan. Lo que ya existe con ese nombre se respeta y se usa; los saldos y
// el histórico llevan identificador fijo, así que pasarlos otra vez (o desde otro teléfono) es el mismo hecho.
export function eventosDelRespaldo(lectura, { eventos = [], partes = Object.keys(PARTES), corte, quien, cuando, fecha }) {
  if (!lectura || !lectura.ok) return { ok: false, dice: "Primero hay que abrir el respaldo." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(corte || "")) return { ok: false, dice: "Falta la fecha de corte: el día en que se deja el programa anterior." };
  const quiere = (p) => partes.includes(p), sello = { quien, cuando, fecha }, nuevos = [], hecho = {}, saltado = {};
  const ya = new Set(eventos.map(e => e.id)), cuenta = (m, k) => { m[k] = (m[k] || 0) + 1; };
  const mete = (parte, id, tipo, datos) => { if (ya.has(id)) { cuenta(saltado, parte); return; } ya.add(id); nuevos.push(nuevoEvento({ ...sello, id, tipo, datos })); cuenta(hecho, parte); };
  const origen = { de: "programa_anterior", hasta: lectura.hasta };

  const cat = new Map(catalogoDeBodega(eventos).filter(p => p.activo).map(p => [llave(p.nombre), p.id])), idProducto = new Map();
  if (quiere("catalogo")) for (const p of lectura.productos) {
    if (!p.activo) continue;
    let id = cat.get(llave(p.nombre));
    if (id) cuenta(saltado, "catalogo"); else { id = `bpant-${p.clave}`; cat.set(llave(p.nombre), id); mete("catalogo", `${T_PRODUCTO}-ant-${p.clave}`, T_PRODUCTO, { productoId: id, nombre: p.nombre, categoria: p.categoria, clase: p.clase, activo: true, grupo: p.grupo, ...(p.variante ? { variante: p.variante } : {}), enTicket: p.enTicket, ...(p.costoInicial ? { costoInicial: p.costoInicial } : {}), origen }); }
    idProducto.set(p.clave, id);
    if (p.precio && precioEn(eventos, id, corte).precio == null) mete("precios", `${T_PRECIO}-ant-${p.clave}`, T_PRECIO, { productoId: id, precio: p.precio, fecha: corte, origen });
  }
  const cli = new Map(clientesDeBodega(eventos).filter(c => c.activo).map(c => [llave(c.nombre), c.id])), idCliente = new Map();
  const conNota = new Set(lectura.notas.map(n => n.clienteClave));
  if (quiere("clientes") || quiere("notas")) for (const c of lectura.clientes) {
    if (!(quiere("clientes") ? c.activo || conNota.has(c.clave) : conNota.has(c.clave))) continue;
    let id = cli.get(llave(c.nombre));
    if (id) cuenta(saltado, "clientes"); else { id = `bcant-${c.clave}`; cli.set(llave(c.nombre), id); mete("clientes", `${T_CLIENTE}-ant-${c.clave}`, T_CLIENTE, { clienteId: id, nombre: c.nombre, telefono: c.telefono, diferencia: { tipo: "$", valor: 0 }, pagoHabitual: "", seLeLleva: false, activo: true, origen }); }
    idCliente.set(c.clave, id);
  }
  if (quiere("notas")) for (const n of lectura.notas)
    mete("notas", `${T_NOTA_ANTERIOR}-${n.ventaAnterior}`, T_NOTA_ANTERIOR, { clienteId: idCliente.get(n.clienteClave), cliente: n.cliente, folio: `A-${n.folio}`, fechaDeLaNota: n.fecha, total: n.total, debe: n.debe, corte, origen });
  const prov = new Map(proveedoresDeBodega(eventos).filter(p => p.activo).map(p => [llave(p.nombre), p.id])), idProveedor = new Map();
  const conSaldo = new Set(lectura.saldos.map(s => s.proveedorClave));
  if (quiere("proveedores") || quiere("saldos")) for (const p of lectura.proveedores) {
    if (!(quiere("proveedores") ? p.activo || conSaldo.has(p.clave) : conSaldo.has(p.clave))) continue;
    let id = prov.get(llave(p.nombre));
    if (id) cuenta(saltado, "proveedores"); else { id = `bvant-${p.clave}`; prov.set(llave(p.nombre), id); mete("proveedores", `${T_PROVEEDOR}-ant-${p.clave}`, T_PROVEEDOR, { proveedorId: id, nombre: p.nombre, telefono: p.telefono, nota: p.nota, activo: true, origen }); }
    idProveedor.set(p.clave, id);
  }
  if (quiere("saldos")) for (const s of lectura.saldos)
    mete("saldos", `${T_SALDO_PROVEEDOR}-${s.proveedorClave}-${corte}`, T_SALDO_PROVEEDOR, { proveedorId: idProveedor.get(s.proveedorClave), proveedor: s.proveedor, debe: s.debe, corte, origen });
  // La foto de este paso: qué notas y qué proveedores se debían ESE día y cuánto. Con ella, lo que se pagó en el
  // programa anterior entre un paso y otro deja de deberse, y una nota que bajó vale lo nuevo.
  if (quiere("notas") || quiere("saldos")) {
    const foto = { corte, origen };
    if (quiere("notas")) foto.notas = lectura.notas.map(n => ({ id: `${T_NOTA_ANTERIOR}-${n.ventaAnterior}`, debe: n.debe }));
    if (quiere("saldos")) foto.proveedores = lectura.saldos.map(x => ({ proveedorId: idProveedor.get(x.proveedorClave), debe: x.debe }));
    mete("foto", `${T_CORTE_ANTERIOR}-${corte}-${lectura.hasta || corte}`, T_CORTE_ANTERIOR, foto);
  }
  if (quiere("cuentaRancho") && Math.abs(lectura.cuentaRancho.saldo) > 0.004)
    mete("cuentaRancho", `${T_SALDO_RANCHO}-${corte}`, T_SALDO_RANCHO, { saldo: lectura.cuentaRancho.saldo, leCompro: lectura.cuentaRancho.leCompro, leAbono: lectura.cuentaRancho.leAbono, corte, origen });
  // Lo que compraba cada cliente: sólo de quien quedó como cliente aquí (los archivados sin deuda no pasan). El
  // identificador lleva la fecha del respaldo: pasar uno MÁS NUEVO pone al día la historia; el mismo, no la repite.
  if (quiere("historia")) for (const h of lectura.historia || []) {
    const id = idCliente.get(h.clienteClave) || cli.get(llave(h.cliente)); if (!id) continue;
    mete("historia", `${T_CLIENTE_ANTES}-${h.clienteClave}-${lectura.hasta}`, T_CLIENTE_ANTES, { clienteId: id, tickets: h.tickets, ultimos90: h.ultimos90, total: h.total, primera: h.primera, ultima: h.ultima, forma: h.forma, productos: h.productos, hasta: lectura.hasta, origen });
  }
  if (quiere("dias")) for (const x of lectura.dias || [])
    mete("dias", `${T_DIA_ANTES}-${x.fecha}`, T_DIA_ANTES, { fecha: x.fecha, ventas: x.ventas, tickets: x.tickets, clientes: x.clientes.map(k => idCliente.get(k) || cli.get(llave(lectura.clientes.find(c => c.clave === k)?.nombre || ""))).filter(Boolean), origen });
  if (quiere("historico")) for (const m of lectura.historico)
    // El mes lleva la fecha del respaldo: uno MÁS NUEVO trae el mes completo (el de en medio de mes quedaba a medias).
    mete("historico", `${T_HISTORICO}-${m.mes}-${lectura.hasta}`, T_HISTORICO, { mes: m.mes, ventas: m.ventas, tickets: m.tickets, porForma: m.porForma, gastos: m.gastos, rancho: m.rancho, terceros: m.terceros, sinOrigen: m.sinOrigen, productos: m.productos, origen });
  return { ok: true, eventos: nuevos, hecho, saltado };
}

// Lo de antes, ya pasado: mes por mes. Vale lo último dicho de cada mes. No entra a ninguna cuenta de hoy.
export function historicoDeLaBodega(eventos = []) {
  const m = new Map();
  // Vale lo del respaldo más nuevo de cada mes.
  const l = eventos.filter(e => e.tipo === T_HISTORICO && (e.estado || "vigente") === "vigente")
    .sort((a, b) => String(a.datos.origen?.hasta || "").localeCompare(String(b.datos.origen?.hasta || "")) || String(a.cuando || "").localeCompare(String(b.cuando || "")));
  for (const e of l) m.set(e.datos.mes, { ...e.datos, _evento: e.id });
  return [...m.values()].sort((a, b) => a.mes.localeCompare(b.mes));
}
export { CLIENTE_GENERAL };
