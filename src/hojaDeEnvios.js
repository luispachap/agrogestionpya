// ============================================================
//  AgroGestión — La hoja de envíos de una cosecha (Luis, 20 dic: «Migue me mandó esto… las ventas del chile»)
//  Puro. El Excel «Cosecha de chiles 2026»: una hoja por CLIENTE con sus envíos (parcela · fecha · tipo · bultos · peso ·
//  precio) y, al lado, lo que ese cliente ha dado (adeudo, préstamos, costales); y una hoja con la superficie de cada
//  parcela.
//
//  QUÉ SALE DE AQUÍ
//  · Cada envío (un cliente, una parcela, un día) se PROPONE como una salida de siempre (`salida_bascula`, salidas.js)
//    con el peso ya neto que dice la hoja (`sinBascula`: se pesó por bultos, no hay ticket de camión), sus kilos y su
//    precio por categoría. Con eso el rendimiento y «Para decidir» saben lo que salió y lo que valió, por parcela.
//    Identificador fijo por cliente, parcela y día: subir la hoja dos veces no duplica.
//  · La superficie de cada parcela se PROPONE; ponerla lo decide una persona.
//  QUÉ NO
//  · Leerla no crea ingresos, cobros, deudas ni préstamos. Lo que el cliente ha dado (la columna «Pagos») se enseña, y
//    guardarlo en Deudas lo aprueba una persona (`deudasDeLaHoja` en src/deudas.js, `LoQueHaDado` en partes/deudas.jsx).
//  · Qué parcela de la app es cada nombre escrito lo dice una persona (se propone sólo cuando casa con UNA).
// ============================================================
import { salidasDe, idsDeSalida } from "./salidas.js";
import { fmt, fmtN, multiplicarDinero, sumarDinero } from "./calculos.js";
const texto = (v) => (v === null || v === undefined ? "" : String(v)).replace(/\s+/g, " ").trim();
const plano = (v) => texto(v).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
const numero = (v) => { if (typeof v === "number") return Number.isFinite(v) ? v : null; const t = texto(v).replace(/[$,\s]/g, ""); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
const dos = (x) => String(x).padStart(2, "0");
// Una fecha de Excel: el número de serie (días desde 1900), una fecha ya leída o «2026-10-30».
export function fechaDeCelda(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return `${v.getUTCFullYear()}-${dos(v.getUTCMonth() + 1)}-${dos(v.getUTCDate())}`;
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5); return `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}-${dos(d.getUTCDate())}`; }
  const m = texto(v).match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const k = texto(v).match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/); if (k) return `${k[3]}-${dos(k[2])}-${dos(k[1])}`;   // día/mes/año, como se escribe aquí
  return null;
}
const CATEGORIA = [[/^1(ERA?S?|RA|°|A)?$|^PRIMERAS?$/, "Primera"], [/^2(DAS?|A|°)?$|^SEGUNDAS?$/, "Segunda"], [/^3(ERA?S?|RA|°|A)?$|^TERCERAS?$/, "Tercera"], [/^PINTOS?$/, "Pintos"]];
export function categoriaDe(escrito) { const t = plano(escrito); for (const [re, n] of CATEGORIA) if (re.test(t)) return n; return texto(escrito); }
const kg3 = (x) => Math.round(x * 1000) / 1000;
const llave = (s) => plano(s).replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();

export function leerHojaDeEnvios(hojas = []) {
  const envios = new Map(), pagos = [], hectareas = [], descartadas = []; let titulo = "";
  for (const h of hojas) {
    const filas = h.filas || [];
    if (!titulo) for (const f of filas.slice(0, 3)) { const t = (f || []).map(texto).find(x => /^COSECHA DE /i.test(x)); if (t) { titulo = t; break; } }
    // La hoja de superficies: «| Superficie (Has) | …» y un renglón por parcela.
    const rSup = filas.findIndex(f => (f || []).some(v => /^SUPERFICIE/.test(plano(v))));
    if (rSup >= 0) { const c = filas[rSup].findIndex(v => /^SUPERFICIE/.test(plano(v)));
      for (const f of filas.slice(rSup + 1)) { const nombre = (f || []).slice(0, c).map(texto).find(Boolean), ha = numero(f?.[c]); if (nombre && ha > 0) hectareas.push({ parcela: nombre, ha }); }
      continue; }
    // La hoja de un cliente: el renglón con Parcela · Fecha · Tipo · Bultos · Peso · Precio.
    const rEnc = filas.findIndex(f => { const e = (f || []).map(plano); return e.includes("PARCELA") && e.includes("FECHA") && e.includes("TIPO") && e.includes("PESO"); });
    if (rEnc < 0) continue;
    const e = filas[rEnc].map(plano), col = (n) => e.indexOf(n);
    const cP = col("PARCELA"), cF = col("FECHA"), cT = col("TIPO"), cB = col("BULTOS"), cK = col("PESO"), cPr = col("PRECIO");
    let cliente = h.nombre;
    for (const f of filas.slice(0, rEnc)) { const i = (f || []).findIndex(v => plano(v) === "CLIENTE"); if (i >= 0 && texto(f[i + 1])) cliente = texto(f[i + 1]); }
    for (let r = rEnc + 1; r < filas.length; r++) {
      const f = filas[r] || [], parcela = texto(f[cP]); if (!parcela) continue;
      const fecha = fechaDeCelda(f[cF]), kg = numero(f[cK]);
      if (!fecha || !(kg > 0)) { if (texto(f[cF]) || texto(f[cK])) descartadas.push({ hoja: h.nombre, renglon: r + 1, motivo: !fecha ? "no se pudo leer la fecha" : "no trae peso" }); continue; }
      const k = `${llave(cliente)}|${llave(parcela)}|${fecha}`, x = envios.get(k) || { cliente, parcela, fecha, categorias: [], hoja: h.nombre };
      const precio = cPr >= 0 ? numero(f[cPr]) : null, bultos = cB >= 0 ? numero(f[cB]) : null, cat = categoriaDe(f[cT]) || "Sin clasificar";
      const ya = x.categorias.find(c => c.categoria === cat && (c.precioKg || null) === (precio > 0 ? precio : null));
      if (ya) { ya.kg = kg3(ya.kg + kg); ya.bultos = (ya.bultos || 0) + (bultos || 0); } else x.categorias.push({ categoria: cat, kg, precioKg: precio > 0 ? precio : null, bultos: bultos > 0 ? bultos : null });
      envios.set(k, x);
    }
    // Lo que el cliente ha dado: «Fecha | Concepto / Tipo | Monto» a la derecha. Sólo para enseñarlo.
    const cC = e.findIndex(v => /^CONCEPTO/.test(v)), cM = e.indexOf("MONTO"), cF2 = cC > 0 ? e.lastIndexOf("FECHA", cC) : -1;
    if (cC >= 0 && cM >= 0) for (const f of filas.slice(rEnc + 1)) { const m = numero(f?.[cM]); if (m > 0 && texto(f[cC])) pagos.push({ cliente, fecha: cF2 >= 0 && cF2 !== cF ? fechaDeCelda(f[cF2]) : null, concepto: texto(f[cC]), monto: m }); }
  }
  const lista = [...envios.values()].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.parcela.localeCompare(b.parcela));
  if (!lista.length) return null;
  const cultivoEscrito = texto(titulo.replace(/^COSECHA DE /i, "").replace(/\b\d{4}\b/, ""));
  return { titulo, cultivoEscrito, envios: lista, pagos, hectareas, descartadas, parcelasEscritas: [...new Set(lista.map(x => x.parcela).concat(hectareas.map(x => x.parcela)).map(p => plano(p)))].map(p => lista.find(x => plano(x.parcela) === p)?.parcela || hectareas.find(x => plano(x.parcela) === p).parcela) };
}

// Qué parcela de la app es un nombre escrito: sólo si casa con UNA («El 53», «R1» = Rancho 1). Si no, la dice una persona.
export function proponerParcelaDeEnvio(escrito, parcelas = []) {
  const t = plano(escrito), sinEspacios = (s) => plano(s).replace(/\s+/g, "");
  let c = parcelas.filter(p => sinEspacios(p.nombre) === sinEspacios(t));
  if (c.length !== 1) { const m = t.match(/^R(?:ANCHO)?\s*(\d{1,2})$/); if (m) c = parcelas.filter(p => /^RANCHO\s*\d+$/.test(plano(p.nombre)) && plano(p.nombre).replace(/\D/g, "") === m[1]); }
  return c.length === 1 ? c[0].id : "";
}

export const idDeEnvio = (x) => `salida_bascula-hoja-${llave(x.cliente)}-${llave(x.parcela)}-${x.fecha}`;
// Lo que la hoja dice distinto de la salida como está hoy: un precio que faltaba, un peso, una categoría de más o de menos. Lo que la app ya
// sabe y la hoja no trae (el precio que se puso aquí) no se pierde, y eso solo no es un cambio.
function loQueCambio(x, s) {
  const son = (l) => { const m = new Map(); for (const c of l || []) { const k = plano(c.categoria), y = m.get(k) || { ...c, kg: 0 }; m.set(k, { ...y, kg: kg3(y.kg + (Number(c.kg) || 0)), precioKg: Number(c.precioKg) > 0 ? Number(c.precioKg) : y.precioKg || null }); } return m; };
  const hoja = son(x.categorias), hoy = son(s.categorias), dice = [], precio = (p) => (p ? fmt(p) : "sin precio");
  for (const [k, h] of hoja) { const a = hoy.get(k); if (!a) { dice.push(`${h.categoria}: ${fmtN(h.kg)} kg que no estaban`); continue; }
    if (Math.abs(a.kg - h.kg) > 0.0005) dice.push(`${h.categoria}: ${fmtN(a.kg)} → ${fmtN(h.kg)} kg`);
    if (h.precioKg && h.precioKg !== a.precioKg) dice.push(`${h.categoria}: ${precio(a.precioKg)} → ${precio(h.precioKg)}`); }
  for (const [k, a] of hoy) if (!hoja.has(k)) dice.push(`${a.categoria}: ${fmtN(a.kg)} kg que la hoja ya no trae`);
  if (!dice.length) return null;
  const categorias = [...hoja].map(([k, h]) => ({ ...(hoy.get(k) || { bultos: null }), ...h, precioKg: h.precioKg || hoy.get(k)?.precioKg || null })), conPrecio = categorias.filter(c => c.precioKg);
  // El peso de un ticket de báscula no lo cambia una hoja: sólo el que salió de la hoja.
  return { dice, importe: conPrecio.length ? sumarDinero(conPrecio.map(c => multiplicarDinero(c.precioKg, c.kg))) : null, datos: { categorias, ...(s.sinBascula ? { pesadas: [{ neto: kg3(categorias.reduce((t, c) => t + c.kg, 0)), sinBascula: true }] } : {}) } };
}
// Los envíos listos para guardarse como salidas. `parcelaDe` = { [nombre escrito en mayúsculas]: parcelaId }. Lo que ya
// está (mismo cliente, parcela y día) no se repite; el envío cuya parcela nadie ha dicho se queda fuera, y se dice. Si ya está y la hoja ahora
// dice otra cosa, va en `cambian` ({ envio, salida, dice, importe, datos }): una persona decide si se pone (24 dic: decía «ya estaban» y ya).
export function salidasDeLaHoja({ lectura, parcelaDe = {}, cultivo = "", eventos = [], nota = "" }) {
  const hay = new Set(eventos.map(e => e.id)), hoy = new Map(salidasDe(eventos).flatMap(s => idsDeSalida(s).map(i => [i, s]))), listas = [], yaEstan = [], sinParcela = [], cambian = [];
  for (const x of lectura?.envios || []) {
    const id = idDeEnvio(x); if (hay.has(id)) { const s = hoy.get(id), c = s ? loQueCambio(x, s) : null; if (c) cambian.push({ envio: x, salida: s, ...c }); else yaEstan.push(x); continue; }   // ya está: no hay que volver a decir su parcela
    const parcelaId = parcelaDe[plano(x.parcela)] || "";
    if (!parcelaId) { sinParcela.push(x); continue; }
    const neto = kg3(x.categorias.reduce((s, c) => s + c.kg, 0));
    listas.push({ id, fecha: x.fecha, datos: { cultivo, parcelaId, cliente: x.cliente, pesadas: [{ neto }], categorias: x.categorias, nota, deHoja: { hoja: x.hoja, parcelaEscrita: x.parcela } } });
  }
  return { listas, yaEstan, sinParcela, cambian };
}
// Al volver a subirla: qué parcela se dijo que era cada nombre (vale la última, también si después se corrigió la salida) y de
// qué cultivo son los envíos de ESTA hoja que ya están. Lo que una persona ya dijo no se pregunta otra vez.
//   vigentes   los hechos vigentes (`vigentes(data.eventos)`): lo cancelado y lo corregido no opina
export function loQueYaSeDijoDeLaHoja(lectura, vigentes = []) {
  const ids = new Set((lectura?.envios || []).map(idDeEnvio)), parcelaDe = {}, cultivos = new Set();
  for (const e of vigentes.filter(x => x.tipo === "salida_bascula" && x.datos?.deHoja?.parcelaEscrita).sort((a, b) => String(a.capturado || a.cuando).localeCompare(String(b.capturado || b.cuando)))) {
    const { parcelaId, cultivo, cliente, deHoja } = e.datos; if (parcelaId) parcelaDe[plano(deHoja.parcelaEscrita)] = parcelaId;
    if (cultivo && ids.has(idDeEnvio({ cliente, parcela: deHoja.parcelaEscrita, fecha: e.fecha }))) cultivos.add(cultivo);
  }
  return { parcelaDe, cultivo: cultivos.size === 1 ? [...cultivos][0] : "" };
}
export const resumenDeEnvios = (envios = []) => ({ envios: envios.length, kg: kg3(envios.reduce((s, x) => s + x.categorias.reduce((a, c) => a + c.kg, 0), 0)),
  importe: Math.round(envios.reduce((s, x) => s + x.categorias.reduce((a, c) => a + (c.precioKg ? Math.round(c.kg * c.precioKg * 100) : 0), 0), 0)) / 100,
  sinPrecioKg: kg3(envios.reduce((s, x) => s + x.categorias.filter(c => !c.precioKg).reduce((a, c) => a + c.kg, 0), 0)) });
