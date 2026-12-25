// El mismo producto escrito de dos maneras (src/productosDeBodega.js; 25 dic). El libro de Excel escribe «AJO *10», «GUAJILLO» y «FRIJ. PINTO»; el programa y la app,
// «AJO #10», «CHILE GUAJILLO» y «FRIJOL PINTO». En el reporte del año cada uno salía en dos renglones: hasta mayo y desde junio. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { nombresDeProductos, familiasDeProductos, mismoProveedor } from "./productosDeBodega.js";
import { historiaDeLaBodega } from "./historiaBodega.js";
import { reporteDeLaBodega, hojaDeLaBodega } from "./reporteBodega.js";

const CONOCIDOS = ["AJO #10", "AJO #8", "CHILE GUAJILLO", "CHILE GUAJILLO 1ERA", "FRIJOL PINTO", "FRIJOL PINTO 1ERA", "CHILE SECO NORTE", "AJO GRANDE", "JAMAICA", "CHILE BLANCO", "AJO BLANCO"];
test("un_producto_se_llama_igual_venga_del_libro_del_programa_o_de_la_app", () => {
  const n = nombresDeProductos(CONOCIDOS);
  for (const [escrito, es] of [["AJO *10", "AJO #10"], ["AJO*10", "AJO #10"], ["ajo #10", "AJO #10"], ["AJO *10+", "AJO #10+"], ["AJO *5", "AJO #5"], ["GUAJILLO", "CHILE GUAJILLO"], ["Guajillo 1era", "CHILE GUAJILLO 1ERA"], ["FRIJ. PINTO", "FRIJOL PINTO"], ["PINTO", "FRIJOL PINTO"], ["PINTO 1", "FRIJOL PINTO 1ERA"], ["FRIJ PINTO 1RA", "FRIJOL PINTO 1ERA"],
    ["SECO NORTE", "CHILE SECO NORTE"], ["GRANDE", "AJO GRANDE"], ["GUAJILLO3RA", "GUAJILLO 3RA"]]) assert.equal(n(escrito), es, escrito);
  // Lo que no es exactamente otro ya conocido se queda como viene: parecido no es lo mismo.
  for (const x of ["NORTE", "LARGO EXTRA", "JAMAICA", "AJO IMP. 9+", "BLANCO", "MERMA"]) assert.equal(n(x), x, x);
  // El nombre como lo escribe el catálogo, con su acento.
  assert.equal(nombresDeProductos(["Chile Árbol", "Ajo #8"])("ARBOL"), "Chile Árbol"); assert.equal(nombresDeProductos([])("GUAJILLO"), "GUAJILLO");
});
// Para decir cuánto se vendió «de chile» sí basta la familia: LARGO EXTRA y NORTE son chiles aunque su renglón no lo diga.
test("de_que_familia_es_un_producto_que_no_la_dice", () => {
  const f = familiasDeProductos([...CONOCIDOS, "CHILE LARGO LISO"]); for (const [x, es] of [["AJO #8", "Ajo"], ["FRIJ. PINTO", "Frijol"], ["LARGO EXTRA", "Chile"], ["NORTE ALTEÑO", "Chile"], ["GUAJILLO 3RA", "Chile"], ["PINTO", "Frijol"], ["JAMAICA", ""], ["BLANCO", ""], ["1ERA", ""]]) assert.equal(f(x), es, x);
});
test("un_proveedor_escrito_con_k_o_con_c_es_el_mismo_y_uno_con_apellido_distinto_no", () => {
  assert.ok(mismoProveedor("KALABAZAS UNO", "Calabazas uno")); assert.ok(!mismoProveedor("PROVEEDOR UNO", "PROVEEDOR DOS")); assert.ok(!mismoProveedor("PEDRO (AJOS)", "PEDRO (CHILES)"));
});

const quien = { id: "u", nombre: "U", rol: "admin" }, ev = (tipo, fecha, datos) => ({ id: `${tipo}-${fecha}`, tipo, estado: "vigente", cuando: `${fecha}T18:00:00Z`, capturado: `${fecha}T18:00:00Z`, fecha, quien, datos });
const P = (nombre, kilos, importe, mas = {}) => ({ nombre, kilos, importe, merma: 0, ...mas });
const EVS = [ev("bod_mes_excel", "2026-06-01", { mes: "2026-05", hasta: "2026-05-31", dias: [{ dia: 5, fecha: "2026-05-05", ventas: 1000, transferencia: 0 }], productos: [P("GUAJILLO", 10, 100), P("AJO *10", 5, 400), P("JAMAICA", 5, 500)], proveedores: [{ nombre: "KALIDAD UNO", compras: 200, abonos: 50 }] }),
  ev("bod_mes_excel", "2026-07-01", { mes: "2026-06", hasta: "2026-06-30", dias: [{ dia: 5, fecha: "2026-06-05", ventas: 900, transferencia: 0 }], productos: [], proveedores: [{ nombre: "CALIDAD UNO", compras: 300, abonos: 0, saldoFinal: 450 }] }),
  ev("bod_historico", "2026-07-02", { mes: "2026-06", ventas: 900, tickets: 3, rancho: { importe: 0 }, terceros: { importe: 900 }, productos: [P("CHILE GUAJILLO", 20, 300, { origen: "terceros" }), P("AJO #10", 6, 600, { origen: "terceros" })] })];
test("en_el_reporte_del_ano_cada_producto_y_cada_proveedor_sale_en_un_solo_renglon", () => {
  const h = historiaDeLaBodega(EVS, { desde: "2026-01-01", hasta: "2026-12-31", hoy: "2026-12-25" });
  assert.deepEqual(h.productos.map(p => [p.producto, p.kilos, p.importe]), [["AJO #10", 11, 1000], ["JAMAICA", 5, 500], ["CHILE GUAJILLO", 30, 400]]);
  assert.deepEqual(h.productosJuntados, [["AJO *10", "AJO #10"], ["GUAJILLO", "CHILE GUAJILLO"]]); assert.deepEqual(historiaDeLaBodega([ev("bod_historico", "2026-07-02", { mes: "2026-06", ventas: 9, productos: [P("CHILE ALTEÑO", 1, 5), P("ALTEÑO", 1, 4)] })], { desde: "2026-01-01", hasta: "2026-12-31", hoy: "2026-12-25" }).productosJuntados, [["ALTEÑO", "CHILE ALTEÑO"]], "como se escribió, con su ñ");
  assert.deepEqual(h.proveedores.map(p => [p.proveedor, p.compras, p.pagos, p.saldoEnLibro]), [["CALIDAD UNO", 500, 50, 450]], "el nombre del libro más nuevo");
  // Se dice en la hoja, para que nadie busque el renglón que ya no está.
  const hoja = hojaDeLaBodega(reporteDeLaBodega(EVS, { desde: "2026-01-01", hasta: "2026-12-31", hoy: "2026-12-25" })), sec = hoja.secciones.find(x => /^Por producto/.test(x.titulo) && x.notas?.length);
  assert.match(sec.notas.join(" "), /escrito de dos maneras es un solo renglón: AJO \*10 es AJO #10; GUAJILLO es CHILE GUAJILLO\./);
  // De un solo mes no hay nada que juntar, pero se llama igual que en los demás.
  assert.deepEqual(historiaDeLaBodega(EVS, { desde: "2026-05-01", hasta: "2026-05-31", hoy: "2026-12-25" }).productos.map(p => p.producto), ["JAMAICA", "AJO #10", "CHILE GUAJILLO"]);
});
