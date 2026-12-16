import { test } from "node:test";
import assert from "node:assert/strict";
import { puertaDe, abreEn } from "./puerta.js";

test("pos_punto_agroselectos_abre_el_punto_de_venta_y_las_otras_direcciones_no", () => {
  assert.equal(puertaDe("pos.agroselectos.com"), "pos");
  assert.equal(puertaDe("POS.agroselectos.com"), "pos");
  assert.equal(puertaDe("app.agroselectos.com"), null);
  assert.equal(puertaDe("agrogestion-operacion.vercel.app"), null);
  assert.equal(puertaDe("localhost"), null);
  assert.equal(puertaDe(undefined), null);
});

test("la_puerta_del_punto_de_venta_no_da_permiso_a_quien_no_lo_tiene", () => {
  assert.equal(abreEn("pos", ["pos"]), "pos");
  assert.equal(abreEn("pos", ["checador", "tareas"]), null);
  assert.equal(abreEn(null, ["pos"]), null);
});
