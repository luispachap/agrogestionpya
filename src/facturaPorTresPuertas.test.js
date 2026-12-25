// EL XML DE UNA FACTURA ENTRA POR TRES PUERTAS —Importar documentos, Papeles y Mensajes— Y ES LA MISMA FACTURA (25 dic). Por las dos últimas el gasto quedaba sin su IVA, sin decir a nombre de quién
// venía y siempre como insumo por clasificar: con el IVA que se recupera, la misma factura costaba distinto según por dónde entrara. Y en Papeles, una nota de crédito o un recibo de nómina salían como gasto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerCfdi, gastoDeFactura, lecturaDeCfdi } from "./importacion.js";
import { proponerAplicacion } from "./lectura.js";
import { clasificarMensaje } from "./chat.js";
import { confirmarDelChat } from "./operaciones.js";
import { gastosAlCosto } from "./ivaDeFacturas.js";
import { claseDeInsumo, alCargarAlAlmacen, yaEsCosto } from "./resultado.js";
import { fiadosSinDeuda } from "./deudas.js";
import { nuevoEvento } from "./eventos.js";

const RANCHO = "RAN010101AA1", LUZ = { rfc: "LUZ010101BB2", nombre: "COMPAÑÍA DE LUZ INVENTADA" }, UREA = { rfc: "FER010101CC3", nombre: "FERTILIZANTES INVENTADOS" };
const xml = ({ tipo = "I", total = 1160, iva = 160, retenido = 0, moneda = "MXN", de = UREA, a = RANCHO, vende = "UREA 46%", forma = "03", credito = false, timbre = true }) => `<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="A" Folio="881" Fecha="2026-12-10T10:00:00" SubTotal="${total - iva + retenido}" Moneda="${moneda}" Total="${total}" TipoDeComprobante="${tipo}" MetodoPago="${credito ? "PPD" : "PUE"}" FormaPago="${credito ? "99" : forma}">
<cfdi:Emisor Rfc="${de.rfc}" Nombre="${de.nombre}"/><cfdi:Receptor Rfc="${a}" Nombre="RANCHO DE PRUEBA"/>
<cfdi:Conceptos>${[].concat(vende).map(v => `<cfdi:Concepto Cantidad="1" Unidad="PZA" Descripcion="${v}" ValorUnitario="1" Importe="1"/>`).join("")}</cfdi:Conceptos>
<cfdi:Impuestos TotalImpuestosTrasladados="${iva}"${retenido ? ` TotalImpuestosRetenidos="${retenido}"` : ""}>${retenido ? `<cfdi:Retenciones><cfdi:Retencion Impuesto="002" Importe="${retenido}"/></cfdi:Retenciones>` : ""}<cfdi:Traslados><cfdi:Traslado Base="1" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="${iva}"/></cfdi:Traslados></cfdi:Impuestos>
<cfdi:Complemento>${timbre ? `<tfd:TimbreFiscalDigital UUID="AAAAAAAA-0000-4000-8000-000000000001"/>` : ""}</cfdi:Complemento></cfdi:Comprobante>`;
const admin = { id: "u1", nombre: "Administración", rol: "admin" }, CUANDO = "2026-12-23T18:00:00.000Z";
// Papeles: se lee, se guarda la lectura y se propone aplicarla.
const porPapeles = (t) => { const l = lecturaDeCfdi(t); return proponerAplicacion({ id: "l1", tipo: l.tipo, campos: l.campos, renglones: l.renglones, fiscal: l.fiscal, nota: null }, { mios: [RANCHO] }); };
// Mensajes: el archivo se abre en el aparato, sale la propuesta y se confirma.
const porMensajes = (t) => { const l = lecturaDeCfdi(t), m = { id: "msj1", de: admin, cuando: CUANDO, texto: "", papel: { lectura: { ok: true, ...l }, nombre: "f.xml" } }, e = clasificarMensaje({ mensaje: m, personas: [], parcelas: [], insumos: [], hoy: "2026-12-23" }), pr = e.propuestas[0]; return confirmarDelChat({ mensaje: { ...m, propuestas: e.propuestas }, propuesta: pr, quien: admin, hoy: "2026-12-23", cuando: CUANDO }); };
const DE_LA_FACTURA = ["fecha", "monto", "uuid", "iva", "retenido", "rfcEmisor", "aNombreDe", "metodo", "categoria", "folio", "proveedor", "tieneComprobanteFiscal"];
const lo = (e) => Object.fromEntries(DE_LA_FACTURA.map(k => [k, e?.[k] ?? null]));

test("la_misma_factura_queda_igual_por_cualquier_puerta", () => {
  for (const f of [{}, { de: LUZ, vende: "CONSUMO DE ENERGIA ELECTRICA" }, { total: 1060, iva: 160, retenido: 100, vende: "FLETE A LA BODEGA", forma: "01" }]) {
    const t = xml(f), bandeja = lo(gastoDeFactura(leerCfdi(t))), p = porPapeles(t), m = porMensajes(t); assert.equal(p.puede, true, p.porque); assert.equal(m.ok, true, m.dice);
    assert.deepEqual(lo(p.borrador), bandeja, "Papeles"); assert.deepEqual(lo(m.escrituras[0].registro), bandeja, "Mensajes");
  }
});
test("con_el_iva_que_se_recupera_cuesta_lo_mismo_por_cualquier_puerta", () => {
  const recupera = [nuevoEvento({ tipo: "ajuste", cuando: "2026-01-01T12:00:00Z", fecha: "2026-01-01", quien: admin, azar: 0.1, datos: { clave: "iva_facturas", valor: "recupera", desde: "2026-01-01" } })], t = xml({}), cuesta = (e) => gastosAlCosto([{ id: "e", ...e }], recupera, [{ rfc: RANCHO }])[0].monto;
  assert.deepEqual([cuesta(gastoDeFactura(leerCfdi(t))), cuesta(porPapeles(t).borrador), cuesta(porMensajes(t).escrituras[0].registro)], [1000, 1000, 1000]);
});
test("lo_que_no_es_una_compra_no_sale_como_gasto_en_papeles", () => {
  for (const [f, dice] of [[{ tipo: "E" }, /nota de crédito/], [{ tipo: "N" }, /recibo de nómina/], [{ tipo: "P", total: 0, iva: 0 }, /complemento de pago/], [{ moneda: "USD" }, /está en USD/], [{ de: { rfc: RANCHO, nombre: "EL RANCHO" }, a: "CLI010101DD4" }, /la emitió el rancho/], [{ timbre: false }, /no trae folio fiscal/]]) { const p = porPapeles(xml(f)); assert.equal(p.puede, false, JSON.stringify(f)); assert.match(p.porque, dice); }
});
test("lo_que_la_persona_corrige_a_mano_manda_sobre_la_factura", () => {
  const l = lecturaDeCfdi(xml({})), p = proponerAplicacion({ id: "l1", tipo: "factura", campos: { ...l.campos, total: "500", emisor: "OTRO NOMBRE", iva: "" }, renglones: [], fiscal: l.fiscal }, { mios: [RANCHO] }).borrador; assert.deepEqual([p.monto, p.proveedor, p.iva ?? null], [500, "OTRO NOMBRE", null]);
});
// El SAT le dice PPD: cuando se hizo no se había pagado. Al importarla se vuelve deuda; por las otras dos puertas quedaba como dinero que ya salió y en Deudas no aparecía nada.
test("la_factura_a_credito_queda_como_fiada_y_deudas_pregunta_a_quien_se_le_debe", () => {
  const t = xml({ credito: true }), p = porPapeles(t).borrador, m = porMensajes(t).escrituras[0].registro;
  assert.deepEqual([p.metodo, m.metodo], ["credito", "credito"]); assert.deepEqual(fiadosSinDeuda([{ ...p, id: "a" }, { ...m, id: "b" }], []).map(e => e.id), ["a", "b"]);
  assert.equal(porPapeles(xml({ forma: "99" })).borrador.metodo, undefined, "por definir y no dice que sea a crédito: no se supone cómo se pagó");
});
// La urea con su flete en la misma factura salía como «transporte»: un gasto general, y nadie preguntaba si la urea entró al almacén.
test("una_factura_con_material_y_su_flete_se_pregunta_que_fue", () => {
  const t = xml({ vende: ["UREA 46%", "FLETE A LA BODEGA"] }); for (const e of [gastoDeFactura(leerCfdi(t)), porPapeles(t).borrador, porMensajes(t).escrituras[0].registro]) assert.equal(claseDeInsumo(e), "por_clasificar");
  assert.equal(gastoDeFactura(leerCfdi(xml({ vende: ["FLETE A LA BODEGA", "CASETAS DEL VIAJE"] }))).categoria, "transporte");
});
test("lo_que_entra_al_almacen_de_un_papel_ya_no_cuenta_como_gasto_aparte", () => {
  const e = { id: "e1", monto: 1160, categoria: "transporte" }, quien = { quien: "Administración", cuando: CUANDO };
  const todo = alCargarAlAlmacen(e, { todo: true, ...quien }), parte = alCargarAlAlmacen(e, { todo: false, ...quien });
  assert.deepEqual([claseDeInsumo(todo), claseDeInsumo(parte)], ["inventario", "por_clasificar"]); assert.deepEqual([yaEsCosto(todo), yaEsCosto(parte)], [false, false], "si no, cuenta al comprarlo y otra vez al usarlo");
  assert.equal(alCargarAlAlmacen({ ...e, categoria: "insumos" }, { todo: false, ...quien }), null, "ya estaba por clasificar"); assert.equal(alCargarAlAlmacen({ ...e, categoria: "insumos", destinoInsumo: "produccion" }, { todo: true, ...quien }), null, "ya lo dijo alguien");
});
// Confirmada en dos teléfonos sin señal era un gasto en cada uno: el dinero salía doble.
test("la_misma_factura_confirmada_en_dos_telefonos_es_un_solo_gasto", () => {
  const [a, b] = [porMensajes(xml({})), porMensajes(xml({}))].map(r => r.escrituras[0].registro.id); assert.ok(a, "sin identificador propio, cada teléfono le pone el suyo"); assert.equal(a, b);
});
