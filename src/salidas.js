// LA SALIDA POR BÁSCULA, DE CUALQUIER CULTIVO (Luis, 7 dic). Casi todo sale de la parcela directo al camión: «se Tara el
// camión y la cosecha… todos se venden por kilo… la báscula siempre da un ticket… de pronto dan un papel manuscrito,
// pero siempre va alguien a verificar la pesada». Y «en todo hay calidades y categorías»: chile primera, segunda,
// tercera y pintos; tomate y tomatillo por color y tamaño (canica, verde, rojo — «es importante que se respete si se
// pactan rojos o verdes porque tienen precios diferentes»); ajo por calibre y lo aparte (pata de perro, corona,
// bombón…). «Podríamos decir: salieron tantas toneladas de primera y tantas de segunda y el precio promedio de cada una
// fue tal.»
//
// UN EVENTO por salida (`salida_bascula`): lo que se dijo, tal cual —cada pesada con su bruto y su tara, la foto del
// ticket (o del papel a mano), quién verificó, cuánto de cada categoría y a qué precio si ya se sabe, lo pactado—. El
// neto, el cuadre y la estadística se CALCULAN; no se guardan. Un precio que se supo después es una corrección del
// evento (`corregirEvento`, con motivo), no un dato que se pisa. Con precio, ES UNA VENTA y cuenta como ingreso del rancho el
// día que salió (Luis, 23 dic; src/dineroMovido.js): antes sólo la veía «Para decidir» y los ingresos seguían en cero. El
// COBRO es otro hecho: un ingreso ligado (`salidaId`), que es dinero que entra y no otra venta. `contraAdelanto` = se entregó
// contra lo que el cliente ya había dado: es venta y no trae dinero.
import { nuevoEvento, vigentes } from "./eventos.js";
import { sumarDinero, multiplicarDinero, aCentavos } from "./calculos.js";

export const T_SALIDA = "salida_bascula";

const sinAcentos = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const texto = (s) => String(s ?? "").trim();
// «12,000» en una báscula son doce mil kilos, no doce: una coma seguida de grupos de tres cifras es de miles.
const n = (v) => { if (v === null || v === undefined || v === "") return null; const s = String(v).trim(); const x = Number(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".")); return Number.isFinite(x) ? x : null; };
const kg3 = (x) => Math.round(x * 1000) / 1000;

// Las categorías de cada cultivo, como las dijo Luis. Son una SUGERENCIA de arranque: cada cultivo puede traer las
// suyas (`cultivo.categorias`, las agrega Migue o Fito) y esas mandan. Un cultivo que no está aquí arranca con
// primera, segunda y tercera.
export const CATEGORIAS_SUGERIDAS = {
  ajo: ["Calibre 5", "Calibre 6", "Calibre 7", "Calibre 8", "Calibre 9", "Calibre 10", "Calibre 11", "Corona", "Grano", "Deshecho/segunda", "Pata de perro", "Bombón"],
  chile: ["Primera", "Segunda", "Tercera", "Pintos"],
  tomate: ["Verde", "Rojo", "Canica"],
  tomatillo: ["Verde", "Rojo", "Canica"],
  tomata: ["Verde", "Rojo", "Canica"],
};
export const CATEGORIAS_DE_SIEMPRE = ["Primera", "Segunda", "Tercera"];

export function categoriasDe(cultivo) {
  const propias = Array.isArray(cultivo?.categorias) ? cultivo.categorias.map(texto).filter(Boolean) : [];
  if (propias.length) return [...new Set(propias)];
  const nombre = sinAcentos(typeof cultivo === "string" ? cultivo : cultivo?.nombre);
  const llave = Object.keys(CATEGORIAS_SUGERIDAS).find(k => nombre === k || nombre.startsWith(k + " "));
  return llave ? CATEGORIAS_SUGERIDAS[llave] : CATEGORIAS_DE_SIEMPRE;
}

// Una pesada: bruto (camión cargado) − tara (camión vacío). Si la tara es mayor o igual que el bruto, la pesada no sirve.
// (Luis, 21 dic) Cuando no hubo báscula de camión —se pesó por bultos y la hoja trae el peso ya NETO— la pesada lleva
// `neto` y `sinBascula`: vale lo dicho, y se dice que no viene de un ticket.
export function netoDePesada(p) {
  const b = n(p?.bruto), t = n(p?.tara);
  if (b === null && t === null && n(p?.neto) > 0) return kg3(n(p.neto));
  if (b === null || t === null || !(b > 0) || !(t >= 0) || t >= b) return null;
  return kg3(b - t);
}
export const netoDe = (pesadas = []) => { const ns = pesadas.map(netoDePesada); return ns.some(x => x === null) ? null : kg3(ns.reduce((s, x) => s + x, 0)); };

// Lo que no deja guardar (faltan datos que hacen inútil el registro) y lo que sólo se avisa (se guarda igual).
export function revisarSalida(d = {}) {
  const faltan = [], avisos = [];
  if (!texto(d.cultivo)) faltan.push("Falta el cultivo.");
  if (!d.parcelaId) faltan.push("Falta de qué parcela salió.");
  const pes = Array.isArray(d.pesadas) ? d.pesadas : [];
  if (!pes.length) faltan.push("Falta la pesada: lo que marcó la báscula con el camión cargado y vacío.");
  pes.forEach((p, i) => { if (netoDePesada(p) === null) faltan.push(`La pesada ${i + 1} no cuadra: el camión cargado tiene que pesar más que vacío.`); });
  pes.forEach((p, i) => { if (p.sinBascula) avisos.push(`La pesada ${i + 1} es el peso ya neto que se dijo (por bultos), no un ticket de báscula.`); else if (!p.ticket) avisos.push(`La pesada ${i + 1} no trae foto del ticket${p.aMano ? " (el papel a mano)" : ""}.`); });
  if (!d.verifico?.id && !texto(d.verifico?.nombre)) avisos.push("No se dijo quién verificó la pesada.");
  const cats = (d.categorias || []).filter(c => texto(c.categoria) && n(c.kg) > 0);
  if (!cats.length) avisos.push("No se dijo cuánto salió de cada categoría: queda todo como «sin clasificar».");
  return { ok: faltan.length === 0, faltan, avisos };
}

export function nuevaSalida({ datos, quien, cuando, fecha, azar, id }) {
  const r = revisarSalida(datos);
  if (!r.ok) return { ok: false, dice: r.faltan[0], ...r };
  const limpio = {
    cultivo: texto(datos.cultivo), parcelaId: datos.parcelaId, siembraId: datos.siembraId || null,
    cliente: texto(datos.cliente), destino: texto(datos.destino), comoSeVende: texto(datos.comoSeVende),
    pesadas: datos.pesadas.map(p => (n(p.bruto) === null && n(p.neto) > 0 ? { neto: n(p.neto), sinBascula: true, ticket: p.ticket || "", folio: texto(p.folio) } : { bruto: n(p.bruto), tara: n(p.tara), ticket: p.ticket || "", folio: texto(p.folio), aMano: !!p.aMano, bascula: texto(p.bascula) })),
    categorias: (datos.categorias || []).filter(c => texto(c.categoria) && n(c.kg) > 0).map(c => ({ categoria: texto(c.categoria), kg: n(c.kg), precioKg: n(c.precioKg) > 0 ? n(c.precioKg) : null, bultos: n(c.bultos) > 0 ? n(c.bultos) : null })),
    pactado: datos.pactado && texto(datos.pactado.categoria) ? { categoria: texto(datos.pactado.categoria), precioKg: n(datos.pactado.precioKg) > 0 ? n(datos.pactado.precioKg) : null } : null,
    verifico: datos.verifico?.id || texto(datos.verifico?.nombre) ? { id: datos.verifico.id || null, nombre: texto(datos.verifico.nombre) } : null,
    nota: texto(datos.nota), ...(datos.contraAdelanto ? { contraAdelanto: true } : {}), ...(datos.deHoja ? { deHoja: datos.deHoja } : {}),
  };
  return { ok: true, avisos: r.avisos, evento: nuevoEvento({ ...(id ? { id } : {}), tipo: T_SALIDA, cuando, fecha, quien, azar, datos: limpio }) };
}

// Una salida, leída: neto de báscula, lo clasificado, lo que falta o sobra, el importe que ya se sabe y lo pactado
// contra lo entregado. Nada de esto se guarda.
export function leerSalida(e) {
  const d = e?.datos || {};
  const neto = netoDe(d.pesadas || []);
  const cats = (d.categorias || []).map(c => ({ ...c, importe: c.precioKg ? multiplicarDinero(c.precioKg, c.kg) : null }));
  const clasificado = kg3(cats.reduce((s, c) => s + (c.kg || 0), 0));
  const sinClasificar = neto === null ? null : kg3(neto - clasificado);
  const importe = cats.some(c => c.importe !== null) ? sumarDinero(cats.map(c => c.importe || 0)) : null;
  const sinPrecioKg = kg3(cats.filter(c => !c.precioKg).reduce((s, c) => s + c.kg, 0));
  const pactado = d.pactado ? {
    ...d.pactado,
    entregadoKg: kg3(cats.filter(c => sinAcentos(c.categoria) === sinAcentos(d.pactado.categoria)).reduce((s, c) => s + c.kg, 0)),
    otrasKg: kg3(cats.filter(c => sinAcentos(c.categoria) !== sinAcentos(d.pactado.categoria)).reduce((s, c) => s + c.kg, 0)),
  } : null;
  return { id: e.id, fecha: e.fecha, cultivo: d.cultivo, parcelaId: d.parcelaId, cliente: d.cliente, neto, clasificado, sinClasificar, categorias: cats, importe, sinPrecioKg, pactado,
    contraAdelanto: !!d.contraAdelanto, verifico: d.verifico, sinBascula: (d.pesadas || []).some(p => p.sinBascula), nota: d.nota || "", tickets: (d.pesadas || []).filter(p => p.ticket).length, pesadas: (d.pesadas || []).length };
}

// Corregirle algo (ponerle el precio que faltaba) la hace nacer de nuevo con otro identificador. `antes` = los que tuvo, del más
// reciente al primero: sus cobros y lo que se le bajó a una deuda siguen siendo suyos (24 dic: se contaban como otra venta).
export function salidasDe(eventos = []) {
  const suyas = eventos.filter(e => e?.tipo === T_SALIDA), por = new Map(suyas.map(e => [e.id, e]));
  const antesDe = (e) => { const l = []; for (let x = e; x?.relacion === "corrige" && x.origen && !l.includes(x.origen); x = por.get(x.origen)) l.push(x.origen); return l; };
  // (Si dos teléfonos corrigieron la misma, vale una; lo que se cobró con el identificador de la otra también es suyo.)
  const hermanas = (e) => (e.relacion === "corrige" ? suyas.filter(x => x.id !== e.id && x.relacion === "corrige" && x.origen === e.origen).map(x => x.id) : []);
  return vigentes(suyas).map(e => ({ ...leerSalida(e), antes: [...antesDe(e), ...hermanas(e)] })).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}
export const idsDeSalida = (s) => [s.id, ...(s.antes || [])];

// «Salieron tantas toneladas de primera y tantas de segunda, y el precio promedio de cada una fue tal.» El promedio es
// PONDERADO por kilos y sólo con lo que tiene precio; lo que no lo tiene se dice aparte (no vale cero).
export function estadisticaPorCategoria(salidas = [], { cultivo = null, desde = null, hasta = null } = {}) {
  const sel = salidas.filter(s => (!cultivo || sinAcentos(s.cultivo) === sinAcentos(cultivo)) && (!desde || s.fecha >= desde) && (!hasta || s.fecha <= hasta));
  const m = new Map();
  let total = 0, sinClasificar = 0;
  for (const s of sel) {
    for (const c of s.categorias) {
      const k = c.categoria; const x = m.get(k) || { categoria: k, kg: 0, kgConPrecio: 0, importeC: 0, salidas: 0 };
      x.kg = kg3(x.kg + c.kg); x.salidas += 1;
      if (c.precioKg) { x.kgConPrecio = kg3(x.kgConPrecio + c.kg); x.importeC += aCentavos(multiplicarDinero(c.precioKg, c.kg)); }
      m.set(k, x); total += c.kg;
    }
    if (s.sinClasificar && s.sinClasificar > 0) sinClasificar += s.sinClasificar;
  }
  total = kg3(total + sinClasificar);
  const filas = [...m.values()].map(x => ({ categoria: x.categoria, kg: x.kg, pct: total ? Math.round((x.kg / total) * 1000) / 10 : null, salidas: x.salidas,
    precioPromedio: x.kgConPrecio > 0 ? Math.round((x.importeC / 100 / x.kgConPrecio) * 100) / 100 : null, kgSinPrecio: kg3(x.kg - x.kgConPrecio), importe: x.importeC / 100 }))
    .sort((a, b) => b.kg - a.kg);
  return { salidas: sel.length, totalKg: total, sinClasificarKg: kg3(sinClasificar), filas };
}

// EL RENDIMIENTO QUE SALE DE LA BÁSCULA (Rendimiento por parcela). Por parcela, cultivo y año: los kilos netos que
// marcó la báscula, por hectárea si la parcela tiene hectáreas, y cómo se repartieron entre categorías. Una salida sin
// pesada completa NO cuenta (no se supone su peso): se dice cuántas son. Sin hectáreas no hay kilos por hectárea (no
// es cero). No se suma con lo encajado en la corrida: son dos medidas distintas del mismo ajo.
export function rendimientoPorBascula(salidas = [], parcelas = []) {
  const m = new Map();
  for (const s of salidas) {
    const anio = String(s.fecha || "").slice(0, 4), k = `${s.parcelaId || ""}|${sinAcentos(s.cultivo)}|${anio}`;
    const x = m.get(k) || { parcelaId: s.parcelaId || null, cultivo: s.cultivo || "", anio, kg: 0, salidas: 0, sinPesar: 0, sinClasificarKg: 0, cats: new Map() };
    if (s.neto === null || s.neto === undefined) { x.sinPesar += 1; m.set(k, x); continue; }
    x.kg = kg3(x.kg + s.neto); x.salidas += 1;
    if (s.sinClasificar > 0) x.sinClasificarKg = kg3(x.sinClasificarKg + s.sinClasificar);
    for (const c of s.categorias || []) x.cats.set(c.categoria, kg3((x.cats.get(c.categoria) || 0) + (c.kg || 0)));
    m.set(k, x);
  }
  return [...m.values()].map(x => {
    const p = parcelas.find(q => q.id === x.parcelaId), ha = p ? parseFloat(p.hectareas) || 0 : 0;
    return { parcelaId: x.parcelaId, parcela: p ? p.nombre : "Sin parcela", cultivo: x.cultivo, anio: x.anio, kg: x.kg, salidas: x.salidas, sinPesar: x.sinPesar, sinClasificarKg: x.sinClasificarKg,
      ha: ha > 0 ? ha : null, kgHa: ha > 0 && x.kg > 0 ? Math.round(x.kg / ha) : null,
      categorias: [...x.cats.entries()].map(([categoria, kg]) => ({ categoria, kg, pct: x.kg > 0 ? Math.round((kg / x.kg) * 1000) / 10 : null })).sort((a, b) => b.kg - a.kg) };
  }).sort((a, b) => b.anio.localeCompare(a.anio) || b.kg - a.kg);
}
