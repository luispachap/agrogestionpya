// LAS FACTURAS DE UN JALÓN (src/facturasDeUnJalon.js): se juntan por proveedor, se dice una vez para qué fue lo suyo y entran todas, cada
// una en su fecha y una sola vez. Todo es inventado: nombres, RFC, folios y cantidades.
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerCfdi, proponer, recibirDocumento, anotarLectura, confirmarIncorporacion, descartarDocumento, bandejaDe, historicoDe, resumenDeBandeja } from "./importacion.js";
import { facturasPorMeter, revisarDicho, loDicho, meterFacturas, dichoDeLoMetido, facturasMetidas, cambiarDestino, quitarDeLasCuentas, regresarDescartadas, anotarPagos, aplicarNotas, conDestino, destinoDeGasto, menuDeDestinos, dichoQueSigue, leFaltaLectura, queDiceLaBandeja, laBandeja, historicoSinMetidas, MOTIVO_AJENA } from "./facturasDeUnJalon.js";
import { normalizeData } from "./normalizar.js";
import { resultadoDe, costoDe, flujoDe, dineroDe } from "./cuentas.js";
import { registrosDe } from "./ciclosDelRancho.js";
import { egresosContables } from "./dineroMovido.js";
import { listaDeMovimientos, totalesDe } from "./listaDeMovimientos.js";
import { saldoCredito, marcarCancelado, sumarDinero, vivos } from "./calculos.js";
import { yaEsCosto, claseDeInsumo } from "./resultado.js";
import { gastosAlCosto } from "./ivaDeFacturas.js";
import { cambiarAjuste } from "./cuadrillas.js";

const QUIEN = { id: "u1", nombre: "Administración", rol: "admin" }, HOY = "2026-12-24", CUANDO = "2026-12-24T18:00:00.000Z";
const RANCHO = "RAIN010101AB1", OTRO_TITULAR = "RAIN020202CD2", AJENO = "XEXX010101000";
const FERTI = { rfc: "FIN010101AA1", nombre: "FERTILIZANTES INVENTADOS SA DE CV" }, GASO = { rfc: "GPR010101BB2", nombre: "GASOLINERA DE PRUEBA SA DE CV" }, LUZ = { rfc: "LPR010101CC3", nombre: "LUZ DE PRUEBA" }, FERRE = { rfc: "FEP010101DD4", nombre: "FERRETERIA EL CLAVO DE PRUEBA" };
const U = (n) => `AAAAAAAA-0000-4000-8000-${String(n).padStart(12, "0")}`;
let k = 0; const az = () => (++k) / 1e6;

const impuestos = (iva, retenido, total = false) => (iva || retenido ? `<cfdi:Impuestos${total ? ` TotalImpuestosRetenidos="${retenido}" TotalImpuestosTrasladados="${iva}"` : ""}>${retenido ? `<cfdi:Retenciones><cfdi:Retencion Impuesto="002" Importe="${retenido}"/></cfdi:Retenciones>` : ""}<cfdi:Traslados><cfdi:Traslado Base="1" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="${iva}"/></cfdi:Traslados></cfdi:Impuestos>` : "");
// Un XML como los del portal. `pagos`: [{ fecha, de: [[folio, importe], …] }] lo vuelve un comprobante de pago.
// `iva`/`retenido` van también dentro del concepto, como en los de verdad: no se cuentan dos veces. `relacion`: [clave, folio] ("04": cambia a otra).
const xml = ({ n, fecha = "2026-03-10", total = 1000, tipo = "I", metodo = "PUE", forma = "03", moneda = "MXN", de = FERTI, a = RANCHO, vende = ["UREA 46%"], folio = "", pagos = null, iva = 0, retenido = 0, relacion = null }) => `<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0"${folio ? ` Serie="A" Folio="${folio}"` : ""} Fecha="${fecha}T10:00:00" SubTotal="${pagos ? 0 : sumarDinero(total, -iva, retenido)}" Moneda="${pagos ? "XXX" : moneda}" Total="${pagos ? 0 : total}" TipoDeComprobante="${pagos ? "P" : tipo}"${pagos ? "" : ` MetodoPago="${metodo}" FormaPago="${metodo === "PPD" ? "99" : forma}"`}>
${relacion ? `<cfdi:CfdiRelacionados TipoRelacion="${relacion[0]}">${relacion.slice(1).map(u => `<cfdi:CfdiRelacionado UUID="${u.toLowerCase()}"/>`).join("")}</cfdi:CfdiRelacionados>` : ""}<cfdi:Emisor Rfc="${de.rfc}" Nombre="${de.nombre}"/><cfdi:Receptor Rfc="${a}" Nombre="RANCHO DE PRUEBA"/>
<cfdi:Conceptos>${vende.map(v => `<cfdi:Concepto Cantidad="1" Unidad="PZA" Descripcion="${v}" ValorUnitario="1" Importe="1">${impuestos(iva, retenido)}</cfdi:Concepto>`).join("")}</cfdi:Conceptos>${impuestos(iva, retenido, true)}
<cfdi:Complemento>${pagos ? `<pago20:Pagos Version="2.0">${pagos.map(p => `<pago20:Pago FechaPago="${p.fecha}T12:00:00" FormaDePagoP="03" MonedaP="MXN" Monto="${p.de.reduce((s, x) => s + x[1], 0)}">${p.de.map(([u, m]) => `<pago20:DoctoRelacionado IdDocumento="${u}" MonedaDR="MXN" NumParcialidad="1" ImpSaldoAnt="${m}" ImpPagado="${m}" ImpSaldoInsoluto="0"/>`).join("")}</pago20:Pago>`).join("")}</pago20:Pagos>` : ""}<tfd:TimbreFiscalDigital UUID="${U(n)}"/></cfdi:Complemento></cfdi:Comprobante>`;

// Un rancho chico. `con` agrega lo que ya estaba; `eventos` se van juntando como en la app.
const BASE = { titulares: [{ id: "ti1", nombre: "TITULAR UNO", rfc: RANCHO }, { id: "ti2", nombre: "TITULAR DOS", rfc: OTRO_TITULAR }], ranchos: [{ id: "r1", nombre: "RANCHO INVENTADO" }],
  parcelas: [{ id: "p1", nombre: "PARCELA UNO", ranchoId: "r1", hectareas: 5 }, { id: "p9", nombre: "LA QUE YA NO SE RENTA", ranchoId: "r1", activo: false }], cultivos: [{ id: "c1", nombre: "Ajo" }, { id: "c2", nombre: "Chile mirasol" }], maquinaria: [{ id: "m1", nombre: "TRACTOR DE PRUEBA" }],
  egresos: [], creditos: [], proveedores: [], entradas_inv: [], compras: [], cajachica: [], eventos: [] };
const rancho = (con = {}) => structuredClone({ ...BASE, ...con });
// Subir archivos: se reciben, se leen con las reglas de siempre (`proponer`) y queda lo leído en la bandeja. Sin fecha de inicio, como hoy.
function subir(d, ...hechos) {
  for (const h of hechos) {
    const cfdi = leerCfdi(xml(h)), nombre = h.archivo || `${h.n}.xml`, s = { quien: QUIEN, cuando: h.cuando || `2026-12-20T10:00:${String(k % 60).padStart(2, "0")}Z`, fecha: "2026-12-20" };
    const r = recibirDocumento({ huella: `${nombre}-${h.n}`.padEnd(40, "0"), nombre, formato: "xml", eventos: d.eventos, ...s, azar: az() }); assert.ok(r.ok, r.dice); d.eventos.push(r.evento);
    const doc = bandejaDe(d.eventos).find(x => x.id === r.evento.id), res = proponer({ ...doc, cfdi }, { inicio: h.inicio || null, rfcsPropios: d.titulares.map(t => t.rfc), egresos: d.egresos, historico: historicoDe(d.eventos), documentos: bandejaDe(d.eventos) });
    d.eventos.push(anotarLectura({ doc, resultado: res, ...s, azar: az() }));
    if (h.alHistorico) d.eventos.push(...confirmarIncorporacion({ doc, resultado: res, ...s, azar: az() }).eventos);
  }
  return d;
}
const lista = (d) => facturasPorMeter({ ...d, documentos: bandejaDe(d.eventos) });
const guarda = (d, r) => { for (const o of [...(r.ops || []), ...(r.eventos || []).map(item => ({ tipo: "add", sec: "eventos", item }))]) { const l = d[o.sec] || []; d[o.sec] = l.some(x => x.id === o.item.id) ? l.map(x => (x.id === o.item.id ? o.item : x)) : [...l, o.item]; } return d; };
const meter = (d, dicho, mas = {}) => { const l = lista(d), r = meterFacturas(l, dicho, { ...d, quien: QUIEN, hoy: HOY, cuando: CUANDO, azar: az(), ...mas }); if (r.ok) guarda(d, r); return r; };
const de = (l, p) => l.proveedores.find(g => g.rfc === p.rfc), clave = (p) => `rfc:${p.rfc}`;
const gastos = (d) => vivos(d.egresos), deudas = (d) => vivos(d.creditos);
const todo = { [clave(FERTI)]: { destino: "cultivo:Ajo" }, [clave(GASO)]: { destino: "general" }, [clave(LUZ)]: { destino: "parcela:p1" }, [clave(FERRE)]: { destino: "maquina:m1" } };

/* ════════════ JUNTARLAS ════════════ */
test("las_facturas_se_juntan_por_proveedor_de_mas_dinero_a_menos_y_dicen_que_vende_cada_quien", () => {
  const d = subir(rancho(), { n: 1, total: 500, vende: ["UREA 46%", "FLETE"] }, { n: 2, total: 700.5, fecha: "2026-05-02", vende: ["UREA 46%"] }, { n: 3, total: 9000, de: GASO, vende: ["DIESEL"] }, { n: 4, total: 100, de: { ...FERTI, nombre: "Fertilizantes Inventados, S.A. de C.V." }, vende: ["urea 46%", "SULFATO"] });
  const l = lista(d); assert.deepEqual(l.proveedores.map(g => [g.rfc, g.n, g.monto]), [[GASO.rfc, 1, 9000], [FERTI.rfc, 3, 1300.5]]);
  assert.deepEqual([l.n, l.monto], [4, 10300.5]); assert.equal(de(l, FERTI).vende[0], "UREA 46%", "lo que más se repite va primero"); assert.deepEqual([de(l, FERTI).desde, de(l, FERTI).hasta], ["2026-03-10", "2026-05-02"]);
  assert.deepEqual(de(l, FERTI).facturas.map(f => f.fecha), ["2026-05-02", "2026-03-10", "2026-03-10"], "la más nueva primero");
});

test("una_factura_de_antes_del_inicio_o_que_ya_se_habia_ido_al_historico_entra_en_su_fecha_como_gasto", () => {
  // Sin fecha de inicio, todo se propone al histórico; con fecha, lo de antes. En los tres casos aquí se ofrece y entra en SU fecha.
  const d = subir(rancho(), { n: 1, fecha: "2025-02-03" }, { n: 2, fecha: "2026-04-05", alHistorico: true }, { n: 3, fecha: "2026-11-30", inicio: "2026-11-20" });
  assert.equal(bandejaDe(d.eventos).find(x => x.nombre === "2.xml").estado, "incorporado"); assert.equal(historicoDe(d.eventos).length, 1); assert.equal(gastos(d).length, 0, "en el histórico no cuenta");
  const g = lista(d).proveedores[0]; assert.equal(g.n, 3); assert.deepEqual(g.facturas.map(f => f.historico), [false, true, false]); assert.equal(g.delHistorico, 1);
  const r = meter(d, todo); assert.equal(r.ok, true, r.dice); assert.deepEqual(gastos(d).map(e => [e.fecha, e.monto, e.uuid]).sort(), [["2025-02-03", 1000, U(1)], ["2026-04-05", 1000, U(2)], ["2026-11-30", 1000, U(3)]]);
  const docs = bandejaDe(d.eventos); assert.ok(docs.every(x => x.estado === "incorporado")); for (const x of docs) assert.ok(x.registros.some(y => y.sec === "egresos" && gastos(d).some(e => e.id === y.id && e.uuid === x.cfdi.uuid)), "cada documento sabe cuál es su gasto");
  assert.deepEqual([lista(d).n, lista(d).proveedores], [0, []]);
});

test("el_gasto_que_queda_es_el_mismo_que_dejaria_confirmarla_una_por_una", () => {
  const d = subir(rancho(), { n: 1, folio: "77", forma: "01" }), e = (meter(d, todo), gastos(d)[0]);
  assert.deepEqual([e.concepto, e.proveedor, e.monto, e.uuid, e.rfcEmisor, e.aNombreDe, e.tieneComprobanteFiscal, e.metodo, e.folio], ["UREA 46%", FERTI.nombre, 1000, U(1), FERTI.rfc, RANCHO, true, "efectivo", "A-77"]);
  assert.deepEqual([e._importado.documento, e._importado.por, e.registradoPor.nombre, e.clasificadoPor], ["1.xml", "Administración", "Administración", { id: "u1", nombre: "Administración", fecha: HOY }]);
  assert.equal(e.destino, "rancho", "ya se dijo que es del rancho: en Socios y bolsas no se vuelve a preguntar factura por factura");
});

/* ════════════ PARA QUÉ FUE ════════════ */
test("con_una_respuesta_quedan_todas_las_del_proveedor_y_lo_que_no_se_contesta_se_queda_pendiente", () => {
  const d = subir(rancho(), { n: 1 }, { n: 2, total: 200 }, { n: 3, de: GASO, vende: ["DIESEL"], total: 50 }), l = lista(d), dicho = { [clave(FERTI)]: { destino: "cultivo:Ajo" } };
  const v = revisarDicho(l, dicho); assert.deepEqual([v.nuevas, v.monto, v.faltan, v.montoQueFalta], [2, 1200, 1, 50]);
  const r = meter(d, dicho); assert.deepEqual([r.metidas, r.monto], [2, 1200]); assert.deepEqual(gastos(d).map(e => [e.categoria, e.destinoInsumo, e.cultivo, e.parcelaId]), [["insumos", "produccion", "Ajo", null], ["insumos", "produccion", "Ajo", null]]);
  assert.deepEqual(lista(d).proveedores.map(g => [g.rfc, g.n]), [[GASO.rfc, 1]], "la que nadie contestó sigue ahí"); assert.equal(bandejaDe(d.eventos).find(x => x.nombre === "3.xml").estado, "propuesto");
  assert.equal(meter(d, {}).ok, false, "sin contestar nada no se mete nada");
});

test("cada_respuesta_carga_el_gasto_a_donde_le_toca", () => {
  const e = (concepto, valor, mas = {}) => { const r = conDestino({ id: "e", concepto, proveedor: "", _importado: {}, uuid: "x", ...mas }, valor, BASE); assert.equal(r.ok, true, r.dice); const x = r.egreso; return [x.categoria, x.destinoInsumo, x.parcelaId, x.cultivo, x.vehiculoId, yaEsCosto(x)]; };
  assert.deepEqual(e("UREA 46%", "parcela:p1"), ["insumos", "produccion", "p1", undefined, null, true]); assert.deepEqual(e("UREA 46%", "cultivo:Chile mirasol"), ["insumos", "produccion", null, "Chile mirasol", null, true]);
  assert.deepEqual(e("UREA 46%", "almacen"), ["insumos", "inventario", null, undefined, null, false], "lo que entró al almacén no es costo hasta que se usa"); assert.deepEqual(e("UREA 46%", "general"), ["insumos", "general", null, undefined, null, true]);
  assert.deepEqual(e("SUMINISTRO DE ENERGIA ELECTRICA", "general"), ["servicios", undefined, null, undefined, null, true]); assert.deepEqual(e("FLETE DE COMPOSTA", "cultivo:Ajo"), ["transporte", undefined, null, "Ajo", null, true], "un flete sigue siendo flete");
  assert.deepEqual(e("COSA RARA", "general"), ["otro", undefined, null, undefined, null, true]); assert.deepEqual(e("COSA RARA", "parcela:p1"), ["insumos", "produccion", "p1", undefined, null, true], "lo que se usó en el cultivo es insumo, igual que en Deudas");
  assert.deepEqual(e("BALERO", "maquina:m1"), ["refacciones", undefined, null, undefined, "m1", false], "va en la cuenta de esa máquina"); assert.deepEqual(e("DIESEL", "maquina:m1")[0], "combustible");
  assert.deepEqual(e("SERVICIO", "general", { proveedor: "AUTOTRANSPORTES Y FLETES DE PRUEBA" })[0], "transporte", "si el concepto no dice qué es, lo dice el nombre");
  assert.equal(conDestino({ id: "e", concepto: "x" }, "maquina:zz", BASE).ok, false); assert.equal(conDestino({ id: "e", concepto: "x" }, "cualquiera", BASE).ok, false);
  // De ida y vuelta: el destino se lee del gasto tal como quedó, y se puede volver a cambiar sin que se quede nada de lo de antes.
  for (const valor of ["parcela:p1", "cultivo:Ajo", "almacen", "general", "maquina:m1"]) { const uno = conDestino({ id: "e", concepto: "BALERO", _importado: {}, uuid: "x" }, valor, BASE).egreso; assert.equal(destinoDeGasto(uno), valor); for (const otro of ["general", "almacen", "maquina:m1", "cultivo:Chile mirasol", "parcela:p1"]) { const b = conDestino(uno, otro, BASE); assert.equal(b.ok, true, b.dice); assert.equal(destinoDeGasto(b.egreso), otro, `${valor} → ${otro}`); } }
  assert.equal(destinoDeGasto({ categoria: "insumos" }), "", "el que nadie ha dicho qué fue no tiene destino");
});

test("una_factura_distinta_a_las_demas_de_su_proveedor_se_dice_aparte_o_se_deja_para_despues", () => {
  const d = subir(rancho(), { n: 1 }, { n: 2, total: 200 }, { n: 3, total: 30 }), dicho = { [clave(FERTI)]: { destino: "cultivo:Ajo" }, [U(2)]: { destino: "almacen" }, [U(3)]: { destino: "despues" } };
  const r = meter(d, dicho); assert.deepEqual([r.metidas, r.monto], [2, 1200]); assert.deepEqual(gastos(d).map(e => [e.uuid, destinoDeGasto(e)]).sort(), [[U(1), "cultivo:Ajo"], [U(2), "almacen"]]);
  assert.deepEqual(lista(d).proveedores[0].facturas.map(f => f.uuid), [U(3)]);
});

test("como_la_vez_pasada_se_propone_lo_ultimo_que_se_dijo_de_ese_proveedor", () => {
  const e = (id, fecha, mas) => ({ id, fecha, monto: 1, concepto: "x", categoria: "insumos", rfcEmisor: FERTI.rfc, uuid: `U-${id}`, ...mas });
  const con = (egresos, mas = {}) => de(lista(subir(rancho({ egresos, ...mas }), { n: 1 }, { n: 2, de: GASO, vende: ["DIESEL"] })), FERTI).propuesto?.valor;
  assert.equal(con([]), undefined, "la primera vez no hay de dónde");
  assert.equal(con([e("a", "2026-01-01", { destinoInsumo: "general" }), e("b", "2026-02-01", { parcelaId: "p1" })]), "parcela:p1"); assert.equal(con([e("a", "2026-01-01", { destinoInsumo: "general", clasificadoPor: { fecha: "2026-12-01" } }), e("b", "2026-02-01", { parcelaId: "p1", clasificadoPor: { fecha: "2026-11-01" } })]), "general", "la última vez es cuando se dijo, no la fecha de la factura");
  assert.equal(con([e("a", "2026-01-01", { destinoInsumo: "general" }), e("b", "2026-02-01", {})]), "general", "lo que nadie ha dicho qué fue no propone nada"); assert.equal(con([e("a", "2026-01-01", { parcelaId: "p9" })]), undefined, "una parcela que ya no se trabaja no se propone"); assert.equal(con([e("a", "2026-01-01", { parcelaId: "p1", cancelado: true })]), undefined);
  assert.equal(con([{ id: "a", fecha: "2026-01-01", monto: 9, concepto: "Fertilizante", categoria: "servicios", proveedor: "Fertilizantes Inventados" }]), "general", "también lo que alguien capturó a mano con su nombre");
  // Se mete con sólo tocar «Meter», y se sabe cuántas van así. Escoger «después» le quita la propuesta.
  const d = subir(rancho({ egresos: [e("a", "2026-01-01", { cultivo: "Ajo", destinoInsumo: "produccion" })] }), { n: 1 }, { n: 2, de: GASO, vende: ["DIESEL"] }), l = lista(d), v = revisarDicho(l, {}); assert.deepEqual([v.nuevas, v.propuestas, v.faltan], [1, 1, 1]); assert.equal(de(l, FERTI).propuesto.fecha, "2026-01-01");
  assert.equal(revisarDicho(l, { [clave(FERTI)]: { destino: "despues" } }).nuevas, 0); assert.equal(revisarDicho(l, { [clave(FERTI)]: { destino: "general" } }).propuestas, 0, "si la persona escoge, ya no es propuesta"); meter(d, {}); assert.equal(destinoDeGasto(gastos(d).find(x => x.uuid === U(1))), "cultivo:Ajo");
});

test("el_menu_trae_lo_que_el_rancho_usa_hoy_y_no_las_parcelas_que_ya_no_se_trabajan", () => {
  const m = menuDeDestinos(BASE); assert.deepEqual([m.sueltas.map(x => x[0]), m.noCuenta], [["general", "almacen"], [["ajena", MOTIVO_AJENA], ["bodega", "Es de la bodega"], ["cancelada", "La factura se canceló"]]]); assert.deepEqual(m.grupos.map(g => [g.que, g.opciones.map(o => o[0])]), [["cultivo", ["cultivo:Ajo", "cultivo:Chile mirasol"]], ["parcela", ["parcela:p1"]], ["maquina", ["maquina:m1"]]]);
  assert.deepEqual(menuDeDestinos({}).grupos, [], "sin catálogos no salen grupos vacíos");
});

/* ════════════ A CRÉDITO ════════════ */
test("una_factura_a_credito_no_sale_del_flujo_hasta_que_se_paga", () => {
  const d = subir(rancho(), { n: 1, metodo: "PPD", total: 10000, fecha: "2026-03-10", folio: "9" }, { n: 50, pagos: [{ fecha: "2026-06-15", de: [[U(1), 10000]] }], fecha: "2026-06-16" });
  const l = lista(d), f = l.proveedores[0].facturas[0]; assert.equal(l.n, 1, "el comprobante de pago no es una factura por meter"); assert.equal(f.credito, true); assert.deepEqual(f.pagos.map(p => [p.fecha, p.monto]), [["2026-06-15", 10000]]);
  const r = meter(d, todo); assert.deepEqual([r.fiadas, r.abonos.n, r.abonos.monto], [1, 1, 10000]); const [e] = gastos(d), [c] = deudas(d);
  assert.deepEqual([e.metodo, e.creditoId, c.egresoId, c.monto, c.fecha, c.estado, c.recibido], ["credito", c.id, e.id, 10000, "2026-03-10", "pagado", "cosas"]); assert.match(c.condiciones, /Factura A-9/);
  assert.deepEqual(c.abonos.map(a => [a.fecha, a.monto, a.tipo]), [["2026-06-15", 10000, "dinero"]]);
  const x = flujoDe(normalizeData(structuredClone(d))); assert.deepEqual(x.meses.map(m => [m.mes, m.egresos]), [["2026-06", 10000]], "el dinero sale el día que se pagó, no el de la factura"); assert.equal(resultadoDe(normalizeData(structuredClone(d)), { desde: "2026-03-01", hasta: "2026-03-31" }).egresos, 10000, "y es costo el día de la factura");
  assert.deepEqual(d.proveedores.map(p => [p.nombre, p.rfc]), [[FERTI.nombre, FERTI.rfc]], "queda la ficha del proveedor, con su RFC"); assert.equal(bandejaDe(d.eventos).find(b => b.nombre === "50.xml").estado, "incorporado", "y el comprobante de pago sale de la bandeja");
});

test("lo_que_se_pago_en_partes_se_abona_en_sus_fechas_y_se_sabe_cuanto_falta", () => {
  const d = subir(rancho(), { n: 1, metodo: "PPD", total: 10000 }, { n: 2, metodo: "PPD", total: 500, fecha: "2026-03-11" }, { n: 50, pagos: [{ fecha: "2026-04-01", de: [[U(1), 4000], [U(2), 500]] }] }, { n: 51, pagos: [{ fecha: "2026-05-01", de: [[U(1), 2500.5]] }] });
  const r = meter(d, todo); assert.deepEqual([r.metidas, r.fiadas, r.abonos.n, r.abonos.monto], [2, 2, 3, 7000.5]); const c = deudas(d).find(x => x.monto === 10000); assert.deepEqual([saldoCredito(c).saldo, c.estado], [3499.5, "activo"]);
  assert.deepEqual(c.abonos.map(a => [a.fecha, a.monto]), [["2026-04-01", 4000], ["2026-05-01", 2500.5]]); assert.equal(d.proveedores.length, 1, "una sola ficha aunque sean varias facturas"); const ids = deudas(d).flatMap(x => x.abonos.map(a => a.id)); assert.equal(new Set(ids).size, 3);
});

test("a_credito_sin_comprobante_de_pago_se_pregunta_si_ya_se_pago_y_no_se_adivina", () => {
  const arma = () => subir(rancho(), { n: 1, metodo: "PPD", total: 800 }, { n: 2, metodo: "PPD", total: 90 }, { n: 3, total: 10 }), d = arma(), l = lista(d), g = l.proveedores[0]; assert.deepEqual([g.sinPago.n, g.sinPago.monto], [2, 890]);
  const con = (mas, x = {}) => revisarDicho(l, { [clave(FERTI)]: { destino: "general", ...mas }, ...x }); assert.deepEqual([con({}).nuevas, con({}).faltaPago], [1, 2], "la de contado sí entra; las otras esperan la respuesta"); assert.deepEqual([con({ pagadas: true }).nuevas, con({ pagadas: false }).nuevas], [3, 3]);
  const si = arma(); meter(si, { [clave(FERTI)]: { destino: "general", pagadas: true } }); assert.deepEqual([gastos(si).length, deudas(si).length, gastos(si).some(e => e.metodo === "credito")], [3, 0, false]); assert.equal(flujoDe(normalizeData(si)).egresos, 900, "sí: el dinero salió en su fecha");
  const no = arma(); meter(no, { [clave(FERTI)]: { destino: "general", pagadas: false } }); assert.deepEqual([gastos(no).length, deudas(no).length, sumarDinero(deudas(no).map(c => saldoCredito(c).saldo))], [3, 2, 890]); assert.equal(flujoDe(normalizeData(no)).egresos, 10, "no: se deben");
  const una = arma(); meter(una, { [clave(FERTI)]: { destino: "general", pagadas: true }, [U(1)]: { pagada: false } }); assert.deepEqual(deudas(una).map(c => c.monto), [800], "y una sola se puede decir distinta");
});

test("los_pagos_que_llegan_despues_se_anotan_una_sola_vez_en_su_deuda", () => {
  const d = subir(rancho(), { n: 1, metodo: "PPD", total: 1000 }); meter(d, { [clave(FERTI)]: { destino: "general", pagadas: false } }); assert.equal(lista(d).pagos.porAnotar.length, 0);
  subir(d, { n: 50, pagos: [{ fecha: "2026-05-01", de: [[U(1), 600], [U(99), 70]] }] }); const l = lista(d); assert.deepEqual([l.n, l.pagos.porAnotar.map(p => [p.monto, p.fecha, p.nombre]), l.pagos.sinFactura.n, l.pagos.sinFactura.monto], [0, [[600, "2026-05-01", FERTI.nombre]], 1, 70], "del que no está su factura se dice cuánto es");
  const r = anotarPagos(l, { ...d, quien: QUIEN, hoy: HOY, cuando: CUANDO, azar: az() }); assert.deepEqual([r.ok, r.n, r.monto], [true, 1, 600]); guarda(d, r); assert.equal(saldoCredito(deudas(d)[0]).saldo, 400); assert.equal(bandejaDe(d.eventos).find(b => b.nombre === "50.xml").estado, "incorporado");
  assert.equal(lista(d).pagos.porAnotar.length, 0); assert.equal(anotarPagos(lista(d), { ...d, quien: QUIEN, hoy: HOY, cuando: CUANDO }).ok, false, "otra vez no hay nada que anotar");
  // El que alguien canceló a mano no se vuelve a meter solo.
  d.creditos = d.creditos.map(c => ({ ...c, abonos: c.abonos.map(a => marcarCancelado(a, { motivo: "no era", quien: "X" })) })); assert.equal(lista(d).pagos.porAnotar.length, 0);
});

test("un_pago_que_ya_se_abono_a_mano_o_que_no_cabe_en_la_deuda_no_se_anota_otra_vez", () => {
  const credito = (abonos, monto = 1000) => ({ id: "cr1", concepto: "Urea", proveedor: "Fertilizantes", monto, fecha: "2026-03-10", abonos, estado: "activo", recibido: "cosas", formaPago: "dinero", egresoId: "e1" }), egreso = { id: "e1", fecha: "2026-03-10", monto: 1000, uuid: U(1), metodo: "credito", creditoId: "cr1", concepto: "Urea", categoria: "otro" };
  const con = (abonos, monto) => lista(subir(rancho({ egresos: [egreso], creditos: [credito(abonos, monto)] }), { n: 50, pagos: [{ fecha: "2026-05-01", de: [[U(1), 600]] }] })).pagos;
  assert.equal(con([]).porAnotar.length, 1); assert.equal(con([{ id: "a", fecha: "2026-05-04", monto: 600 }]).porAnotar.length, 0, "mismo importe, a tres días: es el mismo"); assert.equal(con([{ id: "a", fecha: "2026-07-04", monto: 600 }]).porAnotar.length, 0, "y éste ya no cabe: se deben 400"); assert.equal(con([{ id: "a", fecha: "2026-07-04", monto: 600 }]).noCaben.length, 1); assert.equal(con([{ id: "a", fecha: "2026-07-04", monto: 300 }]).porAnotar.length, 1);
  assert.deepEqual([con([{ id: "a", fecha: "2026-07-04", monto: 1000 }]).porAnotar.length, con([{ id: "a", fecha: "2026-07-04", monto: 1000 }]).noCaben.length], [0, 0], "ya se debe cero: el comprobante sólo lo confirma, no hay qué revisar");
  // De un gasto que se capturó como pagado, su comprobante no vuelve a sacar el dinero.
  const pagado = lista(subir(rancho({ egresos: [{ ...egreso, metodo: "transferencia", creditoId: undefined }] }), { n: 50, pagos: [{ fecha: "2026-05-01", de: [[U(1), 600]] }] })).pagos; assert.deepEqual([pagado.porAnotar.length, pagado.sinFactura.n], [0, 0]);
});

/* ════════════ NADA DOS VECES ════════════ */
test("la_misma_factura_no_entra_dos_veces_aunque_venga_en_dos_archivos_o_ya_este_en_un_gasto", () => {
  const d = subir(rancho({ egresos: [{ id: "e9", fecha: "2026-03-01", monto: 70, concepto: "x", categoria: "otro", uuid: U(7).toLowerCase() }] }), { n: 1 }, { n: 1, archivo: "la misma otra vez.xml" }, { n: 7, total: 70 });
  assert.equal(lista(d).n, 1, "una por folio fiscal, y la que ya está en un gasto no sale"); const r = meter(d, todo); assert.equal(r.metidas, 1); assert.equal(gastos(d).filter(e => String(e.uuid).toUpperCase() === U(1)).length, 1);
  assert.ok(bandejaDe(d.eventos).filter(x => x.cfdi.uuid === U(1)).every(x => x.estado === "incorporado"), "los dos archivos salen de la bandeja");
  // Dos teléfonos sin señal: el mismo identificador, así que al juntarse queda una.
  const a = subir(rancho(), { n: 1, metodo: "PPD" }, { n: 50, pagos: [{ fecha: "2026-04-01", de: [[U(1), 1000]] }] }), r1 = meterFacturas(lista(a), todo, { ...a, quien: QUIEN, hoy: HOY, cuando: CUANDO, azar: 0.1 }), r2 = meterFacturas(lista(a), todo, { ...a, quien: { ...QUIEN, id: "u2" }, hoy: HOY, cuando: "2026-12-24T19:00:00.000Z", azar: 0.9 }), ids = (r) => [...r.ops.map(o => o.item.id), ...r.eventos.map(e => e.id)];
  assert.deepEqual(ids(r1), ids(r2)); assert.equal(new Set(ids(r1)).size, ids(r1).length);
});

test("la_que_ya_esta_capturada_a_mano_con_ese_importe_y_esos_dias_se_pregunta_y_la_app_no_decide_sola", () => {
  const aMano = { id: "e1", fecha: "2026-03-10", monto: 1000, concepto: "Fertilizantes para el ajo", proveedor: FERTI.nombre, categoria: "insumos", destinoInsumo: "produccion", cultivo: "Ajo" }, d = subir(rancho({ egresos: [aMano] }), { n: 1 }, { n: 2, total: 40 }), l = lista(d), f = l.proveedores[0].facturas.find(x => x.uuid === U(1));
  assert.deepEqual([f.parecida.de, f.parecida.id], ["gasto", "e1"]); assert.match(f.parecida.criterio, /mismo importe al centavo · el mismo día · el nombre coincide/);
  // Aunque sea el mismo día, el mismo importe y el mismo proveedor: mientras nadie conteste no entra ni se liga.
  const v = revisarDicho(l, { [clave(FERTI)]: { destino: "cultivo:Ajo" } }); assert.deepEqual([v.nuevas, v.ligar, v.faltaParecida], [1, 0, 1]); const nada = meter(d, { [clave(FERTI)]: { destino: "cultivo:Ajo" } }); assert.deepEqual([nada.metidas, nada.ligadas, gastos(d).find(x => x.id === "e1").uuid], [1, 0, undefined]);
  // Es la misma: no se crea otro gasto, sólo se le anota su factura, sin pedir para qué fue (el gasto ya lo dice).
  const r = meter(d, { [clave(FERTI)]: { mismas: true } }); assert.deepEqual([r.metidas, r.ligadas], [0, 1]); assert.equal(gastos(d).length, 2); const e = gastos(d).find(x => x.id === "e1"); assert.deepEqual({ ...e, uuid: 0, rfcEmisor: 0, aNombreDe: 0, tieneComprobanteFiscal: 0, ligadoAlSat: 0 }, { ...aMano, uuid: 0, rfcEmisor: 0, aNombreDe: 0, tieneComprobanteFiscal: 0, ligadoAlSat: 0 }, "sólo se le anota su factura"); assert.equal(e.uuid, U(1));
  assert.equal(bandejaDe(d.eventos).find(x => x.nombre === "1.xml").estado, "incorporado"); assert.equal(lista(d).n, 0);
  // Es otra compra: entra aparte.
  const o = subir(rancho({ egresos: [aMano] }), { n: 1 }); meter(o, { [clave(FERTI)]: { destino: "general", mismas: false } }); assert.deepEqual([gastos(o).length, gastos(o).find(x => x.id === "e1").uuid], [2, undefined]);
  // Uno que nadie había dicho qué fue toma la respuesta de su proveedor: si no, seguiría sin contar en los costos.
  const s = subir(rancho({ egresos: [{ id: "e1", fecha: "2026-03-12", monto: 1000, concepto: "Fertilizantes", categoria: "insumos" }] }), { n: 1 }); assert.equal(revisarDicho(lista(s), { [clave(FERTI)]: { mismas: true } }).faltaDestino, 1); meter(s, { [clave(FERTI)]: { destino: "cultivo:Ajo", mismas: true } }); assert.deepEqual([gastos(s).length, destinoDeGasto(gastos(s)[0]), gastos(s)[0].monto], [1, "cultivo:Ajo", 1000]);
});

test("si_cuadra_con_varios_gastos_o_el_nombre_no_coincide_la_app_pregunta_y_no_escoge", () => {
  const g = (id, fecha, concepto) => ({ id, fecha, monto: 1000, concepto, categoria: "servicios" }), dos = subir(rancho({ egresos: [g("e1", "2026-03-09", "Fertilizantes"), g("e2", "2026-03-12", "Fertilizantes")] }), { n: 1 }), l = lista(dos), f = l.proveedores[0].facturas[0];
  assert.deepEqual([f.candidatos.length, f.parecida.id], [2, "e1"]); const v = revisarDicho(l, { [clave(FERTI)]: { destino: "general" } }); assert.deepEqual([v.nuevas, v.ligar, v.faltaParecida], [0, 0, 1], "aunque ya se dijo para qué fue, falta decir si es la misma");
  meter(dos, { [clave(FERTI)]: { destino: "general" }, [U(1)]: { es: "e2" } }); assert.deepEqual(gastos(dos).map(e => [e.id, e.uuid]), [["e1", undefined], ["e2", U(1)]], "se liga al que la persona escogió");
  const otro = subir(rancho({ egresos: [g("e1", "2026-03-09", "Luz del pozo")] }), { n: 1 }); assert.equal(revisarDicho(lista(otro), {}).faltaParecida, 1); meter(otro, { [clave(FERTI)]: { mismas: true } }); assert.deepEqual([gastos(otro).length, gastos(otro)[0].uuid], [1, U(1)]);
  // A más de siete días, o por un centavo de diferencia, es otra compra.
  for (const e of [g("e1", "2026-03-18", "Fertilizantes"), { ...g("e1", "2026-03-10", "Fertilizantes"), monto: 1000.01 }]) assert.equal(lista(subir(rancho({ egresos: [e] }), { n: 1 })).proveedores[0].facturas[0].parecida, null);
});

test("un_gasto_capturado_tapa_una_sola_factura_aunque_haya_varias_iguales", () => {
  const d = subir(rancho({ egresos: [{ id: "e1", fecha: "2026-03-11", monto: 1000, concepto: "Fertilizantes", categoria: "servicios" }] }), { n: 1, fecha: "2026-03-07" }, { n: 2, fecha: "2026-03-11" }, { n: 3, fecha: "2026-03-13" }), fs = lista(d).proveedores[0].facturas;
  assert.deepEqual(fs.map(f => [f.uuid, f.parecida?.id]).sort(), [[U(1), undefined], [U(2), "e1"], [U(3), undefined]], "la más cercana en fecha");
  const r = meter(d, { [clave(FERTI)]: { destino: "general", mismas: true } }); assert.deepEqual([r.metidas, r.ligadas, gastos(d).length], [2, 1, 3]);
  // Y si por error se le dice a dos facturas el mismo gasto, la segunda no entra y se dice.
  const x = subir(rancho({ egresos: [{ id: "e1", fecha: "2026-03-11", monto: 1000, concepto: "Fertilizantes", categoria: "servicios" }] }), { n: 1 }, { n: 2, fecha: "2026-03-11" }), rr = meter(x, { [clave(FERTI)]: { destino: "general" }, [U(1)]: { es: "e1" }, [U(2)]: { es: "e1" } }); assert.deepEqual([rr.ligadas, rr.noEntraron.length], [1, 1]); assert.match(rr.noEntraron[0].dice, /ya se ligó a otra/);
});

test("la_que_ya_esta_en_deudas_se_pregunta_y_si_es_la_misma_no_nace_otra_deuda", () => {
  // Alguien anotó la deuda y no su gasto. La factura es ese gasto; la escribieron sin el S.A. de C.V. y es el mismo proveedor.
  const con = (mas) => subir(rancho({ creditos: [{ id: "cr-mano", concepto: "Urea fiada", proveedor: "Fertilizantes Inventados", monto: 1000, fecha: "2026-03-08", abonos: [{ id: "a1", fecha: "2026-04-01", monto: 400 }], estado: "activo", formaPago: "cosecha", recibido: "cosas", ...mas }] }), { n: 1 });
  const d = con(), f = lista(d).proveedores[0].facturas[0]; assert.deepEqual([f.parecida.de, f.parecida.id, f.parecida.fecha, f.parecida.que], ["deuda", "cr-mano", "2026-03-08", "Urea fiada"]); assert.equal(meter(d, todo).ok, false, "aunque diga de contado, pregunta: si ya se debe, ese dinero no ha salido");
  assert.deepEqual(revisarDicho(lista(d), { [clave(FERTI)]: { mismas: true } }).faltaDestino, 1, "es la misma deuda, pero falta decir para qué fue el gasto");
  const r = meter(d, { [clave(FERTI)]: { destino: "cultivo:Ajo", mismas: true } }); assert.deepEqual([r.metidas, r.fiadas, gastos(d).length, deudas(d).length], [1, 1, 1, 1]); const [e] = gastos(d), [c] = deudas(d);
  assert.deepEqual([c.id, c.egresoId, c.abonos.length, e.creditoId, e.metodo, e.uuid, saldoCredito(c).saldo], ["cr-mano", e.id, 1, "cr-mano", "credito", U(1), 600]); const x = cuentas(d); assert.deepEqual([x.costo, x.sale, x.debe], [1000, 400, 600]);
  const o = con(); meter(o, { [clave(FERTI)]: { destino: "general", mismas: false } }); assert.deepEqual([gastos(o)[0].metodo, deudas(o).length], ["transferencia", 1], "si es otra, entra como dice la factura y la deuda se queda como estaba");
  // También la que tenía su gasto y alguien lo canceló para meterlo con su factura: la deuda se había quedado viva por sus abonos.
  const q = con({ egresoId: "e-x" }); q.egresos = [marcarCancelado({ id: "e-x", fecha: "2026-03-08", monto: 1000, concepto: "Urea", categoria: "otro", metodo: "credito", creditoId: "cr-mano" }, { motivo: "va con su factura", quien: "X" })]; meter(q, { [clave(FERTI)]: { destino: "general", mismas: true } }); assert.deepEqual([deudas(q).length, deudas(q)[0].egresoId, saldoCredito(deudas(q)[0]).saldo], [1, gastos(q)[0].id, 600]);
  const nada = (mas) => assert.equal(lista(con(mas)).proveedores[0].facturas[0].parecida, null); nada({ recibido: "dinero", formaPago: "dinero" }); nada({ fecha: "2026-01-08" }); nada({ proveedor: "Otro proveedor" });
});

test("lo_que_parece_pagado_de_la_caja_de_la_raya_se_avisa_y_no_entra_hasta_que_se_diga", () => {
  const cajaRaya = { gastos: [{ llave: "c1", fecha: "2026-03-14", monto: 485, concepto: "DE GAS PARA MONTACARGAS" }, { llave: "c2", fecha: "2026-03-30", monto: 1000, concepto: "OTRA COSA" }] }, arma = () => subir(rancho({ cajaRaya }), { n: 1, total: 485 }, { n: 2, total: 1000 }), d = arma(), l = lista(d), f = l.proveedores[0].facturas.find(x => x.uuid === U(1));
  assert.deepEqual([f.parecida.de, f.parecida.que, f.parecida.fecha], ["caja_raya", "DE GAS PARA MONTACARGAS", "2026-03-14"]); assert.equal(l.proveedores[0].facturas.find(x => x.uuid === U(2)).parecida, null, "a veinte días es otra");
  const dicho = { [clave(FERTI)]: { destino: "general" } }; assert.deepEqual([revisarDicho(l, dicho).nuevas, revisarDicho(l, dicho).faltaParecida], [1, 1]);
  const r = meter(d, { ...dicho, [U(1)]: { es: "misma" } }); assert.deepEqual([r.metidas, r.yaContadas, gastos(d).length], [1, 1, 1]); const doc = bandejaDe(d.eventos).find(x => x.nombre === "1.xml"); assert.equal(doc.estado, "descartado"); assert.match(doc.motivo, /Ya está contada en la caja de la raya: DE GAS PARA MONTACARGAS/);
  // Si es otra compra, entra; y lo de la raya sigue contando: sin decirlo, un gasto igual a tres días o menos se da por el mismo.
  const cerca = { gastos: [{ llave: "c1", fecha: "2026-03-11", monto: 485, concepto: "GAS" }] }, cuesta = (x) => egresosContables(x).filter(e => !e.cancelado).reduce((t, e) => sumarDinero(t, e.monto), 0), o = subir(rancho({ cajaRaya: cerca }), { n: 1, total: 485 }, { n: 2, total: 485 });
  assert.deepEqual(lista(o).proveedores[0].facturas.map(x => !!x.parecida).sort(), [false, true], "uno de la raya tapa una sola"); meter(o, { [clave(FERTI)]: { destino: "general", mismas: false } }); assert.equal(gastos(o).length, 2); assert.equal(cuesta(o), 1455, "las dos facturas y lo de la raya: tres compras");
  const m = subir(rancho({ cajaRaya: cerca }), { n: 1, total: 485 }, { n: 2, total: 485 }); meter(m, { [clave(FERTI)]: { destino: "general", mismas: true } }); assert.equal(cuesta(m), 970, "una era la de la raya: dos compras");
  // Lo mismo una compra que capturó alguien del rancho, o una entrada al almacén con su costo: ese dinero ya cuenta por su lado.
  const c = lista(subir(rancho({ compras: [{ id: "k1", fecha: "2026-03-11", monto: 1000, estado: "aprobada", descripcion: "Alambre" }], entradas_inv: [{ id: "n1", fecha: "2026-03-10", costo_total: 40, concepto: "Clavo", cantidad: 1 }, { id: "n2", fecha: "2026-03-10", costo_total: 30, yaEsEgreso: true, egresoId: "z" }] }), { n: 1 }, { n: 2, total: 40 }, { n: 3, total: 30 })).proveedores[0].facturas;
  assert.deepEqual(c.map(x => [x.uuid, x.parecida?.de]).sort(), [[U(1), "compra del personal"], [U(2), "entrada del almacén"], [U(3), undefined]]);
  // Y una salida de la caja chica, o el flete de un envío a la bodega. La salida que ya dejó su gasto se liga a ese gasto.
  const k = lista(subir(rancho({ cajachica: [{ id: "s1", tipo: "salida", fecha: "2026-03-09", monto: 1000, concepto: "Refacción" }, { id: "s2", tipo: "salida", fecha: "2026-03-09", monto: 40, concepto: "Clavo" }], egresos: [{ id: "eg-s2", cajachicaId: "s2", fecha: "2026-03-09", monto: 40, concepto: "Clavo", categoria: "otro" }], envios_bodega: [{ id: "v1", fecha: "2026-03-12", transporte: 700, cantidad: 5, unidad: "t", cultivo: "Ajo" }] }), { n: 1 }, { n: 2, total: 40 }, { n: 3, total: 700, vende: ["FLETE"] })).proveedores[0].facturas;
  assert.deepEqual(k.map(x => [x.uuid, x.parecida?.de, x.parecida?.id]).sort(), [[U(1), "salida de caja chica", "s1"], [U(2), "gasto", "eg-s2"], [U(3), "envio", "envio:v1"]]);
});

test("avisa_de_dos_igualitas_con_folio_distinto_y_de_lo_que_ya_se_capturo_de_ese_proveedor_por_otra_cantidad", () => {
  // El XML no dice si a una la cancelaron: dos del mismo día, el mismo importe y el mismo proveedor es la única seña. Entran, pero se dice.
  const d = subir(rancho({ egresos: [{ id: "a", fecha: "2026-03-05", monto: 5000, concepto: "Fertilizante de marzo", proveedor: "Fertilizantes Inventados", categoria: "insumos", destinoInsumo: "general" }, { id: "b", fecha: "2025-01-05", monto: 70, concepto: "x", proveedor: "Fertilizantes Inventados", categoria: "otro" }] }), { n: 1 }, { n: 2 }, { n: 3, total: 40 }, { n: 4, de: GASO, total: 9 }), g = de(lista(d), FERTI);
  assert.deepEqual(g.igualitas, [{ fecha: "2026-03-10", total: 1000, n: 2 }]); assert.deepEqual(de(lista(d), GASO).igualitas, []);
  // Y lo que alguien ya había capturado a mano de ese proveedor por esos días, aunque la cantidad no cuadre: un solo gasto por varias facturas se contaría dos veces.
  assert.deepEqual(g.sinFactura, { n: 1, monto: 5000 }, "el de hace un año no viene al caso"); assert.deepEqual(de(lista(d), GASO).sinFactura, { n: 0, monto: 0 });
  const m = subir(rancho({ egresos: [{ id: "a", fecha: "2026-03-09", monto: 1000, concepto: "Urea", proveedor: "Fertilizantes Inventados", categoria: "otro" }] }), { n: 1 }); assert.deepEqual(de(lista(m), FERTI).sinFactura, { n: 0, monto: 0 }, "del que sí cuadra se pregunta aparte");
});

test("lo_que_ya_se_metio_en_otro_telefono_y_aqui_no_ha_bajado_no_se_ofrece", () => {
  // Llegó el aviso de que la factura se ligó a un gasto, y el gasto con su folio todavía no: ofrecerla haría otro.
  const d = subir(rancho({ egresos: [{ id: "e1", fecha: "2026-03-10", monto: 1000, concepto: "Urea", proveedor: FERTI.nombre, categoria: "otro" }] }), { n: 1 }), viejo = structuredClone(d.egresos); meter(d, { [clave(FERTI)]: { mismas: true } }); d.egresos = viejo; assert.deepEqual([lista(d).n, lista(d).sinBajar], [0, 0], "el gasto está, sin su folio: ya entró en él");
  d.egresos = []; assert.deepEqual([lista(d).n, lista(d).sinBajar], [0, 1], "el gasto ni ha bajado: se dice"); d.egresos = viejo.map(e => marcarCancelado(e, { motivo: "x", quien: "X" })); assert.deepEqual([lista(d).n, lista(d).sinBajar], [1, 0], "lo cancelaron: se vuelve a ofrecer");
});

test("si_se_cancela_el_gasto_la_factura_vuelve_a_salir_y_su_deuda_no_se_paga_dos_veces", () => {
  const d = subir(rancho(), { n: 1, metodo: "PPD", total: 1000 }, { n: 50, pagos: [{ fecha: "2026-05-01", de: [[U(1), 600]] }] }, { n: 2 }); meter(d, todo);
  // En Finanzas alguien cancela los dos gastos: la deuda con abonos se queda viva (`loQueVaConEl`), la otra factura ni tenía.
  d.egresos = d.egresos.map(e => marcarCancelado(e, { motivo: "me equivoqué", quien: "X" })); const l = lista(d); assert.equal(l.n, 2); assert.deepEqual(l.proveedores[0].facturas.map(f => [f.uuid, f.cancelado, f.historico]), [[U(1), "me equivoqué", false], [U(2), "me equivoqué", false]]);
  meter(d, todo); assert.equal(d.egresos.length, 4, "lo cancelado se queda, tachado, y nace otro"); assert.equal(gastos(d).length, 2); assert.equal(deudas(d).length, 1, "la misma deuda"); assert.equal(deudas(d)[0].egresoId, gastos(d).find(e => e.uuid === U(1)).id); assert.equal(flujoDe(normalizeData(structuredClone(d))).egresos, 1600, "600 del abono y 1,000 de la de contado");
});

/* ════════════ LO QUE NO ENTRA ════════════ */
test("lo_que_no_es_del_rancho_se_descarta_con_su_motivo_y_se_puede_regresar", () => {
  const d = subir(rancho(), { n: 1, de: FERRE }, { n: 2, de: FERRE, total: 5, alHistorico: true }, { n: 3 }), r = meter(d, { [clave(FERRE)]: { destino: "ajena" } }); assert.deepEqual([r.metidas, r.descartadas, gastos(d).length], [0, 2, 0]);
  const docs = () => bandejaDe(d.eventos).filter(x => x.cfdi.emisor.rfc === FERRE.rfc); assert.deepEqual(docs().map(x => [x.estado, x.motivo]), [["descartado", MOTIVO_AJENA], ["descartado", MOTIVO_AJENA]]); const l = lista(d); assert.deepEqual(l.proveedores.map(g => g.rfc), [FERTI.rfc]); assert.deepEqual(l.descartadas.map(g => [g.nombre, g.n, g.monto]), [[FERRE.nombre, 2, 1005]]);
  const v = regresarDescartadas(l.descartadas[0].facturas, { ...d, quien: QUIEN, cuando: CUANDO }); guarda(d, v); assert.equal(lista(d).n, 3); assert.equal(meter(d, { [clave(FERRE)]: { destino: "ajena" } }).descartadas, 2, "y se puede volver a decir"); assert.equal(lista(d).n, 1);
});

// 24 dic: las del año traen también lo de la bodega y lo de la casa. Se dice una vez por proveedor, y el mes que sigue ya viene propuesto.
test("lo_de_la_bodega_se_dice_con_su_nombre_y_no_cuenta_en_el_rancho", () => {
  const d = subir(rancho(), { n: 1, total: 700 }), antes = resultadoDe(normalizeData(d)).egresos; assert.ok(menuDeDestinos(d).noCuenta.some(([k, t]) => k === "bodega" && t === "Es de la bodega"));
  const r = meter(d, { [clave(FERTI)]: { destino: "bodega" } }); assert.ok(r.ok, r.dice); assert.equal(gastos(d).length, 0); assert.equal(resultadoDe(normalizeData(d)).egresos, antes); assert.deepEqual(lista(d).descartadas.map(g => g.facturas[0].motivo), ["Es de la bodega"]);
});
test("de_quien_nunca_ha_sido_del_rancho_se_propone_lo_mismo_la_vez_siguiente", () => {
  const dice = (d, p) => de(lista(d), p)?.propuesto?.valor || "";
  const d = subir(rancho(), { n: 1 }, { n: 2, de: GASO }, { n: 3, de: LUZ }, { n: 4, de: FERRE }); meter(d, { [clave(FERTI)]: { destino: "bodega" }, [clave(GASO)]: { destino: "ajena" }, [clave(LUZ)]: { destino: "cancelada" }, [clave(FERRE)]: { destino: "general" } });
  subir(d, { n: 11, fecha: "2026-04-10" }, { n: 12, de: GASO, fecha: "2026-04-10" }, { n: 13, de: LUZ, fecha: "2026-04-10" }, { n: 14, de: FERRE, fecha: "2026-04-10" });
  assert.deepEqual([FERTI, GASO, LUZ, FERRE].map(p => dice(d, p)), ["bodega", "ajena", "", "general"], "que cancelaron una no dice nada de las demás"); assert.equal(de(lista(d), GASO).propuesto.fecha, "2026-03-10");
  const v = revisarDicho(lista(d), {}); assert.deepEqual([v.nuevas, v.descartar, v.propuestas, v.faltan], [1, 2, 3, 1], "se sabe cuántas van propuestas, también las que no van a contar");
  const r = meter(d, {}); assert.ok(r.ok, r.dice); assert.deepEqual([gastos(d).length, lista(d).n], [2, 1], "lo propuesto vale al tocar el botón: dos se descartan, una es gasto y la que no se sabe se queda");
  // Si ese proveedor sí tiene algo que cuenta, una que no era del rancho no contesta por las demás.
  const m = subir(rancho(), { n: 21, de: GASO }, { n: 22, de: GASO, fecha: "2026-04-01" }); meter(m, { [clave(GASO)]: { destino: "maquina:m1" }, [U(22)]: { destino: "ajena" } }); subir(m, { n: 23, de: GASO, fecha: "2026-05-01" }); assert.equal(dice(m, GASO), "maquina:m1");
});
test("a_nombre_de_otro_rfc_va_aparte_y_sin_proponer", () => {
  const ya = { id: "e", fecha: "2026-01-01", monto: 1, concepto: "x", categoria: "servicios", rfcEmisor: FERTI.rfc, uuid: "u" }, d = subir(rancho({ egresos: [ya] }), { n: 1 }, { n: 2, a: AJENO, total: 300 }), l = lista(d);
  assert.deepEqual([l.n, l.proveedores[0].n, l.aparte.map(g => [g.nombre, g.n, g.monto, g.propuesto, g.aNombreDe])], [1, 1, [[FERTI.nombre, 1, 300, null, ["RANCHO DE PRUEBA"]]]]); assert.equal(revisarDicho(l, {}).nuevas, 1, "la propuesta es sólo para las suyas");
  meter(d, { [l.aparte[0].clave]: { destino: "general" } }); assert.deepEqual(gastos(d).map(e => e.aNombreDe).filter(Boolean).sort(), [RANCHO, AJENO].sort(), "si alguien dice que sí es del rancho, entra y dice a nombre de quién está");
});

test("lo_que_un_titular_le_factura_a_otro_no_es_un_gasto_del_rancho", () => {
  const d = subir(rancho(), { n: 1, de: { rfc: OTRO_TITULAR, nombre: "TITULAR DOS" }, total: 4000 }), l = lista(d); assert.equal(l.n, 0); assert.deepEqual([l.fuera.entreTitulares.n, l.fuera.entreTitulares.monto], [1, 4000]);
});

test("las_notas_de_credito_los_dolares_lo_que_emitio_el_rancho_y_la_nomina_no_entran_y_se_dice_cuantas", () => {
  const d = subir(rancho(), { n: 1, tipo: "E", total: 100 }, { n: 2, moneda: "USD", total: 50 }, { n: 3, de: { rfc: RANCHO, nombre: "TITULAR UNO" }, a: AJENO, total: 9000 }, { n: 4, tipo: "N", de: { rfc: RANCHO, nombre: "TITULAR UNO" }, a: "PEIN900101AB1", total: 2000 }, { n: 5, tipo: "T", total: 0 }, { n: 6, total: 0 }), l = lista(d), f = l.fuera;
  assert.equal(l.n, 0); assert.deepEqual([f.notas.n, f.notas.monto, f.otraMoneda.n, f.otraMoneda.por, f.emitidas.n, f.emitidas.monto, f.nomina.n, f.nomina.monto, f.otros.n], [1, 100, 1, { USD: 50 }, 1, 9000, 1, 2000, 2]);
});

/* ════════════ LAS NOTAS DE CRÉDITO ════════════ */
// 24 dic: el descuento, la devolución y la aplicación de un anticipo llegan en un CFDI de egreso que dice a cuál factura le baja. Sin bajarla, lo que se
// pagó con anticipo contaba dos veces: en la factura del anticipo y en la del total.
test("una_nota_de_credito_le_baja_a_su_factura_y_se_ve_antes_de_meterla", () => {
  const d = subir(rancho(), { n: 1, total: 1160, iva: 160 }, { n: 2, tipo: "E", total: 116, iva: 16, relacion: ["01", U(1)], fecha: "2026-03-25" }, { n: 3, total: 500 }), l = lista(d), f = de(l, FERTI).facturas.find(x => x.uuid === U(1));
  assert.deepEqual([f.total, f.neto, f.ivaNeto, f.notas.map(x => x.monto)], [1160, 1044, 144, [116]], "y el IVA que se dice es el que queda"); assert.deepEqual([l.n, l.monto, de(l, FERTI).monto, de(l, FERTI).rebaja, l.fuera.notas.n], [2, 1544, 1544, { n: 1, monto: 116 }, 0]);
  const v = revisarDicho(l, todo); assert.equal(v.monto, 1544, "el botón dice lo mismo que va a quedar"); const r = meter(d, todo), e = gastos(d).find(x => x.uuid === U(1)); assert.equal(r.monto, 1544);
  assert.deepEqual([e.monto, e.iva, e.totalFactura, e.fecha, e.notas.map(x => [x.uuid, x.monto])], [1044, 144, 1160, "2026-03-10", [[U(2), 116]]], "queda dicho cuánto era y qué le bajó"); assert.deepEqual(cuentas(d), { ...cuentas(d), costo: 1544, sale: 1544 });
  assert.deepEqual(laBandeja(bandejaDe(d.eventos), lista(d)).map(x => x.estado), ["incorporado", "incorporado", "incorporado"], "la nota se cierra con su factura"); assert.equal(lista(d).notas.porAplicar.length, 0); subir(d, { n: 2, archivo: "otra vez.xml", tipo: "E", total: 116, iva: 16, relacion: ["01", U(1)] }); assert.equal(lista(d).notas.porAplicar.length, 0, "bajada dos veces, le baja una");
});
test("lo_que_se_pago_con_anticipo_cuesta_una_sola_vez", () => {
  // El camino del SAT: la factura del anticipo, la del total que lo menciona, y el egreso que le baja el anticipo a la del total.
  const d = subir(rancho(), { n: 1, total: 100000 }, { n: 2, total: 500000, relacion: ["07", U(1)], fecha: "2026-04-10" }, { n: 3, tipo: "E", total: 100000, relacion: ["07", U(2)], fecha: "2026-04-10" }); meter(d, todo);
  assert.deepEqual(gastos(d).map(e => e.monto).sort((a, b) => a - b), [100000, 400000]); assert.deepEqual([cuentas(d).costo, cuentas(d).sale], [500000, 500000]);
});
test("a_credito_la_nota_tambien_le_baja_a_la_deuda", () => {
  const d = subir(rancho(), { n: 1, total: 1000, metodo: "PPD" }, { n: 2, tipo: "E", total: 50, relacion: ["01", U(1)] }, { n: 3, pagos: [{ fecha: "2026-04-01", de: [[U(1), 950]] }] }); const r = meter(d, todo), [c] = deudas(d);
  assert.equal(r.fiadas, 1); assert.deepEqual([c.monto, saldoCredito(c).saldo, gastos(d)[0].monto], [950, 0, 950]); assert.deepEqual([cuentas(d).costo, cuentas(d).sale], [950, 950]);
  // Si la deuda ya estaba capturada por el total, es ésa y también baja.
  const y = subir(rancho({ creditos: [{ id: "cr1", proveedorId: "pr1", proveedor: FERTI.nombre, concepto: "Urea", monto: 1000, fecha: "2026-03-10", estado: "activo", abonos: [], recibido: "cosas", formaPago: "dinero" }], proveedores: [{ id: "pr1", nombre: FERTI.nombre, rfc: FERTI.rfc }] }), { n: 1, total: 1000, metodo: "PPD" }, { n: 2, tipo: "E", total: 50, relacion: ["01", U(1)] });
  meter(y, { [clave(FERTI)]: { destino: "general", mismas: true } }); assert.deepEqual(deudas(y).map(x => [x.id, x.monto]), [["cr1", 950]]); assert.equal(gastos(y)[0].monto, 950);
});
test("la_nota_que_llega_cuando_su_factura_ya_es_gasto_se_aplica_de_un_toque_y_una_sola_vez", () => {
  const d = subir(rancho(), { n: 1, total: 1000, metodo: "PPD" }, { n: 3, total: 300 }); meter(d, { [clave(FERTI)]: { destino: "general", pagadas: false } }); subir(d, { n: 2, tipo: "E", total: 50, relacion: ["03", U(1)], fecha: "2026-05-01" }, { n: 4, tipo: "E", total: 20, relacion: ["01", U(3)] });
  const l = lista(d); assert.deepEqual(l.notas.porAplicar.map(x => [x.nota.uuid, x.nota.monto, x.egreso.uuid]).sort(), [[U(2), 50, U(1)], [U(4), 20, U(3)]]); assert.equal(laBandeja(bandejaDe(d.eventos), l).filter(x => x.estado === "propuesto").length, 2, "eso sí está por atender"); assert.match(queDiceLaBandeja(bandejaDe(d.eventos).find(x => x.nombre === "2.xml"), l), /se aplica en "Facturas"/);
  const r = aplicarNotas(l, { ...d, quien: QUIEN, hoy: HOY, cuando: CUANDO, azar: az() }); assert.deepEqual([r.ok, r.n, r.monto], [true, 2, 70]); guarda(d, r); assert.deepEqual(gastos(d).map(e => e.monto).sort((a, b) => a - b), [280, 950]); assert.equal(deudas(d)[0].monto, 950); assert.deepEqual([cuentas(d).costo, cuentas(d).debe], [1230, 950]);
  assert.equal(lista(d).notas.porAplicar.length, 0); assert.equal(aplicarNotas(lista(d), { ...d, quien: QUIEN, hoy: HOY, cuando: CUANDO }).ok, false); assert.ok(bandejaDe(d.eventos).every(x => x.estado === "incorporado"));
});
test("la_que_devuelve_todo_deja_su_factura_en_cero_y_no_hay_gasto_que_meter", () => {
  const d = subir(rancho(), { n: 1, total: 800 }, { n: 2, tipo: "E", total: 800, relacion: ["03", U(1)] }, { n: 3, total: 90 }), l = lista(d); assert.deepEqual([l.n, l.monto, l.fuera.anuladas.n, l.fuera.anuladas.monto], [1, 90, 1, 800]);
  meter(d, todo); assert.equal(cuentas(d).costo, 90); assert.equal(laBandeja(bandejaDe(d.eventos), lista(d)).filter(x => x.estado === "propuesto").length, 0);
});
test("una_nota_de_varias_facturas_se_reparte_entre_ellas_al_centavo", () => {
  const d = subir(rancho(), { n: 1, total: 100 }, { n: 2, total: 200, de: { ...FERTI } }, { n: 3, total: 33.33 }, { n: 4, tipo: "E", total: 10, relacion: ["01", U(1), U(2), U(3)] }), l = lista(d); assert.equal(l.monto, 323.33); meter(d, todo); assert.equal(cuentas(d).costo, 323.33); assert.equal(sumarDinero(gastos(d).flatMap(e => e.notas.map(x => x.monto))), 10);
  // Si se deja una para después, la nota le sigue bajando lo suyo cuando entre.
  const y = subir(rancho(), { n: 1, total: 100 }, { n: 2, total: 300 }, { n: 4, tipo: "E", total: 40, relacion: ["01", U(1), U(2)] }); meter(y, { ...todo, [U(2)]: { destino: "despues" } }); assert.equal(cuentas(y).costo, 90); assert.equal(lista(y).monto, 270); meter(y, todo); assert.equal(cuentas(y).costo, 360);
});
test("la_nota_que_no_se_sabe_de_cual_es_o_ya_no_cabe_no_baja_nada_y_se_dice_por_que", () => {
  const d = subir(rancho(), { n: 1, total: 100 }, { n: 2, tipo: "E", total: 10 }, { n: 3, tipo: "E", total: 20, relacion: ["01", U(900)] }, { n: 4, tipo: "E", total: 150, relacion: ["01", U(1)] }, { n: 5, de: GASO, total: 70 }, { n: 6, tipo: "E", de: GASO, total: 7, relacion: ["01", U(5)] }), l = lista(d);
  assert.deepEqual([l.monto, l.fuera.notas.n, l.fuera.notas.monto], [163, 3, 180]); assert.deepEqual(Object.entries(l.fuera.notas.porque).sort(), [["es mayor que su factura", 1], ["no dice de cuál factura es", 1], ["su factura no está aquí", 1]]); assert.deepEqual([de(l, FERTI).notas, de(l, GASO).notas], [{ n: 3, monto: 180 }, { n: 0, monto: 0 }], "el proveedor las trae a la vista");
  // La de una factura que no era del rancho no espera nada; la que cambiaron por otra ya no vale.
  meter(d, { [clave(FERTI)]: { destino: "general" }, [clave(GASO)]: { destino: "ajena" } }); assert.match(queDiceLaBandeja(laBandeja(bandejaDe(d.eventos), lista(d)).find(x => x.nombre === "6.xml"), lista(d)), /su factura no cuenta aquí/);
  const y = subir(rancho(), { n: 1, total: 100 }, { n: 2, tipo: "E", total: 10, relacion: ["01", U(1)] }, { n: 3, tipo: "E", total: 12, relacion: ["04", U(2)] }); assert.equal(lista(y).monto, 100, "la nueva no dice de cuál factura es, y la de antes ya no vale");
});
test("a_un_gasto_que_alguien_ya_corrigio_o_que_ya_entro_al_almacen_no_le_baja_sola", () => {
  const con = (mas, entradas_inv = []) => { const d = subir(rancho(), { n: 1, total: 1000 }); meter(d, todo); Object.assign(d.egresos[0], mas); d.entradas_inv = entradas_inv.map(x => ({ ...x, egresoId: d.egresos[0].id })); subir(d, { n: 2, tipo: "E", total: 50, relacion: ["01", U(1)] }); const l = lista(d); return [l.notas.porAplicar.length, Object.keys(l.fuera.notas.porque)[0] || ""]; };
  assert.deepEqual(con({}), [1, ""]); assert.deepEqual(con({ monto: 950 }), [0, "a su gasto ya le corrigieron el importe"]); assert.deepEqual(con({}, [{ id: "n1", insumoId: "i1", cantidad: 1 }]), [0, "su compra ya entró al almacén: corrígele el costo allá"]);
});
test("la_factura_ligada_a_un_gasto_capturado_a_mano_tambien_queda_en_lo_que_costo", () => {
  const d = subir(rancho({ egresos: [{ id: "g1", fecha: "2026-03-09", monto: 1000, concepto: "Urea", categoria: "insumos", destinoInsumo: "general", proveedor: FERTI.nombre, metodo: "efectivo" }] }), { n: 1, total: 1000 }, { n: 2, tipo: "E", total: 50, relacion: ["01", U(1)] });
  const r = meter(d, { [clave(FERTI)]: { mismas: true } }); assert.equal(r.ligadas, 1); assert.deepEqual(gastos(d).map(e => [e.id, e.monto, e.uuid]), [["g1", 950, U(1)]]); assert.equal(cuentas(d).costo, 950);
});
// A mano se suele anotar lo que de verdad se pagó, ya sin el descuento: si sólo se busca por el total de la factura, esa compra contaba dos veces.
const URGE = { n: 1, total: 1160, iva: 160 }, SU_NOTA = { n: 2, tipo: "E", total: 116, iva: 16, relacion: ["01", U(1)], fecha: "2026-03-25" };
test("el_gasto_que_se_capturo_ya_sin_el_descuento_es_la_misma_compra_y_no_se_le_baja_otra_vez", () => {
  const d = subir(rancho({ egresos: [{ id: "g1", fecha: "2026-03-11", monto: 1044, concepto: "Urea", categoria: "insumos", destinoInsumo: "general", proveedor: FERTI.nombre, metodo: "efectivo" }] }), URGE, SU_NOTA);
  const f = de(lista(d), FERTI).facturas[0]; assert.deepEqual([f.parecida?.de, f.parecida?.id], ["gasto", "g1"]); const r = meter(d, { [clave(FERTI)]: { mismas: true } }); assert.deepEqual([r.ok, r.ligadas], [true, 1], r.dice);
  assert.deepEqual(gastos(d).map(e => [e.id, e.monto, e.iva, e.totalFactura, e.notas.map(x => x.monto), e.uuid]), [["g1", 1044, 144, 1160, [116], U(1)]]); assert.equal(cuentas(d).costo, 1044); assert.equal(lista(d).notas.porAplicar.length, 0); assert.ok(bandejaDe(d.eventos).every(x => x.estado === "incorporado"));
});
test("la_deuda_que_se_anoto_ya_sin_el_descuento_es_la_de_esa_factura", () => {
  const cr = { id: "cr1", proveedorId: "pr1", proveedor: FERTI.nombre, concepto: "Urea", monto: 1044, fecha: "2026-03-10", estado: "activo", abonos: [], recibido: "cosas", formaPago: "dinero" }, d = subir(rancho({ creditos: [cr], proveedores: [{ id: "pr1", nombre: FERTI.nombre, rfc: FERTI.rfc }] }), { ...URGE, metodo: "PPD" }, SU_NOTA, { n: 3, pagos: [{ fecha: "2026-04-01", de: [[U(1), 1044]] }] });
  assert.deepEqual([de(lista(d), FERTI).facturas[0].parecida?.de, de(lista(d), FERTI).facturas[0].parecida?.id], ["deuda", "cr1"]); const r = meter(d, { [clave(FERTI)]: { destino: "general", mismas: true } }); assert.deepEqual([r.ok, r.noEntraron.map(x => x.dice)], [true, []]);
  assert.deepEqual(deudas(d).map(c => [c.id, c.monto, saldoCredito(c).saldo]), [["cr1", 1044, 0]]); assert.deepEqual(gastos(d).map(e => [e.monto, e.iva, e.creditoId]), [[1044, 144, "cr1"]]); assert.deepEqual([cuentas(d).costo, cuentas(d).sale, cuentas(d).debe], [1044, 1044, 0]);
});
test("la_que_se_cancelo_con_su_nota_vuelve_a_entrar_por_lo_mismo_aunque_su_deuda_siguiera_viva", () => {
  const d = subir(rancho(), { ...URGE, metodo: "PPD" }, SU_NOTA); meter(d, { [clave(FERTI)]: { destino: "general", pagadas: false } }); d.creditos = d.creditos.map(c => ({ ...c, abonos: [{ id: "a-mano", fecha: "2026-04-01", monto: 44 }] }));
  d.egresos = d.egresos.map(e => marcarCancelado(e, { motivo: "me equivoqué", quien: "X" })); assert.equal(de(lista(d), FERTI).facturas[0].deuda?.monto, 1044); const r = meter(d, { [clave(FERTI)]: { destino: "general" } }); assert.deepEqual([r.metidas, r.noEntraron.map(x => x.dice)], [1, []]);
  assert.deepEqual([deudas(d).length, deudas(d)[0].monto, saldoCredito(deudas(d)[0]).saldo, gastos(d).map(e => e.monto)], [1, 1044, 1000, [1044]]);
});
test("al_gasto_ligado_se_le_anota_el_iva_de_su_factura_y_cuenta_igual_que_una_metida", () => {
  const d = subir(rancho({ egresos: [{ id: "g1", fecha: "2026-03-11", monto: 1160, concepto: "Urea", categoria: "insumos", destinoInsumo: "general", proveedor: FERTI.nombre, metodo: "efectivo" }] }), URGE); meter(d, { [clave(FERTI)]: { mismas: true } }); assert.deepEqual(gastos(d).map(e => [e.id, e.monto, e.iva]), [["g1", 1160, 160]]);
  d.eventos.push(cambiarAjuste({ permitido: true, clave: "iva_facturas", valor: "recupera", quien: QUIEN, cuando: CUANDO, fecha: HOY }).evento); assert.equal(gastosAlCosto(d.egresos, d.eventos, d.titulares)[0].monto, 1000);
});
test("una_nota_leida_antes_de_que_la_app_supiera_a_cual_le_baja_se_ofrece_leer_otra_vez", () => { assert.equal(leFaltaLectura({ formato: "xml", estado: "propuesto", cfdi: { tipo: "egreso" } }), true); assert.equal(leFaltaLectura({ formato: "xml", estado: "propuesto", cfdi: { tipo: "egreso", aplicaA: [] } }), false); });

test("la_factura_que_el_proveedor_cambio_por_otra_no_cuenta_y_vale_la_nueva", () => {
  // Venía mal y la hicieron otra vez: la nueva trae escrito a cuál cambia. En el ZIP vienen las dos.
  const d = subir(rancho(), { n: 1, total: 1000 }, { n: 2, total: 1160, fecha: "2026-03-12", relacion: ["04", U(1)] }), l = lista(d); assert.deepEqual([l.n, l.monto, l.fuera.cambiadas.n, l.fuera.cambiadas.monto], [1, 1160, 1, 1000]); meter(d, todo); assert.deepEqual(gastos(d).map(e => [e.uuid, e.monto]), [[U(2), 1160]]);
  // La de antes ya estaba metida (y a crédito, con su pago) cuando llegó la nueva: al entrar la nueva, aquélla y su deuda se cancelan. No cuentan las dos.
  const y = subir(rancho(), { n: 1, metodo: "PPD", folio: "7" }, { n: 50, pagos: [{ fecha: "2026-04-01", de: [[U(1), 300]] }] }); meter(y, todo); assert.equal(cuentas(y).costo, 1000); subir(y, { n: 2, total: 1160, folio: "8", relacion: ["04", U(1)] }); const f = lista(y).proveedores[0].facturas[0]; assert.deepEqual([f.cambia.uuid, f.cambia.monto], [U(1), 1000]);
  const r = meter(y, todo); assert.equal(r.cambiadas, 1); assert.deepEqual(gastos(y).map(e => [e.uuid, e.monto]), [[U(2), 1160]]); const vieja = y.egresos.find(e => e.uuid === U(1)); assert.deepEqual([vieja.cancelado, vieja.motivoCancelacion], [true, "La cambió la factura A-8"]); assert.equal(deudas(y).length, 0); assert.deepEqual([cuentas(y).costo, cuentas(y).sale], [1160, 1160]); assert.deepEqual(r.bitacora.map(b => b.sec).sort(), ["creditos", "egresos"]); assert.equal(lista(y).n, 0, "y la de antes no se vuelve a ofrecer");
  // Si a la deuda de la de antes alguien le abonó a mano, no se toca: se dice y la nueva espera.
  const m = subir(rancho(), { n: 1, metodo: "PPD" }); meter(m, { [clave(FERTI)]: { destino: "general", pagadas: false } }); m.creditos = m.creditos.map(c => ({ ...c, abonos: [{ id: "a-mano", fecha: "2026-04-01", monto: 5 }] })); subir(m, { n: 2, total: 1160, relacion: ["04", U(1)] }); const rm = meter(m, todo); assert.deepEqual([rm.ok, rm.noEntraron.length, gastos(m).length], [false, 1, 1]); assert.match(rm.dice, /ya tiene abonos/);
  // Si la nueva se descartó, la de antes vuelve a ofrecerse.
  const z = subir(rancho(), { n: 1 }, { n: 2, relacion: ["04", U(1)] }); meter(z, { [U(2)]: { destino: "ajena" } }); assert.deepEqual(lista(z).proveedores[0].facturas.map(x => x.uuid), [U(1)]);
});

test("lo_que_ya_se_descarto_no_vuelve_a_salir_porque_se_suba_otra_vez_el_zip", () => {
  // Cada mes se baja el año entero: la que ya se dijo que no es del rancho no se pregunta otra vez, aunque llegue en otro archivo.
  const d = subir(rancho(), { n: 1 }, { n: 2, total: 50 }); meter(d, { [U(1)]: { destino: "ajena" } }); assert.equal(lista(d).n, 1);
  subir(d, { n: 1, archivo: "el año otra vez.xml", cuando: "2026-12-30T10:00:00Z" }); const l = lista(d); assert.deepEqual([l.proveedores[0].facturas.map(f => f.uuid), l.descartadas.map(g => [g.n, g.facturas[0].motivo])], [[U(2)], [[1, MOTIVO_AJENA]]]);
  guarda(d, regresarDescartadas(l.descartadas[0].facturas, { ...d, quien: QUIEN, cuando: "2026-12-31T10:00:00Z" })); assert.equal(lista(d).n, 2, "si la regresan, sí"); assert.equal(meter(d, { [clave(FERTI)]: { destino: "general" } }).metidas, 2, "y entra una sola vez aunque haya dos archivos");
  // Si había dos copias y alguien descartó una por repetida, la otra sigue por meter.
  const x = subir(rancho(), { n: 1 }, { n: 1, archivo: "copia.xml" }), copia = bandejaDe(x.eventos).find(y => y.nombre === "copia.xml"); x.eventos.push(descartarDocumento({ doc: copia, motivo: "está repetida", quien: QUIEN, cuando: CUANDO, fecha: HOY, azar: az() }).evento); assert.equal(lista(x).n, 1);
});

test("una_factura_que_cancelaron_no_cuenta_y_queda_dicho_por_que", () => {
  // El XML no dice si después la cancelaron: lo dice una persona. Antes de meterla…
  const d = subir(rancho(), { n: 1 }, { n: 2, total: 50 }), r = meter(d, { [clave(FERTI)]: { destino: "general" }, [U(1)]: { destino: "cancelada" } }); assert.deepEqual([r.metidas, r.descartadas], [1, 1]); assert.equal(cuentas(d).costo, 50); assert.deepEqual([bandejaDe(d.eventos).find(x => x.nombre === "1.xml").motivo, lista(d).descartadas[0].facturas[0].motivo], ["La factura se canceló", "La factura se canceló"]);
  // …o cuando ya estaba metida.
  const q = quitarDeLasCuentas(gastos(d), "cancelada", { ...d, documentos: bandejaDe(d.eventos), quien: QUIEN, hoy: HOY, cuando: CUANDO, azar: az() }); guarda(d, q); assert.equal(cuentas(d).costo, 0); assert.equal(d.egresos[0].motivoCancelacion, "La factura se canceló"); assert.match(q.dice, /1 gasto: la factura se canceló/i); assert.equal(lista(d).n, 0);
});

test("un_comprobante_de_pago_no_es_otro_gasto", () => {
  // El de una factura de contado que ya está, el de una que no está aquí y el que llega solo: ninguno cuesta.
  const d = subir(rancho(), { n: 1 }, { n: 50, pagos: [{ fecha: "2026-05-01", de: [[U(1), 1000]] }] }, { n: 51, pagos: [{ fecha: "2026-05-02", de: [[U(77), 400]] }] }), l = lista(d); assert.deepEqual([l.n, l.monto], [1, 1000]); meter(d, todo); const c = cuentas(d); assert.deepEqual([c.costo, c.sale, c.debe, gastos(d).length], [1000, 1000, 0, 1]);
  assert.deepEqual([lista(d).n, lista(d).pagos.porAnotar.length, lista(d).pagos.sinFactura.monto], [0, 0, 400]);
});

test("de_contado_nunca_deja_deuda_y_lo_de_credito_solo_si_alguien_dice_que_se_debe", () => {
  const d = subir(rancho(), { n: 1, metodo: "PUE", total: 100 }, { n: 2, metodo: "PPD", total: 200 }, { n: 3, metodo: "", total: 300 }), dicho = (mas) => ({ [clave(FERTI)]: { destino: "general", ...mas } });
  const r = meter(d, dicho({})); assert.deepEqual([r.metidas, r.fiadas, deudas(d).length, lista(d).proveedores[0].facturas.map(f => f.uuid)], [2, 0, 0, [U(2)]], "la de crédito espera a que alguien diga; la que no trae cómo se paga cuenta como de contado");
  meter(d, dicho({ pagadas: false })); assert.deepEqual(deudas(d).map(c => c.monto), [200]);
});

test("cuenta_lo_que_se_le_paga_al_proveedor_con_su_iva_y_ya_sin_lo_retenido", () => {
  // Un flete: 1,000 más 160 de IVA menos 40 retenidos = 1,120, que es lo que sale del banco y lo mismo que al confirmarla una por una.
  const d = subir(rancho(), { n: 1, total: 1120, iva: 160, retenido: 40, vende: ["FLETE", "MANIOBRAS"] }), f = lista(d).proveedores[0].facturas[0]; assert.deepEqual([f.total, f.iva, f.retenido], [1120, 160, 40], "una vez, aunque el XML lo repita en cada concepto");
  meter(d, todo); const [e] = gastos(d); assert.deepEqual([e.monto, e.iva, e.retenido], [1120, 160, 40], "queda dicho cuánto fue de IVA y cuánto se retuvo"); assert.deepEqual([cuentas(d).costo, cuentas(d).sale], [1120, 1120]);
  const sin = subir(rancho(), { n: 1 }); meter(sin, todo); assert.equal("iva" in gastos(sin)[0], false, "sin impuestos no se le pone nada");
});

test("los_centavos_cuadran_entre_la_lista_el_boton_y_las_cuentas", () => {
  const son = [33.33, 33.33, 33.34, 0.1, 0.2, 1234.56, 999.99], d = subir(rancho(), ...son.map((total, i) => ({ n: i + 1, total, de: i % 2 ? GASO : FERTI, vende: ["COSA"] }))), l = lista(d), dicho = { [clave(FERTI)]: { destino: "general" }, [clave(GASO)]: { destino: "general" } }, total = 2334.85;
  assert.equal(l.monto, total); assert.equal(sumarDinero(l.proveedores.map(g => g.monto)), total); assert.equal(revisarDicho(l, dicho).monto, total); const r = meter(d, dicho); assert.equal(r.monto, total); assert.equal(sumarDinero(gastos(d).map(e => e.monto)), total); const c = cuentas(d); assert.deepEqual([c.costo, c.sale], [total, total]);
});

test("sin_saber_los_rfc_del_rancho_se_dice_y_todas_se_toman_como_recibidas", () => { const d = subir(rancho({ titulares: [] }), { n: 1 }), l = lista(d); assert.deepEqual([l.sinTitulares, l.n], [true, 1]); });

test("lo_que_se_leyo_con_una_version_anterior_se_ofrece_leer_otra_vez", () => {
  const d = subir(rancho(), { n: 1 }, { n: 50, pagos: [{ fecha: "2026-05-01", de: [[U(1), 1000]] }] }); d.eventos = d.eventos.map(e => { if (e.tipo !== "doc_leido") return e; const { pagos: _p, ...cfdi } = e.datos.cfdi; return { ...e, datos: { ...e.datos, cfdi: e.datos.cfdi.uuid === U(1) ? undefined : cfdi } }; });
  const l = lista(d); assert.deepEqual(l.porReleer.map(x => x.nombre).sort(), ["1.xml", "50.xml"]); assert.equal(l.n, 0);
  // La que se leyó sin sus impuestos ni a cuál cambia se puede meter, y se ofrece leerla otra vez. La que ya es gasto, no: ya entró.
  const v = subir(rancho(), { n: 1 }, { n: 2, de: GASO }); v.eventos = v.eventos.map(e => { if (e.tipo !== "doc_leido") return e; const { iva: _i, ...cfdi } = e.datos.cfdi; return { ...e, datos: { ...e.datos, cfdi } }; }); assert.deepEqual([lista(v).n, lista(v).porReleer.length], [2, 2]); meter(v, { [clave(GASO)]: { destino: "general" } }); assert.deepEqual(lista(v).porReleer.map(x => x.nombre), ["1.xml"]);
});

/* ════════════ LAS CUENTAS ════════════ */
// Lo que dice cada cuenta de la app con esos datos, y que todas digan lo mismo.
function cuentas(d) {
  const x = normalizeData(structuredClone(d)), r = resultadoDe(x), f = flujoDe(x), t = totalesDe(listaDeMovimientos({ dinero: dineroDe(x).movs, data: x }));
  assert.equal(costoDe(x, { desde: "2000-01-01", hasta: "2100-01-01" }).rancho, r.egresos, "el cierre y Resultados dicen el mismo costo"); assert.equal(t.salio, f.egresos, "Movimientos suma el flujo"); const ids = dineroDe(x).movs.map(m => m.id); assert.equal(new Set(ids).size, ids.length, "nada sale dos veces");
  const ciclos = {}; for (const c of registrosDe(x)) if (c.tipo === "costo") ciclos[c.cultivo || c.parcelaId || "?"] = sumarDinero(ciclos[c.cultivo || c.parcelaId || "?"] || 0, c.monto);
  return { costo: r.egresos, sale: f.egresos, almacen: r.inventario.comprado, porClasificar: r.porClasificar.n, debe: sumarDinero(deudas(x).map(c => saldoCredito(c).saldo)), ciclos, maquina: r.lineas.find(l => l.clave === "vehiculos").monto, meses: Object.fromEntries(f.meses.map(m => [m.mes, m.egresos])) };
}
test("meter_un_lote_mueve_resultados_flujo_ciclos_y_deudas_lo_que_deben_y_meterlo_otra_vez_no_mueve_nada", () => {
  const LOTE = [{ n: 1, total: 1000.1, fecha: "2026-01-10" }, { n: 2, total: 5000, fecha: "2026-02-10", metodo: "PPD" }, { n: 3, total: 700, fecha: "2026-02-11", metodo: "PPD" }, { n: 4, total: 300.05, fecha: "2026-03-01", de: GASO, vende: ["DIESEL"] }, { n: 5, total: 2000, fecha: "2025-12-15", de: LUZ, vende: ["ENERGIA ELECTRICA"] }, { n: 6, total: 450, fecha: "2026-04-01", de: FERRE, vende: ["BALERO"] }, { n: 7, total: 80, fecha: "2026-04-02", vende: ["DAP"] },
    { n: 1, archivo: "repetida.xml", total: 1000.1, fecha: "2026-01-10" }, { n: 8, total: 999, a: AJENO }, { n: 9, total: 111, tipo: "E" }, { n: 10, total: 60, fecha: "2026-05-05", de: GASO, vende: ["DIESEL"] }, { n: 50, pagos: [{ fecha: "2026-06-20", de: [[U(2), 5000]] }] }];
  const d = subir(rancho({ egresos: [{ id: "e0", fecha: "2026-05-06", monto: 60, concepto: "Gasolinera", categoria: "insumos", destinoInsumo: "general" }] }), ...LOTE), antes = cuentas(d); assert.deepEqual([antes.costo, antes.sale], [60, 60]);
  const dicho = { ...todo, [clave(FERTI)]: { destino: "cultivo:Ajo", pagadas: false }, [U(7)]: { destino: "almacen" }, [clave(GASO)]: { destino: "general", mismas: true } }, r = meter(d, dicho); assert.deepEqual([r.metidas, r.ligadas, r.fiadas, r.abonos.n, r.noEntraron], [7, 1, 2, 1, []]);
  const luego = cuentas(d);
  assert.deepEqual(luego, { costo: sumarDinero(60, 1000.1, 5000, 700, 300.05, 2000, 450), sale: sumarDinero(60, 1000.1, 5000, 300.05, 2000, 450, 80), almacen: 80, porClasificar: 0, debe: 700, ciclos: { Ajo: 6700.1, p1: 2000 }, maquina: 450, meses: { "2025-12": 2000, "2026-01": 1000.1, "2026-03": 300.05, "2026-04": 530, "2026-05": 60, "2026-06": 5000 } });
  // Otra vez: no hay nada que meter, ni aunque se suban los mismos archivos con otro nombre.
  assert.equal(meter(d, dicho).ok, false); subir(d, ...LOTE.map(x => ({ ...x, archivo: `otra vez ${x.n} ${x.archivo || ""}.xml` }))); const r2 = meter(d, dicho); assert.equal(r2.metidas || 0, 0); assert.equal(anotarPagos(lista(d), { ...d, quien: QUIEN, hoy: HOY, cuando: CUANDO }).ok, false); assert.deepEqual(cuentas(d), luego);
  assert.match(dichoDeLoMetido(r), /^Quedaron 7 facturas por \$9,530\.15, cada una en su fecha\./); assert.equal(dichoDeLoMetido({ metidas: 1, monto: 450, cambiadas: 1, abonos: { n: 0 } }), "Quedó 1 factura por $450, en su fecha. 1 cambió a otra que ya estaba: aquélla se canceló."); assert.match(dichoDeLoMetido(r), /1 ya estaba capturada/); assert.match(dichoDeLoMetido(r), /2 a crédito/);
});

/* ════════════ CORREGIR LO YA METIDO ════════════ */
test("cambiar_de_destino_lo_ya_metido_no_toca_importe_ni_fecha", () => {
  const d = subir(rancho(), { n: 1, metodo: "PPD", total: 1000 }, { n: 2, total: 200, fecha: "2026-07-01" }, { n: 3, de: GASO, total: 9999, vende: ["DIESEL"] }), antes = (meter(d, { ...todo, [clave(FERTI)]: { destino: "almacen", pagadas: false } }), cuentas(d));
  const ya = () => facturasMetidas(d), g = ya().find(x => x.rfc === FERTI.rfc); assert.deepEqual(ya().map(x => [x.rfc, x.n, x.monto, x.valor]), [[GASO.rfc, 1, 9999, "general"], [FERTI.rfc, 2, 1200, "almacen"]]);
  const foto = () => gastos(d).filter(e => e.rfcEmisor === FERTI.rfc).map(e => [e.id, e.monto, e.fecha, e.uuid, e.metodo, e.creditoId]).sort(), era = foto(), r = cambiarDestino(g.gastos, "cultivo:Chile mirasol", { ...d, quien: QUIEN, hoy: HOY }); assert.deepEqual([r.ok, r.n, r.ops.every(o => o.tipo === "upd" && o.sec === "egresos")], [true, 2, true]); guarda(d, r);
  assert.deepEqual(foto(), era); const c = cuentas(d); assert.deepEqual([c.costo, c.sale, c.debe, c.almacen], [sumarDinero(antes.costo, 1200), antes.sale, antes.debe, 0], "ya es costo; el dinero y lo que se debe, igual"); assert.equal(c.ciclos.Chile, 1200, "los ciclos juntan todo el chile");
  assert.equal(cambiarDestino(ya().find(x => x.rfc === FERTI.rfc).gastos, "cultivo:Chile mirasol", { ...d, quien: QUIEN, hoy: HOY }).n, 0, "decir lo mismo no escribe nada"); assert.equal(de(lista(subir(d, { n: 9 })), FERTI).propuesto.valor, "cultivo:Chile mirasol", "y la siguiente se propone como quedó");
  // Uno distinto entre varios: se dice que hay de varios, y no se escoge ninguno.
  guarda(d, cambiarDestino([gastos(d).find(e => e.uuid === U(2))], "general", { ...d, quien: QUIEN, hoy: HOY })); const m = ya().find(x => x.rfc === FERTI.rfc); assert.equal(m.valor, ""); assert.deepEqual(m.destinos.map(x => [x.valor, x.n, x.monto]), [["cultivo:Chile mirasol", 1, 1000], ["general", 1, 200]]);
});

test("lo_que_ya_tiene_su_entrada_en_el_almacen_o_nacio_en_otra_pantalla_no_se_cambia_desde_aqui", () => {
  const e = (id, mas) => ({ id, fecha: "2026-03-01", monto: 10, concepto: "Urea", categoria: "insumos", destinoInsumo: "inventario", rfcEmisor: FERTI.rfc, proveedor: FERTI.nombre, uuid: `U-${id}`, ...mas }), d = rancho({ egresos: [e("a"), e("b"), e("c", { entradaInvId: "n2" }), e("k", { cajachicaId: "x" })], entradas_inv: [{ id: "n1", egresoId: "b", yaEsEgreso: true }] });
  const [g] = facturasMetidas(d); assert.deepEqual([g.n, g.fijas], [4, 3]); const r = cambiarDestino(g.gastos, "general", { ...d, quien: QUIEN, hoy: HOY }); assert.deepEqual([r.n, r.ops.map(o => o.item.id), r.fijas], [1, ["a"], 3]); assert.match(r.dice, /3 no se cambiaron/);
});

test("ya_metidas_que_no_son_del_rancho_se_cancelan_con_su_deuda_y_su_factura_se_descarta", () => {
  const d = subir(rancho(), { n: 1, metodo: "PPD", total: 1000, de: FERRE }, { n: 50, de: FERRE, pagos: [{ fecha: "2026-05-01", de: [[U(1), 600]] }] }, { n: 2, de: FERRE, total: 50 }, { n: 3 }); meter(d, { [clave(FERRE)]: { destino: "general" }, [clave(FERTI)]: { destino: "general" } }); assert.equal(cuentas(d).sale, 1650);
  const g = facturasMetidas(d).find(x => x.rfc === FERRE.rfc), r = quitarDeLasCuentas(g.gastos, "ajena", { ...d, documentos: bandejaDe(d.eventos), quien: QUIEN, hoy: HOY, cuando: "2026-12-24T20:00:00.000Z", azar: az() }); assert.equal(r.ok, true, r.dice); guarda(d, r);
  assert.equal(d.egresos.length, 3, "nada se borra"); assert.ok(d.egresos.filter(e => e.rfcEmisor === FERRE.rfc).every(e => e.cancelado && e.motivoCancelacion === MOTIVO_AJENA && e.canceladoPor === "Administración")); assert.equal(deudas(d).length, 0); const c = cuentas(d); assert.deepEqual([c.costo, c.sale, c.debe], [1000, 1000, 0]); assert.equal(d.creditos[0].abonos.length, 1, "la deuda cancelada conserva sus pagos: nada se borra");
  assert.deepEqual(r.bitacora.map(b => [b.sec, b.motivo]).sort(), [["creditos", `Se canceló su gasto: ${MOTIVO_AJENA}`], ["egresos", MOTIVO_AJENA], ["egresos", MOTIVO_AJENA]]); assert.equal(lista(d).n, 0, "y no se vuelve a ofrecer"); assert.deepEqual(lista(d).pagos.porAnotar, []);
  // Si alguien abonó a mano a esa deuda, ahí hay dinero que otra persona anotó: se queda y se dice.
  const m = subir(rancho(), { n: 1, metodo: "PPD", total: 1000 }); meter(m, { [clave(FERTI)]: { destino: "general", pagadas: false } }); m.creditos = m.creditos.map(x => ({ ...x, abonos: [{ id: "ab-a-mano", fecha: "2026-05-01", monto: 10 }] })); const rm = quitarDeLasCuentas(facturasMetidas(m)[0].gastos, "ajena", { ...m, documentos: bandejaDe(m.eventos), quien: QUIEN, hoy: HOY, cuando: CUANDO }); assert.equal(rm.quedan.length, 1); guarda(m, rm); assert.deepEqual([gastos(m).length, deudas(m).length], [0, 1]);
});

/* ════════════ QUE NO SE TRABE ════════════ */
test("con_cuatrocientas_facturas_y_tres_mil_gastos_la_lista_se_arma_de_un_paso_y_no_renglon_por_renglon", () => {
  const documentos = Array.from({ length: 400 }, (_, i) => ({ id: `doc-${i}`, nombre: `${i}.xml`, formato: "xml", estado: "propuesto", cfdi: { uuid: U(i), tipo: "ingreso", clase: "cfdi_gasto", fecha: `2026-${String(1 + (i % 12)).padStart(2, "0")}-10`, total: 100 + (i % 50), moneda: "MXN", metodoPago: i % 5 ? "PUE" : "PPD", formaPago: "03", emisor: { rfc: `PRV0101${String(i % 60).padStart(2, "0")}AA1`, nombre: `PROVEEDOR ${i % 60}` }, receptor: { rfc: RANCHO, nombre: "R" }, concepto: `COSA ${i % 7} · FLETE` } }));
  let vistos = 0; const egresos = Array.from({ length: 3000 }, (_, i) => { const e = { id: `e${i}`, fecha: "2026-06-01", concepto: `Gasto ${i}`, categoria: "otro", proveedor: `PROVEEDOR ${i % 200}` }; Object.defineProperty(e, "monto", { enumerable: true, get() { vistos++; return 5000 + i; } }); return e; });
  const l = facturasPorMeter({ ...rancho(), egresos, documentos }); assert.equal(l.n, 400); assert.ok(vistos < 3000 * 8, `se leyeron ${vistos} importes: es por lista, no por factura (serían más de un millón)`);
  const t0 = performance.now(); for (let i = 0; i < 20; i++) revisarDicho(l, { [l.proveedores[0].clave]: { destino: "general" } }); assert.ok(performance.now() - t0 < 1500, "contestar un menú no vuelve a buscar nada");
});

test("lo_dicho_de_una_factura_manda_sobre_lo_de_su_proveedor", () => {
  const f = { uuid: U(1), credito: false, pagos: [], parecida: null, total: 10 }, g = { clave: "g", propuesto: { valor: "general" }, facturas: [f] };
  assert.deepEqual([loDicho(f, g, {}).destino, loDicho(f, g, { g: { destino: "almacen" } }).destino, loDicho(f, g, { g: { destino: "almacen" }, [U(1)]: { destino: "cultivo:Ajo" } }).destino], ["general", "almacen", "cultivo:Ajo"]);
  assert.equal(loDicho(f, { ...g, propuesto: null }, {}).falta, "destino"); assert.equal(loDicho(f, g, { g: { destino: "despues" } }).falta, "despues"); assert.equal(claseDeInsumo({ categoria: "insumos", destinoInsumo: "general" }), "general");
});

/* ════════════ LO CONTESTADO A MEDIAS ════════════ */
test("lo_contestado_que_no_se_metio_no_se_pierde_y_lo_ya_metido_no_contesta_por_las_que_lleguen_despues", () => {
  const d = subir(rancho(), { n: 1 }, { n: 2, total: 50 }, { n: 3, de: GASO }, { n: 4, de: LUZ, metodo: "PPD" }), l = lista(d), dicho = { [clave(FERTI)]: { destino: "cultivo:Ajo" }, [U(2)]: { destino: "despues" }, [clave(GASO)]: { destino: "general" }, [clave(LUZ)]: { destino: "general" } };
  const r = meterFacturas(l, dicho, { ...d, quien: QUIEN, hoy: HOY, cuando: CUANDO, azar: az() }); assert.equal(r.metidas, 2); assert.deepEqual([...r.hechas].sort(), [U(1), U(3)]);
  // Quedan: la que se dejó para después (con lo que se dijo de su proveedor) y la que espera que digan si ya se pagó. De la gasolinera, nada.
  assert.deepEqual(dichoQueSigue(dicho, l, { ...d, hechas: r.hechas }), { [clave(FERTI)]: { destino: "cultivo:Ajo" }, [U(2)]: { destino: "despues" }, [clave(LUZ)]: { destino: "general" } });
  // Al volver a abrir: lo que ya no está por meter y lo que apunta a algo que ya no existe no se toma. Lo demás de esa respuesta, sí.
  guarda(d, r); const viejo = { ...dicho, [clave(LUZ)]: { destino: "parcela:se-borro", pagadas: true }, "rfc:NADIE": { destino: "general" } };
  assert.deepEqual(dichoQueSigue(viejo, lista(d), d), { [clave(FERTI)]: { destino: "cultivo:Ajo" }, [U(2)]: { destino: "despues" }, [clave(LUZ)]: { pagadas: true } }); assert.deepEqual(dichoQueSigue(null, lista(d), d), {});
});

test("a_un_archivo_que_ya_se_leyo_completo_no_se_le_pide_leerlo_otra_vez", () => {
  const doc = (mas) => ({ formato: "xml", estado: "incorporado", uuid: U(1), cfdi: { uuid: U(1), tipo: "ingreso", iva: 0 }, ...mas });
  assert.equal(leFaltaLectura(doc()), false); assert.equal(leFaltaLectura(doc({ cfdi: { tipo: "ingreso" } })), true, "se leyó antes de saber sacarle sus impuestos y a cuál cambia"); assert.equal(leFaltaLectura(doc({ cfdi: { tipo: "nomina" } })), false); assert.equal(leFaltaLectura(doc({ cfdi: null })), true); assert.equal(leFaltaLectura(doc({ cfdi: { tipo: "pago" } })), true, "un comprobante de pago leído cuando la app no sabía sacarle sus pagos"); assert.equal(leFaltaLectura(doc({ cfdi: { tipo: "pago", pagos: [] } })), false);
  assert.equal(leFaltaLectura(doc({ cfdi: null, estado: "descartado" })), false); assert.equal(leFaltaLectura(doc({ cfdi: null, formato: "pdf" })), false);
});

// 24 dic, al ver la pantalla: arriba decía "10 facturas por meter" y abajo, en cada una, "1 renglón(es) al histórico". Y a la nota de crédito le decía factura.
test("en_la_bandeja_cada_factura_dice_de_quien_es_por_cuanto_y_donde_se_mete_y_no_que_va_al_historico", () => {
  const d = rancho(); subir(d, { n: 1, fecha: "2026-02-03", total: 12000 }, { n: 2, tipo: "E", fecha: "2026-03-20", total: 500 }, { n: 3, pagos: [{ fecha: "2026-04-10", de: [[U(1), 12000]] }], fecha: "2026-04-10" }, { n: 4, de: GASO, a: AJENO, fecha: "2026-05-02", total: 800.5 });
  const lista = () => { const documentos = bandejaDe(d.eventos); return { documentos, l: facturasPorMeter({ ...d, documentos }) }; }, dice = (n) => { const { documentos, l } = lista(); return queDiceLaBandeja(documentos.find(x => x.nombre === `${n}.xml`), l); };
  assert.equal(dice(1), 'FERTILIZANTES INVENTADOS SA DE CV · 3 feb 2026 · $12,000 · se mete en "Facturas"');
  assert.equal(dice(2), "Nota de crédito de FERTILIZANTES INVENTADOS SA DE CV · 20 mar 2026 · $500 · no dice de cuál factura es");
  assert.equal(dice(3), "Comprobante de pago de FERTILIZANTES INVENTADOS SA DE CV · 10 abr 2026 · va con la factura que pagó");
  assert.equal(dice(4), 'GASOLINERA DE PRUEBA SA DE CV · 2 may 2026 · $800.50 · se mete en "Facturas"', "también la que está a nombre de otro: ahí se dice si fue del rancho");
  const { l } = lista(); assert.equal(queDiceLaBandeja({ nombre: "hoja.xlsx", estado: "propuesto", resumen: "Lista de raya" }, l), "", "lo que no es factura dice lo de siempre");
  const primera = bandejaDe(d.eventos).find(x => x.nombre === "1.xml"); assert.equal(queDiceLaBandeja({ ...primera, estado: "incorporado" }, l), "", "la ya metida, también"); assert.equal(queDiceLaBandeja(primera, null), "", "mientras se lee un montón todavía no hay lista");
});
// 24 dic: metidas las del año, la bandeja se quedaba con todos los comprobantes de pago y las notas de crédito como «por atender», y no había nada que atender.
test("lo_que_facturas_ya_explico_y_no_espera_nada_no_se_queda_por_atender_en_la_bandeja", () => {
  const d = subir(rancho({ egresos: [{ id: "g1", fecha: "2026-04-01", monto: 450, concepto: "Balero", categoria: "refacciones", proveedor: FERRE.nombre }] }), { n: 1 }, { n: 2, metodo: "PPD", total: 900 }, { n: 3, pagos: [{ fecha: "2026-04-01", de: [[U(2), 900]] }] }, { n: 4, pagos: [{ fecha: "2026-01-05", de: [[U(900), 700]] }] }, { n: 5, tipo: "E", total: 50 },
    { n: 6, total: 80, de: LUZ }, { n: 7, total: 85, de: LUZ, relacion: ["04", U(6)] }, { n: 8, moneda: "USD", de: GASO }, { n: 9, de: { rfc: OTRO_TITULAR, nombre: "TITULAR DOS" } }, { n: 10, tipo: "T", total: 0 }, { n: 11, metodo: "PPD", total: 450, fecha: "2026-04-01", de: FERRE }, { n: 12, de: FERRE, pagos: [{ fecha: "2026-04-02", de: [[U(11), 450]] }] });
  const ver = () => laBandeja(bandejaDe(d.eventos), lista(d)), porAtender = () => ver().filter(x => x.estado === "propuesto").map(x => x.cfdi.uuid).sort(), dice = (n) => queDiceLaBandeja(ver().find(x => x.cfdi.uuid === U(n)), lista(d));
  assert.deepEqual(porAtender(), [1, 2, 7, 8, 11].map(U), "de entrada, sólo lo que hay que contestar o capturar"); assert.equal(resumenDeBandeja(ver()).porAtender, 5);
  assert.match(dice(5), /Nota de crédito de .* · no dice de cuál factura es/); assert.match(dice(6), /el proveedor la cambió por otra: cuenta la nueva/); assert.match(dice(9), /de un titular a otro: no es un gasto/); assert.match(dice(10), /no trae importe/); assert.match(dice(4), /Comprobante de pago de .* · su factura no está aquí/); assert.match(dice(3), /va con la factura que pagó/);
  const r = meter(d, { [clave(FERTI)]: { destino: "general" }, [clave(LUZ)]: { destino: "general" }, [clave(FERRE)]: { destino: "general", mismas: true } }); assert.ok(r.ok, r.dice);
  assert.deepEqual(porAtender(), [U(8)], "después de meterlas sólo queda la que está en dólares, que se captura a mano");
  // Se calcula, no se guarda: si llega la factura de aquel pago, ya hay algo que hacer y se dice en Facturas; y lo descartado sigue descartado.
  assert.equal(bandejaDe(d.eventos).find(x => x.cfdi.uuid === U(5)).estado, "propuesto"); assert.deepEqual(laBandeja(bandejaDe(d.eventos), null).filter(x => x.estado === "sin_uso"), []);
  subir(d, { n: 900, metodo: "PPD", total: 700, fecha: "2025-12-20" }); assert.match(dice(4), /va con la factura que pagó/); assert.ok(porAtender().includes(U(900)));
});
test("en_el_historico_ya_no_sale_como_solo_consulta_la_factura_que_ya_es_gasto", () => {
  const d = subir(rancho(), { n: 1, alHistorico: true }, { n: 2, alHistorico: true, total: 50, de: GASO }); assert.equal(historicoSinMetidas(historicoDe(d.eventos), d.egresos).length, 2); meter(d, { [clave(FERTI)]: { destino: "general" } });
  assert.deepEqual(historicoSinMetidas(historicoDe(d.eventos), d.egresos).map(h => h.uuid), [U(2)]); assert.equal(historicoDe(d.eventos).length, 2, "lo que trajo el archivo no se toca");
  d.egresos = d.egresos.map(e => marcarCancelado(e, { motivo: "me equivoqué", quien: "X", cuando: CUANDO })); assert.equal(historicoSinMetidas(historicoDe(d.eventos), d.egresos).length, 2, "si se cancela el gasto, vuelve");
  assert.equal(historicoSinMetidas([{ clase: "raya", monto: 1 }], d.egresos).length, 1, "lo que no es factura no se toca");
});
