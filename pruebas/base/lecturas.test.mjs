// Enviado, recibido y leído (hoja 61), atacando la base directo: quién ve las marcas, quién las pone y que no regresen.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { armarBase, como, verdad, CUENTAS } from "./base.mjs";

let db;
const CONV = "ev-conv-privada";
before(async () => {
  db = await armarBase();
  // Una conversación entre el encargado y el agrónomo (como la deja la base al recibir su evento).
  await db.query("insert into conversacion_miembros (conversacion, miembro) values ($1, $2), ($1, $3)", [CONV, CUENTAS.encargado, CUENTAS.agronomo]);
});
const marcar = (conv, miembro, recibido, leido) => ["select marcar_lectura($1, $2, $3, $4, $5) as ok", [conv, miembro, "PERSONA INVENTADA", recibido, leido]];
const ver = (conv) => ["select miembro, recibido, leido from chat_lecturas where conversacion = $1 order by miembro", [conv]];

test("un_participante_marca_y_el_otro_lo_ve_y_lo_leido_tambien_queda_recibido", async () => {
  const r = await como(db, "agronomo", ...marcar(CONV, "t-fito", "2026-12-08T10:05:00Z", ""));
  assert.equal(r.filas[0].ok, true);
  let v = (await como(db, "encargado", ...ver(CONV))).filas;
  assert.deepEqual(v, [{ miembro: "t-fito", recibido: "2026-12-08T10:05:00Z", leido: null }]);
  await como(db, "agronomo", ...marcar(CONV, "t-fito", "", "2026-12-08T10:09:00Z"));
  v = (await como(db, "encargado", ...ver(CONV))).filas;
  assert.deepEqual(v, [{ miembro: "t-fito", recibido: "2026-12-08T10:09:00Z", leido: "2026-12-08T10:09:00Z" }]);
});

test("una_marca_nunca_regresa", async () => {
  await como(db, "agronomo", ...marcar(CONV, "t-fito", "2026-12-08T08:00:00Z", "2026-12-08T08:00:00Z"));
  const v = (await como(db, "encargado", ...ver(CONV))).filas[0];
  assert.deepEqual([v.recibido, v.leido], ["2026-12-08T10:09:00Z", "2026-12-08T10:09:00Z"]);
});

test("quien_no_participa_ni_ve_las_marcas_ni_puede_marcar_aunque_sea_superadministrador", async () => {
  for (const ajeno of ["luis", "finanzas", "dueno"]) {
    assert.equal((await como(db, ajeno, ...ver(CONV))).filas.length, 0, `${ajeno} no ve las marcas de una conversación ajena`);
    assert.equal((await como(db, ajeno, ...marcar(CONV, "t-ajeno", "2026-12-08T11:00:00Z", "2026-12-08T11:00:00Z"))).filas[0]?.ok, false, `${ajeno} no deja marca en una conversación ajena`);
  }
  assert.equal((await verdad(db, "select count(*)::int as n from chat_lecturas where miembro = 't-ajeno'"))[0].n, 0);
});

test("una_consulta_excepcional_deja_ver_pero_no_deja_marca_de_que_se_leyo", async () => {
  await db.query("insert into consultas_de_conversacion (conversacion, usuario, motivo, hasta) values ($1, $2, 'revisión de prueba', now() + interval '1 hour')", [CONV, CUENTAS.luis]);
  assert.equal((await como(db, "luis", ...ver(CONV))).filas.length, 1, "con la consulta abierta ve las marcas, como ve los mensajes");
  assert.equal((await como(db, "luis", ...marcar(CONV, "t-luis", "2026-12-08T12:00:00Z", "2026-12-08T12:00:00Z"))).filas[0].ok, false, "pero quien revisa no aparece como que la leyó");
  await db.query("delete from consultas_de_conversacion where conversacion = $1", [CONV]);
});

test("en_la_general_marca_y_ve_quien_tiene_mensajeria_y_nadie_mas", async () => {
  assert.equal((await como(db, "dueno", ...marcar("general", "u-direccion", "2026-12-08T10:00:00Z", "2026-12-08T10:00:00Z"))).filas[0].ok, true, "Dirección lee la general: puede dejar su marca");
  assert.equal((await como(db, "finanzas", ...ver("general"))).filas.length, 1);
  assert.equal((await como(db, "intruso", ...marcar("general", "x", "2026-12-08T10:00:00Z", ""))).filas[0]?.ok ?? false, false);
  assert.equal((await como(db, "intruso", ...ver("general"))).filas.length, 0);
  assert.equal((await como(db, null, ...ver("general"))).ok, false, "sin sesión ni se asoma");
});

test("nadie_escribe_ni_borra_la_tabla_directo", async () => {
  const antes = JSON.stringify(await verdad(db, "select * from chat_lecturas order by conversacion, miembro"));
  assert.equal((await como(db, "luis", "insert into chat_lecturas (conversacion, miembro, leido) values ('general', 'falso', '2099-01-01')")).ok, false);
  assert.equal((await como(db, "encargado", "update chat_lecturas set leido = '2099-01-01' where conversacion = $1", [CONV])).afectadas, 0, "sin política de cambio, no cambia ningún renglón");
  assert.equal((await como(db, "encargado", "delete from chat_lecturas where conversacion = $1", [CONV])).afectadas, 0);
  assert.equal(JSON.stringify(await verdad(db, "select * from chat_lecturas order by conversacion, miembro")), antes, "la tabla quedó igual");
});

test("la_hoja_esta_en_el_orden_con_que_se_arma_la_base", async () => {
  const fs = await import("node:fs");
  const { hojas } = JSON.parse(fs.readFileSync(new URL("../../supabase/orden.json", import.meta.url), "utf8"));
  assert.ok(hojas.includes("61-lecturas-del-chat"));
});
