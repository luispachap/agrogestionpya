// Los fallos de la app: cualquiera con perfil anota a su nombre, sólo el superadministrador lee, nadie cambia ni borra.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { armarBase, como, verdad, CUENTAS } from "./base.mjs";

let db;
before(async () => { db = await armarBase(); });
const ficha = "insert into fallos (clase, mensaje, huella, pagina, perfil, version) values ('pantalla', 'x is not a function', 'abc1234', 'nomina', 'encargado', 'index-Ab12')";

test("quien_tiene_perfil_anota_un_fallo_y_queda_a_su_nombre_aunque_diga_otro", async () => {
  assert.ok((await como(db, "encargado", ficha)).ok);
  const otro = await como(db, "agronomo", "insert into fallos (clase, mensaje, huella, cuenta) values ('base', '[42501] sin permiso', 'def5678', $1)", [CUENTAS.luis]);
  assert.ok(otro.ok);
  const filas = await verdad(db, "select cuenta, clase from fallos order by recibido");
  assert.deepEqual(filas.map(f => f.cuenta), [CUENTAS.encargado, CUENTAS.agronomo], "la cuenta la pone la base, no el teléfono");
});

test("solo_el_superadministrador_lee_los_fallos", async () => {
  assert.equal((await como(db, "encargado", "select * from fallos")).filas.length, 0);
  assert.equal((await como(db, "agronomo", "select * from fallos")).filas.length, 0);
  assert.equal((await como(db, "luis", "select * from fallos")).filas.length, 2);
});

test("nadie_cambia_ni_borra_un_fallo_ni_el_superadministrador", async () => {
  for (const quien of ["encargado", "luis"]) {
    await como(db, quien, "update fallos set mensaje = 'nada' where clase = 'pantalla'");
    await como(db, quien, "delete from fallos where clase = 'pantalla'");
  }
  const filas = await verdad(db, "select mensaje from fallos where clase = 'pantalla'");
  assert.deepEqual(filas.map(f => f.mensaje), ["x is not a function"]);
});

test("sin_sesion_no_se_anota_ni_se_lee", async () => {
  const r = await como(db, null, ficha);
  assert.equal(r.ok, false);
  assert.equal(((await como(db, null, "select * from fallos")).filas || []).length, 0);
});

test("una_ficha_enorme_o_de_clase_inventada_no_entra", async () => {
  assert.equal((await como(db, "encargado", "insert into fallos (clase, mensaje, huella) values ('pantalla', $1, 'h')", ["x".repeat(501)])).ok, false);
  assert.equal((await como(db, "encargado", "insert into fallos (clase, mensaje, huella) values ('chisme', 'x', 'h')")).ok, false);
});

test("un_error_en_ciclo_no_llena_la_base_hay_tope_por_cuenta_y_dia", async () => {
  const uno = "insert into fallos (clase, mensaje, huella) values ('codigo', 'ciclo', 'cic')";
  for (let i = 0; i < 200; i++) assert.ok((await como(db, "migue", uno)).ok, "la " + i);
  const r = await como(db, "migue", uno);
  assert.equal(r.ok, false); assert.match(r.error, /tope_de_fallos/);
  assert.ok((await como(db, "encargado", uno)).ok, "el tope es de cada cuenta");
});
