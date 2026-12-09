// EL CLIMA DE ENTONCES. Respuestas inventadas con la forma del archivo histórico; ninguna prueba toca el servicio.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { urlDeHistorico, interpretarHistorico, resumenDelPeriodo, climaDeLaFecha, fechaEnPalabras, resumenEnPalabras, traerHistorico, olvidarHistorico } from "./climaHistorico.js";

const RESP = { daily: { time: ["2024-10-01", "2024-10-02", "2024-10-03", "2024-10-04", "2024-10-05"], temperature_2m_max: [24, 33, 20, 18, null], temperature_2m_min: [8, 10, -1, 2, null],
  precipitation_sum: [0, 0, 12.4, 0.3, null], relative_humidity_2m_mean: [40, 35, 80, 70, null], wind_speed_10m_max: [12, 20, 30, 9, null] } };

test("sin_lugar_o_sin_fechas_no_hay_a_donde_pedir_el_clima_de_entonces", () => {
  assert.equal(urlDeHistorico({ lat: null, lon: -102, desde: "2024-10-01", hasta: "2024-10-05" }), null);
  assert.equal(urlDeHistorico({ lat: 23, lon: -102, desde: "2024-10-05", hasta: "2024-10-01" }), null);
  const u = new URL(urlDeHistorico({ lat: 23.1, lon: -102.9, desde: "2024-10-01", hasta: "2024-10-05" }));
  assert.equal(u.hostname, "archive-api.open-meteo.com"); assert.equal(u.searchParams.get("start_date"), "2024-10-01"); assert.equal(u.searchParams.get("timezone"), "America/Mexico_City");
  assert.match(u.searchParams.get("daily"), /temperature_2m_min/); assert.match(u.searchParams.get("daily"), /precipitation_sum/);
});
test("lo_que_el_archivo_todavia_no_tiene_no_se_pide", () => {
  const u = new URL(urlDeHistorico({ lat: 23, lon: -102, desde: "2026-11-20", hasta: "2026-12-09", hoy: "2026-12-09" }));
  assert.equal(u.searchParams.get("end_date"), "2026-12-04");
  assert.equal(urlDeHistorico({ lat: 23, lon: -102, desde: "2026-12-07", hasta: "2026-12-09", hoy: "2026-12-09" }), null);
});
test("el_resumen_del_ciclo_cuenta_lluvia_heladas_y_calor_y_un_dia_sin_dato_no_es_un_cero", () => {
  const { dias } = interpretarHistorico(RESP), r = resumenDelPeriodo(dias);
  assert.equal(r.lluviaMm, 12.7); assert.equal(r.diasConLluvia, 1); assert.equal(r.heladas, 1); assert.equal(r.diasDeCalor, 1); assert.equal(r.sinDato, 1);
  assert.deepEqual(r.minima, { grados: -1, dia: "2024-10-03" });
  assert.match(resumenEnPalabras(r), /12\.7 mm de lluvia en 1 día · 1 día con helada · 1 día de 32° o más .* 1 día sin dato/);
  assert.equal(resumenDelPeriodo([]).lluviaMm, null);
});
test("de_cada_fecha_se_dice_como_estuvo_ese_dia_y_lo_que_llovio_despues_sin_decir_por_que_paso_nada", () => {
  const { dias } = interpretarHistorico(RESP);
  const c = climaDeLaFecha(dias, "2024-10-02", { despues: 2 });
  assert.equal(c.max, 33); assert.equal(c.despues.lluviaMm, 12.7); assert.equal(c.despues.minima, -1);
  assert.equal(fechaEnPalabras(c), "10° a 33° · sin lluvia · humedad 35 % · viento hasta 20 km/h · en los 2 días siguientes llovió 12.7 mm · y heló (-1°)");
  assert.equal(climaDeLaFecha(dias, "2024-10-04", { despues: 2 }).despues.lluviaMm, null, "si de un día siguiente no se sabe, la suma no se inventa");
  assert.equal(climaDeLaFecha(dias, "2023-01-01"), null);
  const codigo = readFileSync(new URL("./climaHistorico.js", import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.ok(!/por eso|debido a|causó|provocó|lavó|se perdió/i.test(codigo), "sólo dice cómo estuvo");
});
test("la_peticion_no_truena_si_falla_reintenta_sin_humedad_y_no_pide_dos_veces_lo_mismo", async () => {
  olvidarHistorico(); const pedidos = [];
  const pedir = async (u) => { pedidos.push(u); if (/relative_humidity/.test(u)) return { ok: false, status: 400 }; return { ok: true, status: 200, json: async () => RESP }; };
  const a = await traerHistorico({ lat: 23, lon: -102, desde: "2024-10-01", hasta: "2024-10-05", pedir });
  assert.equal(a.ok, true); assert.equal(a.dias.length, 5); assert.equal(pedidos.length, 2);
  await traerHistorico({ lat: 23, lon: -102, desde: "2024-10-01", hasta: "2024-10-05", pedir }); assert.equal(pedidos.length, 2);
  const sinLugar = await traerHistorico({ lat: null, lon: null, desde: "2024-10-01", hasta: "2024-10-05", pedir });
  assert.equal(sinLugar.ok, false); assert.match(sinLugar.dice, /falta ubicar el rancho/);
  olvidarHistorico();
  const caido = await traerHistorico({ lat: 23, lon: -102, desde: "2024-10-01", hasta: "2024-10-05", pedir: async () => { throw new Error("sin red"); } });
  assert.equal(caido.ok, false); assert.match(caido.dice, /No cambia nada/);
});
