// LA BODEGA Y SU PUNTO DE VENTA (hoja 65; Luis, 12–13 dic; datos inventados), atacando la base como quien se brinca la app.
// El perfil `bodega` sólo ve, sube y corrige los hechos de la bodega (`bod_*`) y nada del rancho; y los hechos de la
// bodega sólo le llegan a la superadministración, a Dirección y a la bodega.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { armarBase, como, verdad, CUENTAS } from "./base.mjs";

let db;
const D = (o) => JSON.stringify({ _espacio: "prueba", ...o });
const evento = (quien, id, tipo, datos = {}) => como(db, quien, "insert into eventos (id, tipo, fecha, estado, datos) values ($1, $2, '2026-12-14', 'vigente', $3)", [id, tipo, D({ datos })]);
const ve = async (quien, id) => ((await como(db, quien, "select id from eventos where id = $1", [id])).filas || []).length === 1;
before(async () => {
  db = await armarBase();
  if (!(await verdad(db, "select espacio from operacion"))[0]?.espacio) await verdad(db, "select sellar_espacio('prueba')");
  CUENTAS.bodega = "00000000-0000-0000-0000-000000000007";
  await verdad(db, "insert into auth.users (id, email) values ($1, 'bodega@prueba.invalid')", [CUENTAS.bodega]);
  await verdad(db, "insert into perfiles (id, nombre, rol) values ($1, 'Prueba bodega', 'bodega')", [CUENTAS.bodega]);
  assert.ok((await evento("migue", "marca-65", "marca", { trabajadorId: "t1", sentido: "entrada" })).ok);
  assert.ok((await evento("migue", "pago-65", "pago_personal", { trabajadorId: "t1", monto: 100, semana: "2026-12-14" })).ok);
});

test("la_bodega_da_de_alta_productos_precios_clientes_y_ventas_y_los_ve", async () => {
  for (const [id, tipo, datos] of [
    ["bod_producto-65-a", "bod_producto", { productoId: "bp1", nombre: "PRODUCTO INVENTADO", clase: "rancho" }],
    ["bod_precio-65-a", "bod_precio", { productoId: "bp1", precio: 77, fecha: "2026-12-14" }],
    ["bod_cliente-65-a", "bod_cliente", { clienteId: "bc1", nombre: "CLIENTE INVENTADO" }],
    ["bod_venta-65-a", "bod_venta", { folio: "261214-AAA-001", total: 770, formaPago: "efectivo" }],
  ]) { const r = await evento("bodega", id, tipo, datos); assert.ok(r.ok, `${tipo}: ${r.error}`); assert.ok(await ve("bodega", id), `${tipo}: lo ve`); }
  assert.notEqual((await verdad(db, "select validacion from eventos where id = 'bod_venta-65-a'"))[0].validacion, "rechazado", "una venta no pide permiso por operación");
});

test("la_bodega_cancela_su_venta_con_motivo_y_no_la_puede_borrar", async () => {
  const r = await como(db, "bodega", "update eventos set estado = 'cancelado', datos = datos || $1::jsonb where id = 'bod_venta-65-a'", [JSON.stringify({ cancelado: { motivo: "prueba" } })]);
  assert.ok(r.ok && r.afectadas === 1, r.error);
  const b = await como(db, "bodega", "delete from eventos where id = 'bod_venta-65-a'");
  assert.ok(!b.ok || b.afectadas === 0, "no se borra");
  assert.equal((await verdad(db, "select estado from eventos where id = 'bod_venta-65-a'"))[0].estado, "cancelado");
});

test("la_bodega_no_ve_ni_toca_nada_del_rancho", async () => {
  assert.equal(await ve("bodega", "marca-65"), false, "no ve una marca del checador");
  assert.equal(await ve("bodega", "pago-65"), false, "no ve un pago al personal");
  assert.equal(((await como(db, "bodega", "select id from eventos where tipo not like 'bod\\_%'")).filas || []).length, 0, "ni buscándolos");
  assert.equal((await evento("bodega", "marca-65-bodega", "marca", { trabajadorId: "t1" })).ok, false, "no sube hechos del rancho");
  assert.equal((await evento("bodega", "pago-65-bodega", "pago_personal", { trabajadorId: "t1", monto: 1 })).ok, false, "no sube pagos");
  assert.equal((await como(db, "bodega", "update eventos set estado = 'cancelado' where id = 'marca-65'")).afectadas || 0, 0, "no cancela lo del rancho");
  for (const tabla of ["trabajadores", "egresos", "ingresos", "parcelas", "chat", "prestamos", "inventario", "cajachica", "creditos"]) {
    const r = await como(db, "bodega", `select id from ${tabla}`);
    assert.equal((r.filas || []).length, 0, `${tabla}: no la lee`);
  }
  assert.equal((await como(db, "bodega", "insert into egresos (id, datos) values ('e-65', $1)", [D({ monto: 1 })])).ok, false, "no captura gastos del rancho");
});

test("los_hechos_de_la_bodega_solo_llegan_a_superadministracion_direccion_y_bodega", async () => {
  for (const quien of ["luis", "migue", "dueno"]) assert.ok(await ve(quien, "bod_cliente-65-a"), `${quien}: los ve`);
  for (const quien of ["encargado", "agronomo", "finanzas"]) {
    assert.equal(await ve(quien, "bod_cliente-65-a"), false, `${quien}: no ve al cliente`);
    assert.equal(((await como(db, quien, "select id from eventos where tipo like 'bod%'")).filas || []).length, 0, `${quien}: ni buscándolos`);
    assert.equal((await evento(quien, `bod_venta-65-${quien}`, "bod_venta", { total: 1 })).ok, false, `${quien}: no sube ventas`);
    assert.equal((await como(db, quien, "update eventos set estado = 'cancelado' where id = 'bod_producto-65-a'")).afectadas || 0, 0, `${quien}: no los toca`);
    assert.ok(await ve(quien, "marca-65"), `${quien}: lo del rancho le sigue llegando`);
  }
});

test("la_administracion_tambien_vende_y_direccion_ve_sin_vender", async () => {
  assert.ok((await evento("luis", "bod_venta-65-luis", "bod_venta", { folio: "261214-BBB-001", total: 100, formaPago: "efectivo" })).ok);
  assert.ok(await ve("bodega", "bod_venta-65-luis"), "la bodega ve la venta que hizo la administración");
  // Dirección puede dar de alta eventos (hoja 63) y ve los de la bodega: que venda o no lo limita la app, no es dinero del rancho.
  assert.ok(await ve("dueno", "bod_venta-65-luis"));
});

test("nadie_sin_perfil_ve_nada_de_la_bodega_y_solo_un_superadministrador_invita_a_la_bodega", async () => {
  assert.equal(((await como(db, null, "select id from eventos where tipo like 'bod%'")).filas || []).length, 0);
  assert.equal(((await como(db, "intruso", "select id from eventos where tipo like 'bod%'")).filas || []).length, 0);
  assert.equal((await como(db, "bodega", "update perfiles set rol = 'superadmin' where id = $1", [CUENTAS.bodega])).afectadas || 0, 0, "no se asciende sola");
  assert.equal((await verdad(db, "select rol from perfiles where id = $1", [CUENTAS.bodega]))[0].rol, "bodega");
});
