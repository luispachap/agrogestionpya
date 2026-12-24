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
import { sumarDinero, vivos, estaCancelado, marcarCancelado, saldoCredito, nombreDelProveedor, fichaDeProveedor, unico } from "./calculos.js";

const llano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
// Un nombre escrito de otro modo (mayúsculas, acentos, espacios) es la misma persona.
export const mismaPersona = (a, b) => !!llano(a) && llano(a) === llano(b);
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
// ya tiene su otra mitad, lo que salió de la caja chica y lo que dieron en dinero no son candidatos.
export function gastoDeEsaDeuda({ monto, fecha, proveedor = "" }, egresos = []) {
  const son = vivos(egresos).filter(e => !e.creditoId && !e.cajachicaId && igual(e.monto, monto) && cerca(e.fecha, fecha, 3));
  return son.find(e => mismaPersona(e.proveedor, proveedor)) || son[0] || null;
}
export const deudaDeEseGasto = ({ proveedor, monto, fecha }, creditos = [], proveedores = []) => vivos(creditos).find(c => !c.egresoId && c.recibido !== "dinero" && igual(c.monto, monto) && cerca(c.fecha, fecha, 3) && mismaPersona(nombreDelProveedor(c, proveedores), proveedor)) || null;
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
function fichaDe({ proveedorId, proveedor, tipo }, proveedores, nuevoId, conFicha) {
  const ya = proveedores.find(p => p.id === proveedorId) || fichaDeProveedor(proveedor, proveedores); if (ya) return { ficha: ya, nueva: false };
  const nombre = limpio(proveedor); return nombre ? { ficha: { id: conFicha ? nuevoId("pv") : "", nombre, tipo }, nueva: conFicha } : null;
}
const deFabrica = (p) => `${p}${unico()}`;
// Ligar un gasto que ya estaba con una deuda, y soltarlo: `metodoAntes` guarda cómo estaba pagado. Un gasto que lo trae existía por
// su lado; el que no, nació con su deuda. (`recibidoAntes`, lo mismo para una deuda que ya estaba y se le puso su gasto.)
const conSuDeuda = (e, creditoId) => ({ ...e, metodo: "credito", metodoAntes: e.metodo || "", creditoId });
const sinSuDeuda = ({ metodoAntes, ...e }) => ({ ...e, metodo: metodoAntes || "", creditoId: null });
const conSuGasto = (c, egresoId) => ({ ...c, recibidoAntes: c.recibido || "", recibido: "cosas", egresoId });
const sinSuGasto = ({ recibidoAntes, ...c }) => ({ ...c, recibido: recibidoAntes || undefined, egresoId: null });

// UNA DEUDA NUEVA, venga de donde venga (Deudas, Proveedores, la hoja de envíos). Devuelve `ops`: lo que se guarda, en orden.
//   f { id?, concepto, proveedorId|proveedor, monto, fecha, vencimiento, condiciones, recibido, formaPago, cosechaComprometida, parcelaId,
//       paraQue, gastoParcelaId, vehiculoId, cultivo, egresoId, extra }     (de paraQue en adelante, sólo de lo fiado)
export function deudaNueva(f, { proveedores = [], egresos = [], quien = null, hoy = "", conFicha = true, nuevoId = deFabrica } = {}) {
  const falta = faltaDe(f, hoy); if (falta) return { ok: false, dice: falta };
  if (!QUE_DIERON[f.recibido]) return { ok: false, dice: "Falta decir qué dieron: dinero o algo fiado." };
  const q = fichaDe({ ...f, tipo: f.recibido === "dinero" ? "acreedor" : "proveedor" }, proveedores, nuevoId, conFicha); if (!q) return { ok: false, dice: "Falta a quién se le debe." };
  const monto = sumarDinero(Number(f.monto)), id = f.id || nuevoId("cr"), ops = q.nueva ? [{ tipo: "add", sec: "proveedores", item: q.ficha }] : [];
  let egreso = null, ligado = null;
  if (f.recibido === "cosas" && f.paraQue === "capturado") {
    ligado = vivos(egresos).find(e => e.id === f.egresoId); if (!ligado) return { ok: false, dice: "Falta decir cuál es el gasto que ya está capturado." };
    if (ligado.creditoId) return { ok: false, dice: "Ese gasto ya tiene su deuda." };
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
export function gastoFiado(egreso, { proveedores = [], quien = null, hoy = "", vencimiento = "", condiciones = "", formaPago = "dinero", conFicha = true, nuevoId = deFabrica, extra = {}, deudaYaCapturada = null } = {}) {
  const falta = faltaDe({ ...egreso, vencimiento }, hoy); if (falta) return { ok: false, dice: falta };
  if (deudaYaCapturada) {
    const c = deudaYaCapturada; if (estaCancelado(c) || c.egresoId) return { ok: false, dice: "Esa deuda ya no está libre: ya tiene su gasto o se canceló." };
    if (!igual(c.monto, egreso.monto)) return { ok: false, dice: "Ese gasto y la deuda no son la misma cantidad." };
    const eid = egreso.id || nuevoId("eg"), suyo = { ...autor(quien), ...egreso, id: eid, metodo: "credito", creditoId: c.id }, credito = conSuGasto(c, eid);
    return { ok: true, credito, egreso: suyo, ficha: null, ops: [{ tipo: "upd", sec: "creditos", item: credito }, { tipo: "add", sec: "egresos", item: suyo }] };
  }
  const q = fichaDe({ proveedor: egreso.proveedor, tipo: "proveedor" }, proveedores, nuevoId, conFicha); if (!q) return { ok: false, dice: "Falta a quién se le debe: escribe el proveedor." };
  const id = egreso.id || nuevoId("eg"), credito = { id: nuevoId("cr"), concepto: limpio(egreso.concepto), proveedorId: q.ficha.id, proveedor: q.ficha.nombre, monto: sumarDinero(Number(egreso.monto)), fecha: egreso.fecha, estado: "activo", abonos: [], vencimiento: vencimiento || "", condiciones: limpio(condiciones), recibido: "cosas", formaPago, egresoId: id, ...autor(quien), ...extra };
  const suyo = { ...autor(quien), ...egreso, id, metodo: "credito", creditoId: credito.id };
  return { ok: true, credito, egreso: suyo, ficha: q.ficha, ops: [...(q.nueva ? [{ tipo: "add", sec: "proveedores", item: q.ficha }] : []), { tipo: "add", sec: "creditos", item: credito }, { tipo: "add", sec: "egresos", item: suyo }] };
}

// Un abono en dinero (o con cosecha que no pasó por la báscula). Devuelve la deuda con su abono y su estado al día.
export function abonarDeuda(credito, { id, monto, fecha, tipo = "dinero", nota = "", quien = null, extra = {} }) {
  const m = sumarDinero(Number(monto) || 0); if (!(m > 0)) return { ok: false, dice: "Falta cuánto se abonó." };
  if (!esDia(fecha)) return { ok: false, dice: "Falta qué día se abonó." };
  const abonos = [...(credito.abonos || []), { id: id || deFabrica("ab"), fecha, tipo, monto: m, ...(limpio(nota) ? { nota: limpio(nota) } : {}), ...autor(quien), ...extra }];
  return { ok: true, credito: { ...credito, abonos, estado: saldoCredito({ ...credito, abonos }).saldo <= 0 ? "pagado" : "activo" } };
}

// LO QUE SE CANCELA (O SE REACTIVA) JUNTO CON ÉL. El gasto fiado y su deuda son el mismo hecho. Si la deuda ya tiene abonos no se
// cancela sola: ahí hay dinero que sí salió, y lo tiene que ver una persona.
const POR_LA_OTRA = { creditos: "Se canceló su deuda", egresos: "Se canceló su gasto" };
export const motivoPorLaOtra = (sec, motivo) => `${POR_LA_OTRA[sec]}: ${motivo}`;
export function loQueVaConEl(sec, registro, { creditos = [], egresos = [] } = {}, { reactivar = false } = {}) {
  if (!registro || !POR_LA_OTRA[sec]) return [];
  const otra = sec === "creditos" ? "egresos" : "creditos", suyos = sec === "creditos" ? egresos.filter(e => e.creditoId && e.creditoId === registro.id) : creditos.filter(c => registro.creditoId && c.id === registro.creditoId && !vivos(c.abonos || []).length);
  return suyos.filter(x => (reactivar ? estaCancelado(x) && String(x.motivoCancelacion || "").startsWith(POR_LA_OTRA[sec]) : !estaCancelado(x))).map(x => ({ sec: otra, registro: x }));
}
// Cancelado por error y puesto otra vez, con el rastro de que estuvo cancelado, por quién y por qué.
export const reactivado = (r, { quien, cuando } = {}) => ({ ...r, cancelado: false, historialCancelacion: [...(r.historialCancelacion || []), { motivo: r.motivoCancelacion, por: r.canceladoPor, en: r.canceladoEn, reactivadoPor: quien || "—", reactivadoEn: cuando || new Date().toISOString() }] });
// QUÉ LE PASA A LA OTRA MITAD al cancelar (o reactivar) un gasto fiado o su deuda, ya hecho: [{ sec, antes, item, accion }].
// La que nació con ella se cancela con ella. La que existía por su lado —un gasto que alguien ya había capturado como pagado y al que
// después se le puso su deuda, o una deuda de antes a la que se le puso su gasto— NO se cancela: se suelta y queda como estaba (24 dic:
// cancelar una deuda se llevaba el gasto y desaparecía dinero que sí se gastó). `accion` vacía = no hay cancelación que anotar.
export function cambiosConEl(sec, registro, datos = {}, { reactivar = false, motivo = "", quien = "", cuando } = {}) {
  if (!registro || !POR_LA_OTRA[sec]) return [];
  const { creditos = [], egresos = [] } = datos, otra = sec === "creditos" ? "egresos" : "creditos", deAntes = (x) => (sec === "creditos" ? x.metodoAntes : x.recibidoAntes) !== undefined;
  const sale = loQueVaConEl(sec, registro, datos, { reactivar }).map(({ registro: x }) => (reactivar ? { sec: otra, antes: x, item: reactivado(x, { quien, cuando }), accion: "reactivo" }
    : deAntes(x) ? { sec: otra, antes: x, item: sec === "creditos" ? sinSuDeuda(x) : sinSuGasto(x), accion: "" } : { sec: otra, antes: x, item: marcarCancelado(x, { motivo: motivoPorLaOtra(sec, motivo), quien, cuando }), accion: "cancelo" }));
  if (!reactivar || sale.length) return sale;
  // Al regresar, se vuelve a ligar la que se había soltado, si sigue viva y nadie la ligó con otra.
  if (sec === "creditos") { const e = vivos(egresos).find(y => y.id === registro.egresoId && !y.creditoId && igual(y.monto, registro.monto)); return e ? [{ sec: otra, antes: e, item: conSuDeuda(e, registro.id), accion: "" }] : []; }
  const c = vivos(creditos).find(y => y.id === registro.creditoId && !y.egresoId && igual(y.monto, registro.monto)); return c ? [{ sec: otra, antes: c, item: conSuGasto(c, registro.id), accion: "" }] : [];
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
  const veces = new Map(), porId = new Map(creditos.map(c => [c.id, c])), usados = new Set();
  const filas = pagos.map(p => {
    const k = `cr-hoja-${llave(p.cliente)}-${p.fecha || "sin-fecha"}-${llave(p.concepto)}`, n = (veces.get(k) || 0) + 1; veces.set(k, n);
    const id = n > 1 ? `${k}-${n}` : k, suyo = porId.get(id), x = { ...p, id, recibido: queDioSegun(p.concepto), preguntaCuando: YA_SE_DEBIA.test(llano(p.concepto).toUpperCase()), estado: "nueva" };
    return suyo ? { ...x, con: suyo, estado: estaCancelado(suyo) ? "cancelada" : igual(suyo.monto, p.monto) ? "ya" : "cambio" } : x;
  });
  // El que alguien ya había capturado a mano: mismo cliente, misma cantidad, a tres días o menos. Cada captura tapa UN renglón.
  const aMano = vivos(creditos).filter(c => !filas.some(f => f.con?.id === c.id));
  return filas.map(f => {
    if (f.estado !== "nueva") return f;
    const c = aMano.find(y => !usados.has(y.id) && llano(nombreDelProveedor(y, proveedores)) === llano(f.cliente) && igual(y.monto, f.monto) && cerca(y.fecha, f.fecha, 3));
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
  const buenos = vivos(creditos), bajado = new Map(), piezas = new Map(), por = new Map();
  for (const c of buenos) for (const a of c.abonos || []) if (a.salidaId) {
    piezas.set(a.salidaId, (piezas.get(a.salidaId) || 0) + 1);
    if (!estaCancelado(a)) bajado.set(a.salidaId, sumarDinero(bajado.get(a.salidaId) || 0, a.monto || 0));
  }
  for (const v of ventas) {
    if (!v.contraAdelanto || !(v.venta > 0)) continue;
    // Si se corrigió (se le puso el precio), lo que se le bajó con el identificador de antes es suyo.
    const ids = idsDeSalida(v.salida), suma = (m) => sumarDinero(ids.map(id => m.get(id) || 0)), falta = sumarDinero(v.venta, -suma(bajado)); if (igual(falta, 0)) continue;
    const k = llano(v.salida.cliente), x = por.get(k) || { cliente: limpio(v.salida.cliente), total: 0, deMas: 0, salidas: [], cultivos: [] }; por.set(k, x);
    if (v.salida.cultivo && !x.cultivos.includes(v.salida.cultivo)) x.cultivos.push(v.salida.cultivo);
    if (falta < 0) { x.deMas = sumarDinero(x.deMas, -falta); continue; }
    x.total = sumarDinero(x.total, falta); x.salidas.push({ id: ids[ids.length - 1], fecha: v.salida.fecha, monto: falta, cultivo: v.salida.cultivo || "", kg: Number(v.salida.neto) || 0, piezas: suma(piezas) });
  }
  // Lo que se le bajó por una entrega que ya no está (alguien la canceló): también se le bajó de más.
  const estan = new Set(ventas.flatMap(v => idsDeSalida(v.salida)));
  for (const c of buenos) for (const a of vivos(c.abonos || [])) if (a.salidaId && !estan.has(a.salidaId)) {
    const nombre = limpio(nombreDelProveedor(c, proveedores)), k = llano(nombre), x = por.get(k) || { cliente: nombre, total: 0, deMas: 0, salidas: [], cultivos: [] };
    x.deMas = sumarDinero(x.deMas, a.monto || 0); por.set(k, x);
  }
  const viejoAntes = (a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.id).localeCompare(String(b.id));
  return [...por.entries()].map(([k, x]) => {
    x.salidas.sort(viejoAntes);
    const suyas = k ? buenos.filter(c => llano(nombreDelProveedor(c, proveedores)) === k).sort(viejoAntes) : [], abiertas = suyas.filter(c => c.estado !== "pagado" && saldoCredito(c).saldo > 0);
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
