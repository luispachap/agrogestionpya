// CÓMO SE VENDE (Luis, 14 dic: «que en la pantalla salga Ajo nomás, no Ajo 6, Ajo 7, Ajo 8… se mueve el calibre y se
// mueve el precio solito… y ahí la opción de si es producto de Agroselectos o no»). Por dentro nada cambia: cada
// calibre de cada dueño sigue siendo UN artículo con su existencia, su costo y su cuenta (del rancho, en consignación;
// o comprado a terceros). Esto sólo los JUNTA para venderlos: un botón por producto, sus calibres y, cuando el mismo
// calibre existe de los dos lados, la casilla «Es de Agroselectos».
//
// La casilla: si hay mercancía del rancho anotada, nace marcada; si según las existencias no hay, nace sin marcar y
// se puede marcar con su advertencia (puede ser un error de inventario): avisa, nunca bloquea. Si el calibre sólo
// existe de un lado, no hay nada que preguntar. Puro: no escribe ni decide por nadie.
const limpio = (s) => String(s ?? "").trim().replace(/\s+/g, " ");
const llave = (s) => limpio(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const natural = (a, b) => a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });

export const nombreDeVenta = (p) => (p ? p.enTicket || p.nombre : "");
const grupoDe = (p) => limpio(p.grupo) || nombreDeVenta(p);

// Los productos como se venden: [{ clave, nombre, categoria, variantes: [{ variante, rancho, terceros, ids }], ids }].
// Dos artículos del mismo grupo, calibre y dueño no se juntan: cada uno queda como su propia presentación.
export function gruposDeVenta(catalogo = []) {
  const m = new Map();
  for (const p of catalogo) {
    if (p.activo === false) continue;
    const k = llave(grupoDe(p));
    if (!m.has(k)) m.set(k, { clave: k, nombre: grupoDe(p), categoria: p.categoria || "", variantes: [], ids: [] });
    const g = m.get(k); g.ids.push(p.id);
    let v = g.variantes.find(x => llave(x.variante) === llave(p.variante || "") && !x[p.clase]);
    if (!v) { const repetida = g.variantes.some(x => llave(x.variante) === llave(p.variante || "")); v = { variante: repetida ? p.nombre : limpio(p.variante), rancho: null, terceros: null, ids: [] }; g.variantes.push(v); }
    v[p.clase] = p; v.ids.push(p.id);
  }
  for (const g of m.values()) g.variantes.sort((a, b) => natural(a.variante, b.variante));
  return [...m.values()].sort((a, b) => natural(a.categoria, b.categoria) || natural(a.nombre, b.nombre));
}
export const grupoDelArticulo = (grupos, productoId) => grupos.find(g => g.ids.includes(productoId)) || null;
export const varianteDelArticulo = (grupo, productoId) => (grupo ? grupo.variantes.find(v => v.ids.includes(productoId)) || null : null);

// ¿Es de Agroselectos? Qué se propone y qué se avisa para un calibre, con lo que dicen las existencias.
export function origenPara(variante, existencias = []) {
  if (!variante) return { sePregunta: false, deRancho: false, hayDelRancho: null, aviso: "" };
  const hay = (p) => { const e = p && existencias.find(x => x.productoId === p.id); return e && e.seSabe ? e.kilos : null; };
  if (!variante.rancho || !variante.terceros) return { sePregunta: false, deRancho: !!variante.rancho, hayDelRancho: variante.rancho ? hay(variante.rancho) : null, aviso: "" };
  const k = hay(variante.rancho), hayDelRancho = k != null && k > 0.0005;
  return { sePregunta: true, deRancho: hayDelRancho, hayDelRancho: k, kilosDelRancho: k,
    aviso: hayDelRancho ? "" : k == null ? "De Agroselectos no se ha anotado ni contado nada en la bodega." : "Según las existencias no queda de Agroselectos." };
}
// El artículo que de verdad se vende: ese calibre, del dueño que se dijo (o del único que hay).
export function articuloPara(variante, deRancho) {
  if (!variante) return null;
  return (deRancho ? variante.rancho || variante.terceros : variante.terceros || variante.rancho) || null;
}
// Los artículos que comparten precio con éste: el mismo calibre del otro dueño.
export function hermanosDe(catalogo = [], productoId) {
  const g = grupoDelArticulo(gruposDeVenta(catalogo), productoId), v = varianteDelArticulo(g, productoId);
  return v ? v.ids : [productoId];
}
// Los precios del día, un renglón por calibre (no uno por dueño). `tabla` = preciosDelDia(eventos, fecha).
export function preciosPorCalibre(tabla = []) {
  const filas = [];
  for (const g of gruposDeVenta(tabla)) for (const v of g.variantes) {
    const arts = [v.rancho, v.terceros].filter(Boolean), con = arts.filter(a => a.precio != null);
    const distintos = new Set(con.map(a => a.precio)).size > 1;
    filas.push({ clave: `${g.clave}|${llave(v.variante)}`, nombre: v.variante && g.variantes.length > 1 || v.variante ? `${g.nombre} ${v.variante}`.trim() : g.nombre, ids: arts.map(a => a.id),
      precio: con[0]?.precio ?? null, deHoy: con.some(a => a.deHoy), desde: con[0]?.desde || "", distintos, precios: arts.map(a => ({ id: a.id, clase: a.clase, precio: a.precio })) });
  }
  return filas;
}
