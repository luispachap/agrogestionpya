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
//   · NADA DOS VECES. Una por folio fiscal; si parece un gasto ya capturado sin folio (mismo importe, siete días) se liga a ése; si parece
//     algo que ya cuenta por otro lado (la caja de la raya, una compra del personal, una entrada al almacén) se avisa, y no entra hasta
//     que alguien diga si es lo mismo. Todo identificador sale del folio fiscal: dos teléfonos sin señal la meten una vez.
//   · No entran: lo que está en otra moneda, las notas de crédito, lo que emitió el rancho, la nómina y lo que un titular le factura a
//     otro (es dinero que cambia de bolsa). Se dice cuántas y por cuánto. Lo que está a nombre de otro RFC va aparte y sin proponer.
//   · Nada se borra: lo que no es del rancho se descarta con ese motivo (o se cancela, si ya había entrado) y se puede regresar.
//  El gasto, la deuda, el abono y la liga los arman las funciones de siempre. La pantalla (src/partes/facturas.jsx) sólo enseña y pregunta.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { sumarDinero, vivos, delRancho, estaCancelado, marcarCancelado, saldoCredito, diasEntre, fichaDeProveedor, fechaCorta, fmt } from "./calculos.js";
import { normalizar } from "./lectura.js";
import { confirmarIncorporacion, descartarDocumento, gastoDeFactura, categoriaDe, corto, T_DOC } from "./importacion.js";
import { facturasDeLaBandeja, candidatosPara, nombreDelGasto, ligarFactura, DIAS_DE_HOLGURA } from "./cruceSat.js";
import { gastoFiado, abonarDeuda, recibioDinero, motivoPorLaOtra, PARA_QUE_FUE } from "./deudas.js";
import { gastoDeMaquina } from "./equipos.js";
import { claseDeInsumo, esConsumoDeAlmacen } from "./resultado.js";
import { gastosDeOtrasPantallas } from "./dineroMovido.js";
import { posibleDuplicado } from "./compras.js";
import { costoAFinanzas } from "./almacen.js";
import { cancelarEvento, estaVigente } from "./eventos.js";
import { enUso, rotuloDeParcela } from "./facilidad.js";
import { esDerivado } from "./repetidos.js";

export const MOTIVO_AJENA = "No es del rancho";
const FOLIO = (u) => String(u || "").toUpperCase(), bajo = (u) => String(u || "").toLowerCase(), cent = (m) => Math.round((Number(m) || 0) * 100);
const junta = (m, k, x) => { if (!m.has(k)) m.set(k, []); m.get(k).push(x); }, S = (l) => sumarDinero(l.map(x => Number(x) || 0));
const porImporte = (l, de) => { const m = new Map(); for (const x of l) { const c = cent(de(x)); if (c > 0) junta(m, c, x); } return m; };
const s = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ════════════ 1 · ¿PARA QUÉ FUE? ════════════ */
// Una respuesta es un texto corto: "general", "almacen", "ajena" (no es del rancho), "despues", o la clase con su cuál: "parcela:p1",
// "cultivo:Ajo", "maquina:m1". El mismo menú contesta por todas las de un proveedor, por una sola, y corrige lo ya metido.
export const PARA_QUE = { general: "Uso general del rancho", almacen: "Entró al almacén", cultivo: "Se usó en un cultivo (sin saber en qué parcela)", parcela: "Se usó en una parcela", maquina: "Fue para una máquina o vehículo", ajena: MOTIVO_AJENA };
const partir = (v) => { const t = String(v || ""), i = t.indexOf(":"); return i < 0 ? [t, ""] : [t.slice(0, i), t.slice(i + 1)]; };
export function menuDeDestinos({ parcelas = [], ranchos = [], cultivos = [], maquinaria = [] } = {}) {
  const grupos = [["cultivo", (cultivos || []).map(c => [`cultivo:${c.nombre}`, c.nombre])], ["parcela", enUso(parcelas).map(p => [`parcela:${p.id}`, rotuloDeParcela(p, ranchos)])], ["maquina", enUso(maquinaria).map(m => [`maquina:${m.id}`, m.nombre])]];
  return { sueltas: ["general", "almacen"].map(k => [k, PARA_QUE[k]]), grupos: grupos.filter(([, l]) => l.length).map(([que, opciones]) => ({ que, nombre: PARA_QUE[que], opciones })) };
}
const valoresDe = (data) => { const m = menuDeDestinos(data); return new Set([...m.sueltas, ...m.grupos.flatMap(g => g.opciones)].map(o => o[0])); };
// Cómo se dice un destino, también el de algo que ya no está en el menú (una parcela que se dejó de rentar).
export function nombreDeDestino(valor, { parcelas = [], maquinaria = [] } = {}) {
  const [que, cual] = partir(valor), de = (l, sin) => (l || []).find(x => x.id === cual)?.nombre || sin;
  return que === "parcela" ? de(parcelas, "una parcela") : que === "maquina" ? de(maquinaria, "una máquina") : que === "cultivo" ? `${cual}, sin saber en qué parcela` : PARA_QUE[que] || "";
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
const queEs = (e) => { const c = categoriaDe(e.concepto); return c === "otro" ? categoriaDe(e.proveedor) : c; };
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
const clavesDe = (rfc, nombre) => [rfc ? `rfc:${FOLIO(rfc)}` : "", corto(nombre) ? `n:${corto(nombre)}` : ""].filter(Boolean);
// COMO LA VEZ PASADA: lo último que se dijo de cada proveedor, en un gasto suyo que siga contando. «Lo último» es cuándo se dijo, no la
// fecha de la factura. No se propone una parcela o una máquina que ya no se usa.
function loUltimoDicho(egresos, { parcelas, cultivos, maquinaria }) {
  const hay = valoresDe({ parcelas, cultivos, maquinaria }), m = new Map();
  for (const e of delRancho(egresos)) {
    const claves = clavesDe(e.rfcEmisor, e.proveedor); if (!claves.length || esConsumoDeAlmacen(e)) continue;
    const valor = destinoDeGasto(e); if (!hay.has(valor)) continue;
    const cuando = [e.clasificadoPor?.fecha || e._importado?.importado || e.fecha, e.fecha, e.id].join("|");
    for (const k of claves) if (!m.has(k) || cuando > m.get(k).cuando) m.set(k, { valor, cuando, fecha: e.fecha || "", concepto: e.concepto || "" });
  }
  return m;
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
// LO QUE SE PARECE A ALGO QUE YA CUENTA. Un gasto capturado sin folio (se liga a él), una deuda que se quedó sin su gasto (la factura es ese
// gasto y la deuda es la misma) o dinero que cuenta por otro lado. Cada uno tapa UNA factura, la más cercana en fecha. Va de entrada como «es
// la misma» sólo si no hay duda: un gasto, una factura y el nombre coincide.
function marcarParecidas(facturas, { egresos, creditos, cajaRaya, cajachica, compras, entradas_inv }) {
  const libres = porImporte(vivos(egresos).filter(e => !e.uuid && !esConsumoDeAlmacen(e)), e => e.monto), pares = [], veces = new Map(), tomados = new Set();
  for (const f of facturas) {
    f.candidatos = candidatosPara(f, libres.get(cent(f.total)) || [], { nombreDe: nombreDelGasto, importeDe: (e) => e.monto });
    for (const c of f.candidatos) { pares.push({ f, c }); veces.set(c.registro.id, (veces.get(c.registro.id) || 0) + 1); }
  }
  pares.sort((a, b) => (!!b.c.nombre - !!a.c.nombre) || a.c.dias - b.c.dias || a.f.fecha.localeCompare(b.f.fecha) || a.f.uuid.localeCompare(b.f.uuid));
  for (const { f, c } of pares) {
    const e = c.registro; if (f.parecida || tomados.has(e.id)) continue; tomados.add(e.id);
    f.parecida = { de: "gasto", id: e.id, fecha: e.fecha, que: e.concepto || e.proveedor || "un gasto", criterio: c.criterio, sinDestino: !destinoDeGasto(e), seguro: !!c.nombre && f.candidatos.length === 1 && veces.get(e.id) === 1 };
  }
  const raya = porImporte(gastosDeOtrasPantallas({ cajaRaya, egresos, cajachica }).cuentan.filter(g => g.de === "caja_raya"), g => g.monto), delPersonal = porImporte(compras, c => c.monto), entradas = porImporte(entradas_inv.filter(e => costoAFinanzas(e) > 0), costoAFinanzas);
  const conGasto = new Set(vivos(egresos).map(e => e.creditoId).filter(Boolean)), sinGasto = porImporte(vivos(creditos).filter(c => !c.uuid && !recibioDinero(c) && !conGasto.has(c.id)), c => c.monto);
  for (const f of facturas) {
    if (f.parecida) continue; const k = cent(f.total);
    const c = candidatosPara(f, sinGasto.get(k) || [], { nombreDe: nombreDelGasto, importeDe: (y) => y.monto }).find(y => !tomados.has(y.registro.id))?.registro;
    if (c) { tomados.add(c.id); f.parecida = { de: "deuda", id: c.id, fecha: c.fecha, que: c.concepto || c.proveedor || "una deuda", seguro: false }; continue; }
    const otros = [...(raya.get(k) || []).filter(g => Math.abs(diasEntre(g.fecha, f.fecha) ?? 99) <= DIAS_DE_HOLGURA).map(g => ({ de: "caja_raya", id: g.id, fecha: g.fecha, que: g.concepto })),
      ...posibleDuplicado({ fecha: f.fecha, monto: f.total }, { compras: delPersonal.get(k) || [], entradas_inv: entradas.get(k) || [] }).map(x => ({ de: /^compra/.test(x.donde) ? "compra" : "entrada", id: x.id, fecha: x.fecha, que: x.que }))];
    const x = otros.filter(o => !tomados.has(o.id)).sort((a, b) => Math.abs(diasEntre(a.fecha, f.fecha)) - Math.abs(diasEntre(b.fecha, f.fecha)) || String(a.id).localeCompare(String(b.id)))[0];
    if (x) { tomados.add(x.id); f.parecida = { ...x, seguro: false }; }
  }
}
export const DONDE_YA_CUENTA = { caja_raya: "la caja de la raya", compra: "una compra del personal", entrada: "una entrada al almacén", gasto: "un gasto ya capturado", deuda: "una deuda ya capturada" };

// Qué vende: los conceptos que más se repiten en sus facturas (el resumen guarda los tres primeros de cada una, cortados a 120 letras).
function queVende(facturas) {
  const m = new Map();
  for (const f of facturas) { const t = String(f.resumen.concepto || ""), l = t.split(" · ").map(x => x.trim()).filter(Boolean); if (t.length >= 120 && l.length > 1) l.pop();
    for (const c of l) { const k = normalizar(c), x = m.get(k) || { c, n: 0 }; x.n++; m.set(k, x); } }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 3).map(x => x.c);
}

// Un archivo que se leyó antes de que la app supiera sacarle esto: sin su resumen, o un comprobante de pago sin sus pagos.
export const leFaltaLectura = (d) => d.formato === "xml" && !["descartado", "error"].includes(d.estado) && ((!d.cfdi && !!d.uuid) || (d.cfdi?.tipo === "pago" && !d.cfdi.pagos));

//   documentos   bandejaDe(eventos): de cada factura leída queda ahí su resumen, así que sirve en cualquier teléfono
//   lo demás     las listas de la app, tal cual (`{ ...data, documentos }`)
export function facturasPorMeter({ documentos = [], egresos = [], creditos = [], proveedores = [], titulares = [], cajaRaya = null, cajachica = [], compras = [], entradas_inv = [], parcelas = [], cultivos = [], maquinaria = [] } = {}) {
  const propios = titulares.map(t => FOLIO(t.rfc)).filter(Boolean), mio = new Set(propios), facturas = facturasDeLaBandeja(documentos, propios), docsDe = new Map(), gastoDe = new Map(), cancelado = new Map(), deudaDe = new Map();
  for (const d of documentos) { const u = FOLIO(d.cfdi?.uuid || d.uuid); if (u) junta(docsDe, u, d); }
  const porId = new Map(egresos.map(e => [e.id, e])), viva = new Map(vivos(creditos).map(c => [c.id, c]));
  for (const e of egresos) if (e.uuid) (estaCancelado(e) ? cancelado : gastoDe).set(FOLIO(e.uuid), e);
  for (const c of viva.values()) { const u = FOLIO(c.uuid || porId.get(c.egresoId)?.uuid); if (u) deudaDe.set(u, c); }
  const pagosDe = pagosPorFactura(facturas), ultimo = loUltimoDicho(egresos, { parcelas, cultivos, maquinaria }), conRfc = new Map(proveedores.filter(p => p.rfc).map(p => [FOLIO(p.rfc), p]));
  const nada = () => ({ n: 0, monto: 0 }), fuera = { notas: nada(), otraMoneda: { n: 0, por: {} }, emitidas: nada(), nomina: nada(), entreTitulares: nada(), otros: nada() }, suma = (x, m) => { x.n++; x.monto = sumarDinero(x.monto, m); }, salen = [], descartadas = [];

  for (const f of facturas) {
    if (f.tipo === "pago" || gastoDe.has(f.uuid)) continue;                        // el comprobante de pago va con su factura; la que ya es gasto, ya entró
    const total = sumarDinero(f.total || 0), mala = f.doc.estado === "descartado", x = { uuid: f.uuid, fecha: f.fecha || "", total, folio: [f.serie, f.folio].filter(Boolean).join("-"), concepto: f.concepto || "", emisor: f.emisor, receptor: f.receptor, direccion: f.direccion, resumen: f, docId: f.doc.id, docs: docsDe.get(f.uuid) || [],
      credito: f.metodoPago === "PPD", pagos: pagosDe.get(f.uuid) || [], deuda: deudaDe.get(f.uuid) || null, cancelado: cancelado.get(f.uuid)?.motivoCancelacion || "", historico: f.doc.estado === "incorporado" && !cancelado.has(f.uuid), motivo: f.doc.motivo, parecida: null, candidatos: [] };
    if (f.direccion === "nomina") { if (!mala) suma(fuera.nomina, total); }
    else if (f.direccion === "emitida") { if (!mala) suma(fuera.emitidas, total); }
    else if (f.tipo === "egreso") { if (!mala) suma(fuera.notas, total); }
    else if (f.tipo !== "ingreso" || !(total > 0) || !x.fecha) { if (!mala) suma(fuera.otros, total); }
    else if (f.moneda && f.moneda !== "MXN") { if (!mala) { fuera.otraMoneda.n++; fuera.otraMoneda.por[f.moneda] = sumarDinero(fuera.otraMoneda.por[f.moneda] || 0, total); } }
    else if (mio.has(f.emisor.rfc)) { if (!mala) suma(fuera.entreTitulares, total); }
    else (mala ? descartadas : salen).push(x);
  }
  marcarParecidas(salen, { egresos, creditos, cajaRaya, cajachica, compras, entradas_inv });

  const juntas = (l, pre = "") => {
    const m = new Map(); for (const f of l) junta(m, pre + (clavesDe(f.emisor.rfc, f.emisor.nombre)[0] || "n:?"), f);
    return [...m].map(([clave, fs]) => {
      fs.sort((a, b) => b.fecha.localeCompare(a.fecha) || a.uuid.localeCompare(b.uuid));
      const rfc = fs[0].emisor.rfc || "", escrito = fs.find(f => f.emisor.nombre)?.emisor.nombre || "", nombre = (conRfc.get(rfc) || fichaDeProveedor(escrito, proveedores))?.nombre || escrito || "Proveedor sin nombre", sinPago = fs.filter(f => f.credito && !f.pagos.length && !f.deuda);
      const dichos = pre ? [] : clavesDe(rfc, nombre).concat(clavesDe("", escrito)).map(k => ultimo.get(k)).filter(Boolean).sort((a, b) => (a.cuando < b.cuando ? 1 : -1));
      return { clave, rfc, nombre, n: fs.length, monto: S(fs.map(f => f.total)), desde: fs[fs.length - 1].fecha, hasta: fs[0].fecha, vende: queVende(fs), facturas: fs, propuesto: dichos[0] || null, delHistorico: fs.filter(f => f.historico).length, sinPago: { n: sinPago.length, monto: S(sinPago.map(f => f.total)) }, parecidas: fs.filter(f => f.parecida).length, aNombreDe: [...new Set(fs.map(f => f.receptor.nombre || "otra persona"))] };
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
  const porReleer = documentos.filter(leFaltaLectura);
  return { proveedores: suyas, aparte, n: suyas.reduce((t, g) => t + g.n, 0), monto: S(suyas.map(g => g.monto)), nAparte: aparte.reduce((t, g) => t + g.n, 0), montoAparte: S(aparte.map(g => g.monto)), fuera, descartadas: juntas(descartadas), pagos, porReleer, sinTitulares: !propios.length, docsDe };
}

/* ════════════ 3 · LO QUE SE HA CONTESTADO ════════════ */
//   dicho   { [clave del proveedor]: { destino, pagadas, mismas }, [folio de una factura]: { destino, pagada, es } }
// Lo de la factura manda sobre lo de su proveedor, y eso sobre lo propuesto. Devuelve qué se va a hacer con ella, o qué falta decir.
//   hace    gasto · fiado (en la deuda `con`, si ya la hay) · ligar (al gasto `con`) · descartar · ya_contada
//   falta   destino · pago · parecida · despues
export function loDicho(f, grupo, dicho = {}) {
  const g = dicho[grupo.clave] || {}, x = dicho[f.uuid] || {}, propone = !x.destino && !g.destino && grupo.propuesto?.valor, destino = x.destino || g.destino || propone || "", dice = { destino, propuesta: !!propone };
  if (destino === "despues") return { falta: "despues" };
  if (destino === "ajena") return { hace: "descartar", ...dice };
  const p = f.parecida, es = x.es || (p ? (g.mismas === true ? "misma" : g.mismas === false ? "otra" : p.seguro ? "misma" : "") : "otra");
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
      if (d.hace === "gasto" || d.hace === "fiado") { y.nuevas++; y.monto += cent(f.total); if (d.propuesta) y.propuestas++; }
      else if (d.hace) y[d.hace === "ya_contada" ? "yaContadas" : d.hace]++;
      else if (y === x || mias) { y.faltan++; y.montoQueFalta += cent(f.total); if (FALTA[d.falta]) y[FALTA[d.falta]]++; } } }
  }
  for (const y of [t, ...grupos.values()]) { y.monto /= 100; y.montoQueFalta /= 100; }
  return { ...t, hacer: t.nuevas + t.ligar + t.descartar + t.yaContadas, grupos };
}

// Lo contestado que todavía hace falta: de lo que sigue por meter (`hechas`: los folios que se acaban de meter) y con destinos que siguen
// existiendo. La pantalla lo guarda en el aparato para que no se pierda a media lista; lo ya metido no contesta por las que lleguen después.
export function dichoQueSigue(dicho, lista, { hechas = new Set(), ...data } = {}) {
  const hay = valoresDe(data).add("ajena").add("despues"), r = {};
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
function conSusPagos(credito, pagos, { quien }) {
  const { faltan, noCaben } = pagosQueFaltan(credito, pagos); let c = credito; const hechos = [];
  for (const p of faltan) { const r = abonarDeuda(c, { id: p.id, monto: p.monto, fecha: p.fecha, nota: "Según su comprobante de pago", quien, extra: { deComprobante: p.comprobante } }); if (r.ok) { c = r.credito; hechos.push(p); } }
  return { credito: c, hechos, noCaben };
}
export function meterFacturas(lista, dicho, { egresos = [], creditos = [], proveedores = [], maquinaria = [], eventos = [], quien, hoy, cuando, azar, conFicha = true }) {
  const b = sobre({ egresos, creditos, eventos, quien, hoy, cuando, azar }), por = new Map(egresos.map(e => [e.id, e])), ligados = new Set(), comprobantes = new Map(), hechas = new Set(), ops = [], noEntraron = [], r = { metidas: 0, monto: 0, ligadas: 0, fiadas: 0, descartadas: 0, yaContadas: 0, abonos: { n: 0, monto: 0 } }; let fichas = proveedores;
  const loDijo = { clasificadoPor: { id: quien?.id || "", nombre: quien?.nombre || "", fecha: hoy } };
  for (const g of [...lista.proveedores, ...lista.aparte]) for (const f of g.facturas) {
    const d = loDicho(f, g, dicho); if (!d.hace) continue;
    const no = (dice) => noEntraron.push({ uuid: f.uuid, nombre: g.nombre, fecha: f.fecha, total: f.total, dice }), suDoc = f.docs.find(x => x.id === f.docId) || { id: f.docId, nombre: "" }, copias = f.docs.filter(x => x.id !== f.docId && abierto(x)), u = bajo(f.uuid);
    if (d.hace === "descartar" || d.hace === "ya_contada") {
      hechas.add(f.uuid);
      const motivo = d.hace === "descartar" ? MOTIVO_AJENA : `Ya está contada en ${DONDE_YA_CUENTA[f.parecida.de]}: ${f.parecida.que || "sin concepto"}, ${fechaCorta(f.parecida.fecha)}`;
      for (const x of f.docs) if (x.estado !== "descartado") b.descarta(x, motivo); r[d.hace === "descartar" ? "descartadas" : "yaContadas"]++; continue;
    }
    if (d.hace === "ligar") {
      const e = por.get(d.con); if (ligados.has(d.con)) { no("Ese gasto ya se ligó a otra factura."); continue; }
      const x = ligarFactura(f, e, { quien, fecha: hoy, criterio: f.candidatos.find(c => c.registro.id === d.con)?.criterio || "" }); if (!x.ok) { no(x.dice); continue; }
      const con = !destinoDeGasto(e) && d.destino ? conDestino({ ...e, ...x.cambio }, d.destino, { maquinaria }) : null;   // el que nadie había dicho para qué fue toma lo que se contestó
      ligados.add(d.con); hechas.add(f.uuid); ops.push({ tipo: "upd", sec: "egresos", item: con?.ok ? { ...con.egreso, ...loDijo } : { ...e, ...x.cambio } }); r.ligadas++;
      for (const doc of [suDoc, ...copias]) b.cierra(doc, [{ sec: "egresos", id: d.con }]); continue;
    }
    if (f.fecha > hoy) { no("Su fecha todavía no ha llegado."); continue; }
    const pre = conDestino({ concepto: f.concepto, _importado: {} }, d.destino, { maquinaria }); if (!pre.ok) { no(pre.dice); continue; }
    const id = b.nace(`eg-cfdi-${u}`), c = confirmarIncorporacion({ doc: { ...suDoc, estado: "" }, resultado: { propuestas: [{ destino: "egresos", accion: "agregar", llave: `uuid:${f.uuid}`, datos: { ...gastoDeFactura(f.resumen), monto: f.total, proveedor: g.nombre } }] }, ...b.sello, nuevoId: () => id });
    let egreso = { ...conDestino(c.registros[0].item, d.destino, { maquinaria }).egreso, ...loDijo };
    if (d.hace === "fiado") {
      let credito, tipo = "add"; const deuda = f.deuda || (d.con && creditos.find(x => x.id === d.con));
      // La deuda que se quedó viva porque ya tenía abonos (se canceló sólo su gasto): es ésa, no otra.
      if (deuda) { tipo = "upd"; egreso = { ...egreso, metodo: "credito", creditoId: deuda.id }; credito = { ...deuda, egresoId: id, uuid: f.uuid }; }
      else {
        const q = gastoFiado(egreso, { proveedores: fichas, quien, hoy, conFicha, condiciones: `Factura ${f.folio || f.uuid.slice(0, 8)}, a crédito`, nuevoId: (p) => (p === "cr" ? b.nace(`cr-cfdi-${u}`) : `pv-cfdi-${bajo(f.emisor.rfc || corto(g.nombre)).replace(/[^a-z0-9]+/g, "-")}`), extra: { uuid: f.uuid, ...(f.folio ? { folio: f.folio } : {}) } });
        if (!q.ok) { no(q.dice); continue; }
        for (const o of q.ops) if (o.sec === "proveedores") { const ficha = { ...o.item, ...(f.emisor.rfc ? { rfc: f.emisor.rfc } : {}) }; fichas = [...fichas, ficha]; ops.push({ ...o, item: ficha }); }
        ({ credito, egreso } = q);
      }
      const p = conSusPagos(credito, f.pagos, { quien }); ops.push({ tipo, sec: "creditos", item: p.credito }); r.fiadas++;
      for (const x of p.hechos) { r.abonos.n++; r.abonos.monto = sumarDinero(r.abonos.monto, x.monto); junta(comprobantes, x.comprobante, credito.id); }
    }
    ops.push({ tipo: "add", sec: "egresos", item: egreso }); b.cierraCon(suDoc, c.eventos[0]); for (const x of copias) b.cierra(x, [{ sec: "egresos", id }]);
    hechas.add(f.uuid); r.metidas++; r.monto = sumarDinero(r.monto, f.total);
  }
  cerrarComprobantes(lista, comprobantes, b);
  const algo = r.metidas + r.ligadas + r.descartadas + r.yaContadas > 0;
  return { ok: algo, dice: algo ? "" : noEntraron[0]?.dice || "No hay nada que meter: falta decir para qué fueron.", ops, eventos: b.eventos, ...r, hechas, noEntraron };
}
// El comprobante de pago ya hizo lo suyo: sale de la bandeja, con las deudas que abonó.
const cerrarComprobantes = (lista, comprobantes, b) => { for (const [u, ids] of comprobantes) for (const x of lista.docsDe.get(u) || []) if (abierto(x)) b.cierra(x, [...new Set(ids)].map(id => ({ sec: "creditos", id }))); };

// Lo que quedó, en palabras.
export function dichoDeLoMetido(r) {
  const l = [r.metidas && `Quedaron ${s(r.metidas, "factura", "facturas")} por ${fmt(r.monto)}, cada una en su fecha.`, r.fiadas && `${s(r.fiadas, "era a crédito: está", "a crédito: están")} también en Deudas${r.abonos.n ? `, con ${s(r.abonos.n, "pago", "pagos")} por ${fmt(r.abonos.monto)}` : ""}.`,
    r.ligadas && `${s(r.ligadas, "ya estaba capturada: sólo se le puso su factura", "ya estaban capturadas: sólo se les puso su factura")}.`, r.yaContadas && `${s(r.yaContadas, "ya contaba por otro lado: no se metió", "ya contaban por otro lado: no se metieron")}.`, r.descartadas && `${s(r.descartadas, "no es del rancho: no cuenta", "no son del rancho: no cuentan")}.`];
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
// Ya había entrado y no es del rancho: se cancela su gasto (y su deuda, con los pagos que salieron de su comprobante) y la factura queda
// descartada, para que no se vuelva a ofrecer. `bitacora`: lo que hay que dejar anotado.
export function noSonDelRancho(gastos, { documentos = [], egresos = [], creditos = [], entradas_inv = [], eventos = [], quien, hoy, cuando, azar }) {
  const b = sobre({ egresos, creditos, eventos, quien, hoy, cuando, azar }), firma = { motivo: MOTIVO_AJENA, quien: quien?.nombre || quien?.id || "—", cuando }, conEntrada = conSuEntrada(entradas_inv), docsDe = new Map(), ops = [], bitacora = [], quedan = []; let n = 0, fijas = 0;
  for (const d of documentos) { const u = FOLIO(d.cfdi?.uuid || d.uuid); if (u) junta(docsDe, u, d); }
  const tacha = (sec, x, motivo) => { ops.push({ tipo: "upd", sec, item: marcarCancelado(x, { ...firma, motivo }) }); bitacora.push({ sec, registro: x, motivo }); };
  for (const e of gastos) {
    if (estaCancelado(e)) continue; if (atado(e, conEntrada)) { fijas++; continue; }
    tacha("egresos", e, MOTIVO_AJENA); n++;
    const c = e.creditoId && vivos(creditos).find(x => x.id === e.creditoId);
    if (c && vivos(c.abonos || []).some(a => !a.deComprobante)) quedan.push(`La deuda de ${fmt(c.monto)} con ${c.proveedor || e.proveedor} ya tiene abonos que alguien anotó: se queda. Revísala en Deudas.`);
    else if (c) tacha("creditos", c, motivoPorLaOtra("egresos", MOTIVO_AJENA));
    for (const x of docsDe.get(FOLIO(e.uuid)) || []) if (x.estado !== "descartado") b.descarta(x, MOTIVO_AJENA);
  }
  return { ok: n > 0, ops, eventos: b.eventos, bitacora, quedan, n, fijas, dice: `${n ? `Se ${n === 1 ? "canceló 1 gasto" : `cancelaron ${n} gastos`}: no ${n === 1 ? "es" : "son"} del rancho.` : "No se canceló nada."}${nota(fijas)}${quedan.length ? ` ${quedan.join(" ")}` : ""}` };
}
// Sí era del rancho: se cancela lo que la descartó y la factura vuelve a salir por meter.
export function regresarDescartadas(facturas, { eventos = [], quien, cuando }) {
  const docs = new Set(facturas.flatMap(f => f.docs.map(d => d.id))), ops = [];
  for (const e of eventos) if (e.tipo === T_DOC.descartado && docs.has(e.datos?.docId) && estaVigente(e)) { const r = cancelarEvento(e, { motivo: "Sí es del rancho", quien, cuando }); if (r.ok) ops.push({ tipo: "upd", sec: "eventos", item: r.evento }); }
  return { ok: ops.length > 0, ops, eventos: [], dice: ops.length ? `${s(facturas.length, "factura vuelve", "facturas vuelven")} a salir por meter.` : "No hay nada que regresar." };
}
