// La varita del mapa: tocar una parcela en la imagen de satélite y que se proponga su orilla. Imágenes de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { orillaDesde, mejorPasada, pasadasParaLaVarita, cajaAlrededor, TOLERANCIA } from "./varita.js";
import { metrosPorGrado, puntoDentro, revisarAnillo, FUENTES_DE_LIMITE } from "./mapa.js";

// Un recorte de 80×80 cuadros de 10 m cerca de Zacatecas. pintar(x, y) devuelve { r, g, b, n, scl }.
const LAT = 22.77, LNG = -102.58, M = metrosPorGrado(LAT), DY = 10 / M.norte, DX = 10 / M.este;
function recorte(pintar, w = 80, h = 80) {
  const n = w * h, B = { B02: new Float32Array(n), B03: new Float32Array(n), B04: new Float32Array(n), B08: new Float32Array(n), SCL: new Uint8Array(n) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, c = pintar(x, y); B.B02[i] = c.b; B.B03[i] = c.g; B.B04[i] = c.r; B.B08[i] = c.n; B.SCL[i] = c.scl ?? 4; }
  return { ancho: w, alto: h, geo: { oeste: LNG, norte: LAT, dx: DX, dy: DY }, bandas: B };
}
const enCuadro = (x, y) => ({ lat: LAT - (y + 0.5) * DY, lng: LNG + (x + 0.5) * DX });
const VERDE = { r: 500, g: 900, b: 400, n: 4000 }, TIERRA = { r: 1800, g: 1500, b: 1200, n: 2200 }, CAMINO = { r: 2600, g: 2500, b: 2400, n: 2800 };
// Un poco de textura (surcos) para que no sea un color liso.
const ruido = (c, x, y) => ({ ...c, r: c.r * (1 + 0.04 * Math.sin(x * 1.7 + y)), n: c.n * (1 + 0.03 * Math.cos(y * 2.1)) });

test("una_parcela_verde_entre_caminos_sale_con_su_orilla_y_sus_hectareas", () => {
  // Parcela de 30×20 cuadros (300 m × 200 m = 6 ha), de x 20..49, y 30..49; un camino de un cuadro alrededor; tierra afuera.
  const rec = recorte((x, y) => {
    if (x >= 20 && x < 50 && y >= 30 && y < 50) return ruido(VERDE, x, y);
    if (x >= 19 && x <= 50 && y >= 29 && y <= 50) return CAMINO;
    return ruido(TIERRA, x, y);
  });
  const r = orillaDesde(rec, enCuadro(35, 40));
  assert.equal(r.ok, true, r.dice);
  assert.ok(Math.abs(r.ha - 6) < 0.25, `salió ${r.ha} ha y eran 6`);
  assert.ok(r.anillo.length <= 12, `un rectángulo no necesita ${r.anillo.length} esquinas`);
  assert.equal(revisarAnillo(r.anillo).ok, true, "el contorno sirve como límite (no se cruza)");
  assert.ok(puntoDentro(enCuadro(35, 40).lat, enCuadro(35, 40).lng, r.anillo), "el punto tocado queda dentro");
  assert.ok(!puntoDentro(enCuadro(10, 10).lat, enCuadro(10, 10).lng, r.anillo), "lo de afuera no");
  assert.match(r.avisos[0], /10 m/, "siempre dice que es una propuesta a ±10 m");
});

test("dos_parcelas_pegadas_con_distinto_cultivo_no_se_juntan", () => {
  const rec = recorte((x, y) => {
    if (y >= 20 && y < 60 && x >= 10 && x < 40) return ruido(VERDE, x, y);
    if (y >= 20 && y < 60 && x >= 40 && x < 70) return ruido(TIERRA, x, y);  // la de junto, recién barbechada, sin camino de por medio
    return CAMINO;
  });
  const r = orillaDesde(rec, enCuadro(25, 40));
  assert.equal(r.ok, true, r.dice);
  assert.ok(Math.abs(r.ha - 12) < 0.4, `salió ${r.ha} ha y eran 12`);
  assert.ok(!puntoDentro(enCuadro(55, 40).lat, enCuadro(55, 40).lng, r.anillo), "no se come la parcela de junto");
});

test("un_arbol_dentro_de_la_parcela_no_le_hace_hoyo", () => {
  const rec = recorte((x, y) => {
    if (x >= 20 && x < 50 && y >= 20 && y < 50) return (x === 35 && y === 35) || (x === 36 && y === 35) ? CAMINO : ruido(VERDE, x, y);
    return CAMINO;
  });
  const r = orillaDesde(rec, enCuadro(25, 25));
  assert.equal(r.ok, true, r.dice);
  assert.ok(Math.abs(r.ha - 9) < 0.3, `salió ${r.ha} ha y eran 9 (el árbol cuenta como parcela)`);
});

test("si_no_hay_orilla_no_se_inventa_una", () => {
  const rec = recorte((x, y) => ruido(TIERRA, x, y));
  const r = orillaDesde(rec, enCuadro(40, 40));
  assert.equal(r.ok, false);
  assert.equal(r.porque, "desborda");
  assert.match(r.dice, /no se encontró dónde termina/i);
  assert.equal(r.anillo, undefined);
});

test("tocar_donde_hay_nube_no_propone_nada_y_lo_dice", () => {
  const rec = recorte((x, y) => (x >= 30 && x < 45 && y >= 30 && y < 45 ? { ...VERDE, scl: 9 } : ruido(VERDE, x, y)));
  const r = orillaDesde(rec, enCuadro(35, 35));
  assert.equal(r.ok, false);
  assert.match(r.dice, /nube/);
});

test("los_cuadros_con_nube_no_se_juntan_a_la_parcela", () => {
  // Media parcela bajo nube: lo que no se ve no entra, aunque esté pegado.
  const rec = recorte((x, y) => {
    if (x >= 20 && x < 50 && y >= 20 && y < 50) return x >= 35 ? { ...VERDE, scl: 8 } : ruido(VERDE, x, y);
    return CAMINO;
  });
  const r = orillaDesde(rec, enCuadro(25, 30));
  assert.equal(r.ok, true, r.dice);
  assert.ok(r.ha < 5, `salió ${r.ha} ha: sólo la mitad que se ve (4.5)`);
});

test("mas_chico_y_mas_grande_cambian_cuanto_junta", () => {
  // Una parcela con dos tonos de verde: con tolerancia chica se queda en uno, con grande junta los dos.
  const VERDE2 = { r: 750, g: 1000, b: 500, n: 3500 };
  const rec = recorte((x, y) => {
    if (x >= 20 && x < 60 && y >= 20 && y < 60) return x < 40 ? VERDE : VERDE2;
    return CAMINO;
  });
  const chica = orillaDesde(rec, enCuadro(30, 40), { tolerancia: TOLERANCIA.chica }), grande = orillaDesde(rec, enCuadro(30, 40), { tolerancia: TOLERANCIA.grande });
  assert.equal(chica.ok, true, chica.dice); assert.equal(grande.ok, true, grande.dice);
  assert.ok(chica.ha < grande.ha, `${chica.ha} < ${grande.ha}`);
});

test("tocar_en_la_orilla_de_la_imagen_pide_tocar_mas_adentro", () => {
  const r = orillaDesde(recorte(() => VERDE), enCuadro(0, 40));
  assert.equal(r.ok, false);
  assert.match(r.dice, /más al centro/);
  assert.equal(orillaDesde(null, { lat: LAT, lng: LNG }).ok, false);
});

test("se_escoge_la_pasada_reciente_con_poca_nube", () => {
  const e = [{ fecha: "2026-11-20", nubesEscena: 3 }, { fecha: "2026-12-01", nubesEscena: 60 }, { fecha: "2026-11-28", nubesEscena: 10 }, { fecha: "2026-12-03", nubesEscena: 5, cubreTodo: false }];
  assert.equal(mejorPasada(e).fecha, "2026-11-28");
  assert.equal(mejorPasada([{ fecha: "2026-11-01", nubesEscena: 40 }, { fecha: "2026-11-05", nubesEscena: 30 }]).fecha, "2026-11-05", "sin ninguna buena, la de menos nube");
  assert.equal(mejorPasada([]), null);
});

test("la_caja_que_se_baja_mide_lo_que_se_pide", () => {
  const c = cajaAlrededor({ lat: LAT, lng: LNG }, 1200, M);
  assert.ok(Math.abs((c[2][0] - c[0][0]) * M.norte - 1200) < 1);
  assert.ok(Math.abs((c[1][1] - c[0][1]) * M.este - 1200) < 1);
});

test("con_el_desfase_de_las_pasadas_nuevas_sale_la_misma_orilla", () => {
  const pintar = (x, y) => (x >= 20 && x < 50 && y >= 30 && y < 50 ? ruido(VERDE, x, y) : x >= 19 && x <= 50 && y >= 29 && y <= 50 ? CAMINO : ruido(TIERRA, x, y));
  const sube = (c) => ({ ...c, r: c.r + 1000, g: c.g + 1000, b: c.b + 1000, n: c.n + 1000 });
  const a = orillaDesde(recorte(pintar), enCuadro(35, 40)), b = orillaDesde({ ...recorte((x, y) => sube(pintar(x, y))), desfase: 1000 }, enCuadro(35, 40));
  assert.equal(b.ok, true, b.dice); assert.equal(a.ha, b.ha);
});

test("dos_parcelas_que_hoy_son_tierra_igual_se_separan_con_otra_fecha_en_que_tenian_distinto_cultivo", () => {
  // Hoy: las dos barbechadas, del mismo color y sin camino de por medio. En agosto: la de la izquierda tenía ajo.
  const caja = (x, y) => y >= 20 && y < 60 && x >= 10 && x < 70, izq = (x) => x < 40;
  const hoy = recorte((x, y) => (caja(x, y) ? ruido(TIERRA, x, y) : CAMINO)), agosto = recorte((x, y) => (caja(x, y) ? (izq(x) ? ruido(VERDE, x, y) : ruido(TIERRA, x, y)) : CAMINO));
  const solo = orillaDesde(hoy, enCuadro(25, 40)), dos = orillaDesde([hoy, agosto], enCuadro(25, 40));
  assert.equal(solo.ok, true, solo.dice); assert.ok(solo.ha > 20, `con una fecha salen juntas (${solo.ha} ha)`);
  assert.equal(dos.ok, true, dos.dice); assert.ok(Math.abs(dos.ha - 12) < 0.5, `con dos fechas sale sola: ${dos.ha} ha y eran 12`);
  assert.equal(dos.fechas, 2);
});

test("la_sombra_de_una_nube_que_el_satelite_no_marco_en_una_fecha_no_parte_la_parcela", () => {
  const dentro = (x, y) => x >= 20 && x < 50 && y >= 20 && y < 50, pinta = (sombra) => (x, y) => (dentro(x, y) ? (sombra && x >= 30 && x < 40 && y >= 25 && y < 45 ? { r: 150, g: 200, b: 150, n: 900 } : ruido(VERDE, x, y)) : CAMINO);
  const r = orillaDesde([recorte(pinta(false)), recorte(pinta(true)), recorte(pinta(false))], enCuadro(25, 30));
  assert.equal(r.ok, true, r.dice); assert.ok(Math.abs(r.ha - 9) < 0.4, `salió ${r.ha} ha y eran 9`);
});

test("tocar_encima_de_un_camino_ancho_pide_tocar_mas_adentro", () => {
  const r = orillaDesde(recorte((x, y) => (x >= 30 && x < 38 ? CAMINO : x < 30 ? ruido(VERDE, x, y) : ruido(TIERRA, x, y))), enCuadro(34, 40));
  assert.equal(r.ok, false); assert.match(r.dice, /orilla|más adentro|no se encontró/i);
});

test("se_bajan_la_fecha_reciente_y_la_mas_limpia_de_cada_trimestre_del_ultimo_año", () => {
  const e = [["2026-12-04", 0], ["2026-11-14", 0], ["2026-12-05", 40], ["2026-08-26", 0.1], ["2026-08-09", 8], ["2026-05-06", 0], ["2026-05-16", 0.6], ["2026-02-25", 0], ["2025-12-01", 0], ["2026-07-01", 3, false]]
    .map(([fecha, nubesEscena, cubreTodo]) => ({ fecha, nubesEscena, cubreTodo }));
  assert.deepEqual(pasadasParaLaVarita(e, "2026-12-06").map(x => x.fecha), ["2026-12-04", "2026-08-26", "2026-05-06", "2026-02-25"]);
  assert.deepEqual(pasadasParaLaVarita([{ fecha: "2026-12-01", nubesEscena: 60 }], "2026-12-06").map(x => x.fecha), ["2026-12-01"], "sin ninguna limpia, la de menos nube reciente");
  assert.deepEqual(pasadasParaLaVarita([{ fecha: "2026-05-01", nubesEscena: 0 }], "2026-12-06"), [], "sin nada de los últimos tres meses no se adivina con una vieja");
});

test("el_limite_de_la_varita_dice_que_lo_confirmo_una_persona", () => {
  assert.match(FUENTES_DE_LIMITE.varita, /confirmado por una persona/);
});
