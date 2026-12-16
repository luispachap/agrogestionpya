// ADMINISTRADOR DEL RANCHO (hoja 66; Luis, 16 dic; datos inventados), atacando la base como quien se brinca la app.
// Segregación de funciones: el administrador del rancho ve y opera todo lo del rancho, pero NO cambia las reglas, NO
// cierra el mes y NO administra el sistema (cuentas, perfiles, permisos, topes, fallos, inicio, restaurar).
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { armarBase, como, verdad, CUENTAS } from "./base.mjs";

let db;
const D = (o) => JSON.stringify({ _espacio: "prueba", ...o });
const evento = (quien, id, tipo, datos = {}) => como(db, quien, "insert into eventos (id, tipo, fecha, estado, datos) values ($1, $2, '2026-12-16', 'vigente', $3)", [id, tipo, D({ datos })]);
const sello = async (id) => (await verdad(db, "select validacion from eventos where id = $1", [id]))[0]?.validacion;
const ve = async (quien, id) => ((await como(db, quien, "select id from eventos where id = $1", [id])).filas || []).length === 1;
before(async () => {
  db = await armarBase();
  if (!(await verdad(db, "select espacio from operacion"))[0]?.espacio) await verdad(db, "select sellar_espacio('prueba')");
  // La cuenta "migue" pasa a administración del rancho (como lo haría un superadministrador desde Cuentas).
  const r = await como(db, "luis", "update perfiles set rol = 'admin' where id = $1", [CUENTAS.migue]);
  assert.equal(r.afectadas, 1, r.error);
  assert.ok((await evento("luis", "socio_sueldo-66", "socio_sueldo", { socioId: "socio-uno", nombre: "Socio Uno", monto: 1000, desde: "2026-12-14" })).ok);
  assert.ok((await evento("luis", "bod_venta-66", "bod_venta", { folio: "261216-AAA-001", total: 100, formaPago: "efectivo" })).ok);
});

test("el_administrador_del_rancho_lee_captura_y_corrige_dinero_gente_parcelas_y_almacen", async () => {
  for (const tabla of ["egresos", "ingresos", "cajachica", "creditos", "trabajadores", "parcelas", "ranchos", "inventario", "aplicaciones", "actividades", "estados_cuenta", "titulares", "bolsas"]) {
    const id = `adm-66-${tabla}`;
    const r = await como(db, "migue", `insert into ${tabla} (id, datos) values ($1, $2)`, [id, D({ nombre: "INVENTADO", monto: 10 })]);
    assert.ok(r.ok, `${tabla}: ${r.error}`);
    assert.equal((await como(db, "migue", `update ${tabla} set datos = $1 where id = $2`, [D({ nombre: "CORREGIDO", monto: 11 }), id])).afectadas, 1, `${tabla}: corrige`);
    assert.equal(((await como(db, "migue", `select id from ${tabla} where id = $1`, [id])).filas || []).length, 1, `${tabla}: lo ve`);
  }
});

test("el_administrador_del_rancho_paga_presta_cierra_la_semana_y_decide_los_dias", async () => {
  for (const [id, tipo] of [["pago-66", "pago_personal"], ["aut-66", "prestamo_autorizacion"], ["ent-66", "prestamo_entrega"], ["cierre-66", "cierre_semana"], ["dec-66", "decision_jornada"], ["prest-66", "prestacion_determinada"], ["spago-66", "socio_pago"]]) {
    const r = await evento("migue", id, tipo, { monto: 500, trabajadorId: "t1", socioId: "socio-uno" });
    assert.ok(r.ok, `${tipo}: ${r.error}`);
    assert.equal(await sello(id), "autorizado", tipo);
  }
});

test("el_administrador_del_rancho_no_cambia_las_reglas_ni_cierra_el_mes", async () => {
  for (const [id, tipo] of [["aj-66", "ajuste"], ["sm-66", "salario_minimo"], ["ss-66", "socio_sueldo"], ["cm-66", "cierre_mes"], ["rm-66", "reapertura_mes"]]) {
    const r = await evento("migue", id, tipo, { monto: 500, socioId: "socio-uno", regla: "cortes_dia" });
    assert.ok(r.ok, `${tipo}: se guarda (${r.error})`);
    assert.equal(await sello(id), "rechazado", tipo);
  }
  assert.deepEqual((await verdad(db, "select fuera_del_administrador() f"))[0].f, ["cambiar_reglas", "cerrar_mes"]);
});

test("si_un_superadministrador_se_lo_otorga_el_administrador_si_cambia_reglas", async () => {
  assert.ok((await como(db, "luis", "select otorgar_permiso($1, 'cambiar_reglas')", [CUENTAS.migue])).ok);
  assert.ok((await evento("migue", "aj-66-otorgado", "ajuste", { regla: "cortes_dia", valor: "tres" })).ok);
  assert.equal(await sello("aj-66-otorgado"), "autorizado");
  assert.ok((await como(db, "luis", "select revocar_permiso($1, 'cambiar_reglas')", [CUENTAS.migue])).ok);
});

test("el_administrador_del_rancho_no_administra_el_sistema", async () => {
  assert.equal((await como(db, "migue", "insert into invitaciones (correo, nombre, rol, invitado_por) values ('x@prueba.invalid', 'X', 'superadmin', $1)", [CUENTAS.migue])).ok, false, "no invita");
  assert.equal((await como(db, "migue", "update perfiles set rol = 'superadmin' where id = $1", [CUENTAS.migue])).afectadas || 0, 0, "no se asciende");
  assert.equal((await como(db, "migue", "update perfiles set rol = 'encargado' where id = $1", [CUENTAS.luis])).afectadas || 0, 0, "no baja a nadie");
  assert.equal((await como(db, "migue", "select otorgar_permiso($1, 'cerrar_mes')", [CUENTAS.migue])).ok, false, "no se da permisos");
  assert.equal((await como(db, "migue", "update permisos_rol set borrar = true")).afectadas || 0, 0, "no cambia permisos por perfil");
  assert.equal((await como(db, "migue", "update limites set datos = datos")).afectadas || 0, 0, "no cambia topes");
  assert.equal((await como(db, "migue", "select declarar_inicio('2026-12-01', 'x')")).ok, false, "no declara el inicio");
  assert.equal((await como(db, "migue", "select abrir_restauracion('restaurar porque sí')")).ok, false, "no abre una restauración");
  assert.equal((await como(db, "migue", "select sellar_espacio('otro')")).ok, false, "no sella el espacio");
  assert.equal(((await como(db, "migue", "select * from perfiles")).filas || []).length, 1, "sólo ve su perfil");
});

test("el_administrador_del_rancho_ve_la_cuenta_de_los_socios_y_la_bodega", async () => {
  assert.ok(await ve("migue", "socio_sueldo-66"));
  assert.ok(await ve("migue", "bod_venta-66"));
  assert.ok((await evento("migue", "bod_venta-66-b", "bod_venta", { folio: "261216-AAA-002", total: 50, formaPago: "efectivo" })).ok);
});

test("lo_solo_otorgado_sigue_pidiendo_que_se_otorgue", async () => {
  const r = await evento("migue", "org-66", "org_unidad", { unidadId: "u1", nombre: "Área inventada" });
  assert.ok(r.ok, r.error);
  assert.equal(await sello("org-66"), "rechazado");
});

test("un_superadministrador_invita_como_administracion_del_rancho_y_mis_permisos_lo_dice", async () => {
  assert.ok((await como(db, "luis", "insert into invitaciones (correo, nombre, rol, invitado_por) values ('admin66@prueba.invalid', 'Persona Inventada', 'admin', $1)", [CUENTAS.luis])).ok);
  assert.equal((await como(db, "migue", "select mis_permisos() p")).filas[0].p.rol, "admin");
  assert.equal((await como(db, "luis", "update perfiles set rol = 'superadmin' where id = $1", [CUENTAS.migue])).afectadas, 1, "y se regresa");
  assert.equal((await como(db, "luis", "update perfiles set rol = 'admin' where id = $1", [CUENTAS.migue])).afectadas, 1);
});
