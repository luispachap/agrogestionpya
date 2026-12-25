// ════════════════════════════════════════════════════════════════════════
//  COMPRAS QUE HACE EL PERSONAL — una compra, un solo camino
//
//  El trabajador registra lo que compró y entrega su comprobante, aunque no
//  sepa el precio de cada cosa. De ahí en adelante la compra pasa por TRES
//  manos, y cada una hace una sola cosa:
//    1. se APRUEBA el gasto (que el dinero sí se gastó en eso)         → `compras`
//    2. se RECIBE lo que es para el almacén (que llegó, y cuánto)      → `alm_entrada` con `ref` a la compra
//    3. se VALÚA (cuánto costó cada cosa)                              → al recibir, o después con `alm_valuacion`
//  Mientras falte el precio, esa mercancía está PENDIENTE DE VALORACIÓN: está
//  en el estante, se puede usar, y no cuesta cero — todavía no se sabe.
//
//  El dinero de la compra cuenta UNA vez:
//    · en el flujo, completo, el día de la compra (ahí salió el dinero);
//    · en los resultados, sólo lo que NO es mercancía del almacén (un flete,
//      una refacción que se puso directo): la mercancía es inventario y se
//      vuelve costo cuando se consume;
//    · mientras no esté toda recibida y valuada no se sabe cuánto es de cada
//      cosa: el total queda como «por valuar», ni gasto ni inventario.
//  La entrada al almacén que nace de la compra NO es otra compra ni otro gasto.
// ════════════════════════════════════════════════════════════════════════
import { sumarDinero, vivos, fmt } from "./calculos.js";

const n = (x) => Number(x) || 0;
export const esParaAlmacen = (compra) => !!compra?.afectaInventario && (compra.items || []).some(i => i.insumoId);

// En qué va una compra. `recibidas` = `estadoDelAlmacen(...).recibidas`.
export function estadoDeCompra(compra, recibidas = []) {
  const monto = n(compra.monto), mias = recibidas.filter(r => r.compraId === compra.id);
  if (compra.estado !== "aprobada") return { estado: compra.estado || "pendiente", paraAlmacen: esParaAlmacen(compra), partidas: [], gasto: null, inventario: 0, porValuar: 0, avisos: [] };
  if (!esParaAlmacen(compra)) return { estado: "gasto", paraAlmacen: false, partidas: [], gasto: monto, inventario: 0, porValuar: 0, avisos: [] };
  const partidas = (compra.items || []).map((it, i) => ({ i, ...it })).filter(it => it.insumoId).map(it => {
    const r = mias.find(x => x.i === it.i);
    return { i: it.i, insumoId: it.insumoId, nombre: it.nombre, unidad: it.unidad || "", pedida: n(it.cantidad), recibida: r ? r.cantidad : null, costoUnit: r?.costoUnit ?? null, valor: r?.valor ?? null, ev: r?.ev || null, recibio: r?.recibio || "", fecha: r?.fecha || "",
      difiere: r ? r.cantidad !== n(it.cantidad) : false };
  });
  const sinRecibir = partidas.filter(p => p.recibida == null).length, sinValuar = partidas.filter(p => p.recibida != null && p.valor == null).length;
  const inventario = sumarDinero(partidas.map(p => p.valor || 0)), avisos = [];
  const completo = sinRecibir === 0 && sinValuar === 0;
  if (completo && inventario > monto + 0.004) avisos.push(`Lo valuado (${fmt(inventario)}) es más que el total del comprobante (${fmt(monto)}). Revisa los precios: la diferencia no salió de esta compra.`);
  for (const p of partidas.filter(p => p.difiere)) avisos.push(`De ${p.nombre} se anotaron ${p.pedida} y llegaron ${p.recibida}.`);
  return { estado: sinRecibir ? "por_recibir" : sinValuar ? "por_valuar" : "completa", paraAlmacen: true, partidas, sinRecibir, sinValuar, inventario,
    // Lo que del comprobante no es mercancía (un flete, algo que no entra al almacén): gasto. Sólo se sabe con todo valuado.
    gasto: completo ? Math.max(0, sumarDinero(monto, -inventario)) : null,
    porValuar: completo ? 0 : sumarDinero(monto, -inventario), avisos };
}

// Todas las compras aprobadas, partidas en lo que cada una es. `enRango(fecha)` opcional.
export function repartoDeCompras(compras = [], recibidas = [], enRango = () => true) {
  const lista = compras.filter(c => c.estado === "aprobada" && enRango(c.fecha)).map(c => ({ compra: c, ...estadoDeCompra(c, recibidas) }));
  return { lista, pagado: sumarDinero(lista.map(x => n(x.compra.monto))), gasto: sumarDinero(lista.map(x => x.gasto || 0)), gastoDeParcelas: sumarDinero(lista.filter(x => x.compra.parcelaId).map(x => x.gasto || 0)), inventario: sumarDinero(lista.map(x => x.inventario)), porValuar: sumarDinero(lista.map(x => x.porValuar)),
    porRecibir: lista.filter(x => x.estado === "por_recibir"), sinValuar: lista.filter(x => x.estado === "por_valuar") };
}

// ¿Esto ya está capturado por otro lado? Mismo importe y fecha cercana (3 días): no bloquea, pregunta.
// `que`: { fecha, monto, id? }   `donde`: { compras, egresos, entradas_inv, cajachica }
export function posibleDuplicado(que, { compras = [], egresos = [], entradas_inv = [], cajachica = [] } = {}) {
  const m = n(que.monto); if (!(m > 0) || !que.fecha) return [];
  const cerca = (f) => f && Math.abs((new Date(`${f}T12:00:00Z`) - new Date(`${que.fecha}T12:00:00Z`)) / 86400000) <= 3;
  const igual = (x) => Math.abs(n(x) - m) < 0.005;
  return [
    ...compras.filter(c => c.id !== que.id && c.estado !== "rechazada" && igual(c.monto) && cerca(c.fecha)).map(c => ({ donde: "compra del personal", id: c.id, fecha: c.fecha, que: c.descripcion || "", monto: n(c.monto) })),
    ...vivos(egresos).filter(e => e.id !== que.id && igual(e.monto) && cerca(e.fecha)).map(e => ({ donde: "gasto capturado", id: e.id, fecha: e.fecha, que: e.concepto || "", monto: n(e.monto) })),
    ...entradas_inv.filter(e => e.id !== que.id && igual(e.costo_total) && cerca(e.fecha)).map(e => ({ donde: "entrada del almacén", id: e.id, fecha: e.fecha, que: e.concepto || e.nombre || "", monto: n(e.costo_total) })),
    // Lo que se pagó de la caja chica. La que ya dejó su gasto sale arriba, por él.
    ...vivos(cajachica).filter(c => c.tipo === "salida" && c.id !== que.id && c.id !== que.cajachicaId && igual(c.monto) && cerca(c.fecha) && !egresos.some(e => e.cajachicaId === c.id)).map(c => ({ donde: "salida de caja chica", id: c.id, fecha: c.fecha, que: c.concepto || "", monto: n(c.monto) })),
  ];
}

// SEGUIMIENTO: lo que se quedó a medias y desde cuándo. Una compra aprobada que nadie ha recibido, mercancía que ya
// está en el estante sin precio, y lo que llegó distinto de lo anotado. Cada renglón dice quién compró, quién recibió,
// cuántos días lleva y a quién le toca: primero al encargado (aviso), después al administrador (escala).
// No bloquea nada ni decide nada: avisa.
const diasEntre = (a, b) => (a && b ? Math.max(0, Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 86400000)) : 0);
export function seguimientoDeCompras(compras = [], recibidas = [], { hoy, avisoDias = 3, escalaDias = 7, nombres = new Map() } = {}) {
  const nivel = (d) => (d >= escalaDias ? "escala" : d >= avisoDias ? "aviso" : "reciente");
  const lista = [];
  for (const c of compras) {
    if (c.estado !== "aprobada" || !esParaAlmacen(c)) continue;
    const e = estadoDeCompra(c, recibidas), compro = { id: c.trabajadorId || "", nombre: nombres.get(c.trabajadorId) || "" };
    const base = { compraId: c.id, descripcion: c.descripcion || "", proveedor: c.proveedor || "", monto: n(c.monto), fechaCompra: c.fecha, compro };
    for (const p of e.partidas) {
      if (p.recibida == null) { const d = diasEntre(c.fecha, hoy); lista.push({ ...base, clase: "no_recibida", i: p.i, articulo: p.nombre, cantidad: p.pedida, unidad: p.unidad, dias: d, nivel: nivel(d), toca: "Confirmar que llegó al almacén, y cuánto", responsable: compro.nombre ? `la compró ${compro.nombre}` : "no dice quién la compró" }); continue; }
      if (p.valor == null) { const d = diasEntre(p.fecha || c.fecha, hoy); lista.push({ ...base, clase: "sin_precio", i: p.i, ev: p.ev, articulo: p.nombre, cantidad: p.recibida, unidad: p.unidad, dias: d, nivel: nivel(d), toca: "Ponerle precio: ya está en el estante y lo que se use no carga costo todavía", responsable: p.recibio ? `la recibió ${p.recibio}` : "no dice quién la recibió" }); }
      if (p.difiere) { const d = diasEntre(p.fecha || c.fecha, hoy); lista.push({ ...base, clase: "diferencia", i: p.i, ev: p.ev, articulo: p.nombre, cantidad: p.recibida, pedida: p.pedida, unidad: p.unidad, dias: d, nivel: "aviso", toca: `Se anotaron ${p.pedida} y llegaron ${p.recibida}: aclarar con quien compró`, responsable: [compro.nombre && `la compró ${compro.nombre}`, p.recibio && `la recibió ${p.recibio}`].filter(Boolean).join(" · ") }); }
    }
    if (e.estado === "completa" && e.avisos.some(a => /más que el total/.test(a))) lista.push({ ...base, clase: "diferencia", articulo: "", dias: diasEntre(c.fecha, hoy), nivel: "aviso", toca: `Lo valuado (${e.inventario}) es más que el comprobante (${n(c.monto)}): revisar los precios`, responsable: compro.nombre ? `la compró ${compro.nombre}` : "" });
  }
  lista.sort((a, b) => b.dias - a.dias);
  const de = (k) => lista.filter(x => x.clase === k);
  return { lista, noRecibidas: de("no_recibida"), sinPrecio: de("sin_precio"), diferencias: de("diferencia"),
    porAvisar: lista.filter(x => x.nivel !== "reciente"), escaladas: lista.filter(x => x.nivel === "escala"),
    masVieja: lista.length ? lista[0].dias : 0 };
}
