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
  existenciasDeBodega, cierresGuardados,
} from "./bodega.js";
import { resultadoDeLaBodega, cuentaConElRancho, costosDelRancho, costoDelRanchoEn, llaveDeRancho, CLASES_DE_CUENTA } from "./cuentaBodega.js";
import { mesEnPalabras } from "./reportesPdf.js";

const r3 = (n) => Math.round(Number(n || 0) * 1000) / 1000;
const centavos = (n) => Math.round(Number(n) * 100) / 100;
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const diaCorto = (f) => { const [a, m, d] = String(f || "").split("-"); return d ? `${Number(d)} ${MESES[Number(m) - 1]} ${a}` : ""; };
const lunesDe = (f) => sumarDias(f, -((new Date(`${f}T12:00:00`).getDay() + 6) % 7));
const enRango = (f, desde, hasta) => (!desde || f >= desde) && (!hasta || f <= hasta);
const suma = (l, k = "monto") => l.reduce((s, x) => sumarDinero(s, Number(x[k]) || 0), 0);

export const AGRUPAR_VENTAS = {
  producto: "Producto", grupo: "Producto (todos sus calibres)", categoria: "Categoría", clase: "De quién es", cliente: "Cliente",
  forma: "Forma de pago", quien: "Quién vendió", dia: "Día", semana: "Semana", mes: "Mes",
};
export const SECCIONES = {
  resultado: "Cómo le fue a la bodega", ventas: "Lo vendido", clientes: "Por cliente", formas: "Por forma de pago",
  cobranza: "Cobranza y lo que deben", compras: "Compras y proveedores", gastos: "Gastos", caja: "El efectivo de la caja",
  existencias: "Existencias al cierre", rancho: "La cuenta con el rancho",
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
  const S = [], notas = [];
  const conCosto = rep.conCostoDelRancho;
  if (rep.resultado) {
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
  if (rep.ventas) {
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
  if (rep.clientes) {
    const c = rep.clientes;
    const filas = [...c.filas.map(x => [x.nombre, kg(x.kilos), String(x.tickets), $(x.ventas), x.deja == null ? nada : $(x.deja), x.debe ? $(x.debe) : nada]),
      ...c.soloDeben.map(x => [`${x.cliente} (no compró en el periodo)`, "", "", nada, nada, $(x.debe)])];
    S.push({ titulo: SECCIONES.clientes, tabla: { columnas: [{ t: "Cliente" }, { t: "Kilos", num: true }, { t: "Ventas", num: true }, { t: "Vendido", num: true }, { t: "Deja", num: true }, { t: "Debe al cierre", num: true }], filas,
      total: ["Total", kg(c.total.kilos), String(c.total.tickets), $(c.total.ventas), c.total.deja == null ? nada : $(c.total.deja), $(suma([...c.filas, ...c.soloDeben], "debe"))] } });
  }
  if (rep.formas) {
    const f = rep.formas, n = [];
    if (f.canceladas.n) n.push(`${f.canceladas.n} ${f.canceladas.n === 1 ? "venta cancelada" : "ventas canceladas"} por ${fmtT(f.canceladas.importe)}: no cuentan. ${f.canceladas.lista.slice(0, 12).map(x => `${diaCorto(x.fecha)} ${x.folio} (${x.motivo})`).join("; ")}.`);
    if (f.corregidas.length) n.push(`Forma de pago corregida: ${f.corregidas.map(x => `${diaCorto(x.fecha)} ${x.folio}: ${x.antes} → ${x.ahora} (${x.motivo})`).join("; ")}.`);
    S.push({ titulo: SECCIONES.formas, tabla: { columnas: [{ t: "Forma de pago" }, { t: "Ventas", num: true }, { t: "Vendido", num: true }], filas: f.filas.map(x => [x.nombre, String(x.tickets), $(x.ventas)]), total: ["Total", String(f.total.tickets), $(f.total.ventas)] }, notas: n });
  }
  if (rep.cobranza) {
    const c = rep.cobranza;
    S.push({ titulo: "Lo cobrado de notas en el periodo", tabla: { columnas: [{ t: "Cliente" }, { t: "Cobros", num: true }, { t: "Efectivo", num: true }, { t: "Transferencia", num: true }, { t: "Total", num: true }],
      filas: c.porCliente.map(x => [x.cliente, String(x.cobros), $(x.efectivo), $(x.transferencia), $(x.total)]), total: ["Total", String(c.porCliente.reduce((s, x) => s + x.cobros, 0)), $(c.porMedio.efectivo), $(c.porMedio.transferencia), $(c.cobrado)] },
      notas: c.porCliente.length ? [] : ["No se cobró ninguna nota en el periodo."] });
    S.push({ titulo: `Lo que deben al ${rep.corte ? diaCorto(rep.corte) : "día de hoy"}`, sub: true, tabla: { columnas: [{ t: "Cliente" }, { t: "Notas", num: true }, { t: "La más vieja" }, { t: "Días", num: true }, { t: "Debe", num: true }],
      filas: c.deben.map(x => [x.cliente, String(x.notas), diaCorto(x.masVieja), String(x.dias), $(x.debe)]), total: ["Total", String(c.notas), "", "", $(c.debenTotal)] },
      notas: ["Sin límites ni plazos: es todo lo que se debe, de la nota más vieja a la más nueva. Incluye lo que ya se debía al pasar del programa anterior."] });
  }
  if (rep.compras) {
    const c = rep.compras;
    S.push({ titulo: SECCIONES.compras, tabla: { columnas: [{ t: "Proveedor" }, { t: "Compras", num: true }, { t: "Kilos", num: true }, { t: "Caja", num: true }, { t: "Transferencia", num: true }, { t: "A crédito", num: true }, { t: "Total", num: true }],
      filas: c.porProveedor.map(x => [x.proveedor, String(x.compras), kg(x.kilos), $(x.caja), $(x.transferencia), $(x.credito), $(x.total)]),
      total: ["Total", String(c.n), kg(c.kilos), $(c.porPago.caja), $(c.porPago.transferencia), $(c.porPago.credito), $(c.total)] },
      notas: ["Comprar no es gasto: es mercancía; su costo entra a la cuenta cuando se vende o se merma.", ...(c.pagos ? [`En el periodo se pagaron ${fmtT(c.pagado)} a proveedores en ${c.pagos} ${c.pagos === 1 ? "pago" : "pagos"}.`] : [])] });
    if (c.porProducto.length) S.push({ titulo: "Lo comprado por producto", sub: true, tabla: { columnas: [{ t: "Producto" }, { t: "Kilos", num: true }, { t: "Precio prom.", num: true }, { t: "Total", num: true }], filas: c.porProducto.map(x => [x.producto, kg(x.kilos), x.precio == null ? nada : $(x.precio), $(x.total)]), total: ["Total", kg(c.kilos), "", $(c.total)] } });
    S.push({ titulo: `Lo que se les debe a proveedores al ${rep.corte ? diaCorto(rep.corte) : "día de hoy"}`, sub: true, tabla: { columnas: [{ t: "Proveedor" }, { t: "Comprado a crédito", num: true }, { t: "Pagado", num: true }, { t: "Se debe", num: true }],
      filas: c.seDebe.map(x => [x.proveedor, $(x.comprado), $(x.pagado), $(x.debe)]), total: ["Total", "", "", $(c.seDebeTotal)] }, notas: c.seDebe.length ? [] : ["No se les debe nada."] });
  }
  if (rep.gastos) {
    const g = rep.gastos;
    S.push({ titulo: SECCIONES.gastos, tabla: { columnas: [{ t: "Categoría" }, { t: "Movimientos", num: true }, { t: "Total", num: true }], filas: g.porCategoria.map(x => [x.categoria, String(x.movimientos), $(x.total)]), total: ["Total", String(g.n), $(g.total)] },
      notas: [`De la caja ${fmtT(g.porOrigen.caja)} · por transferencia ${fmtT(g.porOrigen.transferencia)} · de la bolsa de alguien ${fmtT(g.porOrigen.otro)}.${g.sinPagar > 0.004 ? ` Sin pagar todavía: ${fmtT(g.sinPagar)}.` : ""} La nómina de la bodega cuenta aquí una vez (lo entregado y los adelantos).`] });
    if (g.lista.length) S.push({ titulo: "Cada gasto", sub: true, tabla: { columnas: [{ t: "Día" }, { t: "Categoría" }, { t: "Qué fue" }, { t: "De dónde" }, { t: "Importe", num: true }], filas: g.lista.map(x => [diaCorto(x.fecha), x.categoria, x.comentario, x.origen, $(x.monto)]), total: ["Total", "", "", "", $(g.total)] } });
  }
  if (rep.caja) {
    const k = rep.caja, f = [["Ventas en efectivo", $(k.entra.ventas)], ["Cobros de notas en efectivo", $(k.entra.cobros)], { subtotal: true, celdas: ["Entró a la caja", $(k.entro)] },
      ["Gastos pagados de la caja", $(-k.sale.gastos)], ["Compras pagadas de la caja", $(-k.sale.compras)], ["Pagos a proveedores de la caja", $(-k.sale.pagos)],
      ...Object.entries(DESTINOS_DE_RETIRO).filter(([x]) => k.sale.retiros[x]).map(([x, lb]) => [lb, $(-k.sale.retiros[x])]), { subtotal: true, celdas: ["Salió de la caja", $(-k.salio)] }];
    const n = [`Transferencias que cayeron a la cuenta (no pasan por la caja): ${fmtT(k.transferencias)}.`,
      k.cierres ? `${k.cierres} ${k.cierres === 1 ? "día cerrado" : "días cerrados"}; ${k.diferencias.length ? `con diferencia: ${k.diferencias.map(x => `${diaCorto(x.fecha)} ${fmtT(x.diferencia)}${x.comentario ? ` (${x.comentario})` : ""}`).join("; ")}. Suma de diferencias ${fmtT(k.diferenciaTotal)}.` : "todos sin diferencia."}` : "Ningún día cerrado en el periodo."];
    S.push({ titulo: SECCIONES.caja, tabla: { columnas: [{ t: "Concepto" }, { t: "Importe", num: true }], filas: f, total: ["Movimiento neto del efectivo", $(k.neto)] }, notas: n });
  }
  if (rep.existencias) {
    const e = rep.existencias;
    S.push({ titulo: `${SECCIONES.existencias} (${rep.corte ? diaCorto(rep.corte) : "hoy"})`, tabla: { columnas: [{ t: "Producto" }, { t: "De quién" }, { t: "Kilos", num: true }, { t: "Costo prom.", num: true }, { t: "Valor", num: true }],
      filas: e.filas.map(x => [x.producto, x.clase === "rancho" ? "Rancho" : "Terceros", x.seSabe ? kg(x.kilos) : "sin contar", x.costo == null ? nada : $(x.costo), x.valor == null ? nada : $(x.valor)]),
      total: ["Valor de lo de terceros", "", "", "", $(e.valorTerceros)] },
      notas: ["La existencia se calcula de compras, entradas, ventas, ajustes y conteos. Lo del rancho no lleva valor aquí (está en consignación; su costo vive en el rancho).",
        ...(e.sinContar ? [`${e.sinContar} ${e.sinContar === 1 ? "producto" : "productos"} sin contar: no se sabe cuánto hay (no es cero).`] : []), ...(e.sinCosto ? [`${e.sinCosto} de terceros con existencia y sin costo conocido: no se valúan.`] : [])] });
  }
  if (rep.rancho) {
    const r = rep.rancho;
    S.push({ titulo: SECCIONES.rancho, tabla: { columnas: [{ t: "En el periodo" }, { t: "Importe", num: true }], filas: Object.entries(CLASES_DE_CUENTA).filter(([k]) => Math.abs(r.enPeriodo[k]) > 0.004).map(([k, lb]) => [lb, $(r.enPeriodo[k])]),
      total: [r.saldo > 0.004 ? `Al cierre la bodega le debe al rancho` : r.saldo < -0.004 ? "Al cierre el rancho tiene de la bodega" : "Al cierre están a mano", $(Math.abs(r.saldo))] },
      notas: [...(r.porCobrarDelRancho > 0.004 ? [`Además hay ${fmtT(r.porCobrarDelRancho)} de producto del rancho vendido a crédito sin cobrar: entra a la cuenta cuando se cobre.`] : []),
        ...(r.aparte.alBanco > 0 || r.aparte.deSuBolsa > 0 ? [`No se cuenta porque no se sabe de quién es: ${[r.aparte.alBanco > 0 && `${fmtT(r.aparte.alBanco)} depositados al banco`, r.aparte.deSuBolsa > 0 && `${fmtT(r.aparte.deSuBolsa)} de gastos puestos de la bolsa de alguien`].filter(Boolean).join(" y ")}.`] : [])] });
  }
  notas.push("Cada cifra sale de lo registrado en el punto de venta; lo cancelado no cuenta. Lo de terceros se cuesta a lo que costaba el día que salió; una compra posterior no lo cambia.");
  return { titulo: `Reporte de la bodega${rep.negocio ? ` · ${rep.negocio}` : ""}`, periodo: rep.periodo, secciones: S, notas };
}
function fmtT(n) { const v = Number(n) || 0, a = Math.abs(v); return `${v < 0 ? "−" : ""}$${a.toLocaleString("es-MX", { minimumFractionDigits: a % 1 ? 2 : 0, maximumFractionDigits: 2 })}`; }
