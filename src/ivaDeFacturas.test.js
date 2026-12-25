// Pruebas del IVA de las facturas (src/ivaDeFacturas.js). La cuenta completa, con todas las pantallas, está en coherencia.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gastosAlCosto, ingresosAlResultado, ivaApartado, seRecuperaElIva, dichoDeSusNotas } from "./ivaDeFacturas.js";
import { costosDelPapel, proponerAplicacion } from "./lectura.js";
import { gastosDeLaMismaCompra } from "./resultado.js";
import { cambiarAjuste } from "./cuadrillas.js";

const regla = (valor) => cambiarAjuste({ permitido: true, clave: "iva_facturas", valor, quien: { id: "adm", nombre: "Administración", rol: "admin" }, cuando: "2026-12-24T18:00:00.000Z", fecha: "2026-12-24" }).evento;
const factura = (mas) => ({ id: "e1", fecha: "2026-11-12", categoria: "refacciones", monto: 1160, iva: 160, uuid: "U-1", aNombreDe: "AAA010101AAA", ...mas });

test("de_fabrica_el_iva_es_parte_del_costo_y_la_regla_se_puede_regresar", () => {
  assert.equal(seRecuperaElIva([]), false); assert.equal(seRecuperaElIva([regla("recupera")]), true);
  const l = [factura()]; assert.equal(gastosAlCosto(l, []), l, "sin la regla no se toca nada");
  assert.deepEqual(gastosAlCosto(l, [regla("recupera")]).map(e => [e.monto, e._iva]), [[1000, 160]]); assert.equal(l[0].monto, 1160, "lo capturado no cambia");
});

test("el_iva_de_una_factura_a_nombre_de_otro_no_se_recupera", () => {
  const ev = [regla("recupera")], T = [{ id: "t1", rfc: "aaa010101aaa" }, { id: "t2", rfc: "" }], de = (mas, titulares = T) => gastosAlCosto([factura(mas)], ev, titulares)[0].monto;
  assert.equal(de({}), 1000, "a nombre de un titular sí"); assert.equal(de({ aNombreDe: "XEXX010101000" }), 1160, "a nombre de otro RFC no"); assert.equal(de({ aNombreDe: "" }), 1000, "si no dice de quién, vale lo que dice la regla");
  assert.equal(de({ aNombreDe: "XEXX010101000" }, []), 1000, "sin titulares registrados no se sabe cuáles son del rancho: no se descarta ninguna");
  assert.equal(de({ uuid: null }), 1160, "sin folio fiscal no hay qué pedir"); assert.equal(de({ cancelado: true }), 1160); assert.equal(de({ iva: 1160 }), 1160, "un IVA que no puede ser no se resta");
  assert.equal(de({ monto: 1000 }), 1000, "le corrigieron el importe a mano y ese IVA ya no le queda: no se adivina otro"); assert.equal(de({ monto: 95.33, iva: 16, retenido: 20.67 }), 79.33, "con lo retenido sí le queda");
});

test("la_devolucion_del_iva_no_es_ingreso_si_ese_iva_no_fue_costo", () => {
  const ing = [{ id: "i1", categoria: "venta_cosecha", monto: 5000 }, { id: "i2", categoria: "devolucion_iva", monto: 300 }, { id: "i3", categoria: "devolucion_iva", monto: 90, cancelado: true }];
  assert.equal(ingresosAlResultado(ing, []).cuentan, ing, "si el IVA fue costo, lo que regresa sí es ingreso");
  const r = ingresosAlResultado(ing, [regla("recupera")]); assert.deepEqual(r.cuentan.map(x => x.id), ["i1"]); assert.deepEqual(r.regresaron.map(x => x.id), ["i2"]);
  assert.deepEqual(ivaApartado(gastosAlCosto([factura(), factura({ id: "e2", uuid: "U-2", monto: 580, iva: 80 })], [regla("recupera")]), r.regresaron), { monto: 240, n: 2, regreso: 300, falta: -60 });
});

// Lo que entraba al almacén de un papel con IVA entraba sin él, y su compra no es gasto: esos pesos no contaban en ningún lado.
test("lo_que_entra_al_almacen_de_un_papel_cuesta_lo_que_se_pago_por_el", () => {
  const papel = (campos, importes) => ({ campos: { uuid: "U-1", ...campos }, renglones: importes.map(([cantidad, importe], i) => ({ concepto: `Cosa ${i}`, cantidad, importe })) });
  const R = [[10, 600], [4, 400]], con = { subtotal: 1000, iva: 160, total: 1160 };
  assert.deepEqual(costosDelPapel(papel(con, R), false), [69.6, 116], "el IVA es costo: cada cosa carga su parte"); assert.deepEqual(costosDelPapel(papel(con, R), true), [60, 100], "si se recupera, no");
  assert.deepEqual(costosDelPapel(papel({ total: 1000 }, R), false), [60, 100], "un ticket con el IVA ya en el precio se queda como viene");
  assert.deepEqual(costosDelPapel(papel({ total: 1160, iva: 160 }, [[10, 696], [4, 464]]), true), [60, 100], "y si se recupera, se le quita"); assert.deepEqual(costosDelPapel(papel({ ...con, uuid: "" }, R), true), [69.6, 116], "sin folio fiscal no hay qué recuperar");
  assert.deepEqual(costosDelPapel(papel({ subtotal: 1000, total: 900 }, R), false), [54, 90], "el descuento también es de todo lo que venía");
  assert.deepEqual(costosDelPapel(papel({ subtotal: 5000, iva: 800, total: 5800 }, R), false), [60, 100], "si los renglones no suman lo del papel, no se adivina"); assert.deepEqual(costosDelPapel(papel(con, [[10, 600], [4, null]]), false), [60, null]);
  assert.deepEqual(costosDelPapel(papel({}, R), false), [60, 100]); assert.deepEqual(costosDelPapel(null, false), []);
});

test("el_gasto_que_nace_de_un_papel_guarda_su_iva", () => {
  const de = (campos) => proponerAplicacion({ id: "l1", tipo: "factura", campos: { fecha: "2026-11-12", emisor: "PROVEEDOR DE PRUEBA", ...campos } }).borrador;
  assert.equal(de({ total: "1,160.00", iva: "160.00", uuid: "U-1" }).iva, 160); assert.ok(!("iva" in de({ total: 1160, uuid: "U-1" })), "si el papel no lo dice, no se inventa");
});

test("una_entrada_al_almacen_capturada_sin_iva_tambien_puede_ser_la_misma_compra", () => {
  const e = factura({ categoria: "insumos", destinoInsumo: "inventario" }), entrada = (costo_total) => ({ id: "x1", insumoId: "a", fecha: "2026-11-13", cantidad: 10, costo_unit: costo_total / 10, costo_total });
  assert.equal(gastosDeLaMismaCompra(entrada(1160), { egresos: [e] }).length, 1); assert.equal(gastosDeLaMismaCompra(entrada(1000), { egresos: [e] }).length, 1, "la misma, sin su IVA"); assert.equal(gastosDeLaMismaCompra(entrada(1100), { egresos: [e] }).length, 0);
});

test("lo_que_bajo_una_nota_de_credito_se_dice_con_cuanto_era_la_factura", () => {
  assert.equal(dichoDeSusNotas([{ monto: 116 }], 1160), "era de $1,160; su nota de crédito le bajó $116"); assert.equal(dichoDeSusNotas([{ monto: 100 }, { monto: 16.5 }], 1160), "era de $1,160; sus 2 notas de crédito le bajaron $116.50"); assert.equal(dichoDeSusNotas([], 1160), "");
});
