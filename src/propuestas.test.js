import { test } from "node:test";
import assert from "node:assert/strict";
import { propuestasParaManana } from "./propuestas.js";

const horas = (fecha, f) => Array.from({ length: 24 }, (_, h) => ({ t: `${fecha}T${String(h).padStart(2, "0")}:00`, ...f(h) }));
const armar = (hs) => ({ latitude: 23, longitude: -102.9, timezone: "America/Mexico_City", utc_offset_seconds: -21600,
  hourly: { time: hs.map(x => x.t), temperature_2m: hs.map(x => x.temp), relative_humidity_2m: hs.map(() => 50), precipitation: hs.map(x => x.mm), precipitation_probability: hs.map(() => 5), weather_code: hs.map(() => 0), wind_speed_10m: hs.map(() => 8), wind_gusts_10m: hs.map(() => 12) } });
const seco = armar(["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"].flatMap(f => horas(f, () => ({ temp: 15, mm: 0 }))));
const base = {
  hoy: "2026-12-08",
  parcelas: [{ id: "p1", nombre: "PARCELA UNO" }, { id: "p2", nombre: "PARCELA DOS" }],
  siembras: [{ parcelaId: "p1", estado: "activa", cultivoId: "c1", cultivoNombre: "Ajo", fechaSiembra: "2026-10-30" }, { parcelaId: "p2", estado: "activa", cultivoId: "c2", cultivoNombre: "Chile" }],
  cultivos: [{ id: "c1", nombre: "Ajo", riegoCadaDias: 8, fenologia: [{ etapa: "Desarrollo", diaInicio: 42, diaFin: 90 }], plan: [{ dia: 40, actividad: "Fertilización", nota: "segunda" }] }, { id: "c2", nombre: "Chile" }],
  riegos: [{ parcelaId: "p1", fecha: "2026-11-29" }],
  pronostico: seco,
};

test("propone_riego_con_su_porque_cuando_ya_toca_y_no_viene_lluvia", () => {
  const r = propuestasParaManana(base);
  const rg = r.propuestas.find(x => x.tipo === "riego");
  assert.ok(rg, JSON.stringify(r.propuestas));
  assert.match(rg.porque, /Lleva 10 días sin riego y Ajo se riega cada 8/);
});

test("la_etapa_que_viene_y_lo_del_plan_que_no_se_ha_hecho", () => {
  const r = propuestasParaManana(base);  // mañana cumple 40 días
  assert.ok(r.propuestas.some(x => x.tipo === "etapa" && /En 2 días cumple 42 días de sembrado: empieza Desarrollo/.test(x.porque)));
  const plan = r.propuestas.find(x => x.tipo === "plan");
  assert.match(plan.porque, /a los 40 días, Fertilización \(segunda\)/);
});

test("lo_del_plan_que_ya_se_registro_no_se_vuelve_a_proponer", () => {
  const r = propuestasParaManana({ ...base, actividades: [{ parcelaId: "p1", tipo: "fertilizacion", fecha: "2026-12-07" }] });
  assert.equal(r.propuestas.filter(x => x.tipo === "plan").length, 0);
});

test("lo_que_no_se_sabe_se_dice_no_se_supone", () => {
  const r = propuestasParaManana(base);
  assert.ok(r.noSeSabe.some(x => x.parcela === "PARCELA DOS" && /fecha de siembra/.test(x.dice)));
});

test("la_helada_de_manana_va_primero", () => {
  const frio = armar([...horas("2026-12-08", () => ({ temp: 10, mm: 0 })), ...horas("2026-12-09", h => ({ temp: h === 6 ? -2 : 10, mm: 0 }))]);
  const r = propuestasParaManana({ ...base, pronostico: frio });
  assert.equal(r.propuestas[0].tipo, "clima");
  assert.equal(r.propuestas[0].que, "Helada");
});

test("sin_frecuencia_de_riego_no_se_inventa_una", () => {
  const r = propuestasParaManana({ ...base, cultivos: [{ id: "c1", nombre: "Ajo" }] });
  assert.equal(r.propuestas.filter(x => x.tipo === "riego").length, 0);
  assert.ok(r.noSeSabe.some(x => /cada cuántos días se riega Ajo/.test(x.dice)));
});

// 25 dic: el plan se contaba desde el primer día que se trabajó la tierra.
test("el_plan_se_cuenta_desde_que_se_sembro_y_si_la_raya_no_trae_la_siembra_se_dice", () => {
  const s = { parcelaId: "p1", estado: "activa", cultivoId: "c1", cultivoNombre: "Ajo", fechaSiembra: "2026-06-29", deLaRaya: { desde: "2026-06-29", hasta: "2026-11-13" } };
  const de = (mas) => propuestasParaManana({ parcelas: [{ id: "p1", nombre: "Parcela Uno" }], siembras: [{ ...s, ...mas }], cultivos: [{ id: "c1", nombre: "Ajo", riegoCadaDias: 10, plan: [{ dia: 60, actividad: "Fertilizar" }] }], riegos: [], hoy: "2026-10-26" });
  assert.ok(de({ _sembrado: { desde: "2026-08-28", hasta: "2026-09-17" } }).propuestas.some(x => x.que === "Fertilizar"), "el 27 de octubre cumple 60 días de sembrado");
  const no = de({ _sembrado: null }); assert.ok(!no.propuestas.some(x => x.que === "Fertilizar")); assert.ok(no.noSeSabe.some(x => /no se sabe cuándo se sembró/.test(x.dice)), JSON.stringify(no.noSeSabe));
});
