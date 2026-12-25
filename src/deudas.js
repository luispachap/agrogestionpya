// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  LO QUE SE DEBE (Deudas y Proveedores). Puro: no lee ni escribe nada; devuelve qué se guarda.
//
//  Una deuda nace de dos maneras, y no cuentan igual:
//    dinero   un préstamo o un adelanto: ese día ENTRÓ dinero al rancho (flujo) y no es ingreso.
//    cosas    algo que se compró fiado (material, una refacción, un servicio): ese día es un GASTO y no salió dinero.
//  En las dos, el dinero sale cuando se abona. Pagar con cosecha no saca dinero.
//
//  Por qué está aquí (24 dic). Había dos pantallas capturando deudas y el mismo campo (`formaPago: "dinero"`) quería decir
//  cosas distintas: en Deudas, que lo DIERON en dinero; en Proveedores, que se va a PAGAR con dinero. El flujo leía lo primero,
//  así que un fertilizante fiado capturado en Proveedores salía como dinero que entró. Y lo fiado no tenía cómo decirse en un
//  gasto: el dinero «salía» el día de la compra y otra vez al abonar. Ahora:
//    `recibido`    qué dieron: "dinero" | "cosas"
//    `formaPago`   cómo se va a pagar: "dinero" | "cosecha"
//    un gasto con `metodo: "credito"` y `creditoId` es fiado: cuenta como gasto y no como dinero que salió. Su deuda
//    lleva `egresoId`. Nacen juntos y se cancelan juntos.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { idsDeSalida } from "./salidas.js";
import { sha256Hex } from "./archivos.js";
import { fmt, sumarDinero, vivos, estaCancelado, marcarCancelado, saldoCredito, nombreDelProveedor, fichaDeProveedor, unico } from "./calculos.js";

const llano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
// Un nombre escrito de otro modo (mayúsculas, acentos, espacios) es la misma persona.
export const mismaPersona = (a, b) => !!llano(a) && llano(a) === llano(b);
// Y puede tener dos nombres: a la ficha se lo completan y la báscula, o la hoja del cliente, siguen diciendo el de antes. El nombre con
// que se capturó una deuda y el que hoy tiene su ficha son la misma persona, salvo que otra ficha se llame así.
export function conSuNombre(creditos = [], proveedores = []) {
  const fichas = new Map(proveedores.map(p => [p.id, llano(p.nombre)])), hoyHay = new Set(fichas.values()), de = new Map();
  for (const c of creditos) { const hoy = fichas.get(c.proveedorId), antes = llano(c.proveedor); if (hoy && antes && hoy !== antes && !hoyHay.has(antes)) de.set(antes, hoy); }
  return (nombre) => de.get(llano(nombre)) || llano(nombre);
}
const limpio = (t) => String(t ?? "").trim().replace(/\s+/g, " ");
const esDia = (f) => /^\d{4}-\d{2}-\d{2}$/.test(String(f || "")) && !Number.isNaN(Date.parse(`${f}T12:00:00Z`));
const cerca = (a, b, dias) => esDia(a) && esDia(b) && Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) <= dias * 864e5;
const igual = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.005;
const autor = (q) => (q?.id ? { registradoPor: { rol: q.rol || "", id: q.id, nombre: q.nombre || "", ...(q.porCuenta ? { porCuenta: q.porCuenta } : {}) } } : {});

export const QUE_DIERON = { dinero: { nombre: "Dinero", dice: "Un préstamo o un adelanto: ese día entró al rancho" }, cosas: { nombre: "Algo fiado", dice: "Material, una refacción, un servicio: es gasto, y se paga después" } };
export const COMO_SE_PAGA = { dinero: { nombre: "Con dinero", dice: "En efectivo o transferencia" }, cosecha: { nombre: "Con cosecha", dice: "Se le va bajando lo que se le entrega" } };
// Lo que se compró fiado, ¿para qué fue? De eso depende a dónde se carga (las mismas clases de `resultado.js`).
export const PARA_QUE_FUE = {
  produccion: { nombre: "Se usó en el cultivo (material, semilla, un servicio)", gasto: { categoria: "insumos", destinoInsumo: "produccion" } },
  almacen: { nombre: "Entró al almacén (cuenta cuando se use)", gasto: { categoria: "insumos", destinoInsumo: "inventario" } },
  maquina: { nombre: "Fue para una máquina o vehículo", gasto: { categoria: "refacciones" } },
  general: { nombre: "Gasto general del rancho", gasto: { categoria: "otro" } },
  capturado: { nombre: "Ya está capturado como gasto", gasto: null },
};

// ¿Ese día entró dinero? Lo de antes de preguntar «qué dieron» se lee por la pantalla de donde salió: la de Proveedores deja
// `cosechaComprometida` (aunque sea vacía), y ahí `formaPago` siempre fue cómo se iba a pagar.
export const recibioDinero = (cr) => !!cr && (cr.recibido ? cr.recibido === "dinero" : cr.formaPago === "dinero" && cr.cosechaComprometida === undefined);
// ¿Le falta su fecha de vencimiento? La que se paga con cosecha no tiene una: se va bajando con cada entrega.
export const leFaltaVencimiento = (cr) => !!cr && !cr.vencimiento && cr.formaPago !== "cosecha";
// ¿Ese gasto se quedó a deber? (también el dicho al asistente: «se compró fiado»).
export const esFiado = (e) => !!e && (e.metodo === "credito" || e.pagadoCon === "credito");
// Los gastos que NO son dinero que salió: los fiados que tienen su deuda viva (ahí saldrá, al abonar). Uno fiado sin deuda se
// queda en el flujo como cualquier gasto: si no, desaparecería de las dos partes.
export function fiadosConDeuda(egresos = [], creditos = []) {
  const deudas = new Set(vivos(creditos).map(c => c.id));
  return new Set(vivos(egresos).filter(e => esFiado(e) && e.creditoId && deudas.has(e.creditoId)).map(e => e.id));
}
// ¿LA OTRA MITAD YA ESTABA CAPTURADA? Alguien pudo capturar el gasto (como pagado) y ahora se captura su deuda, o al revés. Contarla
// otra vez cobra dos veces lo mismo: se busca antes de guardar, por la misma cantidad a tres días o menos, y se pregunta. Lo que
// ya tiene su otra mitad, lo que salió de la caja chica y lo que dieron en dinero no son candidatos. (Uno cuya deuda se canceló y se quedó
// solo, sí: `libre`.)
export const libre = (e, creditos) => { const suya = e.creditoId && creditos.find(c => c.id === e.creditoId); return !e.creditoId || (!!suya && estaCancelado(suya)); };
export function gastoDeEsaDeuda({ monto, fecha, proveedor = "" }, egresos = [], creditos = []) {
  const son = vivos(egresos).filter(e => libre(e, creditos) && !e.cajachicaId && igual(e.monto, monto) && cerca(e.fecha, fecha, 3));
  return son.find(e => mismaPersona(e.proveedor, proveedor)) || son[0] || null;
}
export function deudaDeEseGasto({ proveedor, monto, fecha }, creditos = [], proveedores = []) {
  const quien = conSuNombre(creditos, proveedores), k = quien(proveedor);
  return (k && vivos(creditos).find(c => !c.egresoId && c.recibido !== "dinero" && igual(c.monto, monto) && cerca(c.fecha, fecha, 3) && quien(nombreDelProveedor(c, proveedores)) === k)) || null;
}
// ¿LA DEUDA DE ESTA COMPRA YA ESTABA? Por el total (lo más común: lo que se debe es la nota completa) o, si no, producto por producto. Cada
// deuda, una sola vez: dos productos que costaron igual no son los dos la misma. `gastos`: [{ id, proveedor, fecha, monto }].
export function deudasQueYaEstaban(gastos, creditos = [], proveedores = []) {
  const son = gastos.filter(g => Number(g.monto) > 0); if (!son.length) return { delTotal: null, deCada: {} };
  const delTotal = deudaDeEseGasto({ ...son[0], monto: sumarDinero(son.map(g => Number(g.monto))) }, creditos, proveedores); if (delTotal || son.length === 1) return { delTotal, deCada: {} };
  const deCada = {}, usadas = new Set(); for (const g of son) { const d = deudaDeEseGasto(g, creditos.filter(c => !usadas.has(c.id)), proveedores); if (d) { usadas.add(d.id); deCada[g.id] = d; } }
  return { delTotal: null, deCada };
}
// Lo que se debe, en total y según cómo se paga. A quien se le entregó de más no se le debe menos que nada: eso es `deMas`, falta
// cobrárselo y no le resta a lo que se le debe a otro.
export function loQueSeDebe(creditos = []) {
  const l = vivos(creditos).map(c => ({ saldo: saldoCredito(c).saldo, cosecha: c.formaPago === "cosecha" })), S = (f) => sumarDinero(l.filter(x => x.saldo > 0 && f(x)).map(x => x.saldo));
  return { total: S(() => true), dinero: S(x => !x.cosecha), cosecha: S(x => x.cosecha), deMas: sumarDinero(l.filter(x => x.saldo < 0).map(x => -x.saldo)) };
}
// LO YA ABONADO entre dos fechas: con dinero y con cosecha, que no sale del flujo (25 dic: a quien se le paga con chile salía «no hay ningún pago»).
export function abonadoEn(creditos, { desde = "", hasta = "9999", deQuien = () => true } = {}) {
  const l = vivos(creditos).filter(deQuien).flatMap(c => (c.abonos || []).filter(a => a && !estaCancelado(a) && a.fecha >= desde && a.fecha <= hasta)), con = l.filter(a => (a.tipo || "dinero") !== "dinero"), S = (x) => sumarDinero(x.map(a => Number(a.monto) || 0));
  return { total: S(l), cosecha: S(con), dinero: sumarDinero(S(l), -S(con)), entregas: new Set(con.map(a => a.salidaId || a.id)).size };
}
// Con qué se paga, para donde sólo sale el total: una deuda que se paga con cosecha no es dinero que haya que juntar.
export const conQueSePaga = ({ dinero = 0, cosecha = 0 } = {}) => (!(cosecha > 0) ? "" : dinero > 0 ? `Con dinero ${fmt(dinero)} · con cosecha ${fmt(cosecha)}.` : "Todo se paga con cosecha, no con dinero.");
// Los que se dijeron fiados y no tienen su deuda: falta decir a quién se le debe.
export const fiadosSinDeuda = (egresos = [], creditos = []) => { const con = fiadosConDeuda(egresos, creditos); return vivos(egresos).filter(e => esFiado(e) && !con.has(e.id)); };

const faltaDe = (f, hoy) => {
  if (!limpio(f.concepto)) return "Falta de qué es la deuda.";
  if (!(Number(f.monto) > 0)) return "Falta cuánto es.";
  if (!esDia(f.fecha)) return "Falta qué día fue.";
  if (hoy && f.fecha > hoy) return "Ese día todavía no ha llegado.";
  if (f.vencimiento && (!esDia(f.vencimiento) || f.vencimiento < f.fecha)) return "El vencimiento no puede ser antes de la deuda.";
  return "";
};
// De quién es: la ficha de Proveedores. Un nombre nuevo crea la suya (sin datos inventados); uno que ya existe usa ésa. A quien la
// base no le deja dar de alta proveedores (Finanzas: `conFicha` en falso) la deuda le lleva sólo el nombre: la ficha se quedaría
// sin subir para siempre.
// Una ficha borrada deja su lápida en la base: otra con el mismo identificador no aparecería nunca. `borradas` (`fichasBorradas`) son las
// que alguien quitó del Directorio, y la nueva nace con el que sigue; en todos los teléfonos, el mismo.
export const fichasBorradas = (auditoria = []) => new Set(auditoria.filter(a => a?.accion === "borro" && a.tabla === "proveedores" && a.registroId).map(a => a.registroId));
const idDeFicha = (nuevoId, nombre, borradas) => { let id = nuevoId("pv", llano(nombre)); for (let v = 2; borradas.has(id) && v < 50; v++) id = nuevoId("pv", `${llano(nombre)}|${v}`); return id; };
function fichaDe({ proveedorId, proveedor, tipo }, proveedores, nuevoId, conFicha, creditos = [], borradas = new Set()) {
  const ya = proveedores.find(p => p.id === proveedorId) || fichaDeProveedor(proveedor, proveedores) || fichaDeProveedor(conSuNombre(creditos, proveedores)(proveedor), proveedores); if (ya) return { ficha: ya, nueva: false };
  const nombre = limpio(proveedor); return nombre ? { ficha: { id: conFicha ? idDeFicha(nuevoId, nombre, borradas) : "", nombre, tipo }, nueva: conFicha } : null;
}
// `de`: de qué sale. La deuda de un gasto sale de su gasto y la ficha, de su nombre: la misma compra confirmada en dos teléfonos sin señal
// deja una deuda y una ficha, no dos (24 dic).
const deFabrica = (p, de) => (de ? `${p}-n${sha256Hex(new TextEncoder().encode(de)).slice(0, 12)}` : `${p}${unico()}`);
// Ligar un gasto que ya estaba con una deuda, y soltarlo: `metodoAntes` guarda cómo estaba pagado. Un gasto que lo trae existía por
// su lado; el que no, nació con su deuda. (`recibidoAntes`, lo mismo para una deuda que ya estaba y se le puso su gasto.)
const conSuDeuda = (e, creditoId) => ({ ...e, metodo: "credito", metodoAntes: e.metodo || "", creditoId });
const sinSuDeuda = ({ metodoAntes, ...e }) => ({ ...e, metodo: metodoAntes || "", creditoId: null });
const conSuGasto = (c, egresoId) => ({ ...c, recibidoAntes: c.recibido || "", recibido: "cosas", egresoId });
const sinSuGasto = ({ recibidoAntes, ...c }) => ({ ...c, recibido: recibidoAntes || undefined, egresoId: null });

// UNA DEUDA NUEVA, venga de donde venga (Deudas, Proveedores, la hoja de envíos). Devuelve `ops`: lo que se guarda, en orden.
//   f { id?, concepto, proveedorId|proveedor, monto, fecha, vencimiento, condiciones, recibido, formaPago, cosechaComprometida, parcelaId,
//       paraQue, gastoParcelaId, vehiculoId, cultivo, egresoId, extra }     (de paraQue en adelante, sólo de lo fiado)
export function deudaNueva(f, { proveedores = [], egresos = [], creditos = [], quien = null, hoy = "", conFicha = true, nuevoId = deFabrica, borradas } = {}) {
  const falta = faltaDe(f, hoy); if (falta) return { ok: false, dice: falta };
  if (!QUE_DIERON[f.recibido]) return { ok: false, dice: "Falta decir qué dieron: dinero o algo fiado." };
  const q = fichaDe({ ...f, tipo: f.recibido === "dinero" ? "acreedor" : "proveedor" }, proveedores, nuevoId, conFicha, creditos, borradas); if (!q) return { ok: false, dice: "Falta a quién se le debe." };
  const monto = sumarDinero(Number(f.monto)), id = f.id || nuevoId("cr"), ops = q.nueva ? [{ tipo: "add", sec: "proveedores", item: q.ficha }] : [];
  let egreso = null, ligado = null;
  if (f.recibido === "cosas" && f.paraQue === "capturado") {
    ligado = vivos(egresos).find(e => e.id === f.egresoId); if (!ligado) return { ok: false, dice: "Falta decir cuál es el gasto que ya está capturado." };
    if (!libre(ligado, creditos)) return { ok: false, dice: "Ese gasto ya tiene su deuda." };
    if (ligado.cajachicaId) return { ok: false, dice: "Ese gasto ya se pagó de la caja chica: no se quedó a deber." };
    if (!igual(ligado.monto, monto)) return { ok: false, dice: "Ese gasto y la deuda no son la misma cantidad." };
  } else if (f.recibido === "cosas") {
    const clase = PARA_QUE_FUE[f.paraQue]?.gasto || { categoria: "insumos" }, vehiculoId = (f.paraQue === "maquina" && f.vehiculoId) || null;
    egreso = { id: f.egresoNuevoId || (f.id ? `eg-${f.id}` : nuevoId("eg")), fecha: f.fecha, concepto: limpio(f.concepto), ...clase, monto, proveedor: q.ficha.nombre, metodo: "credito", creditoId: id,
      parcelaId: vehiculoId ? null : f.gastoParcelaId || null, vehiculoId, ...(f.cultivo ? { cultivo: f.cultivo } : {}), ...autor(quien), ...(f.extra || {}) };
  }
  const credito = { id, concepto: limpio(f.concepto), proveedorId: q.ficha.id, proveedor: q.ficha.nombre, monto, fecha: f.fecha, estado: "activo", abonos: [], vencimiento: f.vencimiento || "", condiciones: limpio(f.condiciones),
    recibido: f.recibido, formaPago: f.formaPago === "cosecha" ? "cosecha" : "dinero", ...(f.formaPago === "cosecha" ? { cosechaComprometida: limpio(f.cosechaComprometida), parcelaId: f.parcelaId || "" } : {}),
    ...(egreso || ligado ? { egresoId: (egreso || ligado).id } : {}), ...autor(quien), ...(f.extra || {}) };
  ops.push({ tipo: "add", sec: "creditos", item: credito });
  if (egreso) ops.push({ tipo: "add", sec: "egresos", item: egreso });
  if (ligado) { egreso = conSuDeuda(ligado, id); ops.push({ tipo: "upd", sec: "egresos", item: egreso }); }
  return { ok: true, ops, credito, egreso, ficha: q.ficha };
}

// UN GASTO QUE SE QUEDÓ A DEBER (Finanzas, Registrar compra, Maquinaria): el gasto tal cual, y su deuda. Si la deuda ya estaba
// capturada (`deudaYaCapturada`, la de `deudaDeEseGasto`), el gasto se liga a ella y no nace otra.
export function gastoFiado(egreso, { proveedores = [], creditos = [], quien = null, hoy = "", vencimiento = "", condiciones = "", formaPago = "dinero", conFicha = true, nuevoId = deFabrica, extra = {}, deudaYaCapturada = null, borradas } = {}) {
  const falta = faltaDe({ ...egreso, vencimiento }, hoy); if (falta) return { ok: false, dice: falta };
  if (deudaYaCapturada) {
    const c = deudaYaCapturada; if (estaCancelado(c) || c.egresoId) return { ok: false, dice: "Esa deuda ya no está libre: ya tiene su gasto o se canceló." };
    if (!igual(c.monto, egreso.monto)) return { ok: false, dice: "Ese gasto y la deuda no son la misma cantidad." };
    const eid = egreso.id || nuevoId("eg"), suyo = { ...autor(quien), ...egreso, id: eid, metodo: "credito", creditoId: c.id }, credito = conSuGasto(c, eid);
    return { ok: true, credito, egreso: suyo, ficha: null, ops: [{ tipo: "upd", sec: "creditos", item: credito }, { tipo: "add", sec: "egresos", item: suyo }] };
  }
  const q = fichaDe({ proveedor: egreso.proveedor, tipo: "proveedor" }, proveedores, nuevoId, conFicha, creditos, borradas); if (!q) return { ok: false, dice: "Falta a quién se le debe: escribe el proveedor." };
  const id = egreso.id || nuevoId("eg"), credito = { id: nuevoId("cr", id), concepto: limpio(egreso.concepto), proveedorId: q.ficha.id, proveedor: q.ficha.nombre, monto: sumarDinero(Number(egreso.monto)), fecha: egreso.fecha, estado: "activo", abonos: [], vencimiento: vencimiento || "", condiciones: limpio(condiciones), recibido: "cosas", formaPago, egresoId: id, ...autor(quien), ...extra };
  const suyo = { ...autor(quien), ...egreso, id, metodo: "credito", creditoId: credito.id };
  return { ok: true, credito, egreso: suyo, ficha: q.ficha, ops: [...(q.nueva ? [{ tipo: "add", sec: "proveedores", item: q.ficha }] : []), { tipo: "add", sec: "creditos", item: credito }, { tipo: "add", sec: "egresos", item: suyo }] };
}

// UNA COMPRA FIADA DE VARIOS PRODUCTOS: un gasto por producto (cada uno entra a lo suyo) y UNA deuda por el total, que es lo que se le debe
// al proveedor. Antes nacía una deuda por producto y, si alguien ya había capturado la del total, no se reconocía: se debía dos veces.
//   suDeuda   la que ya estaba por el total       deCada   { identificador del gasto: la que ya estaba de ese producto }
export function compraFiada(egresos, { suDeuda = null, deCada = {}, concepto = "", ...opts } = {}) {
  for (const e of egresos) { const falta = faltaDe(e, opts.hoy || ""); if (falta) return { ok: false, dice: falta }; }
  const ops = [], sueltos = egresos.filter(e => suDeuda || !deCada[e.id]);
  for (const e of egresos) if (!sueltos.includes(e)) { const r = gastoFiado(e, { ...opts, deudaYaCapturada: deCada[e.id] }); if (!r.ok) return r; ops.push(...r.ops); }
  if (!sueltos.length) return { ok: true, ops, credito: null };
  const total = sumarDinero(sueltos.map(e => Number(e.monto))), todo = { ...sueltos[0], monto: total, concepto: sueltos.length > 1 ? limpio(concepto) || sueltos.map(e => limpio(e.concepto)).join(", ") : sueltos[0].concepto };
  const r = gastoFiado(todo, { ...opts, deudaYaCapturada: suDeuda }); if (!r.ok) return r;
  return { ...r, ops: [...ops, ...r.ops.filter(o => o.sec !== "egresos"), ...sueltos.map(e => ({ tipo: "add", sec: "egresos", item: { ...autor(opts.quien), ...e, metodo: "credito", creditoId: r.credito.id } }))] };
}

// Un abono en dinero (o con cosecha que no pasó por la báscula). Devuelve la deuda con su abono y su estado al día.
export function abonarDeuda(credito, { id, monto, fecha, tipo = "dinero", nota = "", quien = null, extra = {} }) {
  const m = sumarDinero(Number(monto) || 0); if (!(m > 0)) return { ok: false, dice: "Falta cuánto se abonó." };
  if (!esDia(fecha)) return { ok: false, dice: "Falta qué día se abonó." };
  const abonos = [...(credito.abonos || []), { id: id || deFabrica("ab"), fecha, tipo, monto: m, ...(limpio(nota) ? { nota: limpio(nota) } : {}), ...autor(quien), ...extra }];
  return { ok: true, credito: { ...credito, abonos, estado: saldoCredito({ ...credito, abonos }).saldo <= 0 ? "pagado" : "activo" } };
}

// UN ABONO, SE CAPTURE EN DEUDAS O EN PROVEEDORES (24 dic). En dinero sale del flujo ese día. Con cosecha no sale dinero: deja su venta. En
// Deudas no se preguntaba y todo salía como dinero. `cultivoDe`: el cultivo de esa parcela ese día, si no se escribió.
export function opsDeAbono(cr, { tipo, monto, fecha, nota = "", cultivo = "", cantidad = 0, unidad = "kg", parcelaId = "" }, { quien, cliente = "", cultivoDe = () => "" } = {}) {
  if (!["dinero", "especie"].includes(tipo)) return { ok: false, dice: "Falta decir cómo se le pagó: en dinero o con cosecha." };
  const especie = tipo === "especie", deQue = limpio(cultivo) || (especie ? cultivoDe(parcelaId, fecha) || "" : ""), cuanto = Number(cantidad) || 0; if (especie && !deQue) return { ok: false, dice: "Falta decir qué se entregó: el cultivo." };
  const id = deFabrica("ab"), r = abonarDeuda(cr, { id, monto, fecha, tipo, nota, quien, extra: especie ? { cultivo: deQue, cantidad: cuanto, unidad, parcelaId } : {} }); if (!r.ok) return r;
  const m = r.credito.abonos.at(-1).monto, venta = especie && { id: deFabrica("ing"), fecha, concepto: `Pago en especie a ${cliente || "acreedor"} — ${deQue}`, categoria: "venta_cosecha", parcelaId, cultivo: deQue, monto: m, cantidad: cuanto, unidad, cliente: cliente || "Acreedor", metodo: "especie", origenCredito: cr.id, abonoId: id };
  return { ok: true, ops: [{ tipo: "upd", sec: "creditos", item: r.credito }, ...(venta ? [{ tipo: "add", sec: "ingresos", item: venta }] : [])] };
}

// LO QUE SE CANCELA (O SE REACTIVA) JUNTO CON ÉL. El gasto fiado y su deuda son el mismo hecho. Si la deuda ya tiene abonos no se
// cancela sola: ahí hay dinero que sí salió, y lo tiene que ver una persona.
export const POR_LA_OTRA = { creditos: "Se canceló su deuda", egresos: "Se canceló su gasto", ingresos: "Se canceló su venta" };
export const motivoPorLaOtra = (sec, motivo) => `${POR_LA_OTRA[sec]}: ${motivo}`;
const seFueCon = (x, sec) => String(x?.motivoCancelacion || "").startsWith(POR_LA_OTRA[sec]);
export function loQueVaConEl(sec, registro, { creditos = [], egresos = [] } = {}, { reactivar = false } = {}) {
  if (!registro || !["creditos", "egresos"].includes(sec)) return [];
  const otra = sec === "creditos" ? "egresos" : "creditos", suyos = sec === "creditos" ? egresos.filter(e => e.creditoId && e.creditoId === registro.id) : creditos.filter(c => registro.creditoId && c.id === registro.creditoId && (reactivar || !vivos(c.abonos || []).length));
  // Se fueron juntos si una de las dos lo dice de la otra: se puede reactivar desde cualquiera (antes regresaba sólo media).
  return suyos.filter(x => (reactivar ? estaCancelado(x) && (seFueCon(x, sec) || seFueCon(registro, otra)) : !estaCancelado(x))).map(x => ({ sec: otra, registro: x }));
}
// Cancelado por error y puesto otra vez, con el rastro de que estuvo cancelado, por quién y por qué.
export const reactivado = (r, { quien, cuando } = {}) => ({ ...r, cancelado: false, historialCancelacion: [...(r.historialCancelacion || []), { motivo: r.motivoCancelacion, por: r.canceladoPor, en: r.canceladoEn, reactivadoPor: quien || "—", reactivadoEn: cuando || new Date().toISOString() }] });
// QUÉ LE PASA A LA OTRA MITAD al cancelar (o reactivar) un gasto fiado o su deuda, ya hecho: [{ sec, antes, item, accion }].
// La que nació con ella se cancela con ella. La que existía por su lado —un gasto que alguien ya había capturado como pagado y al que
// después se le puso su deuda, o una deuda de antes a la que se le puso su gasto— NO se cancela: se suelta y queda como estaba (24 dic:
// cancelar una deuda se llevaba el gasto y desaparecía dinero que sí se gastó). `accion` vacía = no hay cancelación que anotar.
export function cambiosConEl(sec, registro, datos = {}, { reactivar = false, motivo = "", quien = "", cuando } = {}) {
  if (!registro || !POR_LA_OTRA[sec]) return [];
  if (sec === "ingresos") return cambiosConLaVenta(registro, datos, { reactivar, motivo, quien, cuando });
  const { creditos = [], egresos = [] } = datos, otra = sec === "creditos" ? "egresos" : "creditos";
  // De una compra de varios productos: quitar uno le baja eso a la deuda, y regresarlo se lo sube. Si el total ya decía otra cosa no se toca.
  const suya = sec === "egresos" && registro.creditoId ? creditos.find(c => c.id === registro.creditoId) : null, hermanos = suya ? egresos.filter(e => e.creditoId === suya.id && e.id !== registro.id) : [], suman = sumarDinero(vivos(hermanos).map(e => Number(e.monto) || 0)), conEl = sumarDinero(suman, Number(registro.monto) || 0);
  if (suya && !estaCancelado(suya) && vivos(hermanos).length) return igual(suya.monto, reactivar ? suman : conEl) ? [{ sec: otra, antes: suya, item: conSuEstado({ ...suya, monto: reactivar ? conEl : suman }), accion: "" }] : [];
  const deAntes = (x) => (sec === "creditos" ? x.metodoAntes : x.recibidoAntes) !== undefined;
  const sale = loQueVaConEl(sec, registro, datos, { reactivar }).map(({ registro: x }) => (reactivar ? { sec: otra, antes: x, item: reactivado(x, { quien, cuando }), accion: "reactivo" }
    : deAntes(x) ? { sec: otra, antes: x, item: sec === "creditos" ? sinSuDeuda(x) : sinSuGasto(x), accion: "" } : { sec: otra, antes: x, item: marcarCancelado(x, { motivo: motivoPorLaOtra(sec, motivo), quien, cuando }), accion: "cancelo" }));
  if (reactivar && sec === "egresos" && sale.length && hermanos.length) {
    if (seFueCon(registro, "creditos")) sale.push(...hermanos.filter(e => estaCancelado(e) && seFueCon(e, "creditos")).map(e => ({ sec, antes: e, item: reactivado(e, { quien, cuando }), accion: "reactivo" })));   // se fueron todos con la deuda
    else sale[0].item = conSuEstado({ ...sale[0].item, monto: conEl });   // la deuda se fue al quitar el último: regresa con lo que hay
  }
  if (!reactivar || sale.length) return sale;
  // Al regresar, se vuelve a ligar la que se había soltado, si sigue viva y nadie la ligó con otra.
  if (sec === "creditos") { const e = vivos(egresos).find(y => y.id === registro.egresoId && !y.creditoId && igual(y.monto, registro.monto)); return e ? [{ sec: otra, antes: e, item: conSuDeuda(e, registro.id), accion: "" }] : []; }
  const c = vivos(creditos).find(y => y.id === registro.creditoId && !y.egresoId && igual(y.monto, registro.monto)); return c ? [{ sec: otra, antes: c, item: conSuGasto(c, registro.id), accion: "" }] : [];
}

// UNA VENTA QUE BAJÓ UNA DEUDA, O QUE ES EL COBRO DE UN EMBARQUE (24 dic). Un pago en especie deja una venta y un abono; cobrar un embarque
// deja su cobro, su venta y, si fue contra una deuda, su abono. Son el mismo hecho: se cancelan y regresan juntos, desde cualquiera.
// Cancelar el abono se llevaba la venta, pero cancelar la venta dejaba la deuda bajada y el embarque «cobrado».
export const POR_EL_ABONO = "Se canceló el abono";
const delAbono = (g, c, a) => (g.abonoId && a.id === g.abonoId && c.id === g.origenCredito) || (g.liquidacionId && a.liquidacionId === g.liquidacionId);
export const abonoEnBitacora = (c, a) => ({ id: c.id, concepto: `Abono de ${fmt(a.monto)} al crédito «${c.concepto || c.id}»`, monto: a.monto, fecha: a.fecha, abonoId: a.id });
// El embarque con ese cobro tachado (o puesto otra vez). «Cobrado» lo dijo alguien con los cobros que veía: si se cancela uno, ya no lo está.
export function conSuCobro(e, liquidacionId, cambia) {
  const antes = e.liquidaciones.find(l => l.id === liquidacionId), l = cambia({ ...antes, ...(estaCancelado(antes) ? {} : { cerraba: e.estadoCobro === "cobrado" }) }), liquidaciones = e.liquidaciones.map(x => (x.id === liquidacionId ? l : x));
  return { ...e, liquidaciones, montoCobrado: sumarDinero(vivos(liquidaciones).map(x => Number(x.monto) || 0)), estadoCobro: estaCancelado(l) ? "pendiente" : l.cerraba ? "cobrado" : e.estadoCobro };
}
const cobroDeEmbarque = (id, embarques, cancelado) => { const e = id && (embarques || []).find(x => (x.liquidaciones || []).some(l => l.id === id && estaCancelado(l) === cancelado)); return e || null; };
function cambiosConLaVenta(g, { creditos = [], embarques = [] }, { reactivar, motivo, ...firma }) {
  const sale = [], por = motivoPorLaOtra("ingresos", motivo), cambia = (x) => (reactivar ? reactivado(x, firma) : marcarCancelado(x, { motivo: por, ...firma })), accion = reactivar ? "reactivo" : "cancelo";
  const juntos = (x) => (reactivar ? estaCancelado(x) && (seFueCon(x, "ingresos") || String(g.motivoCancelacion || "").startsWith(POR_EL_ABONO)) : !estaCancelado(x));
  for (const c of vivos(creditos)) { const a = (c.abonos || []).find(x => delAbono(g, c, x) && juntos(x)); if (a) sale.push({ sec: "creditos", antes: c, item: conSuEstado({ ...c, abonos: c.abonos.map(x => (x === a ? cambia(x) : x)) }), accion, bitacora: abonoEnBitacora(c, a) }); }
  const e = cobroDeEmbarque(g.liquidacionId, embarques, reactivar); if (e) sale.push({ sec: "embarques", antes: e, item: conSuCobro(e, g.liquidacionId, cambia), accion: "" });
  return sale;
}
// Y al revés: lo que se cancela junto con un abono (la venta que dejó y, si era de un embarque, su cobro).
export function cambiosConElAbono(c, a, { ingresos = [], embarques = [] } = {}, { motivo = "", ...firma } = {}) {
  const porEl = { motivo: `${POR_EL_ABONO}${a.tipo === "especie" ? " en especie" : ""}: ${motivo}`, ...firma }, e = cobroDeEmbarque(a.liquidacionId, embarques, false);
  return [...vivos(ingresos).filter(g => delAbono(g, c, a)).map(g => ({ sec: "ingresos", antes: g, item: marcarCancelado(g, porEl), accion: "cancelo" })), ...(e ? [{ sec: "embarques", antes: e, item: conSuCobro(e, a.liquidacionId, x => marcarCancelado(x, porEl)), accion: "" }] : [])];
}

// CORREGIR CUÁNTO FUE, o qué día: es el mismo hecho y cambia en los dos. Se corregía la deuda y el costo se quedaba con lo de antes.
// Devuelve la otra mitad ya corregida (o nada, si no la tiene o ya decía otra cosa).
export const conSuEstado = (c) => ({ ...c, estado: saldoCredito(c).saldo <= 0 ? "pagado" : "activo" });
export function corregirConEl(sec, antes, despues, { creditos = [], egresos = [], cajachica = [], embarques = [] } = {}) {
  const cambio = !igual(antes.monto, despues.monto), nuevo = Number(despues.monto) || 0, dia = (x) => (antes.fecha !== despues.fecha && x.fecha === antes.fecha ? { fecha: despues.fecha } : {}), par = (x) => ({ ...(cambio && igual(x.monto, antes.monto) ? { monto: sumarDinero(nuevo) } : {}), ...dia(x) });
  const sale = (sec2, x, cambia) => (x && Object.keys(cambia).length ? [{ sec: sec2, antes: x, item: sec2 === "creditos" ? conSuEstado({ ...x, ...cambia }) : { ...x, ...cambia } }] : []);
  if (sec === "creditos") { const son = vivos(egresos).filter(e => e.creditoId && e.creditoId === antes.id); return son.length === 1 ? sale("egresos", son[0], par(son[0])) : son.flatMap(e => sale("egresos", e, dia(e))); }   // entre cuáles se reparte otro total lo dice una persona
  if (sec === "ingresos") {   // el abono que bajó con esa venta y el cobro del embarque
    const e = cobroDeEmbarque(antes.liquidacionId, embarques, false), l = e?.liquidaciones.find(x => x.id === antes.liquidacionId), suyo = l ? par(l) : {};
    return [...vivos(creditos).flatMap(c => { const a = vivos(c.abonos || []).find(x => delAbono(antes, c, x)), con = a ? par(a) : {}; return sale("creditos", c, Object.keys(con).length ? { abonos: c.abonos.map(x => (x === a ? { ...x, ...con } : x)) } : {}); }),
      ...(Object.keys(suyo).length ? [{ sec: "embarques", antes: e, item: conSuCobro(e, l.id, x => ({ ...x, ...suyo })) }] : [])];
  }
  if (sec === "cajachica") return vivos(egresos).filter(e => e.cajachicaId && e.cajachicaId === antes.id).flatMap(e => sale("egresos", e, par(e)));
  if (sec !== "egresos") return [];
  const m = antes.cajachicaId && vivos(cajachica).find(x => x.id === antes.cajachicaId), c = antes.creditoId && vivos(creditos).find(x => x.id === antes.creditoId); if (m) return sale("cajachica", m, par(m)); if (!c) return [];
  const otros = vivos(egresos).filter(e => e.creditoId === c.id && e.id !== antes.id), suman = sumarDinero(otros.map(e => Number(e.monto) || 0)); if (!otros.length) return sale("creditos", c, par(c));
  return sale("creditos", c, cambio && igual(c.monto, sumarDinero(suman, Number(antes.monto) || 0)) ? { monto: sumarDinero(suman, nuevo) } : {});
}

/* ════════════ DE LA HOJA DE ENVÍOS: LO QUE EL CLIENTE HA DADO (Luis, 24 dic: «sigue») ════════════
   En la hoja de cada cliente viene, junto a sus envíos, lo que ha dado: un adeudo que ya traían, préstamos, costales. Se
   propone qué fue cada cosa por lo que dice; lo que no se entiende se pregunta. El identificador sale del renglón: subir la
   hoja otra vez no lo repite, y si ahora trae otra cantidad se DICE (no se pisa lo guardado). */
const EN_DINERO = /\b(PRESTAMOS?|ADELANTOS?|ANTICIPOS?|EFECTIVO|DEPOSITOS?|TRANSFER\w*|CHEQUES?)\b/;
const COSAS = /\b(COSTAL(ES)?|ARPILLAS?|SACOS?|REJAS?|CAJAS?|TARIMAS?|SEMILLAS?|PLANTAS?|PLANTULAS?|FERTILIZANTES?|QUIMICOS?|AGROQUIMICOS?|PLASTICOS?|HULE|CINTILLA|MANGUERAS?|DIESEL|GASOLINA|MATERIAL(ES)?|REFACCION(ES)?|FLETES?|RENTA|MAQUILA)\b/;
const YA_SE_DEBIA = /\b(ADEUDOS?|DEUDAS?|SALDO)\b/, OTRO_DINERO = /\b(PAGOS?|ABONOS?|DINERO)\b/;
export function queDioSegun(concepto) {
  const t = llano(concepto).toUpperCase();
  return EN_DINERO.test(t) ? "dinero" : COSAS.test(t) ? "cosas" : YA_SE_DEBIA.test(t) || OTRO_DINERO.test(t) ? "dinero" : null;
}
const llave = (s) => llano(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function deudasDeLaHoja({ pagos = [], creditos = [], proveedores = [] } = {}) {
  const grupos = new Map(), porId = new Map(creditos.map(c => [c.id, c])), usados = new Set(), quien = conSuNombre(creditos, proveedores);
  pagos.forEach((p, i) => { const k = `cr-hoja-${llave(p.cliente)}-${p.fecha || "sin-fecha"}-${llave(p.concepto)}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(i); });
  // Dos renglones del mismo día con el mismo concepto se distinguen por su lugar. Cada uno se empareja primero con el que ya está por la
  // MISMA cantidad; lo que sobra, con lo que quedó suelto (ése sí cambió); y lo nuevo toma un lugar libre. Si se empareja sólo por el
  // lugar, un renglón que aparece en medio recorre a los demás y entra el que no era.
  const conEl = [];   // por renglón de la hoja: { id, con }
  for (const [k, son] of grupos) {
    const ya = []; for (let n = 1; ; n++) { const id = n > 1 ? `${k}-${n}` : k; if (!porId.has(id)) break; ya.push(porId.get(id)); }
    const sueltos = new Set(ya), toma = (i, c) => { conEl[i] = { id: c.id, con: c }; sueltos.delete(c); }; let n = ya.length;
    for (const i of son) { const c = [...sueltos].find(y => igual(y.monto, pagos[i].monto)); if (c) toma(i, c); }
    const faltan = son.filter(i => !conEl[i]), nuevos = Math.max(0, son.length - ya.length);
    // Los que sobran sin pareja: si la hoja trae más renglones que antes, los de más son nuevos (los primeros sin pareja); los otros cambiaron.
    faltan.forEach((i, j) => { const c = j >= nuevos ? [...sueltos][0] : null; if (c) toma(i, c); else { n++; conEl[i] = { id: n > 1 ? `${k}-${n}` : k, con: null }; } });
  }
  const filas = pagos.map((p, i) => {
    const { id, con: suyo } = conEl[i], x = { ...p, id, recibido: queDioSegun(p.concepto), preguntaCuando: YA_SE_DEBIA.test(llano(p.concepto).toUpperCase()), estado: "nueva" };
    return suyo ? { ...x, con: suyo, estado: estaCancelado(suyo) ? "cancelada" : igual(suyo.monto, p.monto) ? "ya" : "cambio" } : x;
  });
  // El que alguien ya había capturado a mano: mismo cliente, misma cantidad, a tres días o menos. Cada captura tapa UN renglón.
  const aMano = vivos(creditos).filter(c => !filas.some(f => f.con?.id === c.id));
  return filas.map(f => {
    if (f.estado !== "nueva") return f;
    const c = aMano.find(y => !usados.has(y.id) && quien(nombreDelProveedor(y, proveedores)) === quien(f.cliente) && igual(y.monto, f.monto) && cerca(y.fecha, f.fecha, 3));
    if (!c) return f; usados.add(c.id); return { ...f, estado: "ya", con: c, aMano: true };
  });
}

/* ════════════ LO ENTREGADO CONTRA LO QUE YA HABÍA ADELANTADO (Luis, 23 dic) ════════════
   El adelanto es dinero que entró y que se le debe, y cada entrega lo va pagando con cosecha. La báscula sabía que se
   entregó y Deudas no. El mismo cliente puede haber dado varias veces (un adeudo, tres préstamos, los costales): lo entregado
   se le baja a TODO lo que se le debe, de lo más viejo a lo más nuevo, y una entrega se puede partir entre dos.
     ventas   lo de `ventasPorBascula` (dineroMovido.js)
   De cada cliente: cuánto falta bajar (`total`, con sus `salidas`), a qué deudas (`creditos`), cuánto se le debe (`saldo`), y
   `deMas` si una entrega ya bajada ahora vale menos o se canceló. */
export function entregasPorBajar({ ventas = [], creditos = [], proveedores = [] } = {}) {
  const buenos = vivos(creditos), bajado = new Map(), piezas = new Map(), por = new Map(), quien = conSuNombre(creditos, proveedores);
  for (const c of buenos) for (const a of c.abonos || []) if (a.salidaId) {
    piezas.set(a.salidaId, (piezas.get(a.salidaId) || 0) + 1);
    if (!estaCancelado(a)) bajado.set(a.salidaId, sumarDinero(bajado.get(a.salidaId) || 0, a.monto || 0));
  }
  for (const v of ventas) {
    if (!v.contraAdelanto || !(v.venta > 0)) continue;
    // Si se corrigió (se le puso el precio), lo que se le bajó con el identificador de antes es suyo.
    const ids = idsDeSalida(v.salida), suma = (m) => sumarDinero(ids.map(id => m.get(id) || 0)), falta = sumarDinero(v.venta, -suma(bajado)); if (igual(falta, 0)) continue;
    const k = quien(v.salida.cliente), x = por.get(k) || { cliente: limpio(v.salida.cliente), total: 0, deMas: 0, salidas: [], cultivos: [] }; por.set(k, x);
    if (v.salida.cultivo && !x.cultivos.includes(v.salida.cultivo)) x.cultivos.push(v.salida.cultivo);
    if (falta < 0) { x.deMas = sumarDinero(x.deMas, -falta); continue; }
    x.total = sumarDinero(x.total, falta); x.salidas.push({ id: ids[ids.length - 1], fecha: v.salida.fecha, monto: falta, cultivo: v.salida.cultivo || "", kg: Number(v.salida.neto) || 0, piezas: suma(piezas) });
  }
  // Lo que se le bajó por una entrega que ya no está (alguien la canceló): también se le bajó de más.
  const estan = new Set(ventas.flatMap(v => idsDeSalida(v.salida)));
  for (const c of buenos) for (const a of vivos(c.abonos || [])) if (a.salidaId && !estan.has(a.salidaId)) {
    const nombre = limpio(nombreDelProveedor(c, proveedores)), k = quien(nombre), x = por.get(k) || { cliente: nombre, total: 0, deMas: 0, salidas: [], cultivos: [] };
    x.deMas = sumarDinero(x.deMas, a.monto || 0); por.set(k, x);
  }
  const viejoAntes = (a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.id).localeCompare(String(b.id));
  return [...por.entries()].map(([k, x]) => {
    x.salidas.sort(viejoAntes);
    const suyas = k ? buenos.filter(c => quien(nombreDelProveedor(c, proveedores)) === k).sort(viejoAntes) : [], abiertas = suyas.filter(c => c.estado !== "pagado" && saldoCredito(c).saldo > 0);
    // Si ya se le pagó todo, lo que se le siga entregando queda de más en la última: eso falta cobrárselo.
    const lasDe = abiertas.length ? abiertas : suyas.slice(-1);
    return { ...x, creditos: lasDe, saldo: lasDe.length ? sumarDinero(lasDe.map(c => saldoCredito(c).saldo)) : null };
  });
}
// Bajárselo: un abono «con cosecha» por entrega (o por pedazo de entrega). Devuelve SÓLO las deudas que cambiaron. El identificador
// sale de la salida: si dos teléfonos lo hacen sin señal, al juntarse queda uno.
export function bajarDeLasDeudas(entrega, { quien = null } = {}) {
  if (!entrega?.creditos?.length) return [];
  const salen = entrega.creditos.map(c => ({ ...c, abonos: [...(c.abonos || [])] })), queda = salen.map(c => Math.max(0, saldoCredito(c).saldo)), tocadas = new Set(); let i = 0;
  for (const s of entrega.salidas) {
    let falta = s.monto, pieza = s.piezas || 0;
    while (falta > 0.004) {
      while (i < salen.length - 1 && queda[i] < 0.005) i++;
      const m = i === salen.length - 1 ? falta : Math.min(falta, queda[i]); pieza++;
      salen[i].abonos.push({ id: pieza === 1 ? `ab-${s.id}` : `ab-${s.id}-${pieza}`, fecha: s.fecha, tipo: "cosecha", monto: m, salidaId: s.id, nota: `Entregado por báscula: ${s.cultivo || "cosecha"}${s.kg ? `, ${s.kg} kg` : ""}${m < s.monto - 0.004 ? " (una parte)" : ""}`, ...autor(quien) });
      tocadas.add(i); queda[i] = sumarDinero(queda[i], -m); falta = sumarDinero(falta, -m);
    }
  }
  return [...tocadas].sort((a, b) => a - b).map(j => ({ ...salen[j], estado: saldoCredito(salen[j]).saldo <= 0 ? "pagado" : "activo" }));
}
