// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  EL DINERO DEL RANCHO, EN UNA SOLA LISTA (Luis, 23 dic: «nada de lo que se ha movido de nóminas aparece en el flujo de
//  efectivo, ni en los estados financieros… checa ese tipo de errores en toda la aplicación»)
//
//  LA CAUSA. Cada pantalla de dinero armaba su propia lista: el flujo leía unas cosas, Movimientos otras, el banco otras.
//  Cada hecho nuevo (la raya, los préstamos, las prestaciones, la báscula, la bodega) se conectó a una o dos, y las demás
//  ni se enteraron. Aquí se dice UNA vez qué mueve dinero y qué es ingreso o gasto, y todas leen de aquí:
//
//    ingresosContables   lo que se VENDIÓ, cuando se vendió     → Resultados, ¿Cómo vamos?, el inicio, los ciclos, los PDF
//    egresosContables    los gastos, cuando se hicieron         → Resultados, el cierre de mes y lo demás de arriba
//    dineroQueSeMovio    el dinero, el día que cambió de mano   → el flujo, Movimientos, conciliar el banco, ContPAQi
//
//  SI NACE UN HECHO NUEVO QUE MUEVE DINERO, SE AGREGA AQUÍ y sale en todas. `coherencia.test.js` mete uno de cada uno y
//  revisa que aparezca donde debe y una sola vez: un tipo de hecho con dinero que no esté ahí hace fallar la prueba.
//
//  LAS REGLAS (las de siempre, docs/reglas/costos.md):
//   · Vender es ingreso el día que se vendió; cobrar es dinero que entra y no es otro ingreso.
//   · Trabajar es costo el día que se trabajó; pagarle a la gente es dinero que sale y no es otro costo.
//   · Lo que se le prestó a alguien salió y no es gasto; lo que abona entró y no es ingreso. El abono que se le quitó de
//     su pago no entró: se le entregó de menos.
//   · Un pago de la raya de una semana que la app ya pagó (a esa persona) no sale dos veces.
//   · Lo fiado es gasto el día que se compró y no es dinero que salió: sale al abonarle a su deuda (src/deudas.js).
//   · Nada de esto se guarda: se calcula de lo registrado. Los renglones armados aquí llevan `_de` y no se editan.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { sumarDinero, sumarDias, vivos, delRancho, periodoCorto, fmt, saldoCredito, nombreDelProveedor, fechaDicha } from "./calculos.js";
import { costoAFinanzas } from "./almacen.js";
import { vigentes } from "./eventos.js";
import { salidasDeCajaAlFlujo } from "./caja.js";
import { esConsumoDeAlmacen, esCompraDeAlmacen, COBROS_SIN_DINERO } from "./resultado.js";
import { MEDIO_DESCUENTO } from "./prestaciones.js";
import { recibioDinero, fiadosConDeuda } from "./deudas.js";
import { idsDeSalida, salidasDe } from "./salidas.js";
import { nombreEnLaRaya, nombresDeFichas } from "./porPersona.js";
import { llaveDeNombre } from "./costoRaya.js";

const n = (x) => Number(x) || 0;
const cerca = (a, b, dias) => !!a && !!b && Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) <= dias * 864e5;
const igual = (a, b) => Math.abs(n(a) - n(b)) < 0.005;
const PARA_ADELANTO = /ya había adelantado/i;   // como quedó escrito en las salidas de antes de que hubiera un campo

/* ════════════ 1 · LO QUE SE VENDIÓ ════════════ */
// Una salida por báscula con precio ES una venta: antes sólo la veía «Para decidir» y los ingresos del rancho seguían en
// cero. Sus cobros (`ingresos` con `salidaId`) son dinero que entra, no otra venta. Si un cobro dice que con eso quedó
// liquidada (`liquidaSalida`), lo vendido es lo que de verdad pagaron.
export function ventasPorBascula(salidas = [], ingresos = []) {
  const cobros = new Map();
  for (const g of vivos(ingresos)) if (g.salidaId) { if (!cobros.has(g.salidaId)) cobros.set(g.salidaId, []); cobros.get(g.salidaId).push(g); }
  return salidas.map(s => {
    const suyos = idsDeSalida(s).flatMap(id => cobros.get(id) || []), cobrado = sumarDinero(suyos.map(g => n(g.monto))), liquidada = suyos.some(g => g.liquidaSalida);
    const venta = liquidada ? cobrado : s.importe;
    const contraAdelanto = !!s.contraAdelanto || PARA_ADELANTO.test(s.nota || "");
    // Los kilos que ese dinero pagó, para el precio por kilo: los que traen precio; liquidada por un total, todos (24 dic: se dividía entre todos).
    const kgConPrecio = !(venta > 0) ? 0 : liquidada ? n(s.neto) : (s.categorias || []).reduce((k, c) => k + (n(c.precioKg) > 0 ? n(c.kg) : 0), 0) || n(s.neto);
    return { salida: s, kgConPrecio, venta: venta > 0 ? venta : null, cobrado, liquidada, contraAdelanto, falta: contraAdelanto || liquidada || !(venta > 0) ? 0 : Math.max(0, sumarDinero(venta, -cobrado)), cobros: suyos };
  });
}

// LO QUE FALTA COBRAR, igual para Por cobrar, los avisos, Dirección y el asistente (24 dic: el asistente decía «no hay nada pendiente» con el
// chile sin pagar). `bascula` lo que salió con precio y no se ha pagado; `deMas` lo que se le entregó de más a quien había adelantado; los
// embarques van aparte, en kilos: su precio se pacta después.
export function loQueFaltaCobrar({ eventos = [], ingresos = [], creditos = [], embarques = [], proveedores = [] } = {}) {
  const por = new Map(); for (const v of ventasPorBascula(salidasDe(eventos), ingresos)) if (v.falta > 0) { const k = v.salida.cliente || "Sin cliente", x = por.get(k) || { quien: k, monto: 0, salidas: 0, desde: v.salida.fecha }; x.monto = sumarDinero(x.monto, v.falta); x.salidas++; if (v.salida.fecha < x.desde) x.desde = v.salida.fecha; por.set(k, x); }
  const bascula = [...por.values()].sort((a, b) => b.monto - a.monto), deMas = vivos(creditos).map(c => ({ quien: nombreDelProveedor(c, proveedores) || c.proveedor || c.concepto || "Sin nombre", monto: -saldoCredito(c).saldo })).filter(x => x.monto > 0);
  const calle = vivos(embarques).filter(e => (!e.tipo || e.tipo === "cliente") && e.estadoCobro === "pendiente");
  return { bascula, deMas, total: sumarDinero([...bascula, ...deMas].map(x => x.monto)), embarques: calle, kgEmbarques: calle.reduce((k, e) => k + n(e.totalNeto), 0), desde: bascula.map(x => x.desde).sort()[0] || "" };
}

// ¿ESE INGRESO YA ESTÁ CONTADO POR OTRO LADO? Un ingreso capturado a mano por el mismo importe que una salida por báscula (a
// quince días o menos) o que lo que entregó la bodega (a tres días o menos) puede ser el mismo dinero. No se adivina ni se
// quita: se dice, antes de guardarlo y después, para que una persona lo ligue o lo cancele.
export function quizaYaContado(g, { salidas = [], bodega = null, ingresos = [] } = {}) {
  if (!(n(g?.monto) > 0) || !g.fecha || g.salidaId || g.embarqueId) return [];
  const sale = ventasPorBascula(salidas, ingresos).filter(x => x.venta != null && (igual(x.venta, g.monto) || (x.falta > 0 && igual(x.falta, g.monto))) && cerca(x.salida.fecha, g.fecha, 15)).map(x => ({ de: "bascula", id: x.salida.id, dice: `la salida por báscula de ${x.salida.cultivo} del ${fechaDicha(x.salida.fecha)}${x.salida.cliente ? ` a ${x.salida.cliente}` : ""}` }));
  const b = (bodega?.entrego || []).find(x => igual(x.monto, g.monto) && cerca(x.fecha, g.fecha, 3));
  return b ? sale.concat({ de: "bodega", id: b.id, dice: `lo que la bodega ya dice que entregó el ${fechaDicha(b.fecha)}` }) : sale;
}
export const ingresosQuizaDobles = ({ ingresos = [], salidas = [], bodega = null } = {}) => delRancho(ingresos).map(g => ({ ingreso: g, con: quizaYaContado(g, { salidas, bodega, ingresos }) })).filter(x => x.con.length);

export function ingresosContables({ ingresos = [], salidas = [], bodega = null, cajaRaya = null } = {}) {
  const bascula = ventasPorBascula(salidas, ingresos), conVenta = new Set(bascula.filter(x => x.venta != null).flatMap(x => idsDeSalida(x.salida)));
  const sale = (ingresos || []).filter(g => !(g?.salidaId && conVenta.has(g.salidaId)));
  for (const { salida: s, venta, contraAdelanto } of bascula) if (venta != null) sale.push({ id: `bascula:${s.id}`, _de: "bascula", fecha: s.fecha, concepto: `Venta por báscula: ${s.cultivo || "cosecha"}`, categoria: "venta_cosecha",
    cultivo: s.cultivo || "", parcelaId: s.parcelaId || "", monto: venta, cantidad: n(s.neto), unidad: "kg", cliente: s.cliente || "", metodo: contraAdelanto ? "contra deuda" : "por cobrar", salidaRef: s.id });
  for (const v of bodega?.vendido || []) sale.push({ id: v.id, _de: "bodega", fecha: v.fecha, concepto: v.de === "app" ? `Producto del rancho vendido en la bodega${v.cultivo ? `: ${v.cultivo}` : ""}` : "Producto del rancho que compró la bodega (de su libro)", categoria: "venta_bodega", cultivo: v.cultivo || "", parcelaId: "", monto: v.monto, cliente: "Bodega", metodo: "a cuenta de la bodega", ...(v.de === "app" ? {} : { delLibro: true }) });
  for (const o of cajaRaya?.otras || []) if (o.dicho === "venta") sale.push({ id: `caja-raya:${o.llave}`, _de: "caja_raya", fecha: o.fecha, concepto: `Entró a la caja de la raya: ${o.concepto}`, categoria: "venta_cosecha", cultivo: o.cultivo || "", parcelaId: "", monto: o.monto, cliente: "", metodo: "efectivo" });
  return sale;
}
export const NOMBRE_DE_INGRESO = { captura: "Ventas y otros ingresos capturados", bascula: "Ventas por báscula", bodega: "Producto del rancho que tomó la bodega", caja_raya: "Ventas que entraron a la caja de la raya" };
export const deDondeEs = (g) => g?._de || "captura";

/* ════════════ 2 · LOS GASTOS ════════════ */
// Gastos que se anotan en otra pantalla y ninguna cuenta leía: lo chico que se pagó de la caja de la raya (src/cajaRaya.js) y el
// flete de un envío a la bodega (Cosechas → Enviar a bodega). Si alguien ya lo había capturado —un gasto o una salida de caja
// chica por el mismo importe, a tres días o menos— no se cuenta otra vez, salvo que alguien haya dicho que son dos cosas distintas
// (`distintoDe`: lo contestó en «Facturas»). Lo dicho manda sobre lo calculado.
export function gastosDeOtrasPantallas({ cajaRaya = null, envios = [], egresos = [], cajachica = [] } = {}) {
  const lista = [...(cajaRaya?.gastos || []).map(g => ({ id: `caja-raya:${g.llave}`, de: "caja_raya", fecha: g.fecha, monto: g.monto, concepto: g.concepto, parcelaId: null, categoria: "caja_raya" })),
    ...vivos(envios).filter(e => n(e.transporte) > 0).map(e => ({ id: `envio:${e.id}`, de: "envio", fecha: e.fecha, monto: n(e.transporte), concepto: `Flete del envío a la bodega: ${n(e.cantidad)} ${e.unidad || ""} de ${e.cultivo || "cosecha"}`, parcelaId: e.parcelaId || null, cultivo: e.cultivo || "", categoria: "transporte" }))];
  if (!lista.length) return { cuentan: [], capturados: [] };
  const ya = [...vivos(egresos), ...vivos(cajachica).filter(c => c.tipo === "salida")], usados = new Set(), cuentan = [], capturados = [];
  for (const g of lista) {
    const mismo = ya.find(e => !usados.has(e.id) && igual(e.monto, g.monto) && cerca(e.fecha, g.fecha, 3) && !(e.distintoDe || []).includes(g.id));
    if (mismo) { usados.add(mismo.id); capturados.push(g); } else cuentan.push(g);
  }
  return { cuentan, capturados };
}
// `semilla` (semillaPropia.js): lo que costó la semilla que se apartó, en negativo. Es costo que pasó al almacén; no es dinero.
export function egresosContables({ egresos = [], cajaRaya = null, envios = [], cajachica = [], semilla = [] } = {}) {
  const { cuentan } = gastosDeOtrasPantallas({ cajaRaya, envios, egresos, cajachica });
  return cuentan.length || semilla.length ? egresos.concat(cuentan.map(({ de, ...g }) => ({ ...g, _de: de, proveedor: "", metodo: "efectivo" })), semilla) : egresos;
}

/* ════════════ 3 · EL DINERO QUE CAMBIÓ DE MANO ════════════ */
// Cada clase: cómo se llama y con cuáles se junta.
export const CLASES_DE_DINERO = {
  ventas: { nombre: "ingresos capturados", grupo: "ingresos" },
  ventas_caja_raya: { nombre: "ventas que entraron a la caja de la raya", grupo: "ingresos" },
  de_la_bodega: { nombre: "lo que entregó la bodega", grupo: "bodega" },
  creditos: { nombre: "créditos recibidos", grupo: "creditos" },
  abonos_prestamos: { nombre: "abonos de préstamos al personal", grupo: "prestamos" },
  caja_raya_entro: { nombre: "entró a la caja de la raya sin decir de qué", grupo: "ingresos" },
  nomina_raya: { nombre: "nómina en efectivo (raya)", grupo: "nomina" },
  nomina_transferencia: { nombre: "nómina por transferencia (raya)", grupo: "nomina" },
  nomina_estimada: { nombre: "nómina por transferencia, estimada", grupo: "nomina" },
  pagos_personal: { nombre: "nómina (Pagos al personal)", grupo: "nomina" },
  pagos_prestaciones: { nombre: "prestaciones pagadas", grupo: "nomina" },
  pagos_bajas: { nombre: "pagos de bajas", grupo: "nomina" },
  pagos_bonos: { nombre: "pagos de bonos", grupo: "nomina" },
  pagos_socios: { nombre: "sueldos pagados a los socios", grupo: "nomina" },
  deudas_personal: { nombre: "lo que se le debía al personal", grupo: "nomina" },
  prestamos_entregados: { nombre: "préstamos entregados al personal", grupo: "prestamos" },
  gastos: { nombre: "gastos capturados", grupo: "gastos" },
  caja_raya: { nombre: "gastos chicos de la caja de la raya", grupo: "gastos" },
  fletes_envio: { nombre: "fletes de envíos a la bodega", grupo: "gastos" },
  compras: { nombre: "compras del personal", grupo: "compras" },
  almacen: { nombre: "compras para el almacén", grupo: "compras" },
  abonos_creditos: { nombre: "abonos a créditos", grupo: "creditos" },
  a_la_bodega: { nombre: "préstamos del rancho a la bodega", grupo: "bodega" },
  caja_por_clasificar: { nombre: "salidas de caja chica por clasificar", grupo: "gastos" },
  caja_por_ligar: { nombre: "salidas de caja chica por ligar a su préstamo o pago", grupo: "gastos" },
};
export const GRUPOS_DE_DINERO = { nomina: "Nómina y pagos al personal", gastos: "Gastos", compras: "Compras", prestamos: "Préstamos al personal", creditos: "Créditos", bodega: "Con la bodega", ingresos: "Ventas e ingresos" };
export const NOMBRE_DE_FLUJO = Object.fromEntries(Object.entries(CLASES_DE_DINERO).map(([k, v]) => [k, v.nombre]));

// ¿Esa entrega de la raya ya está pagada en la app? Persona por persona y semana por semana. A quien nadie ha dicho quién
// es, y a una cuadrilla, no se le puede buscar: si esa semana la app le pagó a alguien que no sale en esa hoja con un nombre ya ligado (o a
// una cuadrilla), no se cuenta aquí —podría ser el mismo pago— y se dice. Una persona sale en las rayas con varios nombres: que tenga OTRO
// ligado no quiere decir que no sea él (25 dic: así el mismo pago salía dos veces). Primero por el nombre de su ficha; si no, uno por uno.
export function entregasDeLaRaya(entregas = [], eventos = []) {
  const v = vigentes(eventos), pagos = v.filter(e => e.tipo === "pago_personal" && !e.datos?.ademas), prestamos = v.filter(e => e.tipo === "prestamo_entrega"), prest = v.filter(e => e.tipo === "pago_prestacion" && e.datos?.concepto === "aguinaldo");
  if (!pagos.length && !prestamos.length && !prest.length) return { cuentan: [...entregas], noContado: [] };
  const cuentan = [], noContado = [], porHoja = new Map();
  const seCruzan = (p, s) => { const d = p.datos.desde || p.fecha, h = p.datos.hasta || p.fecha; return d <= s.hasta && h >= s.desde; };
  const sueltosDe = (e, s) => {
    const k = `${e.documento}|${e.hoja}`; if (porHoja.has(k)) return porHoja.get(k);
    const suyas = entregas.filter(x => x.clase === "nomina" && `${x.documento}|${x.hoja}` === k), conNombre = new Set(suyas.map(x => x.trabajadorId).filter(Boolean)), quedan = new Map(), seLlama = new Map();
    for (const p of pagos) if (seCruzan(p, s) && p.datos.a?.tipo !== "cuadrilla" && !conNombre.has(p.datos.a?.id)) quedan.set(p.datos.a?.id, p.datos.a?.nombre || "");
    for (const x of suyas) if (!x.trabajadorId && !x.cuadrilla) { const de = [...quedan].find(([, n]) => n && llaveDeNombre(n) === llaveDeNombre(x.nombre)); if (de) { seLlama.set(x.id, de[1]); quedan.delete(de[0]); } }
    const r = { seLlama, quedan }; porHoja.set(k, r); return r;
  };
  for (const e of entregas) {
    const s = e.semana?.desde ? e.semana : { desde: e.fecha, hasta: e.fecha }; let porque = "";
    if (e.clase === "prestamo") { if (e.trabajadorId && prestamos.some(p => p.datos.trabajadorId === e.trabajadorId && cerca(p.fecha, e.fecha, 7))) porque = "Ese préstamo ya está entregado en Préstamos."; }
    else if (e.clase === "debia") porque = "";   // la app no lleva lo que se le quedó a deber a alguien: sólo lo dice la hoja
    else if (e.clase === "aguinaldo") {
      if (prest.some(p => { const h = p.datos.deHoja; return h && e.hoja && h.hoja === e.hoja && h.renglon === e.renglon; })) continue;   // es ese mismo renglón, ya registrado en Prestaciones
      if (e.trabajadorId && prest.some(p => p.datos.personaId === e.trabajadorId && cerca(p.fecha, e.fecha, 60))) porque = "Ese aguinaldo ya está pagado en Prestaciones."; }
    else {
      const esa = pagos.filter(p => seCruzan(p, s));
      if (e.cuadrilla) { if (esa.some(p => p.datos.a?.tipo === "cuadrilla")) porque = "Esa semana la app ya trae el pago de una cuadrilla."; }
      else if (e.trabajadorId) { if (esa.some(p => p.datos.a?.id === e.trabajadorId)) porque = "Esa semana de esa persona ya está pagada en Pagos al personal."; }
      else if (esa.length) { const { seLlama, quedan } = sueltosDe(e, s);
        if (seLlama.has(e.id)) porque = `Esa semana la app ya trae el pago de «${seLlama.get(e.id)}», que se llama igual: di quién es esta persona para estar seguros.`;
        else if (quedan.size) { quedan.delete(quedan.keys().next().value); porque = "Esa semana la app ya le pagó a alguien que no está ligado a un nombre de la raya: di quién es esta persona para saber si es el mismo pago."; } }
    }
    if (porque) noContado.push({ ...e, porque }); else cuentan.push(e);
  }
  return { cuentan, noContado };
}
// LO QUE ESA SEMANA YA SE PAGÓ CON LA RAYA DE EXCEL (24 dic). El flujo lo decía y ¿Alcanza?, el inicio de Finanzas y Pagos al personal
// seguían pidiendo la semana completa. Es la misma lista (`entregasDeLaRaya`): lo ya pagado en la app no se resta dos veces.
//   total      lo ganado que se pagó (con lo que abonó a su préstamo, que no se le entregó pero ya se le tomó en cuenta)
//   por        de quien se sabe quién es: identificador → { ganado, abono, pagos, toco, trabajos }; `pagos` con la forma de un pago de la app
//              (saldoDe). `toco`: lo de los días que SÓLO están en la raya, uno por uno en `trabajos` (los que ya registró la app los trae ella)
//   pagadosEnLaApp   de quien esa semana ya tiene su pago en la app: sólo `toco` y `trabajos` (los días que nada más trae la hoja) y `abono`
//   fechas     los días que la raya trae: ésos no están sin registrar
//   sinDecir   de quien nadie ha dicho quién es (`abonoSinDecir`: lo que de eso abonó; `sinLigar`: cómo se llaman ahí y cuánto)      cuadrillas   lo de las cuadrillas      personas, documentos   para decirlo
// Una raya a caballo entre dos semanas es de la semana donde cae su día de en medio: de una sola.
export function pagadoConLaRaya(data, { desde, hasta }) {
  const por = new Map(), pagadosEnLaApp = new Map(), documentos = new Set(), fechas = new Set(), deQuien = new Map(); let total = 0, sinDecir = 0, abonoSinDecir = 0, cuadrillas = 0, personas = 0; const dispersadoSinDecir = [], sinLigar = [];
  const deEn = (x) => { const d = x.semana?.desde || x.fecha, h = x.semana?.hasta || x.fecha; if (!d || !h) return false; const m = sumarDias(d, Math.floor((Date.parse(h) - Date.parse(d)) / 1728e5)); return desde <= m && m <= hasta; };
  const suyas = (data.costoRaya?.entregas || []).filter(x => x.clase === "nomina" && deEn(x));
  const { cuentan, noContado } = suyas.length ? entregasDeLaRaya(suyas, data.eventos || []) : { cuentan: [], noContado: [] }, renglon = (e) => `${e.documento}|${e.hoja}|${e.renglon}`;
  for (const e of cuentan) {
    const ganado = sumarDinero(e.efectivo, e.transferencia); if (!(ganado > 0)) continue;
    total = sumarDinero(total, ganado); if (e.documento) documentos.add(e.documento);
    if (e.cuadrilla) { cuadrillas = sumarDinero(cuadrillas, ganado); continue; }
    personas++; if (!e.trabajadorId) { sinDecir = sumarDinero(sinDecir, ganado); abonoSinDecir = sumarDinero(abonoSinDecir, Math.min(ganado, e.abono || 0)); sinLigar.push({ nombre: e.nombre, ganado }); if (e.transferencia > 0) dispersadoSinDecir.push({ nombre: e.nombre, transferencia: e.transferencia }); continue; }
    const u = por.get(e.trabajadorId) || { ganado: 0, abono: 0, pagos: [], toco: 0, trabajos: [] }, pago = (medio, monto) => { if (monto > 0) u.pagos.push({ id: `${e.id}:${medio}`, fecha: e.fecha, deRaya: true, datos: { monto, medio, documento: e.documento } }); };
    u.ganado = sumarDinero(u.ganado, ganado); u.abono = sumarDinero(u.abono, e.abono); pago("efectivo", Math.max(0, sumarDinero(e.efectivo, -e.abono))); pago("transferencia", e.transferencia); por.set(e.trabajadorId, u); deQuien.set(renglon(e), u);
  }
  // A quien esa semana se le pagó en la app, de la hoja sólo se toman los días que la app no tiene: el dinero ya está allá.
  for (const e of noContado) if (e.trabajadorId && !por.has(e.trabajadorId)) { const u = pagadosEnLaApp.get(e.trabajadorId) || { toco: 0, trabajos: [], abono: 0 }; u.abono = sumarDinero(u.abono, e.abono || 0); pagadosEnLaApp.set(e.trabajadorId, u); deQuien.set(renglon(e), u); }
  if (suyas.length) for (const a of data.costoRaya.actividades || []) { const r = a._deRaya; if (!r || !deEn({ semana: r.semana, fecha: a.fecha })) continue; if (!r.sinDias) fechas.add(a.fecha);
    const u = deQuien.get(renglon(r)); if (u) { u.toco = sumarDinero(u.toco, a.costoMO); u.trabajos.push({ fecha: a.fecha, que: a.tipo, monto: a.costoMO, ...(r.sinDias ? { sinDias: true } : {}) }); } }
  return { total, por, pagadosEnLaApp, sinDecir, sinLigar, abonoSinDecir, dispersadoSinDecir, cuadrillas, personas, fechas, documentos: [...documentos] };
}

// Cómo se le pagó a cada quien esa semana, en la app o con la raya de Excel, para proponer la transferencia de la siguiente en «Pagar a todos»
// (25 dic: sólo se veía lo de la app, y la primera semana que se iba a pagar ahí salía toda en efectivo). La raya no repite a quien ya tiene
// su pago en la app. `sinDecir`: a quién se le dispersó ahí y nadie ha dicho quién es: se dice su nombre, no se le adivina a nadie.
export function comoSePago(data, { desde, hasta }) {
  const r = pagadoConLaRaya(data, { desde, hasta });
  return { pagos: [...vigentes(data.eventos || []).filter(e => e.tipo === "pago_personal" && e.datos.desde === desde), ...[...r.por].flatMap(([id, u]) => u.pagos.map(p => ({ ...p, datos: { ...p.datos, a: { id } } })))], sinDecir: r.dispersadoSinDecir };
}

//   ingresos, egresos   los capturados (los de la caja de la raya y la báscula NO: ésos entran por su lado)
//   eventos             todos (pagos al personal, de prestaciones, de bajas y de bonos; entregas de préstamos; abonos)
//   prestamos           los de la tabla de antes (los que nacen de eventos ya vienen por su entrega y se ignoran aquí)
//   cajachica           el fondo que entra y los traspasos NO son dinero del rancho que se movió (sólo cambió de bolsa). Una
//                       salida se cuenta UNA vez: por su gasto ligado, por el pago o préstamo al que está ligada, o aquí
//   raya                `costoRaya.entregas`: lo que se le entregó a cada quien esa semana
//   cajaRaya            lo de `cajaDeLaRaya` (src/cajaRaya.js);  bodega: lo de `dineroConLaBodega` (src/bodegaYRancho.js)
export function dineroQueSeMovio({ ingresos = [], egresos = [], compras = [], entradas_inv = [], creditos = [], eventos = [], prestamos = [], cajachica = [], envios = [], raya = [], cajaRaya = null, bodega = null, nombreDe = () => "", fichas = null, hoy = "" } = {}) {
  const movs = [];
  const pon = (lado, clase, fecha, monto, x) => { if (n(monto) > 0) movs.push({ lado, clase, grupo: CLASES_DE_DINERO[clase]?.grupo || "", fecha: fecha || hoy || "", monto: n(monto), concepto: "", quien: "", medio: "", ...x }); };
  // Una venta cobrada en especie, o a cuenta de una deuda que se tenía con ese cliente, es venta pero NO es dinero que entra.
  let sinDinero = 0;
  for (const g of delRancho(ingresos)) {
    if (COBROS_SIN_DINERO.includes(g.metodo)) { sinDinero = sumarDinero(sinDinero, n(g.monto)); continue; }
    pon("entra", "ventas", g.fecha, g.monto, { id: g.id, ref: { sec: "ingresos", id: g.id }, concepto: g.concepto || "Ingreso", quien: g.cliente || "", medio: g.metodo || "", parcelaId: g.parcelaId || null, uuid: g.uuid });
  }
  // Lo que se compró fiado no salió ese día: sale con cada abono a su deuda (abajo). Se junta aparte para decir cuánto fue.
  const conDeuda = fiadosConDeuda(egresos, creditos), fiados = [];
  for (const e of delRancho(egresos)) if (conDeuda.has(e.id)) fiados.push({ id: e.id, fecha: e.fecha || hoy || "", monto: n(e.monto), concepto: e.concepto || "Gasto", quien: e.proveedor || "" });
    else if (!esConsumoDeAlmacen(e)) pon("sale", esCompraDeAlmacen(e) ? "almacen" : "gastos", e.fecha, e.monto, { id: e.id, ref: { sec: "egresos", id: e.id }, concepto: e.concepto || "Gasto", quien: e.proveedor || "", medio: e.metodo || (e.cajachicaId ? "efectivo" : ""), parcelaId: e.parcelaId || null, uuid: e.uuid });
  // La compra del personal sale completa el día que se hizo. Lo que de ella entra al almacén NO sale otra vez.
  for (const c of compras) if (c.estado === "aprobada") pon("sale", "compras", c.fecha, c.monto, { id: c.id, ref: { sec: "compras", id: c.id }, concepto: c.descripcion || "Compra del personal", quien: nombreDe(c.trabajadorId) || c.proveedor || "", parcelaId: c.parcelaId || null });
  for (const e of entradas_inv) pon("sale", "almacen", e.fecha, costoAFinanzas(e), { id: e.id, ref: { sec: "entradas_inv", id: e.id }, concepto: `Entrada al almacén: ${e.nombre || nombreDe(e.insumoId) || "insumo"}`, quien: e.proveedor || "", parcelaId: e.parcelaId || null });
  for (const cr of vivos(creditos)) {
    const deQuien = nombreDe(cr.proveedorId) || cr.acreedor || cr.proveedor || "";
    if (recibioDinero(cr)) pon("entra", "creditos", cr.fecha, cr.monto, { id: cr.id, ref: { sec: "creditos", id: cr.id }, concepto: cr.concepto || "Crédito recibido", quien: deQuien });
    // Un abono sin tipo es de dinero. El que se pagó en especie o con cosecha no es dinero que sale. Y el cancelado no cuenta.
    for (const ab of vivos(cr.abonos || [])) if ((ab.tipo || "dinero") === "dinero") pon("sale", "abonos_creditos", ab.fecha, ab.monto, { id: ab.id || `${cr.id}:${ab.fecha}`, ref: { sec: "creditos", id: cr.id }, concepto: ab.nota || "Abono a un crédito", quien: deQuien });
  }
  const periodo = (d) => (d?.desde ? ` ${periodoCorto(d.desde, d.hasta)}` : "");
  for (const e of vigentes(eventos)) {
    const d = e.datos || {}, base = { id: e.id, ref: { evento: e.id, tipo: e.tipo }, medio: d.medio || "" };
    if (e.tipo === "pago_personal") pon("sale", "pagos_personal", e.fecha, d.monto, { ...base, concepto: `Pago${periodo(d)}`, quien: d.a?.nombre || nombreDe(d.a?.id) });
    else if (e.tipo === "pago_prestacion") { if (d.medio !== MEDIO_DESCUENTO) pon("sale", "pagos_prestaciones", e.fecha, d.monto, { ...base, concepto: `Prestación: ${String(d.concepto || "").replace(/_/g, " ")}${d.periodo ? ` ${d.periodo}` : ""}`, quien: d.nombre || nombreDe(d.personaId) }); }
    else if (e.tipo === "pago_baja") pon("sale", "pagos_bajas", e.fecha, d.monto, { ...base, concepto: "Pago por su baja", quien: d.nombre || nombreDe(d.personaId) });
    else if (e.tipo === "pago_bono") pon("sale", "pagos_bonos", e.fecha, d.monto, { ...base, concepto: "Pago de un bono", quien: d.nombre || nombreDe(d.personaId) });
    else if (e.tipo === "socio_pago") pon("sale", "pagos_socios", e.fecha, d.monto, { ...base, concepto: "Sueldo de socio", quien: d.nombre || "" });
    else if (e.tipo === "prestamo_entrega") pon("sale", "prestamos_entregados", e.fecha, d.monto, { ...base, concepto: "Préstamo entregado", quien: nombreDe(d.trabajadorId) || d.recibe || "" });
    // Un abono que sale de lo que ganó en la semana no es dinero que entra: ya se le entregó de menos. Sólo el abono aparte.
    else if (e.tipo === "abono_prestamo" && !d.semana) pon("entra", "abonos_prestamos", e.fecha, d.monto, { ...base, concepto: "Abono a su préstamo", quien: nombreDe(d.trabajadorId) });
  }
  for (const p of vivos(prestamos)) if (!p._deEventos) pon("sale", "prestamos_entregados", p.fecha, p.monto, { id: p.id, ref: { sec: "prestamos", id: p.id }, concepto: "Préstamo entregado", quien: p.nombre || nombreDe(p.trabajadorId) });
  for (const c of salidasDeCajaAlFlujo(cajachica, { egresos, eventos })) { const m = cajachica.find(x => x.id === c.id); pon("sale", c.clase, c.fecha, c.monto, { id: c.id, ref: { sec: "cajachica", id: c.id }, concepto: m?.concepto || "Salida de caja chica", medio: "efectivo" }); }
  // LA RAYA. De lo que ganó se le quitó su abono: salió lo demás. Si abonó más de lo que ganó, la diferencia entró. Un
  // «abono» en negativo es dinero que se le prestó junto con su pago.
  const { cuentan, noContado } = entregasDeLaRaya(raya, eventos);
  for (const e of cuentan) {
    const sem = e.semana?.hasta || e.fecha, base = { quien: nombreEnLaRaya(e.nombre, e.trabajadorId ? nombreDe(e.trabajadorId) : "", fichas), medio: "efectivo", deRaya: true, semana: e.semana }, x = (k, concepto, mas = {}) => ({ ...base, id: `${e.id}:${k}`, ref: { raya: e.id }, junta: `raya:${sem}:${k}`, concepto: `${concepto}${periodo(e.semana)}`, ...mas });
    if (e.clase === "prestamo") { pon("sale", "prestamos_entregados", e.fecha, sumarDinero(e.efectivo, e.transferencia), x("prestamo", "Préstamo dado en la raya")); continue; }
    if (e.clase === "aguinaldo") { pon("sale", "pagos_prestaciones", e.fecha, e.efectivo, x("aguinaldo", "Aguinaldo, en efectivo")); pon("sale", "pagos_prestaciones", e.fecha, e.transferencia, x("aguinaldo-t", "Aguinaldo, por transferencia", { medio: "transferencia" })); continue; }
    if (e.clase === "debia") { pon("sale", "deudas_personal", e.fecha, e.efectivo, x("debia", "Se le pagó lo que se le debía")); pon("sale", "deudas_personal", e.fecha, e.transferencia, x("debia-t", "Se le pagó lo que se le debía", { medio: "transferencia" })); continue; }
    const neto = sumarDinero(e.efectivo, -e.abono);
    if (neto > 0) pon("sale", "nomina_raya", e.fecha, neto, x("efectivo", "Raya, en efectivo", e.abono > 0 ? { nota: `ganó ${fmt(e.efectivo)} y abonó ${fmt(e.abono)} a su préstamo` } : {}));
    else if (neto < 0) pon("entra", "abonos_prestamos", e.fecha, -neto, x("abono", "Abonó a su préstamo más de lo que le tocaba en efectivo"));
    if (e.transferencia > 0) pon("sale", e.estimado ? "nomina_estimada" : "nomina_transferencia", e.fecha, e.transferencia, x(e.estimado ? "estimada" : "transferencia", e.estimado ? "Raya, por transferencia (estimada)" : "Raya, por transferencia", { medio: "transferencia", ...(e.estimado ? { estimado: true } : {}) }));
    if (e.prestado > 0) pon("sale", "prestamos_entregados", e.fecha, e.prestado, x("prestado", "Préstamo dado en la raya"));
  }
  const deCaja = (g) => ({ id: `caja-raya:${g.llave}`, ref: { cajaRaya: g.llave }, concepto: g.concepto, medio: "efectivo", deRaya: true });
  for (const g of gastosDeOtrasPantallas({ cajaRaya, envios, egresos, cajachica }).cuentan) pon("sale", g.de === "envio" ? "fletes_envio" : "caja_raya", g.fecha, g.monto, { id: g.id, ref: { de: g.de, id: g.id }, concepto: g.concepto, parcelaId: g.parcelaId, ...(g.de === "caja_raya" ? { medio: "efectivo", deRaya: true } : {}) });
  // Un préstamo (o un abono) que salió de esa caja y que además se capturó en Préstamos es el mismo: el mismo importe, a siete días
  // o menos, cuenta una vez y manda lo capturado.
  const enPrestamos = (tipo) => { const l = vigentes(eventos).filter(e => e.tipo === tipo && !e.datos?.semana), usados = new Set();
    return (g) => { const m = l.find(e => !usados.has(e.id) && igual(e.datos?.monto, g.monto) && cerca(e.fecha, g.fecha, 7)); if (m) { usados.add(m.id); noContado.push({ ...g, nombre: g.concepto, porque: "Ya está capturado en Préstamos." }); } return !!m; }; };
  const yaPrestado = enPrestamos("prestamo_entrega"), yaAbonado = enPrestamos("abono_prestamo");
  for (const g of cajaRaya?.prestado || []) if (!yaPrestado(g)) pon("sale", "prestamos_entregados", g.fecha, g.monto, deCaja(g));
  for (const g of cajaRaya?.abonos || []) if (!yaAbonado(g)) pon("entra", "abonos_prestamos", g.fecha, g.monto, deCaja(g));
  for (const g of cajaRaya?.otras || []) pon("entra", g.dicho === "venta" ? "ventas_caja_raya" : "caja_raya_entro", g.fecha, g.monto, deCaja(g));
  // LA BODEGA: lo que le entregó al rancho y lo que el rancho le prestó.
  for (const b of bodega?.entrego || []) pon("entra", "de_la_bodega", b.fecha, b.monto, { id: b.id, ref: { bodega: b.id }, concepto: b.de === "app" ? b.dice || "Dinero de la bodega" : "La bodega le abonó al rancho (de su libro)", quien: "Bodega", medio: b.porTransferencia >= b.monto - 0.004 ? "transferencia" : b.porTransferencia > 0 ? "" : "efectivo", enBanco: n(b.porTransferencia) });
  for (const b of bodega?.presto || []) pon("sale", "a_la_bodega", b.fecha, b.monto, { id: b.id, ref: { bodega: b.id }, concepto: b.de === "app" ? b.dice || "Pagado a nombre de la bodega" : "El rancho le prestó a la bodega (de su libro)", quien: "Bodega" });
  return { movs: movs.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.id).localeCompare(String(b.id))), ventasSinDinero: sinDinero, fiados, noContado };
}

// De los datos ya normalizados de la app, lo que esta lista necesita (y cómo se llama cada quien).
export function datosDelDinero(data = {}, hoy = "") {
  const nombres = new Map(["proveedores", "cuadrillas", "agronomos", "encargados", "trabajadores", "inventario"].flatMap(k => (data[k] || []).map(x => [x.id, x.nombre])));
  return { ingresos: data.ingresos || [], egresos: data.egresos || [], compras: data.compras || [], entradas_inv: data.entradas_inv || [], creditos: data.creditos || [], eventos: data.eventos || [], prestamos: data.prestamos || [], cajachica: data.cajachica || [], envios: data.envios_bodega || [],
    raya: data.costoRaya?.entregas || [], cajaRaya: data.cajaRaya || null, bodega: data.conLaBodega || null, nombreDe: (id) => nombres.get(id) || "", fichas: nombresDeFichas([...(data.encargados || []), ...(data.trabajadores || [])]), hoy };
}

// Lo que entró y salió de dinero, mes por mes. Es `dineroQueSeMovio` sumado: Finanzas, Movimientos y el banco dicen lo mismo.
export function flujoDeEfectivo(datos = {}, { desde = "", hasta = "" } = {}) {
  const { movs, ventasSinDinero, fiados, noContado } = dineroQueSeMovio(datos), meses = new Map(), dentro = (f) => (!desde || f >= desde) && (!hasta || f <= hasta);
  for (const m of movs) {
    const k = String(m.fecha || "").slice(0, 7); if (!k || (desde && m.fecha < desde) || (hasta && m.fecha > hasta)) continue;
    if (!meses.has(k)) meses.set(k, { mes: k, ingresos: 0, egresos: 0, detalle: {}, lados: {} });
    const x = meses.get(k), lado = m.lado === "entra" ? "ingresos" : "egresos";
    x[lado] = sumarDinero(x[lado], m.monto); x.detalle[m.clase] = sumarDinero(x.detalle[m.clase] || 0, m.monto); x.lados[m.clase] = lado;
  }
  const lista = [...meses.values()].sort((a, b) => a.mes.localeCompare(b.mes)), S = (k) => sumarDinero(lista.map(m => m[k]));
  let acumulado = 0; const detalle = {}, lados = {};
  for (const m of lista) { m.neto = sumarDinero(m.ingresos, -m.egresos); acumulado = sumarDinero(acumulado, m.neto); m.acumulado = acumulado; for (const [k, v] of Object.entries(m.detalle)) { detalle[k] = sumarDinero(detalle[k] || 0, v); lados[k] = m.lados[k]; } }
  return { meses: lista, ingresos: S("ingresos"), egresos: S("egresos"), neto: acumulado, detalle, lados, ventasSinDinero, fiado: sumarDinero(fiados.filter(x => dentro(x.fecha)).map(x => x.monto)), noContado };
}
