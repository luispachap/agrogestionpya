// Cómo se vende: producto → calibre → de Agroselectos o no. Datos inventados.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { gruposDeVenta, origenPara, articuloPara, hermanosDe, preciosPorCalibre, grupoDelArticulo, varianteDelArticulo, nombreDeVenta } from "./gruposBodega.js";
import { guardarProducto, catalogoDeBodega, ponerPrecio, preciosDelDia, prepararVenta, ticketDe, ventasDe, existenciasDeBodega, recibirDelRancho, contarExistencia } from "./bodega.js";

const quien = { id: "u", nombre: "Prueba", rol: "bodega" }; let n = 0;
const at = (f = "2026-12-14", h = "15:00") => ({ quien, cuando: `${f}T${h}:00Z`, fecha: f, azar: `0.${String(++n).padStart(6, "0")}` });
function tienda() {
  let evs = []; const mete = (x) => { assert.ok(x.ok, x.dice); evs = [...evs, x.evento]; return x.evento; };
  const alta = (nombre, clase, extra = {}) => mete(guardarProducto({ eventos: evs, nombre, clase, categoria: "Prueba", ...extra, ...at() })).datos.productoId;
  const r8 = alta("BULBO #8", "rancho", { grupo: "BULBO", variante: "#8", enTicket: "BULBO #8" }), c8 = alta("BULBO #8 (comprado)", "terceros", { grupo: "BULBO", variante: "#8", enTicket: "BULBO #8" });
  const r10 = alta("BULBO #10", "rancho", { grupo: "BULBO", variante: "#10" }), c6 = alta("BULBO #6", "terceros", { grupo: "BULBO", variante: "#6" });
  const solo = alta("SEMILLA SUELTA", "terceros");
  return { get evs() { return evs; }, mete, r8, c8, r10, c6, solo };
}

test("varios_articulos_se_venden_como_un_producto_con_sus_calibres_en_orden", () => {
  const t = tienda(), g = gruposDeVenta(catalogoDeBodega(t.evs));
  assert.deepEqual(g.map(x => [x.nombre, x.variantes.map(v => v.variante)]), [["BULBO", ["#6", "#8", "#10"]], ["SEMILLA SUELTA", [""]]]);
  const v8 = g[0].variantes[1];
  assert.equal(v8.rancho.id, t.r8); assert.equal(v8.terceros.id, t.c8);
  assert.equal(grupoDelArticulo(g, t.c8).nombre, "BULBO"); assert.equal(varianteDelArticulo(g[0], t.c8).variante, "#8");
  assert.deepEqual(hermanosDe(catalogoDeBodega(t.evs), t.r8).sort(), [t.r8, t.c8].sort());
  assert.deepEqual(hermanosDe(catalogoDeBodega(t.evs), t.solo), [t.solo]);
});

test("si_es_de_agroselectos_se_pregunta_solo_cuando_el_calibre_existe_de_los_dos_lados", () => {
  const t = tienda(); const g = () => gruposDeVenta(catalogoDeBodega(t.evs))[0], hay = () => existenciasDeBodega(t.evs, "2026-12-14");
  let o = origenPara(g().variantes[1], hay());
  assert.deepEqual([o.sePregunta, o.deRancho], [true, false]); assert.match(o.aviso, /no se ha anotado ni contado/);
  t.mete(recibirDelRancho({ eventos: t.evs, productoId: t.r8, kilos: 50, ...at() }));
  o = origenPara(g().variantes[1], hay());
  assert.deepEqual([o.sePregunta, o.deRancho, o.aviso], [true, true, ""], "con mercancía del rancho anotada nace marcada");
  t.mete(contarExistencia({ eventos: t.evs, productoId: t.r8, kilos: 0, ...at("2026-12-14", "16:00") }));
  o = origenPara(g().variantes[1], hay());
  assert.deepEqual([o.deRancho, o.aviso], [false, "Según las existencias no queda de Agroselectos."], "sin mercancía nace sin marcar, con su advertencia; se puede marcar igual");
  assert.equal(articuloPara(g().variantes[1], true).id, t.r8); assert.equal(articuloPara(g().variantes[1], false).id, t.c8);
  assert.deepEqual([origenPara(g().variantes[2], hay()).sePregunta, origenPara(g().variantes[2], hay()).deRancho], [false, true], "el que sólo hay del rancho no pregunta");
  assert.deepEqual([origenPara(g().variantes[0], hay()).sePregunta, articuloPara(g().variantes[0], true).id], [false, t.c6], "el que sólo hay comprado tampoco, aunque se pida del rancho");
});

test("el_precio_del_dia_es_uno_por_calibre_y_el_ticket_dice_el_nombre_de_siempre", () => {
  const t = tienda();
  t.mete(ponerPrecio({ eventos: t.evs, productoId: t.r8, precio: 90, ...at() }));
  let filas = preciosPorCalibre(preciosDelDia(t.evs, "2026-12-14")), f8 = filas.find(f => f.nombre === "BULBO #8");
  assert.equal(filas.length, 4, "un renglón por calibre, no uno por dueño"); assert.equal(f8.ids.length, 2); assert.equal(f8.precio, 90);
  t.mete(ponerPrecio({ eventos: t.evs, productoId: t.c8, precio: 95, ...at("2026-12-14", "15:30") }));
  assert.equal(preciosPorCalibre(preciosDelDia(t.evs, "2026-12-14")).find(f => f.nombre === "BULBO #8").distintos, true, "si quedaron distintos se dice");
  const v = t.mete(prepararVenta({ eventos: t.evs, renglones: [{ productoId: t.c8, kilos: 2 }], formaPago: "efectivo", ...at("2026-12-14", "17:00") }));
  assert.equal(v.datos.renglones[0].nombre, "BULBO #8 (comprado)"); assert.equal(v.datos.renglones[0].clase, "terceros");
  assert.match(ticketDe(ventasDe(t.evs)[0]), /\nBULBO #8\n/); assert.doesNotMatch(ticketDe(ventasDe(t.evs)[0]), /comprado/);
  assert.equal(nombreDeVenta(catalogoDeBodega(t.evs).find(p => p.id === t.c8)), "BULBO #8");
});

test("activar_o_cambiar_un_producto_no_le_quita_su_grupo_y_un_calibre_sin_producto_no_se_guarda", () => {
  const t = tienda(), p = catalogoDeBodega(t.evs).find(x => x.id === t.r8);
  t.mete(guardarProducto({ eventos: t.evs, productoId: p.id, nombre: p.nombre, categoria: "Otra", clase: p.clase, ...at() }));
  const d = catalogoDeBodega(t.evs).find(x => x.id === t.r8);
  assert.deepEqual([d.grupo, d.variante, d.enTicket, d.categoria], ["BULBO", "#8", "BULBO #8", "Otra"]);
  assert.equal(guardarProducto({ eventos: t.evs, nombre: "COSA", clase: "terceros", variante: "#3", ...at() }).ok, false);
});

test("juntar_para_vender_no_toca_ninguna_cuenta", () => {
  const codigo = fs.readFileSync(new URL("./gruposBodega.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codigo, /import |nuevoEvento|sumarDinero|fetch\(/);
});
