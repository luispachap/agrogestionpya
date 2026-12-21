// EL REPORTE COMPLETO DE LA BODEGA (Luis, 19 dic: «ocupamos también hacer el reporte de la bodega y poder hacerlo
// completo»). Un periodo y, en una sola hoja con el formato de Agroselectos: cómo le fue (el resultado), lo vendido
// agrupado como se quiera (producto, calibre, cliente, forma de pago, quién vendió, día, semana, mes; hasta tres niveles
// y, si se pide, cada venta), por cliente, por forma de pago, la cobranza y lo que deben al cierre, compras y lo que se
// debe a proveedores, gastos, el efectivo (lo que entró y salió de la caja, retiros y cierres), las existencias al cierre
// y la cuenta con el rancho.
// No hay otra cuenta: cada cifra sale de la función de su pestaña (`resultadoDeLaBodega`, `ventasDe`, `cobrosDe`,
// `comprasDe`, `gastosDe`, `existenciasDeBodega`, `cuentaConElRancho`…). Aquí sólo se filtra y se agrupa, en centavos;
// los grupos suman exacto el total (hay prueba). Lo que no tiene costo no vale cero: se dice. El costo del producto del
// rancho sólo sale a quien lo puede ver (`conCostoDelRancho`). No escribe nada.
import { sumarDinero, multiplicarDinero, sumarDias } from "./calculos.js";
import { vigentes } from "./eventos.js";
import {
  T_RETIRO, CLASES, FORMAS_DE_PAGO, DESTINOS_DE_RETIRO, PAGOS_DE_COMPRA, MEDIOS_DE_COBRO, ORIGENES_DE_GASTO,
  ventasDe, cobrosDe, gastosDe, comprasDe, pagosAProveedoresDe, catalogoDeBodega, costosAlSalir, ventasPorCobrar, saldosDeProveedores,
  existenciasDeBodega, cierresGuardados, clientesDeBodega, avisoDeLoDeAntes, T_NOTA_ANTERIOR, T_SALDO_PROVEEDOR, T_SALDO_RANCHO, T_CORTE_ANTERIOR,
} from "./bodega.js";
import { ventasPorDia } from "./resumenBodega.js";
import { historicoDeLaBodega } from "./respaldoPos.js";
import { excelDelPeriodo } from "./reporteMensualBodega.js";
import { resultadoDeLaBodega, cuentaConElRancho, costosDelRancho, costoDelRanchoEn, llaveDeRancho, CLASES_DE_CUENTA } from "./cuentaBodega.js";
import { mesEnPalabras } from "./reportesPdf.js";

const r3 = (n) => Math.round(Number(n || 0) * 1000) / 1000;
const centavos = (n) => Math.round(Number(n) * 100) / 100;
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const diaCorto = (f) => { const [a, m, d] = String(f || "").split("-"); return d ? `${Number(d)} ${MESES[Number(m) - 1]} ${a}` : ""; };
const lunesDe = (f) => sumarDias(f, -((new Date(`${f}T12:00:00`).getDay() + 6) % 7));
const finDeMes = (m) => { const [a, n] = m.split("-").map(Number); return `${m}-${String(new Date(a, n, 0).getDate()).padStart(2, "0")}`; };
const enRango = (f, desde, hasta) => (!desde || f >= desde) && (!hasta || f <= hasta);
const suma = (l, k = "monto") => l.reduce((s, x) => sumarDinero(s, Number(x[k]) || 0), 0);

export const AGRUPAR_VENTAS = {
  producto: "Producto", grupo: "Producto (todos sus calibres)", categoria: "Categoría", clase: "De quién es", cliente: "Cliente",
  forma: "Forma de pago", quien: "Quién vendió", dia: "Día", semana: "Semana", mes: "Mes",
};
export const SECCIONES = {
  resultado: "Cómo le fue a la bodega", ventas: "Lo vendido", clientes: "Por cliente", formas: "Por forma de pago",
  cobranza: "Cobranza y lo que deben", compras: "Compras y proveedores", gastos: "Gastos", caja: "El efectivo de la caja",
  existencias: "Existencias al cierre", rancho: "La cuenta con el rancho", antes: "Lo vendido en el programa anterior", excel: "Los reportes mensuales de Excel",
};
export const DISENO_DE_FABRICA = { agrupar: ["producto"], detalle: false, secciones: Object.keys(SECCIONES) };

// ── Lo vendido, renglón por renglón ─────────────────────────────────────────────────────────────────────────────
// Cada renglón de cada venta no cancelada, con lo que costaba ESE día (terceros: el promedio al salir; del rancho: el
// costo por kilo dicho por la administración para esa fecha). `costo: null` = no se sabe; `oculto` = no se enseña a
// este perfil (el costo del rancho no es de la bodega).
export function renglonesDeVentas(eventos = [], { desde = "", hasta = "", conCostoDelRancho = true } = {}) {
  const sale = costosAlSalir(eventos), costos = conCostoDelRancho ? costosDelRancho(eventos) : [], cat = new Map(catalogoDeBodega(eventos).map(p => [p.id, p]));
  const out = [];
  for (const v of ventasDe(eventos, { desde, hasta })) {
    if (v.cancelada) continue;
    for (const r of v.renglones || []) {
      if (!(Number(r.importe) > 0)) continue;
      let costo = null, oculto = false;
      if (r.clase === "terceros") { const c = sale.get(`${v.id}|${r.productoId}`); costo = c == null ? null : multiplicarDinero(c, r.kilos); }
      else if (r.clase === "rancho") { if (!conCostoDelRancho) oculto = true; else { const c = costoDelRanchoEn(costos, llaveDeRancho(r), v.fecha); costo = c ? multiplicarDinero(c.costo, r.kilos) : null; } }
      const p = cat.get(r.productoId);
      out.push({ fecha: v.fecha, ventaId: v.id, folio: v.folio || "", clienteId: v.clienteId, cliente: v.cliente || "Cliente general", forma: v.formaPago, quien: v.quien || "",
        productoId: r.productoId, producto: r.nombre || p?.nombre || "", grupo: p?.grupo || r.nombre || "", categoria: r.categoria || p?.categoria || "", clase: r.clase,
        kilos: Number(r.kilos) || 0, importe: r.importe, precio: r.precio, costo, oculto });
    }
  }
  return out;
}

const ORDEN_FORMA = Object.keys(FORMAS_DE_PAGO), ORDEN_CLASE = Object.keys(CLASES);
function valorDe(r, dim) {
  switch (dim) {
    case "producto": return { clave: r.productoId, nombre: r.producto, porImporte: true };
    case "grupo": { const g = String(r.grupo || r.producto).trim(); return { clave: g.toUpperCase(), nombre: g, porImporte: true }; }
    case "categoria": return { clave: r.categoria || "~", nombre: r.categoria || "Sin categoría", porImporte: true };
    case "clase": return { clave: r.clase, nombre: CLASES[r.clase] || r.clase, orden: String(ORDEN_CLASE.indexOf(r.clase)) };
    case "cliente": return { clave: r.clienteId || "~", nombre: r.cliente, porImporte: true };
    case "forma": return { clave: r.forma, nombre: FORMAS_DE_PAGO[r.forma] || r.forma, orden: String(ORDEN_FORMA.indexOf(r.forma)) };
    case "quien": return { clave: r.quien || "~", nombre: r.quien || "Sin decir", porImporte: true };
    case "dia": return { clave: r.fecha, nombre: diaCorto(r.fecha), orden: r.fecha };
    case "semana": { const l = lunesDe(r.fecha); return { clave: l, nombre: `Semana del ${diaCorto(l)}`, orden: l }; }
    case "mes": { const m = String(r.fecha).slice(0, 7); return { clave: m, nombre: mesEnPalabras(m), orden: m }; }
    default: return { clave: "?", nombre: "?", orden: "?" };
  }
}

const vacio = () => ({ kilos: 0, ventas: 0, costo: 0, sinCosto: 0, oculto: 0, _tickets: new Set(), n: 0 });
function sumar(t, r) {
  t.kilos += r.kilos; t.ventas = sumarDinero(t.ventas, r.importe); t._tickets.add(r.ventaId); t.n++;
  if (r.costo != null) t.costo = sumarDinero(t.costo, r.costo);
  else if (r.oculto) t.oculto = sumarDinero(t.oculto, r.importe);
  else t.sinCosto = sumarDinero(t.sinCosto, r.importe);
}
// Lo que dejó: sólo si TODO lo del grupo tiene costo; si no, no se sabe (no se supone cero ni se cuenta a medias).
function cerrar({ _tickets, ...t }) {
  const sabe = t.sinCosto < 0.005 && t.oculto < 0.005;
  return { ...t, kilos: r3(t.kilos), tickets: _tickets.size, precio: t.kilos > 0 ? centavos(t.ventas / t.kilos) : null, deja: sabe ? sumarDinero(t.ventas, -t.costo) : null,
    margen: sabe && t.ventas > 0 ? Math.round(((t.ventas - t.costo) / t.ventas) * 1000) / 10 : null };
}

// LAS VENTAS AGRUPADAS (hasta tres niveles). `detalle` = con cada renglón vendido debajo de su último grupo.
export function agruparVentas(renglones = [], { agrupar = ["producto"], detalle = false } = {}) {
  const niveles = (agrupar || []).filter(x => AGRUPAR_VENTAS[x]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
  const armar = (lista, i) => {
    if (i >= niveles.length) return { grupos: [], renglones: detalle || !niveles.length ? [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.folio).localeCompare(String(b.folio))) : [] };
    const m = new Map();
    for (const r of lista) { const v = valorDe(r, niveles[i]); if (!m.has(v.clave)) m.set(v.clave, { ...v, lista: [] }); m.get(v.clave).lista.push(r); }
    const grupos = [...m.values()].map(g => { const t = vacio(); for (const r of g.lista) sumar(t, r); const h = armar(g.lista, i + 1);
      return { clave: g.clave, nombre: g.nombre, dim: niveles[i], ...cerrar(t), grupos: h.grupos, renglones: h.renglones, _orden: g.orden, _porImporte: g.porImporte }; });
    grupos.sort((a, b) => a._porImporte ? b.ventas - a.ventas || a.nombre.localeCompare(b.nombre, "es") : String(a._orden).localeCompare(String(b._orden), "es", { numeric: true }));
    return { grupos: grupos.map(({ _orden, _porImporte, ...g }) => g), renglones: [] };
  };
  const t = vacio(); for (const r of renglones) sumar(t, r);
  // Sin agrupar, lo vendido es cada venta, una por una.
  const total = cerrar(t), arbol = armar(renglones, 0);
  const cuadra = !arbol.grupos.length || (sumarDinero(...arbol.grupos.map(g => g.ventas)) === total.ventas && sumarDinero(...arbol.grupos.map(g => g.costo)) === total.costo);
  return { niveles, detalle: !!detalle || !niveles.length, total, grupos: arbol.grupos, renglones: arbol.renglones, cuadra };
}

// ── EL REPORTE COMPLETO ─────────────────────────────────────────────────────────────────────────────────────────
// `desde`/`hasta` = el periodo (vacíos = todo). Lo que es «al cierre» (lo que deben, lo que se debe, existencias, la
// cuenta con el rancho) es al último día del periodo, con lo registrado hasta ese día.
export function reporteDeLaBodega(eventos = [], { desde = "", hasta = "", hoy = "", nombrePeriodo = "", conCostoDelRancho = true, negocio = "", ...diseno } = {}) {
  const d = { ...DISENO_DE_FABRICA, ...diseno };
  const corte = hasta || hoy || "", hastaCorte = corte ? (eventos || []).filter(e => !e.fecha || e.fecha <= corte) : eventos;
  const quiere = new Set((d.secciones || []).filter(s => SECCIONES[s] && (s !== "rancho" || conCostoDelRancho)));
  const rep = { desde, hasta, corte, periodo: nombrePeriodo || (desde || hasta ? `${desde ? diaCorto(desde) : "el principio"} a ${hasta ? diaCorto(hasta) : "hoy"}` : "Todo lo registrado"),
    negocio, conCostoDelRancho, secciones: [...quiere] };
  const filas = renglonesDeVentas(eventos, { desde, hasta, conCostoDelRancho });
  // ANTES DEL ÚLTIMO PASO DEL PROGRAMA ANTERIOR NO SE SABE CUÁNTO SE DEBÍA (Luis, 20 dic: «Mes pasado» decía que nadie
  // debía nada y que con el rancho estaban a mano). Lo que se debía, lo que había y la cuenta con el rancho se pasaron
  // con fecha de corte; para un cierre anterior a ese corte la app no tiene los saldos y lo dice, no pone cero.
  const ultimoPaso = vigentes(eventos).filter(e => [T_NOTA_ANTERIOR, T_SALDO_PROVEEDOR, T_SALDO_RANCHO, T_CORTE_ANTERIOR].includes(e.tipo))
    .map(e => String(e.datos?.corte || "")).reduce((a, b) => (b > a ? b : a), "");
  rep.antesDelPaso = corte && ultimoPaso && corte < ultimoPaso ? ultimoPaso : "";
  rep.aviso = avisoDeLoDeAntes(eventos)?.dice || "";

  if (quiere.has("resultado")) rep.resultado = resultadoDeLaBodega(eventos, { desde, hasta, conCostoDelRancho });
  if (quiere.has("ventas")) rep.ventas = agruparVentas(filas, d);

  // Lo que deben al cierre, por cliente (con lo cobrado hasta ese día).
  const porCobrar = ventasPorCobrar(hastaCorte, corte), debePor = new Map();
  for (const v of porCobrar) { const c = debePor.get(v.clienteId) || { clienteId: v.clienteId, cliente: v.cliente, debe: 0, notas: 0, masVieja: v.fecha, dias: 0 };
    c.debe = sumarDinero(c.debe, v.falta); c.notas++; if (v.fecha < c.masVieja) c.masVieja = v.fecha; c.dias = Math.max(c.dias, v.dias || 0); debePor.set(v.clienteId, c); }

  if (quiere.has("clientes")) {
    const g = agruparVentas(filas, { agrupar: ["cliente"] });
    const vistos = new Set(g.grupos.map(x => x.clave));
    rep.clientes = { total: g.total, cuadra: g.cuadra,
      filas: g.grupos.map(x => ({ ...x, debe: debePor.get(x.clave)?.debe || 0 })),
      // Quien debe y no compró en el periodo también sale: lo que debe al cierre es parte de su cuenta.
      soloDeben: [...debePor.values()].filter(c => !vistos.has(c.clienteId)).sort((a, b) => b.debe - a.debe) };
  }
  if (quiere.has("formas")) {
    const g = agruparVentas(filas, { agrupar: ["forma"] });
    const canceladas = ventasDe(eventos, { desde, hasta }).filter(v => v.cancelada);
    const corregidas = ventasDe(eventos, { desde, hasta }).filter(v => !v.cancelada && v.formaCorregida);
    rep.formas = { total: g.total, cuadra: g.cuadra, filas: g.grupos, canceladas: { n: canceladas.length, importe: suma(canceladas, "total"), lista: canceladas.map(v => ({ fecha: v.fecha, folio: v.folio, cliente: v.cliente, total: v.total, motivo: v.motivo })) },
      corregidas: corregidas.map(v => ({ fecha: v.fecha, folio: v.folio, antes: FORMAS_DE_PAGO[v.formaCorregida.antes] || v.formaCorregida.antes, ahora: FORMAS_DE_PAGO[v.formaPago] || v.formaPago, motivo: v.formaCorregida.motivo })) };
  }
  if (quiere.has("cobranza")) {
    const cobros = cobrosDe(eventos, { desde, hasta }).filter(c => !c.cancelado), porCliente = new Map();
    for (const c of cobros) { const x = porCliente.get(c.clienteId) || { cliente: c.cliente, cobros: 0, efectivo: 0, transferencia: 0, total: 0 }; x.cobros++; x[c.medio] = sumarDinero(x[c.medio] || 0, c.monto); x.total = sumarDinero(x.total, c.monto); porCliente.set(c.clienteId, x); }
    rep.cobranza = { cobrado: suma(cobros), porMedio: Object.fromEntries(Object.keys(MEDIOS_DE_COBRO).map(m => [m, suma(cobros.filter(c => c.medio === m))])),
      porCliente: [...porCliente.values()].sort((a, b) => b.total - a.total),
      deben: [...debePor.values()].sort((a, b) => b.debe - a.debe), debenTotal: suma(porCobrar, "falta"), notas: porCobrar.length };
  }
  if (quiere.has("compras")) {
    const compras = comprasDe(eventos, { desde, hasta }).filter(c => !c.cancelada), porProv = new Map();
    for (const c of compras) { const x = porProv.get(c.proveedorId) || { proveedor: c.proveedor, compras: 0, kilos: 0, total: 0, caja: 0, transferencia: 0, credito: 0 };
      x.compras++; x.kilos += c.kilos || 0; x.total = sumarDinero(x.total, c.total); x[c.pago] = sumarDinero(x[c.pago] || 0, c.total); porProv.set(c.proveedorId, x); }
    const porProducto = new Map();
    for (const c of compras) for (const r of c.renglones || []) { const x = porProducto.get(r.productoId) || { producto: r.nombre, kilos: 0, total: 0 }; x.kilos += r.kilos || 0; x.total = sumarDinero(x.total, r.importe); porProducto.set(r.productoId, x); }
    const pagos = pagosAProveedoresDe(eventos, { desde, hasta }).filter(p => !p.cancelado);
    rep.compras = { total: suma(compras, "total"), n: compras.length, kilos: r3(compras.reduce((s, c) => s + (c.kilos || 0), 0)),
      porPago: Object.fromEntries(Object.keys(PAGOS_DE_COMPRA).map(k => [k, suma(compras.filter(c => c.pago === k), "total")])),
      porProveedor: [...porProv.values()].map(x => ({ ...x, kilos: r3(x.kilos) })).sort((a, b) => b.total - a.total),
      porProducto: [...porProducto.values()].map(x => ({ ...x, kilos: r3(x.kilos), precio: x.kilos > 0 ? centavos(x.total / x.kilos) : null })).sort((a, b) => b.total - a.total),
      pagado: suma(pagos), pagos: pagos.length, seDebe: saldosDeProveedores(hastaCorte, corte), seDebeTotal: suma(saldosDeProveedores(hastaCorte, corte), "debe") };
  }
  if (quiere.has("gastos")) {
    const g = gastosDe(eventos, { desde, hasta }).filter(x => !x.cancelado), porCat = new Map();
    for (const x of g) { const c = porCat.get(x.categoria) || { categoria: x.categoria, movimientos: 0, total: 0 }; c.movimientos++; c.total = sumarDinero(c.total, x.monto); porCat.set(x.categoria, c); }
    rep.gastos = { total: suma(g), n: g.length, porCategoria: [...porCat.values()].sort((a, b) => b.total - a.total),
      porOrigen: Object.fromEntries(Object.keys(ORIGENES_DE_GASTO).map(o => [o, suma(g.filter(x => x.origen === o))])),
      sinPagar: suma(g.filter(x => !x.pagado)),
      lista: d.detalle ? g.map(x => ({ fecha: x.fecha, categoria: x.categoria, comentario: x.comentario || "", origen: ORIGENES_DE_GASTO[x.origen] || x.origen || "", monto: x.monto })) : [] };
  }
  if (quiere.has("caja")) {
    // El efectivo: lo mismo que la Caja de cada día, sumado en el periodo.
    const v = ventasDe(eventos, { desde, hasta }).filter(x => !x.cancelada), cobros = cobrosDe(eventos, { desde, hasta }).filter(c => !c.cancelado);
    const gastos = gastosDe(eventos, { desde, hasta }).filter(g => !g.cancelado), compras = comprasDe(eventos, { desde, hasta }).filter(c => !c.cancelada);
    const pagos = pagosAProveedoresDe(eventos, { desde, hasta }).filter(p => !p.cancelado);
    const retiros = vigentes(eventos).filter(e => e.tipo === T_RETIRO && enRango(e.fecha, desde, hasta)).map(e => e.datos);
    const entra = { ventas: suma(v.filter(x => x.formaPago === "efectivo"), "total"), cobros: suma(cobros.filter(c => c.medio === "efectivo")) };
    const sale = { gastos: suma(gastos.filter(g => g.origen === "caja" && g.pagado)), compras: suma(compras.filter(c => c.pago === "caja"), "total"), pagos: suma(pagos.filter(p => p.medio === "caja")),
      retiros: Object.fromEntries(Object.keys(DESTINOS_DE_RETIRO).map(k => [k, suma(retiros.filter(r => r.destino === k))])) };
    const cierres = cierresGuardados(eventos).filter(c => enRango(c.fecha, desde, hasta));
    const ultimoPorDia = new Map(); for (const c of [...cierres].reverse()) ultimoPorDia.set(c.fecha, c);   // vale la última versión de cada día
    const dias = [...ultimoPorDia.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
    rep.caja = { entra, sale, entro: sumarDinero(entra.ventas, entra.cobros), salio: sumarDinero(sale.gastos, sale.compras, sale.pagos, ...Object.values(sale.retiros)),
      transferencias: sumarDinero(suma(v.filter(x => x.formaPago === "transferencia"), "total"), suma(cobros.filter(c => c.medio === "transferencia"))),
      cierres: dias.length, diferencias: dias.filter(c => Math.abs(Number(c.diferencia) || 0) > 0.004).map(c => ({ fecha: c.fecha, esperado: c.esperado, contado: c.contado, diferencia: c.diferencia, comentario: c.comentario || "", quien: c.quien })),
      diferenciaTotal: suma(dias, "diferencia") };
    rep.caja.neto = sumarDinero(rep.caja.entro, -rep.caja.salio);
  }
  if (quiere.has("existencias")) {
    const ex = existenciasDeBodega(hastaCorte, corte).filter(x => x.seSabe || x.activo);
    const filasEx = ex.map(x => ({ producto: x.nombre, clase: x.clase, seSabe: x.seSabe, kilos: x.kilos, costo: x.costo,
      valor: x.clase === "terceros" && x.seSabe && x.costo != null && x.kilos > 0 ? multiplicarDinero(x.costo, x.kilos) : null, ultimoConteo: x.ultimoConteo?.fecha || "" }))
      .sort((a, b) => (a.clase === b.clase ? 0 : a.clase === "rancho" ? -1 : 1) || a.producto.localeCompare(b.producto, "es"));
    rep.existencias = { filas: filasEx, valorTerceros: suma(filasEx.filter(x => x.valor != null), "valor"),
      sinCosto: filasEx.filter(x => x.clase === "terceros" && x.seSabe && x.kilos > 0 && x.costo == null).length,
      sinContar: filasEx.filter(x => !x.seSabe).length, kilosRancho: r3(filasEx.filter(x => x.clase === "rancho" && x.seSabe && x.kilos > 0).reduce((s, x) => s + x.kilos, 0)) };
  }
  if (quiere.has("antes")) {
    // LO DEL PROGRAMA ANTERIOR (Luis, 19 dic: el primer reporte salió con cero ventas: la bodega sigue vendiendo en el
    // programa anterior). Por día: lo vendido, los tickets y quién vino (`bod_dia_antes`; un día con ventas aquí no lo
    // suma). Por mes, sólo de los meses que el periodo toma COMPLETOS: formas de pago, del rancho y de terceros, gastos y
    // productos (`bod_historico`). Es historia: no entra a ninguna cuenta de arriba.
    const dias = ventasPorDia(eventos, { desde, hasta }).filter(x => x.deAntes && !x.deExcel);
    const hist = new Map(historicoDeLaBodega(eventos).map(h => [h.mes, h])), nombres = new Map(clientesDeBodega(eventos).map(c => [c.id, c.nombre]));
    const porMes = new Map(), veces = new Map();
    for (const x of dias) { const m = x.fecha.slice(0, 7), y = porMes.get(m) || { mes: m, dias: 0, tickets: 0, ventas: 0 };
      y.dias++; y.tickets += Number(x.tickets) || 0; y.ventas = sumarDinero(y.ventas, Number(x.ventas) || 0); porMes.set(m, y);
      for (const c of x.clientes) veces.set(c, (veces.get(c) || 0) + 1); }
    // Un mes completo del periodo que trae su resumen pero no sus días también cuenta.
    for (const [m] of hist) if (!porMes.has(m) && (!desde || desde <= `${m}-01`) && (!hasta || hasta >= finDeMes(m))) porMes.set(m, { mes: m, dias: 0, tickets: 0, ventas: 0 });
    const meses = [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes)).map(y => {
      const completo = (!desde || desde <= `${y.mes}-01`) && (!hasta || hasta >= finDeMes(y.mes)), h = completo ? hist.get(y.mes) : null;
      return { ...y, completo, h: h ? { ventas: h.ventas, tickets: h.tickets, gastos: h.gastos || 0, porForma: h.porForma || {}, rancho: h.rancho?.importe || 0, terceros: h.terceros?.importe || 0, sinOrigen: h.sinOrigen || 0 } : null };
    }).filter(y => y.dias || y.h);
    const prod = new Map();
    for (const y of meses) if (y.h) for (const x of hist.get(y.mes).productos || []) { const k = `${x.nombre}|${x.origen}`, z = prod.get(k) || { producto: x.nombre, origen: x.origen, kilos: 0, importe: 0 };
      z.kilos += Number(x.kilos) || 0; z.importe = sumarDinero(z.importe, Number(x.importe) || 0); prod.set(k, z); }
    const conH = meses.filter(y => y.h), sumaH = (f) => conH.reduce((s, y) => sumarDinero(s, f(y.h)), 0);
    const formas = {}; for (const y of conH) for (const [f, v] of Object.entries(y.h.porForma)) formas[f] = sumarDinero(formas[f] || 0, v);
    rep.antes = { dias: dias.length, ventas: suma(dias, "ventas"), tickets: dias.reduce((s, x) => s + (Number(x.tickets) || 0), 0), ultimo: dias.length ? dias[dias.length - 1].fecha : "", meses,
      completos: conH.map(y => y.mes), porMesVentas: sumaH(h => h.ventas), rancho: sumaH(h => h.rancho), terceros: sumaH(h => h.terceros), gastos: sumaH(h => h.gastos), sinOrigen: sumaH(h => h.sinOrigen), formas,
      productos: [...prod.values()].map(x => ({ ...x, kilos: r3(x.kilos), precio: x.kilos > 0 ? centavos(x.importe / x.kilos) : null })).sort((a, b) => b.importe - a.importe),
      clientes: [...veces.entries()].map(([id, n]) => ({ nombre: nombres.get(id) || "", dias: n })).filter(x => x.nombre).sort((a, b) => b.dias - a.dias || a.nombre.localeCompare(b.nombre, "es")).slice(0, 25) };
  }
  // LOS REPORTES MENSUALES DE EXCEL (Luis, 21 dic): lo que la bodega llevaba en su libro de cada mes. Historia: aparte.
  if (quiere.has("excel")) rep.excel = excelDelPeriodo(eventos, { desde, hasta });
  if (quiere.has("rancho")) {
    const c = cuentaConElRancho(hastaCorte, { hasta: corte }), enPeriodo = c.movimientos.filter(m => enRango(m.fecha, desde, hasta));
    rep.rancho = { saldo: c.saldo, porCobrarDelRancho: c.porCobrarDelRancho, aparte: c.aparte,
      enPeriodo: Object.fromEntries(Object.keys(CLASES_DE_CUENTA).map(k => [k, suma(enPeriodo.filter(m => m.clase === k))])) };
  }
  return rep;
}

// ── LA HOJA (PDF) ───────────────────────────────────────────────────────────────────────────────────────────────
const $ = (n) => ({ dinero: Number(n) || 0 });
const kg = (n) => `${r3(n).toLocaleString("es-MX", { maximumFractionDigits: 3 })}`;
const nada = "—";
export function hojaDeLaBodega(rep) {
  const S0 = [], notas = [];
  // Una parte sin nada registrado en la app no va como tabla de rayas: va en una sola línea al final de lo vacío.
  const vacias = [], SA = [], S = { push: (sec) => { if (sec.vacia) vacias.push(sec.vacia); else S0.push(sec); } };
  const sinVentasApp = (rep.ventas?.total.tickets ?? rep.formas?.total.tickets ?? rep.resultado?.tickets ?? 0) === 0;
  const alCierre = rep.corte ? diaCorto(rep.corte) : "día de hoy";
  const noSeSabe = (que) => `${que} al ${alCierre}: no se sabe. Lo que se debía se pasó del programa anterior con corte al ${diaCorto(rep.antesDelPaso)}; antes de esa fecha la app no tiene los saldos (no es cero).`;
  const conCosto = rep.conCostoDelRancho;
  if (rep.resultado && rep.resultado.tickets === 0 && rep.resultado.gastos.total === 0 && rep.resultado.mermas.kilos === 0) S.push({ vacia: `${SECCIONES.resultado}: no hay ventas, mermas ni gastos registrados en la app en el periodo.` });
  else if (rep.resultado) {
    const r = rep.resultado, f = [];
    f.push(["Vendido de terceros", `${kg(r.terceros.kilos)} kg`, $(r.terceros.ventas)]);
    f.push(["Lo que costaba ese día", "", $(-r.terceros.costo)]);
    if (r.mermas.kilos > 0) f.push(["Mermas", `${kg(r.mermas.kilos)} kg`, $(-r.mermas.costo)]);
    f.push(["Gastos de la bodega", "", $(-r.gastos.total)]);
    for (const g of r.gastos.porCategoria) f.push([`\u00a0\u00a0\u00a0${g.categoria}`, "", $(-g.total)]);
    f.push({ subtotal: true, celdas: ["Deja lo propio de la bodega", "", $(r.propia)] });
    if (r.rancho.ventas) {
      f.push(["Producto del rancho vendido aquí", `${kg(r.rancho.kilos)} kg`, $(r.rancho.ventas)]);
      if (conCosto) {
        f.push(["Lo que costó producirlo", "", $(-r.rancho.costo)]);
        f.push({ subtotal: true, celdas: ["Dejó el producto del rancho", "", r.rancho.completo ? $(r.rancho.bruta) : "no se sabe"] });
      }
    }
    const notasR = [];
    if (!r.terceros.completo) notasR.push(`De ${fmtT(r.terceros.sinCosto)} vendidos de terceros no hay ninguna compra anotada antes: no se sabe su costo y no se cuenta su utilidad.`);
    if (conCosto && r.rancho.ventas && !r.rancho.completo) notasR.push(`De ${fmtT(r.rancho.sinCosto)} vendidos de producto del rancho no hay costo por kilo dicho para esas fechas: no se sabe cuánto dejaron.`);
    if (!conCosto && r.rancho.ventas) notasR.push("Lo que cuesta producir el producto del rancho lo lleva el rancho: aquí sólo se dice lo vendido.");
    S.push({ titulo: SECCIONES.resultado, tabla: { columnas: [{ t: "Concepto" }, { t: "Kilos", num: true }, { t: "Importe", num: true }], filas: f,
      total: conCosto && r.rancho.ventas ? ["La bodega completa (lo propio + lo del rancho vendido aquí)", "", r.celula == null ? "no se sabe" : $(r.celula)] : null }, notas: [`${r.tickets} ${r.tickets === 1 ? "venta" : "ventas"} en el periodo.`, ...notasR] });
  }
  const colsV = [{ t: "Kilos", num: true }, { t: "Ventas", num: true }, { t: "Vendido", num: true }, { t: "Precio prom.", num: true }, { t: "Costo", num: true }, { t: "Deja", num: true }];
  const cifrasV = (g) => [kg(g.kilos), String(g.tickets ?? ""), $(g.ventas), g.precio == null ? nada : $(g.precio), g.sinCosto > 0.004 || g.oculto > 0.004 ? (g.costo ? `${fmtT(g.costo)} *` : nada) : $(g.costo), g.deja == null ? nada : $(g.deja)];
  if (rep.ventas && sinVentasApp) S.push({ vacia: `${SECCIONES.ventas}: no hay ventas registradas en la app en el periodo.` });
  else if (rep.ventas) {
    const v = rep.ventas, sangria = (n) => "\u00a0\u00a0\u00a0".repeat(n);
    const filasDe = (gs, n) => gs.flatMap(g => [g.grupos.length || g.renglones.length ? { subtotal: true, celdas: [`${sangria(n)}${g.nombre}`, ...cifrasV(g)] } : [`${sangria(n)}${g.nombre}`, ...cifrasV(g)],
      ...filasDe(g.grupos, n + 1), ...g.renglones.map(r => renglonV(r, n + 1))]);
    const renglonV = (r, n) => [`${sangria(n)}${diaCorto(r.fecha)} · ${r.folio} · ${r.cliente} · ${r.producto}`, kg(r.kilos), "", $(r.importe), r.precio ? $(r.precio) : nada, r.costo == null ? nada : $(r.costo), r.costo == null ? nada : $(sumarDinero(r.importe, -r.costo))];
    const titulo = v.niveles.length ? `${SECCIONES.ventas} por ${v.niveles.map(n => AGRUPAR_VENTAS[n].toLowerCase()).join(", luego ")}` : SECCIONES.ventas;
    const filas = v.niveles.length ? filasDe(v.grupos, 0) : v.renglones.map(r => renglonV(r, 0));
    const notasV = [];
    if (v.total.sinCosto > 0.004 || v.total.oculto > 0.004) notasV.push("«—» o «*» en Costo y Deja: parte de lo vendido no tiene costo conocido" + (v.total.oculto > 0.004 ? " o es producto del rancho, cuyo costo no se enseña a este perfil" : "") + "; de ese grupo no se dice cuánto dejó (no se supone cero).");
    if (!v.cuadra) notasV.push("OJO: los grupos no suman el total.");
    S.push({ titulo, tabla: { columnas: [{ t: v.niveles[0] ? AGRUPAR_VENTAS[v.niveles[0]] : "Venta" }, ...colsV], filas, total: ["Total", ...cifrasV(v.total)] }, notas: notasV });
  }
  if (rep.clientes && rep.antesDelPaso && !rep.clientes.filas.length) S.push({ vacia: `${SECCIONES.clientes}: nadie compró en la app en el periodo.` });
  else if (rep.clientes && !rep.clientes.filas.length && !rep.clientes.soloDeben.length) S.push({ vacia: `${SECCIONES.clientes}: nadie compró en la app ni debe nada.` });
  else if (rep.clientes) {
    const c = rep.clientes;
    if (!c.filas.length && rep.cobranza) S.push({ vacia: `${SECCIONES.clientes}: nadie compró en la app en el periodo; lo que deben va en «Lo que deben».` });
    else if (!c.filas.length) S.push({ titulo: `${SECCIONES.clientes}: lo que deben`, tabla: { columnas: [{ t: "Cliente" }, { t: "Debe al cierre", num: true }], filas: c.soloDeben.map(x => [x.cliente, $(x.debe)]), total: ["Total", $(suma(c.soloDeben, "debe"))] },
      notas: ["Nadie compró en la app en el periodo; aquí va sólo lo que deben al cierre (el detalle por nota, en la cobranza)."] });
    const filas = [...c.filas.map(x => [x.nombre, kg(x.kilos), String(x.tickets), $(x.ventas), x.deja == null ? nada : $(x.deja), x.debe ? $(x.debe) : nada]),
      ...c.soloDeben.map(x => [`${x.cliente} (no compró en el periodo)`, "", "", nada, nada, $(x.debe)])];
    if (c.filas.length)
    S.push({ titulo: SECCIONES.clientes, tabla: { columnas: [{ t: "Cliente" }, { t: "Kilos", num: true }, { t: "Ventas", num: true }, { t: "Vendido", num: true }, { t: "Deja", num: true }, { t: "Debe al cierre", num: true }], filas,
      total: ["Total", kg(c.total.kilos), String(c.total.tickets), $(c.total.ventas), c.total.deja == null ? nada : $(c.total.deja), $(suma([...c.filas, ...c.soloDeben], "debe"))] } });
  }
  if (rep.formas && !rep.formas.filas.length && !rep.formas.canceladas.n) S.push({ vacia: `${SECCIONES.formas}: no hay ventas en la app en el periodo.` });
  else if (rep.formas) {
    const f = rep.formas, n = [];
    if (f.canceladas.n) n.push(`${f.canceladas.n} ${f.canceladas.n === 1 ? "venta cancelada" : "ventas canceladas"} por ${fmtT(f.canceladas.importe)}: no cuentan. ${f.canceladas.lista.slice(0, 12).map(x => `${diaCorto(x.fecha)} ${x.folio} (${x.motivo})`).join("; ")}.`);
    if (f.corregidas.length) n.push(`Forma de pago corregida: ${f.corregidas.map(x => `${diaCorto(x.fecha)} ${x.folio}: ${x.antes} → ${x.ahora} (${x.motivo})`).join("; ")}.`);
    S.push({ titulo: SECCIONES.formas, tabla: { columnas: [{ t: "Forma de pago" }, { t: "Ventas", num: true }, { t: "Vendido", num: true }], filas: f.filas.map(x => [x.nombre, String(x.tickets), $(x.ventas)]), total: ["Total", String(f.total.tickets), $(f.total.ventas)] }, notas: n });
  }
  if (rep.cobranza) {
    const c = rep.cobranza;
    if (!c.porCliente.length) S.push({ vacia: "Lo cobrado de notas: no se cobró ninguna nota en la app en el periodo." });
    else S.push({ titulo: "Lo cobrado de notas en el periodo", tabla: { columnas: [{ t: "Cliente" }, { t: "Cobros", num: true }, { t: "Efectivo", num: true }, { t: "Transferencia", num: true }, { t: "Total", num: true }],
      filas: c.porCliente.map(x => [x.cliente, String(x.cobros), $(x.efectivo), $(x.transferencia), $(x.total)]), total: ["Total", String(c.porCliente.reduce((s, x) => s + x.cobros, 0)), $(c.porMedio.efectivo), $(c.porMedio.transferencia), $(c.cobrado)] },
      notas: c.porCliente.length ? [] : ["No se cobró ninguna nota en el periodo."] });
    if (rep.antesDelPaso) S.push({ vacia: noSeSabe("Lo que deben los clientes") });
    else S.push({ titulo: `Lo que deben al ${alCierre}`, sub: true, tabla: { columnas: [{ t: "Cliente" }, { t: "Notas", num: true }, { t: "La más vieja" }, { t: "Días", num: true }, { t: "Debe", num: true }],
      filas: c.deben.map(x => [x.cliente, String(x.notas), diaCorto(x.masVieja), String(x.dias), $(x.debe)]), total: ["Total", String(c.notas), "", "", $(c.debenTotal)] },
      notas: ["Sin límites ni plazos: es todo lo que se debe, de la nota más vieja a la más nueva. Incluye lo que ya se debía al pasar del programa anterior.", ...(rep.aviso ? [rep.aviso] : [])] });
  }
  if (rep.compras) {
    const c = rep.compras;
    if (!c.n) S.push({ vacia: `${SECCIONES.compras}: no hay compras registradas en la app en el periodo${c.pagos ? `; se pagaron ${fmtT(c.pagado)} a proveedores` : ""}.` });
    else S.push({ titulo: SECCIONES.compras, tabla: { columnas: [{ t: "Proveedor" }, { t: "Compras", num: true }, { t: "Kilos", num: true }, { t: "Caja", num: true }, { t: "Transferencia", num: true }, { t: "A crédito", num: true }, { t: "Total", num: true }],
      filas: c.porProveedor.map(x => [x.proveedor, String(x.compras), kg(x.kilos), $(x.caja), $(x.transferencia), $(x.credito), $(x.total)]),
      total: ["Total", String(c.n), kg(c.kilos), $(c.porPago.caja), $(c.porPago.transferencia), $(c.porPago.credito), $(c.total)] },
      notas: ["Comprar no es gasto: es mercancía; su costo entra a la cuenta cuando se vende o se merma.", ...(c.pagos ? [`En el periodo se pagaron ${fmtT(c.pagado)} a proveedores en ${c.pagos} ${c.pagos === 1 ? "pago" : "pagos"}.`] : [])] });
    if (c.porProducto.length) S.push({ titulo: "Lo comprado por producto", sub: true, tabla: { columnas: [{ t: "Producto" }, { t: "Kilos", num: true }, { t: "Precio prom.", num: true }, { t: "Total", num: true }], filas: c.porProducto.map(x => [x.producto, kg(x.kilos), x.precio == null ? nada : $(x.precio), $(x.total)]), total: ["Total", kg(c.kilos), "", $(c.total)] } });
    if (rep.antesDelPaso) S.push({ vacia: noSeSabe("Lo que se les debe a proveedores") });
    else S.push({ titulo: `Lo que se les debe a proveedores al ${alCierre}`, sub: true, tabla: { columnas: [{ t: "Proveedor" }, { t: "Comprado a crédito", num: true }, { t: "Pagado", num: true }, { t: "Se debe", num: true }],
      filas: c.seDebe.map(x => [x.proveedor, $(x.comprado), $(x.pagado), $(x.debe)]), total: ["Total", "", "", $(c.seDebeTotal)] }, notas: c.seDebe.length ? [] : ["No se les debe nada."] });
  }
  if (rep.gastos) {
    const g = rep.gastos;
    if (!g.n) S.push({ vacia: `${SECCIONES.gastos}: no hay gastos registrados en la app en el periodo.` });
    else S.push({ titulo: SECCIONES.gastos, tabla: { columnas: [{ t: "Categoría" }, { t: "Movimientos", num: true }, { t: "Total", num: true }], filas: g.porCategoria.map(x => [x.categoria, String(x.movimientos), $(x.total)]), total: ["Total", String(g.n), $(g.total)] },
      notas: [`De la caja ${fmtT(g.porOrigen.caja)} · por transferencia ${fmtT(g.porOrigen.transferencia)} · de la bolsa de alguien ${fmtT(g.porOrigen.otro)}.${g.sinPagar > 0.004 ? ` Sin pagar todavía: ${fmtT(g.sinPagar)}.` : ""} La nómina de la bodega cuenta aquí una vez (lo entregado y los adelantos).`] });
    if (g.lista.length) S.push({ titulo: "Cada gasto", sub: true, tabla: { columnas: [{ t: "Día" }, { t: "Categoría" }, { t: "Qué fue" }, { t: "De dónde" }, { t: "Importe", num: true }], filas: g.lista.map(x => [diaCorto(x.fecha), x.categoria, x.comentario, x.origen, $(x.monto)]), total: ["Total", "", "", "", $(g.total)] } });
  }
  if (rep.caja && !k0(rep.caja)) S.push({ vacia: `${SECCIONES.caja}: no entró ni salió efectivo registrado en la app en el periodo, y no se cerró ningún día.` });
  else if (rep.caja) {
    const k = rep.caja, f = [["Ventas en efectivo", $(k.entra.ventas)], ["Cobros de notas en efectivo", $(k.entra.cobros)], { subtotal: true, celdas: ["Entró a la caja", $(k.entro)] },
      ["Gastos pagados de la caja", $(-k.sale.gastos)], ["Compras pagadas de la caja", $(-k.sale.compras)], ["Pagos a proveedores de la caja", $(-k.sale.pagos)],
      ...Object.entries(DESTINOS_DE_RETIRO).filter(([x]) => k.sale.retiros[x]).map(([x, lb]) => [lb, $(-k.sale.retiros[x])]), { subtotal: true, celdas: ["Salió de la caja", $(-k.salio)] }];
    const n = [`Transferencias que cayeron a la cuenta (no pasan por la caja): ${fmtT(k.transferencias)}.`,
      k.cierres ? `${k.cierres} ${k.cierres === 1 ? "día cerrado" : "días cerrados"}; ${k.diferencias.length ? `con diferencia: ${k.diferencias.map(x => `${diaCorto(x.fecha)} ${fmtT(x.diferencia)}${x.comentario ? ` (${x.comentario})` : ""}`).join("; ")}. Suma de diferencias ${fmtT(k.diferenciaTotal)}.` : "todos sin diferencia."}` : "Ningún día cerrado en el periodo."];
    S.push({ titulo: SECCIONES.caja, tabla: { columnas: [{ t: "Concepto" }, { t: "Importe", num: true }], filas: f, total: ["Movimiento neto del efectivo", $(k.neto)] }, notas: n });
  }
  if (rep.existencias && rep.antesDelPaso) S.push({ vacia: `Existencias al ${alCierre}: no se sabe; la mercancía se empezó a llevar en la app hasta el ${diaCorto(rep.antesDelPaso)}.` });
  else if (rep.existencias) {
    const e = rep.existencias;
    if (e.sinContar === e.filas.length) S.push({ vacia: `${SECCIONES.existencias}: ninguno de los ${e.filas.length} productos se ha contado ni ha tenido entradas en la app; no se sabe cuánto hay (no es cero). Se arregla con un conteo en Existencias.` });
    else
    S.push({ titulo: `${SECCIONES.existencias} (${rep.corte ? diaCorto(rep.corte) : "hoy"})`, tabla: { columnas: [{ t: "Producto" }, { t: "De quién" }, { t: "Kilos", num: true }, { t: "Costo prom.", num: true }, { t: "Valor", num: true }],
      filas: e.filas.map(x => [x.producto, x.clase === "rancho" ? "Rancho" : "Terceros", x.seSabe ? kg(x.kilos) : "sin contar", x.costo == null ? nada : $(x.costo), x.valor == null ? nada : $(x.valor)]),
      total: ["Valor de lo de terceros", "", "", "", $(e.valorTerceros)] },
      notas: ["La existencia se calcula de compras, entradas, ventas, ajustes y conteos. Lo del rancho no lleva valor aquí (está en consignación; su costo vive en el rancho).",
        ...(e.sinContar ? [`${e.sinContar} ${e.sinContar === 1 ? "producto" : "productos"} sin contar: no se sabe cuánto hay (no es cero).`] : []), ...(e.sinCosto ? [`${e.sinCosto} de terceros con existencia y sin costo conocido: no se valúan.`] : [])] });
  }
  if (rep.antes && !rep.antes.dias && !rep.antes.completos.length) S.push({ vacia: `${SECCIONES.antes}: no hay nada de ese periodo.` });
  else if (rep.antes) {
    const a = rep.antes;
    SA.push({ titulo: SECCIONES.antes, tabla: { columnas: [{ t: "Mes" }, { t: "Días", num: true }, { t: "Tickets", num: true }, { t: "Vendido", num: true }, { t: "Del rancho", num: true }, { t: "De terceros", num: true }, { t: "Gastos", num: true }],
      filas: a.meses.map(y => [`${mesEnPalabras(y.mes)}${y.completo ? "" : " (parte)"}`, String(y.dias), String(y.dias ? y.tickets : y.h?.tickets ?? 0), $(y.dias ? y.ventas : y.h?.ventas), y.h ? $(y.h.rancho) : nada, y.h ? $(y.h.terceros) : nada, y.h ? $(y.h.gastos) : nada]),
      total: ["Total", String(a.dias), String(a.tickets), $(a.ventas), a.completos.length ? $(a.rancho) : nada, a.completos.length ? $(a.terceros) : nada, a.completos.length ? $(a.gastos) : nada] },
      notas: ["Es lo que registró el programa anterior de la bodega: historia, no entra a ninguna cuenta de esta hoja: ni al resultado, ni a la caja, ni a lo que la bodega y el rancho se deben.",
        `Vendido es la suma de cada día${a.ultimo ? ` (el último que trae el respaldo es el ${diaCorto(a.ultimo)})` : ""}. Del rancho, de terceros, gastos, formas de pago y productos sólo vienen por mes completo: un mes que el periodo toma a medias dice «(parte)» y no los lleva.`,
        ...(a.sinOrigen > 1 ? [`De ${fmtT(a.sinOrigen)} el programa no dice de quién era el producto (ventas de antes de que llevara inventario).`] : []),
        ...(Object.keys(a.formas).length ? [`Formas de pago de los meses completos: ${Object.entries(a.formas).filter(([, v]) => v).map(([f, v]) => `${(FORMAS_DE_PAGO[f] || f).toLowerCase()} ${fmtT(v)}`).join(" · ")}.`] : [])] });
    if (a.productos.length) SA.push({ titulo: "Programa anterior: lo vendido por producto (meses completos)", sub: true, tabla: { columnas: [{ t: "Producto" }, { t: "De quién" }, { t: "Kilos", num: true }, { t: "Precio prom.", num: true }, { t: "Vendido", num: true }],
      filas: a.productos.map(x => [x.producto, x.origen === "rancho" ? "Rancho" : x.origen === "terceros" ? "Terceros" : "Sin decir", kg(x.kilos), x.precio == null ? nada : $(x.precio), $(x.importe)]), total: ["Total", "", kg(a.productos.reduce((t, x) => t + x.kilos, 0)), "", $(suma(a.productos, "importe"))] } });
    if (a.clientes.length) SA.push({ titulo: "Programa anterior: quién vino más días", sub: true, tabla: { columnas: [{ t: "Cliente" }, { t: "Días que compró", num: true }], filas: a.clientes.map(x => [x.nombre, String(x.dias)]) },
      notas: ["Sin el cliente general. Los primeros 25."] });
  }
  if (rep.excel && rep.excel.meses.length) {
    const x = rep.excel, t = x.total, v = (n) => (n == null ? nada : $(n)), mesDe = (y) => `${mesEnPalabras(y.mes)}${y.completo ? "" : " (parte)"}`;
    SA.push({ titulo: SECCIONES.excel, tabla: { columnas: [{ t: "Mes" }, { t: "Días", num: true }, { t: "Vendido", num: true }, { t: "Compras a prov.", num: true }, { t: "Abonos a prov.", num: true }, { t: "Gastos", num: true }, { t: "Sueldos", num: true }, { t: "Lonches", num: true }],
      filas: x.meses.map(y => [mesDe(y), String(y.dias), v(y.total.ventas), v(y.total.provCompra), v(y.total.provAbono), v(y.total.gastos), v(y.total.sueldos), v(y.total.lonches)]),
      total: ["Total", String(x.dias), v(t.ventas), v(t.provCompra), v(t.provAbono), v(t.gastos), v(t.sueldos), v(t.lonches)] },
      notas: ["Es lo que la bodega anotó en su libro de Excel de cada mes: historia. No entra a ninguna cuenta de esta hoja: ni al resultado, ni a la caja, ni a lo que la bodega y el rancho se deben, y no se suma con lo del programa anterior (son dos registros de las mismas ventas).",
        "Cada cifra es la suma de los días que caen en el periodo, como vienen en la hoja CONCENTRADO. Un mes que el periodo toma a medias, o que el libro todavía no termina, dice «(parte)».",
        ...(x.alInicio && x.alCierre ? [`Según el informe de cada libro: el inventario valía ${fmtT(x.alInicio.inventarioInicial)} al empezar ${mesEnPalabras(x.alInicio.mes)} y ${fmtT(x.alCierre.inventarioFinal)} al cerrar ${mesEnPalabras(x.alCierre.mes)}; a proveedores se les debía ${fmtT(x.alInicio.provSaldoInicial)} y ${fmtT(x.alCierre.provSaldoFinal)}${x.alCierre.clientesSaldoFinal != null ? `; los clientes debían ${x.alInicio.clientesSaldoInicial != null ? fmtT(x.alInicio.clientesSaldoInicial) : "(no lo dice)"} y ${fmtT(x.alCierre.clientesSaldoFinal)}` : ""}.`] : []),
        ...x.meses.flatMap(y => (y.avisos || []).map(a => `${mesEnPalabras(y.mes)}: ${a}`)).slice(0, 12)] });
    if (t.ranchoPrestamo != null || t.ranchoCompra != null || t.ranchoAbono != null) SA.push({ titulo: "Excel: la cuenta con el rancho, como la llevaba el libro", sub: true,
      tabla: { columnas: [{ t: "Mes" }, { t: "Préstamos del rancho", num: true }, { t: "Compras al rancho", num: true }, { t: "Abonos al rancho", num: true }],
        filas: x.meses.map(y => [mesDe(y), v(y.total.ranchoPrestamo), v(y.total.ranchoCompra), v(y.total.ranchoAbono)]), total: ["Total", v(t.ranchoPrestamo), v(t.ranchoCompra), v(t.ranchoAbono)] },
      notas: ["Con las palabras del libro: lo que «compró» al rancho es el producto del rancho que recibió, y lo que le «abonó», lo que le entregó o cayó a la cuenta de la familia. Los primeros libros de 2025 sólo traen los préstamos."] });
    if (t.efectivo != null || t.transferencia != null) SA.push({ titulo: "Excel: cómo se cobró", sub: true,
      tabla: { columnas: [{ t: "Mes" }, { t: "Efectivo", num: true }, { t: "Transferencia", num: true }, { t: "Vendido a crédito", num: true }, { t: "Abonos de clientes", num: true }],
        filas: x.meses.map(y => [mesDe(y), v(y.total.efectivo), v(y.total.transferencia), v(y.total.creditos), v(y.total.abonos)]), total: ["Total", v(t.efectivo), v(t.transferencia), v(t.creditos), v(t.abonos)] },
      notas: ["De la hoja de cada día. El efectivo y la transferencia incluyen lo que los clientes abonaron ese día, así que no suman lo vendido."] });
    if (x.productos.length) SA.push({ titulo: "Excel: lo vendido por producto (meses completos)", sub: true,
      tabla: { columnas: [{ t: "Producto" }, { t: "Kilos", num: true }, { t: "Vendido", num: true }, { t: "Merma (kg)", num: true }],
        filas: x.productos.map(p => [p.nombre, kg(p.kilos), p.importe == null ? nada : $(p.importe), p.merma ? kg(p.merma) : nada]), total: ["Total", kg(x.productos.reduce((s, p) => s + p.kilos, 0)), x.productos.some(p => p.importe != null) ? $(x.productos.reduce((s, p) => sumarDinero(s, p.importe || 0), 0)) : nada, kg(x.productos.reduce((s, p) => s + (p.merma || 0), 0))] },
      notas: [...(x.productos.some(p => p.sinImporte || p.importe == null) ? ["Los libros hasta enero de 2026 traen los kilos de cada producto pero no su importe: donde falta, el importe sólo suma los meses que sí lo dicen."] : [])] });
    if (x.proveedores.length) SA.push({ titulo: "Excel: proveedores (meses completos)", sub: true,
      tabla: { columnas: [{ t: "Proveedor" }, { t: "Compras", num: true }, { t: "Abonos", num: true }, { t: "Saldo al cierre", num: true }],
        filas: x.proveedores.map(p => [p.nombre, $(p.compras), $(p.abonos), p.saldoFinal == null ? nada : $(p.saldoFinal)]), total: ["Total", $(suma(x.proveedores, "compras")), $(suma(x.proveedores, "abonos")), ""] },
      notas: ["De la hoja PROVEEDORES de cada libro. El saldo es el del último mes completo del periodo en que aparece cada uno."] });
  } else if (rep.excel) vacias.push(`${SECCIONES.excel}: no hay ningún libro de ese periodo.`);
  if (rep.rancho && rep.antesDelPaso) S.push({ vacia: noSeSabe("La cuenta con el rancho") });
  else if (rep.rancho) {
    const r = rep.rancho;
    S.push({ titulo: SECCIONES.rancho, tabla: { columnas: [{ t: "En el periodo" }, { t: "Importe", num: true }], filas: Object.entries(CLASES_DE_CUENTA).filter(([k]) => Math.abs(r.enPeriodo[k]) > 0.004).map(([k, lb]) => [lb, $(r.enPeriodo[k])]),
      total: [r.saldo > 0.004 ? `Al cierre la bodega le debe al rancho` : r.saldo < -0.004 ? "Al cierre el rancho tiene de la bodega" : "Al cierre están a mano", $(Math.abs(r.saldo))] },
      notas: [...(r.porCobrarDelRancho > 0.004 ? [`Además hay ${fmtT(r.porCobrarDelRancho)} de producto del rancho vendido a crédito sin cobrar: entra a la cuenta cuando se cobre.`] : []),
        ...(r.aparte.alBanco > 0 || r.aparte.deSuBolsa > 0 ? [`No se cuenta porque no se sabe de quién es: ${[r.aparte.alBanco > 0 && `${fmtT(r.aparte.alBanco)} depositados al banco`, r.aparte.deSuBolsa > 0 && `${fmtT(r.aparte.deSuBolsa)} de gastos puestos de la bolsa de alguien`].filter(Boolean).join(" y ")}.`] : [])] });
  }
  // Sin ventas en la app, lo del programa anterior es lo principal y va primero; con ventas, al final.
  if (sinVentasApp) S0.unshift(...SA); else S0.push(...SA);
  if (vacias.length) S0.push({ titulo: "Sin movimientos en la app en el periodo", notas: vacias });
  if (sinVentasApp && rep.antes?.dias) notas.push("En el periodo no hay ventas en la app: la bodega todavía vende en el programa anterior. Lo de ese programa va en su parte, aparte.");
  notas.push("Cada cifra sale de lo registrado en el punto de venta; lo cancelado no cuenta. Lo de terceros se cuesta a lo que costaba el día que salió; una compra posterior no lo cambia.");
  return { titulo: `Reporte de la bodega${rep.negocio ? ` · ${rep.negocio}` : ""}`, periodo: rep.periodo, secciones: S0, notas };
}
const k0 = (k) => k.entro || k.salio || k.transferencias || k.cierres;
function fmtT(n) { const v = Number(n) || 0, a = Math.abs(v); return `${v < 0 ? "−" : ""}$${a.toLocaleString("es-MX", { minimumFractionDigits: a % 1 ? 2 : 0, maximumFractionDigits: 2 })}`; }
