import { test } from "node:test";
import assert from "node:assert/strict";
import { propuestaDeLugar, cultivoDelCatalogo, acomodoDeLaRaya, cultivoDelCiclo, cultivosPosibles, ciclosQueFaltan, fueraDelCalendario } from "./acomodoRaya.js";

// Nombres inventados; la forma es la del rancho (parcelas «Rancho 4», «El 53», «Don José 3», «Carretera 1/2»).
const parcelas = [["p4", "Rancho 4"], ["p53", "El 53"], ["pd3", "Don José 3"], ["pc1", "Carretera 1"], ["pc2", "Carretera 2"], ["pn1", "Naranjo 1"]].map(([id, nombre]) => ({ id, nombre, ranchoId: "r" }));

test("cada_lugar_de_la_raya_se_propone_en_su_parcela_aunque_venga_mal_escrito_o_sin_numero", () => {
  const p = (c) => propuestaDeLugar(c, { parcelas });
  assert.deepEqual(["RA4", "RA53", "DEJ3", "NA1", "CARRETERA", "XYZ"].map(p), ["p4", "p53", "pd3", "pn1", "grupo:pc1,pc2", ""]);
});

test("un_cultivo_con_dos_parecidos_en_el_catalogo_no_se_escoge_y_el_jitomate_es_tomate_rojo", () => {
  const cs = [{ id: "a", nombre: "Chile mirasol" }, { id: "b", nombre: "Chile de árbol" }, { id: "c", nombre: "Tomate rojo" }, { id: "d", nombre: "Maíz amarillo" }];
  assert.deepEqual(["Chile", "Jitomate", "Maíz amarillo"].map(n => cultivoDelCatalogo(n, cs)?.id ?? null), [null, "c", "d"]);
});

test("meter_todo_no_liga_a_dos_nombres_con_la_misma_persona_ni_da_de_baja_a_quien_salio_en_las_ultimas_semanas", () => {
  const pago = (nombre, desde) => ({ clase: "raya_pago", contraparte: nombre, monto: 100, fecha: desde, semana: { desde, hasta: desde } });
  const historico = [pago("RAFAEL UNO", "2026-01-05"), pago("RAFAEL DOS", "2026-01-05"), pago("PERSONA VIEJA", "2026-01-05"), pago("PERSONA NUEVA", "2026-06-01")];
  let n = 0;
  const a = acomodoDeLaRaya({ historico, trabajadores: [{ id: "t1", nombre: "Rafael" }], quien: { id: "u", nombre: "x", rol: "admin" }, fecha: "2026-06-10", cuando: "2026-06-10T12:00:00Z", unico: () => `x${n++}` });
  assert.deepEqual(a.trabajadores.map(t => [t.nombre, t.activo]), [["Persona Vieja", false]]);
  assert.equal(a.noSe.personas.length, 3, "los dos Rafael y la persona de las últimas semanas se quedan por decir");
});

test("lo_de_la_raya_sale_en_las_ultimas_actividades_un_renglon_por_dia_lugar_y_actividad", async () => {
  const { ultimasActividades } = await import("./acomodoRaya.js");
  const raya = (p, monto, tipo = "A16") => ({ id: `raya:${p}:${monto}`, fecha: "2026-11-14", parcelaId: "p4", tipo, costoTotal: monto, _deRaya: { cuenta: p === "c" ? { personas: 10 } : undefined } });
  const u = ultimasActividades([raya("a", 350), raya("b", 350), raya("c", 3500), { id: "x", fecha: "2026-10-01", parcelaId: "p1", tipo: "Riego", costoTotal: 100 }], { catalogo: new Map([["A16", { significado: "REGAR" }]]) });
  assert.deepEqual(u.map(x => [x.fecha, x.tipo, x.costoTotal, x.personas, x.deRaya]), [["2026-11-14", "Regar", 4200, 12, true], ["2026-10-01", "Riego", 100, 0, false]]);
});

// 25 dic: «Actividades y préstamos» decía «sin actividades registradas» con toda la raya y la tabla del día adentro. Ahora sale todo, con quiénes.
test("las_ultimas_actividades_dicen_quienes_fueron_y_cada_uno_una_vez", async () => {
  const { ultimasActividades } = await import("./acomodoRaya.js"), de = (id, trabajadorNombre, tipo = "Riego", mas = {}) => ({ id, fecha: "2026-12-23", parcelaId: "p1", tipo, costoTotal: 100, trabajadorNombre, ...mas });
  const todo = [de("a", "Ana"), de("b", "Beto"), de("c", "Ana"), de("d", "CUADRILLA INVENTADA", "Siembra", { _deRaya: { cuenta: { personas: 10 } } }), de("e", "", "Poda"), { ...de("f", "Carla", "Fumigación"), estado: "rechazado" }];
  const u = ultimasActividades(todo, { quien: (a) => a.trabajadorNombre });
  assert.deepEqual(u.map(x => [x.tipo, x.quienes, x.personas]), [["Riego", ["Ana", "Beto"], 2], ["Siembra", ["CUADRILLA INVENTADA"], 10], ["Poda", [], 0]], "lo rechazado no se hizo");
  assert.equal(ultimasActividades(todo)[0].quienes, undefined, "sin decirle cómo se llama cada quien, como siempre");
});

test("el_chile_a_secas_de_la_raya_es_el_que_salio_por_la_bascula_de_esa_parcela_y_si_no_se_pregunta", () => {
  const cultivos = [{ id: "m", nombre: "Chile mirasol" }, { id: "a", nombre: "Chile de árbol" }, { id: "f", nombre: "Frijol" }], c = { cultivo: "Chile", parcelaId: "p4", lugar: "RA4", desde: "2026-01-23", hasta: "2026-11-07" };
  const sale = (parcelaId, cultivo, fecha = "2026-12-02") => ({ parcelaId, cultivo, fecha });
  assert.equal(cultivoDelCiclo(c, { cultivos, salidas: [sale("p4", "Chile mirasol")] })?.id, "m"); assert.equal(cultivoDelCiclo(c, { cultivos, salidas: [] }), null, "no se escoge");
  assert.equal(cultivoDelCiclo(c, { cultivos, salidas: [sale("p53", "Chile mirasol"), sale("p4", "Chile mirasol", "2025-11-01")] }), null, "lo de otra parcela o de otro año no lo dice");
  assert.equal(cultivoDelCiclo(c, { cultivos, salidas: [sale("p4", "Chile mirasol"), sale("p4", "Chile de árbol")] }), null, "salieron los dos: se pregunta");
  assert.equal(cultivoDelCiclo({ ...c, cultivo: "Frijol" }, { cultivos })?.id, "f"); assert.deepEqual(cultivosPosibles("Chile", cultivos).map(x => x.id), ["m", "a"]); assert.deepEqual(cultivosPosibles("", cultivos), []);
});

// 24 dic: la misma bodega tenía cuatro nombres según la pantalla. El de lo «general» de la raya (veladores, pastura) no es la bodega: se queda como «General».
test("la_bodega_se_llama_igual_en_todas_las_pantallas_y_lo_general_de_la_raya_no_es_la_bodega", async () => {
  const { trabajoPorDia, lugarDeActividad } = await import("./acomodoRaya.js"), { readdirSync, readFileSync } = await import("node:fs");
  const de = (mas) => lugarDeActividad(trabajoPorDia([{ id: "a", fecha: "2026-10-01", tipo: "Reparar", costoTotal: 10, esBodega: true, ...mas }])[0], () => "");
  assert.equal(de({ cultivoBodega: "__general__", _deRaya: { ref: "x" } }), "General"); assert.equal(de({ cultivoBodega: "__general__" }), "Bodega (general)"); assert.equal(de({ cultivoBodega: "__general__", _deRaya: { lugar: "BOD", general: { que: "bodega" } } }), "Bodega (general)", "la raya que dice que fue en la bodega (25 dic)"); assert.equal(de({ cultivoBodega: "Ajo" }), "Bodega · Ajo"); assert.equal(lugarDeActividad({ esBodega: false }), "Sin parcela");
  const todos = ["src", "src/pantallas", "src/partes"].flatMap(d => readdirSync(d).filter(f => /\.jsx?$/.test(f) && !/\.test\./.test(f)).map(f => `${d}/${f}`));
  const otros = todos.filter(f => f !== "src/cuadrillas.js" && /"Bodega \(general\)"|`Bodega · \$\{/.test(readFileSync(f, "utf8"))); assert.deepEqual(otros, [], "el nombre de la bodega lo dice nombreDeBodega");
});

test("en_movimientos_lo_de_un_destajo_dice_cuantas_piezas_y_no_cuantas_personas", async () => {
  const { trabajoPorDia } = await import("./acomodoRaya.js"), nota = (cuenta) => trabajoPorDia([{ id: "a", fecha: "2026-10-01", tipo: "Corte", costoTotal: 10, trabajadorNombre: "Persona Uno", _deRaya: { cuenta } }])[0].personas[0].nota;
  assert.equal(nota({ personas: 17, precio: 350 }), "17 personas"); assert.equal(nota({ piezas: [{ n: 300, precio: 12 }] }), "300 a $12"); assert.equal(nota({ piezas: [{ n: 49, precio: 40 }, { n: 12, precio: 12.5 }] }), "49 a $40 y 12 a $12.50"); assert.equal(nota({ personas: 1, precio: 783.33 }), "");
});

// 24 dic: el chile de cuatro parcelas estaba en la raya, en la báscula y en Finanzas, y el Calendario no decía que ahí hubo chile. Sólo se ofrecía dentro de «De la raya al costo».
test("el_calendario_ofrece_los_cultivos_que_trae_la_raya_y_ahi_no_estan", () => {
  const cultivos = [{ id: "m", nombre: "Chile mirasol", duracionDias: 150 }, { id: "a", nombre: "Chile de árbol" }, { id: "f", nombre: "Frijol" }], c = (parcelaId, cultivo, desde, hasta, x = {}) => ({ parcelaId, lugar: "RA", cultivo, desde, hasta, dias: 20, ...x });
  const ciclos = [c("p4", "Chile", "2026-01-23", "2026-08-07", { siembra: true }), c("p4", "Chile", "2026-10-09", "2026-11-07", { cosecho: true }), c("p53", "Frijol", "2026-05-02", "2026-08-01"), c(null, "Chile", "2026-03-05", "2026-07-27"), c("pn1", "Chile", "2026-04-06", "2026-04-20")];
  const con = { cultivos, salidas: [{ parcelaId: "p4", cultivo: "Chile mirasol", fecha: "2026-10-30" }], fecha: "2026-12-24", quien: { id: "l", nombre: "L", rol: "admin" } }, r = ciclosQueFaltan(ciclos, { ...con, siembras: [] });
  assert.deepEqual(r.faltan.map(s => [s.parcelaId, s.cultivoNombre, s.fechaSiembra, s.fechaCosechaReal, s.estado]), [["p4", "Chile mirasol", "2026-01-23", "2026-11-07", "cosechada"], ["p53", "Frijol", "2026-05-02", "2026-08-01", "cosechada"]], "el mismo chile, partido en dos por la raya, es uno; el que no tiene parcela no se ofrece");
  assert.deepEqual(r.noSe, ["Chile en RA"], "de cuál chile fue, lo dice una persona");
  assert.deepEqual(ciclosQueFaltan(ciclos, { ...con, siembras: r.faltan }).faltan, [], "ya puestos, no se vuelven a ofrecer");
  assert.equal(ciclosQueFaltan(ciclos, { ...con, siembras: r.faltan.map(s => ({ ...s, estado: "cancelada" })) }).faltan.length, 2); assert.deepEqual(ciclosQueFaltan(undefined, { ...con, siembras: [] }), { faltan: [], noSe: [] });
});

// 25 dic: en «Variedades» no salía el chile, lo más grande del año, porque nadie lo ha puesto en el Calendario; y la pantalla no lo decía.
test("variedades_dice_que_cultivos_de_la_raya_no_salen_porque_no_estan_en_el_calendario", () => {
  const c = (parcelaId, cultivo, desde, hasta) => ({ parcelaId, lugar: "RA", cultivo, desde, hasta, dias: 20, siembra: true });
  const data = { cultivos: [{ id: "m", nombre: "Chile mirasol" }, { id: "f", nombre: "Frijol" }], parcelas: [{ id: "p4", nombre: "Rancho 4" }, { id: "p53", nombre: "El 53" }], siembras: [], eventos: [], costoRaya: { ciclos: [c("p4", "Chile mirasol", "2026-01-23", "2026-08-07"), c("p53", "Chile mirasol", "2026-01-19", "2026-09-01"), c("p53", "Frijol", "2025-05-02", "2025-08-01")] } };
  assert.deepEqual(fueraDelCalendario(data, "2026-12-25").sort((a, b) => a.cultivo.localeCompare(b.cultivo)).map(x => [x.cultivo, [...x.parcelas].sort()]), [["Chile mirasol", ["El 53", "Rancho 4"]], ["Frijol", ["El 53"]]]);
  const puestas = ciclosQueFaltan(data.costoRaya.ciclos, { cultivos: data.cultivos, fecha: "2026-12-25" }).faltan;
  assert.deepEqual(fueraDelCalendario({ ...data, siembras: puestas }, "2026-12-25"), [], "ya puestas, no falta decir nada"); assert.deepEqual(fueraDelCalendario({}, "2026-12-25"), []);
});
