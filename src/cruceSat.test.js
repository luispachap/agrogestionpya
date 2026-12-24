// El cruce del SAT contra lo capturado: cada factura con su gasto, cada gasto con su factura, sin registrar nada solo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cruceDelMes, facturasDeLaBandeja, ligarFactura, sinFacturaDicho, mesesConMovimiento } from "./cruceSat.js";
import { leerCfdi, proponer, anotarLectura, bandejaDe, recibirDocumento, resumenCfdi } from "./importacion.js";

const RANCHO = "PAAR000101AB1", OTRO_SOCIO = "PAMI990101CD2";
const cfdi = ({ uuid, fecha, total, emisor = { rfc: "FER010101XX1", nombre: "FERTILIZANTES DEL CENTRO SA DE CV" }, receptor = { rfc: RANCHO, nombre: "RANCHO" }, tipo = "ingreso", moneda = "MXN", estado = "propuesto", motivo = "" }) =>
  ({ id: `doc-${uuid}`, nombre: `${uuid}.xml`, estado, motivo, cfdi: { uuid, tipo, fecha, total, moneda, emisor, receptor, concepto: "UREA" } });
const U = (n) => `AAAAAAAA-BBBB-CCCC-DDDD-${String(n).padStart(12, "0")}`;
const base = { rfcsPropios: [RANCHO, OTRO_SOCIO], inicio: "2026-11-01", mes: "2026-12" };

test("una_factura_con_su_folio_en_un_gasto_queda_ligada_y_no_se_vuelve_a_proponer", () => {
  const r = cruceDelMes({ ...base, documentos: [cfdi({ uuid: U(1), fecha: "2026-12-03", total: 5800 })], egresos: [{ id: "eg1", fecha: "2026-12-03", monto: 5800, uuid: U(1) }] });
  assert.equal(r.recibidas.ligadas.length, 1);
  assert.equal(r.recibidas.sinGasto.length, 0);
  assert.equal(r.gastosSinFactura.length, 0);
});

test("una_factura_sin_folio_ligado_se_propone_con_el_gasto_que_cuadra_y_el_criterio_en_palabras", () => {
  const r = cruceDelMes({ ...base, documentos: [cfdi({ uuid: U(2), fecha: "2026-12-05", total: 5800 })],
    egresos: [{ id: "eg1", fecha: "2026-12-03", monto: 5800, proveedor: "Fertilizantes del Centro" }, { id: "eg2", fecha: "2026-12-04", monto: 5800, proveedor: "Ferretería López" }] });
  assert.equal(r.recibidas.posibles.length, 1);
  const c = r.recibidas.posibles[0].candidatos;
  assert.equal(c.length, 1, "si uno coincide de nombre, el que no coincide no se enseña");
  assert.equal(c[0].registro.id, "eg1");
  assert.match(c[0].criterio, /mismo importe al centavo · 2 días de diferencia · el nombre coincide/);
  // Mientras nadie lo ligue, el gasto sigue sin factura y dice cuál podría ser.
  assert.deepEqual(r.gastosSinFactura.find(g => g.registro.id === "eg1").quizaEs, [U(2)]);
});

test("dos_gastos_del_mismo_importe_sin_nombre_que_ayude_se_ensenan_los_dos_y_ninguno_se_escoge", () => {
  const r = cruceDelMes({ ...base, documentos: [cfdi({ uuid: U(3), fecha: "2026-12-05", total: 1000 })],
    egresos: [{ id: "eg1", fecha: "2026-12-04", monto: 1000, concepto: "pago" }, { id: "eg2", fecha: "2026-12-06", monto: 1000, concepto: "otro pago" }] });
  assert.equal(r.recibidas.posibles[0].candidatos.length, 2);
});

test("un_importe_distinto_o_lejos_en_fecha_no_se_propone_y_la_factura_queda_sin_gasto", () => {
  const r = cruceDelMes({ ...base, documentos: [cfdi({ uuid: U(4), fecha: "2026-12-05", total: 1000 })],
    egresos: [{ id: "eg1", fecha: "2026-12-05", monto: 1000.01, proveedor: "Fertilizantes" }, { id: "eg2", fecha: "2026-11-20", monto: 1000, proveedor: "Fertilizantes" }] });
  assert.equal(r.recibidas.posibles.length, 0);
  assert.equal(r.recibidas.sinGasto.length, 1);
  assert.equal(r.recibidas.sinGasto[0].porIncorporar, true, "todavía se puede incorporar desde la bandeja");
  assert.equal(r.totales.sinGastoMonto, 1000);
});

test("lo_cancelado_lo_personal_y_lo_que_nace_de_usar_el_almacen_no_es_un_gasto_sin_factura", () => {
  const r = cruceDelMes({ ...base, documentos: [], egresos: [
    { id: "eg1", fecha: "2026-12-02", monto: 300, concepto: "despensa", destino: "personal" },
    { id: "eg2", fecha: "2026-12-02", monto: 400, concepto: "mal capturado", cancelado: { motivo: "repetido" } },
    { id: "eg3", fecha: "2026-12-02", monto: 500, categoria: "insumos", deInventario: true, aplicacionId: "ap1" },
    { id: "eg4", fecha: "2026-12-02", monto: 600, concepto: "flete" }] });
  assert.deepEqual(r.gastosSinFactura.map(g => g.registro.id), ["eg4"]);
  assert.equal(r.totales.gastosSinFacturaMonto, 600);
});

test("un_gasto_que_alguien_dijo_que_no_tiene_factura_va_aparte_y_no_cuenta_como_pendiente", () => {
  const r = cruceDelMes({ ...base, documentos: [], egresos: [{ id: "eg4", fecha: "2026-12-02", monto: 600, concepto: "flete", sinFactura: { por: "MIGUE" } }] });
  assert.equal(r.gastosSinFactura.length, 0);
  assert.equal(r.gastosSinFacturaDicho.length, 1);
  assert.equal(r.pendientes, 0);
});

test("lo_anterior_al_inicio_la_nomina_las_notas_de_credito_y_los_dolares_no_se_cruzan", () => {
  const r = cruceDelMes({ ...base, inicio: "2026-12-10", documentos: [
    cfdi({ uuid: U(5), fecha: "2026-12-05", total: 100 }),
    cfdi({ uuid: U(6), fecha: "2026-12-12", total: 100, tipo: "nomina" }),
    cfdi({ uuid: U(7), fecha: "2026-12-12", total: 100, tipo: "egreso" }),
    cfdi({ uuid: U(8), fecha: "2026-12-12", total: 100, moneda: "USD" })], egresos: [] });
  assert.equal(r.historicas, 1);
  assert.equal(r.nomina, 1);
  assert.equal(r.referencia.length, 1);
  assert.equal(r.enOtraMoneda.length, 1);
  assert.equal(r.recibidas.sinGasto.length, 0);
});

test("una_factura_emitida_se_cruza_con_las_ventas_por_su_importe_antes_de_descontar_el_costo_de_venta", () => {
  const r = cruceDelMes({ ...base, documentos: [cfdi({ uuid: U(9), fecha: "2026-12-08", total: 46400, emisor: { rfc: RANCHO, nombre: "RANCHO" }, receptor: { rfc: "CLI010101AA1", nombre: "COMERCIALIZADORA DEL BAJIO" } })],
    ingresos: [{ id: "ing1", fecha: "2026-12-07", monto: 44000, montoBruto: 46400, cliente: "Comercializadora del Bajío" }, { id: "ing2", fecha: "2026-12-07", monto: 3000 }] });
  assert.equal(r.emitidas.posibles.length, 1);
  assert.equal(r.emitidas.posibles[0].candidatos[0].registro.id, "ing1");
  assert.deepEqual(r.ventasSinFactura.map(v => v.registro.id), ["ing1", "ing2"]);
});

test("una_factura_entre_dos_rfc_que_no_son_del_rancho_se_dice_aparte", () => {
  const r = cruceDelMes({ ...base, documentos: [cfdi({ uuid: U(10), fecha: "2026-12-08", total: 10, receptor: { rfc: "XXX010101XX1", nombre: "OTRO" } })], egresos: [] });
  assert.equal(r.ajenas.length, 1);
});

test("el_xml_y_su_pdf_son_una_sola_factura_y_la_descartada_se_dice_con_su_motivo", () => {
  const f = facturasDeLaBandeja([cfdi({ uuid: U(11), fecha: "2026-12-01", total: 1 }), { ...cfdi({ uuid: U(11), fecha: "2026-12-01", total: 1 }), id: "doc-pdf" }], [RANCHO]);
  assert.equal(f.length, 1);
  const r = cruceDelMes({ ...base, documentos: [cfdi({ uuid: U(12), fecha: "2026-12-01", total: 1, estado: "descartado", motivo: "no es del rancho" })], egresos: [] });
  assert.equal(r.recibidas.descartadas[0].motivo, "no es del rancho");
  assert.equal(r.pendientes, 0);
});

test("ligar_solo_anota_el_folio_y_quien_lo_ligo_y_no_cambia_el_importe", () => {
  const f = { ...cfdi({ uuid: U(13), fecha: "2026-12-05", total: 5800 }).cfdi, direccion: "recibida" };
  const r = ligarFactura(f, { id: "eg1", monto: 5800, sinFactura: { por: "X" } }, { quien: { nombre: "MIGUE", rol: "admin" }, fecha: "2026-12-07", criterio: "mismo importe" });
  assert.equal(r.ok, true);
  assert.equal(r.cambio.uuid, U(13));
  assert.equal(r.cambio.monto, undefined);
  assert.equal(r.cambio.sinFactura, null, "si tenía «no tiene factura», se le quita");
  assert.equal(r.cambio.ligadoAlSat.por, "MIGUE");
  assert.equal(ligarFactura(f, { id: "eg2", monto: 5000 }).ok, false, "si el importe ya no cuadra, no se liga");
  assert.equal(ligarFactura(f, { id: "eg3", monto: 5800, uuid: U(99) }).ok, false, "un gasto con otra factura no se liga");
  assert.equal(ligarFactura(f, { id: "eg4", monto: 5800, cancelado: { motivo: "x" } }).ok, false);
  assert.equal(sinFacturaDicho({ id: "eg5", uuid: U(1) }).ok, false);
});

test("el_xml_leido_deja_en_la_bandeja_lo_justo_para_cruzarlo_sin_los_datos_de_la_persona_en_una_nomina", () => {
  const xml = `<?xml version="1.0"?><cfdi:Comprobante xmlns:cfdi="x" Fecha="2026-12-05T10:00:00" Total="5800.00" SubTotal="5000" TipoDeComprobante="I" Moneda="MXN">
    <cfdi:Emisor Rfc="FER010101XX1" Nombre="FERTILIZANTES DEL CENTRO"/><cfdi:Receptor Rfc="${RANCHO}" Nombre="RANCHO"/>
    <cfdi:Conceptos><cfdi:Concepto Descripcion="UREA" Cantidad="10" ValorUnitario="500" Importe="5000"/></cfdi:Conceptos>
    <cfdi:Complemento><tfd:TimbreFiscalDigital xmlns:tfd="y" UUID="${U(14).toLowerCase()}"/></cfdi:Complemento></cfdi:Comprobante>`;
  const c = leerCfdi(xml);
  const quien = { id: "ad1", rol: "admin", nombre: "MIGUE" }, s = { quien, cuando: "2026-12-07T10:00:00Z", fecha: "2026-12-07", azar: 0.1 };
  const rec = recibirDocumento({ huella: "h".repeat(40), nombre: "f.xml", formato: "xml", ...s });
  const doc = bandejaDe([rec.evento])[0];
  const res = proponer({ ...doc, cfdi: c }, { inicio: "2026-11-01", rfcsPropios: [RANCHO] });
  const leido = anotarLectura({ doc, resultado: res, ...s, azar: 0.2 });
  const enBandeja = bandejaDe([rec.evento, leido])[0];
  assert.equal(enBandeja.cfdi.uuid, U(14));
  assert.equal(enBandeja.cfdi.total, 5800);
  assert.equal(enBandeja.cfdi.emisor.rfc, "FER010101XX1");
  const r = cruceDelMes({ ...base, documentos: [enBandeja], egresos: [] });
  assert.equal(r.recibidas.sinGasto.length, 1);
  assert.equal(resumenCfdi({ ...c, tipo: "nomina", receptor: { rfc: "X", nombre: "PERSONA" } }).receptor.nombre, "", "de un recibo de nómina no se guarda el nombre de la persona");
});

test("los_meses_que_se_ofrecen_son_los_que_tienen_facturas_o_gastos", () => {
  assert.deepEqual(mesesConMovimiento({ documentos: [cfdi({ uuid: U(1), fecha: "2026-11-30", total: 1 })], egresos: [{ id: "e", fecha: "2026-12-01", monto: 1 }] }), ["2026-12", "2026-11"]);
});

test("una_factura_de_antes_del_inicio_que_ya_es_gasto_sale_ligada_y_no_como_historica", () => {
  // Con «Facturas» (facturasDeUnJalon.js) entran como gasto las de antes del inicio. La que ya cuenta, se dice que tiene su gasto.
  const documentos = [cfdi({ uuid: U(61), fecha: "2026-10-05", total: 100 }), cfdi({ uuid: U(62), fecha: "2026-10-06", total: 200 })], egresos = [{ id: "eg1", fecha: "2026-10-05", monto: 100, uuid: U(61) }];
  const r = cruceDelMes({ ...base, mes: "2026-10", documentos, egresos }); assert.deepEqual([r.recibidas.ligadas.length, r.historicas, r.recibidas.sinGasto.length], [1, 1, 0]);
});
