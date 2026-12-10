// LA CUENTA DE LOS SOCIOS (hoja 64; Luis, 10 dic; nombres e importes inventados), atacando la base como quien se brinca la app. Los sueldos, pagos y
// descuentos de la familia los ven SÓLO la superadministración, Dirección y quien tenga otorgado `ver_cuenta_socios`:
// nadie más los baja, los sube ni los toca. Los demás hechos siguen exactamente igual para todos.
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
  assert.ok((await evento("migue", "socio_sueldo-64-uno", "socio_sueldo", { socioId: "socio-uno", nombre: "Socio Uno", monto: 5000, desde: "2026-12-14" })).ok);
  assert.ok((await evento("migue", "socio_pago-64-uno", "socio_pago", { socioId: "socio-uno", nombre: "Socio Uno", monto: 5000, medio: "efectivo" })).ok);
  assert.ok((await evento("migue", "marca-64", "marca", { trabajadorId: "t1", sentido: "entrada" })).ok);
});

test("la_superadministracion_sube_los_sueldos_y_los_pagos_de_los_socios_y_la_base_los_autoriza", async () => {
  const f = await verdad(db, "select id, validacion from eventos where id like 'socio_%-64-uno' order by id");
  assert.deepEqual(f.map(x => x.validacion), ["autorizado", "autorizado"]);
  assert.ok(await ve("luis", "socio_pago-64-uno"));
});

test("direccion_ve_la_cuenta_de_los_socios_por_su_perfil_y_no_registra_pagos", async () => {
  assert.ok(await ve("dueno", "socio_sueldo-64-uno"));
  const r = await evento("dueno", "socio_pago-64-dueno", "socio_pago", { socioId: "socio-uno", monto: 100 });
  if (r.ok) assert.equal((await verdad(db, "select validacion from eventos where id = 'socio_pago-64-dueno'"))[0].validacion, "rechazado");
});

test("el_encargado_el_agronomo_y_finanzas_no_bajan_ni_suben_nada_de_la_cuenta_de_los_socios", async () => {
  for (const quien of ["encargado", "agronomo", "finanzas"]) {
    assert.equal(await ve(quien, "socio_sueldo-64-uno"), false, `${quien}: no ve el sueldo`);
    assert.equal(await ve(quien, "socio_pago-64-uno"), false, `${quien}: no ve el pago`);
    assert.equal(((await como(db, quien, "select id from eventos where tipo like 'socio%'")).filas || []).length, 0, `${quien}: ni buscándolos`);
    assert.equal((await evento(quien, `socio_pago-64-${quien}`, "socio_pago", { socioId: "socio-uno", monto: 1 })).ok, false, `${quien}: no sube`);
    assert.equal((await como(db, quien, "update eventos set estado = 'cancelado' where id = 'socio_pago-64-uno'")).afectadas || 0, 0, `${quien}: no lo cancela`);
  }
  // Lo demás les llega igual que antes.
  for (const quien of ["encargado", "agronomo"]) assert.ok(await ve(quien, "marca-64"), `${quien}: los otros hechos siguen`);
});

test("con_el_permiso_otorgado_el_agronomo_la_ve_sin_poder_registrar_y_al_revocarlo_deja_de_verla", async () => {
  assert.ok((await como(db, "luis", "select otorgar_permiso($1, 'ver_cuenta_socios')", [CUENTAS.agronomo])).ok);
  assert.ok(await ve("agronomo", "socio_sueldo-64-uno"));
  const r = await evento("agronomo", "socio_pago-64-ag", "socio_pago", { socioId: "socio-uno", monto: 100 });
  if (r.ok) assert.equal((await verdad(db, "select validacion from eventos where id = 'socio_pago-64-ag'"))[0].validacion, "rechazado", "ver no es pagar");
  assert.ok((await como(db, "luis", "select revocar_permiso($1, 'ver_cuenta_socios')", [CUENTAS.agronomo])).ok);
  assert.equal(await ve("agronomo", "socio_sueldo-64-uno"), false);
});

test("un_pago_a_un_socio_sin_importe_se_rechaza_aunque_lo_suba_la_superadministracion", async () => {
  await evento("luis", "socio_pago-64-cero", "socio_pago", { socioId: "socio-uno", monto: 0 });
  const f = (await verdad(db, "select validacion, validacion_dice from eventos where id = 'socio_pago-64-cero'"))[0];
  assert.equal(f.validacion, "rechazado"); assert.equal(f.validacion_dice, "importe");
});

test("ver_la_cuenta_es_solo_otorgado_y_nadie_se_lo_da_a_si_mismo", async () => {
  assert.equal((await verdad(db, "select solo_otorgado from operaciones_sensibles where tipo = 'consulta_cuenta_socios'"))[0].solo_otorgado, true);
  // Un agrónomo no se lo puede dar a sí mismo.
  assert.equal((await como(db, "agronomo", "select otorgar_permiso($1, 'ver_cuenta_socios')", [CUENTAS.agronomo])).ok, false);
});
