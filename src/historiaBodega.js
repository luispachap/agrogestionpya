// LA BODEGA MES POR MES, EN UNA SOLA SERIE (Luis, 21 dic: «ya quedó lo de la bodega pero lo separa… quiero que quede
// homogéneo»). El reporte traía tres bloques de las MISMAS ventas: lo de la app, lo del programa anterior y lo de los
// libros de Excel de cada mes, cada uno con sus tablas. Aquí se juntan en una sola serie, sin sumar nada dos veces:
//   · Lo VENDIDO de cada día sale de UNA fuente (la misma regla del calendario, `ventasPorDia`): la app si ese día se
//     vendió en la app; si no, el programa anterior; si no, el libro de Excel.
//   · Lo demás (compras, pagos a proveedores, gastos, sueldos, lonches, cómo se cobró), por día y por concepto: lo de la
//     app si ese día hay algo de eso en la app; si no, lo del libro. Donde no hay ni lo uno ni lo otro y el programa
//     anterior trae el resumen de ese mes completo, se usa (gastos y formas de pago).
//   · Lo que ninguna fuente dice queda en `null` («no se sabe»), nunca en cero.
//   · Donde el programa y el libro traen el mismo día y no dicen lo mismo, se DICE (cuántos días y por cuánto); no se
//     corrige ni se promedia.
// Es una VISTA: no escribe nada, y lo del programa y de los libros sigue siendo historia (no entra al resultado, a la
// caja ni a la cuenta con el rancho). Los nombres viven en los datos; aquí no hay ninguno.
import { sumarDinero, fmt, periodoCorto, fechaDicha } from "./calculos.js";
import { ventasDe, cobrosDe, gastosDe, comprasDe, pagosAProveedoresDe, clientesDeBodega, catalogoDeBodega, CATEGORIA_NOMINA } from "./bodega.js";
import { ventasPorDia, diaDelRespaldo } from "./resumenBodega.js";
import { historicoDeLaBodega } from "./respaldoPos.js";
import { mesesDeExcel, excelDelPeriodo } from "./reporteMensualBodega.js";
import { nombresDeProductos, comoSuena } from "./productosDeBodega.js";

export const FUENTES = { app: "de la app", programa: "del programa anterior", excel: "del libro de Excel" };
// Lo vendido de lo que todavía no se sabe cómo se cobró, dicho una vez para el Resumen y para la hoja.
export const faltaCobro = (t, dinero = fmt) => (t?.sinCobro ? `De ${dinero(t.sinCobro.monto)} vendidos en ${t.sinCobro.dias} ${t.sinCobro.dias === 1 ? "día" : "días"} (${periodoCorto(t.sinCobro.desde, t.sinCobro.hasta)}) todavía no se sabe cómo se cobró: el libro de Excel no los trae completos.` : "");
// LO QUE FALTA PARA QUE CONTADO Y CRÉDITO SUMEN LO VENDIDO (25 dic: en la pantalla y en el reporte no sumaban y nada lo decía). `dif`: los días en que el programa y el
// libro no dicen lo mismo de lo vendido (lo cobrado es del libro). `otro`: lo demás; negativo si el libro anotó más a crédito que la venta. Lo de los días que
// el libro no trae completos va aparte (`sinCobro`).
export function noSuma(h) {
  const t = h?.total || {}; if (t.ventas == null || t.contado == null) return { dif: 0, otro: 0 };
  const dif = sumarDinero(h.difiere.programa, -h.difiere.libro), otro = sumarDinero(t.ventas, -t.contado, -(t.creditos || 0), -(t.sinCobro?.monto || 0), -dif); return { dif, otro: Math.abs(otro) > 5 ? otro : 0 };
}
// Lo vendido que ninguna fuente dice si era del rancho o comprado a otros: los libros de Excel no lo dicen (25 dic: del año, los renglones sumaban la mitad de lo vendido).
export const noDiceDeQuien = (h) => (h.deQuien.rancho == null && h.deQuien.terceros == null ? 0 : Math.max(0, sumarDinero(h.total.ventas || 0, -(h.deQuien.rancho || 0), -(h.deQuien.terceros || 0))));
export const soloDeLaApp = (h) => h.tramos.every(t => t.clave === "app") && !h.meses.some(y => y.otrosDe.includes("excel") || y.delResumen.length);
const CONCEPTOS = ["compras", "pagos", "gastos", "sueldos", "lonches", "efectivo", "transferencia", "creditos", "abonos", "ranchoPrestamo", "ranchoCompra", "ranchoAbono"];
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const llano = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const finDeMes = (m) => { const [a, n] = m.split("-").map(Number); return `${m}-${String(new Date(a, n, 0).getDate()).padStart(2, "0")}`; };
const mas = (o, k, v) => { o[k] = sumarDinero(o[k] || 0, Number(v) || 0); };

export function historiaDeLaBodega(eventos = [], { desde = "", hasta = "", hoy = "" } = {}) {
  const dentro = (f) => (!desde || f >= desde) && (!hasta || f <= hasta);
  // 1. Lo vendido, un día = una fuente.
  const dias = new Map(), de = (f) => { if (!dias.has(f)) dias.set(f, { fecha: f, fuente: null, ventas: null, tickets: null, clientes: new Set() }); return dias.get(f); };
  for (const x of ventasPorDia(eventos, { desde, hasta })) { if (!(x.ventas > 0)) continue; const d = de(x.fecha);
    d.fuente = x.deExcel ? "excel" : x.deAntes ? "programa" : "app"; d.ventas = x.ventas; d.tickets = x.deExcel ? null : x.tickets; d.clientes = x.clientes || new Set(); }
  // El día del respaldo va en el mes aunque esté a medias: así los días suman lo que el programa dice del mes.
  const medio = diaDelRespaldo(eventos); if (medio && dentro(medio.fecha) && !(dias.get(medio.fecha)?.ventas > 0)) { const d = de(medio.fecha); d.fuente = "programa"; d.ventas = medio.ventas; d.tickets = medio.tickets; d.parcial = true; }
  // 2. Lo de la app, por día y concepto.
  const app = new Map(), deApp = (f) => { if (!app.has(f)) app.set(f, {}); return app.get(f); }, cobroApp = new Set();
  for (const c of comprasDe(eventos, { desde, hasta })) if (!c.cancelada) mas(deApp(c.fecha), "compras", c.total);
  for (const p of pagosAProveedoresDe(eventos, { desde, hasta })) if (!p.cancelado) mas(deApp(p.fecha), "pagos", p.monto);
  for (const g of gastosDe(eventos, { desde, hasta })) { if (g.cancelado) continue;
    mas(deApp(g.fecha), g.categoria === CATEGORIA_NOMINA ? "sueldos" : /LONCH/.test(llano(g.categoria)) ? "lonches" : "gastos", g.monto); }
  const ventasApp = ventasDe(eventos, { desde, hasta }).filter(v => !v.cancelada), cobrosApp = cobrosDe(eventos, { desde, hasta }).filter(c => !c.cancelado);
  // Efectivo y transferencia son lo RECIBIDO ese día (ventas de contado + abonos de notas).
  for (const v of ventasApp) { cobroApp.add(v.fecha); const a = deApp(v.fecha); for (const k of ["efectivo", "transferencia", "creditos", "abonos"]) a[k] = a[k] || 0;
    mas(a, v.formaPago === "efectivo" ? "efectivo" : v.formaPago === "transferencia" ? "transferencia" : "creditos", v.total); }
  for (const c of cobrosApp) { cobroApp.add(c.fecha); const a = deApp(c.fecha); for (const k of ["efectivo", "transferencia", "creditos", "abonos"]) a[k] = a[k] || 0;
    mas(a, c.medio === "transferencia" ? "transferencia" : "efectivo", c.monto); mas(a, "abonos", c.monto); }
  // 3. Lo del libro de Excel, por día.
  const libro = new Map();
  for (const m of mesesDeExcel(eventos)) for (const d of m.dias || []) if (dentro(d.fecha)) libro.set(d.fecha, d);
  // EL EFECTIVO DEL LIBRO NO ES LO COBRADO (23 dic, comprobado con las fórmulas de los 24 libros): su casilla «EFECTIVO» es lo que
  // QUEDÓ del día, ya sin lonches, gastos, sueldos ni comisiones. Lo recibido es la venta menos lo fiado más lo que abonaron en
  // efectivo; así se compara con la app, que siempre lleva lo recibido. Lo fiado que se pagó por transferencia va en su propia casilla:
  // también es abono (24 dic: «abonaron» sólo decía lo de efectivo, y contado + a crédito no sumaba lo vendido).
  const junto = (...l) => (l.every(x => x == null) ? null : sumarDinero(...l.map(x => x || 0)));
  const delLibro = (d, k) => {
    if (k === "efectivo" && d.ventas != null && d.creditos != null) return Math.max(0, sumarDinero(d.ventas, -d.creditos, d.abonos || 0));
    if (k === "abonos") return junto(d.abonos, d.transferencia);
    if (k === "gastos") return junto(d.gastosExternos, d.gastosInternos);
    return d[{ compras: "provCompra", pagos: "provAbono" }[k] || k] ?? null;
  };
  // 4. Cada día, cada concepto, de una sola fuente. Y dónde el programa y el libro no dicen lo mismo.
  const difiere = { dias: 0, programa: 0, libro: 0, lista: [] }, raros = [];
  for (const f of new Set([...dias.keys(), ...app.keys(), ...libro.keys()])) { const d = de(f), a = app.get(f) || {}, l = libro.get(f) || null;
    // Un libro mandado a medio día trae lo fiado de un día sin su venta: de ese día no se sabe cómo se cobró.
    const cobro = l && ((l.ventas || 0) > 0 || !(d.ventas > 0)) ? l : null;
    for (const k of CONCEPTOS) { const esCobro = ["efectivo", "transferencia", "creditos", "abonos"].includes(k);
      d[k] = (esCobro ? cobroApp.has(f) : a[k] != null) ? (a[k] ?? 0) : esCobro ? (cobro ? delLibro(cobro, k) : null) : l ? delLibro(l, k) : null; }
    if (cobro && !cobroApp.has(f) && (cobro.creditos || 0) > (cobro.ventas || 0) + 1) raros.push({ mes: f.slice(0, 7), dice: `el ${fechaDicha(f)} anotó más a crédito (${fmt(cobro.creditos)}) que lo vendido (${fmt(cobro.ventas || 0)}); no se corrige.` });
    // Lo de contado: lo recibido menos lo que abonaron. Con lo fiado suma lo vendido; si falta, ese día entra a «no se sabe cómo se cobró».
    d.contado = cobroApp.has(f) || (cobro && cobro.ventas != null && cobro.creditos != null) ? sumarDinero(d.efectivo || 0, d.transferencia || 0, -(d.abonos || 0)) : null;
    d.otrosDe = new Set([...(Object.keys(a).length ? ["app"] : []), ...(l && CONCEPTOS.some(k => !(k in a) && delLibro(l, k) != null) ? ["excel"] : [])]);
    if (d.fuente === "programa" && l && (l.ventas || 0) > 0 && Math.abs(d.ventas - l.ventas) > 1) { difiere.dias++; difiere.programa = sumarDinero(difiere.programa, d.ventas); difiere.libro = sumarDinero(difiere.libro, l.ventas); difiere.lista.push({ fecha: f, programa: d.ventas, libro: l.ventas }); }
  }
  difiere.lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
  // 5. Por mes.
  const hist = new Map(historicoDeLaBodega(eventos).map(h => [h.mes, h])), porMes = new Map(), tope = hoy || hasta || "";
  const deMes = (m) => { if (!porMes.has(m)) { const fin = finDeMes(m);
    porMes.set(m, { mes: m, completo: (!desde || desde <= `${m}-01`) && (!hasta || hasta >= fin) && (!tope || fin <= tope), dias: 0, ventas: null, tickets: null, sinTickets: 0, fuentes: new Set(), otrosDe: new Set(), delResumen: [] }); } return porMes.get(m); };
  for (const d of [...dias.values()].sort((a, b) => a.fecha.localeCompare(b.fecha))) { const y = deMes(d.fecha.slice(0, 7));
    if (d.ventas != null) { y.dias++; y.ventas = sumarDinero(y.ventas || 0, d.ventas); y.fuentes.add(d.fuente); if (d.tickets == null) y.sinTickets++; else y.tickets = (y.tickets || 0) + d.tickets; }
    for (const k of [...CONCEPTOS, "contado"]) if (d[k] != null) y[k] = sumarDinero(y[k] || 0, d[k]);
    if (d.ventas > 0 && d.contado == null) { const z = y.sinCobro || (y.sinCobro = { dias: 0, monto: 0, desde: d.fecha, hasta: d.fecha }); z.dias++; z.monto = sumarDinero(z.monto, d.ventas); z.hasta = d.fecha; }
    for (const o of d.otrosDe) y.otrosDe.add(o); }
  // Un mes completo que sólo trae el resumen del programa anterior (sin sus días) también cuenta.
  for (const [m, h] of hist) { if (!((!desde || desde <= `${m}-01`) && (!hasta || hasta >= finDeMes(m)))) continue; const y = deMes(m);
    if (y.ventas == null && h.ventas > 0) { y.ventas = h.ventas; y.tickets = h.tickets ?? null; y.fuentes.add("programa"); y.delResumen.push("ventas"); }
    if (y.gastos == null && h.gastos != null) { y.gastos = h.gastos || 0; y.delResumen.push("gastos"); }
    if (y.efectivo == null && y.transferencia == null && h.porForma) { const p = h.porForma; y.efectivo = p.efectivo || 0; y.transferencia = p.transferencia || 0; y.creditos = sumarDinero(p.credito || 0, p.pendiente || 0); y.contado = sumarDinero(y.efectivo, y.transferencia); y.sinCobro = null; y.delResumen.push("formas"); }
  }
  const meses = [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes)).map(y => { for (const k of [...CONCEPTOS, "contado", "sinCobro"]) if (!(k in y)) y[k] = null; return { ...y, fuentes: [...y.fuentes], otrosDe: [...y.otrosDe] }; })
    .filter(y => y.ventas != null || CONCEPTOS.some(k => y[k] != null));
  const total = { dias: meses.reduce((s, y) => s + y.dias, 0), sinTickets: meses.reduce((s, y) => s + y.sinTickets, 0) };
  const sc = meses.map(y => y.sinCobro).filter(Boolean); total.sinCobro = sc.length ? { dias: sc.reduce((s, z) => s + z.dias, 0), monto: sumarDinero(sc.map(z => z.monto)), desde: sc[0].desde, hasta: sc.at(-1).hasta } : null;
  for (const k of ["ventas", "tickets", "contado", ...CONCEPTOS]) total[k] = meses.some(y => y[k] != null) ? (k === "tickets" ? meses.reduce((s, y) => s + (y.tickets || 0), 0) : meses.reduce((s, y) => sumarDinero(s, y[k] || 0), 0)) : null;
  // 6. De dónde sale lo vendido, por tramos de meses seguidos con la misma fuente.
  const tramos = [];
  for (const y of meses) { if (!y.fuentes.length) continue; const clave = [...y.fuentes].sort().join("+"), u = tramos[tramos.length - 1];
    if (u && u.clave === clave) u.hasta = y.mes; else tramos.push({ clave, fuentes: [...y.fuentes].sort((a, b) => Object.keys(FUENTES).indexOf(a) - Object.keys(FUENTES).indexOf(b)), desde: y.mes, hasta: y.mes }); }

  // 7. Por producto y por proveedor. De la app, todos los días del periodo; del programa y de los libros, que sólo lo
  //    traen por mes, los meses que el periodo toma completos. Un mes sale de UNA de esas dos: el programa si trae su
  //    resumen; si no, el libro (y el libro no, si ese mes ya hubo ventas —o compras— en la app: no se sabría qué repite).
  const xl = excelDelPeriodo(eventos, { desde, hasta }), xlMes = new Map(xl.meses.map(m => [m.mes, m]));
  // Cada producto con UN nombre, escrito como lo escriba el libro, el programa o la app (productosDeBodega.js); y se dice cuáles se juntaron.
  const comoSeLlama = nombresDeProductos([...catalogoDeBodega(eventos).map(p => p.enTicket || p.nombre), ...[...hist.values()].flatMap(h => (h.productos || []).map(p => p.nombre)), ...mesesDeExcel(eventos).flatMap(m => (m.productos || []).map(p => p.nombre))]), juntados = new Map();
  const prod = new Map(), deProd = (escrito) => { const n = comoSeLlama(escrito), k = llano(n); if (k !== llano(escrito)) juntados.set(llano(escrito), [String(escrito).trim(), n]); if (!prod.has(k)) prod.set(k, { producto: n, kilos: 0, importe: null, sinImporte: false, kilosSinImporte: 0, merma: 0, origenes: new Set() }); return prod.get(k); };
  const quien = { rancho: null, terceros: null, sinDecir: null }, porMesQuien = new Map(meses.map(y => [y.mes, {}])), deQuienEs = (m, k, v) => { if (v == null) return; mas(quien, k, v); if (porMesQuien.has(m)) mas(porMesQuien.get(m), k, v); }, mesesConVentaApp = new Set(), mesesConCompraApp = new Set(), libroOmitido = [];
  for (const v of ventasApp) { mesesConVentaApp.add(v.fecha.slice(0, 7)); for (const r of v.renglones || []) { if (!(Number(r.importe) > 0)) continue; const z = deProd(r.nombre || "");
    z.kilos = r3(z.kilos + (Number(r.kilos) || 0)); z.importe = sumarDinero(z.importe || 0, r.importe); if (r.clase) z.origenes.add(r.clase); deQuienEs(v.fecha.slice(0, 7), r.clase === "rancho" ? "rancho" : r.clase === "terceros" ? "terceros" : "sinDecir", r.importe); } }
  const prov = new Map(), deApp1 = new Set(), deProv = (n, enApp = false) => { const k = comoSuena(n), z = prov.get(k) || { proveedor: n, compras: 0, pagos: 0, saldoEnLibro: null, alMes: "" }; prov.set(k, z); if (enApp) deApp1.add(k); if (enApp || !deApp1.has(k)) z.proveedor = n; return z; };   // se llama como en la app o, si no, como en el libro más nuevo
  for (const c of comprasDe(eventos, { desde, hasta })) if (!c.cancelada) { mesesConCompraApp.add(c.fecha.slice(0, 7)); mas(deProv(c.proveedor, true), "compras", c.total); }
  for (const p of pagosAProveedoresDe(eventos, { desde, hasta })) if (!p.cancelado) { mesesConCompraApp.add(p.fecha.slice(0, 7)); mas(deProv(p.proveedor, true), "pagos", p.monto); }
  const porMesCompleto = [];
  for (const y of meses) { if (!y.completo) continue; const h = hist.get(y.mes), x = xlMes.get(y.mes), usado = { mes: y.mes, productos: null, proveedores: null };
    if (h && (h.productos || []).length) { usado.productos = "programa";
      for (const p of h.productos) { const z = deProd(p.nombre); z.kilos = r3(z.kilos + (Number(p.kilos) || 0)); z.importe = sumarDinero(z.importe || 0, Number(p.importe) || 0); if (p.origen === "rancho" || p.origen === "terceros") z.origenes.add(p.origen); }
      deQuienEs(y.mes, "rancho", h.rancho?.importe || 0); deQuienEs(y.mes, "terceros", h.terceros?.importe || 0); if (h.sinOrigen > 0) deQuienEs(y.mes, "sinDecir", h.sinOrigen);
    } else if (x && x.completo && x.productos.length) {
      if (mesesConVentaApp.has(y.mes)) libroOmitido.push(y.mes);
      else { usado.productos = "excel"; for (const p of x.productos) { if (!(p.kilos > 0 || p.importe > 0 || p.merma > 0)) continue; const z = deProd(p.nombre); z.kilos = r3(z.kilos + (p.kilos || 0)); if (p.importe != null) z.importe = sumarDinero(z.importe || 0, p.importe); else if (p.kilos > 0) { z.sinImporte = true; z.kilosSinImporte = r3(z.kilosSinImporte + p.kilos); } z.merma = r3(z.merma + (p.merma || 0)); } }
    }
    if (x && x.completo && !mesesConCompraApp.has(y.mes)) { usado.proveedores = "excel";
      for (const p of x.proveedores) { if (p.esRancho) continue; const z = deProv(p.nombre); mas(z, "compras", p.compras); mas(z, "pagos", p.abonos); if (p.saldoFinal != null) { z.saldoEnLibro = p.saldoFinal; z.alMes = y.mes; } } }
    porMesCompleto.push(usado);
  }
  // 8. Quién vino más días (la app y el programa dicen quién; el libro no).
  const nombres = new Map(clientesDeBodega(eventos).map(c => [c.id, c.nombre])), veces = new Map();
  for (const d of dias.values()) for (const c of d.clientes) veces.set(c, (veces.get(c) || 0) + 1);
  for (const y of meses) y.deQuien = porMesQuien.get(y.mes);
  return { meses, total, tramos, difiere, completos: meses.filter(y => y.completo).map(y => y.mes),
    hayRancho: ["ranchoPrestamo", "ranchoCompra", "ranchoAbono"].some(k => total[k] != null), hayCobro: ["efectivo", "transferencia", "creditos", "abonos"].some(k => total[k] != null),
    productos: [...prod.values()].filter(p => p.kilos > 0 || p.importe > 0 || p.merma > 0).map(p => ({ ...p, origenes: [...p.origenes].sort(), precio: p.importe != null && !p.sinImporte && p.kilos > 0 ? Math.round(p.importe / p.kilos * 100) / 100 : null }))
      .sort((a, b) => (b.importe || 0) - (a.importe || 0) || b.kilos - a.kilos),
    deQuien: quien, proveedores: [...prov.values()].filter(p => p.compras || p.pagos || p.saldoEnLibro != null).sort((a, b) => b.compras - a.compras || a.proveedor.localeCompare(b.proveedor, "es")),
    porMesCompleto, libroOmitido, productosJuntados: [...juntados.values()].sort((a, b) => a[0].localeCompare(b[0], "es", { numeric: true })),
    clientes: [...veces.entries()].map(([id, n]) => ({ nombre: nombres.get(id) || "", dias: n })).filter(x => x.nombre).sort((a, b) => b.dias - a.dias || a.nombre.localeCompare(b.nombre, "es")).slice(0, 25),
    alInicio: xl.alInicio, alCierre: xl.alCierre,
    // Lo que cada libro no cuadra consigo mismo: lo de «producto por producto», junto (qué meses); lo demás, uno por uno.
    avisos: [...raros.sort((a, b) => a.mes.localeCompare(b.mes)), ...xl.meses.flatMap(m => (m.avisos || []).filter(a => !/producto por producto/.test(a)).map(a => ({ mes: m.mes, dice: a })))],
    productosNoSuman: xl.meses.filter(m => (m.avisos || []).some(a => /producto por producto/.test(a))).map(m => m.mes) };
}
