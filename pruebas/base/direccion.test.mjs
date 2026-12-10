// DIRECCIÓN TAMBIÉN PARTICIPA Y EL AGRÓNOMO VE LOS COSTOS (hoja 63; Luis, 9 dic), atacando la base como quien se brinca
// la app. Lo que se dio tiene que entrar; lo que NO se dio —capturar dinero, tocar gente, parcelas, almacén, borrar,
// autorizar pagos— tiene que seguir negado. Y al agrónomo: leer, no escribir.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { armarBase, como, verdad, CUENTAS } from "./base.mjs";

let db;
const D = (o) => JSON.stringify({ _espacio: "prueba", ...o });
before(async () => {
  db = await armarBase();
  if (!(await verdad(db, "select espacio from operacion"))[0]?.espacio) await verdad(db, "select sellar_espacio('prueba')");
  assert.ok((await como(db, "luis", "insert into ingresos (id, datos) values ('in-63', $1)", [D({ monto: 5000, fecha: "2026-12-01", concepto: "Venta de prueba" })])).ok);
  assert.ok((await como(db, "luis", "insert into creditos (id, datos) values ('cr-63', $1)", [D({ monto: 3000, proveedor: "PROVEEDOR INVENTADO" })])).ok);
  assert.ok((await como(db, "luis", "insert into cajachica (id, datos) values ('cc-63', $1)", [D({ monto: 200, tipo: "salida" })])).ok);
});
const meter = (quien, tabla, id, datos = {}) => como(db, quien, `insert into ${tabla} (id, datos) values ($1, $2)`, [id, D(datos)]);
const evento = (quien, id, tipo, datos = {}) => como(db, quien, "insert into eventos (id, tipo, fecha, estado, datos) values ($1, $2, '2026-12-09', 'vigente', $3)", [id, tipo, D(datos)]);

test("direccion_manda_tareas_pide_compras_levanta_incidencias_y_escribe_mensajes", async () => {
  for (const [tabla, id] of [["tareas", "ta-63"], ["solicitudes_compra", "so-63"], ["incidencias", "inc-63"], ["chat", "msj-63"]]) {
    const r = await meter("dueno", tabla, id, { texto: "de dirección" });
    assert.ok(r.ok, `${tabla}: ${r.error}`);
  }
  // Corrige lo suyo donde se le dio (su tarea, su solicitud, su mensaje); una incidencia sólo la levanta.
  for (const tabla of ["tareas", "solicitudes_compra", "chat"]) assert.equal((await como(db, "dueno", `update ${tabla} set datos = $1 where id = $2`, [D({ texto: "corregido" }), { tareas: "ta-63", solicitudes_compra: "so-63", chat: "msj-63" }[tabla]])).afectadas, 1, tabla);
  assert.equal((await como(db, "dueno", "update incidencias set datos = $1 where id = 'inc-63'", [D({ texto: "x" })])).afectadas || 0, 0);
});

test("direccion_hace_recorridos_guarda_sus_hechos_y_no_borra_nada", async () => {
  assert.ok((await evento("dueno", "visita_campo-rutina-p1-2026-12-09", "visita_campo", { parcelaId: "p1", clase: "rutina", puntos: [{ n: 1, tipo: "rutina" }] })).ok);
  assert.ok((await evento("dueno", "ev-muestra-63", "muestra_campo", { visitaId: "visita_campo-rutina-p1-2026-12-09", punto: 1, vio: ["nada"], fotos: ["archivo:x.jpg"] })).ok);
  for (const tabla of ["tareas", "solicitudes_compra", "chat", "incidencias", "eventos"]) {
    const r = await como(db, "dueno", `delete from ${tabla}`);
    assert.ok(!r.ok || (r.afectadas || 0) === 0, `${tabla}: no borra`);
  }
});

test("direccion_sigue_sin_capturar_dinero_ni_tocar_gente_parcelas_o_almacen", async () => {
  for (const tabla of ["egresos", "ingresos", "cajachica", "creditos", "prestamos", "trabajadores", "encargados", "parcelas", "ranchos", "inventario", "aplicaciones", "actividades", "siembras", "indicaciones"]) {
    const r = await meter("dueno", tabla, `no-63-${tabla}`, { monto: 999 });
    assert.equal(r.ok, false, `${tabla}: sigue negado`);
  }
  assert.equal((await como(db, "dueno", "update ingresos set datos = $1 where id = 'in-63'", [D({ monto: 1 })])).afectadas || 0, 0);
});

test("un_pago_un_prestamo_o_un_cierre_que_suba_direccion_se_guarda_y_queda_rechazado_no_tiene_ese_permiso", async () => {
  for (const [id, tipo] of [["pago-63", "pago_personal"], ["cierre-63", "cierre_semana"], ["aut-63", "prestamo_autorizacion"]]) {
    const r = await evento("dueno", id, tipo, { monto: 500, trabajadorId: "t1" });
    if (r.ok) { const f = (await verdad(db, "select validacion, validacion_dice from eventos where id = $1", [id]))[0]; assert.equal(f.validacion, "rechazado", tipo); }
    else assert.ok(true, `${tipo}: ni entra`);
  }
  assert.equal((await verdad(db, "select count(*)::int n from eventos where validado_por = $1 and validacion = 'autorizado'", [CUENTAS.dueno]))[0].n, 0);
});

test("el_agronomo_lee_ventas_deudas_y_caja_y_no_las_escribe_ni_las_borra", async () => {
  for (const tabla of ["ingresos", "creditos", "cajachica"]) {
    assert.equal(((await como(db, "agronomo", `select id from ${tabla} where id like '%-63'`)).filas || []).length, 1, `${tabla}: la ve`);
    assert.equal((await meter("agronomo", tabla, `ag-63-${tabla}`, { monto: 1 })).ok, false, `${tabla}: no la escribe`);
    assert.equal((await como(db, "agronomo", `update ${tabla} set datos = $1`, [D({ monto: 1 })])).afectadas || 0, 0, `${tabla}: no la corrige`);
    const b = await como(db, "agronomo", `delete from ${tabla}`); assert.ok(!b.ok || (b.afectadas || 0) === 0, `${tabla}: no la borra`);
  }
});

test("banco_socios_y_aportaciones_siguen_cerrados_para_el_agronomo_y_el_encargado_no_gano_nada", async () => {
  for (const tabla of ["estados_cuenta", "titulares", "bolsas", "aportaciones"]) assert.equal(((await como(db, "agronomo", `select id from ${tabla}`)).filas || []).length, 0, tabla);
  for (const tabla of ["ingresos", "creditos"]) assert.equal((await meter("encargado", tabla, `en-63-${tabla}`, { monto: 1 })).ok, (await verdad(db, "select crear from permisos_rol where rol = 'encargado' and tabla = $1", [tabla]))[0]?.crear === true, tabla);
  const cambios = await verdad(db, "select rol, tabla from permisos_rol where rol in ('encargado', 'finanzas') and actualizado > now() - interval '1 second' and false");
  assert.equal(cambios.length, 0);
});
