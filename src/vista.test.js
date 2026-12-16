import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PERFILES_DE_VISTA, puedeVerComo, personasPara, sesionDeVista, textoDeVista } from "./vista.js";
import { conAutor } from "./calculos.js";
import { debeCerrarse } from "./acceso.js";
import { PANTALLAS_DE } from "./menu.js";

const real = { role: "admin", id: "cuenta-1", nombre: "Quien Mira", cuenta: true, superadmin: true };
const data = { trabajadores: [{ id: "t2", nombre: "Zoila" }, { id: "t1", nombre: "Abel", sueldo_dia: 300 }, { id: "t3", nombre: "Ya no", activo: false }], cuadrillas: [], externos: [] };

test("solo_un_superadministrador_con_su_cuenta_puede_ver_la_app_como_otro_perfil", () => {
  assert.equal(puedeVerComo(real), true);
  assert.equal(puedeVerComo({ ...real, superadmin: false }), false);
  assert.equal(puedeVerComo({ ...real, cuenta: false }), false);
  assert.equal(puedeVerComo(null), false);
  assert.equal(sesionDeVista({ ...real, superadmin: false }, { rol: "encargado" }).ok, false);
});

test("una_vista_no_abre_otra_vista_ni_conserva_lo_de_superadministrador", () => {
  const v = sesionDeVista(real, { rol: "encargado" }).sesion;
  assert.equal(v.role, "encargado");
  assert.equal(v.superadmin, false);
  assert.equal(v.id, "cuenta-1", "sigue siendo la misma cuenta");
  assert.deepEqual(v.vista.de, { id: "cuenta-1", nombre: "Quien Mira" });
  assert.equal(puedeVerComo(v), false);
  assert.equal(sesionDeVista(v, { rol: "dueno" }).ok, false);
});

test("un_perfil_de_campo_pide_decir_de_quien_y_solo_ofrece_gente_activa", () => {
  assert.equal(sesionDeVista(real, { rol: "trabajador" }).ok, false);
  assert.deepEqual(personasPara("trabajador", data).map(x => x.nombre), ["Abel", "Zoila"]);
  assert.deepEqual(personasPara("encargado", data), []);
  const v = sesionDeVista(real, { rol: "trabajador", persona: data.trabajadores[1] }).sesion;
  assert.equal(v.id, "t1"); assert.equal(v.sueldo_dia, 300);
  assert.equal(textoDeVista(v), "Viendo como Trabajador: Abel");
  assert.equal(debeCerrarse(v, Date.now() + 9e9, 0), false, "la vista no se cierra sola como una sesión con PIN");
});

test("lo_capturado_en_una_vista_dice_que_cuenta_lo_hizo_de_verdad", () => {
  const v = sesionDeVista(real, { rol: "trabajador", persona: data.trabajadores[1] }).sesion;
  const g = conAutor("egresos", { id: "e1" }, v);
  assert.deepEqual(g.registradoPor.porCuenta, { id: "cuenta-1", nombre: "Quien Mira" });
  assert.equal(conAutor("egresos", { id: "e2" }, real).registradoPor.porCuenta, undefined);
});

test("cada_perfil_que_se_ofrece_tiene_sus_pantallas_o_es_de_campo", () => {
  for (const p of PERFILES_DE_VISTA) assert.ok(p.catalogo || PANTALLAS_DE[p.rol] || p.rol === "bodega", p.rol);
  assert.ok(!PERFILES_DE_VISTA.some(p => p.rol === "superadmin"), "superadministración es la vista propia");
  assert.ok(PERFILES_DE_VISTA.some(p => p.rol === "admin"), "administración del rancho sí se puede ver (hoja 66)");
});

test("la_vista_no_se_guarda_ni_toca_la_base", () => {
  const codigo = fs.readFileSync(new URL("./vista.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codigo, /localStorage|supabase|fetch\(|otorgar|permisos_/);
});
