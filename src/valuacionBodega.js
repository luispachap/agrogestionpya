// LA VALUACIÓN DEL INVENTARIO DE LA BODEGA CON VARIOS MÉTODOS (Luis, 15 dic: «siempre debes de usar el sistema de
// inventarios… el cálculo de PEPS, UEPS y precio promedio… para poder analizarlos todos»).
// Lo comprado a terceros, producto por producto, recorriendo los movimientos en el orden en que pasaron (registro
// perpetuo). Con cada método sale el costo de lo vendido, el de las mermas y faltantes, y el valor del inventario al
// principio y al final del periodo; y se presenta como en el procedimiento analítico: inventario inicial + compras =
// disponible − inventario final − mermas = costo de lo vendido (y la cuenta se comprueba).
// La operación sigue usando el PROMEDIO (lo de `costosAlSalir`, redondeado a centavos en cada compra, igual aquí); PEPS es para comparar. UEPS se quitó (Luis, 15 dic: no lo admite la
// NIF C-4 ni la ley del ISR: aquí sólo es análisis. El costo identificado no se puede: al vender no se anota de qué
// compra salió cada kilo. Lo del rancho no entra: es consignación y su costo es el de producción.
import { catalogoDeBodega, T_VENTA, T_COMPRA, T_AJUSTE, T_CONTEO } from "./bodega.js";
import { vigentes } from "./eventos.js";

export const METODOS = { peps: "PEPS (primeras entradas, primeras salidas)", promedio: "Costo promedio" };
const c2 = (n) => Math.round(n * 100) / 100, k3 = (n) => Math.round(n * 1000) / 1000;
const porCuando = (a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id));

// Un método: capas (kilos, costo). PEPS saca de la primera; promedio tiene una sola capa.
function almacen(metodo) {
  let capas = [], redondeo = 0;      // lo que se mueve al redondear a centavos el costo promedio (como lo hace la operación)
  const valor = () => capas.reduce((s, x) => s + (x.costo == null ? 0 : x.kilos * x.costo), 0);
  const kilos = () => capas.reduce((s, x) => s + x.kilos, 0);
  const sinCosto = () => capas.reduce((s, x) => s + (x.costo == null ? x.kilos : 0), 0);
  const promedio = () => { const k = capas.filter(x => x.costo != null).reduce((s, x) => s + x.kilos, 0); return k > 1e-9 ? valor() / k : (capas.find(x => x.costo != null)?.costo ?? null); };
  return {
    metodo, valor, kilos, sinCosto, promedio, redondeo: () => redondeo,
    entra(k, costo) {
      if (!(k > 0)) return;
      if (metodo === "promedio") { const v = valor() + (costo == null ? 0 : k * costo), kc = kilos() - sinCosto() + (costo == null ? 0 : k), sc = sinCosto() + (costo == null ? k : 0);
        capas = []; if (kc > 1e-9) { const c = Math.round(v / kc * 100) / 100; redondeo += kc * c - v; capas.push({ kilos: kc, costo: c }); } if (sc > 1e-9) capas.push({ kilos: sc, costo: null }); return; }
      capas.push({ kilos: k, costo });
    },
    // Saca `k` kilos; devuelve { costo, sinCosto } de lo que salió. Lo que sale de más (existencia en negativo) no tiene costo.
    sale(k) {
      let falta = k, costo = 0, sc = 0;
      while (falta > 1e-9 && capas.length) {
        const i = 0, x = capas[i], t = Math.min(falta, x.kilos);
        if (x.costo == null) sc += t; else costo += t * x.costo;
        x.kilos -= t; falta -= t; if (x.kilos <= 1e-9) capas.splice(i, 1);
      }
      if (falta > 1e-9) sc += falta;
      return { costo, sinCosto: sc };
    },
  };
}

// `desde`/`hasta`: el periodo (vacío = todo). Devuelve por producto y el total, con los tres métodos.
export function valuacionDelInventario(eventos = [], { desde = "", hasta = "" } = {}) {
  const ter = catalogoDeBodega(eventos).filter(p => p.clase === "terceros"), es = new Set(ter.map(p => p.id));
  const movs = new Map(ter.map(p => [p.id, []]));
  for (const e of vigentes(eventos)) {
    if (e.tipo === T_VENTA) for (const r of e.datos.renglones || []) { if (es.has(r.productoId)) movs.get(r.productoId).push({ e, clase: "venta", kilos: r.kilos, importe: r.importe }); }
    else if (e.tipo === T_COMPRA) for (const r of e.datos.renglones || []) { if (es.has(r.productoId)) movs.get(r.productoId).push({ e, clase: "compra", kilos: r.kilos, precio: r.precio }); }
    else if (e.tipo === T_AJUSTE && es.has(e.datos.productoId)) movs.get(e.datos.productoId).push({ e, clase: "ajuste", kilos: e.datos.kilos });
    else if (e.tipo === T_CONTEO && es.has(e.datos.productoId)) movs.get(e.datos.productoId).push({ e, clase: "conteo", kilos: e.datos.kilos });
  }
  const antes = (f) => desde && f < desde, despues = (f) => hasta && f > hasta;
  const productos = ter.map(p => {
    const lista = movs.get(p.id).sort((a, b) => porCuando(a.e, b.e));
    const m = { peps: almacen("peps"), promedio: almacen("promedio") };
    const r = Object.fromEntries(Object.keys(m).map(k => [k, { inicial: 0, final: 0, costoVentas: 0, mermas: 0, sobrantes: 0, sinCosto: 0, redondeoAntes: 0 }]));
    const hechos = { inicialKilos: 0, compras: 0, comprasKilos: 0, ventas: 0, ventasKilos: 0, mermasKilos: 0, sobrantesKilos: 0, finalKilos: 0, movimientos: 0 };
    let inicioTomado = !desde, kilosHoy = 0, primero = true;
    const tomaInicio = () => { if (inicioTomado) return; inicioTomado = true; hechos.inicialKilos = k3(kilosHoy); for (const k in m) { r[k].inicial = m[k].valor(); r[k].redondeoAntes = m[k].redondeo(); } };
    const costoDeArranque = p.costoInicial > 0 ? p.costoInicial : null;
    for (const x of lista) {
      const f = x.e.fecha; if (despues(f)) break;
      if (!antes(f)) tomaInicio();
      const enPeriodo = !antes(f); if (enPeriodo) hechos.movimientos++;
      // SE VENDIÓ ANTES DE ANOTAR LA ENTRADA (la existencia va en negativo; vender no se bloquea): lo que entra tapa
      // primero lo que ya salió, y ése es su costo. Antes esos kilos se quedaban además en el inventario final.
      const tapa = (entra) => Math.min(Math.max(-kilosHoy, 0), Math.max(entra, 0));
      if (x.clase === "compra") { const t = tapa(x.kilos); for (const k in m) { m[k].entra(x.kilos - t, x.precio); if (enPeriodo && t > 0) { r[k].costoVentas += t * x.precio; r[k].sinCosto = Math.max(0, r[k].sinCosto - t); } } kilosHoy += x.kilos; if (enPeriodo) { hechos.compras += x.kilos * x.precio; hechos.comprasKilos += x.kilos; } }
      else if (x.clase === "venta") { for (const k in m) { const s = m[k].sale(x.kilos); if (enPeriodo) { r[k].costoVentas += s.costo; r[k].sinCosto += s.sinCosto; } } kilosHoy -= x.kilos; if (enPeriodo) { hechos.ventas += x.importe; hechos.ventasKilos += x.kilos; } }
      else {
        // Un ajuste dice cuánto cambió; un conteo, cuánto HAY (la diferencia es faltante o sobrante). El primer conteo
        // sin nada antes es el inventario de arranque, con el costo que traía el producto (o sin costo).
        const dif = x.clase === "conteo" ? x.kilos - kilosHoy : x.kilos;
        if (x.clase === "conteo" && primero && Math.abs(kilosHoy) < 1e-9) { for (const k in m) m[k].entra(x.kilos, costoDeArranque); kilosHoy = x.kilos; primero = false; continue; }
        if (dif < 0) for (const k in m) { const s = m[k].sale(-dif); if (enPeriodo) { r[k].mermas += s.costo; r[k].sinCosto += s.sinCosto; } }
        else if (dif > 0) { const e = dif - tapa(dif); for (const k in m) { const c = m[k].promedio() ?? costoDeArranque; m[k].entra(e, c); if (enPeriodo && c != null) r[k].sobrantes += e * c; } }
        if (enPeriodo) { if (dif < 0) hechos.mermasKilos += -dif; else hechos.sobrantesKilos += dif; }
        kilosHoy += dif;
      }
      primero = false;
    }
    tomaInicio();
    hechos.finalKilos = k3(kilosHoy);
    const porMetodo = {};
    for (const k in m) {
      const x = r[k], final = m[k].valor();
      // Procedimiento analítico: inicial + compras + sobrantes − final − mermas = costo de lo vendido (debe cuadrar).
      const redondeo = m[k].redondeo() - x.redondeoAntes, disponible = x.inicial + hechos.compras + x.sobrantes + redondeo, porDiferencia = disponible - final - x.mermas;
      porMetodo[k] = { inventarioInicial: c2(x.inicial), compras: c2(hechos.compras), sobrantes: c2(x.sobrantes), redondeo: c2(redondeo), disponible: c2(disponible), inventarioFinal: c2(final),
        mermas: c2(x.mermas), costoVentas: c2(x.costoVentas), utilidad: c2(hechos.ventas - x.costoVentas), cuadra: Math.abs(porDiferencia - x.costoVentas) < 0.05,
        sinCosto: k3(x.sinCosto + m[k].sinCosto()), costoFinalPorKilo: hechos.finalKilos > 0 && m[k].kilos() - m[k].sinCosto() > 1e-9 ? c2(final / (m[k].kilos() - m[k].sinCosto())) : null };
    }
    return { productoId: p.id, nombre: p.nombre, categoria: p.categoria, ...Object.fromEntries(Object.entries(hechos).map(([a, b]) => [a, /Kilos$/.test(a) ? k3(b) : a === "movimientos" ? b : c2(b)])), metodos: porMetodo };
  }).filter(x => x.movimientos > 0 || x.inicialKilos !== 0);
  const total = {};
  for (const k of Object.keys(METODOS)) {
    const s = (campo) => c2(productos.reduce((t, x) => t + x.metodos[k][campo], 0));
    total[k] = { inventarioInicial: s("inventarioInicial"), compras: s("compras"), sobrantes: s("sobrantes"), redondeo: s("redondeo"), disponible: s("disponible"), inventarioFinal: s("inventarioFinal"), mermas: s("mermas"), costoVentas: s("costoVentas"), utilidad: s("utilidad"),
      cuadra: productos.every(x => x.metodos[k].cuadra), sinCosto: k3(productos.reduce((t, x) => t + x.metodos[k].sinCosto, 0)) };
  }
  return { desde, hasta, productos: productos.sort((a, b) => b.ventas - a.ventas || a.nombre.localeCompare(b.nombre)), total, ventas: c2(productos.reduce((t, x) => t + x.ventas, 0)) };
}
