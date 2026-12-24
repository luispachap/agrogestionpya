// LA SEMILLA QUE SE APARTA DE LA COSECHA (24 dic). Es un solo hecho con dos caras: sale de lo disponible de esa cosecha y entra al almacén, a lo que
// costó producirla. Se guarda junto (el apartado dice cuál es su movimiento) y se quita junto: antes, al quitarlo, los kilos regresaban a la cosecha y el
// almacén los seguía contando. Quitar no borra: queda cancelado, con quién y por qué, para que la copia vieja de otro teléfono no lo reviva.
//
// Y CUESTA UNA SOLA VEZ (`semillaApartada`). Producirla ya costó en el ciclo que la dio; al apartarla ese costo pasa al almacén y sale de ese ciclo, y cuando se
// siembra lo carga la siembra donde se usó. Antes lo cargaban los dos: el rancho había gastado una vez y la app sumaba dos.
import { unico, fmtN, multiplicarDinero, semillaEnPie } from "./calculos.js";
import { entrada } from "./movimientos.js";
import { cancelarEvento, estaVigente } from "./eventos.js";

const num = (v) => Number(v) || 0;
export const nombreDeSemilla = (cultivo) => `Semilla de ${cultivo || "cosecha"}`;
// Un renglón de costo en negativo por cada apartado, el día que se apartó: con la forma de un gasto, para que Resultados, el cierre, los ciclos y la ficha de
// la parcela lo resten sin saber de semillas. No es dinero: el flujo no lo lee.
export const semillaApartada = (cosechas = []) => (cosechas || []).flatMap(c => semillaEnPie(c).filter(u => u.fecha).map(u => ({ id: `semilla-${u.id}`, _de: "semilla", fecha: u.fecha, parcelaId: c.parcelaId, siembraId: u.siembraId || null, cultivo: u.siembraId ? "" : u.cultivo || "",
  concepto: "Semilla que se apartó para sembrar", categoria: "semilla", monto: -multiplicarDinero(num(u.costoUnit), num(u.cantidad)) })));
// `cuanto` y `costoUnit` en la unidad de la cosecha. `disponible`: lo que queda sin vender ni enviar (si se sabe, no deja apartar más).
export function apartarSemilla({ cosecha, cuanto, costoUnit = 0, disponible = null, nota = "", cultivo = "", siembraId = "" }, { inventario = [] } = {}, { quien, cuando, hoy, azar } = {}) {
  const q = num(cuanto), unidad = cosecha?.unidad || "kg"; if (!cosecha) return { ok: false, dice: "No hay cosecha registrada." };
  if (!(q > 0)) return { ok: false, dice: "Falta decir cuánta cosecha se aparta como semilla." };
  if (disponible !== null && q > num(disponible)) return { ok: false, dice: `Sólo hay ${fmtN(disponible)} ${unidad} disponibles.` };
  const nombre = nombreDeSemilla(cultivo || cosecha.cultivo), ya = inventario.find(i => i.cat === "semilla" && i.nombre === nombre && i.origenCosecha && (i.unidad || unidad) === unidad), ops = [];
  const articulo = ya || { id: `i${unico()}`, nombre, cat: "semilla", unidad, existencia: 0, costo_unit: num(costoUnit), minimo: 0, emoji: "🌱", origenCosecha: cosecha.parcelaId };
  if (!ya) ops.push({ tipo: "add", sec: "inventario", item: articulo });
  const e = entrada({ articulo, cantidad: q, costoUnit: num(costoUnit) || null, concepto: "Semilla apartada de la cosecha", quien, cuando, fecha: hoy, azar: azar?.() }); if (!e.ok) return e;
  ops.push({ tipo: "add", sec: "eventos", item: e.evento });
  const uso = { id: `us${unico()}`, fecha: hoy, cantidad: q, nota: String(nota || "").trim() || "Apartado para siembra", insumoId: articulo.id, _evento: e.evento.id, cultivo: cultivo || cosecha.cultivo || "", ...(siembraId ? { siembraId } : {}), ...(num(costoUnit) > 0 ? { costoUnit: num(costoUnit) } : {}) };
  ops.push({ tipo: "upd", sec: "cosechas", item: { ...cosecha, usosSemilla: [...(cosecha.usosSemilla || []), uso] } });
  return { ok: true, dice: "", ops };
}
// `quien`: el nombre que se enseña; `por`: la persona, para el movimiento del almacén.
export function quitarSemilla(cosecha, usoId, { eventos = [], inventario = [] } = {}, { quien, por, cuando, motivo } = {}) {
  const uso = (cosecha?.usosSemilla || []).find(u => u.id === usoId); if (!uso) return { ok: false, dice: "Ese apartado ya no está." };
  if (uso.cancelado) return { ok: false, dice: "Ese apartado ya se había quitado." };
  if (!String(motivo || "").trim()) return { ok: false, dice: "Para quitar un apartado hay que decir por qué." };
  const unidad = cosecha.unidad || "kg", ops = [{ tipo: "upd", sec: "cosechas", item: { ...cosecha, usosSemilla: cosecha.usosSemilla.map(u => (u === uso ? { ...u, cancelado: { motivo: String(motivo).trim(), por: quien || "", cuando } } : u)) } }];
  const e = uso._evento && eventos.find(x => x.id === uso._evento), articulo = inventario.find(i => i.id === uso.insumoId);
  if (!e || !estaVigente(e)) return { ok: true, ops, dice: `El almacén sigue contando ${fmtN(uso.cantidad)} ${unidad} de ${articulo?.nombre || nombreDeSemilla(cosecha.cultivo)}: corrígelo con un conteo en Inventario.` };
  if (articulo && num(articulo.existencia) < num(uso.cantidad)) return { ok: false, dice: `Esa semilla ya se usó: en el almacén sólo quedan ${fmtN(Math.max(0, num(articulo.existencia)))} ${unidad} de ${fmtN(uso.cantidad)}. Si la cuenta está mal, corrígela con un conteo en Inventario.` };
  const c = cancelarEvento(e, { motivo: `Se quitó el apartado de semilla: ${String(motivo).trim()}`, quien: por, cuando }); if (!c.ok) return c;
  return { ok: true, dice: "", ops: [...ops, { tipo: "upd", sec: "eventos", item: c.evento }] };
}
