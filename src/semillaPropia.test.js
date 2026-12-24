// LA SEMILLA QUE SE APARTA DE LA COSECHA (src/semillaPropia.js): sale de lo disponible y entra al almacén. Es un solo hecho: se quita de los dos
// lados. Todo es inventado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { apartarSemilla, quitarSemilla } from "./semillaPropia.js";
import { normalizeData } from "./normalizar.js";
import { inventarioDeCosecha } from "./ciclos.js";
import { unirCosecha } from "./calculos.js";
import { movimientoDeSiempre } from "./movimientos.js";

const QUIEN = { id: "u1", nombre: "Administración", rol: "admin" }, HOY = "2026-06-20", CUANDO = "2026-06-20T17:00:00.000Z"; let k = 0; const azar = () => (++k) / 1e5;
const BASE = () => ({ parcelas: [{ id: "p1", nombre: "PARCELA UNO", hectareas: 5 }], inventario: [], eventos: [], cosechas: [{ id: "cos-p1", parcelaId: "p1", cultivo: "Ajo", unidad: "kg", registros: [{ id: "r1", fecha: "2026-06-10", cantidad: 1000 }], ajustes: [], usosSemilla: [] }] });
const aplica = (d, ops) => { for (const { tipo, sec, item } of ops) d[sec] = tipo === "add" ? [...(d[sec] || []), item] : (d[sec] || []).map(x => (x.id === item.id ? item : x)); return d; };
const ve = (d) => normalizeData(structuredClone(d)), articulo = (d) => ve(d).inventario.find(a => a.cat === "semilla"), libre = (d) => inventarioDeCosecha({ cosecha: d.cosechas[0], parcelaId: "p1" }).disponible;
const aparta = (d, cuanto, mas = {}) => { const r = apartarSemilla({ cosecha: d.cosechas[0], cuanto, costoUnit: 12.5, nota: "", ...mas }, ve(d), { quien: QUIEN, cuando: CUANDO, hoy: HOY, azar }); assert.ok(r.ok, r.dice); return aplica(d, r.ops); };
const firma = { quien: "Administración", cuando: CUANDO, motivo: "se apartó de más", por: QUIEN };

test("la_semilla_apartada_sale_de_la_cosecha_y_entra_al_almacen_a_lo_que_costo_producirla", () => {
  const d = aparta(BASE(), 200); assert.equal(libre(d), 800);
  const a = articulo(d); assert.equal(a.nombre, "Semilla de Ajo"); assert.equal(a.existencia, 200); assert.equal(a.costo_unit, 12.5); assert.equal(a.unidad, "kg");
  aparta(d, 100, { costoUnit: 15.5 }); assert.equal(ve(d).inventario.length, 1, "el mismo artículo"); assert.equal(articulo(d).existencia, 300); assert.equal(articulo(d).costo_unit, 13.5, "lo segundo entra a lo suyo, y el promedio lo dice"); assert.equal(libre(d), 700);
});
test("quitar_un_apartado_de_semilla_tambien_lo_saca_del_almacen", () => {
  // Antes regresaba a lo disponible y el almacén lo seguía contando: los mismos kilos estaban en los dos lados.
  const d = aparta(aparta(BASE(), 200), 100), r = quitarSemilla(d.cosechas[0], d.cosechas[0].usosSemilla[0].id, ve(d), firma); assert.ok(r.ok, r.dice); assert.equal(r.dice, ""); aplica(d, r.ops);
  assert.equal(libre(d), 900); assert.equal(articulo(d).existencia, 100); assert.equal(d.cosechas[0].usosSemilla.length, 2, "queda a la vista, cancelado, con quién y por qué");
  assert.deepEqual(d.cosechas[0].usosSemilla[0].cancelado, { motivo: "se apartó de más", por: "Administración", cuando: CUANDO });
  assert.equal(quitarSemilla(d.cosechas[0], d.cosechas[0].usosSemilla[0].id, ve(d), firma).ok, false, "dos veces no");
});
test("lo_que_ya_se_uso_de_esa_semilla_no_se_puede_regresar_a_la_cosecha", () => {
  const d = aparta(BASE(), 200); d.eventos.push(movimientoDeSiempre({ articulo: articulo(d), delta: -150, movimiento: { parcelaId: "p1" }, quien: QUIEN, cuando: CUANDO, fecha: HOY, azar: 0.77 })); assert.equal(articulo(d).existencia, 50);
  const r = quitarSemilla(d.cosechas[0], d.cosechas[0].usosSemilla[0].id, ve(d), firma); assert.equal(r.ok, false); assert.match(r.dice, /quedan 50 kg/);
});
test("el_apartado_de_antes_que_no_dice_su_movimiento_se_quita_de_la_cosecha_y_avisa_del_almacen", () => {
  const d = BASE(); d.cosechas[0].usosSemilla = [{ id: "us1", fecha: "2026-06-12", cantidad: 80, nota: "Apartado para siembra" }]; d.inventario = [{ id: "i1", nombre: "Semilla de Ajo", cat: "semilla", unidad: "kg", existencia: 80, costo_unit: 10, origenCosecha: "p1" }];
  const r = quitarSemilla(d.cosechas[0], "us1", ve(d), firma); assert.ok(r.ok); assert.match(r.dice, /El almacén sigue contando 80 kg de Semilla de Ajo/); aplica(d, r.ops); assert.equal(libre(d), 1000);
});
test("lo_quitado_en_un_telefono_no_revive_con_la_copia_vieja_de_otro", () => {
  const d = aparta(BASE(), 200), vieja = structuredClone(d.cosechas[0]); aplica(d, quitarSemilla(d.cosechas[0], d.cosechas[0].usosSemilla[0].id, ve(d), firma).ops);
  for (const junta of [unirCosecha(vieja, d.cosechas[0]), unirCosecha(d.cosechas[0], vieja)]) assert.equal(inventarioDeCosecha({ cosecha: junta, parcelaId: "p1" }).disponible, 1000);
});
test("no_se_aparta_mas_de_lo_que_hay_ni_sin_decir_cuanto", () => {
  const d = BASE(), a = (cuanto) => apartarSemilla({ cosecha: d.cosechas[0], cuanto, costoUnit: 1, disponible: 1000 }, ve(d), { quien: QUIEN, cuando: CUANDO, hoy: HOY, azar }); assert.match(a(0).dice, /cuánta/); assert.match(a(1200).dice, /Sólo hay 1,000 kg/); assert.equal(apartarSemilla({ cosecha: null, cuanto: 5 }, ve(d), { quien: QUIEN, cuando: CUANDO, hoy: HOY }).ok, false);
});
