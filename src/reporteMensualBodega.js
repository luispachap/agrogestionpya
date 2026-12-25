// EL REPORTE MENSUAL DE EXCEL DE LA BODEGA (Luis, 21 dic: «me mandó eso también el ing. Benito»; «sí, con todo»).
// El libro que la bodega lleva cada mes desde antes del programa: una hoja por día («1»…«31»), CONCENTRADO, INVENTARIO,
// PROVEEDORES e INFORME DE VENTAS. Aquí se LEE (puro, sin red) y se guarda UN hecho por mes (`bod_mes_excel`).
//   · Es HISTORIA: no crea ventas, compras, gastos, pagos ni deudas, y ninguna cuenta de hoy lo suma (hay prueba).
//   · No inventa: una celda con error o vacía no vale cero «porque sí»; lo que no cuadra entre el informe y la suma de
//     sus días se DICE en `avisos` y no se corrige.
//   · Subir el mismo mes otra vez no duplica (identificador por mes y último día con venta); uno más completo manda.
//   · Los nombres (proveedores) viven en los datos, que sólo ven administración, Dirección y la bodega; nunca en el código.
import { sumarDinero, fmt } from "./calculos.js";
import { vigentes, nuevoEvento } from "./eventos.js";

export const T_MES_EXCEL = "bod_mes_excel";
const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
const llano = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v.replace(/[$,\s]/g, ""))) ? Number(v.replace(/[$,\s]/g, "")) : null));
const c2 = (n) => Math.round((Number(n) || 0) * 100) / 100, r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const dd = (n) => String(n).padStart(2, "0");
const diasDelMes = (mes) => new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0).getDate();
// Una fecha de Excel (número de serie) o escrita → AAAA-MM-DD; lo que no se entiende, "".
export function fechaDeExcel(v) {
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return `${d.getUTCFullYear()}-${dd(d.getUTCMonth() + 1)}-${dd(d.getUTCDate())}`; }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? "")); return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}

// De qué mes es: lo dice el nombre del archivo («…_OCTUBRE_26.xlsx»); si no, el título del informe con el año dicho.
export function mesDelArchivo(nombre = "", titulo = "") {
  for (const t of [llano(nombre).replace(/[_\-.]/g, " "), llano(titulo)]) {
    const i = MESES.findIndex(m => new RegExp(`\\b${m}\\b`).test(t)); if (i < 0) continue;
    const a = /\b(20\d{2})\b/.exec(t) || /\b(\d{2})\b(?!.*\b\d{2}\b)/.exec(t.replace(/XLSX?$/, "")); if (!a) continue;
    const anio = a[1].length === 4 ? Number(a[1]) : 2000 + Number(a[1]); if (anio < 2015 || anio > 2100) continue;
    return `${anio}-${dd(i + 1)}`;
  }
  return "";
}

export function esReporteMensual(hojas = []) {
  const n = new Set(hojas.map(h => llano(h.nombre)));
  return n.has("CONCENTRADO") && n.has("INFORME DE VENTAS") && hojas.some(h => /^\d{1,2}$/.test(String(h.nombre).trim()));
}

const hoja = (hojas, nombre) => hojas.find(h => llano(h.nombre) === nombre)?.filas || [];

// CONCENTRADO: bloques lado a lado, cada uno con su columna «DIA». Se ubican por sus encabezados, no por su posición.
function leerConcentrado(filas) {
  const iEnc = filas.findIndex(f => llano(f[0]) === "DIA" && f.some(c => llano(c) === "TOTAL")); if (iEnc < 1) return null;
  const titulos = filas[iEnc - 1].map(llano), enc = filas[iEnc].map(llano), mapa = {};
  // El título de una columna es el último escrito a su izquierda (o encima). El formato cambió con los años: en 2025 los
  // abonos a proveedores venían dentro de GASTOS y el rancho sólo traía sus préstamos.
  let t = "";
  enc.forEach((c, k) => {
    if (titulos[k]) t = titulos[k]; if (!c || c === "DIA") return;
    const pon = (campo) => { if (mapa[campo] == null) mapa[campo] = k; };
    if (/VENTAS/.test(t)) { if (/TOTAL/.test(c)) pon("ventas"); }
    else if (/PROVEEDOR/.test(t)) { if (/ABONO/.test(c)) pon("provAbono"); else if (/COMPRA|TOTAL/.test(c)) pon("provCompra"); }
    else if (/GASTO/.test(t)) { if (/EXTERN/.test(c)) pon("gastosExternos"); else if (/INTERN/.test(c)) pon("gastosInternos"); else if (/ABONO/.test(c)) pon("provAbono"); else if (/DEPOSITO/.test(c)) pon("depositos"); }
    else if (/RANCHO/.test(t)) { if (/ABONO/.test(c)) pon("ranchoAbono"); else if (/COMPRA/.test(c)) pon("ranchoCompra"); else if (/PRESTAMO/.test(c) || (/PRESTAMO/.test(t) && /TOTAL/.test(c))) pon("ranchoPrestamo"); }
    else if (/SUELDO/.test(t)) { if (/TOTAL/.test(c)) pon("sueldos"); }
    else if (/LONCHE/.test(t)) { if (/TOTAL/.test(c)) pon("lonches"); }
  });
  if (mapa.ventas == null) return null;
  const dias = [], totales = {};
  for (const f of filas.slice(iEnc + 1)) {
    const d = num(f[0]), esTotal = llano(f[0]) === "TOTAL";
    if (!esTotal && !(d >= 1 && d <= 31 && Number.isInteger(d))) continue;
    const x = {}; for (const [k, c] of Object.entries(mapa)) { const v = num(f[c]); if (v != null) x[k] = c2(v); }
    if (esTotal) Object.assign(totales, x); else dias.push({ dia: d, ...x });
  }
  return { dias, totales, campos: Object.keys(mapa) };
}

const CLAVES_INFORME = [["inventarioInicial", /^INVENTARIO INI/], ["inventarioFinal", /^INVENTARIO FIN/], ["ventas", /^VENTA TOTAL/], ["ranchoPrestamo", /^PRESTAMOS? RANCHO/],
  ["ranchoCompra", /^COMPRAS? RANCHO/], ["ranchoAbono", /^ABONOS? A RANCHO/], ["provAbono", /^ABONOS? A PROVE/], ["provCompra", /^COMPRAS? PROVE/], ["gastos", /^GASTOS/], ["sueldos", /^SUELDOS/],
  ["lonches", /^LONCHES/], ["provSaldoInicial", /^SALDO INICIAL PROVE/], ["provSaldoFinal", /^SALDO FINAL PROVE/], ["clientesSaldoInicial", /^SALDO INICIAL DE CLIENTES/], ["clientesSaldoFinal", /^SALDO FINAL DE CLIENTES/],
  ["efectivoInicial", /^SALDO INICIAL EFECTIVO/], ["efectivoFinal", /^SALDO FINAL EFECTIVO/], ["comisiones", /^COMISION/]];
function leerInforme(filas) {
  const x = {}; let titulo = "";
  for (const f of filas) { const k = llano(f[0]); if (!k) continue; if (/^REPORTE DE VENTA/.test(k)) { titulo = String(f[0]); continue; }
    const c = CLAVES_INFORME.find(([, re]) => re.test(k)); if (!c) continue; const v = f.slice(1).map(num).find(n => n != null); if (v != null) x[c[0]] = c2(v); }
  return { informe: x, titulo };
}

// LA HOJA DE UN DÍA: cómo se cobró (efectivo, transferencia, a crédito, abonos) y qué se vendió de cada producto.
const ETIQUETAS_DIA = [["ventas", /^VENTA DEL DIA/], ["creditos", /^CREDITOS?$/], ["abonos", /^ABONOS?$/], ["efectivo", /^EFECTIVO$/], ["transferencia", /^TRANSFERENCIAS?$/], ["comision", /^COMISION$/]];
function leerDia(filas) {
  const x = {}, productos = [];
  // Las etiquetas del cuadro del día van en una columna (la de «Venta del dia:») con su valor a la derecha.
  let col = -1;
  for (const f of filas) { const i = f.findIndex(c => /^VENTA DEL DIA/.test(llano(c))); if (i >= 0) { col = i; break; } }
  if (col >= 0) for (const f of filas) { const k = llano(f[col]).replace(/:$/, "").trim(); if (!k) continue; const e = ETIQUETAS_DIA.find(([, re]) => re.test(k)); if (!e || x[e[0]] != null) continue;
    const v = num(f[col + 1]); if (v != null) x[e[0]] = c2(v); }
  // El cuadro de productos: a la izquierda los kilos (entrada, venta, merma); a la derecha el importe («VTA DEL DIA»).
  const iP = filas.findIndex(f => llano(f[0]) === "PRODUCTO" && f.some(c => /^VENTA$/.test(llano(c))));
  if (iP >= 0) {
    const enc = filas[iP].map(llano), cVenta = enc.findIndex(c => c === "VENTA"), cEntrada = enc.findIndex(c => c === "ENTRADA"), cMerma = enc.findIndex(c => /MERMA|BASURA/.test(c));
    let cImp = -1, cNom = -1, cCompra = -1;
    for (let k = iP; k < Math.min(filas.length, iP + 3); k++) { const e2 = filas[k].map(llano); const i = e2.findIndex(c => /^VTA DEL DIA/.test(c)); if (i >= 0) { cImp = i; cCompra = e2.findIndex(c => /^PRECIO COMPRA/.test(c)); cNom = cCompra - 1; break; } }
    for (const f of filas.slice(iP + 1)) {
      const nombre = String(f[0] ?? "").trim(); if (!nombre) continue; if (/^(KG|TOTAL)/.test(llano(nombre))) continue;
      const kilos = cVenta >= 0 ? num(f[cVenta]) : null, importe = cImp >= 0 ? num(f[cImp]) : null, entrada = cEntrada >= 0 ? num(f[cEntrada]) : null, merma = cMerma >= 0 ? num(f[cMerma]) : null;
      if (!(kilos > 0) && !(importe > 0) && !(entrada > 0) && !(merma > 0)) continue;
      productos.push({ nombre, kilos: r3(kilos > 0 ? kilos : 0), importe: cImp >= 0 ? c2(importe > 0 ? importe : 0) : null, entrada: r3(entrada > 0 ? entrada : 0), merma: r3(merma > 0 ? merma : 0) });
    }
    void cNom;
  }
  return { ...x, productos };
}

function leerInventario(filas) {
  const i = filas.findIndex(f => llano(f[0]) === "PRODUCTO" && f.some(c => /^KG$/.test(llano(c)))); if (i < 0) return [];
  const enc = filas[i].map(llano), cKg = enc.findIndex(c => c === "KG"), cCosto = enc.findIndex(c => /^COSTO/.test(c)), cTot = enc.findIndex(c => c === "TOTAL");
  const l = [];
  for (const f of filas.slice(i + 1)) { const nombre = String(f[0] ?? "").trim(); if (!nombre || /^TOTAL/.test(llano(nombre))) continue;
    const kilos = num(f[cKg]), costo = cCosto >= 0 ? num(f[cCosto]) : null, total = cTot >= 0 ? num(f[cTot]) : null; if (!(kilos > 0.05)) continue;
    l.push({ nombre, kilos: r3(kilos), costo: costo != null ? c2(costo) : null, total: total != null ? c2(total) : null }); }
  return l;
}

// PROVEEDORES: un libro corrido por proveedor (FECHA · SALDO INICIAL · COMPRA · ABONO · SALDO FINAL), lado a lado. De
// cada uno, lo de ESTE mes: compras, abonos, cuántos movimientos y el saldo con que cerró (el del último renglón hasta
// el fin de mes). El primero suele ser el rancho: se marca y no se cuenta como proveedor.
function leerProveedores(filas, mes) {
  const iEnc = filas.findIndex(f => f.filter(c => llano(c) === "FECHA").length >= 1 && f.some(c => /^SALDO FINAL/.test(llano(c)))); if (iEnc < 1) return [];
  const enc = filas[iEnc].map(llano), nombres = filas[iEnc - 1], fin = `${mes}-${dd(diasDelMes(mes))}`, ini = `${mes}-01`, l = [];
  enc.forEach((c, i) => {
    if (c !== "FECHA") return; const nombre = String(nombres[i] ?? "").replace(/\s+/g, " ").trim(); if (!nombre) return;
    const sig = enc.indexOf("FECHA", i + 1), tope = sig < 0 ? enc.length : sig, col = (re) => { for (let k = i + 1; k < tope; k++) if (re.test(enc[k])) return k; return -1; };
    const cCompra = col(/^COMPRA/), cAbono = col(/^ABONO/), cFinal = col(/^SALDO FINAL/), cIni = col(/^SALDO INI/);
    let compras = 0, abonos = 0, movs = 0, saldo = null, saldoAntes = null;
    for (const f of filas.slice(iEnc + 1)) { const fecha = fechaDeExcel(f[i]); if (!fecha || fecha > fin) continue;
      const sf = num(f[cFinal]); if (fecha < ini) { if (sf != null) saldoAntes = c2(sf); continue; }
      if (saldoAntes == null && movs === 0 && num(f[cIni]) != null) saldoAntes = c2(num(f[cIni]));
      compras = sumarDinero(compras, c2(num(f[cCompra]) || 0)); abonos = sumarDinero(abonos, c2(num(f[cAbono]) || 0)); movs++; if (sf != null) saldo = c2(sf); }
    if (!movs && !(Math.abs(saldoAntes || 0) > 0.005)) return;
    l.push({ nombre, esRancho: /^RANCHO/.test(llano(nombre)), compras, abonos, movimientos: movs, saldoInicial: saldoAntes, saldoFinal: saldo != null ? saldo : saldoAntes });
  });
  return l;
}

const CAMPOS_DE_DIA = ["ventas", "provCompra", "provAbono", "gastosExternos", "gastosInternos", "depositos", "ranchoPrestamo", "ranchoCompra", "ranchoAbono", "sueldos", "lonches", "efectivo", "transferencia", "creditos", "abonos", "comision"];

// Lee un libro ya abierto (`hojas`: [{ nombre, filas }], como las da el importador). Devuelve null si no es de éstos.
export function leerReporteMensual(hojas = [], { nombre = "" } = {}) {
  if (!esReporteMensual(hojas)) return null;
  const { informe, titulo } = leerInforme(hoja(hojas, "INFORME DE VENTAS")), mes = mesDelArchivo(nombre, titulo), avisos = [];
  if (!mes) return { ok: false, nombre, dice: "No se pudo saber de qué mes y año es: el nombre del archivo tiene que decirlo (por ejemplo «REPORTE DE VENTAS OCTUBRE 26»)." };
  const con = leerConcentrado(hoja(hojas, "CONCENTRADO"));
  if (!con) return { ok: false, nombre, mes, dice: "La hoja CONCENTRADO no trae las ventas por día donde se esperaban." };
  const tope = diasDelMes(mes), porDia = new Map(con.dias.filter(d => d.dia <= tope).map(d => [d.dia, d]));
  const productos = new Map();
  for (const h of hojas) { const n = String(h.nombre).trim(); if (!/^\d{1,2}$/.test(n)) continue; const dia = Number(n); if (dia < 1 || dia > tope) continue;
    const d = leerDia(h.filas), base = porDia.get(dia) || { dia };
    for (const k of ["efectivo", "transferencia", "creditos", "abonos", "comision"]) if (d[k] != null) base[k] = d[k];
    if (d.ventas != null && base.ventas != null && Math.abs(d.ventas - base.ventas) > 1) avisos.push(`El día ${dia} dice ${fmt(d.ventas)} en su hoja y ${fmt(base.ventas)} en el concentrado: se toma el del concentrado.`);
    if (base.ventas == null && d.ventas != null) base.ventas = d.ventas;
    porDia.set(dia, base);
    if ((base.ventas || 0) > 0) for (const p of d.productos) { const z = productos.get(p.nombre) || { nombre: p.nombre, kilos: 0, importe: null, entrada: 0, merma: 0, dias: 0 };
      z.kilos = r3(z.kilos + p.kilos); if (p.importe != null) z.importe = sumarDinero(z.importe || 0, p.importe); z.entrada = r3(z.entrada + p.entrada); z.merma = r3(z.merma + p.merma); if (p.kilos > 0 || p.importe > 0) z.dias++; productos.set(p.nombre, z); }
  }
  const dias = [...porDia.values()].sort((a, b) => a.dia - b.dia).map(d => ({ ...d, fecha: `${mes}-${dd(d.dia)}` }))
    .filter(d => CAMPOS_DE_DIA.some(k => Math.abs(d[k] || 0) > 0.005));
  const total = {}; for (const k of CAMPOS_DE_DIA) { const t = dias.reduce((s, d) => sumarDinero(s, d[k] || 0), 0); if (dias.some(d => d[k] != null)) total[k] = t; }
  total.gastos = sumarDinero(total.gastosExternos || 0, total.gastosInternos || 0);
  const conVenta = dias.filter(d => (d.ventas || 0) > 0), hasta = conVenta.length ? conVenta[conVenta.length - 1].fecha : "";
  // Lo que dice el informe contra la suma de sus días: se avisa, no se corrige.
  for (const [k, que] of [["ventas", "La venta del mes"], ["provCompra", "Las compras a proveedores"], ["provAbono", "Los abonos a proveedores"], ["sueldos", "Los sueldos"], ["lonches", "Los lonches"], ["gastos", "Los gastos"], ["ranchoAbono", "Los abonos al rancho"]])
    if (informe[k] != null && total[k] != null && Math.abs(informe[k] - total[k]) > 1) avisos.push(`${que}: el informe dice ${fmt(informe[k])} y sus días suman ${fmt(total[k])}.`);
  const conImporte = [...productos.values()].some(p => p.importe != null), sumaProd = conImporte ? [...productos.values()].reduce((s, p) => sumarDinero(s, p.importe || 0), 0) : null;
  if (sumaProd != null && total.ventas > 0 && Math.abs(sumaProd - total.ventas) > total.ventas * 0.005) avisos.push(`Lo vendido producto por producto suma ${fmt(sumaProd)} y la venta del mes es ${fmt(total.ventas)}: se enseña como viene.`);
  const proveedores = leerProveedores(hoja(hojas, "PROVEEDORES"), mes);
  return { ok: true, nombre, mes, hasta, completo: hasta === `${mes}-${dd(tope)}` || conVenta.length >= tope - 2, dias, total, informe,
    productos: [...productos.values()].filter(p => p.kilos > 0 || p.importe > 0 || p.merma > 0 || p.entrada > 0).sort((a, b) => (b.importe || 0) - (a.importe || 0) || b.kilos - a.kilos), productosSuman: sumaProd,
    inventarioFinal: leerInventario(hoja(hojas, "INVENTARIO")), proveedores, avisos };
}

// ── LO QUE SE GUARDA ────────────────────────────────────────────────────────────────────────────────────────────
export const idDeMesExcel = (mes, hasta) => `${T_MES_EXCEL}-${mes}-${String(hasta || "").slice(8) || "00"}`;
// Vale UNO por mes: el que llega más lejos (más días); a igual alcance, el que se guardó al último.
export function mesesDeExcel(eventos = []) {
  const por = new Map();
  for (const e of vigentes(eventos)) { if (e.tipo !== T_MES_EXCEL) continue; const d = e.datos || {}, a = por.get(d.mes);
    if (!a || (d.hasta || "") > (a.hasta || "") || ((d.hasta || "") === (a.hasta || "") && (e.capturado || e.cuando || "") > (a._cuando || ""))) por.set(d.mes, { ...d, id: e.id, _cuando: e.capturado || e.cuando || "" }); }
  return [...por.values()].sort((a, b) => a.mes.localeCompare(b.mes));
}
// Lo que dice un libro, en una huella corta: para saber si es el mismo que ya está, letra por letra.
const huellaDeLibro = (d) => { const { id, _cuando, avisos, reemplaza, ok, productosSuman, ...x } = d || {}; void id; void _cuando; void avisos; void reemplaza; void ok; void productosSuman;
  const orden = (v) => (Array.isArray(v) ? v.map(orden) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, orden(v[k])])) : v); let h = 0x811c9dc5; for (const c of JSON.stringify(orden(x))) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return h.toString(36); };
// De varias lecturas, qué se guarda: una por mes (la que llega más lejos), sin lo que ya está igual o más completo. Un mes que llega igual de lejos
// y dice OTRA COSA es el mismo libro corregido: vale ése, y la versión de antes, si alguien la vuelve a subir, no lo regresa (24 dic).
export function eventosDeLosMeses(lecturas = [], { eventos = [], quien = null, cuando = "", fecha = "" } = {}) {
  const ya = new Map(mesesDeExcel(eventos).map(m => [m.mes, m])), mejor = new Map(), repetidos = [], malos = [];
  for (const l of lecturas) { if (!l || !l.ok) { if (l) malos.push(l); continue; } const a = mejor.get(l.mes); if (a) repetidos.push(l.mes); if (!a || l.hasta > a.hasta) mejor.set(l.mes, l); }
  const nuevos = [], yaEstan = [], corregidos = [], vistas = new Set(eventos.filter(e => e?.tipo === T_MES_EXCEL).map(e => `${e.datos?.mes}|${huellaDeLibro(e.datos)}`));
  for (const l of [...mejor.values()].sort((a, b) => a.mes.localeCompare(b.mes))) {
    const a = ya.get(l.mes), corrige = !!a && (a.hasta || "") === l.hasta && !vistas.has(`${l.mes}|${huellaDeLibro(l)}`); if (a && (a.hasta || "") >= l.hasta && !corrige) { yaEstan.push(l.mes); continue; }
    const { ok, avisos, productosSuman, ...datos } = l; void ok; void productosSuman;
    if (corrige) corregidos.push(l.mes);
    nuevos.push(nuevoEvento({ id: `${idDeMesExcel(l.mes, l.hasta)}${corrige ? `-${huellaDeLibro(l)}` : ""}`, tipo: T_MES_EXCEL, cuando, fecha, quien, datos: { ...datos, avisos, ...(a ? { reemplaza: a.id } : {}) } }));
  }
  return { eventos: nuevos, yaEstan, corregidos, repetidos: [...new Set(repetidos)], malos };
}

// ── LO QUE SE ENSEÑA ────────────────────────────────────────────────────────────────────────────────────────────
// Los días del Excel, para el calendario y el pronóstico de la bodega (sólo donde no hay nada mejor: lo decide quien llama).
export function diasDeExcel(eventos = [], { desde = "", hasta = "" } = {}) {
  const l = [];
  for (const m of mesesDeExcel(eventos)) for (const d of m.dias || []) { if (!((d.ventas || 0) > 0)) continue; if ((desde && d.fecha < desde) || (hasta && d.fecha > hasta)) continue; l.push({ fecha: d.fecha, ventas: d.ventas }); }
  return l;
}
// Lo del periodo, del Excel: por mes (sólo con los días que caen dentro) y el total. `completo` = el periodo toma el mes entero.
export function excelDelPeriodo(eventos = [], { desde = "", hasta = "" } = {}) {
  const meses = [];
  for (const m of mesesDeExcel(eventos)) {
    const ini = `${m.mes}-01`, fin = `${m.mes}-${dd(diasDelMes(m.mes))}`; if ((hasta && ini > hasta) || (desde && fin < desde)) continue;
    const completo = m.completo !== false && (!desde || desde <= ini) && (!hasta || hasta >= fin), dias = (m.dias || []).filter(d => (!desde || d.fecha >= desde) && (!hasta || d.fecha <= hasta));
    const t = {}; for (const k of CAMPOS_DE_DIA) if (dias.some(d => d[k] != null)) t[k] = dias.reduce((s, d) => sumarDinero(s, d[k] || 0), 0);
    t.gastos = sumarDinero(t.gastosExternos || 0, t.gastosInternos || 0);
    if (!dias.length) continue;
    meses.push({ mes: m.mes, hasta: m.hasta, completo, dias: dias.filter(d => (d.ventas || 0) > 0).length, total: t, informe: completo ? m.informe || {} : null,
      productos: completo ? m.productos || [] : [], proveedores: completo ? m.proveedores || [] : [], inventarioFinal: completo ? m.inventarioFinal || [] : [], avisos: m.avisos || [] });
  }
  const total = {}; for (const k of [...CAMPOS_DE_DIA, "gastos"]) if (meses.some(m => m.total[k] != null)) total[k] = meses.reduce((s, m) => sumarDinero(s, m.total[k] || 0), 0);
  const prod = new Map(), prov = new Map();
  for (const m of meses) { for (const p of m.productos) { const z = prod.get(p.nombre) || { nombre: p.nombre, kilos: 0, importe: null, merma: 0 }; z.kilos = r3(z.kilos + (p.kilos || 0)); if (p.importe != null) z.importe = sumarDinero(z.importe || 0, p.importe); else z.sinImporte = true; z.merma = r3(z.merma + (p.merma || 0)); prod.set(p.nombre, z); }
    for (const p of m.proveedores) { if (p.esRancho) continue; const k = llano(p.nombre), z = prov.get(k) || { nombre: p.nombre, compras: 0, abonos: 0, saldoFinal: null }; z.compras = sumarDinero(z.compras, p.compras || 0); z.abonos = sumarDinero(z.abonos, p.abonos || 0); z.saldoFinal = p.saldoFinal; z.alMes = m.mes; prov.set(k, z); } }
  const ultimo = meses.filter(m => m.completo).slice(-1)[0] || null, primero = meses.find(m => m.completo) || null;
  return { meses, total, dias: meses.reduce((s, m) => s + m.dias, 0), completos: meses.filter(m => m.completo).map(m => m.mes),
    productos: [...prod.values()].sort((a, b) => (b.importe || 0) - (a.importe || 0) || b.kilos - a.kilos), proveedores: [...prov.values()].sort((a, b) => b.compras - a.compras),
    alInicio: primero ? { mes: primero.mes, ...primero.informe } : null, alCierre: ultimo ? { mes: ultimo.mes, ...ultimo.informe, inventario: ultimo.inventarioFinal } : null };
}
