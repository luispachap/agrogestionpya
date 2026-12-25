// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  LAS FACTURAS DE UN JALÓN (24 dic). Puro: no lee ni escribe nada; recibe listas y devuelve qué se guarda.
//
//  Por qué. Quien sube el ZIP con las facturas del año tenía que abrir y confirmar cada una (300 facturas, 600 toques), y sin fecha de
//  inicio de operaciones declarada todas se iban al histórico, que es sólo consulta: el costo del año traía pura nómina. Aquí se
//  juntan POR PROVEEDOR, se dice una vez para qué fue lo suyo y entran todas, cada una en su fecha.
//
//  LAS REGLAS
//   · Cada factura entra como gasto EN SU FECHA, sea de antes o de después del inicio. También la que ya se había mandado al histórico
//     (ahí no cuenta) y la de un gasto que alguien canceló.
//   · Nada se adivina: lo que no se contesta se queda pendiente y se vuelve a ofrecer. Lo que se propone («como la vez pasada») se dice
//     que es propuesta, y sólo vale cuando la persona toca Meter.
//   · A CRÉDITO (el SAT le dice PPD) el dinero no ha salido: es gasto ese día y una deuda (`gastoFiado`). El comprobante de pago
//     (complemento, CFDI tipo P) dice qué día y cuánto se pagó de cuál factura: de ahí salen los abonos (`abonarDeuda`). Sin él se
//     pregunta si ya se pagó.
//   · NADA DOS VECES. Una por folio fiscal. Si se parece a un gasto capturado sin folio (mismo importe, siete días), a una deuda sin su gasto
//     o a algo que ya cuenta por otro lado (la caja de la raya o la chica, una compra del personal, una entrada al almacén, el flete de un
//     envío), se PREGUNTA si es lo mismo: no entra ni se liga hasta que alguien lo diga. La que el proveedor hizo para cambiar otra que
//     salió mal cuenta en lugar de aquélla. Todo identificador sale del folio fiscal: dos teléfonos sin señal la meten una vez.
//   · CUÁNTO CUENTA: el total de la factura, lo que se le paga al proveedor (con su IVA y ya sin lo retenido). Ver `gastoDeFactura`.
//   · LA NOTA DE CRÉDITO (un descuento, una devolución, la aplicación de un anticipo) LE BAJA A SU FACTURA, la que dice el XML: el gasto queda en
//     lo que de verdad costó, con cuánto era y qué nota le bajó, y su deuda igual. Lo pagado con anticipo contaba dos veces. Si no dice de cuál
//     es, o esa factura no está aquí, no baja nada y se dice.
//   · No entran: lo que está en otra moneda, lo que emitió el rancho, la nómina y lo que un titular le factura a
//     otro (es dinero que cambia de bolsa). Se dice cuántas y por cuánto. Lo que está a nombre de otro RFC va aparte y sin proponer.
//   · Nada se borra: la que no es del rancho, o que cancelaron, se descarta con ese motivo (o se cancela, si ya había entrado) y se puede
//     regresar.
//  El gasto, la deuda, el abono y la liga los arman las funciones de siempre (importacion.js, deudas.js, cruceSat.js). La pantalla
//  (src/partes/facturas.jsx) sólo enseña y pregunta.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { sumarDinero, repartirDinero, vivos, delRancho, estaCancelado, marcarCancelado, saldoCredito, diasEntre, sumarDias, fichaDeProveedor, nombreDelProveedor, fechaCorta, fmt } from "./calculos.js";
import { normalizar } from "./lectura.js";
import { confirmarIncorporacion, descartarDocumento, gastoDeFactura, categoriaDe, sinRazonSocial, T_DOC } from "./importacion.js";
import { categoriaDeRenglones } from "./categoriasDeDinero.js";
import { facturasDeLaBandeja, candidatosPara, nombreDelGasto, ligarFactura, DIAS_DE_HOLGURA } from "./cruceSat.js";
import { gastoFiado, abonarDeuda, deudaDeEseGasto, cambiosConEl, corregirConEl, motivoPorLaOtra, PARA_QUE_FUE } from "./deudas.js";
import { gastoDeMaquina } from "./equipos.js";
import { claseDeInsumo, esConsumoDeAlmacen } from "./resultado.js";
import { gastosDeOtrasPantallas } from "./dineroMovido.js";
import { posibleDuplicado } from "./compras.js";
import { costoAFinanzas } from "./almacen.js";
import { cancelarEvento, estaVigente } from "./eventos.js";
import { enUso, rotuloDeParcela } from "./facilidad.js";
import { esDerivado } from "./repetidos.js";

// Lo que se contesta de una factura que no cuenta, y el motivo con que queda descartada (o cancelado su gasto). Lo de la bodega va en las cuentas de la
// bodega: se dice con su nombre para poder encontrarlo, y aquí no cuenta.
export const NO_CUENTA = { ajena: "No es del rancho", bodega: "Es de la bodega", cancelada: "La factura se canceló" }, MOTIVO_AJENA = NO_CUENTA.ajena;
const FOLIO = (u) => String(u || "").toUpperCase(), bajo = (u) => String(u || "").toLowerCase(), cent = (m) => Math.round((Number(m) || 0) * 100);
const junta = (m, k, x) => { if (!m.has(k)) m.set(k, []); m.get(k).push(x); }, S = (l) => sumarDinero(l.map(x => Number(x) || 0));
const porClave = (l, de) => { const m = new Map(); for (const x of l) { const k = de(x); if (k) junta(m, k, x); } return m; }, porImporte = (l, de) => porClave(l, x => Math.max(0, cent(de(x))));
const s = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ════════════ 1 · ¿PARA QUÉ FUE? ════════════ */
// Una respuesta es un texto corto: "general", "almacen", "despues", una de NO_CUENTA, o la clase con su cuál: "parcela:p1", "cultivo:Ajo",
// "maquina:m1". El mismo menú contesta por todas las de un proveedor, por una sola, y corrige lo ya metido.
export const PARA_QUE = { general: "Uso general del rancho", almacen: "Entró al almacén", cultivo: "Se usó en un cultivo (sin saber en qué parcela)", parcela: "Se usó en una parcela", maquina: "Fue para una máquina o vehículo" };
const partir = (v) => { const t = String(v || ""), i = t.indexOf(":"); return i < 0 ? [t, ""] : [t.slice(0, i), t.slice(i + 1)]; };
export function menuDeDestinos({ parcelas = [], ranchos = [], cultivos = [], maquinaria = [] } = {}) {
  const grupos = [["cultivo", (cultivos || []).map(c => [`cultivo:${c.nombre}`, c.nombre])], ["parcela", enUso(parcelas).map(p => [`parcela:${p.id}`, rotuloDeParcela(p, ranchos)])], ["maquina", enUso(maquinaria).map(m => [`maquina:${m.id}`, m.nombre])]];
  return { sueltas: ["general", "almacen"].map(k => [k, PARA_QUE[k]]), grupos: grupos.filter(([, l]) => l.length).map(([que, opciones]) => ({ que, nombre: PARA_QUE[que], opciones })), noCuenta: Object.entries(NO_CUENTA) };
}
export const valoresDe = (menu) => new Set([...menu.sueltas, ...menu.grupos.flatMap(g => g.opciones)].map(o => o[0]));
// Cómo se dice un destino, también el de algo que ya no está en el menú (una parcela que se dejó de rentar).
export function nombreDeDestino(valor, { parcelas = [], maquinaria = [] } = {}) {
  const [que, cual] = partir(valor), de = (l, sin) => (l || []).find(x => x.id === cual)?.nombre || sin;
  return que === "parcela" ? de(parcelas, "una parcela") : que === "maquina" ? de(maquinaria, "una máquina") : que === "cultivo" ? `${cual}, sin saber en qué parcela` : PARA_QUE[que] || NO_CUENTA[que] || "";
}
// Y al revés: para qué fue un gasto, leído de cómo quedó. "" = nadie lo ha dicho.
export function destinoDeGasto(e) {
  if (!e) return "";
  if (e.vehiculoId) return `maquina:${e.vehiculoId}`;
  const clase = claseDeInsumo(e); if (clase === "inventario") return "almacen";
  if (e.parcelaId) return `parcela:${e.parcelaId}`;
  if (e.cultivo) return `cultivo:${e.cultivo}`;
  return clase === "por_clasificar" || clase === "produccion" ? "" : "general";
}
// De qué es el gasto, por lo que dice su concepto y, si no dice nada, por el nombre de quien lo vende («Fletes X»).
const queEs = (e) => { const c = categoriaDeRenglones(String(e.concepto || "").split(" · ")); return c === "otro" ? categoriaDe(e.proveedor) : c; };
// EL MISMO GASTO, CON OTRO DESTINO. No toca importe, fecha, folio ni cómo se pagó. De un destino a otro no se queda nada del anterior.
export function conDestino(egreso, valor, { maquinaria = [] } = {}) {
  const [que, cual] = partir(valor), { destinoInsumo: _d, cultivo: _c, ...resto } = egreso, base = { ...resto, parcelaId: null, vehiculoId: null };
  if (que === "maquina") return gastoDeMaquina(base, (maquinaria || []).find(m => m.id === cual));
  if (que === "almacen") return { ok: true, egreso: { ...base, ...PARA_QUE_FUE.almacen.gasto } };
  // La categoría que alguien escogió a mano se respeta; la que le puso la app (al meterla, o al pasar por el almacén o una máquina) se vuelve a leer.
  const suya = !egreso.categoria || egreso._importado || egreso.vehiculoId || claseDeInsumo(egreso) === "inventario" ? queEs(egreso) : egreso.categoria, con = (categoria, mas, destinoInsumo) => ({ ok: true, egreso: { ...base, categoria, ...mas, ...(categoria === "insumos" ? { destinoInsumo } : {}) } });
  if (que === "general") return con(suya, {}, "general");
  if (cual && (que === "parcela" || que === "cultivo")) return con(suya === "otro" ? "insumos" : suya, que === "parcela" ? { parcelaId: cual } : { cultivo: cual }, "produccion");
  return { ok: false, dice: "Falta decir para qué fue." };
}

/* ════════════ 2 · LO QUE HAY POR METER ════════════ */
const clavesDe = (rfc, nombre) => [rfc ? `rfc:${FOLIO(rfc)}` : "", sinRazonSocial(nombre) ? `n:${sinRazonSocial(nombre)}` : ""].filter(Boolean);
// La ficha de quien la hizo: por su RFC, o por su nombre aunque en Proveedores lo hayan escrito sin el S.A. de C.V. Si dos se llaman así, ninguna.
function fichasPorFactura(proveedores) {
  const rfc = new Map(proveedores.filter(p => p.rfc).map(p => [FOLIO(p.rfc), p])), nombre = porClave(proveedores, p => sinRazonSocial(p.nombre));
  return (emisor) => { const suyas = nombre.get(sinRazonSocial(emisor.nombre)) || []; return rfc.get(emisor.rfc) || fichaDeProveedor(emisor.nombre, proveedores) || (suyas.length === 1 && !(suyas[0].rfc && emisor.rfc) ? suyas[0] : null); };
}
// COMO LA VEZ PASADA: lo último que se dijo de cada proveedor, en un gasto suyo que siga contando. «Lo último» es cuándo se dijo, no la
// fecha de la factura. No se propone una parcela o una máquina que ya no se usa. De quien no tiene ningún gasto que cuente y ya se dijo que no es
// del rancho (o que es de la bodega), se propone eso: el súper de la casa sale cada mes. Que cancelaran una no dice nada de las que siguen.
function loUltimoDicho(egresos, { parcelas, cultivos, maquinaria }, descartadas = []) {
  const hay = valoresDe(menuDeDestinos({ parcelas, cultivos, maquinaria })), m = new Map();
  for (const e of delRancho(egresos)) {
    const claves = clavesDe(e.rfcEmisor, e.proveedor); if (!claves.length || esConsumoDeAlmacen(e)) continue;
    const valor = destinoDeGasto(e); if (!hay.has(valor)) continue;
    const cuando = [e.clasificadoPor?.fecha || e._importado?.importado || e.fecha, e.fecha, e.id].join("|");
    for (const k of claves) if (!m.has(k) || cuando > m.get(k).cuando) m.set(k, { valor, cuando, fecha: e.fecha || "", concepto: e.concepto || "" });
  }
  const deMotivo = new Map([["ajena", NO_CUENTA.ajena], ["bodega", NO_CUENTA.bodega]].map(([k, t]) => [t, k])), fuera = new Map();
  for (const { doc, emisor, fecha, concepto } of descartadas) { const valor = deMotivo.get(doc.motivo); if (!valor) continue;
    const cuando = [doc.descartado, fecha, doc.id].join("|"); for (const k of clavesDe(emisor.rfc, emisor.nombre)) if (!m.has(k) && (!fuera.has(k) || cuando > fuera.get(k).cuando)) fuera.set(k, { valor, cuando, fecha: fecha || "", concepto: concepto || "" }); }
  return new Map([...fuera, ...m]);
}
// Los pagos que dicen los comprobantes de pago, por folio de la factura que pagan. El identificador sale del comprobante y su renglón.
function pagosPorFactura(facturas) {
  const m = new Map();
  for (const f of facturas) if (f.tipo === "pago" && f.direccion !== "emitida" && f.doc.estado !== "descartado") (f.pagos || []).forEach((p, i) => {
    if (p.uuid && p.fecha && Number(p.monto) > 0 && (p.moneda || "MXN") === "MXN") junta(m, FOLIO(p.uuid), { id: `ab-cfdi-${bajo(f.uuid)}-${i}`, factura: FOLIO(p.uuid), fecha: p.fecha, monto: sumarDinero(p.monto), comprobante: f.uuid, nombre: f.emisor.nombre || "" });
  });
  for (const l of m.values()) l.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  return m;
}
// De esos pagos, los que a esa deuda todavía no se le han anotado. El que alguien ya abonó a mano (mismo importe, siete días) es el
// mismo; el que canceló no se vuelve a meter; el que no cabe en lo que se debe se dice, no se anota; y si ya se debe cero no hay qué decir.
function pagosQueFaltan(credito, pagos) {
  const ya = new Set((credito.abonos || []).map(a => a.id)), aMano = vivos(credito.abonos || []).filter(a => !a.deComprobante), usados = new Set(), faltan = [], noCaben = []; let saldo = saldoCredito(credito).saldo;
  for (const p of pagos) {
    if (ya.has(p.id)) continue;
    const mismo = aMano.find(a => !usados.has(a.id) && cent(a.monto) === cent(p.monto) && Math.abs(diasEntre(a.fecha, p.fecha) ?? 99) <= DIAS_DE_HOLGURA); if (mismo) { usados.add(mismo.id); continue; }
    if (p.monto > saldo + 0.004) { if (saldo > 0) noCaben.push(p); continue; }
    saldo = sumarDinero(saldo, -p.monto); faltan.push(p);
  }
  return { faltan, noCaben };
}
// LO QUE SE PARECE A ALGO QUE YA CUENTA: un gasto capturado sin folio, una deuda sin su gasto (la factura es ese gasto) o dinero que cuenta por
// otro lado. Cada uno tapa UNA factura, la más cercana en fecha. Aquí sólo se señala; si es la misma lo dice una persona, siempre.
//   parecida   { de, id, fecha, que }     candidatos: los gastos entre los que se puede escoger     distintas: lo de otra pantalla que hoy cuenta
function marcarParecidas(facturas, { egresos, creditos, proveedores, cajaRaya, cajachica, envios, compras, entradas_inv }) {
  const buenos = vivos(egresos), libres = porImporte(buenos.filter(e => !e.uuid && !esConsumoDeAlmacen(e)), e => e.monto), pares = [], tomados = new Set(), dias = (a, b) => Math.abs(diasEntre(a, b) ?? 99);
  // Con nota de crédito se busca por lo que decía la factura y por lo que de verdad se pagó: a mano se anota cualquiera de las dos.
  const montos = (f) => [...new Set([cent(f.total), cent(f.neto)])];
  for (const f of facturas) {
    f.candidatos = montos(f).flatMap(k => candidatosPara({ ...f, total: k / 100 }, libres.get(k) || [], { nombreDe: nombreDelGasto, importeDe: (e) => e.monto })); if (f.candidatos.some(c => c.nombre)) f.candidatos = f.candidatos.filter(c => c.nombre);
    for (const c of f.candidatos) pares.push({ f, c });
  }
  pares.sort((a, b) => (!!b.c.nombre - !!a.c.nombre) || a.c.dias - b.c.dias || a.f.fecha.localeCompare(b.f.fecha) || a.f.uuid.localeCompare(b.f.uuid));
  for (const { f, c } of pares) {
    const e = c.registro; if (f.parecida || tomados.has(e.id)) continue; tomados.add(e.id);
    f.parecida = { de: "gasto", id: e.id, fecha: e.fecha, que: e.concepto || e.proveedor || "un gasto", criterio: c.criterio, sinDestino: !destinoDeGasto(e) };
  }
  // Una deuda sin su gasto (o que se quedó sin él porque se lo cancelaron): `deudaDeEseGasto` dice si es de ese proveedor, esa cantidad y esos
  // días. La que era de una factura con folio es de ésa y de ninguna otra.
  const conGasto = new Set(buenos.map(e => e.creditoId).filter(Boolean)), conFolio = new Set(egresos.filter(e => e.uuid).map(e => e.id)), deudas = porImporte(vivos(creditos).filter(c => !conGasto.has(c.id) && !conFolio.has(c.egresoId)), c => c.monto), suNombre = (c) => nombreDelProveedor(c, proveedores);
  const deudaDe = (f, k) => (deudas.get(k) || []).find(c => !tomados.has(c.id) && [f.proveedor, f.emisor.nombre].some(x => sinRazonSocial(x) === sinRazonSocial(suNombre(c))) && deudaDeEseGasto({ proveedor: suNombre(c), monto: k / 100, fecha: f.fecha }, [{ ...c, egresoId: null }], proveedores));
  // Y lo de otras pantallas. La salida de caja chica que ya dejó su gasto va arriba, por él.
  const conSalida = new Set(egresos.map(e => e.cajachicaId).filter(Boolean)), otros = porImporte(gastosDeOtrasPantallas({ cajaRaya, envios, egresos, cajachica }).cuentan, g => g.monto), chica = porImporte(cajachica.filter(c => !conSalida.has(c.id)), c => c.monto), delPersonal = porImporte(compras, c => c.monto), entradas = porImporte(entradas_inv.filter(e => costoAFinanzas(e) > 0), costoAFinanzas);
  for (const f of facturas) {
    const ks = montos(f), cerca = ks.flatMap(k => otros.get(k) || []).filter(g => dias(g.fecha, f.fecha) <= DIAS_DE_HOLGURA); f.distintas = cerca.map(g => g.id); if (f.parecida) continue;
    const deuda = ks.map(k => deudaDe(f, k)).find(Boolean); if (deuda) { tomados.add(deuda.id); f.parecida = { de: "deuda", id: deuda.id, fecha: deuda.fecha, que: deuda.concepto || suNombre(deuda) }; continue; }
    const x = [...cerca.map(g => ({ de: g.de, id: g.id, fecha: g.fecha, que: g.concepto })), ...ks.flatMap(k => posibleDuplicado({ fecha: f.fecha, monto: k / 100 }, { compras: delPersonal.get(k) || [], entradas_inv: entradas.get(k) || [], cajachica: chica.get(k) || [] })).map(y => ({ de: y.donde, id: y.id, fecha: y.fecha, que: y.que }))]
      .filter(o => !tomados.has(o.id)).sort((a, b) => dias(a.fecha, f.fecha) - dias(b.fecha, f.fecha) || String(a.id).localeCompare(String(b.id)))[0];
    if (x) { tomados.add(x.id); f.parecida = x; }
  }
}
export const DONDE_YA_CUENTA = { gasto: "un gasto ya capturado", deuda: "una deuda ya capturada", caja_raya: "la caja de la raya", envio: "el flete de un envío a la bodega", "compra del personal": "una compra del personal", "entrada del almacén": "una entrada al almacén", "salida de caja chica": "la caja chica" };

// Qué vende: los conceptos que más se repiten en sus facturas (el resumen guarda los tres primeros de cada una, cortados a 120 letras).
function queVende(facturas) {
  const m = new Map();
  for (const f of facturas) { const t = String(f.resumen.concepto || ""), l = t.split(" · ").map(x => x.trim()).filter(Boolean); if (t.length >= 120 && l.length > 1) l.pop();
    for (const c of l) { const k = normalizar(c), x = m.get(k) || { c, n: 0 }; x.n++; m.set(k, x); } }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 3).map(x => x.c);
}

// Un archivo que se leyó antes de que la app supiera sacarle todo: sin su resumen, un comprobante de pago sin sus pagos, o una factura sin sus
// impuestos ni a cuál cambia.
export const leFaltaLectura = (d) => d.formato === "xml" && !["descartado", "error"].includes(d.estado) && (d.cfdi ? (d.cfdi.tipo === "pago" ? !d.cfdi.pagos : d.cfdi.tipo === "egreso" ? !d.cfdi.aplicaA : d.cfdi.tipo === "ingreso" && d.cfdi.iva === undefined) : !!d.uuid);

//   documentos   bandejaDe(eventos): de cada factura leída queda ahí su resumen, así que sirve en cualquier teléfono
//   lo demás     las listas de la app, tal cual (`{ ...data, documentos }`)
export function facturasPorMeter({ documentos = [], egresos = [], creditos = [], proveedores = [], titulares = [], cajaRaya = null, cajachica = [], envios_bodega = [], compras = [], entradas_inv = [], parcelas = [], cultivos = [], maquinaria = [] } = {}) {
  const propios = titulares.map(t => FOLIO(t.rfc)).filter(Boolean), mio = new Set(propios), facturas = facturasDeLaBandeja(documentos, propios), docsDe = new Map(), gastoDe = new Map(), cancelado = new Map(), deudaDe = new Map();
  for (const d of documentos) { const u = FOLIO(d.cfdi?.uuid || d.uuid); if (u) junta(docsDe, u, d); }
  const porId = new Map(egresos.map(e => [e.id, e])), viva = new Map(vivos(creditos).map(c => [c.id, c]));
  for (const e of egresos) if (e.uuid) (estaCancelado(e) ? cancelado : gastoDe).set(FOLIO(e.uuid), e);
  for (const c of viva.values()) { const u = FOLIO(c.uuid || porId.get(c.egresoId)?.uuid); if (u) deudaDe.set(u, c); }
  const pagosDe = pagosPorFactura(facturas), ultimo = loUltimoDicho(egresos, { parcelas, cultivos, maquinaria }, facturas.filter(f => f.tipo === "ingreso" && f.doc.estado === "descartado")), fichaDe = fichasPorFactura(proveedores), notasDe = new Map();
  // Las que el proveedor cambió por otra: ya no valen. Si la nueva se descartó, la de antes se vuelve a ofrecer.
  const cambiadas = new Set(facturas.filter(f => f.tipo === "ingreso" && f.doc.estado !== "descartado").flatMap(f => (f.sustituye || []).filter(u => u !== f.uuid)));
  // Lo que aquí se explica y no espera nada de nadie, con su porqué: la bandeja no lo cuenta como por atender (`laBandeja`).
  const sinPendiente = new Map(), nada = () => ({ n: 0, monto: 0 }), fuera = { notas: { ...nada(), porque: {} }, anuladas: nada(), cambiadas: nada(), otraMoneda: { n: 0, por: {} }, emitidas: nada(), nomina: nada(), entreTitulares: nada(), otros: nada() }, suma = (x, m) => { x.n++; x.monto = sumarDinero(x.monto, m); }, descartadas = [], deCredito = [], porAplicar = []; let sinBajar = 0, salen = [];

  for (const f of facturas) {
    if (f.tipo === "pago" || gastoDe.has(f.uuid)) continue;                        // el comprobante de pago va con su factura; la que ya es gasto, ya entró
    const total = sumarDinero(f.total || 0), mala = f.doc.estado === "descartado", docs = docsDe.get(f.uuid) || [];
    // Su documento dice en qué gasto quedó y ese gasto aquí no trae su folio (o ni está): se metió en otro teléfono y falta que baje.
    const quedo = mala || f.tipo === "egreso" ? [] : docs.flatMap(d => d.registros || []).filter(r => r.sec === "egresos").map(r => porId.get(r.id)); if (quedo.some(e => e && !estaCancelado(e))) continue; if (quedo.some(e => !e)) { sinBajar++; continue; }
    const x = { uuid: f.uuid, fecha: f.fecha || "", total, folio: [f.serie, f.folio].filter(Boolean).join("-"), concepto: f.concepto || "", iva: f.iva || 0, retenido: f.retenido || 0, emisor: f.emisor, proveedor: fichaDe(f.emisor)?.nombre || f.emisor.nombre || "", receptor: f.receptor, direccion: f.direccion, resumen: f, docId: f.doc.id, docs,
      credito: f.metodoPago === "PPD", pagos: pagosDe.get(f.uuid) || [], deuda: deudaDe.get(f.uuid) || null, cancelado: cancelado.get(f.uuid)?.motivoCancelacion || "", historico: f.doc.estado === "incorporado" && !cancelado.has(f.uuid), motivo: f.doc.motivo, parecida: null, candidatos: [], distintas: [], notas: [], neto: total, cambia: (f.sustituye || []).map(u => gastoDe.get(u)).find(Boolean) || null };
    const noEspera = (porque) => sinPendiente.set(f.uuid, porque);
    if (f.direccion === "nomina") { noEspera("recibo de nómina: lo que se paga al personal ya cuenta"); if (!mala) suma(fuera.nomina, total); }
    else if (f.direccion === "emitida") { if (!mala) suma(fuera.emitidas, total); }
    else if (f.tipo === "egreso" && total > 0 && (!f.moneda || f.moneda === "MXN")) { if (!mala) deCredito.push(x); }
    else if (!["ingreso", "egreso"].includes(f.tipo) || !(total > 0) || !x.fecha) { noEspera("no trae importe: no es un gasto"); if (!mala) suma(fuera.otros, total); }
    else if (f.moneda && f.moneda !== "MXN") { if (!mala) { fuera.otraMoneda.n++; fuera.otraMoneda.por[f.moneda] = sumarDinero(fuera.otraMoneda.por[f.moneda] || 0, total); } }
    else if (mio.has(f.emisor.rfc)) { noEspera("de un titular a otro: no es un gasto del rancho"); if (!mala) suma(fuera.entreTitulares, total); }
    else if (cambiadas.has(f.uuid)) { noEspera("el proveedor la cambió por otra: cuenta la nueva"); if (!mala) suma(fuera.cambiadas, total); }
    else (mala ? descartadas : salen).push(x);
  }

  // LAS NOTAS DE CRÉDITO, cada una a su factura: a la que está por meter le baja antes de meterla; a la que ya es gasto, de un toque (`aplicarNotas`).
  // La que dice varias facturas se reparte entre ellas por lo que vale cada una. Lo que no se puede bajar solo se dice, con su porqué.
  const porFolio = new Map(salen.map(x => [x.uuid, x])), deFolio = new Map(facturas.map(f => [f.uuid, f])), conEntrada = conSuEntrada(entradas_inv), yaNoVale = new Set(deCredito.flatMap(x => x.resumen.sustituye || []));
  for (const x of deCredito) {
    const no = (porque) => sinPendiente.set(x.uuid, porque), suelta = (porque) => { no(porque); suma(fuera.notas, x.total); fuera.notas.porque[porque] = (fuera.notas.porque[porque] || 0) + 1; const k = clavesDe(x.emisor.rfc, x.emisor.nombre)[0]; if (!notasDe.has(k)) notasDe.set(k, nada()); suma(notasDe.get(k), x.total); };
    if (yaNoVale.has(x.uuid)) { no("la cambiaron por otra"); continue; }
    const suyas = (x.resumen.aplicaA || []).map(FOLIO).map(u => { const e = gastoDe.get(u); return { u, e, f: porFolio.get(u), total: deFolio.get(u)?.total ?? e?.totalFactura ?? e?.monto ?? 0 }; });
    if (!suyas.length) { suelta("no dice de cuál factura es"); continue; }
    if (suyas.some(y => !y.f && !y.e && !deFolio.has(y.u))) { suelta("su factura no está aquí"); continue; }
    const montos = repartirDinero(x.total, suyas.map(y => y.total)), ivas = repartirDinero(x.iva, suyas.map(y => y.total)), cuentan = suyas.map((y, i) => ({ ...y, nota: { uuid: x.uuid, folio: x.folio, fecha: x.fecha, monto: montos[i], iva: ivas[i] } })).filter(y => (y.f || y.e) && y.nota.monto > 0);
    const faltan = cuentan.filter(y => !(y.e?.notas || []).some(q => FOLIO(q.uuid) === x.uuid)); if (!faltan.length) { no(cuentan.length ? "ya le bajó a su factura" : "su factura no cuenta aquí"); continue; }
    const deEsa = (y) => (y.e ? y.e.notas || [] : y.f.notas), queda = (y) => sumarDinero(y.total, ...deEsa(y).map(q => -q.monto));
    const mal = faltan.some(y => cent(y.nota.monto) > cent(queda(y))) ? "es mayor que su factura" : faltan.some(y => y.e && conEntrada.has(y.e.id)) ? "su compra ya entró al almacén: corrígele el costo allá"
      : faltan.some(y => y.e && esDerivado(y.e)) ? "su gasto nació en otra pantalla: corrígelo allá" : faltan.some(y => y.e && cent(y.e.monto) !== cent(queda(y))) ? "a su gasto ya le corrigieron el importe" : "";
    if (mal) { suelta(mal); continue; }
    for (const y of faltan) if (y.f) y.f.notas.push(y.nota); else porAplicar.push({ nota: y.nota, egreso: y.e, nombre: y.e.proveedor || x.proveedor });
    if (faltan.every(y => y.f)) no(faltan.length === 1 ? `le baja a la del ${fechaCorta(faltan[0].f.fecha)}` : `les baja a ${faltan.length} facturas`);
  }
  for (const x of salen) { x.neto = sumarDinero(x.total, ...x.notas.map(q => -q.monto)); x.ivaNeto = Math.max(0, sumarDinero(x.iva, ...x.notas.map(q => -q.iva))); }
  for (const x of salen) if (!cent(x.neto)) { suma(fuera.anuladas, x.total); sinPendiente.set(x.uuid, "su nota de crédito la dejó en cero"); }
  salen = salen.filter(x => cent(x.neto));
  marcarParecidas(salen, { egresos, creditos, proveedores, cajaRaya, cajachica, envios: envios_bodega, compras, entradas_inv });

  // Para avisar de lo que quizá se cuente dos veces y no se puede preguntar: las igualitas con otro folio (el XML no dice si a una la cancelaron)
  // y lo que ya se capturó a mano de ese proveedor por otra cantidad (un solo gasto por varias facturas).
  const iguales = new Map(), igual = (rfc, fecha, monto) => [rfc, fecha, cent(monto)].join("|"), cuenta = (k) => iguales.set(k, (iguales.get(k) || 0) + 1); for (const e of gastoDe.values()) cuenta(igual(FOLIO(e.rfcEmisor), e.fecha, e.totalFactura ?? e.monto)); for (const f of salen) cuenta(igual(f.emisor.rfc, f.fecha, f.total));
  const aMano = porClave(delRancho(egresos).filter(e => !e.uuid && !esConsumoDeAlmacen(e)), e => sinRazonSocial(e.proveedor));
  const juntas = (l, pre = "") => {
    const m = new Map(); for (const f of l) junta(m, pre + (clavesDe(f.emisor.rfc, f.emisor.nombre)[0] || "n:?"), f);
    return [...m].map(([clave, fs]) => {
      fs.sort((a, b) => b.fecha.localeCompare(a.fecha) || a.uuid.localeCompare(b.uuid));
      const rfc = fs[0].emisor.rfc || "", escrito = fs.find(f => f.emisor.nombre)?.emisor.nombre || "", nombre = fs.find(f => f.proveedor)?.proveedor || "Proveedor sin nombre", sinPago = fs.filter(f => f.credito && !f.pagos.length && !f.deuda);
      const dichos = pre ? [] : clavesDe(rfc, nombre).concat(clavesDe("", escrito)).map(k => ultimo.get(k)).filter(Boolean).sort((a, b) => (a.cuando < b.cuando ? 1 : -1));
      const igualitas = new Map(); for (const f of fs) { const k = igual(f.emisor.rfc, f.fecha, f.total); if (iguales.get(k) > 1) igualitas.set(k, { fecha: f.fecha, total: f.total, n: iguales.get(k) }); }
      const suyos = new Set(fs.flatMap(f => f.candidatos.map(c => c.registro.id))), desde = sumarDias(fs[fs.length - 1].fecha, -DIAS_DE_HOLGURA), hasta = sumarDias(fs[0].fecha, DIAS_DE_HOLGURA), sinFactura = [...new Set([nombre, escrito].flatMap(x => aMano.get(sinRazonSocial(x)) || []))].filter(e => !suyos.has(e.id) && e.fecha >= desde && e.fecha <= hasta);
      return { clave, rfc, nombre, igualitas: [...igualitas.values()], sinFactura: { n: sinFactura.length, monto: S(sinFactura.map(e => e.monto)) }, n: fs.length, monto: S(fs.map(f => f.neto)), rebaja: { n: new Set(fs.flatMap(f => f.notas.map(q => q.uuid))).size, monto: S(fs.flatMap(f => f.notas.map(q => q.monto))) }, desde: fs[fs.length - 1].fecha, hasta: fs[0].fecha, vende: queVende(fs), facturas: fs, propuesto: dichos[0] || null, delHistorico: fs.filter(f => f.historico).length, sinPago: { n: sinPago.length, monto: S(sinPago.map(f => f.neto)) }, notas: (!pre && notasDe.get(clave)) || nada(), aNombreDe: [...new Set(fs.map(f => f.receptor.nombre || "otra persona"))] };
    }).sort((a, b) => b.monto - a.monto || a.nombre.localeCompare(b.nombre, "es"));
  };
  const suyas = juntas(salen.filter(f => f.direccion !== "ajena")), aparte = juntas(salen.filter(f => f.direccion === "ajena"), "otro:");

  // Los comprobantes de pago de facturas que YA entraron: lo que falta anotarle a su deuda. De la que no está aquí, se dice cuánto es.
  const conocida = new Set(facturas.map(f => f.uuid)), pagos = { porAnotar: [], noCaben: [], sinFactura: nada() };
  for (const [u, l] of pagosDe) {
    const e = gastoDe.get(u); if (!e) { if (!conocida.has(u)) for (const p of l) suma(pagos.sinFactura, p.monto); continue; }
    const c = e.creditoId && viva.get(e.creditoId); if (!c) continue;               // se capturó como pagada: ese dinero ya salió
    const q = pagosQueFaltan(c, l), con = (p) => ({ ...p, creditoId: c.id, nombre: e.proveedor || p.nombre, concepto: e.concepto || "" }); pagos.porAnotar.push(...q.faltan.map(con)); pagos.noCaben.push(...q.noCaben.map(con));
  }
  // Un comprobante de pago nunca se mete solo: va con su factura. Sólo se queda por atender el que trae algo por anotar en Deudas, o por volver a leer.
  const anotar = new Set(pagos.porAnotar.map(p => p.comprobante)); for (const f of facturas) if (f.tipo === "pago" && !anotar.has(f.uuid) && !leFaltaLectura(f.doc)) sinPendiente.set(f.uuid, f.direccion === "emitida" ? "es de una venta del rancho" : (f.pagos || []).some(p => conocida.has(FOLIO(p.uuid)) || gastoDe.has(FOLIO(p.uuid))) ? "va con la factura que pagó" : "su factura no está aquí: súbela y se anota solo");
  const pendientes = new Set(salen.map(f => f.uuid)), porReleer = documentos.filter(d => leFaltaLectura(d) && (d.cfdi?.tipo !== "ingreso" || pendientes.has(FOLIO(d.cfdi.uuid))));
  return { proveedores: suyas, aparte, n: suyas.reduce((t, g) => t + g.n, 0), monto: S(suyas.map(g => g.monto)), nAparte: aparte.reduce((t, g) => t + g.n, 0), montoAparte: S(aparte.map(g => g.monto)), fuera, descartadas: juntas(descartadas), pagos, notas: { porAplicar }, porReleer, sinBajar, sinTitulares: !propios.length, docsDe, pendientes, sinPendiente };
}
// LA BANDEJA COMO SE ENSEÑA (24 dic). Metidas las del año, los comprobantes de pago, las notas de crédito y lo que «Facturas» ya explicó se quedaban «por
// atender» para siempre, sin nada que atender. Se calcula y no se guarda: si llega la factura de aquel pago, vuelve a haber qué hacer y se dice.
export const laBandeja = (documentos = [], lista = null) => (!lista?.sinPendiente.size ? documentos : documentos.map(d => (["propuesto", "por_revisar"].includes(d.estado) && lista.sinPendiente.has(FOLIO(d.cfdi?.uuid || d.uuid)) ? { ...d, estado: "sin_uso" } : d)));
// LO QUE DICE LA BANDEJA de cada factura: de quién es, de cuándo, por cuánto y dónde se mete. Su resumen decía «1 renglón(es) al histórico» mientras arriba
// se pedía meterla. "" = que diga lo de siempre (lo que no es factura, la ya metida, la descartada).
export function queDiceLaBandeja(doc, lista) {
  const c = doc?.cfdi; if (!c || !lista || ["error", "descartado", "incorporado", "duplicado"].includes(doc.estado)) return "";
  const de = c.emisor?.nombre || c.emisor?.rfc || "Proveedor sin nombre", dia = c.fecha ? ` · ${fechaCorta(c.fecha)}` : "";
  if (lista.pendientes.has(FOLIO(c.uuid))) return `${de}${dia} · ${fmt(c.total)} · se mete en "Facturas"`;
  const porque = lista.sinPendiente.get(FOLIO(c.uuid));
  if (doc.clase === "cfdi_pago") return `Comprobante de pago de ${de}${dia} · ${porque || "va con la factura que pagó"}`;
  if (c.tipo === "egreso" && doc.clase === "cfdi_gasto") return `Nota de crédito de ${de}${dia} · ${fmt(c.total)} · ${porque || 'se aplica en "Facturas"'}`;
  return porque ? `${de}${dia} · ${fmt(c.total)} · ${porque}` : "";
}

/* ════════════ 3 · LO QUE SE HA CONTESTADO ════════════ */
//   dicho   { [clave del proveedor]: { destino, pagadas, mismas }, [folio de una factura]: { destino, pagada, es } }
// Lo de la factura manda sobre lo de su proveedor, y eso sobre lo propuesto. Devuelve qué se va a hacer con ella, o qué falta decir.
// Lo que se parece a algo que ya cuenta espera a que alguien diga si es lo mismo, aunque no quede duda: dos compras iguales existen.
//   hace    gasto · fiado (en la deuda `con`, si ya la hay) · ligar (al gasto `con`) · descartar · ya_contada
//   falta   destino · pago · parecida · despues
export function loDicho(f, grupo, dicho = {}) {
  const g = dicho[grupo.clave] || {}, x = dicho[f.uuid] || {}, propone = !x.destino && !g.destino && grupo.propuesto?.valor, destino = x.destino || g.destino || propone || "", dice = { destino, propuesta: !!propone };
  if (destino === "despues") return { falta: "despues" };
  if (NO_CUENTA[destino]) return { hace: "descartar", ...dice };
  const p = f.parecida, es = x.es || (p ? { true: "misma", false: "otra" }[g.mismas] : "otra");
  if (!es) return { falta: "parecida", ...dice };
  if (es !== "otra") {
    if (es === "misma" && p.de === "deuda") return destino ? { hace: "fiado", con: p.id, ...dice } : { falta: "destino" };
    if (es === "misma" && p.de !== "gasto") return { hace: "ya_contada", ...dice };
    if (es === "misma" && p.sinDestino && !destino) return { falta: "destino" };     // ese gasto tampoco dice para qué fue
    return { hace: "ligar", con: es === "misma" ? p.id : es, ...dice };
  }
  if (!destino) return { falta: "destino" };
  if (!f.credito) return { hace: "gasto", ...dice };
  if (f.pagos.length || f.deuda) return { hace: "fiado", ...dice };
  const pagada = x.pagada ?? g.pagadas; return pagada == null ? { falta: "pago", ...dice } : { hace: pagada ? "gasto" : "fiado", ...dice };
}
// Las cuentas del botón «Meter N facturas ($X)» y lo que falta contestar, en total y por proveedor. No busca nada: sólo cuenta.
export function revisarDicho(lista, dicho = {}) {
  const cero = () => ({ nuevas: 0, monto: 0, ligar: 0, descartar: 0, yaContadas: 0, propuestas: 0, faltan: 0, montoQueFalta: 0, faltaDestino: 0, faltaPago: 0, faltaParecida: 0 }), t = cero(), grupos = new Map(), FALTA = { destino: "faltaDestino", pago: "faltaPago", parecida: "faltaParecida" };
  for (const [l, mias] of [[lista.proveedores, true], [lista.aparte, false]]) for (const g of l) {
    const x = cero(); grupos.set(g.clave, x);
    for (const f of g.facturas) { const d = loDicho(f, g, dicho); for (const y of [x, t]) {
      if (d.hace && d.propuesta) y.propuestas++;
      if (d.hace === "gasto" || d.hace === "fiado") { y.nuevas++; y.monto += cent(f.neto); }
      else if (d.hace) y[d.hace === "ya_contada" ? "yaContadas" : d.hace]++;
      else if (y === x || mias) { y.faltan++; y.montoQueFalta += cent(f.neto); if (FALTA[d.falta]) y[FALTA[d.falta]]++; } } }
  }
  for (const y of [t, ...grupos.values()]) { y.monto /= 100; y.montoQueFalta /= 100; }
  return { ...t, hacer: t.nuevas + t.ligar + t.descartar + t.yaContadas, grupos };
}

// Lo contestado que todavía hace falta: de lo que sigue por meter (`hechas`: los folios que se acaban de meter) y con destinos que siguen
// existiendo. La pantalla lo guarda en el aparato para que no se pierda a media lista; lo ya metido no contesta por las que lleguen después.
export function dichoQueSigue(dicho, lista, { hechas = new Set(), ...data } = {}) {
  const hay = new Set([...valoresDe(menuDeDestinos(data)), ...Object.keys(NO_CUENTA), "despues"]), r = {};
  for (const g of [...lista.proveedores, ...lista.aparte]) {
    const quedan = g.facturas.filter(f => !hechas.has(f.uuid)); if (!quedan.length) continue;
    for (const k of [g.clave, ...quedan.map(f => f.uuid)]) { const { destino, ...mas } = dicho?.[k] || {}, x = { ...(hay.has(destino) ? { destino } : {}), ...mas }; if (Object.keys(x).length) r[k] = x; }
  }
  return r;
}

/* ════════════ 4 · METERLAS ════════════ */
// El sobre de lo que se guarda: identificadores que salen del folio (o del documento) y no pisan a uno cancelado, y los documentos cerrados.
function sobre({ egresos = [], creditos = [], eventos = [], quien, hoy, cuando, azar }) {
  const ids = new Set([...egresos, ...creditos, ...eventos].map(x => x.id)), sello = { quien, cuando, fecha: hoy, azar }, cerrados = [];
  const nace = (id) => { let y = id; for (let v = 2; ids.has(y); v++) y = `${id}-v${v}`; ids.add(y); return y; }, hecho = (e, id) => cerrados.push({ ...e, id: nace(id) });
  return { sello, nace, eventos: cerrados,
    // El documento queda cerrado con el registro que le tocó. `confirmarIncorporacion` arma los dos; si el registro ya existía, sólo cierra.
    cierra: (doc, registros) => { const r = confirmarIncorporacion({ doc: { ...doc, estado: "" }, resultado: { propuestas: [] }, complemento: true, ...sello }), e = r.eventos[0]; hecho({ ...e, datos: { ...e.datos, registros } }, `inc-${doc.id}`); },
    cierraCon: (doc, evento) => hecho(evento, `inc-${doc.id}`),
    // Uno que ya se había metido (al histórico, o a un gasto que se canceló) también se descarta: lo que generó no cuenta.
    descarta: (doc, motivo) => { const r = descartarDocumento({ doc: { ...doc, estado: "" }, motivo, ...sello }); if (r.ok) hecho(r.evento, `desc-${doc.id}`); } };
}
const abierto = (d) => !["incorporado", "descartado"].includes(d.estado);
// CANCELAR UN GASTO DE FACTURA, con lo que le toca a su deuda (`cambiosConEl`, lo mismo que al cancelarlo en Finanzas). Los pagos que salieron de
// su comprobante se van con ella. Si alguien le abonó a mano, ahí hay dinero que otra persona anotó: `queda`, y la deuda no se toca.
function tachar(e, motivo, { egresos, creditos, quien, cuando }) {
  const firma = { quien: quien?.nombre || quien?.id || "—", cuando }, c = e.creditoId ? vivos(creditos).find(x => x.id === e.creditoId) : null, queda = c && vivos(c.abonos || []).some(a => !a.deComprobante) ? c : null;
  const suya = c && !queda ? cambiosConEl("egresos", e, { egresos, creditos: [{ ...c, abonos: [] }] }, { motivo, ...firma }).map(x => ({ ...x, antes: c, item: { ...x.item, abonos: c.abonos || [] } })) : [];
  return { queda, ops: [{ sec: "egresos", item: marcarCancelado(e, { motivo, ...firma }) }, ...suya].map(x => ({ tipo: "upd", sec: x.sec, item: x.item })), bitacora: [{ sec: "egresos", registro: e, motivo }, ...suya.filter(x => x.accion).map(x => ({ sec: x.sec, registro: x.antes, motivo: motivoPorLaOtra("egresos", motivo) }))] };
}
// LA NOTA DE CRÉDITO LE BAJA A SU GASTO, que queda en lo que de verdad costó y dice cuánto era y qué nota le bajó. Lo suyo (la deuda) baja igual que al
// corregirlo en Finanzas (`corregirConEl`). Un abono de más queda a favor: eso es lo que pasó.
const comoNotas = (notas) => notas.map(({ uuid, folio, fecha, monto, iva }) => ({ uuid, ...(folio ? { folio } : {}), fecha, monto, ...(iva ? { iva } : {}) }));
function bajarNotas(e, notas, { creditos = [], egresos = [] } = {}) {
  const l = comoNotas(notas), menos = (de, que) => sumarDinero(de, ...l.map(x => -(x[que] || 0)));
  const egreso = { ...e, monto: menos(e.monto, "monto"), ...(e.iva ? { iva: Math.max(0, menos(e.iva, "iva")) } : {}), totalFactura: e.totalFactura ?? e.monto, notas: [...(e.notas || []), ...l] };
  return { egreso, suyo: corregirConEl("egresos", e, egreso, { creditos, egresos }) };
}
const yaTieneAbonos = (c, nombre) => `La deuda de ${fmt(c.monto)} con ${c.proveedor || nombre} ya tiene abonos que alguien anotó`;
function conSusPagos(credito, pagos, { quien }) {
  const { faltan, noCaben } = pagosQueFaltan(credito, pagos); let c = credito; const hechos = [];
  for (const p of faltan) { const r = abonarDeuda(c, { id: p.id, monto: p.monto, fecha: p.fecha, nota: "Según su comprobante de pago", quien, extra: { deComprobante: p.comprobante } }); if (r.ok) { c = r.credito; hechos.push(p); } }
  return { credito: c, hechos, noCaben };
}
export function meterFacturas(lista, dicho, { egresos = [], creditos = [], proveedores = [], maquinaria = [], entradas_inv = [], eventos = [], quien, hoy, cuando, azar, conFicha = true }) {
  const b = sobre({ egresos, creditos, eventos, quien, hoy, cuando, azar }), por = new Map(egresos.map(e => [e.id, e])), ligados = new Set(), comprobantes = new Map(), usadas = new Map(), hechas = new Set(), quitadas = new Set(), ops = [], bitacora = [], noEntraron = [], conEntrada = conSuEntrada(entradas_inv), r = { metidas: 0, monto: 0, ligadas: 0, fiadas: 0, cambiadas: 0, descartadas: 0, yaContadas: 0, abonos: { n: 0, monto: 0 }, rebajado: 0 }; let fichas = proveedores;
  const conSuNota = (f, id) => { for (const q of f.notas) { junta(usadas, q.uuid, id); r.rebajado = sumarDinero(r.rebajado, q.monto); } };
  const loDijo = { clasificadoPor: { id: quien?.id || "", nombre: quien?.nombre || "", fecha: hoy } };
  for (const g of [...lista.proveedores, ...lista.aparte]) for (const f of g.facturas) {
    const d = loDicho(f, g, dicho); if (!d.hace) continue;
    const no = (dice) => noEntraron.push({ uuid: f.uuid, nombre: g.nombre, fecha: f.fecha, total: f.total, dice }), suDoc = f.docs.find(x => x.id === f.docId) || { id: f.docId, nombre: "" }, copias = f.docs.filter(x => x.id !== f.docId && abierto(x)), u = bajo(f.uuid);
    if (d.hace === "descartar" || d.hace === "ya_contada") {
      hechas.add(f.uuid);
      const motivo = d.hace === "descartar" ? NO_CUENTA[d.destino] : `Ya está contada en ${DONDE_YA_CUENTA[f.parecida.de]}: ${f.parecida.que || "sin concepto"}, ${fechaCorta(f.parecida.fecha)}`;
      for (const x of f.docs) if (x.estado !== "descartado") b.descarta(x, motivo); r[d.hace === "descartar" ? "descartadas" : "yaContadas"]++; continue;
    }
    // La que ésta cambia ya estaba metida: al entrar la nueva, aquélla se cancela. Si no se puede cancelar sola, la nueva espera.
    const vieja = f.cambia && !quitadas.has(f.cambia.id) ? f.cambia : null, quita = vieja && !atado(vieja, conEntrada) ? tachar(vieja, `La cambió la factura ${f.folio || f.uuid.slice(0, 8)}`, { egresos, creditos, quien, cuando }) : null, quitar = () => { if (quita) { ops.push(...quita.ops); bitacora.push(...quita.bitacora); quitadas.add(vieja.id); r.cambiadas++; } };
    if (vieja && !quita) { no("La factura que ésta cambia ya tiene su entrada en el almacén o nació en otra pantalla: corrígela allá."); continue; }
    if (quita?.queda) { no(`${yaTieneAbonos(quita.queda, g.nombre)}: revísala en Deudas antes de cambiar la factura.`); continue; }
    if (d.hace === "ligar") {
      const e = por.get(d.con); if (ligados.has(d.con)) { no("Ese gasto ya se ligó a otra factura."); continue; }
      const yaSin = f.notas.length > 0 && cent(e?.monto) === cent(f.neto), x = ligarFactura(yaSin ? { ...f, total: f.neto, iva: f.ivaNeto } : f, e, { quien, fecha: hoy, criterio: f.candidatos.find(c => c.registro.id === d.con)?.criterio || "" }); if (!x.ok) { no(x.dice); continue; }   // `yaSin`: se capturó ya sin su nota de crédito
      const con = !destinoDeGasto(e) && d.destino ? conDestino({ ...e, ...x.cambio }, d.destino, { maquinaria }) : null;   // el que nadie había dicho para qué fue toma lo que se contestó
      let item = con?.ok ? { ...con.egreso, ...loDijo } : { ...e, ...x.cambio };
      if (yaSin) { item = { ...item, totalFactura: f.total, notas: comoNotas(f.notas) }; for (const q of f.notas) junta(usadas, q.uuid, d.con); }
      else if (f.notas.length && !atado(e, conEntrada)) { const b2 = bajarNotas(item, f.notas, { creditos, egresos }); item = b2.egreso; ops.push(...b2.suyo.map(y => ({ tipo: "upd", sec: y.sec, item: y.item }))); conSuNota(f, d.con); }
      quitar(); ligados.add(d.con); hechas.add(f.uuid); ops.push({ tipo: "upd", sec: "egresos", item }); r.ligadas++;
      for (const doc of [suDoc, ...copias]) b.cierra(doc, [{ sec: "egresos", id: d.con }]); continue;
    }
    if (f.fecha > hoy) { no("Su fecha todavía no ha llegado."); continue; }
    const pre = conDestino({ concepto: f.concepto, _importado: {} }, d.destino, { maquinaria }); if (!pre.ok) { no(pre.dice); continue; }
    const id = b.nace(`eg-cfdi-${u}`), c = confirmarIncorporacion({ doc: { ...suDoc, estado: "" }, resultado: { propuestas: [{ destino: "egresos", accion: "agregar", llave: `uuid:${f.uuid}`, datos: { ...gastoDeFactura(f.resumen), monto: f.total, proveedor: g.nombre } }] }, ...b.sello, nuevoId: () => id });
    let egreso = { ...conDestino(c.registros[0].item, d.destino, { maquinaria }).egreso, destino: "rancho", ...loDijo, ...(f.distintas.length ? { distintoDe: f.distintas } : {}) };   // ya se dijo que no es lo de la caja de la raya
    if (d.hace === "fiado") {
      // La deuda que ya estaba (la que alguien anotó, o la que se quedó viva porque ya tenía abonos cuando se canceló su gasto): es ésa, no otra.
      const deuda = f.deuda || (d.con && creditos.find(x => x.id === d.con)), yaSin = deuda && f.notas.length > 0 && cent(deuda.monto) === cent(f.neto); if (yaSin) egreso = bajarNotas(egreso, f.notas).egreso;   // esa deuda ya no trae lo de la nota
      const q = gastoFiado(egreso, { proveedores: fichas, creditos, quien, hoy, conFicha, condiciones: `Factura ${f.folio || f.uuid.slice(0, 8)}, a crédito`, deudaYaCapturada: deuda ? { ...deuda, egresoId: null } : null });
      if (!q.ok) { no(q.dice); continue; }
      for (const o of q.ops) if (o.sec === "proveedores") { const ficha = { ...o.item, ...(f.emisor.rfc ? { rfc: f.emisor.rfc } : {}) }; fichas = [...fichas, ficha]; ops.push({ ...o, item: ficha }); }
      const { credito } = q, tipo = deuda ? "upd" : "add"; egreso = q.egreso;
      // Primero los pagos y luego la nota: lo pagado completo cabe, y lo que se pagó de más queda a favor.
      const p = conSusPagos(credito, f.pagos, { quien }), baja = f.notas.length && !yaSin ? bajarNotas(egreso, f.notas, { creditos: [p.credito], egresos: [egreso] }) : null; if (baja) egreso = baja.egreso;
      ops.push({ tipo, sec: "creditos", item: baja?.suyo[0]?.item || p.credito }); r.fiadas++;
      for (const x of p.hechos) { r.abonos.n++; r.abonos.monto = sumarDinero(r.abonos.monto, x.monto); junta(comprobantes, x.comprobante, credito.id); }
    }
    if (f.notas.length) { if (!egreso.notas) egreso = bajarNotas(egreso, f.notas).egreso; conSuNota(f, id); }
    quitar(); ops.push({ tipo: "add", sec: "egresos", item: egreso }); b.cierraCon(suDoc, c.eventos[0]); for (const x of copias) b.cierra(x, [{ sec: "egresos", id }]);
    hechas.add(f.uuid); r.metidas++; r.monto = sumarDinero(r.monto, f.neto);
  }
  cerrarComprobantes(lista, comprobantes, b); cerrarNotas(lista, usadas, b);
  const algo = r.metidas + r.ligadas + r.descartadas + r.yaContadas > 0;
  return { ok: algo, dice: algo ? "" : noEntraron[0]?.dice || "No hay nada que meter: falta decir para qué fueron.", ops, eventos: b.eventos, bitacora, ...r, hechas, noEntraron };
}
// El comprobante de pago ya hizo lo suyo: sale de la bandeja, con las deudas que abonó.
const cerrarComprobantes = (lista, comprobantes, b) => { for (const [u, ids] of comprobantes) for (const x of lista.docsDe.get(u) || []) if (abierto(x)) b.cierra(x, [...new Set(ids)].map(id => ({ sec: "creditos", id }))); };
const cerrarNotas = (lista, usadas, b) => { for (const [u, ids] of usadas) for (const x of lista.docsDe.get(u) || []) if (abierto(x)) b.cierra(x, [...new Set(ids)].map(id => ({ sec: "egresos", id }))); };

// Las notas de crédito que llegaron cuando su factura ya era un gasto: le bajan a él y a su deuda.
export function aplicarNotas(lista, { creditos = [], egresos = [], eventos = [], quien, hoy, cuando, azar }) {
  const b = sobre({ egresos, creditos, eventos, quien, hoy, cuando, azar }), por = new Map(), usadas = new Map(), ops = new Map(); let n = 0, monto = 0, deudas = creditos;
  for (const x of lista.notas.porAplicar) junta(por, x.egreso.id, x);
  for (const l of por.values()) {
    const r = bajarNotas(l[0].egreso, l.map(x => x.nota), { creditos: deudas, egresos }); ops.set(r.egreso.id, { tipo: "upd", sec: "egresos", item: r.egreso });
    for (const y of r.suyo) { ops.set(y.item.id, { tipo: "upd", sec: y.sec, item: y.item }); deudas = deudas.map(c => (c.id === y.item.id ? y.item : c)); }
    for (const x of l) { junta(usadas, x.nota.uuid, r.egreso.id); monto = sumarDinero(monto, x.nota.monto); }
  }
  n = usadas.size; cerrarNotas(lista, usadas, b); return { ok: n > 0, dice: n ? "" : "No hay notas de crédito por aplicar.", ops: [...ops.values()], eventos: b.eventos, n, monto };
}

// Lo que quedó, en palabras.
export function dichoDeLoMetido(r) {
  const l = [r.metidas && (r.metidas === 1 ? `Quedó 1 factura por ${fmt(r.monto)}, en su fecha.` : `Quedaron ${r.metidas} facturas por ${fmt(r.monto)}, cada una en su fecha.`), r.fiadas && `${s(r.fiadas, "era a crédito: está", "a crédito: están")} también en Deudas${r.abonos.n ? `, con ${s(r.abonos.n, "pago", "pagos")} por ${fmt(r.abonos.monto)}` : ""}.`, r.rebajado > 0 && `Ya van restados ${fmt(r.rebajado)} de sus notas de crédito.`,
    r.ligadas && `${s(r.ligadas, "ya estaba capturada: sólo se le puso su factura", "ya estaban capturadas: sólo se les puso su factura")}.`, r.yaContadas && `${s(r.yaContadas, "ya contaba por otro lado: no se metió", "ya contaban por otro lado: no se metieron")}.`, r.cambiadas && `${s(r.cambiadas, "cambió a otra que ya estaba: aquélla se canceló", "cambiaron a otras que ya estaban: aquéllas se cancelaron")}.`, r.descartadas && `${s(r.descartadas, "quedó descartada: no cuenta", "quedaron descartadas: no cuentan")}.`];
  return l.filter(Boolean).join(" ") + (r.noEntraron?.length ? ` No ${r.noEntraron.length === 1 ? "entró 1" : `entraron ${r.noEntraron.length}`}: ${[...new Set(r.noEntraron.map(x => `${x.nombre}, ${fmt(x.total)}: ${x.dice}`))].slice(0, 3).join(" ")}` : "");
}

// Los pagos que llegaron después que su factura: se le abonan a su deuda.
export function anotarPagos(lista, { creditos = [], egresos = [], eventos = [], quien, hoy, cuando, azar }) {
  const b = sobre({ egresos, creditos, eventos, quien, hoy, cuando, azar }), por = new Map(), comprobantes = new Map(), ops = []; let n = 0, monto = 0;
  for (const p of lista.pagos.porAnotar) junta(por, p.creditoId, p);
  for (const [id, pagos] of por) {
    const c = creditos.find(x => x.id === id); if (!c || estaCancelado(c)) continue; const r = conSusPagos(c, pagos, { quien }); if (!r.hechos.length) continue;
    ops.push({ tipo: "upd", sec: "creditos", item: r.credito }); for (const p of r.hechos) { n++; monto = sumarDinero(monto, p.monto); junta(comprobantes, p.comprobante, id); }
  }
  cerrarComprobantes(lista, comprobantes, b);
  return n ? { ok: true, ops, eventos: b.eventos, n, monto } : { ok: false, dice: "No hay pagos por anotar.", ops: [], eventos: [], n: 0, monto: 0 };
}

/* ════════════ 5 · CORREGIR LO QUE YA SE METIÓ ════════════ */
// Un gasto que ya movió el almacén, o que nació en otra pantalla (la caja chica, una aplicación, una solicitud), se corrige allá: aquí
// quedaría diciendo una cosa y su otra mitad, otra.
const atado = (e, conEntrada) => conEntrada.has(e.id) || esDerivado(e);
const conSuEntrada = (entradas_inv) => new Set((entradas_inv || []).map(x => x.egresoId).filter(Boolean));
// Todo gasto con factura que cuenta, por proveedor, haya entrado por donde haya entrado.
export function facturasMetidas({ egresos = [], entradas_inv = [] } = {}) {
  const conEntrada = conSuEntrada(entradas_inv), m = new Map();
  for (const e of delRancho(egresos)) if (e.uuid) junta(m, clavesDe(e.rfcEmisor, e.proveedor)[0] || "n:?", e);
  return [...m].map(([clave, gastos]) => {
    gastos.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(a.id).localeCompare(String(b.id)));
    const por = new Map(); for (const e of gastos) junta(por, destinoDeGasto(e), e);
    const destinos = [...por].map(([valor, l]) => ({ valor, n: l.length, monto: S(l.map(e => e.monto)) })).sort((a, b) => b.monto - a.monto);
    return { clave, rfc: gastos[0].rfcEmisor || "", nombre: gastos.find(e => e.proveedor)?.proveedor || "Proveedor sin nombre", n: gastos.length, monto: S(gastos.map(e => e.monto)), valor: destinos.length === 1 ? destinos[0].valor : "", destinos, fijas: gastos.filter(e => atado(e, conEntrada)).length, gastos };
  }).sort((a, b) => b.monto - a.monto || a.nombre.localeCompare(b.nombre, "es"));
}
// Del histórico, lo que sigue siendo sólo consulta: la factura que ya es gasto se ve en Finanzas, no ahí.
export function historicoSinMetidas(historico = [], egresos = []) { const ya = new Set(vivos(egresos).map(e => FOLIO(e.uuid)).filter(Boolean)); return historico.filter(h => !h.uuid || !ya.has(FOLIO(h.uuid))); }
const nota = (fijas) => (fijas ? ` ${fijas} no se ${fijas === 1 ? "cambió: ya tiene" : "cambiaron: ya tienen"} su entrada en el almacén o ${fijas === 1 ? "nació" : "nacieron"} en otra pantalla.` : "");
export function cambiarDestino(gastos, valor, { maquinaria = [], entradas_inv = [], quien, hoy }) {
  const conEntrada = conSuEntrada(entradas_inv), ops = []; let fijas = 0;
  for (const e of gastos) {
    if (destinoDeGasto(e) === valor) continue; if (atado(e, conEntrada)) { fijas++; continue; }
    const r = conDestino(e, valor, { maquinaria }); if (!r.ok) return { ok: false, dice: r.dice, ops: [], n: 0, fijas };
    ops.push({ tipo: "upd", sec: "egresos", item: { ...r.egreso, clasificadoPor: { id: quien?.id || "", nombre: quien?.nombre || "", fecha: hoy } } });
  }
  return { ok: true, ops, n: ops.length, fijas, dice: `${ops.length ? `Se cambiaron ${s(ops.length, "gasto", "gastos")}: el importe y la fecha son los mismos.` : "No hubo nada que cambiar."}${nota(fijas)}` };
}
// Ya había entrado y no cuenta (no es del rancho, o la cancelaron: NO_CUENTA): se cancela su gasto con lo suyo (`tachar`) y la factura queda
// descartada, para que no se vuelva a ofrecer. `bitacora`: lo que hay que dejar anotado.
export function quitarDeLasCuentas(gastos, porque, { documentos = [], egresos = [], creditos = [], entradas_inv = [], eventos = [], quien, hoy, cuando, azar }) {
  const b = sobre({ egresos, creditos, eventos, quien, hoy, cuando, azar }), motivo = NO_CUENTA[porque], conEntrada = conSuEntrada(entradas_inv), docsDe = porClave(documentos, d => FOLIO(d.cfdi?.uuid || d.uuid)), ops = [], bitacora = [], quedan = []; let n = 0, fijas = 0;
  if (!motivo) return { ok: false, dice: "Falta decir por qué no cuenta.", ops, eventos: [], bitacora, quedan, n, fijas };
  for (const e of gastos) {
    if (estaCancelado(e)) continue; if (atado(e, conEntrada)) { fijas++; continue; }
    const t = tachar(e, motivo, { egresos, creditos, quien, cuando }); ops.push(...t.ops); bitacora.push(...t.bitacora); n++; if (t.queda) quedan.push(`${yaTieneAbonos(t.queda, e.proveedor)}: se queda. Revísala en Deudas.`);
    for (const x of docsDe.get(FOLIO(e.uuid)) || []) if (x.estado !== "descartado") b.descarta(x, motivo);
  }
  return { ok: n > 0, ops, eventos: b.eventos, bitacora, quedan, n, fijas, dice: `${n ? `Se ${n === 1 ? "canceló 1 gasto" : `cancelaron ${n} gastos`}: ${motivo.toLowerCase()}.` : "No se canceló nada."}${nota(fijas)}${quedan.length ? ` ${quedan.join(" ")}` : ""}` };
}
// Sí era del rancho: se cancela lo que la descartó y la factura vuelve a salir por meter.
export function regresarDescartadas(facturas, { eventos = [], quien, cuando }) {
  const docs = new Set(facturas.flatMap(f => f.docs.map(d => d.id))), ops = [];
  for (const e of eventos) if (e.tipo === T_DOC.descartado && docs.has(e.datos?.docId) && estaVigente(e)) { const r = cancelarEvento(e, { motivo: "Sí es del rancho", quien, cuando }); if (r.ok) ops.push({ tipo: "upd", sec: "eventos", item: r.evento }); }
  return { ok: ops.length > 0, ops, eventos: [], dice: ops.length ? `${s(facturas.length, "factura vuelve", "facturas vuelven")} a salir por meter.` : "No hay nada que regresar." };
}
