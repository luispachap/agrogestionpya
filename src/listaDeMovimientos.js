// MOVIMIENTOS: LO QUE SE MOVIÓ, EN UNA SOLA LISTA (Luis, 23 dic: «nada de lo que se ha movido de nóminas aparece…»).
//
// La pantalla armaba su propia lista con cinco tablas y no veía la nómina, la raya, los préstamos, las prestaciones, la
// caja, los créditos, la bodega ni el trabajo de El día. Ahora son dos partes que no se revuelven:
//   · EL DINERO: tal cual `dineroQueSeMovio` (src/dineroMovido.js). Lo que suman «entró» y «salió» es exacto el flujo de
//     efectivo de Finanzas en esas fechas (hay prueba).
//   · LO QUE NO ES DINERO QUE SE MOVIÓ, con su porqué: el trabajo (cuesta el día que se hace; el dinero sale al pagarlo), lo
//     que se usó del almacén (se pagó al comprarlo), una venta en especie, lo personal, lo cancelado. Se enseña y no suma.
// La raya va junta por semana y por medio (un renglón que se abre), no persona por persona: son miles.
import { sumarDinero, estaCancelado, delRancho, fechaCorta } from "./calculos.js";
import { esConsumoDeAlmacen, COBROS_SIN_DINERO } from "./resultado.js";
import { costoAFinanzas } from "./almacen.js";
import { fiadosConDeuda } from "./deudas.js";
import { GRUPOS_DE_DINERO, CLASES_DE_DINERO } from "./dineroMovido.js";
import { trabajoPorDia, lugarDeActividad } from "./acomodoRaya.js";
import { quienLoHizo } from "./porPersona.js";

export const FILTROS = [["todos", "Todos"], ["nomina", "Nómina"], ["gastos", "Gastos"], ["ingresos", "Ventas"], ["compras", "Compras"], ["prestamos", "Préstamos"], ["bodega", "Bodega"], ["creditos", "Créditos"], ["trabajo", "Actividades"], ["almacen", "Almacén"]];
const ICONO = { nomina: "💵", gastos: "📉", ingresos: "📈", compras: "🧾", prestamos: "💰", bodega: "🏪", creditos: "🏦" };
const SECCION = { ingresos: "ingreso", egresos: "egreso", compras: "compra", entradas_inv: "entrada" };

const NO_ES_TRABAJO = "costo del trabajo: el dinero sale al pagarlo";
// Lo que alguien tecleó y las cuentas no toman: se ve, dice por qué, y no suma (24 dic).
const noCuentaPor = (a) => ({ noCuenta: true, ...(a.estado === "rechazado" ? { cancelado: true, noEs: "se rechazó: no cuenta" } : { noEs: a.estado === "pendiente_aprobacion" ? "por aprobar: todavía no cuenta" : "no cuenta: ese día ya está contado por otro lado" }) });
// Un renglón de varias personas dice cuántas y se abre; si es una sola, dice quién y ya.
const conQuienes = (personas, antes = "") => { const l = [...personas].sort((a, b) => b.monto - a.monto), junto = (x) => [antes, x].filter(Boolean).join(" · ");
  return l.length === 1 ? { sub: junto([l[0].quien, l[0].nota].filter(Boolean).join(" · ")) } : { personas: l, sub: junto(`${l.length} personas`) }; };

export function listaDeMovimientos({ dinero = [], data = {}, nombreParcela = () => "", ejecutor = () => "", catalogo = new Map() } = {}) {
  const filas = [], porSec = (s) => new Map((data[s] || []).map(x => [x.id, x])), reg = { ingresos: porSec("ingresos"), egresos: porSec("egresos"), compras: porSec("compras"), entradas_inv: porSec("entradas_inv") };
  const juntas = new Map();
  for (const m of dinero) {
    const base = { fecha: m.fecha, monto: m.monto, lado: m.lado, grupo: m.grupo, clase: m.clase, icono: ICONO[m.grupo] || "💵", parcelaId: m.parcelaId || null, estimado: !!m.estimado };
    if (m.junta) {
      const k = `${m.junta}|${m.lado}`; let f = juntas.get(k);
      if (!f) { f = { ...base, key: k, monto: 0, titulo: m.concepto, sub: "", personas: [] }; juntas.set(k, f); filas.push(f); }
      f.monto = sumarDinero(f.monto, m.monto); f.personas.push({ id: m.id, quien: m.quien, monto: m.monto, nota: m.nota || "" }); continue;
    }
    const sec = m.ref?.sec, r = sec && reg[sec]?.get(m.ref.id);
    filas.push({ ...base, key: `${sec || m.ref?.tipo || "x"}:${m.id}`, titulo: m.concepto, sub: [m.quien, nombreParcela(m.parcelaId) || (sec === "egresos" && r?.cultivo) || "", m.medio].filter(Boolean).join(" · ") || CLASES_DE_DINERO[m.clase]?.nombre || GRUPOS_DE_DINERO[m.grupo] || "", ...(r && SECCION[sec] ? { tipo: SECCION[sec], reg: r } : {}) });
  }
  for (const f of juntas.values()) { const q = conQuienes(f.personas); f.sub = q.sub; if (q.personas) f.personas = q.personas; else delete f.personas; }
  // Lo que se enseña y no suma: { noEs } dice por qué.
  const ya = new Set(filas.map(f => f.reg?.id).filter(Boolean)), suelto = (f) => filas.push({ lado: null, icono: "📋", parcelaId: null, ...f });
  const enCuenta = new Set([...delRancho(data.ingresos || []), ...delRancho(data.egresos || [])].map(x => x.id));
  for (const g of data.ingresos || []) if (!ya.has(g.id)) suelto({ key: `ingresos:${g.id}`, tipo: "ingreso", reg: g, grupo: "ingresos", icono: "📈", fecha: g.fecha, monto: Number(g.monto) || 0, titulo: g.concepto || "Ingreso", sub: g.cliente || "", parcelaId: g.parcelaId || null, cancelado: estaCancelado(g),
    noEs: estaCancelado(g) ? "cancelado: no cuenta" : !enCuenta.has(g.id) ? "personal o traspaso: no es del rancho" : COBROS_SIN_DINERO.includes(g.metodo) ? "se cobró sin dinero: es venta, no entró dinero" : "sin importe" });
  const fiados = fiadosConDeuda(data.egresos || [], data.creditos || []);
  for (const e of data.egresos || []) if (!ya.has(e.id)) suelto({ key: `egresos:${e.id}`, tipo: "egreso", reg: e, grupo: esConsumoDeAlmacen(e) ? "almacen" : "gastos", icono: esConsumoDeAlmacen(e) ? "📦" : "📉", fecha: e.fecha, monto: Number(e.monto) || 0, titulo: e.concepto || "Gasto", sub: [e.proveedor, nombreParcela(e.parcelaId) || e.cultivo].filter(Boolean).join(" · "), parcelaId: e.parcelaId || null, cancelado: estaCancelado(e),
    noEs: estaCancelado(e) ? "cancelado: no cuenta" : !enCuenta.has(e.id) ? "personal o traspaso: no es del rancho" : fiados.has(e.id) ? "se compró fiado: es gasto, y el dinero sale al abonarle a su deuda" : esConsumoDeAlmacen(e) ? "producto que ya estaba en el almacén: es costo, el dinero salió al comprarlo" : "sin importe" });
  for (const c of data.compras || []) if (!ya.has(c.id)) suelto({ key: `compras:${c.id}`, tipo: "compra", reg: c, grupo: "compras", icono: "🧾", fecha: c.fecha, monto: Number(c.monto) || 0, titulo: c.descripcion || "Compra", sub: nombreParcela(c.parcelaId), parcelaId: c.parcelaId || null, noEs: c.estado === "aprobada" ? "sin importe" : c.estado === "rechazada" ? "rechazada: no cuenta" : "falta aprobarla: todavía no cuenta" });
  for (const e of data.entradas_inv || []) if (!ya.has(e.id)) { const inv = (data.inventario || []).find(i => i.id === e.insumoId), nombre = inv?.nombre || e.nombre || "insumo";
    suelto({ key: `entradas_inv:${e.id}`, tipo: "entrada", reg: e, grupo: "almacen", icono: e.esConteo ? "📋" : "📦", fecha: e.fecha, monto: costoAFinanzas(e), titulo: e.esConteo ? `Conteo: ${nombre}` : `${(Number(e.cantidad) || 0) < 0 ? "Salida" : "Entrada"}: ${nombre}`, sub: [e.proveedor || e.concepto || "", `${Number(e.cantidad) || 0} ${inv?.unidad || e.unidad || ""}`.trim()].filter(Boolean).join(" · "), parcelaId: e.parcelaId || null, noEs: e.esConteo ? "es un conteo, no dinero" : e.yaEsEgreso ? "es la misma compra que su gasto" : "no movió dinero" }); }
  // EL TRABAJO. Lo que alguien tecleó, uno por uno: se abre y se corrige. Lo demás (El día, las cuadrillas y la raya), junto
  // por día, lugar y actividad, igual que «Últimas actividades» del inicio; al tocarlo dice quiénes.
  const contable = new Map((data.actividadesContables || []).map(a => [a.id, a])), aMano = new Set((data.actividades || []).map(a => a.id)), delAlmacen = (a) => String(a.id).startsWith("alm:");
  for (const a of data.actividades || []) { const c = contable.get(a.id) || a; suelto({ key: `actividades:${a.id}`, tipo: "actividad", reg: c, grupo: "trabajo", icono: "🌿", fecha: a.fecha, monto: Number(c.costoTotal) || 0, titulo: a.tipo || "Actividad", sub: [lugarDeActividad(a, nombreParcela), ejecutor(a.registradoPor)].filter(Boolean).join(" · "), parcelaId: a.parcelaId || null, noEs: NO_ES_TRABAJO, ...(contable.has(a.id) ? {} : noCuentaPor(a)) }); }
  const demas = (data.actividadesContables || []).filter(a => !aMano.has(a.id) && Number(a.costoTotal) > 0);
  for (const a of demas) if (delAlmacen(a)) suelto({ key: `eventos:${a.id}`, grupo: "almacen", icono: "📦", fecha: a.fecha, monto: Number(a.costoTotal) || 0, titulo: a.tipo || "Uso del almacén", sub: nombreParcela(a.parcelaId), parcelaId: a.parcelaId || null, noEs: "se usó del almacén: el dinero salió al comprarlo" });
  const quien = quienLoHizo(data);   // con el nombre de su ficha, como en los reportes: buscarlo por como se le dice también lo encuentra en la raya
  for (const g of trabajoPorDia(demas.filter(a => !delAlmacen(a)), { catalogo, quien: (a) => quien(a) || (a.trabajadorNombre ? "" : ejecutor(a.registradoPor)) })) suelto({ key: `trabajo:${g.id}`, grupo: "trabajo", icono: "🌿", fecha: g.fecha, monto: g.costoTotal, titulo: g.tipo, ...conQuienes(g.personas, lugarDeActividad(g, nombreParcela)), parcelaId: g.parcelaId, noEs: NO_ES_TRABAJO });
  return filas.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")) || a.key.localeCompare(b.key));
}

const llano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Al buscar a una persona, de los renglones que juntan a varias queda SÓLO lo suyo: así «entró» y «salió» dicen cuánto se le
// ha pagado, no cuánto fue la raya completa.
export function filtrarMovimientos(filas = [], { grupo = "todos", desde = "", hasta = "", parcelaId = "", busca = "" } = {}) {
  const q = llano(busca).trim(), sale = [];
  for (const f of filas) {
    if ((grupo !== "todos" && f.grupo !== grupo) || (desde && (f.fecha || "") < desde) || (hasta && (f.fecha || "") > hasta) || (parcelaId && f.parcelaId !== parcelaId)) continue;
    if (!q || llano(`${f.titulo} ${f.sub} ${f.fecha} ${fechaCorta(f.fecha)}`).includes(q)) { sale.push(f); continue; }
    const suyos = (f.personas || []).filter(p => llano(p.quien).includes(q));
    if (suyos.length) { const { personas, ...resto } = f; sale.push({ ...resto, monto: sumarDinero(suyos.map(p => p.monto)), ...conQuienes(suyos, `de ${personas.length} personas`) }); }
  }
  return sale;
}
export const totalesDe = (filas = []) => { const S = (l) => sumarDinero(l.map(f => f.monto)); return { entro: S(filas.filter(f => f.lado === "entra")), salio: S(filas.filter(f => f.lado === "sale")), sinMover: S(filas.filter(f => !f.lado && !f.cancelado && !f.noCuenta && ["trabajo", "almacen"].includes(f.grupo))) }; };

// ELIMINAR UN MOVIMIENTO QUE NO ES DINERO (un trabajo, una compra sin pagar, una entrada al almacén). El renglón de la lista trae su registro en
// `reg`: por ahí se busca. Antes se buscaba por `mov.id`, que esta lista no trae: no borraba nada y, si era de cosecha, cancelaba las
// cosechas anotadas a mano, que tampoco traen identificador (24 dic). Lo de la cosecha se cancela, no se quita: queda el rastro.
export const SECCION_DE_MOVIMIENTO = { actividad: "actividades", compra: "compras", ingreso: "ingresos", egreso: "egresos", entrada: "entradas_inv" };
export function quitarMovimiento(mov, data, cuando) {
  const id = mov?.reg?.id, sec = SECCION_DE_MOVIMIENTO[mov?.tipo], cambios = []; if (!id || !sec) return { borrar: null, cambios };
  if (sec === "actividades") for (const c of data.cosechas || []) if ((c.registros || []).some(r => r.actividadId === id && !r.cancelado))
    cambios.push({ sec: "cosechas", item: { ...c, registros: c.registros.map(r => r.actividadId === id && !r.cancelado ? { ...r, cancelado: { motivo: "Se eliminó la actividad de cosecha que lo generó", por: "quien eliminó la actividad", cuando } } : r) } });
  return { borrar: { sec, id }, cambios };
}
