// ═════════════════════════════════════════════════════════════════
//  LA BODEGA COMO CÉLULA Y SU CUENTA CON EL RANCHO (Luis, 12–13 dic; etapa 5 del punto de venta, docs/POS.md)
//
//  Aquí no se captura casi nada: se JUNTA lo que el punto de venta ya registró (bodega.js) y se dice de dos formas.
//
//  1) LA CUENTA RANCHO ↔ BODEGA. El rancho NO es un proveedor: su producto está en consignación y no hay venta
//     interna. Lo que la bodega le debe al rancho es lo que YA COBRÓ por producto del rancho; lo que el rancho ya
//     tiene es el dinero de la bodega que cayó de su lado (las transferencias de los clientes caen a la cuenta de la
//     familia; el efectivo que se llevó al rancho). Y lo que la familia pagó por transferencia a nombre de la bodega
//     (una compra a un tercero, un proveedor, un gasto) es dinero que el rancho puso. El saldo es la suma, con signo.
//     El efectivo depositado al banco cae a esa misma cuenta (lo dijo la bodega, 14 dic): cuenta igual que el que
//     se llevó al rancho. Lo que alguien puso de su bolsa NO se cuenta: no se sabe de quién es, y se dice.
//
//  2) EL RESULTADO DE LA BODEGA. Lo de terceros: venta menos lo que costaba ESE día (costo promedio de entonces).
//     Lo del rancho: venta menos su costo por kilo, que NO vive en la bodega: lo dice la administración del rancho
//     (`rancho_costo_kilo`, por categoría y con fecha; es provisional hasta que cierre el ciclo, y cambiarlo es otro
//     hecho de ahí en adelante). Sin ese costo, la utilidad de lo del rancho "no se sabe": nunca se supone cero.
//     Los gastos de la bodega van aparte. Las mermas de terceros se valúan a lo que costaban ese día.
//
//  Nada de esto entra a las cuentas del rancho (resultado.js, flujo, cierre de mes): son vistas. Hay prueba.
// ═════════════════════════════════════════════════════════════════
import { nuevoEvento, vigentes } from "./eventos.js";
import { sumarDinero, multiplicarDinero, fechaDicha } from "./calculos.js";
import {
  T_RETIRO, T_AJUSTE, ventasDe, cobrosDe, gastosDe, comprasDe, pagosAProveedoresDe, catalogoDeBodega, costosAlSalir,
  existenciasDeBodega,
  T_SALDO_RANCHO,
} from "./bodega.js";

export const T_COSTO_RANCHO = "rancho_costo_kilo";
const limpio = (s) => String(s || "").trim().replace(/\s+/g, " ");
const sinAcentos = (s) => limpio(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const centavos = (n) => Math.round(Number(n) * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const numero = (v) => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) ? n : NaN; };
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || "");
const enRango = (f, desde, hasta) => (!desde || f >= desde) && (!hasta || f <= hasta);
const dias = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000);
// De qué producto del rancho se habla: su categoría (Ajo) o, si no tiene, su nombre.
export const llaveDeRancho = (r) => sinAcentos(r?.categoria || r?.nombre || "");
const nombreDeRancho = (r) => limpio(r?.categoria || r?.nombre || "");

// ── El costo por kilo del producto del rancho: lo dice una persona, con fecha ───────────────────────────────
export function decirCostoDelRancho({ categoria, costo, desde, nota = "", quien, cuando, fecha, azar }) {
  const c = limpio(categoria);
  if (c.length < 2) return { ok: false, dice: "Falta de qué producto del rancho es ese costo." };
  const n = numero(costo);
  if (!(n > 0)) return { ok: false, dice: "Falta el costo por kilo." };
  if (!esFecha(desde)) return { ok: false, dice: "Falta desde qué día vale ese costo." };
  if (limpio(nota).length < 3) return { ok: false, dice: "Falta decir de dónde sale ese costo (cómo se calculó)." };
  return { ok: true, evento: nuevoEvento({ tipo: T_COSTO_RANCHO, cuando, fecha, quien, azar, datos: { categoria: c, llave: sinAcentos(c), costo: centavos(n), desde, nota: limpio(nota) } }) };
}
// Todos los costos dichos, del más nuevo al más viejo (el historial se queda).
export function costosDelRancho(eventos = []) {
  return vigentes(eventos).filter(e => e.tipo === T_COSTO_RANCHO)
    .map(e => ({ id: e.id, quien: e.quien?.nombre || "", cuando: e.cuando, ...e.datos }))
    .sort((a, b) => b.desde.localeCompare(a.desde) || String(b.cuando).localeCompare(String(a.cuando)));
}
// El que valía ESE día para esa categoría: el de «desde» más reciente que no pase de la fecha (a igual «desde», el último dicho).
export function costoDelRanchoEn(costos = [], llave, fecha) {
  return costos.find(c => c.llave === llave && c.desde <= fecha) || null;
}

// ── La cuenta rancho ↔ bodega ───────────────────────────────────────────────────────────────────
// Lo que de una venta es producto del rancho.
const delRanchoEn = (v) => (v.renglones || []).filter(r => r.clase === "rancho").reduce((s, r) => sumarDinero(s, r.importe), 0);

// Lo del rancho que ya se cobró de una venta cuando se lleva pagado `pagado`. Cada abono es la DIFERENCIA contra lo que ya
// iba: así, al terminar de pagar, la suma de los abonos es exacta lo del rancho (redondear cada abono dejaba centavos).
const suyoCobrado = (v, pagado) => !(v.total > 0) ? 0 : pagado >= v.total - 0.004 ? delRanchoEn(v) : centavos(pagado * delRanchoEn(v) / v.total);

export const CLASES_DE_CUENTA = {
  inicial: "Saldo con que se empezó (del programa anterior)",
  cobrado: "Cobrado por producto del rancho",
  transferencia: "Transferencias de clientes que cayeron a la cuenta de la familia",
  efectivo: "Efectivo que se llevó al rancho",
  pagado: "Pagado por transferencia a nombre de la bodega",
};
// Positivo = a favor del rancho (la bodega se lo debe). Negativo = el rancho ya lo tiene.
export function cuentaConElRancho(eventos = [], { hasta = "" } = {}) {
  const movs = [], pon = (fecha, clase, monto, dice, id) => { if (Math.abs(monto) > 0.004 && enRango(fecha, "", hasta)) movs.push({ id, fecha, clase, monto: centavos(monto), dice }); };
  // El saldo con que se empezó (Luis, 14 dic: «deja el saldo del programa»): vale el último dicho. Con signo: positivo,
  // la bodega le debía al rancho; negativo, el rancho ya tenía dinero de la bodega.
  const inicial = vigentes(eventos).filter(e => e.tipo === T_SALDO_RANCHO).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)) || a.id.localeCompare(b.id)).pop();
  if (inicial) pon(inicial.datos.corte, "inicial", inicial.datos.saldo, `Saldo al ${fechaDicha(inicial.datos.corte)}, como lo llevaba el programa anterior`, inicial.id);
  const ventas = ventasDe(eventos).filter(v => !v.cancelada), porId = new Map(ventas.map(v => [v.id, v]));
  for (const v of ventas) {
    const suyo = delRanchoEn(v), deContado = v.formaPago === "efectivo" || v.formaPago === "transferencia";
    if (deContado && suyo > 0) pon(v.fecha, "cobrado", suyo, `Venta ${v.folio} · ${v.cliente}`, `${v.id}|c`);
    if (v.formaPago === "transferencia") pon(v.fecha, "transferencia", -v.total, `Venta ${v.folio} · ${v.cliente}`, `${v.id}|t`);
  }
  const llevan = new Map();
  for (const c of cobrosDe(eventos)) {
    if (c.cancelado) continue;
    let suyo = 0;
    for (const p of c.partes || []) { const v = porId.get(p.ventaId); if (!v || !(v.total > 0)) continue; const antes = llevan.get(v.id) || 0, ya = sumarDinero(antes, p.monto); llevan.set(v.id, ya); suyo = sumarDinero(suyo, suyoCobrado(v, ya), -suyoCobrado(v, antes)); }
    if (suyo > 0) pon(c.fecha, "cobrado", suyo, `Cobro a ${c.cliente}`, `${c.id}|c`);
    if (c.medio === "transferencia") pon(c.fecha, "transferencia", -c.monto, `Cobro a ${c.cliente}`, `${c.id}|t`);
  }
  const aparte = { alBanco: 0, deSuBolsa: 0 };
  for (const e of vigentes(eventos)) {
    if (e.tipo !== T_RETIRO || !enRango(e.fecha, "", hasta)) continue;
    if (e.datos.destino === "rancho") pon(e.fecha, "efectivo", -e.datos.monto, e.datos.nota || "Se llevó al rancho", e.id);
    // El depósito al banco cae a la cuenta de la familia (lo dijo la bodega, 14 dic): también es dinero que el rancho ya tiene.
    else if (e.datos.destino === "banco") pon(e.fecha, "efectivo", -e.datos.monto, e.datos.nota || "Se depositó al banco", e.id);
  }
  for (const c of comprasDe(eventos)) if (!c.cancelada && c.pago === "transferencia") pon(c.fecha, "pagado", c.total, `Compra a ${c.proveedor}`, c.id);
  for (const p of pagosAProveedoresDe(eventos)) if (!p.cancelado && p.medio === "transferencia") pon(p.fecha, "pagado", p.monto, `Pago a ${p.proveedor}`, p.id);
  for (const g of gastosDe(eventos)) {
    if (g.cancelado || !enRango(g.fecha, "", hasta)) continue;
    if (g.origen === "transferencia" && g.pagado) pon(g.fecha, "pagado", g.monto, `Gasto: ${g.categoria}`, g.id);
    else if (g.origen === "otro") aparte.deSuBolsa = sumarDinero(aparte.deSuBolsa, g.monto);
  }
  movs.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  const por = Object.fromEntries(Object.keys(CLASES_DE_CUENTA).map(k => [k, 0]));
  for (const m of movs) por[m.clase] = sumarDinero(por[m.clase], m.monto);
  const saldo = movs.reduce((s, m) => sumarDinero(s, m.monto), 0);
  // Lo del rancho que ya se vendió y todavía no se cobra: aún no es deuda de la bodega.
  // (A una fecha: con lo cobrado HASTA esa fecha.)
  const cobradoA = new Map();
  for (const c of cobrosDe(eventos, { hasta })) if (!c.cancelado) for (const p of c.partes || []) cobradoA.set(p.ventaId, sumarDinero(cobradoA.get(p.ventaId) || 0, p.monto));
  let porCobrar = 0;
  for (const v of ventas) {
    if (v.formaPago === "efectivo" || v.formaPago === "transferencia" || !(v.total > 0) || !enRango(v.fecha, "", hasta)) continue;
    const falta = sumarDinero(v.total, -(cobradoA.get(v.id) || 0));
    if (falta > 0.004) porCobrar = sumarDinero(porCobrar, delRanchoEn(v), -suyoCobrado(v, sumarDinero(v.total, -falta)));
  }
  return { saldo, por, movimientos: movs, porCobrarDelRancho: porCobrar, aparte };
}

// ── El resultado de la bodega en un periodo ──────────────────────────────────────────────────────────
// `conCostoDelRancho: false` es lo que ve quien no tiene las cuentas del rancho: de lo del rancho, sólo lo vendido.
export function resultadoDeLaBodega(eventos = [], { desde = "", hasta = "", conCostoDelRancho = true } = {}) {
  const sale = costosAlSalir(eventos), costos = conCostoDelRancho ? costosDelRancho(eventos) : [];
  const ter = { ventas: 0, kilos: 0, costo: 0, sinCosto: 0 }, ran = { ventas: 0, kilos: 0, costo: 0, sinCosto: 0 }, porRancho = new Map();
  let tickets = 0;
  for (const v of ventasDe(eventos, { desde, hasta })) {
    if (v.cancelada) continue; tickets++;
    for (const r of v.renglones || []) {
      if (r.clase === "terceros") {
        ter.ventas = sumarDinero(ter.ventas, r.importe); ter.kilos += r.kilos;
        const c = sale.get(`${v.id}|${r.productoId}`);
        if (c == null) ter.sinCosto = sumarDinero(ter.sinCosto, r.importe); else ter.costo = sumarDinero(ter.costo, multiplicarDinero(c, r.kilos));
      } else if (r.clase === "rancho") {
        ran.ventas = sumarDinero(ran.ventas, r.importe); ran.kilos += r.kilos;
        const k = llaveDeRancho(r), f = porRancho.get(k) || { llave: k, nombre: nombreDeRancho(r), kilos: 0, ventas: 0, costo: 0, sinCosto: 0 };
        f.kilos += r.kilos; f.ventas = sumarDinero(f.ventas, r.importe);
        const c = costoDelRanchoEn(costos, k, v.fecha);
        if (!c) { f.sinCosto = sumarDinero(f.sinCosto, r.importe); ran.sinCosto = sumarDinero(ran.sinCosto, r.importe); }
        else { const x = multiplicarDinero(c.costo, r.kilos); f.costo = sumarDinero(f.costo, x); ran.costo = sumarDinero(ran.costo, x); }
        porRancho.set(k, f);
      }
    }
  }
  // Las mermas de terceros: lo que se perdió, a lo que costaba ese día. (La diferencia de un conteo no se valúa aquí.)
  const clase = new Map(catalogoDeBodega(eventos).map(p => [p.id, p.clase])), mermas = { kilos: 0, costo: 0, sinCosto: 0 };
  for (const e of vigentes(eventos)) {
    if (e.tipo !== T_AJUSTE || !enRango(e.fecha, desde, hasta) || clase.get(e.datos.productoId) !== "terceros") continue;
    if (!["merma", "no_se_sabe"].includes(e.datos.causa) || !(e.datos.kilos < 0)) continue;
    const k = -e.datos.kilos, c = sale.get(`${e.id}|${e.datos.productoId}`); mermas.kilos += k;
    if (c == null) mermas.sinCosto += k; else mermas.costo = sumarDinero(mermas.costo, multiplicarDinero(c, k));
  }
  const g = gastosDe(eventos, { desde, hasta }).filter(x => !x.cancelado), porCat = new Map();
  for (const x of g) porCat.set(x.categoria, sumarDinero(porCat.get(x.categoria) || 0, x.monto));
  const gastos = { total: g.reduce((s, x) => sumarDinero(s, x.monto), 0), porCategoria: [...porCat.entries()].map(([categoria, total]) => ({ categoria, total })).sort((a, b) => b.total - a.total) };
  const brutaTerceros = sumarDinero(ter.ventas, -ter.sinCosto, -ter.costo);          // sólo sobre lo que tiene costo
  const ranchoCompleto = conCostoDelRancho && ran.sinCosto < 0.005;
  const brutaRancho = conCostoDelRancho ? sumarDinero(ran.ventas, -ran.sinCosto, -ran.costo) : null;
  const propia = sumarDinero(brutaTerceros, -mermas.costo, -gastos.total);
  return {
    desde, hasta, tickets,
    terceros: { ...ter, kilos: r3(ter.kilos), bruta: brutaTerceros, completo: ter.sinCosto < 0.005 },
    rancho: { ...ran, kilos: r3(ran.kilos), bruta: brutaRancho, completo: ranchoCompleto, conCosto: conCostoDelRancho,
      filas: [...porRancho.values()].map(f => ({ ...f, kilos: r3(f.kilos), precio: f.kilos > 0 ? centavos(f.ventas / f.kilos) : null, bruta: conCostoDelRancho && f.sinCosto < 0.005 ? sumarDinero(f.ventas, -f.costo) : null })).sort((a, b) => b.ventas - a.ventas) },
    mermas: { ...mermas, kilos: r3(mermas.kilos), sinCosto: r3(mermas.sinCosto) }, gastos,
    ventas: sumarDinero(ter.ventas, ran.ventas),
    // La operación puramente de la bodega: comprar y vender lo de terceros, menos sus mermas y TODOS sus gastos.
    propia,
    // La célula entera: además, lo que dejó el producto del rancho vendido ahí. Sin su costo completo, no se sabe.
    celula: ranchoCompleto ? sumarDinero(propia, brutaRancho) : null,
  };
}

// ── Los dos canales del producto del rancho (sólo informa; no entra a ninguna cuenta) ──────────────────────────
// `ingresos`: lo que el rancho vendió (`ingresosContables`: la báscula, lo capturado y lo que tomó la bodega), con `fecha` y `monto`.
// Es la misma lista de Finanzas: lo que la bodega tomó antes de la app sale de sus libros (`delLibro`); lo de la app, de sus ventas.
export function porCanal({ eventos = [], ingresos = [], desde = "", hasta = "" } = {}) {
  const ventas = ventasDe(eventos, { desde, hasta }).filter(v => !v.cancelada);
  let importe = 0, kilos = 0, porCobrar = 0; const esperas = [];
  const ultimoCobro = new Map(), cobrado = new Map();
  for (const c of cobrosDe(eventos)) if (!c.cancelado) for (const p of c.partes || []) { cobrado.set(p.ventaId, sumarDinero(cobrado.get(p.ventaId) || 0, p.monto)); if (!ultimoCobro.get(p.ventaId) || c.fecha > ultimoCobro.get(p.ventaId)) ultimoCobro.set(p.ventaId, c.fecha); }
  for (const v of ventas) {
    const suyo = delRanchoEn(v); if (!(suyo > 0)) continue;
    importe = sumarDinero(importe, suyo); kilos += (v.renglones || []).filter(r => r.clase === "rancho").reduce((s, r) => s + r.kilos, 0);
    if (v.formaPago === "efectivo" || v.formaPago === "transferencia") esperas.push(0);
    else { const falta = sumarDinero(v.total, -(cobrado.get(v.id) || 0)); if (falta > 0.004) porCobrar = sumarDinero(porCobrar, suyo, -suyoCobrado(v, sumarDinero(v.total, -falta))); else esperas.push(Math.max(0, dias(v.fecha, ultimoCobro.get(v.id) || v.fecha))); }
  }
  const suyos = ingresos.filter(i => i.fecha && enRango(i.fecha, desde, hasta)), delRancho = suyos.filter(i => i._de !== "bodega");
  const deLosLibros = suyos.filter(i => i._de === "bodega" && i.delLibro).reduce((s, i) => sumarDinero(s, Number(i.monto) || 0), 0), seSabe = existenciasDeBodega(eventos, hasta).filter(x => x.clase === "rancho" && x.seSabe);
  const cantidad = delRancho.reduce((s, i) => s + (Number(i.cantidad) > 0 ? Number(i.cantidad) : 0), 0);
  return {
    bodega: { importe, deLosLibros, kilos: r3(kilos), precio: kilos > 0 ? centavos(importe / kilos) : null, porCobrar, ventas: esperas.length, diasACobro: esperas.length ? Math.round(esperas.reduce((s, d) => s + d, 0) / esperas.length * 10) / 10 : null },
    rancho: { importe: delRancho.reduce((s, i) => sumarDinero(s, Number(i.monto) || 0), 0), ventas: delRancho.length, cantidad: r3(cantidad) },
    // Lo del rancho que está en la bodega sin venderse: kilos, sin valor (su costo no vive aquí). Si nadie lo ha contado ni anotado, no se sabe.
    enBodega: seSabe.length ? r3(seSabe.filter(x => x.kilos > 0).reduce((s, x) => s + x.kilos, 0)) : null,
  };
}
