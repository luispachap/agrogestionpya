// LO QUE TIENE SU OTRA MITAD EN OTRA PANTALLA (24 dic; Luis: «checa los errores de coherencia o de relación en toda la aplicación»).
//
// Una operación deja varias consecuencias y cada una se ve en su pantalla. Si se cancela sólo una, las demás se quedan diciendo lo de antes.
// Lo que es el mismo hecho se cancela junto (`cancelarConLoSuyo`; las deudas, en `cambiosConEl` de deudas.js). Y lo que NO se puede decidir solo:
//   · `dondeSeCancela`: se cancela en otra pantalla, porque allá regresa además el producto o se quita además el trabajo.
//   · `loQueSeQuedaEnElAlmacen`: cancelar un gasto no dice si la mercancía llegó. No se mueve el almacén solo: se avisa.
//   · `corregirEntrada` y `quitarEntrada`: la entrada al almacén guarda el dinero y su movimiento guarda la existencia y el promedio.
//     En Movimientos se corregía sólo el dinero: decía que entraron 40 y el almacén seguía contando 4.
import { vivos, estaCancelado, marcarCancelado, fechaCorta, fmt, fmtN, sumarDinero } from "./calculos.js";
import { corregirEvento, cancelarEvento, estaVigente } from "./eventos.js";
import { T, instanteDe } from "./movimientos.js";
import { idsDeSalida } from "./salidas.js";
import { corregirConEl, cambiosConEl, cambiosConElAbono, abonoEnBitacora, conSuEstado, motivoPorLaOtra, reactivado } from "./deudas.js";

export function dondeSeCancela(sec, registro, { aplicaciones = [], parcelas = [], cajachica = [] } = {}) {
  if (sec !== "egresos" || !registro) return "";
  if (registro.cajachicaId && vivos(cajachica).some(x => x.id === registro.cajachicaId)) return "Ese gasto se pagó de la caja chica. Cancélalo ahí, en Caja chica: se quita de los dos lados.";
  if (!registro.aplicacionId) return "";
  const a = vivos(aplicaciones).find(x => x.id === registro.aplicacionId); if (!a) return "";
  const donde = parcelas.find(p => p.id === a.parcelaId)?.nombre;
  return `Ese costo es de la aplicación del ${fechaCorta(a.fecha)}${donde ? ` en ${donde}` : ""}. Cancélala en Aplicaciones: ahí se quita su costo y el producto regresa al almacén.`;
}

// `entradas`: las que entraron con ese gasto. Un conteo no: sólo dice cuánto había.
export function loQueSeQuedaEnElAlmacen(sec, registro, { entradas_inv = [] } = {}) {
  if (!registro || estaCancelado(registro)) return "";
  if (sec === "egresos" && registro.deInventario) return "El producto no regresa solo al almacén. Si no se usó, corrígelo con un conteo en Inventario.";
  const suyas = (sec === "entradas_inv" ? [registro] : sec === "egresos" ? entradas_inv.filter(e => e.egresoId && e.egresoId === registro.id) : []).filter(e => !e.esConteo && Number(e.cantidad) > 0);
  if (!suyas.length) return "";
  const que = suyas.map(e => `${fmtN(e.cantidad)} ${e.unidad ? `${e.unidad} ` : ""}de ${e.nombre || "un producto"}`);
  return `El almacén no se mueve solo: sigue contando ${que.length > 1 ? `${que.slice(0, -1).join(", ")} y ${que.at(-1)}` : que[0]} de esa compra. Si no llegó, corrígelo con un conteo en Inventario.`;
}

const num = (v) => Number(v) || 0, igual = (a, b) => Math.abs(num(a) - num(b)) < 0.005;
// Lo que un mismo registro dice dos veces: lo vendido y lo que salió de la cosecha; lo que entró y lo que se cobró antes de descuentos.
export function conLoSuyo(sec, antes, despues) {
  if (sec !== "ingresos") return despues;
  const cambioCuanto = !igual(antes.cantidad, despues.cantidad) && num(antes.cosechaCantidad) > 0, cambioMonto = !igual(antes.monto, despues.monto) && antes.montoBruto !== undefined;
  return { ...despues, ...(cambioCuanto ? { cosechaCantidad: num(despues.cantidad) } : {}), ...(cambioMonto ? { montoBruto: sumarDinero(num(despues.monto), num(despues.costoVenta)) } : {}) };
}

// El movimiento de esa entrada, siguiendo sus correcciones. Las de antes no dicen cuál es el suyo: se busca, y sólo vale si no hay duda.
function suMovimiento(entrada, { eventos = [], entradas_inv = [] }) {
  if (entrada._evento) { const por = new Map(eventos.map(e => [e.id, e])); let e = por.get(entrada._evento); for (let n = 0; e?.corregidoPor && n < 100; n++) e = por.get(e.corregidoPor); return e && estaVigente(e) ? e : null; }
  const parecida = (articulo, fecha, cantidad) => articulo === entrada.insumoId && fecha === entrada.fecha && igual(cantidad, entrada.cantidad), deOtra = new Set(entradas_inv.map(x => x._evento).filter(Boolean));
  const l = eventos.filter(e => e.tipo === T.entrada && estaVigente(e) && !deOtra.has(e.id) && !e.datos.ref && parecida(e.datos.articuloId, e.fecha, e.datos.cantidad));
  return l.length === 1 && entradas_inv.filter(x => !x._evento && parecida(x.insumoId, x.fecha, x.cantidad)).length < 2 ? l[0] : null;
}
const MOTIVO = "Se corrigió su entrada en Movimientos";
// Devuelve { entrada, ops, dice }: cómo se guarda la entrada, lo que cambia en lo demás, y lo que hay que decir si su movimiento no se encontró.
export function corregirEntrada(antes, despues, data, { quien, cuando, hoy }) {
  const cambio = !igual(antes.cantidad, despues.cantidad) || !igual(antes.costo_total, despues.costo_total) || antes.fecha !== despues.fecha; if (!cambio || antes.esConteo) return { entrada: despues, ops: [], dice: "" };
  const ops = [], g = despues.egresoId && vivos(data.egresos || []).find(x => x.id === despues.egresoId);
  // El gasto con que se pagó, si fue sólo por esto: es el mismo importe. Una factura de varias cosas no cambia por una.
  if (g && !igual(antes.costo_total, despues.costo_total) && igual(g.monto, antes.costo_total)) { const nuevo = { ...g, monto: sumarDinero(num(despues.costo_total)) }; ops.push({ tipo: "upd", sec: "egresos", item: nuevo }, ...corregirConEl("egresos", g, nuevo, data).map(x => ({ tipo: "upd", sec: x.sec, item: x.item }))); }
  const m = num(despues.cantidad) > 0 ? suMovimiento(antes, data) : null; if (!m) return { entrada: despues, ops, dice: loQueSeQuedaEnElAlmacen("entradas_inv", antes, data) };
  const costoUnit = num(despues.costo_total) > 0 ? num(despues.costo_total) / num(despues.cantidad) : undefined, dia = antes.fecha !== despues.fecha ? { fecha: despues.fecha, cuando: instanteDe(despues.fecha, hoy, cuando) } : {};
  const r = corregirEvento(m, { ...dia, datos: { cantidad: num(despues.cantidad), costoUnit } }, { motivo: MOTIVO, quien, cuando }); if (!r.ok) return { entrada: despues, ops, dice: loQueSeQuedaEnElAlmacen("entradas_inv", antes, data) };
  return { entrada: { ...despues, _evento: r.nuevo.id, ...(despues.costo_unit !== undefined ? { costo_unit: costoUnit || 0 } : {}) }, ops: [...ops, { tipo: "upd", sec: "eventos", item: r.anterior }, { tipo: "add", sec: "eventos", item: r.nuevo }], dice: "" };
}
export function quitarEntrada(entrada, data, { quien, cuando }) {
  if (entrada.esConteo || !(num(entrada.cantidad) > 0)) return { ops: [], dice: "" };
  const m = suMovimiento(entrada, data), r = m && cancelarEvento(m, { motivo: "Se quitó su entrada en Movimientos", quien, cuando });
  const g = entrada.egresoId && vivos(data.egresos || []).find(x => x.id === entrada.egresoId), suGasto = g ? `Su gasto (${g.concepto || "sin concepto"}, ${fmt(g.monto)}) sigue en Finanzas: si esa compra no existió, cancélalo ahí.` : "";
  return { ops: r?.ok ? [{ tipo: "upd", sec: "eventos", item: r.evento }] : [], dice: [r?.ok ? "" : loQueSeQuedaEnElAlmacen("entradas_inv", entrada, data), suGasto].filter(Boolean).join(" ") };
}

// CORREGIR UN TRABAJO NO LE VUELVE A PONER PRECIO. Lo que no se corrigió se queda como se costeó ese día; si cambian las horas, con la cuota y
// el sueldo de entonces (los que quedaron guardados). Sólo si no se guardaron se toman los de la ficha.
export function actividadCorregida(antes, despues, { trabajadores = [], maquinaria = [] } = {}) {
  const horasMaq = (a) => num(a.horas_maq) || num(a.horas_trab), cambio = (a, b) => !igual(a, b), t = antes.registradoPor?.tipo === "planta" ? trabajadores.find(x => x.id === antes.registradoPor.id) : null;
  const cuota = num(antes.costoMaq) > 0 && horasMaq(antes) > 0 ? num(antes.costoMaq) / horasMaq(antes) : num(maquinaria.find(m => m.id === despues.maquinariaId)?.costo_hora);
  const costoMO = t && cambio(antes.horas_trab, despues.horas_trab) ? sumarDinero((num(antes.sueldoDia) || num(t.sueldo_dia)) * num(despues.horas_trab) / 8) : num(antes.costoMO);
  const costoMaq = !despues.maquinariaId ? 0 : cambio(horasMaq(antes), horasMaq(despues)) ? sumarDinero(cuota * horasMaq(despues)) : num(antes.costoMaq), costoInsumos = num(antes.costoInsumos);
  return { ...despues, costoMO, costoMaq, costoInsumos, costoTotal: sumarDinero(costoMO, costoMaq, costoInsumos) };
}

// CANCELAR (Y REACTIVAR) CON TODO LO SUYO. Sin pantalla: dice qué se guarda (`ops`), qué se anota en la bitácora y qué hay que avisar. App.jsx
// pregunta el motivo y lo aplica. `quien` es el nombre.
const POR_LA_CAJA = "Se canceló su movimiento de caja chica";
export function cancelarConLoSuyo(sec, registro, data, { motivo, quien, cuando, abonoId = null }) {
  const firma = { motivo, quien, cuando }, ops = [], bitacora = [], avisos = [], pon = (s, item) => ops.push({ tipo: "upd", sec: s, item }), anota = (s, r, m) => bitacora.push({ accion: "cancelo", sec: s, registro: r, motivo: m });
  if (abonoId) {
    // Un abono vive dentro de su deuda: se tacha ahí, y se va con él la venta que dejó.
    const a = (registro.abonos || []).find(x => x.id === abonoId); if (!a || estaCancelado(a)) return null;
    pon(sec, conSuEstado({ ...registro, abonos: registro.abonos.map(x => (x === a ? marcarCancelado(a, firma) : x)) })); anota(sec, abonoEnBitacora(registro, a), motivo);
    for (const x of cambiosConElAbono(registro, a, data, firma)) { pon(x.sec, x.item); if (x.accion) anota(x.sec, x.antes, x.item.motivoCancelacion); }
    return { ops, bitacora, avisos };
  }
  pon(sec, marcarCancelado(registro, firma)); anota(sec, registro, motivo);
  // Lo fiado y su deuda, o la venta y el abono que bajó: el mismo hecho. Lo que ya estaba por su lado se suelta y queda como estaba.
  for (const x of cambiosConEl(sec, registro, data, firma)) { pon(x.sec, x.item); if (x.accion) anota(x.sec, x.bitacora || x.antes, motivoPorLaOtra(sec, motivo)); }
  // Un gasto de caja chica hecho para una parcela dejó además un gasto ligado: si no se va con él, la parcela se queda con un costo que ya no existe.
  if (sec === "cajachica") for (const e of vivos(data.egresos || []).filter(x => x.cajachicaId === registro.id)) { const m = `${POR_LA_CAJA}: ${motivo}`; pon("egresos", marcarCancelado(e, { ...firma, motivo: m })); anota("egresos", e, m); }
  const seQueda = loQueSeQuedaEnElAlmacen(sec, registro, data); if (seQueda) avisos.push(seQueda);
  if (sec === "egresos" && registro.creditoId && vivos(data.creditos || []).some(c => c.id === registro.creditoId && vivos(c.abonos || []).length)) avisos.push("Ese gasto era fiado y su deuda ya tiene abonos: la deuda se queda. Revísala en Deudas.");
  return { ops, bitacora, avisos };
}
export function reactivarConLoSuyo(sec, r, data, { quien, cuando } = {}) {
  const firma = { quien, cuando }, ops = [{ tipo: "upd", sec, item: reactivado(r, firma) }], bitacora = [{ accion: "reactivo", sec, registro: r, motivo: r.motivoCancelacion }];
  for (const x of cambiosConEl(sec, r, data, { ...firma, reactivar: true })) { ops.push({ tipo: "upd", sec: x.sec, item: x.item }); if (x.accion) bitacora.push({ accion: x.accion, sec: x.sec, registro: x.bitacora || x.antes, motivo: x.antes.motivoCancelacion || r.motivoCancelacion }); }
  if (sec === "cajachica") for (const e of (data.egresos || []).filter(x => x.cajachicaId === r.id && estaCancelado(x) && String(x.motivoCancelacion || "").startsWith(POR_LA_CAJA))) { ops.push({ tipo: "upd", sec: "egresos", item: reactivado(e, firma) }); bitacora.push({ accion: "reactivo", sec: "egresos", registro: e, motivo: e.motivoCancelacion }); }
  return { ops, bitacora };
}

// UNA SALIDA POR BÁSCULA QUE SE CANCELA. Lo que se le había bajado a la deuda del cliente es la misma entrega: se le regresa. Lo cobrado es otro hecho (el dinero
// sí llegó): no se cancela solo, se dice. La salida corregida conserva sus identificadores de antes, y lo bajado puede traer cualquiera de ellos.
const loSuyoDe = (salida, { creditos = [], ingresos = [] }) => { const ids = new Set(idsDeSalida(salida)), suyo = (x) => x.salidaId && ids.has(x.salidaId); return { deudas: vivos(creditos).filter(c => vivos(c.abonos || []).some(suyo)), cobros: vivos(ingresos).filter(suyo), suyo }; };
export function loQueTieneLaSalida(salida, data) {
  const { deudas, cobros, suyo } = loSuyoDe(salida, data), bajado = sumarDinero(deudas.flatMap(c => vivos(c.abonos).filter(suyo).map(a => a.monto))), cobrado = sumarDinero(cobros.map(g => g.monto));
  return [bajado > 0 ? `Ya se le habían bajado ${fmt(bajado)} a lo que se le debe a ${salida.cliente || "ese cliente"}: se le regresan.` : "", cobrado > 0 ? `Ya se cobraron ${fmt(cobrado)}: ese dinero se queda registrado; si se regresó, cancélalo en Finanzas.` : ""].filter(Boolean).join(" ");
}
export function cancelarSalida(salida, data, { motivo, quien, cuando }) {
  const e = (data.eventos || []).find(x => x.id === salida.id), r = e ? cancelarEvento(e, { motivo, quien, cuando }) : { ok: false, dice: "Esa salida ya no está." }; if (!r.ok) return r;
  const { deudas, suyo } = loSuyoDe(salida, data), firma = { motivo: `Se canceló su salida por báscula: ${String(motivo).trim()}`, quien: quien?.nombre || "", cuando }, bitacora = [];
  const ops = deudas.map(c => ({ tipo: "upd", sec: "creditos", item: conSuEstado({ ...c, abonos: c.abonos.map(a => { if (estaCancelado(a) || !suyo(a)) return a; bitacora.push({ accion: "cancelo", sec: "creditos", registro: abonoEnBitacora(c, a), motivo: firma.motivo }); return marcarCancelado(a, firma); }) }) }));
  return { ok: true, dice: "", ops: [{ tipo: "upd", sec: "eventos", item: r.evento }, ...ops], bitacora };
}
