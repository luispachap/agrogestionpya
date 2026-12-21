import { test } from "node:test";
import assert from "node:assert/strict";
import { dondePedirClima, resumenDelClima } from "./climaInicio.js";

const horas = (fecha, f) => Array.from({ length: 24 }, (_, h) => ({ t: `${fecha}T${String(h).padStart(2, "0")}:00`, ...f(h) }));
const armar = (hs) => ({ latitude: 22.77, longitude: -102.58, timezone: "America/Mexico_City", utc_offset_seconds: -21600,
  hourly: { time: hs.map(x => x.t), temperature_2m: hs.map(x => x.temp), relative_humidity_2m: hs.map(() => 50), precipitation: hs.map(x => x.mm),
    precipitation_probability: hs.map(x => x.prob), weather_code: hs.map(() => 0), wind_speed_10m: hs.map(x => x.viento), wind_gusts_10m: hs.map(x => x.viento + 5) } });
const bueno = () => ({ temp: 18, mm: 0, prob: 5, viento: 8 });

test("el_clima_se_pide_del_rancho_que_tiene_coordenadas", () => {
  const d = dondePedirClima({ ranchos: [{ id: "r0", nombre: "SIN UBICAR" }, { id: "r1", nombre: "RANCHO INVENTADO", lat: 23.1, lng: -102.9 }] });
  assert.deepEqual(d, { lat: 23.1, lon: -102.9, de: "el rancho RANCHO INVENTADO" });
});

test("sin_coordenadas_se_usa_el_centro_de_un_limite_del_mapa", () => {
  const ev = { id: "e1", tipo: "limite_geo", cuando: "2026-12-01T10:00:00Z", fecha: "2026-12-01", datos: { de: { tipo: "parcela", id: "p1" }, anillo: [[23, -103], [23, -102.8], [23.2, -102.8], [23.2, -103]], fuente: "dibujo" } };
  const d = dondePedirClima({ ranchos: [{ id: "r1", nombre: "R" }], parcelas: [{ id: "p1", nombre: "PARCELA UNO" }], eventos: [ev] });
  assert.equal(d.lat, 23.1); assert.equal(d.lon, -102.9);
  assert.match(d.de, /PARCELA UNO/);
});

test("sin_ningun_lugar_no_se_pide_el_clima_a_ciegas", () => {
  assert.equal(dondePedirClima({ ranchos: [{ id: "r1", nombre: "R", lat: null, lng: null }] }), null);
});

test("el_resumen_trae_cuatro_dias_con_lluvia_temperatura_y_viento", () => {
  const p = armar([...horas("2026-12-08", bueno), ...horas("2026-12-09", h => ({ ...bueno(), prob: h === 15 ? 70 : 10, mm: h === 15 ? 4 : 0 })),
    ...horas("2026-12-10", bueno), ...horas("2026-12-11", bueno), ...horas("2026-12-12", bueno)]);
  const r = resumenDelClima(p, { hoy: "2026-12-08" });
  assert.equal(r.ok, true);
  assert.equal(r.dias.length, 4);
  assert.match(r.dias[0].nombre, /^hoy/);
  assert.equal(r.dias[1].probLluvia, 70);
  assert.equal(r.dias[1].mm, 4);
});

test("la_helada_sale_como_alerta_y_en_su_dia", () => {
  const p = armar([...horas("2026-12-08", bueno), ...horas("2026-12-09", h => ({ ...bueno(), temp: h === 6 ? -3 : 12 }))]);
  const r = resumenDelClima(p, { hoy: "2026-12-08", ahora: "2026-12-08T07:00" });
  assert.equal(r.dias[1].helada, "helada");
  assert.ok(r.alertas.some(a => a.que === "helada" && a.nivel === "roja"));
});

test("sin_pronostico_se_dice_no_se_inventa_buen_tiempo", () => {
  const r = resumenDelClima(null, { hoy: "2026-12-08" });
  assert.equal(r.ok, false);
  assert.equal(r.dias.length, 0);
  assert.ok(r.dice.length > 10);
});

test("un_pronostico_que_empieza_en_un_dia_que_ya_paso_no_se_da_por_recien_bajado", async () => {
  // 21 dic (Luis: «el clima ya no jaló»): una copia guardada por el camino entregaba el pronóstico del primer día.
  const { traerPronostico } = await import("./clima.js");
  const antes = globalThis.fetch;
  const con = (dia) => { globalThis.fetch = async (_u, o) => { assert.equal(o.cache, "no-store"); return { ok: true, json: async () => ({ daily: { time: [dia] }, hourly: { time: [`${dia}T00:00`] } }) }; }; };
  try {
    con("2026-12-07");
    const viejo = await traerPronostico({ lat: 23, lon: -102, ahora: "2026-12-21T18:00:00.000Z" });
    assert.equal(viejo.ok, false); assert.equal(viejo.fresco, false); assert.match(viejo.dice, /empieza el 2026-12-07/);
    con("2026-12-21");
    const bueno = await traerPronostico({ lat: 23, lon: -102, ahora: "2026-12-21T18:00:00.000Z" });
    assert.equal(bueno.ok, true);
  } finally { globalThis.fetch = antes; }
});
