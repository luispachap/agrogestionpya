// ════════════════════════════════════════════════════════════════════════
//  RESULTADO, INVENTARIO Y FLUJO — tres preguntas distintas
//
//    RESULTADO   ¿se ganó o se perdió? Los costos cuentan cuando se CAUSAN:
//                la mano de obra el día que se trabajó; el insumo el día que
//                se CONSUMIÓ (no el día que se compró); la maquinaria por lo
//                que de verdad costó, una sola vez.
//    INVENTARIO  ¿qué hay en el almacén y cuánto vale? Comprar no es gastar:
//                es cambiar dinero por mercancía. Lo que se compró y no se ha
//                usado está aquí, no en los costos.
//    FLUJO       ¿qué dinero entró y salió? Cuenta cuando se PAGA: la compra
//                el día que se hizo, la gente el día que se le entregó.
//
//  Reglas que evitan contar dos veces:
//   · Insumos: al resultado entra lo consumido (`costoInsumos` de las
//     actividades, que ya incluye lo que salió del almacén a una parcela),
//     el uso general del rancho, las mermas, y los AJUSTES DE VALUACIÓN
//     (lo que cambió después, aparte y con su causa). Las compras NO.
//   · Maquinaria: la cuota por hora que ya traen las actividades (costo
//     APLICADO) más lo que entra por la fuente de vehículos, que para una
//     máquina con cuota es sólo la DIFERENCIA contra su costo real, y para
//     las demás su costo real completo. Nunca cuota + real.
//     Por eso aquí NO se suman aparte el operador, el diésel ni el taller de
//     un vehículo: ya vienen dentro de esa fuente.
//   · Compras del personal: lo que es mercancía es inventario; sólo lo que no
//     lo es (un flete) es gasto, y mientras no esté valuada no es ninguno.
//   · Personal: lo otorgado/causado es costo; pagar nunca lo es.
//
//  Todas las pantallas leen de aquí. Qué se vendió, qué se gastó y qué dinero cambió de mano sale de UNA lista:
//  src/dineroMovido.js (23 dic). El flujo (`flujoDeEfectivo`) es esa lista, sumada por mes.
// ════════════════════════════════════════════════════════════════════════
import { sumarDinero, vivos, delRancho } from "./calculos.js";
import { costoAFinanzas } from "./almacen.js";
import { deDondeEs, NOMBRE_DE_INGRESO } from "./dineroMovido.js";
import { ivaApartado } from "./ivaDeFacturas.js";

const S = (l) => sumarDinero(l);
const n = (x) => Number(x) || 0;
// UN GASTO DE «INSUMOS» NO ES SIEMPRE UNA COMPRA PARA EL ALMACÉN. Puede ser cuatro cosas, y cada una se cuenta distinto:
//   inventario   entró al almacén: no es gasto todavía, se vuelve costo cuando se consume
//   produccion   se usó directo en producción (nunca pasó por el almacén): es costo ya
//   general      se usó en el rancho en general: gasto general
//   otro         no era un insumo: gasto, como cualquier otro
// Y si nadie lo ha dicho, está POR CLASIFICAR: no se supone que entró al almacén. No se cuenta como gasto ni como
// inventario hasta que una persona lo diga (el dinero sí salió: en el flujo va completo).
export const DESTINOS_DE_INSUMO = { inventario: "Entró al almacén (se cuenta cuando se use)", produccion: "Se usó directo en producción", general: "Uso general del rancho", otro: "No es un insumo: es otro gasto" };
export function claseDeInsumo(e) {
  if (!e || e.categoria !== "insumos") return null;
  if (e.vehiculoId) return "vehiculo";                       // va en la cuenta de ese vehículo
  if (DESTINOS_DE_INSUMO[e.destinoInsumo]) return e.destinoInsumo;
  if (e.parcelaId || e.cultivo) return "produccion";         // se dijo para qué parcela o para qué cultivo fue
  if (e.solicitudId || e.entradaInvId) return "inventario";  // nació junto con su entrada al almacén
  return "por_clasificar";
}
export const esCompraDeAlmacen = (e) => claseDeInsumo(e) === "inventario";
// ¿UN GASTO CAPTURADO YA ES COSTO DE LA PARCELA O EL CULTIVO QUE DICE? Lo que entró al almacén cuenta cuando se usa; lo que nadie ha
// dicho qué fue, todavía no; y lo de una máquina va en la cuenta de esa máquina. Lo preguntan igual el cierre, los ciclos, la ficha
// de la parcela y la del mapa (24 dic: cada uno lo decidía por su lado).
export const yaEsCosto = (e) => !!e && !e.vehiculoId && !["inventario", "por_clasificar"].includes(claseDeInsumo(e));
// LO DE UN PAPEL QUE ENTRÓ AL ALMACÉN. Todo: es compra para el almacén y cuenta cuando se use. Una parte: falta decir qué fue lo demás. En los dos casos deja de ser un gasto de otra cosa (la
// factura pudo decir «transporte»): si no, contaría al comprarlo y otra vez al usarlo. Lo que ya dijo alguien no se toca. Devuelve el gasto como queda, o null si no cambia.
export function alCargarAlAlmacen(e, { todo = false, quien = "", cuando = "" } = {}) {
  if (!e || e.destinoInsumo || e.vehiculoId || (!todo && e.categoria === "insumos")) return null;
  return { ...e, categoria: "insumos", ...(todo ? { destinoInsumo: "inventario", clasificadoPor: quien, clasificadoEn: cuando, clasificadoAl: "cargar al almacén desde el buzón de papeles" } : {}) };
}
// USAR LO QUE YA ESTABA EN EL ALMACÉN NO ES DINERO QUE SALE. Al registrar una aplicación (o completar una tarea de
// aplicación) con un producto del inventario, la app carga su costo a la parcela con un gasto de «insumos». Ese gasto es
// COSTO (va al resultado), pero el dinero salió cuando se compró el producto: contarlo otra vez en el flujo hacía que
// cada bulto saliera dos veces, una al comprarlo y otra al aplicarlo.
export const esConsumoDeAlmacen = (e) => !!e && e.categoria === "insumos" && !!(e.deInventario || e.aplicacionId || e.indicacionId);
// LA MISMA COMPRA NO SALE DOS VECES DEL FLUJO. Una entrada con costo capturada en Inventario cuenta, ella sola, como
// dinero que salió. Si esa compra además está como gasto de insumos (pagada de la caja chica o capturada en Finanzas),
// el mismo dinero salía dos veces y «lo comprado para el almacén» se inflaba. No se adivina: se PROPONE el gasto que
// coincide (mismo importe, a tres días o menos, que no sea ya de otra entrada) y una persona dice «es la misma».
// Dos compras distintas del mismo importe también coinciden: por eso no se liga solo.
const diasDe = (a, b) => Math.abs((new Date(`${a}T12:00:00Z`) - new Date(`${b}T12:00:00Z`)) / 86400000);
export function gastosDeLaMismaCompra(entrada, { egresos = [], entradas_inv = [] } = {}) {
  const m = costoAFinanzas(entrada); if (!(m > 0) || !entrada?.fecha) return [];
  const tomados = new Set(entradas_inv.filter(x => x && x.egresoId && x.id !== entrada.id).map(x => x.egresoId));
  return vivos(egresos).filter(e => ["inventario", "por_clasificar"].includes(claseDeInsumo(e)) && !e.solicitudId && !e.entradaInvId && !tomados.has(e.id)
    && [n(e.monto), n(e.monto) - n(e.iva)].some(x => Math.abs(x - m) < 0.005) && e.fecha && diasDe(e.fecha, entrada.fecha) <= 3);   // el almacenista pudo anotar el precio sin IVA
}
// Decir «es la misma»: la entrada deja de contar como dinero aparte (cuenta el gasto) y el gasto queda como compra de
// almacén, apuntándose uno al otro. Devuelve los dos registros como hay que guardarlos; no toca existencias ni costos.
export function ligarEntradaAGasto(entrada, egreso, quien = {}, fecha = "") {
  if (!entrada?.id || !egreso?.id) return { ok: false, dice: "Falta la entrada o el gasto." };
  if (entrada.yaEsEgreso) return { ok: false, dice: "Esa entrada ya está ligada a un gasto." };
  const por = { id: quien.id || "", nombre: quien.nombre || "", fecha };
  return { ok: true, entrada: { ...entrada, yaEsEgreso: true, egresoId: egreso.id, ligadoPor: por },
    egreso: { ...egreso, destinoInsumo: "inventario", entradaInvId: entrada.id } };
}
// Las entradas que todavía tienen un gasto con el que podrían ser la misma compra (para avisar donde se lee el dinero).
export const comprasQuizaDobles = ({ egresos = [], entradas_inv = [] } = {}) => entradas_inv.filter(e => gastosDeLaMismaCompra(e, { egresos, entradas_inv }).length > 0);
export const insumosPorClasificar = (egresos = []) => delRancho(egresos).filter(e => claseDeInsumo(e) === "por_clasificar");

// DE DÓNDE SALE LA MANO DE OBRA (Luis, 23 dic: la nómina no se veía en los estados financieros: venía revuelta en un solo
// renglón, sin su nombre). Los renglones suman exacto la línea. De la raya, lo que fue por transferencia va aparte, y lo que
// de eso es estimado (`dispersion_de_raya`) se dice.
export const NOMBRE_DE_MANO_DE_OBRA = { raya: "Nómina de la raya, en efectivo", raya_transferencia: "Nómina de la raya, por transferencia", raya_estimada: "Nómina de la raya, por transferencia (estimada)", registrada: "Trabajo registrado en la app: asistencia, El día y cuadrillas", tecleada: "Actividades capturadas a mano" };
export function desgloseDeManoDeObra(actividades = []) {
  const de = { raya: [], raya_transferencia: [], raya_estimada: [], registrada: [], tecleada: [] };
  for (const a of actividades) {
    const m = n(a.costoMO), r = a._deRaya; if (!m) continue;
    if (!r) { de[a._deEventos ? "registrada" : "tecleada"].push(m); continue; }
    const semana = n(r.pagoSemana) + n(r.dispersion), t = n(r.dispersion) > 0 && semana > 0 ? Math.round(m * n(r.dispersion) / semana * 100) / 100 : 0;
    if (t) de[r.estimado ? "raya_estimada" : "raya_transferencia"].push(t);
    de.raya.push(sumarDinero(m, -t));
  }
  return Object.entries(de).map(([clave, l]) => ({ clave, nombre: NOMBRE_DE_MANO_DE_OBRA[clave], monto: S(l) })).filter(x => x.monto !== 0);
}

//   actividades   las que cuentan (`actividadesContables`)
//   indirectos    lo de `juntarFuentes`
//   compras       lo de `repartoDeCompras` (compras.js)
//   almacen       { consumoGeneral, ajustesValuacion (parcelas), ajustesGenerales, mermas, valor, sinValor } — ya en dinero
//   ivaRegresado  lo que el SAT devolvió del IVA que no fue costo (ivaDeFacturas.js): no es ingreso
export function resultadoDelRancho({ ingresos = [], egresos = [], entradas_inv = [], actividades = [], indirectos = null, compras = null, almacen = {}, ivaRegresado = [] }) {
  const deFuente = (f) => !indirectos ? 0 : sumarDinero(S((indirectos.partes || []).filter(p => p.fuente === f).map(p => p.monto)), S((indirectos.pendientes || []).filter(p => p.fuente === f).map(p => p.monto)), S((indirectos.noProduccion || []).filter(p => p.fuente === f).map(p => p.monto)));
  const clase = (e) => claseDeInsumo(e), suDueno = (e) => !!(e.parcelaId || e.cultivo);
  const gastos = delRancho(egresos).filter(e => yaEsCosto(e) && !(clase(e) === "produccion" && !e.parcelaId));
  const directos = delRancho(egresos).filter(e => clase(e) === "produccion" && !e.parcelaId), sinClase = insumosPorClasificar(egresos);
  const aplicados = gastos.filter(e => e.parcelaId && esConsumoDeAlmacen(e));
  const produccion = [
    { clave: "mo", nombre: "Nómina y mano de obra en parcelas y bodega", monto: S(actividades.map(a => n(a.costoMO))), desglose: desgloseDeManoDeObra(actividades) },
    // Lo aplicado con producto del almacén también es un insumo consumido: salía revuelto con los «gastos capturados».
    { clave: "insumos", nombre: "Insumos consumidos", monto: sumarDinero(S(actividades.map(a => n(a.costoInsumos))), S(aplicados.map(e => n(e.monto)))), nota: "en actividades y en aplicaciones; cuentan cuando se usan, no cuando se compran" },
    // Un gasto capturado CON parcela (o que dice de qué cultivo es) es costo de producción: antes salía revuelto con los gastos generales.
    { clave: "gastos_parcela", nombre: "Gastos capturados a una parcela o a un cultivo", monto: sumarDinero(S(gastos.filter(e => suDueno(e) && !esConsumoDeAlmacen(e) && e._de !== "semilla").map(e => n(e.monto))), n(compras?.gastoDeParcelas)), nota: "refacciones, servicios, fletes, lo comprado directo: lo que se capturó diciendo para qué parcela o para qué cultivo fue" },
    { clave: "insumos_directos", nombre: "Insumos comprados y usados directo en producción", monto: S(directos.map(e => n(e.monto))), nota: "no pasaron por el almacén y no dicen parcela" },
    { clave: "ajustes_insumos", nombre: "Ajustes de valuación de insumos", monto: n(almacen.ajustesValuacion), nota: "consumos en parcelas cuyo costo se supo o cambió después; el original no se toca. Los de un vehículo van en la cuenta de ese vehículo" },
    { clave: "semilla_apartada", nombre: "Semilla que se apartó de la cosecha", monto: S(gastos.filter(e => e._de === "semilla").map(e => n(e.monto))), nota: "ya no es costo del ciclo que la dio: está en el almacén, y cuesta donde se siembre" },
    { clave: "maq_cuota", nombre: "Maquinaria: aplicado por cuota por hora", monto: S(actividades.map(a => n(a.costoMaq))) },
    { clave: "vehiculos", nombre: "Maquinaria y vehículos: costo real fuera de la cuota", monto: deFuente("vehiculos"), nota: "operador, combustible, mantenimiento y depreciación; de las máquinas con cuota, sólo la diferencia" },
    { clave: "personal", nombre: "Personal: pagado sin actividad en parcela", monto: deFuente("personal"), nota: "permisos, descansos, esperas, días de encargados" },
    { clave: "prestaciones", nombre: "Prestaciones que se generaron", monto: deFuente("prestaciones"), nota: "aguinaldo, vacaciones y prima; cuentan cuando se ganan" },
    { clave: "bonos", nombre: "Bonos e incentivos otorgados", monto: deFuente("bonos"), nota: "cuentan cuando se otorgan, no cuando se pagan" },
    { clave: "bajas", nombre: "Bajas: prima de antigüedad e indemnizaciones", monto: deFuente("bajas") },
  ];
  const generales = [
    { clave: "socios", nombre: "Sueldos de los socios", monto: deFuente("socios"), nota: "cuentan cada semana, se paguen o no" },
    { clave: "caja_raya", nombre: "Gastos chicos de la caja de la raya", monto: S(gastos.filter(e => !e.parcelaId && e._de === "caja_raya").map(e => n(e.monto))), nota: "lo que se pagó de esa caja y no es la raya: gas, grúas, refacciones, lonches" },
    { clave: "gastos", nombre: "Gastos generales capturados", monto: S(gastos.filter(e => !suDueno(e) && e._de !== "caja_raya").map(e => n(e.monto))), nota: "los que no dicen parcela ni cultivo; sin las compras para el almacén, los insumos por clasificar ni los gastos de vehículos" },
    { clave: "compras", nombre: "Compras del personal que no son mercancía", monto: sumarDinero(n(compras?.gasto), -n(compras?.gastoDeParcelas)), nota: "las que no dicen para qué parcela fueron" },
    { clave: "consumo_general", nombre: "Insumos de uso general del rancho", monto: n(almacen.consumoGeneral) },
    { clave: "ajustes_generales", nombre: "Ajustes de valuación de insumos de uso general", monto: n(almacen.ajustesGenerales) },
    { clave: "mermas", nombre: "Mermas y faltantes del almacén", monto: n(almacen.mermas) },
  ];
  const lineas = [...produccion, ...generales];
  const vendido = delRancho(ingresos), totalIngresos = S(vendido.map(g => n(g.monto))), totalEgresos = S(lineas.map(l => l.monto));
  const lineasIngreso = Object.keys(NOMBRE_DE_INGRESO).map(clave => ({ clave, nombre: NOMBRE_DE_INGRESO[clave], monto: S(vendido.filter(g => deDondeEs(g) === clave).map(g => n(g.monto))) })).filter(l => l.monto !== 0);
  // El inventario: no es gasto. Lo comprado para el almacén que todavía no se usa está aquí.
  const comprado = sumarDinero(S(delRancho(egresos).filter(esCompraDeAlmacen).map(e => n(e.monto))), S(entradas_inv.map(costoAFinanzas)), n(compras?.inventario));
  const inventario = { valor: n(almacen.valor), sinValor: almacen.sinValor || [], comprado, porValuar: n(compras?.porValuar) };
  // Lo que nadie ha dicho qué fue: ni gasto ni inventario todavía. Va aparte, a la vista, para que alguien lo clasifique.
  const porClasificar = { monto: S(sinClase.map(e => n(e.monto))), n: sinClase.length };
  return { ingresos: totalIngresos, lineasIngreso, produccion, generales, lineas, costos: S(produccion.map(l => l.monto)), gastos: S(generales.map(l => l.monto)), egresos: totalEgresos, utilidad: sumarDinero(totalIngresos, -totalEgresos), inventario, porClasificar, iva: ivaApartado(delRancho(egresos), delRancho(ivaRegresado)), ivaEnElCosto: S(delRancho(egresos).filter(e => e.uuid && !e._iva).map(e => n(e.iva))) };
}

export const COBROS_SIN_DINERO = ["especie", "contra deuda"];
// EL FLUJO vive en src/dineroMovido.js (la lista única del dinero que cambió de mano); se deja a la mano desde aquí.
export { flujoDeEfectivo, NOMBRE_DE_FLUJO } from "./dineroMovido.js";
