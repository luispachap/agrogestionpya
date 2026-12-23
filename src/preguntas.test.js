// La app pregunta y ellos sólo contestan: qué se pregunta, a quién, y qué se escribe con cada respuesta.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { preguntasDe, contestar, mesesHacia, EN_DESCANSO, CLASES, cuantasFaltan } from "./preguntas.js";
import { conNacimiento } from "./calculos.js";
import { queFalta } from "./arranque.js";
import { claseDeInsumo } from "./resultado.js";

const HOY = "2026-12-05";
const FITO = { id: "ag1", rol: "agronomo", nombre: "FITO DE PRUEBA" }, MIGUE = { id: "ad1", rol: "admin", nombre: "MIGUE DE PRUEBA" };
// Un rancho como estaba el de verdad el primer día: parcelas sin nada dicho, gente sin fecha de ingreso.
const rancho = () => ({
  ranchos: [{ id: "r1", nombre: "San Felipe" }, { id: "r2", nombre: "Ranchos 50s" }],
  parcelas: [
    { id: "p1", nombre: "SAN FELIPE 1", ranchoId: "r1" }, { id: "p2", nombre: "SAN FELIPE 2", ranchoId: "r1" },
    { id: "p3", nombre: "EL 51", ranchoId: "r2" }, { id: "p4", nombre: "EL 53", ranchoId: "r2", hectareas: 6, cultivo: "Ajo" },
  ],
  cultivos: [{ id: "cul_ajo", nombre: "Ajo", emoji: "🧄", duracionDias: 210, variedades: [{ id: "v1", nombre: "Chino" }] }, { id: "cul_chile", nombre: "Chile", duracionDias: 150 }],
  siembras: [],
  trabajadores: [{ id: "t1", nombre: "ANA DE PRUEBA", pin: "4471", sueldo_semana: 2100 }, { id: "t2", nombre: "BETO DE PRUEBA", pin: "4472", sueldo_semana: 2100, fechaIngreso: "2020-03-02" }],
  encargados: [],
  inventario: [
    { id: "i1", nombre: "MANCOZEB 80", cat: "agroquimico" }, { id: "i2", nombre: "UREA", cat: "nutricion", reentradaDias: 0 },
    { id: "i3", nombre: "GUANTES", cat: "insumo" }, { id: "i4", nombre: "CLORPIRIFOS", cat: "agroquimico" },
  ],
  aplicaciones: [{ id: "a1", fecha: "2026-12-04", parcelaId: "p4", productos: [{ insumoId: "i4" }] }],
  lecturas: [{ id: "l1", renglones: [{ concepto: "UREA 46% SACO 50 KG", cantidad: 20, unidad: "SACO" }, { concepto: "FLETE", cantidad: null }] }],
  egresos: [
    { id: "e1", fecha: "2026-12-02", concepto: "Compra a FERTILIZANTES DE PRUEBA", monto: 18800, categoria: "insumos", origenLectura: "l1" },
    { id: "e2", fecha: "2026-12-01", concepto: "Compra: guantes", monto: 300, categoria: "insumos", destinoInsumo: "general" },
    { id: "e3", fecha: "2026-11-30", concepto: "Compra cancelada", monto: 999, categoria: "insumos", cancelado: true },
    { id: "e4", fecha: "2026-12-03", concepto: "Diésel", monto: 1500, categoria: "combustible" },
  ],
});
const clases = (l) => l.map(p => p.clase);

test("al_agronomo_se_le_pregunta_lo_del_campo_y_nada_de_dinero_ni_de_la_gente", () => {
  const l = preguntasDe(rancho(), { rol: "agronomo", hoy: HOY });
  assert.deepEqual([...new Set(clases(l))], ["etiqueta", "siembra", "hectareas"]);
  assert.equal(l[0].sobre.nombre, "CLORPIRIFOS", "lo primero es la etiqueta del producto que ya se aplicó: es seguridad");
  assert.deepEqual(clases(l).slice(-2), ["etiqueta", "etiqueta"], "las etiquetas de lo que no se ha aplicado van al final");
  assert.deepEqual(l.filter(p => p.clase === "siembra").map(p => p.sobre.nombre), ["SAN FELIPE 1", "SAN FELIPE 2", "EL 51"], "EL 53 ya tiene cultivo anotado");
  assert.ok(l.every(p => p.deOtro === null), "todas son suyas");
  assert.ok(!JSON.stringify(l).includes("18800") && !JSON.stringify(l).includes("ANA"), "ni importes ni personas");
});

test("a_la_administracion_primero_la_compra_despues_lo_del_campo_dicho_de_quien_es_y_al_final_las_fechas_de_ingreso", () => {
  const l = preguntasDe(rancho(), { rol: "admin", hoy: HOY });
  // La fecha de ingreso casi siempre hay que ir a buscarla: al frente, haría que se cerrara la tarjeta sin ver lo demás.
  assert.deepEqual([...new Set(clases(l))], ["destino", "etiqueta", "siembra", "hectareas", "ingreso"]);
  assert.deepEqual(clases(l).slice(-2), ["etiqueta", "etiqueta"], "y lo último, las etiquetas de lo que no se ha aplicado");
  assert.equal(l[0].deOtro, null);
  assert.equal(l.find(p => p.clase === "ingreso").deOtro, null, "la de la gente es suya");
  assert.equal(l.find(p => p.clase === "siembra").deOtro, "el agrónomo");
  assert.deepEqual(l.filter(p => p.clase === "ingreso").map(p => p.sobre.nombre), ["ANA DE PRUEBA"], "a quien ya tiene fecha no se le pregunta");
});

test("a_los_demas_perfiles_no_se_les_pregunta_nada", () => {
  for (const rol of ["encargado", "dueno", "finanzas", "trabajador", undefined]) assert.deepEqual(preguntasDe(rancho(), { rol, hoy: HOY }), []);
});

test("una_pregunta_contestada_deja_de_salir_sola_porque_sale_de_lo_que_falta", () => {
  const d = rancho();
  const antes = preguntasDe(d, { rol: "agronomo", hoy: HOY }).length;
  d.parcelas[0] = { ...d.parcelas[0], hectareas: 4.5, cultivo: "Ajo" };
  const l = preguntasDe(d, { rol: "agronomo", hoy: HOY });
  assert.equal(l.length, antes - 2);
  assert.ok(!l.some(p => p.sobre.id === "p1"));
  assert.deepEqual(preguntasDe({}, { rol: "admin", hoy: HOY }), [], "sin nada dado de alta no hay nada que preguntar");
});

test("decir_que_hay_sembrado_deja_una_siembra_como_la_del_calendario_a_nombre_de_quien_contesto", () => {
  const d = rancho(), p = preguntasDe(d, { rol: "agronomo", hoy: HOY }).find(x => x.clase === "siembra");
  assert.equal(p.texto, "¿Qué hay sembrado en SAN FELIPE 1?");
  assert.deepEqual(p.meses.slice(0, 3), ["2026-12", "2026-11", "2026-10"]);
  const r = contestar(p, { cultivoId: "cul_ajo", mes: "2026-10" }, { data: d, quien: FITO, hoy: HOY });
  assert.ok(r.ok, r.dice);
  assert.deepEqual(r.escribir.map(x => `${x.accion} ${x.sec}`), ["add siembras", "upd parcelas"]);
  const s = r.escribir[0].registro;
  assert.deepEqual([s.id, s.parcelaId, s.cultivoId, s.cultivoNombre, s.fechaSiembra, s.fechaCosechaEstimada, s.estado], ["si-dicho-p1-cul_ajo-2026-10", "p1", "cul_ajo", "Ajo", "2026-10-01", "2027-04-29", "activa"]);
  assert.deepEqual(s.registradoPor, { rol: "agronomo", id: "ag1", nombre: "FITO DE PRUEBA" });
  assert.equal("presupuesto" in s, false, "el presupuesto no lo pone quien contesta");
  assert.equal(r.escribir[1].registro.cultivo, "Ajo");
  assert.match(r.dice, /Ajo en SAN FELIPE 1, sembrado en octubre de 2026/);
});

test("lo_mismo_en_las_demas_solo_alcanza_a_las_que_siguen_sin_dato", () => {
  const d = rancho(), p = preguntasDe(d, { rol: "agronomo", hoy: HOY }).find(x => x.clase === "siembra");
  assert.deepEqual(p.tambien.map(t => [t.id, t.parcelas]), [["rancho", ["p2"]], ["todas", ["p2", "p3"]]]);
  assert.deepEqual(p.tambien.map(t => t.dice), ["la otra de San Felipe (SAN FELIPE 2)", "las otras 2 que faltan"]);
  // Mientras tanto otra persona ya dijo lo de SAN FELIPE 2: a ésa no se le pone encima, y p4 (que ya tenía) tampoco.
  d.siembras.push({ id: "si-otra", parcelaId: "p2", cultivoId: "cul_chile", fechaSiembra: "2026-09-01" });
  const r = contestar(p, { cultivoId: "cul_ajo", mes: "2026-10", tambien: ["p2", "p3", "p4", "p3", "no-existe"] }, { data: d, quien: FITO, hoy: HOY });
  assert.ok(r.ok);
  assert.deepEqual(r.escribir.filter(x => x.accion === "add").map(x => x.registro.parcelaId), ["p1", "p3"]);
  assert.match(r.dice, /Ajo en 2 parcelas/);
});

test("si_dos_personas_contestan_lo_mismo_en_dos_telefonos_queda_una_siembra_y_no_dos", () => {
  // El agrónomo y la administración saben lo mismo, y los dos lo pueden contestar el primer día sin haber visto la respuesta
  // del otro. El mismo hecho lleva el mismo identificador (sin marca de nacimiento: es de nombre propio, no hecho al momento).
  const p = (rol) => preguntasDe(rancho(), { rol, hoy: HOY }).find(x => x.clase === "siembra");
  const a = contestar(p("agronomo"), { cultivoId: "cul_ajo", mes: "2026-10" }, { data: rancho(), quien: FITO, hoy: HOY }).escribir[0].registro;
  const b = contestar(p("admin"), { cultivoId: "cul_ajo", mes: "2026-10" }, { data: rancho(), quien: MIGUE, hoy: HOY }).escribir[0].registro;
  assert.equal(a.id, b.id);
  assert.equal(conNacimiento(a)._nace, undefined, "no lleva marca: en la base, la segunda respuesta cae sobre la misma siembra");
  // Con los identificadores de verdad (letra + hora + azar) tampoco se confunde con uno hecho al momento.
  const d = rancho(); d.parcelas[0] = { ...d.parcelas[0], id: "p1763500000000ab12cd3" };
  const real = contestar(preguntasDe(d, { rol: "agronomo", hoy: HOY }).find(x => x.clase === "siembra"), { cultivoId: "cul_ajo", mes: "2026-10" }, { data: d, quien: FITO, hoy: HOY }).escribir[0].registro;
  assert.equal(real.id, "si-dicho-p1763500000000ab12cd3-cul_ajo-2026-10"); assert.equal(conNacimiento(real)._nace, undefined);
  // Si contestan DISTINTO (otro cultivo u otro mes) son dos siembras: quedan las dos a la vista, nadie escoge por ellos.
  const c = contestar(p("admin"), { cultivoId: "cul_chile", mes: "2026-10" }, { data: rancho(), quien: MIGUE, hoy: HOY }).escribir[0].registro;
  assert.notEqual(c.id, a.id);
});

test("los_cultivos_se_ofrecen_con_el_mas_usado_primero_y_sin_uso_en_el_orden_del_catalogo", () => {
  const d = rancho(); d.cultivos = [{ id: "cul_avena", nombre: "Avena" }, { id: "cul_chile", nombre: "Chile" }, { id: "cul_ajo", nombre: "Ajo" }, { id: "cul_maiz", nombre: "Maíz" }];
  const nombres = (x) => preguntasDe(x, { rol: "agronomo", hoy: HOY }).find(p => p.clase === "siembra").cultivos.map(c => c.nombre);
  assert.deepEqual(nombres(d), ["Ajo", "Avena", "Chile", "Maíz"], "el ajo ya está anotado en una parcela: va primero; los demás, como en el catálogo");
  d.siembras = [{ id: "s1", parcelaId: "p4", cultivoId: "cul_maiz", fechaSiembra: "2026-05-01" }, { id: "s2", parcelaId: "p4", cultivoId: "cul_maiz", fechaSiembra: "2025-05-01" }];
  assert.deepEqual(nombres(d), ["Maíz", "Ajo", "Avena", "Chile"]);
  d.parcelas = d.parcelas.map(p => ({ ...p, cultivo: "" })); d.siembras = [];
  assert.deepEqual(nombres(d), ["Avena", "Chile", "Ajo", "Maíz"], "sin nada dicho no se adivina cuál es el del rancho");
});

test("un_mes_que_no_ha_llegado_o_un_cultivo_que_no_existe_no_se_guarda", () => {
  const d = rancho(), p = preguntasDe(d, { rol: "agronomo", hoy: HOY }).find(x => x.clase === "siembra");
  assert.equal(contestar(p, { cultivoId: "cul_ajo", mes: "2027-01" }, { data: d, quien: FITO, hoy: HOY }).ok, false);
  assert.equal(contestar(p, { cultivoId: "cul_inventado", mes: "2026-10" }, { data: d, quien: FITO, hoy: HOY }).ok, false);
  assert.equal(contestar(p, { cultivoId: "cul_ajo" }, { data: d, quien: FITO, hoy: HOY }).ok, false);
  assert.deepEqual(contestar(p, {}, { data: d, quien: FITO, hoy: HOY }).escribir, []);
});

test("decir_que_no_hay_nada_sembrado_queda_anotado_y_no_inventa_una_siembra", () => {
  const d = rancho(), p = preguntasDe(d, { rol: "agronomo", hoy: HOY }).find(x => x.clase === "siembra");
  const r = contestar(p, { descanso: true }, { data: d, quien: FITO, hoy: HOY });
  assert.deepEqual(r.escribir.map(x => [x.accion, x.sec, x.registro.cultivo]), [["upd", "parcelas", EN_DESCANSO]]);
  d.parcelas[0] = r.escribir[0].registro;
  assert.ok(!queFalta({ parcelas: d.parcelas, siembras: d.siembras }).parcelas.find(x => x.id === "p1")?.falta.includes("cultivo"), "ya no se vuelve a preguntar");
});

test("las_hectareas_son_un_numero_mayor_que_cero_y_no_un_disparate", () => {
  const d = rancho(), p = preguntasDe(d, { rol: "agronomo", hoy: HOY }).find(x => x.clase === "hectareas");
  assert.equal(contestar(p, { hectareas: "4,25" }, { data: d, quien: FITO, hoy: HOY }).escribir[0].registro.hectareas, 4.25, "con coma también se entiende");
  for (const mal of ["", "0", "-3", "muchas", "45000"]) assert.equal(contestar(p, { hectareas: mal }, { data: d, quien: FITO, hoy: HOY }).ok, false, mal);
  const r = contestar(p, { hectareas: 4.5 }, { data: d, quien: FITO, hoy: HOY });
  assert.deepEqual(Object.keys(r.escribir[0].registro).sort(), ["hectareas", "id", "nombre", "ranchoId"], "sólo se agrega ese dato a la parcela");
});

test("la_etiqueta_se_pide_como_numero_y_primero_la_del_producto_que_ya_se_aplico", () => {
  const d = rancho(), l = preguntasDe(d, { rol: "agronomo", hoy: HOY }).filter(x => x.clase === "etiqueta");
  assert.deepEqual(l.map(p => p.sobre.nombre), ["CLORPIRIFOS", "MANCOZEB 80", "UREA"], "los guantes no llevan etiqueta; el aplicado va primero");
  assert.match(l[0].ayuda, /Ya se aplicó/);
  assert.deepEqual(l[2].pide, ["carencia"], "de la urea ya se sabía la reentrada");
  assert.equal(JSON.stringify(l).includes("opciones"), false, "un dato de seguridad no se ofrece con botones");
  const r = contestar(l[0], { reentradaDias: "2", carenciaDias: "21" }, { data: d, quien: FITO, hoy: HOY });
  assert.deepEqual([r.escribir[0].registro.reentradaDias, r.escribir[0].registro.carenciaDias], [2, 21]);
  // Cero es una respuesta; vacío no; decimales y letras no entran; y lo ya capturado no se pisa por aquí.
  assert.equal(contestar(l[0], { reentradaDias: "0" }, { data: d, quien: FITO, hoy: HOY }).escribir[0].registro.reentradaDias, 0);
  assert.equal("carenciaDias" in contestar(l[0], { reentradaDias: "0" }, { data: d, quien: FITO, hoy: HOY }).escribir[0].registro, false, "lo que no se contestó sigue sin saberse");
  for (const mal of [{}, { reentradaDias: "1.5" }, { reentradaDias: "dos" }, { carenciaDias: "900" }, { reentradaDias: "-1" }]) assert.equal(contestar(l[0], mal, { data: d, quien: FITO, hoy: HOY }).ok, false, JSON.stringify(mal));
  const urea = contestar(l[2], { reentradaDias: "5", carenciaDias: "3" }, { data: d, quien: FITO, hoy: HOY }).escribir[0].registro;
  assert.deepEqual([urea.reentradaDias, urea.carenciaDias], [0, 3]);
});

test("la_fecha_de_ingreso_es_una_fecha_completa_que_ya_paso", () => {
  const d = rancho(), p = preguntasDe(d, { rol: "admin", hoy: HOY }).find(x => x.clase === "ingreso");
  const r = contestar(p, { fecha: "2019-08-12" }, { data: d, quien: MIGUE, hoy: HOY });
  assert.deepEqual([r.escribir[0].sec, r.escribir[0].registro.fechaIngreso, r.escribir[0].registro.pin], ["trabajadores", "2019-08-12", "4471"]);
  assert.match(r.dice, /desde el 12 de agosto de 2019/, "la fecha se dice como se dice, con su año");
  for (const mal of ["", "2019-08", "2027-01-01", "1900-01-01", "2026-02-31x"]) assert.equal(contestar(p, { fecha: mal }, { data: d, quien: MIGUE, hoy: HOY }).ok, false, mal);
  assert.equal(contestar(p, { fecha: "2019-08-12" }, { data: d, quien: FITO, hoy: HOY }).ok, false, "el agrónomo no contesta lo de la gente");
});

test("una_compra_por_clasificar_se_pregunta_con_lo_que_trae_el_papel_y_queda_clasificada_como_en_finanzas", () => {
  const d = rancho(), l = preguntasDe(d, { rol: "admin", hoy: HOY }).filter(x => x.clase === "destino");
  assert.deepEqual(l.map(p => p.sobre.id), ["e1"], "ni la ya clasificada, ni la cancelada, ni lo que no es insumo");
  assert.equal(l[0].texto, "Compra a FERTILIZANTES DE PRUEBA por $18,800, del 2 de diciembre: ¿qué pasó con eso?");
  assert.deepEqual(l[0].detalle, ["20 SACO UREA 46% SACO 50 KG"], "el flete, sin cantidad, no se enseña como si fuera mercancía");
  const dir = contestar(l[0], { destino: "produccion", parcelaId: "p3" }, { data: d, quien: MIGUE, hoy: HOY, ahora: "2026-12-05T18:00:00.000Z" });
  assert.ok(dir.ok, dir.dice);
  const e = dir.escribir[0].registro;
  assert.deepEqual([e.destinoInsumo, e.parcelaId, e.clasificadoPor, e.clasificadoEn, e.monto], ["produccion", "p3", "MIGUE DE PRUEBA", "2026-12-05T18:00:00.000Z", 18800]);
  assert.equal(claseDeInsumo(e), "produccion");
  assert.equal(contestar(l[0], { destino: "produccion" }, { data: d, quien: MIGUE, hoy: HOY }).ok, false, "usado directo pide la parcela");
  const alm = contestar(l[0], { destino: "inventario" }, { data: d, quien: MIGUE, hoy: HOY });
  assert.equal(claseDeInsumo(alm.escribir[0].registro), "inventario");
  assert.equal(alm.cargarAlAlmacen, true, "viene de un papel: falta darle entrada a lo que trae");
  assert.equal(contestar(l[0], { destino: "regalo" }, { data: d, quien: MIGUE, hoy: HOY }).ok, false);
  // Si alguien ya lo clasificó en Finanzas mientras tanto, la respuesta tardía no lo pisa.
  d.egresos[0] = { ...d.egresos[0], destinoInsumo: "general" };
  assert.equal(contestar(l[0], { destino: "inventario" }, { data: d, quien: MIGUE, hoy: HOY }).ok, false);
});

test("una_compra_que_fue_para_una_maquina_se_contesta_de_un_toque_y_cae_en_su_cuenta", async () => {
  const { cuentasDeMaquinas } = await import("./equipos.js");
  const sin = preguntasDe(rancho(), { rol: "admin", hoy: HOY }).find(x => x.clase === "destino");
  assert.ok(!sin.opciones.some(o => o.v === "maquina"), "sin máquinas dadas de alta no se ofrece");
  const d = { ...rancho(), maquinaria: [{ id: "m1", nombre: "Tractor azul" }] }, p = preguntasDe(d, { rol: "admin", hoy: HOY }).find(x => x.clase === "destino");
  assert.deepEqual(p.maquinas, [{ id: "m1", nombre: "Tractor azul" }]); assert.ok(p.opciones.some(o => o.v === "maquina"));
  assert.equal(contestar(p, { destino: "maquina" }, { data: d, quien: MIGUE, hoy: HOY }).ok, false, "falta decir cuál");
  const r = contestar(p, { destino: "maquina", maquinaId: "m1" }, { data: d, quien: MIGUE, hoy: HOY, ahora: "2026-12-05T18:00:00.000Z" }), e = r.escribir[0].registro;
  assert.ok(r.ok, r.dice); assert.deepEqual([e.categoria, e.vehiculoId, e.parcelaId, e.monto, e.clasificadoPor], ["refacciones", "m1", null, 18800, "MIGUE DE PRUEBA"]);
  assert.equal(cuentasDeMaquinas({ maquinaria: d.maquinaria, egresos: [e], eventos: [], desde: "2026-01-01", hasta: "2026-12-31", hoy: HOY })[0].reparacion, 18800, "y ya cuenta en lo que se le ha gastado en reparaciones");
});

test("los_meses_que_se_ofrecen_cruzan_el_cambio_de_ano", () => {
  assert.deepEqual(mesesHacia("2027-02-10", 4), ["2027-02", "2027-01", "2026-12", "2026-11"]);
  assert.deepEqual(mesesHacia("", 4), []);
});

test("el_modulo_de_preguntas_no_guarda_nada_ni_toca_permisos", () => {
  const src = readFileSync(new URL("./preguntas.js", import.meta.url), "utf8");
  assert.ok(!/localStorage|supabase|setData|fetch\(/.test(src.replace(/\/\/[^\n]*/g, "")), "es puro: dice qué escribir, no lo escribe");
  assert.deepEqual(Object.keys(CLASES).sort(), ["banco", "destino", "etiqueta", "hectareas", "ingreso", "siembra", "socio"]);
});

test("cuantas_faltan_se_cuenta_con_las_suyas_y_si_no_tiene_con_las_del_campo", () => {
  assert.deepEqual(cuantasFaltan([{ id: "a" }, { id: "b" }, { id: "c", deOtro: "el agrónomo" }]), { mias: 2, cuantas: 2, delCampo: false });
  assert.deepEqual(cuantasFaltan([{ id: "c", deOtro: "el agrónomo" }, { id: "d", deOtro: "el agrónomo" }]), { mias: 0, cuantas: 2, delCampo: true }, "sin ninguna propia se dicen las que sabe mejor otra persona");
  assert.deepEqual(cuantasFaltan([]), { mias: 0, cuantas: 0, delCampo: false });
  assert.deepEqual(cuantasFaltan(null), { mias: 0, cuantas: 0, delCampo: false }, "sin lista no truena: no hay nada que preguntar");
});

// ── Los movimientos del banco sin explicación (6 dic) ──
const conBanco = () => {
  const d = rancho();
  d.egresos.push({ id: "eg1764000000000aa11bb2", fecha: "2026-11-27", concepto: "Muelles para la camioneta", proveedor: "REFACCIONES DE PRUEBA", monto: 2400, categoria: "mantenimiento" });
  d.estados_cuenta = [
    { id: "ec1", banco: "BANCO DE PRUEBA", cuenta: "••1234", periodo: "2026-11", confiable: true, movimientos: [
      { fecha: "2026-11-28", concepto: "SPEI REFACCIONES DE PRUEBA", cargo: 2400, abono: 0, saldo: 97600 },
      { fecha: "2026-11-29", concepto: "RETIRO CAJERO", cargo: 5000, abono: 0, saldo: 92600 },
      { fecha: "2026-11-30", concepto: "DEPOSITO", cargo: 0, abono: 800, saldo: 93400, explicacion: "Ya explicado" },
    ] },
    { id: "ec2", banco: "OTRO", cuenta: "••9999", periodo: "2026-11", confiable: false, movimientos: [{ fecha: "2026-11-29", concepto: "X", cargo: 10, abono: 0, saldo: 1 }] },
  ];
  return d;
};
const delBanco = (d) => preguntasDe(d, { rol: "admin", hoy: HOY }).filter(p => p.clase === "banco");

test("cada_movimiento_del_banco_sin_explicacion_se_vuelve_pregunta_solo_de_estados_que_cuadraron", () => {
  const l = delBanco(conBanco());
  assert.deepEqual(l.map(p => p.mov.concepto), ["RETIRO CAJERO", "SPEI REFACCIONES DE PRUEBA"], "del más reciente al más viejo; lo explicado y lo no confiable no se pregunta");
  assert.match(l[1].texto, /Salieron \$2,400 de BANCO DE PRUEBA ••1234 el 28 de noviembre: ¿qué fue\?/);
  assert.deepEqual(l[1].candidatos.map(c => c.id), ["eg1764000000000aa11bb2"], "propone lo capturado que cuadra…");
  assert.match(l[1].candidatos[0].porque, /importe exacto.*1 día/, "…y dice en qué se basa");
  assert.deepEqual(l[0].candidatos, [], "lo que no cuadra con nada no se inventa");
  assert.equal(delBanco(conBanco()).every(p => p.deOtro === null), true);
  assert.deepEqual(preguntasDe(conBanco(), { rol: "agronomo", hoy: HOY }).filter(p => p.clase === "banco"), [], "al agrónomo nada del banco");
  assert.equal(CLASES.banco.de.join(), "admin");
});

test("contestar_lo_del_banco_solo_anota_que_fue_y_el_movimiento_no_cambia", () => {
  const d = conBanco(), [retiro, spei] = delBanco(d), ahora = "2026-12-05T18:00:00Z";
  const r = contestar(spei, { tipo: "capturado", id: "eg1764000000000aa11bb2" }, { data: d, quien: MIGUE, hoy: HOY, ahora });
  assert.equal(r.ok, true, r.dice);
  const m = r.escribir[0].registro.movimientos[0];
  assert.deepEqual([m.fecha, m.concepto, m.cargo, m.saldo], ["2026-11-28", "SPEI REFACCIONES DE PRUEBA", 2400, 97600], "lo del banco queda igual");
  assert.deepEqual([m.conciliadoCon, m.tieneComprobante, m.anotadoPor, m.anotadoAl], ["eg1764000000000aa11bb2", false, "MIGUE DE PRUEBA", "contestar la pregunta del inicio"]);
  d.estados_cuenta[0] = r.escribir[0].registro;
  assert.deepEqual(delBanco(d).map(p => p.mov.concepto), ["RETIRO CAJERO"], "contestada, deja de salir sola");
  const p = contestar(delBanco(d)[0], { tipo: "personal" }, { data: d, quien: MIGUE, hoy: HOY, ahora });
  assert.equal(p.escribir[0].registro.movimientos[1].destino, "personal");
  assert.match(contestar(retiro, { tipo: "otro", texto: "  " }, { data: d, quien: MIGUE, hoy: HOY }).dice, /Escribe qué fue/);
  const o = contestar(retiro, { tipo: "otro", texto: "Retiro para la raya del sábado" }, { data: d, quien: MIGUE, hoy: HOY, ahora });
  assert.equal(o.escribir[0].registro.movimientos[1].explicacion, "Retiro para la raya del sábado");
  assert.equal(contestar(retiro, { tipo: "traspaso" }, { data: d, quien: MIGUE, hoy: HOY, ahora }).escribir[0].registro.movimientos[1].traspaso, true);
});

test("lo_del_banco_no_se_contesta_dos_veces_ni_sobre_un_renglon_que_ya_cambio_ni_con_un_registro_ya_ligado", () => {
  const d = conBanco(), [retiro, spei] = delBanco(d);
  assert.equal(contestar(spei, { tipo: "capturado", id: "eg1764000000000aa11bb2" }, { data: d, quien: FITO, hoy: HOY }).ok, false, "no es para el agrónomo");
  assert.match(contestar(retiro, { tipo: "capturado", id: "eg1764000000000aa11bb2" }, { data: d, quien: MIGUE, hoy: HOY }).dice, /ya no cuadra/, "un registro que no cuadra con ESE movimiento no se liga");
  const otra = conBanco(); otra.estados_cuenta[0].movimientos[0].explicacion = "Lo dijo alguien más";
  assert.match(contestar(spei, { tipo: "personal" }, { data: otra, quien: MIGUE, hoy: HOY }).dice, /ya lo explicó alguien/);
  const movida = conBanco(); movida.estados_cuenta[0].movimientos.unshift({ fecha: "2026-11-01", concepto: "OTRO", cargo: 1, abono: 0, saldo: 1 });
  assert.match(contestar(spei, { tipo: "personal" }, { data: movida, quien: MIGUE, hoy: HOY }).dice, /ya no está igual/);
  // Si el gasto ya quedó ligado a OTRO movimiento del banco, no se ofrece ni se acepta otra vez.
  const ligada = conBanco(); ligada.estados_cuenta[0].movimientos[2].conciliadoCon = "eg1764000000000aa11bb2";
  assert.deepEqual(delBanco(ligada).find(p => p.mov.concepto.startsWith("SPEI")).candidatos, []);
  assert.match(contestar(spei, { tipo: "capturado", id: "eg1764000000000aa11bb2" }, { data: ligada, quien: MIGUE, hoy: HOY }).dice, /ya no cuadra/);
});
