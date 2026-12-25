// Un ciclo dicho por su nombre: «el ajo 2025-2026», «el chile 2026», «este ciclo» (src/deQueSePregunta.js; 25 dic). Datos inventados.
// «¿Cuánto gastamos en el ajo 2025-2026?» contestaba lo de enero a diciembre de 2025: unos pesos de todo lo que costó. Y «¿…en el ajo 2026-2027?», los dos ciclos juntos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entenderPregunta, contestar } from "./consultas.js";

const HOY = "2026-12-25", ROL = ["chat", "eldia", "operacion", "panel-parcelas", "calendario", "aplicaciones", "nomina", "contabilidad", "reportes", "rendimiento-parcelas", "salidas"];
const parcelas = [["p1", "Don José 1", 8], ["p2", "Rancho 4", 6.7], ["p3", "El 51", 3]].map(([id, nombre, hectareas]) => ({ id, nombre, hectareas }));
const s = (id, parcelaId, cultivoNombre, fechaSiembra, fin, estado = "cosechada") => ({ id, parcelaId, cultivoNombre, fechaSiembra, estado, ...(estado === "cosechada" ? { fechaCosechaReal: fin } : { fechaCosechaEstimada: fin }) });
const siembras = [s("s1", "p1", "Ajo", "2025-09-10", "2026-05-20"), s("s2", "p2", "Ajo", "2026-08-28", "2027-05-31", "activa"), s("s3", "p3", "Chile", "2025-03-10", "2026-01-20"), s("s4", "p3", "Chile", "2026-03-10", "2026-11-30")];
let n = 0; const t = (fecha, tipo, parcelaId, costoMO) => ({ id: `a${++n}`, fecha, tipo, parcelaId, trabajadorId: `t${n}`, costoMO, costoTotal: costoMO });
const actividadesContables = [t("2025-10-05", "Deshierbe", "p1", 1000), t("2026-02-10", "Deshierbe", "p1", 2000), t("2026-05-10", "Corte", "p1", 4000), t("2026-08-28", "Siembra", "p2", 3000), t("2026-12-08", "Deshierbe", "p2", 500),
  t("2026-01-08", "Corte", "p3", 700), t("2026-06-10", "Deshierbe", "p3", 900), t("2026-10-10", "Corte", "p3", 1100)];
const egresos = [{ id: "e1", fecha: "2026-03-01", monto: 250, categoria: "costales", concepto: "Costales", cultivo: "Ajo", parcelaId: "p1" }], ingresos = [{ id: "i1", fecha: "2026-10-15", monto: 5000, concepto: "Venta de chile", cultivo: "Chile", parcelaId: "p3", cliente: "Comprador Uno" }, { id: "i2", fecha: "2026-01-10", monto: 800, concepto: "Venta de chile", cultivo: "Chile", parcelaId: "p3", cliente: "Comprador Dos" }];
const data = { parcelas, siembras, actividadesContables, egresos, ingresos, eventos: [], cultivos: [{ id: "c1", nombre: "Ajo" }, { id: "c2", nombre: "Chile" }] };
const de = (f, mas = {}, hoy = HOY) => contestar(entenderPregunta(f), { data: { ...data, ...mas }, hoy, pantallasDelRol: ROL, costoDe: () => ({ renglones: [], rancho: 0 }) }).texto;
const VIEJO = "Ajo 2025-2026 (del 5 oct 2025 al 10 may 2026): $7,250 de costo directo.", NUEVO = "Ajo 2026-2027 (del 28 ago al 8 dic 2026): $3,500 de costo directo.";

test("el_ajo_2025_2026_es_ese_ciclo_entero_y_no_lo_del_ano_2025", () => {
  for (const f of ["¿Cuánto gastamos en el ajo 2025-2026?", "¿Cuánto costó el ajo 2025-2026?", "cuánto llevamos gastado en el ajo 25-26", "¿Cuánto gastamos en el ajo 2025/2026?", "¿Cuánto gastamos en el ajo 2025 a 2026?", "¿Cuánto gastamos en ajos 2025 - 2026?", "¿Cuánto costó el ciclo 2025-2026 de ajo?"]) {
    const r = de(f); assert.equal(r.split("\n")[0], VIEJO, f); assert.doesNotMatch(r, /2026-2027|En todo 2025|lo que va/, f);
  }
  const r = de("¿Cuánto llevamos gastado en el ajo 2026-2027?"); assert.equal(r.split("\n")[0], NUEVO); assert.doesNotMatch(r, /2025-2026|lo que va/);
});
test("el_chile_2026_es_el_ciclo_que_asi_se_llama_y_el_chile_en_2026_es_el_ano", () => {
  assert.equal(de("¿Cuánto llevamos gastado en el chile 2026?").split("\n")[0], "Chile 2026 (del 10 jun al 15 oct 2026): $2,000 de costo directo."); assert.equal(de("¿Cuánto llevamos gastado en el chile en 2026?").split("\n")[0], "En lo que va de 2026, en Chile van $2,700 de costo directo.");
  assert.equal(de("¿Cuánto vendimos de chile 2026?").split("\n")[0], "Chile 2026: $5,000 vendidos."); assert.equal(de("¿Cuánto vendimos de chile este año?").split("\n")[0], "En lo que va de 2026, en Chile van $5,800 de ventas.");
  assert.equal(de("¿Cuánto ganamos con el chile 2026?").split("\n").slice(0, 4).join("|"), "Chile 2026:|· Se vendió $5,000|· Costó $2,000|A favor: $3,000"); assert.match(de("¿A quién le vendimos el chile 2026?"), /A quién: Comprador Uno \$5,000\./);
  // El ajo lleva dos años en su nombre: «ajo 2026» puede ser cualquiera de los dos, y se dicen aparte, nunca juntos.
  const r = de("¿Cuánto llevamos gastado en el ajo 2026?"); assert.ok(r.includes(NUEVO) && r.includes(VIEJO) && !/10,750|lo que va/.test(r), r);
});
test("este_ciclo_y_el_ciclo_pasado_de_un_cultivo_de_una_parcela_y_de_todo_el_rancho", () => {
  for (const f of ["¿Cuánto llevamos gastado en el ajo este ciclo?", "¿Cuánto va gastado del ajo en el ciclo actual?", "¿Cuánto llevamos gastado en ajo esta temporada?"]) { const r = de(f); assert.equal(r.split("\n")[0], NUEVO, f); assert.doesNotMatch(r, /2025-2026/, f); }
  for (const f of ["¿Cuánto gastamos en el ciclo pasado de ajo?", "¿Cuánto costó el ajo la temporada pasada?", "¿Cuánto costó el ajo el ciclo anterior?"]) { const r = de(f); assert.equal(r.split("\n")[0], VIEJO, f); assert.doesNotMatch(r, /2026-2027/, f); }
  assert.equal(de("¿Cuánto llevamos gastado en Rancho 4 este ciclo?").split("\n")[0], NUEVO.replace("2026-2027", "2026-2027 en Rancho 4"));
  const r = de("¿Cuánto llevamos gastado este ciclo?"); assert.match(r, /^Los ciclos en proceso, costo directo:\n· Ajo 2026-2027: \$3,500\n/); assert.doesNotMatch(r, /2025-2026|diciembre/);
  // Dos en proceso: de más a menos y con su total; y de un trabajo, lo suyo en los dos.
  const dos = { siembras: [...siembras, s("s5", "p1", "Frijol", "2026-07-01", "2027-01-31", "activa")], actividadesContables: [...actividadesContables, t("2026-07-05", "Siembra", "p1", 4000), t("2026-09-02", "Deshierbe", "p1", 1500)], cultivos: [...data.cultivos, { id: "c3", nombre: "Frijol" }] };
  assert.match(de("¿Cuánto llevamos gastado este ciclo?", dos), /^Los ciclos en proceso, costo directo:\n· Frijol 2026: \$5,500\n· Ajo 2026-2027: \$3,500\nEn total, \$9,000\.\n/); assert.equal(de("¿Cuánto llevamos de deshierbe este ciclo?", dos), "En los ciclos en proceso, de «deshierbe»:\n· Trabajos de «deshierbe»: $2,000 en 2 registros\nLos ciclos en proceso llevan $9,000 de costo directo.");
  assert.match(de("¿Cómo vamos este ciclo?", dos), /^Frijol 2026: lleva \$5,500 de costo directo y no tiene ventas a su nombre\.\nAjo 2026-2027: lleva \$3,500/); assert.match(de("¿Cómo vamos con el chile esta temporada?"), /^Chile 2026:\n· Se vendió \$5,000/);
});
// El 5 de enero «este año» son cinco días: se dice que no hay nada y cuánto lleva su ciclo.
test("de_unas_fechas_sin_nada_se_dice_ademas_cuanto_lleva_su_ciclo", () => {
  assert.equal(de("¿Cuánto llevamos gastado en el ajo este año?", {}, "2027-01-05"), "No hay ningún costo registrado en lo que va de 2027 en Ajo.\nSu ciclo, Ajo 2026-2027 (del 28 ago al 8 dic 2026), lleva $3,500 de costo directo."); assert.equal(de("¿Cuánto gastamos en el ajo ayer?").split("\n").length, 1, "de un día no hace falta");
});
test("un_ciclo_que_no_hay_se_dice_y_se_dicen_los_que_hay", () => {
  assert.equal(de("¿Cuánto gastamos en el ajo 2023-2024?"), "No hay nada registrado de Ajo 2023-2024. De ajo hay: Ajo 2026-2027 y Ajo 2025-2026."); assert.equal(de("¿Cuánto vendimos del chile 2024?"), "No hay nada registrado de Chile 2024. De chile hay: Chile 2026 y Chile 2025.");
});
test("lo_demas_que_se_pregunta_de_un_ciclo_tambien_es_solo_de_ese_ciclo", () => {
  assert.equal(de("¿En qué parcela se ha gastado más en el ajo 2026-2027?"), "En Ajo 2026-2027, lo que costó cada parcela, de más a menos:\n· Rancho 4: $3,500\nEn total, $3,500 de costo directo.");
  assert.equal(de("¿Cuánto llevamos de deshierbe en el ajo 2026-2027?"), `En Ajo 2026-2027, de «deshierbe»:\n· Trabajos de «deshierbe»: $500 en 1 registro\n${NUEVO}`); assert.match(de("¿Cuánto gastamos en costales en el ajo 2025-2026?"), /^En Ajo 2025-2026, de «costales»:\n· Gastos que dicen «costales»: \$250 en 1 gasto\n/); assert.match(de("¿Cuánto gastamos en costales en el ajo 2026-2027?"), /^En Ajo 2026-2027 no hay ningún trabajo ni gasto que diga «costales»\./);
  assert.match(de("¿Cuánto costó por hectárea el ajo 2026-2027?"), /^Ajo 2026-2027: \$3,500 en 6\.7 ha = \$522 por hectárea\nEs el costo directo/); assert.match(de("¿Cuánto costó por hectárea el ajo 2025-2026?"), /^Ajo 2025-2026: \$7,250 en 8 ha = \$906 por hectárea\nEs el costo directo/);
  // Con sus fechas, las de ese ciclo en esas fechas.
  assert.equal(de("¿Cuánto gastamos en el ajo 2026-2027 en agosto?").split("\n")[0], "En agosto de 2026, en Ajo 2026-2027 fueron $3,000 de costo directo.");
  assert.equal(de("¿Cuándo se deshierbó el ajo 2025-2026?"), "Deshierbe de Ajo 2025-2026, la última vez en cada lugar:\n· Don José 1: el martes 10 de febrero (hace 318 días)"); assert.equal(de("¿Cuándo se sembró el ajo 2025-2026?"), "Ajo 2025-2026, en Don José 1: el 10 sep 2025 (hace 471 días)."); assert.match(de("¿Dónde hay ajo 2026-2027?"), /^Ajo 2026-2027: 1 parcela, 6\.7 ha\. Rancho 4 \(6\.7 ha\)\.$/);
});
// «¿Cuánto costó el corte del chile?», sin decir de cuándo: ciclo por ciclo, como lo demás. (Daba el año, con los dos ciclos juntos.)
test("un_trabajo_de_un_cultivo_sin_decir_fechas_se_dice_ciclo_por_ciclo", () => {
  assert.equal(de("¿Cuánto costó el corte del chile?"), "En Chile 2026, de «corte»:\n· Trabajos de «corte»: $1,100 en 1 registro\nChile 2026 (del 10 jun al 15 oct 2026): $2,000 de costo directo.\nEn Chile 2025: $700.");
  assert.match(de("¿Cuánto llevamos de deshierbe en el ajo?"), /^En Ajo 2026-2027, de «deshierbe»:\n· Trabajos de «deshierbe»: \$500 en 1 registro\n[^\n]+\nEn Ajo 2025-2026: \$3,000\.$/); assert.match(de("¿Cuánto gastamos en costales en el ajo?"), /^En Ajo 2025-2026, de «costales»:\n· Gastos que dicen «costales»: \$250 en 1 gasto\n/);
  assert.match(de("¿Cuánto costó el corte del chile en enero?"), /^En enero de 2026, en Chile, de «corte»:/, "con sus fechas, lo de esas fechas");
});
// «¿Cuánto costó contra el ciclo pasado?» pregunta por los dos; daba sólo el pasado.
test("comparar_un_ciclo_con_el_pasado_dice_los_dos", () => {
  for (const f of ["¿Cuánto costó el ajo contra el ciclo pasado?", "¿Cuánto llevamos gastado en el ajo comparado con el ciclo anterior?"]) { const r = de(f); assert.ok(r.startsWith(NUEVO) && r.includes(VIEJO), f + r); }
  const r = de("Compárame el ajo de este ciclo contra el pasado"); assert.match(r, /^Ajo 2026-2027: lleva \$3,500 de costo directo/); assert.match(r, /\nAjo 2025-2026: lleva \$7,250 de costo directo/); assert.doesNotMatch(r, /Chile/);
});
// «¿Cuántas hectáreas hubo el año pasado?» contestaba las de ahorita.
test("lo_que_hubo_sembrado_antes_es_lo_de_ese_ciclo_y_no_lo_de_ahorita", () => {
  for (const f of ["¿Cuántas hectáreas de ajo hubo el año pasado?", "¿Cuántas hectáreas de ajo tuvimos en 2025?", "¿Dónde estaba el ajo el ciclo pasado?", "¿En qué parcelas estuvo el ajo 2025-2026?", "¿Dónde se sembró el ajo 2025-2026?", "¿En qué parcelas se plantó el ajo 2025-2026?"]) assert.equal(de(f), /20(25|pasado)\b(?!-)|pasado\?$/.test(f) && !/ciclo/.test(f) ? "Ajo 2025-2026: 1 parcela, 8 ha. Don José 1 (8 ha).\nLos registros empiezan el 5 oct 2025: de antes puede faltar." : "Ajo 2025-2026: 1 parcela, 8 ha. Don José 1 (8 ha).", f);
  assert.equal(de("¿Dónde estaba el chile el año pasado?").split("\n")[0], "Chile 2025: 1 parcela, 3 ha. El 51 (3 ha)."); assert.equal(de("¿Qué hubo sembrado el año pasado?"), "En 2025:\n· Ajo 2025-2026: 1 parcela, 8 ha. Don José 1 (8 ha).\n· Chile 2025: 1 parcela, 3 ha. El 51 (3 ha).\nLos registros empiezan el 5 oct 2025: de antes puede faltar.");
  assert.equal(de("¿Qué hubo en El 51 el año pasado?").split("\n")[0], "Chile 2025: El 51 (3 ha)."); assert.match(de("¿Cuántas hectáreas de ajo hubo en 2023?"), /^No hay nada registrado de ajo en 2023\./); assert.match(de("¿Cuántas hectáreas de ajo hay este año?"), /^Ajo 2026-2027: 1 parcela, 6\.7 ha/);
  // Empezando 2027, «el año pasado» del ajo son los dos ciclos que lo llevan en su nombre: el que se levantó y el que sigue en la tierra.
  assert.equal(de("¿Cuántas hectáreas de ajo hubo el año pasado?", {}, "2027-01-05"), "En 2026:\n· Ajo 2025-2026: 1 parcela, 8 ha. Don José 1 (8 ha).\n· Ajo 2026-2027: 1 parcela, 6.7 ha. Rancho 4 (6.7 ha).");
  // Ya se levantó, pero es de este año; y si los registros empiezan a medio año, se dice.
  assert.equal(de("¿Cuántas hectáreas de chile tuvimos este año?"), "Chile 2026: 1 parcela, 3 ha. El 51 (3 ha)."); assert.match(de("¿Dónde hay chile?"), /^No hay chile sembrado en el Calendario/);
});
test("una_fecha_que_se_parece_a_un_ciclo_sigue_siendo_fecha", () => {
  assert.equal(de("¿Cuánto gastamos en el ajo del 7 al 8 de diciembre?").split("\n")[0], "Del 7 al 8 dic 2026, en Ajo fueron $500 de costo directo."); assert.equal(de("¿Cuánto gastamos en el ajo en 2025?").split("\n")[0], "En todo 2025, en Ajo fueron $1,000 de costo directo.");
});
