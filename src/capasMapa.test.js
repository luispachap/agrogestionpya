import { nuevaSalida } from "./salidas.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { capaDelMapa, capasPara, tonos, GRIS, VERDE, AMBAR, ROJO, ESCALA } from "./capasMapa.js";
import { nuevaRutina } from "./rutina.js";
import { nuevaMuestra } from "./visitas.js";

const HOY = "2026-12-09", Q = { id: "u", nombre: "Persona" };
const P = [{ id: "a", nombre: "A", hectareas: 10 }, { id: "b", nombre: "B", hectareas: 5 }, { id: "c", nombre: "C", hectareas: 0 }, { id: "d", nombre: "D", hectareas: 2 }];
const ADMIN = ["contabilidad", "reportes", "visitas", "riego", "rendimiento-parcelas"], AGR = ["visitas", "riego", "rendimiento-parcelas", "salidas"], ENC = ["riego"];
const revision = (id, fecha) => { const v = nuevaRutina({ parcelaId: id, quien: Q, cuando: `${fecha}T15:00:00Z`, fecha }).evento; return [v, nuevaMuestra({ visitaId: v.id, punto: 1, fotos: ["archivo:x.jpg"], vio: ["nada"], quien: Q, cuando: `${fecha}T15:05:00Z`, fecha, azar: id }).evento]; };

test("cada_perfil_solo_tiene_las_capas_de_lo_que_ya_puede_ver_y_la_de_dinero_no_es_del_agronomo", () => {
  assert.deepEqual(capasPara(ADMIN).map(c => c.id), ["cultivo", "revision", "riego", "costo", "rendimiento", "costo_ciclo", "resultado", "kilos_ciclo"]);
  assert.deepEqual(capasPara(AGR).map(c => c.id), ["cultivo", "revision", "riego", "rendimiento", "kilos_ciclo"]);
  assert.deepEqual(capasPara(ENC).map(c => c.id), ["cultivo", "riego"]);
  const costoDe = () => ({ renglones: [{ parcelaId: "a", completo: 50000 }] });
  assert.equal(capaDelMapa("costo", { parcelas: P, hoy: HOY, pantallasDelRol: AGR, costoDe }), null);
  assert.equal(capaDelMapa("cultivo", { parcelas: P, hoy: HOY, pantallasDelRol: ADMIN }), null);
});

test("los_dias_sin_revision_van_de_verde_a_rojo_y_lo_nunca_revisado_va_en_gris_no_en_rojo", () => {
  const c = capaDelMapa("revision", { parcelas: P, data: { eventos: [...revision("a", "2026-12-06"), ...revision("b", "2026-11-28"), ...revision("c", "2026-11-01")] }, hoy: HOY, pantallasDelRol: AGR });
  assert.deepEqual(["a", "b", "c", "d"].map(k => c.porParcela.get(k).color), [VERDE, AMBAR, ROJO, GRIS]);
  assert.equal(c.porParcela.get("a").dice, "3 días sin revisión"); assert.equal(c.porParcela.get("d").dice, "sin revisión registrada"); assert.equal(c.porParcela.get("d").valor, null);
  assert.match(c.nota, /Sin registro no quiere decir que nadie ha ido/);
});

test("lo_gastado_por_hectarea_sale_de_la_cuenta_del_cierre_y_sin_hectareas_no_se_pinta_un_numero", () => {
  let pedido = null;
  const c = capaDelMapa("costo", { parcelas: P, hoy: HOY, pantallasDelRol: ADMIN, costoDe: (p) => { pedido = p; return { renglones: [{ parcelaId: "a", completo: 50000 }, { parcelaId: "b", completo: 60000 }, { parcelaId: "c", completo: 7000 }] }; } });
  assert.deepEqual(pedido, { desde: "2026-01-01", hasta: HOY });
  assert.equal(c.porParcela.get("a").dice, "$5,000 por hectárea"); assert.equal(c.porParcela.get("b").valor, 12000);
  assert.equal(c.porParcela.get("c").color, GRIS); assert.match(c.porParcela.get("c").dice, /\$7,000; sin hectáreas no se sabe por hectárea/);
  assert.equal(c.porParcela.get("d").dice, "sin costo registrado");
  assert.ok(ESCALA.indexOf(c.porParcela.get("b").color) > ESCALA.indexOf(c.porParcela.get("a").color), "más gastado, más oscuro");
  assert.ok(![VERDE, ROJO, AMBAR].includes(c.porParcela.get("b").color), "el dinero no va en rojo ni en verde");
});

test("sin_ningun_dato_toda_la_capa_va_en_gris_y_lo_dice", () => {
  for (const capa of ["revision", "riego", "costo", "rendimiento"]) {
    const c = capaDelMapa(capa, { parcelas: P, data: {}, hoy: HOY, pantallasDelRol: ADMIN, costoDe: () => ({ renglones: [] }) });
    assert.ok([...c.porParcela.values()].every(x => x.color === GRIS && x.valor === null && /^sin /.test(x.dice)), capa);
  }
});

test("los_tonos_se_reparten_por_posicion_y_una_parcela_muy_cara_no_aplasta_a_las_demas", () => {
  const t = tonos([100, 110, 120, 130, 140, 150, 160, 99999]);
  assert.equal(t.de(100), ESCALA[0]); assert.equal(t.de(99999), ESCALA[3]); assert.notEqual(t.de(120), t.de(160));
  assert.equal(tonos([]).de(5), GRIS);
  assert.equal(tonos([7]).de(7), ESCALA[3]);
});

test("las_capas_no_dicen_que_hacer_ni_escriben_nada", () => {
  const codigo = readFileSync(new URL("./capasMapa.js", import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(codigo, /\b(urge|hay que|debes|conviene|atrasad|descuidad)\b/i);
  assert.doesNotMatch(codigo, /\badd\(|\bupd\(|fetch\(|nuevoEvento/);
});

test("los_kilos_de_dos_cultivos_en_el_mismo_año_van_sumados_como_dice_la_nota_y_los_de_uno_entre_lo_que_se_sembro", () => {
  const sale = (id, fecha, parcelaId, cultivo, kg) => nuevaSalida({ datos: { cultivo, parcelaId, cliente: "Cliente", pesadas: [{ bruto: kg + 100, tara: 100 }], categorias: [] }, quien: Q, cuando: `${fecha}T15:00:00Z`, fecha, id }).evento;
  const eventos = [sale("s1", "2026-06-01", "a", "Maíz", 1000), sale("s2", "2026-11-01", "a", "Frijol", 500), sale("s3", "2026-11-01", "b", "Chile", 900)], siembras = [{ id: "q", parcelaId: "b", cultivoNombre: "Chile", fechaSiembra: "2026-04-01", superficie: 3, estado: "activa" }];
  const c = capaDelMapa("rendimiento", { parcelas: P, data: { parcelas: P, eventos, siembras }, hoy: HOY, pantallasDelRol: ADMIN }); assert.deepEqual([c.porParcela.get("a").valor, c.porParcela.get("b").valor], [150, 300]);
});
