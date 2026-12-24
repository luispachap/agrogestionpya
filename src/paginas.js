// LA BASE ENTREGA MIL RENGLONES POR PEDIDO, aunque se le pidan más y sin decir que faltaron (24 dic). Una tabla de movimientos que pasara de
// mil se veía a medias en el teléfono, y las cuentas salían con lo que alcanzó a bajar, igual de verdes. Aquí se piden por partes hasta
// tenerlos todos (o hasta el tope de esa tabla). Puro: `pedir(desde, hasta)` contesta { data, count, error } de esos renglones.
//   → { filas, hay }   `hay` = cuántos hay de verdad en la base, si lo dijo
export const PAGINA = 1000;
export async function leerPorPaginas(pedir, { tope = Infinity, pagina = PAGINA } = {}) {
  const vistos = new Map(); let desde = 0, hay = null;
  while (vistos.size < tope) {
    const hasta = Math.min(desde + pagina, tope) - 1; if (hasta < desde) break;
    const { data, count, error } = await pedir(desde, hasta); if (error) throw error;
    const l = data || [], antes = vistos.size; for (const f of l) vistos.set(f.id, f);
    if (count != null) hay = count; desde += l.length;
    // Se acabó: no trajo nada (o nada nuevo), ya están los que la base dice que hay, o no dice cuántos y vino menos de una página.
    if (!l.length || (vistos.size === antes && desde >= (hay ?? 0)) || (hay != null ? desde >= hay : l.length < hasta - (desde - l.length) + 1)) break;
  }
  return { filas: [...vistos.values()], hay: hay ?? vistos.size };
}
