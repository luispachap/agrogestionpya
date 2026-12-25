// LA NUTRICIÓN DEL CULTIVO (Fito, 8 dic: «unidades de nitrógeno, fósforo, potasio… en un solo lugar para todas las
// parcelas, lo que llevo y lo que me falta, y la orden de la semana con lo que hay que comprar»).
//
// Lo que se captura, cada cosa un evento:
//   · `nutri_composicion`: qué trae un producto (% de N, P₂O₅, K₂O, Ca, Mg, S), su categoría (fertilizante, enraizador,
//     arrancador…), de cuántos kilos es su bulto y, si es líquido, cuánto pesa el litro. Lo dice una persona (de la
//     etiqueta). La app SUGIERE los de la bitácora de Fito; una sugerencia no cuenta hasta que alguien la confirma.
//   · `nutri_meta`: cuántas unidades por hectárea se buscan en un ciclo, y de dónde salió la cifra.
//   · `nutri_analisis`: lo que dijo un análisis de suelo o de agua (ppm) y, si quien sabe lo dice, cuánto de eso está
//     disponible por hectárea. La app no convierte ppm a kilos por su cuenta: depende de la profundidad y del suelo.
//   · `nutri_orden`: la orden de la semana — producto y dosis por hectárea para cada parcela.
// Lo demás se CALCULA de las aplicaciones que ya se registran: unidades aplicadas por parcela y ciclo (base ·
// fertirriego · otros), lo que falta contra la meta, el total de cada producto de la orden y la lista de compra en
// bultos. Un producto sin composición no vale cero: sale aparte, «no se sabe cuánto aportó».
// No lleva precios ni mueve dinero: ningún módulo de dinero lo lee (hay prueba).
import { nuevoEvento, vigentes } from "./eventos.js";
import { estaCancelado, fechaDicha, enPlural } from "./calculos.js";

export const T_COMPOSICION = "nutri_composicion", T_META = "nutri_meta", T_ANALISIS = "nutri_analisis", T_ORDEN = "nutri_orden";

export const NUTRIENTES = [
  { id: "N", nombre: "Nitrógeno", corto: "N" },
  { id: "P2O5", nombre: "Fósforo", corto: "P₂O₅" },
  { id: "K2O", nombre: "Potasio", corto: "K₂O" },
  { id: "Ca", nombre: "Calcio", corto: "Ca" },
  { id: "Mg", nombre: "Magnesio", corto: "Mg" },
  { id: "S", nombre: "Azufre", corto: "S" },
];
// LOS MICRONUTRIENTES (Fito, 8 dic). Van en gramos de producto como cualquier otro: lo que cambia es que son poquitos,
// así que se redondean a milésimas de kilo y sólo se enseñan cuando alguien dijo algo de ellos (un producto que los
// trae, una meta o un análisis). Nada de esto se supone: un producto sin su porcentaje de zinc no aporta zinc.
export const MICROS = [
  { id: "Fe", nombre: "Hierro", corto: "Fe", micro: true },
  { id: "Mn", nombre: "Manganeso", corto: "Mn", micro: true },
  { id: "Zn", nombre: "Zinc", corto: "Zn", micro: true },
  { id: "Cu", nombre: "Cobre", corto: "Cu", micro: true },
  { id: "B", nombre: "Boro", corto: "B", micro: true },
  { id: "Mo", nombre: "Molibdeno", corto: "Mo", micro: true },
];
export const TODOS = [...NUTRIENTES, ...MICROS];
const IDS = TODOS.map(n => n.id), ES_MICRO = new Set(MICROS.map(n => n.id));
// Los que se enseñan: los seis de siempre y, de los micronutrientes, sólo los que traen algo en alguno de los `objetos`.
export const nutrientesConAlgo = (...objetos) => TODOS.filter(n => !n.micro || objetos.some(o => { const v = o?.[n.id]; return v !== undefined && v !== null && v !== "" && Number(typeof v === "object" ? (v.total ?? v.porHa ?? 0) : v) !== 0; }));
export const CATEGORIAS = [
  { id: "fertilizante", nombre: "Fertilizante" }, { id: "enraizador", nombre: "Enraizador" }, { id: "arrancador", nombre: "Arrancador" },
  { id: "bioestimulante", nombre: "Bioestimulante" }, { id: "otro", nombre: "Otro producto" },
];
export const CLASES = [{ id: "base", nombre: "De base" }, { id: "fertirriego", nombre: "Fertirriego" }, { id: "otros", nombre: "Otros" }];
export const FUENTES_DE_META = [{ id: "laboratorio", nombre: "Recomendación del laboratorio" }, { id: "inifap", nombre: "INIFAP" }, { id: "propia", nombre: "Del agrónomo" }];
export const BULTOS = [25, 50];
// Los artículos del almacén que son de nutrición (a los demás no se les pregunta qué traen).
export const esDeNutricion = (articulo) => ["nutricion", "fertilizante"].includes(articulo?.cat);

// De la bitácora de fertirriego de Fito (2024): con qué números hacía sus cuentas. Son SUGERENCIAS: se confirman contra
// la etiqueta del producto que de verdad se compró.
export const SUGERIDAS = [
  { nombre: "Fosfonitrato", busca: ["fosfonitrato"], composicion: { N: 31, P2O5: 4 } },
  { nombre: "Sulfato de amonio", busca: ["sulfato de amonio", "s amonio"], composicion: { N: 21, S: 24 } },
  { nombre: "MAP (fosfato monoamónico)", busca: ["map", "monoamonico"], composicion: { N: 11, P2O5: 52 } },
  { nombre: "Sulfato de potasio", busca: ["sulfato de potasio", "s potasio"], composicion: { K2O: 50, S: 18 } },
  { nombre: "Sulfato de magnesio", busca: ["sulfato de magnesio", "s magnesio"], composicion: { S: 13, Mg: 16 } },
  { nombre: "Nitrato de calcio", busca: ["nitrato de calcio", "n calcio"], composicion: { N: 15.5, Ca: 19 } },
  { nombre: "Cloruro de potasio", busca: ["cloruro de potasio", "cl potasio"], composicion: { K2O: 60 } },
  { nombre: "NKS (nitrato de potasio)", busca: ["nks", "nitrato de potasio"], composicion: { N: 12, K2O: 46, S: 1.2 } },
  { nombre: "MKP (fosfato monopotásico)", busca: ["mkp", "monopotasico"], composicion: { P2O5: 52, K2O: 34 } },
  { nombre: "Urea", busca: ["urea"], composicion: { N: 46 } },
  { nombre: "18-46-00 (DAP)", busca: ["18 46", "dap", "diamonico"], composicion: { N: 18, P2O5: 46 } },
  { nombre: "Triple 16", busca: ["triple 16", "16 16 16"], composicion: { N: 16, P2O5: 16, K2O: 16 } },
];

const num = (v) => { if (v === null || v === undefined || v === "") return null; const x = Number(String(v).replace(",", ".")); return Number.isFinite(x) ? x : null; };
const texto = (s) => String(s ?? "").trim();
const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;
// Por hectárea: décimas para los de siempre, milésimas para los micronutrientes.
const rPorHa = (id, x) => (ES_MICRO.has(id) ? r3(x) : r1(x));
const rKilos = (id, x) => (ES_MICRO.has(id) ? r3(x) : r2(x));
export const normal = (s) => texto(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// Un producto se reconoce por su artículo del almacén o, si se escribió a mano, por su nombre.
export const claveDeProducto = ({ insumoId, nombre } = {}) => (insumoId ? "i:" + insumoId : "n:" + normal(nombre));
const sugeridaPara = (nombre) => { const n = " " + normal(nombre) + " "; return n.trim() ? SUGERIDAS.find(s => s.busca.some(b => n.includes(" " + b + " "))) || null : null; };
export const sugerenciaDe = (nombre) => sugeridaPara(nombre);

const limpiarPartes = (obj) => { const sale = {}; for (const id of IDS) { const v = num(obj?.[id]); if (v !== null && v !== 0) sale[id] = v; } return sale; };

export function composicionDeProducto({ insumoId = "", nombre, composicion = {}, categoria = "fertilizante", bultoKg = "", kgPorLitro = "", deSugerencia = false, quien, cuando, fecha, azar }) {
  if (!texto(nombre)) return { ok: false, dice: "Falta el nombre del producto." };
  const c = limpiarPartes(composicion);
  for (const [k, v] of Object.entries(c)) if (v < 0 || v > 100) return { ok: false, dice: `El ${k} no puede ser ${v} %: va de 0 a 100.` };
  if (Object.values(c).reduce((a, b) => a + b, 0) > 100.001) return { ok: false, dice: "Los porcentajes suman más de 100: revisa la etiqueta." };
  if (!CATEGORIAS.some(x => x.id === categoria)) return { ok: false, dice: "Falta decir qué clase de producto es." };
  if (!Object.keys(c).length && categoria === "fertilizante") return { ok: false, dice: "Falta lo que trae el fertilizante (por lo menos un porcentaje). Si no se sabe, no se guarda: no se supone." };
  const b = num(bultoKg), d = num(kgPorLitro);
  if (b !== null && !(b > 0)) return { ok: false, dice: "Los kilos del bulto tienen que ser más de cero (o en blanco si no se sabe)." };
  if (d !== null && !(d > 0)) return { ok: false, dice: "Lo que pesa el litro tiene que ser más de cero (o en blanco si no es líquido)." };
  const datos = { clave: claveDeProducto({ insumoId, nombre }), insumoId: insumoId || null, nombre: texto(nombre), composicion: c, categoria, bultoKg: b, kgPorLitro: d, deSugerencia: !!deSugerencia };
  return { ok: true, evento: nuevoEvento({ tipo: T_COMPOSICION, cuando, fecha, quien, azar, datos }) };
}

// Lo último que se dijo de cada producto. Lo de antes se queda en `anteriores` (nadie lo borra).
export function composicionesDe(eventos = []) {
  const sale = new Map();
  const mios = vigentes(eventos).filter(e => e.tipo === T_COMPOSICION).sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id)));
  for (const e of mios) {
    const ant = sale.get(e.datos.clave);
    sale.set(e.datos.clave, { ...e.datos, evento: e.id, quien: e.quien?.nombre || "", cuando: e.cuando, anteriores: ant ? [...ant.anteriores, { composicion: ant.composicion, quien: ant.quien, cuando: ant.cuando }] : [] });
  }
  return sale;
}
// La composición de un producto de una aplicación: por su artículo y, si no, por su nombre.
export function composicionPara(composiciones, pr) {
  const directa = composiciones.get(claveDeProducto(pr)) || composiciones.get("n:" + normal(pr?.nombre));
  if (directa) return directa;
  // Escrito a mano (o venido de la bitácora) con el MISMO nombre que un artículo que ya dijo qué trae: es ese.
  const n = normal(pr?.nombre); if (!n || pr?.insumoId) return null;
  for (const c of composiciones.values()) if (normal(c.nombre) === n) return c;
  return null;
}

// A kilos: lo aplicado viene como total en la unidad de su dosis (kg, L, g o mL por hectárea).
export function aKilos(total, unidad, comp) {
  const t = num(total); if (t === null) return null;
  const u = normal(unidad);
  if (u.startsWith("kg")) return t;
  if (u.startsWith("g")) return t / 1000;
  const d = num(comp?.kgPorLitro);
  if (u.startsWith("ml")) return d ? (t / 1000) * d : null;
  if (u.startsWith("l")) return d ? t * d : null;
  return null;
}
export const claseDeAplicacion = (tipo) => { const t = normal(tipo); return /fertirr/.test(t) ? "fertirriego" : /base|fondo|presiembra|siembra/.test(t) ? "base" : "otros"; };

const vacias = () => Object.fromEntries(IDS.map(id => [id, { base: 0, fertirriego: 0, otros: 0, total: 0 }]));

// Unidades (kilos de nutriente) aplicadas, de las aplicaciones que ya se registran. `hectareas` las de la parcela: con
// ellas se saca lo aplicado por hectárea; sin ellas, «por hectárea no se sabe».
export function unidadesAplicadas({ aplicaciones = [], composiciones = new Map(), inventario = [], parcelaId = null, siembraId = null, desde = null, hasta = null, hectareas = null } = {}) {
  const kg = vacias(), sinComposicion = new Map(), sinConvertir = new Map();
  let cuantas = 0;
  for (const a of aplicaciones) {
    if (!a || estaCancelado(a)) continue;
    if (parcelaId && a.parcelaId !== parcelaId) continue;
    if (siembraId && a.siembraId !== siembraId) continue;
    if (desde && String(a.fecha) < desde) continue;
    if (hasta && String(a.fecha) > hasta) continue;
    const clase = claseDeAplicacion(a.tipo); let conto = false;
    for (const pr of a.productos || []) {
      const comp = composicionPara(composiciones, pr);
      if (!comp) {
        // Un plaguicida no es nutrición: no se pregunta por él. Lo demás sí.
        const art = pr.insumoId && inventario.find(i => i.id === pr.insumoId);
        if (art?.cat === "agroquimico" || (!art && clase === "otros")) continue;
        const k = claveDeProducto(pr), x = sinComposicion.get(k) || { clave: k, insumoId: pr.insumoId || null, nombre: pr.nombre, veces: 0, sugerida: sugeridaPara(pr.nombre) };
        x.veces++; sinComposicion.set(k, x); continue;
      }
      if (!Object.keys(comp.composicion || {}).length) continue;      // enraizador sin N-P-K: se sabe que no aporta
      const kilos = aKilos(pr.total, pr.unidad, comp);
      if (kilos === null) { const x = sinConvertir.get(comp.clave) || { clave: comp.clave, nombre: comp.nombre, veces: 0 }; x.veces++; sinConvertir.set(comp.clave, x); continue; }
      for (const [id, pct] of Object.entries(comp.composicion)) { const u = kilos * pct / 100; kg[id][clase] += u; kg[id].total += u; }
      conto = true;
    }
    if (conto) cuantas++;
  }
  const ha = num(hectareas);
  const porNutriente = Object.fromEntries(IDS.map(id => [id, { base: rKilos(id, kg[id].base), fertirriego: rKilos(id, kg[id].fertirriego), otros: rKilos(id, kg[id].otros), total: rKilos(id, kg[id].total), porHa: ha > 0 ? rPorHa(id, kg[id].total / ha) : null }]));
  return { porNutriente, aplicaciones: cuantas, hectareas: ha > 0 ? ha : null, sinComposicion: [...sinComposicion.values()], sinConvertir: [...sinConvertir.values()] };
}

export function metaDeCiclo({ parcelaId, siembraId = null, metas = {}, fuente = "", nota = "", quien, cuando, fecha, azar }) {
  if (!parcelaId) return { ok: false, dice: "Falta la parcela." };
  const m = limpiarPartes(metas);
  if (!Object.keys(m).length) return { ok: false, dice: "Falta la meta de por lo menos un nutriente (unidades por hectárea)." };
  if (Object.values(m).some(v => v < 0)) return { ok: false, dice: "Una meta no puede ser menos de cero." };
  if (!FUENTES_DE_META.some(f => f.id === fuente)) return { ok: false, dice: "Falta decir de dónde salió la meta." };
  return { ok: true, evento: nuevoEvento({ tipo: T_META, cuando, fecha, quien, azar, datos: { parcelaId, siembraId: siembraId || null, metas: m, fuente, nota: texto(nota) } }) };
}
const ultimo = (lista) => lista.sort((a, b) => String(a.cuando).localeCompare(String(b.cuando)) || String(a.id).localeCompare(String(b.id))).pop() || null;
export function metaDe(eventos, { parcelaId, siembraId = null }) {
  const mias = vigentes(eventos).filter(e => e.tipo === T_META && e.datos.parcelaId === parcelaId);
  const e = ultimo(mias.filter(x => (x.datos.siembraId || null) === (siembraId || null))) || (siembraId ? null : ultimo(mias));
  return e ? { ...e.datos, evento: e.id, quien: e.quien?.nombre || "", cuando: e.cuando } : null;
}

export function analisisNuevo({ parcelaId, clase = "suelo", fechaMuestra, laboratorio = "", ppm = {}, disponible = {}, foto = "", nota = "", quien, cuando, fecha, azar }) {
  if (!parcelaId) return { ok: false, dice: "Falta la parcela." };
  if (!["suelo", "agua", "hoja"].includes(clase)) return { ok: false, dice: "Falta decir si es de suelo, de agua o de hoja." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto(fechaMuestra))) return { ok: false, dice: "Falta la fecha de la muestra." };
  const p = limpiarPartes(ppm), d = limpiarPartes(disponible);
  if (!Object.keys(p).length && !Object.keys(d).length && !foto) return { ok: false, dice: "Falta por lo menos un resultado o la foto del análisis." };
  if ([...Object.values(p), ...Object.values(d)].some(v => v < 0)) return { ok: false, dice: "Un resultado no puede ser menos de cero." };
  return { ok: true, evento: nuevoEvento({ tipo: T_ANALISIS, cuando, fecha, quien, azar, datos: { parcelaId, clase, fechaMuestra, laboratorio: texto(laboratorio), ppm: p, disponible: d, foto: foto || "", nota: texto(nota) } }) };
}
export const analisisDe = (eventos, parcelaId = null) => vigentes(eventos).filter(e => e.tipo === T_ANALISIS && (!parcelaId || e.datos.parcelaId === parcelaId))
  .map(e => ({ ...e.datos, id: e.id, quien: e.quien?.nombre || "" })).sort((a, b) => String(b.fechaMuestra).localeCompare(String(a.fechaMuestra)));
// El análisis de suelo que vale para un ciclo: el más reciente que no sea posterior a `hasta`.
export const sueloPara = (eventos, parcelaId, hasta = null) => analisisDe(eventos, parcelaId).find(a => a.clase === "suelo" && Object.keys(a.disponible || {}).length && (!hasta || a.fechaMuestra <= hasta)) || null;

// Meta − lo que ya hay en el suelo − lo aplicado = lo que falta, por hectárea. Lo que no se sabe se dice; no es cero.
export function balance({ meta = null, suelo = null, aplicado = null } = {}) {
  return TODOS.map(n => {
    const m = num(meta?.metas?.[n.id]), s = suelo ? num(suelo.disponible?.[n.id]) : null, a = aplicado ? aplicado.porNutriente[n.id].porHa : null;
    const tot = aplicado ? aplicado.porNutriente[n.id] : null;
    let falta = null, sobra = null, dice = "";
    if (m === null) dice = "sin meta";
    else if (a === null) dice = "faltan las hectáreas de la parcela";
    else { const f = rPorHa(n.id, m - (s || 0) - a); if (f >= 0) falta = f; else { falta = 0; sobra = rPorHa(n.id, -f); } }
    return { ...n, meta: m, suelo: s, aplicado: a, kilos: tot, falta, sobra, avance: m > 0 && a !== null ? Math.min(100, Math.round(((s || 0) + a) / m * 100)) : null, dice };
  });
}

// La orden de la semana: para cada parcela, producto y dosis por hectárea.
export function ordenDeLaSemana({ semana, renglones = [], nota = "", quien, cuando, fecha, azar }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto(semana))) return { ok: false, dice: "Falta la semana de la orden." };
  const limpios = [];
  for (const r of renglones) {
    const d = num(r.dosis);
    if (!r.parcelaId || !texto(r.nombre)) return { ok: false, dice: "A un renglón le falta la parcela o el producto." };
    if (!(d > 0)) return { ok: false, dice: `Falta la dosis de ${texto(r.nombre)}.` };
    limpios.push({ parcelaId: r.parcelaId, insumoId: r.insumoId || null, nombre: texto(r.nombre), dosis: d, unidad: r.unidad || "kg/ha" });
  }
  if (!limpios.length) return { ok: false, dice: "La orden no tiene ningún renglón." };
  return { ok: true, evento: nuevoEvento({ tipo: T_ORDEN, cuando, fecha, quien, azar, datos: { semana, renglones: limpios, nota: texto(nota) } }) };
}
export const ordenesDe = (eventos = []) => vigentes(eventos).filter(e => e.tipo === T_ORDEN).map(e => ({ ...e.datos, id: e.id, quien: e.quien?.nombre || "", cuando: e.cuando }))
  .sort((a, b) => String(b.semana).localeCompare(String(a.semana)) || String(b.cuando).localeCompare(String(a.cuando)));

// Cada renglón con sus hectáreas y su total (dosis × hectáreas), y lo que esa orden aporta por hectárea a cada parcela.
export function totalesDeOrden(orden, { parcelas = [], composiciones = new Map() } = {}) {
  const porParcela = new Map();
  const renglones = (orden?.renglones || []).map(r => {
    const p = parcelas.find(x => x.id === r.parcelaId), ha = num(p?.hectareas);
    const total = ha > 0 ? r2(r.dosis * ha) : null;
    const comp = composicionPara(composiciones, r);
    const g = porParcela.get(r.parcelaId) || { parcelaId: r.parcelaId, parcela: p?.nombre || "Parcela que ya no está", hectareas: ha > 0 ? ha : null, aporte: Object.fromEntries(IDS.map(id => [id, 0])), sinComposicion: [] };
    const kgHa = aKilos(r.dosis, r.unidad, comp);
    if (comp && kgHa !== null) for (const [id, pct] of Object.entries(comp.composicion || {})) g.aporte[id] = rPorHa(id, (g.aporte[id] || 0) + kgHa * pct / 100);
    else if (!comp) g.sinComposicion.push(r.nombre);
    porParcela.set(r.parcelaId, g);
    return { ...r, parcela: g.parcela, hectareas: g.hectareas, total, categoria: comp?.categoria || null };
  });
  return { renglones, porParcela: [...porParcela.values()] };
}

// Lo que hay en el almacén, en kilos (o litros) cuando se puede saber.
function hayDe(articulo, comp) {
  if (!articulo) return { hay: null, dice: "no está en el almacén" };
  const ex = num(articulo.existencia) ?? 0, u = normal(articulo.unidad);
  if (/^(kg|kilo|l|lt|litro)/.test(u)) return { hay: ex, dice: "" };
  if (/bulto|saco|costal/.test(u)) return comp?.bultoKg ? { hay: ex * comp.bultoKg, dice: "" } : { hay: null, dice: `hay ${ex} ${articulo.unidad}: falta decir de cuántos kilos es el bulto` };
  if (/^(ton)/.test(u)) return { hay: ex * 1000, dice: "" };
  return { hay: null, dice: `hay ${ex} ${articulo.unidad || ""}: no se sabe cuántos kilos son`.trim() };
}

// LA LISTA DE COMPRA de una orden: por producto, lo necesario − lo que hay = lo que falta, en bultos. Sin precios.
export function listaDeCompra(orden, { parcelas = [], inventario = [], composiciones = new Map() } = {}) {
  const t = totalesDeOrden(orden, { parcelas, composiciones }), porProducto = new Map(), sinHectareas = new Set();
  for (const r of t.renglones) {
    if (r.total === null) { sinHectareas.add(r.parcela); continue; }
    const k = claveDeProducto(r), x = porProducto.get(k) || { clave: k, insumoId: r.insumoId, nombre: r.nombre, unidad: r.unidad.split("/")[0], necesario: 0 };
    x.necesario = r2(x.necesario + r.total); porProducto.set(k, x);
  }
  const lista = [...porProducto.values()].map(x => {
    const art = x.insumoId ? inventario.find(i => i.id === x.insumoId) : inventario.find(i => normal(i.nombre) === normal(x.nombre));
    const comp = composicionPara(composiciones, x), h = hayDe(art, comp);
    const falta = h.hay === null ? x.necesario : Math.max(0, r2(x.necesario - h.hay));
    const bulto = comp?.bultoKg || null;
    return { ...x, categoria: comp?.categoria || "sin_clasificar", hay: h.hay, hayDice: h.dice, falta, bultoKg: bulto, bultos: bulto && falta > 0 ? Math.ceil(falta / bulto - 1e-9) : bulto ? 0 : null };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const grupos = [...CATEGORIAS, { id: "sin_clasificar", nombre: "Sin clasificar" }].map(c => ({ ...c, productos: lista.filter(x => x.categoria === c.id) })).filter(g => g.productos.length);
  return { lista, grupos, sinHectareas: [...sinHectareas] };
}

// La lista como texto, para mandarla tal cual (sin precios).
export function textoDeCompra(orden, compra) {
  const lineas = [`Pedido de la semana del ${fechaDicha(orden.semana)}`];
  for (const g of compra.grupos) {
    lineas.push("", g.nombre.toUpperCase());
    for (const p of g.productos) if (p.falta > 0) lineas.push(`· ${p.nombre}: ${p.bultos !== null ? enPlural(`${p.bultos} bulto(s) de ${p.bultoKg} kg`) : `${p.falta} ${p.unidad}`}`);
  }
  return lineas.filter((l, i, a) => !(l === "" && a[i + 1] === undefined)).join("\n");
}

// Un ciclo contra otro de la misma parcela: lo aplicado por hectárea en cada uno. Sólo dice las cifras.
export function compararCiclos({ siembras = [], aplicaciones = [], composiciones, inventario = [], parcela }) {
  return siembras.filter(s => s.parcelaId === parcela?.id).sort((a, b) => String(a.fechaSiembra || a.fecha || "").localeCompare(String(b.fechaSiembra || b.fecha || "")))
    .map(s => ({ siembraId: s.id, cultivo: s.cultivoNombre || s.cultivo || "", desde: s.fechaSiembra || s.fecha || "", ...unidadesAplicadas({ aplicaciones, composiciones, inventario, parcelaId: parcela.id, siembraId: s.id, hectareas: s.superficie || parcela.hectareas }) }))
    .filter(c => c.aplicaciones > 0);
}

// ───────────────────────── LA BITÁCORA DE EXCEL (Fito, 8 dic: «si tienes el archivo lo puedes subir y ya… vaciar lo
// que tengo desde el 2020») ─────────────────────────
// Su bitácora de fertirriego es una hoja por parcela: arriba el renglón «Producto» (cada fertilizante), debajo
// «Elemento» y «Fórmula» (qué trae cada uno) y después un renglón por fecha con los kilos de cada producto.
// Aquí se LEE esa forma y se propone; nada se guarda sin que una persona diga de qué parcela y de qué ciclo es.
//   · No inventa: una columna que no se entiende (el bloque «Bases», que mezcla nutrientes sin decir el producto) se
//     dice y NO se importa. Una fecha ilegible deja fuera su renglón, y se dice cuál.
//   · Lo importado es `nutri_bitacora`: sirve SÓLO para las unidades (no es una aplicación del almacén: no descuenta
//     producto, no carga costo, no avisa reentrada). El mismo archivo subido dos veces no duplica: lo que ya está de
//     esa parcela y ese día no se vuelve a guardar, y si aun así llega repetido de otro teléfono, cuenta una vez.
//   · Si ese mismo día y producto ya está como aplicación de verdad, cuenta la aplicación y no la bitácora.
export const T_BITACORA = "nutri_bitacora";
const celda = (v) => (v === null || v === undefined ? "" : String(v).trim());
// Una fecha de Excel: número de serie (sin ambigüedad), fecha ya hecha, o texto día/mes/año (en México el día va primero).
export function fechaDeExcel(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) { const d = new Date(v.getTime() + 12 * 3600 * 1000); return d.toISOString().slice(0, 10); }
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400 * 1000)); return d.toISOString().slice(0, 10); }
  const t = celda(v); let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(t);
  if (m) { const a = m[3].length === 2 ? "20" + m[3] : m[3]; if (+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return `${a}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; }
  return null;
}
const NUTRIENTE_DE = { n: "N", p2o5: "P2O5", p: "P2O5", k2o: "K2O", k: "K2O", ca: "Ca", mg: "Mg", s: "S", so: "S", so4: "S", fe: "Fe", mn: "Mn", zn: "Zn", cu: "Cu", b: "B", mo: "Mo" };
// El ciclo de una fecha, como se dice en el rancho: lo sembrado de julio en adelante es del ciclo que termina el año siguiente.
export const cicloDeFecha = (f) => { const a = +String(f).slice(0, 4), m = +String(f).slice(5, 7); if (!a || !m) return ""; const i = m >= 7 ? a : a - 1; return `${i}-${String(i + 1).slice(2)}`; };

// `hojas` = [{ nombre, filas: [[celda…]…] }] tal como salen del Excel. Devuelve, por hoja que se entendió, sus productos
// (con lo que el archivo dice que traen) y sus renglones por fecha; y aparte las hojas que no son una bitácora.
export function leerBitacora(hojas = []) {
  const bitacoras = [], noSon = [];
  for (const h of hojas) {
    const filas = h.filas || [];
    let rp = -1, cp = -1;
    for (let i = 0; i < Math.min(filas.length, 30) && rp < 0; i++) { const c = (filas[i] || []).findIndex(v => normal(v) === "producto"); if (c >= 0) { rp = i; cp = c; } }
    const re = rp >= 0 ? [rp + 1, rp + 2, rp + 3].find(i => (filas[i] || []).some(v => normal(v) === "elemento")) : undefined;
    if (rp < 0 || re === undefined) { noSon.push({ hoja: h.nombre, dice: "no trae el renglón «Producto» con su «Elemento»: no es una bitácora de fertirriego" }); continue; }
    const rf = [re + 1, re + 2].find(i => (filas[i] || []).some(v => /^formula/.test(normal(v))));
    let cFecha = -1, cHoras = -1, cSemana = -1;
    for (let i = rp; i <= (rf ?? re) + 1; i++) (filas[i] || []).forEach((v, c) => { const n = normal(v); if (c < cp && n === "fecha") cFecha = c; if (c < cp && /^horas ?de riego/.test(n)) cHoras = c; if (c < cp && /^no de semana|^semana$/.test(n)) cSemana = c; });
    if (cFecha < 0) { noSon.push({ hoja: h.nombre, dice: "no se encontró la columna «Fecha»" }); continue; }
    // Los productos: cada nombre del renglón «Producto» abre su grupo de columnas, hasta el siguiente nombre.
    const fp = filas[rp] || [], fe = filas[re] || [], ff = rf !== undefined ? filas[rf] || [] : [];
    const ancho = Math.max(fp.length, fe.length, ff.length), grupos = [];
    for (let c = cp + 1; c < ancho; c++) { const nombre = celda(fp[c]); if (nombre) grupos.push({ nombre, desde: c, hasta: c }); else if (grupos.length && (celda(fe[c]) || celda(ff[c]))) grupos[grupos.length - 1].hasta = c; }
    const productos = [], noEntendido = [];
    for (const g of grupos) {
      if (/^bases?$/.test(normal(g.nombre))) { noEntendido.push({ columna: g.nombre, dice: "el bloque «Bases» junta nutrientes sin decir el producto: no se importa. La fertilización de base se registra como una aplicación «Fertilización de base»." }); continue; }
      const composicion = {};
      for (let c = g.desde; c <= g.hasta; c++) { const id = NUTRIENTE_DE[normal(fe[c]).replace(/ /g, "")], pct = num(ff[c]); if (id && pct !== null && pct > 0 && pct <= 100) composicion[id] = pct; }
      productos.push({ nombre: g.nombre, columna: g.desde, composicion });
    }
    const renglones = [], sinFecha = [];
    for (let i = (rf ?? re) + 1; i < filas.length; i++) {
      const f = filas[i] || [];
      if (f.some(v => /^total de producto|^registro de unidades/.test(normal(v)))) break;
      const ps = productos.map(p => ({ nombre: p.nombre, dosis: num(f[p.columna]) })).filter(p => p.dosis !== null && p.dosis > 0);
      if (!ps.length) continue;
      const fecha = fechaDeExcel(f[cFecha]);
      if (!fecha) { sinFecha.push({ renglon: i + 1, productos: ps.map(p => p.nombre) }); continue; }
      renglones.push({ fecha, semana: cSemana >= 0 ? num(f[cSemana]) : null, horas: cHoras >= 0 ? num(f[cHoras]) : null, productos: ps });
    }
    if (!renglones.length && !sinFecha.length) { noSon.push({ hoja: h.nombre, dice: "tiene la forma de la bitácora pero ningún renglón con kilos" }); continue; }
    const usados = new Set(renglones.flatMap(r => r.productos.map(p => p.nombre)));
    bitacoras.push({ hoja: h.nombre, productos: productos.filter(p => usados.has(p.nombre)).map(({ nombre, composicion }) => ({ nombre, composicion })), renglones, sinFecha, noEntendido,
      desde: renglones.map(r => r.fecha).sort()[0] || null, hasta: renglones.map(r => r.fecha).sort().pop() || null });
  }
  return { bitacoras, noSon };
}

// Lo que se guarda de una hoja ya revisada: un hecho por fecha. `porHectarea` lo dice la persona: sus números son kilos
// por hectárea (lo usual en su bitácora) o el total de la parcela (entonces hacen falta las hectáreas para sacarlo).
export function bitacoraParaGuardar({ parcelaId, ciclo, renglones = [], porHectarea = true, hectareas = null, archivo = "", hoja = "", yaEstan = [], quien, cuando, fecha, azar }) {
  if (!parcelaId) return { ok: false, dice: "Falta decir de qué parcela es esa hoja." };
  if (!texto(ciclo)) return { ok: false, dice: "Falta decir de qué ciclo es (por ejemplo 2024-25)." };
  const ha = num(hectareas);
  if (!porHectarea && !(ha > 0)) return { ok: false, dice: "Para pasar los totales a kilos por hectárea hacen falta las hectáreas de la parcela." };
  if (!renglones.length) return { ok: false, dice: "Esa hoja no trae ningún renglón que guardar." };
  // Lo que ya está de esa parcela y ese día no se vuelve a guardar: subir el mismo archivo otra vez no duplica.
  const tengo = new Set(yaEstan.filter(e => e.parcelaId === parcelaId).map(e => e.dia)), total = renglones.length;
  renglones = renglones.filter(r => !tengo.has(r.fecha));
  if (!renglones.length) return { ok: false, dice: `Las ${total} fechas de esa hoja ya estaban guardadas en esa parcela: no se repiten.` };
  const eventos = renglones.map((r, i) => nuevoEvento({
    tipo: T_BITACORA, cuando: new Date(new Date(cuando).getTime() + i).toISOString(), fecha, quien, azar,
    datos: { parcelaId, ciclo: texto(ciclo), dia: r.fecha, clase: "fertirriego", horas: r.horas ?? null, semana: r.semana ?? null, archivo: texto(archivo), hoja: texto(hoja), comoVenia: porHectarea ? "por_hectarea" : "total",
      productos: r.productos.map(p => ({ nombre: texto(p.nombre), dosis: porHectarea ? p.dosis : r2(p.dosis / ha), unidad: "kg/ha" })) },
  }));
  return { ok: true, eventos, yaEstaban: total - renglones.length };
}
// Una entrada por parcela y día: si el mismo archivo se subió desde dos teléfonos, vale la última y no se suma doble.
// QUITAR un ciclo subido por error es OTRO hecho (`nutri_bitacora_retiro`, con su porqué), no cancelar los anteriores:
// así lo puede hacer quien lo subió aunque la base no le deje corregir hechos (el agrónomo da de alta, no corrige).
// Lo subido ANTES del retiro deja de contar; lo que se suba después cuenta otra vez.
export const T_RETIRO = "nutri_bitacora_retiro";
export function retiroDeBitacora({ parcelaId, ciclo, motivo, quien, cuando, fecha, azar }) {
  if (!parcelaId || !texto(ciclo)) return { ok: false, dice: "Falta decir qué ciclo de qué parcela se quita." };
  if (!texto(motivo)) return { ok: false, dice: "Para quitarlo hay que decir por qué." };
  return { ok: true, evento: nuevoEvento({ tipo: T_RETIRO, cuando, fecha, quien, azar, datos: { parcelaId, ciclo: texto(ciclo), motivo: texto(motivo) } }) };
}
export function bitacorasDe(eventos = []) {
  const m = new Map(), vivos = vigentes(eventos), retiros = new Map();
  for (const e of vivos) if (e.tipo === T_RETIRO) { const k = `${e.datos.parcelaId}|${e.datos.ciclo}`; if (!(retiros.get(k) >= e.capturado)) retiros.set(k, e.capturado); }
  for (const e of vivos.filter(x => x.tipo === T_BITACORA && !(retiros.get(`${x.datos.parcelaId}|${x.datos.ciclo}`) >= x.capturado)).sort((a, b) => String(a.capturado).localeCompare(String(b.capturado)) || String(a.id).localeCompare(String(b.id)))) m.set(`${e.datos.parcelaId}|${e.datos.dia}`, { ...e.datos, id: e.id, quien: e.quien?.nombre || "" });
  return [...m.values()].sort((a, b) => String(a.dia).localeCompare(String(b.dia)));
}
// Lo de la bitácora que cae en el ciclo de hoy, sumado a lo aplicado (va como fertirriego). Lo que no se sabe sigue sin contar.
export function conBitacora(aplicado, bit) {
  if (!bit || (!bit.fechas && !bit.sinComposicion.length)) return aplicado;
  const ha = aplicado.hectareas, porNutriente = {};
  for (const id of IDS) {
    const a = aplicado.porNutriente[id], masKg = ha ? rKilos(id, bit.porHa[id] * ha) : 0;
    porNutriente[id] = { ...a, fertirriego: rKilos(id, a.fertirriego + masKg), total: rKilos(id, a.total + masKg), porHa: ha ? rPorHa(id, a.total / ha + bit.porHa[id]) : (aplicado.aplicaciones ? null : bit.porHa[id]) };
  }
  const claves = new Set(aplicado.sinComposicion.map(x => x.clave));
  return { ...aplicado, porNutriente, aplicaciones: aplicado.aplicaciones + bit.fechas, deBitacora: bit.fechas, empalmes: bit.empalmes, sinComposicion: [...aplicado.sinComposicion, ...bit.sinComposicion.filter(x => !claves.has(x.clave))] };
}

// Las unidades por hectárea de lo que vino de la bitácora (no hacen falta las hectáreas: ya viene por hectárea).
// `aplicaciones`: las de verdad; el mismo día, parcela y producto ya registrado ahí NO se cuenta otra vez.
export function unidadesDeBitacora({ entradas = [], composiciones = new Map(), aplicaciones = [], parcelaId = null, ciclo = null, desde = null, hasta = null } = {}) {
  const porHa = Object.fromEntries(IDS.map(id => [id, 0])), sinComposicion = new Map(), productos = new Map();
  const yaEsta = new Set();
  for (const a of aplicaciones) if (a && !estaCancelado(a)) for (const pr of a.productos || []) yaEsta.add(`${a.parcelaId}|${a.fecha}|${normal(pr.nombre)}`);
  let fechas = 0, empalmes = 0;
  for (const e of entradas) {
    if (parcelaId && e.parcelaId !== parcelaId) continue;
    if (ciclo && e.ciclo !== ciclo) continue;
    if (desde && e.dia < desde) continue;
    if (hasta && e.dia > hasta) continue;
    let conto = false;
    for (const pr of e.productos || []) {
      if (yaEsta.has(`${e.parcelaId}|${e.dia}|${normal(pr.nombre)}`)) { empalmes++; continue; }
      const x = productos.get(normal(pr.nombre)) || { nombre: pr.nombre, kgHa: 0, veces: 0 }; x.kgHa = r2(x.kgHa + pr.dosis); x.veces++; productos.set(normal(pr.nombre), x);
      const comp = composicionPara(composiciones, { nombre: pr.nombre });
      if (!comp) { const k = claveDeProducto({ nombre: pr.nombre }), s = sinComposicion.get(k) || { clave: k, insumoId: null, nombre: pr.nombre, veces: 0, sugerida: sugeridaPara(pr.nombre) }; s.veces++; sinComposicion.set(k, s); continue; }
      for (const [id, pct] of Object.entries(comp.composicion || {})) if (id in porHa) porHa[id] += pr.dosis * pct / 100;
      conto = true;
    }
    if (conto) fechas++;
  }
  return { porHa: Object.fromEntries(IDS.map(id => [id, rPorHa(id, porHa[id])])), fechas, empalmes, sinComposicion: [...sinComposicion.values()], productos: [...productos.values()].sort((a, b) => b.kgHa - a.kgHa) };
}

// Los ciclos que hay en la bitácora, por parcela: para verlos, compararlos y usar una fecha como orden de esta semana.
export function ciclosDeBitacora(eventos = [], { composiciones = new Map(), aplicaciones = [] } = {}) {
  const entradas = bitacorasDe(eventos), llaves = new Map();
  for (const e of entradas) { const k = `${e.parcelaId}|${e.ciclo}`; if (!llaves.has(k)) llaves.set(k, { parcelaId: e.parcelaId, ciclo: e.ciclo, entradas: [] }); llaves.get(k).entradas.push(e); }
  return [...llaves.values()].map(g => ({ ...g, desde: g.entradas[0].dia, hasta: g.entradas[g.entradas.length - 1].dia, ...unidadesDeBitacora({ entradas: g.entradas, composiciones, aplicaciones }) }))
    .sort((a, b) => String(b.ciclo).localeCompare(String(a.ciclo)) || String(a.parcelaId).localeCompare(String(b.parcelaId)));
}
// Una fecha de la bitácora, como renglones de una orden (para otra parcela si se quiere): se revisa y se guarda aparte.
export const renglonesDesdeBitacora = (entrada, parcelaIds = []) => (parcelaIds.length ? parcelaIds : [entrada.parcelaId]).flatMap(parcelaId => (entrada.productos || []).map(p => ({ parcelaId, insumoId: null, nombre: p.nombre, dosis: p.dosis, unidad: "kg/ha" })));
