// LO QUE CLAUDE LE DA A LUIS PARA METER EN LA APP (src/paquete.js, src/paqueteOperaciones.js). Datos inventados.
// Lo que se cuida: que un texto copiado a medias no meta nada, que pegarlo dos veces no repita, que se diga todo antes de
// guardar, y que deshacerlo deje las cuentas exactamente como estaban.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeData } from "./normalizar.js";
import { nuevoEvento } from "./eventos.js";
import { nuevaSalida } from "./salidas.js";
import { resultadoDe, flujoDe } from "./cuentas.js";
import { sumarDinero, saldoCredito, vivos } from "./calculos.js";
import { leerPaquete, escribirPaquete, revisarPaquete, meterPaquete, deshacerPaquete, paquetesMetidos, loQueMetio, contarleAClaude, aplicarA } from "./paquete.js";
import { OPERACIONES_DE_PAQUETE } from "./paqueteOperaciones.js";

const LUIS = { id: "u1", nombre: "Luis de Prueba", rol: "admin" }, HOY = "2026-12-24", AHORA = "2026-12-24T18:00:00.000Z";
const paq = (...renglones) => escribirPaquete({ id: "prueba", titulo: "Una prueba", renglones });
const G = (mas = {}) => ({ op: "gasto", concepto: "Diésel", monto: 500, fecha: "2026-12-01", categoria: "otro", ...mas });

/* ════════════ EL TEXTO ════════════ */
test("un_paquete_se_lee_aunque_se_copie_con_lo_que_lo_rodea", () => {
  const t = paq(G(), G({ concepto: "Grúa", monto: 1200.5 })); assert.match(t, /^AGROGESTION 1 \| paquete: prueba \| titulo: Una prueba\n/); assert.match(t, /\nFIN \| renglones: 2 \| suma: 1700\.50 \| huella: [0-9a-f]{8}$/);
  const l = leerPaquete(`Aquí está, Luis:\r\n\r\n\`\`\`\r\n${t.replace(/\n/g, "\r\n").replace(/ \| /g, "\u00a0| ")}\r\n\`\`\`\r\nMe dices si quedó.`); assert.equal(l.ok, true, l.dice);
  assert.deepEqual([l.id, l.titulo, l.suma, l.aviso], ["prueba", "Una prueba", 1700.5, ""]); assert.deepEqual(l.renglones.map(r => [r.n, r.op, r.campos.concepto, r.campos.monto]), [[1, "gasto", "Diésel", 500], [2, "gasto", "Grúa", 1200.5]]);
  assert.match(leerPaquete("hola").dice, /no trae un paquete/); assert.match(leerPaquete("").dice, /Pega/);
});

test("si_se_copio_a_medias_no_se_mete_nada_y_dice_que_falta", () => {
  const t = paq(G(), G({ concepto: "Grúa", monto: 1200 }), G({ concepto: "Llanta", monto: 800 })), lineas = t.split("\n");
  assert.match(leerPaquete(lineas.slice(0, 3).join("\n")).dice, /no llegó hasta el final/); assert.match(leerPaquete([lineas[0], lineas[1], lineas[3], lineas[4]].join("\n")).dice, /trae 2 renglones y son 3/);
  assert.match(leerPaquete(t.replace("monto: 1200", "monto: 120")).dice, /suma \$1,420 y debe sumar \$2,500/); assert.match(leerPaquete(t.replace("AGROGESTION 1", "AGROGESTION 9")).dice, /versión más nueva/);
});

test("si_al_copiarlo_se_pegaron_los_renglones_en_uno_solo_se_entiende_igual", () => {
  const t = paq(G(), { op: "caja de la raya", dice: "De tomatillos", monto: 6200, fecha: "2026-11-14", fue: "venta", cultivo: "Tomatillo" }, { op: "deuda", de: "Fulano", dio: "dinero", concepto: "Lo de la deuda", monto: 1200.5, fecha: "2026-12-01" }), junto = `Aquí está: ${t.replace(/\n/g, " ")} Me dices.`;
  const l = leerPaquete(junto); assert.equal(l.ok, true, l.dice); assert.deepEqual([l.titulo, l.aviso, l.renglones.map(r => [r.op, r.mal])], ["Una prueba", "", [["gasto", ""], ["caja de la raya", ""], ["deuda", ""]]]); assert.equal(l.renglones[2].campos.concepto, "Lo de la deuda", "una palabra de un concepto no parte el renglón");
  assert.equal(leerPaquete(junto.replace(/caja de la raya.*?Tomatillo /, "")).ok, false, "y si falta un pedazo, sigue sin meter nada"); assert.equal(leerPaquete(junto.slice(0, junto.indexOf("FIN"))).ok, false);
});

test("si_alguien_le_cambio_algo_al_texto_se_avisa_antes_de_meterlo", () => {
  const l = leerPaquete(paq(G()).replace("Diésel", "Diésel del tractor")); assert.equal(l.ok, true); assert.match(l.aviso, /no es exactamente el que te di/);
});

test("lo_que_la_app_no_conoce_se_dice_en_su_renglon_y_no_se_tira_callado", () => {
  const mal = (r) => leerPaquete(paq(r)).renglones[0].mal;
  assert.match(mal({ op: "pagarle a todos", monto: 5 }), /no sabe hacer/); assert.match(mal(G({ kilometraje: "20" })), /no conoce "kilometraje"/); assert.match(mal(G({ concepto: "" })), /Falta "concepto"/);
  assert.match(mal(G({ fecha: "2026-13-40" })), /"fecha" no es una fecha/); assert.match(mal(G({ monto: "mucho" })), /"monto" no es una cantidad/); assert.match(mal(G({ categoria: "zapatos" })), /"categoria" tiene que ser/);
  const l = leerPaquete(paq(G()).replace("| monto: 500", "| monto: 500 | monto: 500").replace("suma: 500.00", "suma: 500.00")); assert.match(l.renglones[0].mal, /dos veces "monto"/);
  assert.equal(leerPaquete(paq(G({ monto: "$1,250.50", fecha: "01/12/2026" }))).renglones[0].campos.fecha, "2026-12-01", "y se entiende como se escribe aquí"); assert.equal(leerPaquete(paq(G({ monto: "$1,250.50" }))).suma, 1250.5);
});

test("cada_operacion_dice_su_nombre_y_sus_campos_y_ninguna_pide_un_dato_que_no_lee", () => {
  for (const [k, o] of Object.entries(OPERACIONES_DE_PAQUETE)) { assert.ok(o.nombre && typeof o.hacer === "function" && Object.keys(o.campos).length, k); assert.equal(k, k.toLowerCase()); const f = String(o.hacer); for (const c of Object.keys(o.campos)) assert.ok(f.includes(`c.${c}`) || f.includes("...c"), `${k}: el campo ${c} no se usa`); }
});

/* ════════════ UN RANCHO CHICO DONDE METERLOS ════════════ */
let k = 0; const ev = (tipo, fecha, datos) => nuevoEvento({ tipo, cuando: `${fecha}T18:00:00.000Z`, fecha, quien: LUIS, azar: (++k) / 1e6, datos });
const HOJA = { documento: "raya inventada.xlsx", hoja: "SEMANA 46", semana: { desde: "2026-11-09", hasta: "2026-11-14" } };
const RAYA = ev("historico_lote", "2026-11-20", { docId: "d1", documento: HOJA.documento, renglones: [
  { ...HOJA, clase: "caja_raya", renglon: 50, fecha: "2026-11-14", llave: "c:1", lado: "entrada", importe: 6200, concepto: "DE TOMATILLOS", monto: null },
  { ...HOJA, clase: "raya", renglon: 5, fecha: "2026-11-09", dia: "LUNES", llave: "r:5", actividad: "A16", ubicacion: "SF4", claves: ["A16", "SF4"], escrito: { actividad: "A16", ubicacion: "SF4" }, contraparte: "PEDRO INVENTADO", nombre: "PEDRO INVENTADO", monto: null, observacion: "" },
  { ...HOJA, clase: "raya_pago", renglon: 5, fecha: "2026-11-14", llave: "p:5", contraparte: "PEDRO INVENTADO", monto: 2000, abono: 0 },
  { ...HOJA, clase: "raya", renglon: 40, fecha: "2026-11-10", llave: "r:40", actividad: null, claves: [], escrito: { actividad: "CUADRILLA 2X350", ubicacion: "" }, observacion: "CUADRILLA 2X350", contraparte: "Cuadrilla Inventada", nombre: "Cuadrilla Inventada", monto: null },
  { ...HOJA, clase: "raya_pago", renglon: 40, fecha: "2026-11-14", llave: "p:40", contraparte: "Cuadrilla Inventada", monto: 700, abono: 0 } ] });
const SALIO = nuevaSalida({ datos: { cultivo: "Chile mirasol", parcelaId: "p1", cliente: "Cliente Inventado", contraAdelanto: true, pesadas: [{ neto: 1000 }], categorias: [{ categoria: "Primera", kg: 1000, precioKg: 90 }] }, quien: LUIS, cuando: "2026-11-10T18:00:00.000Z", fecha: "2026-11-10", id: "salida_bascula-hoja-x" }).evento;
const RANCHO = { ranchos: [{ id: "r1", nombre: "Rancho Uno" }, { id: "r2", nombre: "Rancho Dos" }], parcelas: [{ id: "p1", nombre: "San Felipe 4", ranchoId: "r1", hectareas: 5, cultivo: "Ajo" }, { id: "p2", nombre: "Naranjo", ranchoId: "r1" }, { id: "p3", nombre: "Naranjo", ranchoId: "r2" }],
  trabajadores: [{ id: "t1", nombre: "Pedro", sueldo_dia: 400, activo: true, modalidadPago: "destajo", sinPrestaciones: true }, { id: "t2", nombre: "Juan Uno", sueldo_dia: 400, activo: true }], cultivos: [{ id: "c1", nombre: "Chile mirasol", duracionDias: 150 }, { id: "c2", nombre: "Tomatillo", duracionDias: 90 }],
  maquinaria: [{ id: "m1", nombre: "Tractor azul" }], proveedores: [{ id: "pv1", nombre: "Refaccionaria Inventada" }], eventos: [RAYA, SALIO], egresos: [{ id: "eg9", fecha: "2026-11-01", concepto: "Prueba", monto: 4800, categoria: "otro", metodo: "efectivo" }] };
const crudo = () => structuredClone(RANCHO), ver = (c) => normalizeData(structuredClone(c));
const cuentas = (c) => { const d = ver(c), r = resultadoDe(d), f = flujoDe(d); return { vende: r.ingresos, cuesta: r.egresos, entra: f.ingresos, sale: f.egresos, debe: sumarDinero(vivos(d.creditos).map(x => saldoCredito(x).saldo)) }; };
const ctx = (c, mas = {}) => ({ data: ver(c), quien: LUIS, hoy: HOY, cuando: AHORA, permitido: () => true, ...mas });
// Meterlo de verdad: revisar, aplicar lo que quedó listo, y devolver los datos como quedarían.
const mete = (c, texto, mas = {}) => { const p = leerPaquete(texto); assert.equal(p.ok, true, p.dice); const r = meterPaquete(p, ctx(c, mas)); return { ...r, datos: r.ok ? aplicarA(c, r.ops) : c }; };
const mira = (c, texto, mas) => revisarPaquete(leerPaquete(texto), ctx(c, mas)).renglones;

/* ════════════ CADA COSA QUE SE PUEDE METER ════════════ */
// [ qué es, su renglón, lo que mueve (vende, cuesta, entra, sale, debe), lo que dice antes de guardar ]
const COSAS = [
  ["una deuda en dinero", { op: "deuda", de: "Cliente Inventado", dio: "dinero", concepto: "Adeudo", monto: 100000, fecha: "2026-10-30", se_paga: "cosecha" }, [0, 0, 100000, 0, 100000], /Se le deben \$100,000 a Cliente Inventado: Adeudo.*Dio dinero/],
  ["algo que dieron fiado", { op: "deuda", de: "Cliente Inventado", dio: "cosas", concepto: "Costales", monto: 1500, fecha: "2026-10-30", se_paga: "cosecha", para: "produccion", cultivo: "Chile mirasol" }, [0, 1500, 0, 0, 1500], /Costales.*no es dinero que entró.*cuenta como costo/],
  ["un gasto", { op: "gasto", concepto: "Diésel", monto: 500, fecha: "2026-12-01", categoria: "otro", pago: "efectivo" }, [0, 500, 0, 500, 0], /Gasto de \$500: Diésel/],
  ["un gasto fiado de una máquina", { op: "gasto", concepto: "Balero", monto: 480, fecha: "2026-12-01", categoria: "refacciones", maquina: "tractor AZUL", proveedor: "refaccionaria inventada", pago: "fiado", vence: "2027-01-01" }, [0, 480, 0, 0, 480], /Balero.*Tractor azul.*se queda a deber/],
  ["un ingreso", { op: "ingreso", concepto: "Venta de tomatillo", monto: 9000, fecha: "2026-12-02", categoria: "venta de cosecha", cultivo: "tomatillo", cliente: "Bodeguero" }, [9000, 0, 9000, 0, 0], /Entraron \$9,000: Venta de tomatillo/],
  ["qué fue un dinero de la caja de la raya", { op: "caja de la raya", dice: "De tomatillos", monto: 6200, fecha: "2026-11-14", fue: "venta", cultivo: "Tomatillo" }, [6200, 0, 0, 0, 0], /"DE TOMATILLOS" por \$6,200.*fue una venta de Tomatillo/],
  ["quién es un nombre de la raya", { op: "nombre de la raya", nombre: "Pedro Inventado", es: "Pedro" }, null, /PEDRO INVENTADO es Pedro/],
  ["alguien de la raya que ya no trabaja", { op: "nombre de la raya", nombre: "Pedro Inventado", es: "ya no trabaja aquí" }, null, /se da de alta como alguien que ya no trabaja/],
  ["dónde anduvo una cuadrilla", { op: "trabajo de la raya", de: "Cuadrilla Inventada", del: "2026-11-09", al: "2026-11-14", actividad: "Juntar", parcela: "San Felipe 4", cultivo: "Chile mirasol" }, [0, 0, 0, 0, 0], /Cuadrilla Inventada.*\$700.*Juntar en San Felipe 4 \(Chile mirasol\)/],
  ["lo que un trabajador ya debía", { op: "lo que debia", persona: "Juan Uno", monto: 3000, al: "2026-11-01", responde: "Luis" }, [0, 0, 0, 0, 0], /Juan Uno ya debía \$3,000/],
  ["una siembra", { op: "siembra", parcela: "san felipe 4", cultivo: "Tomatillo", fecha: "2026-11-07", hectareas: 2 }, [0, 0, 0, 0, 0], /Tomatillo en San Felipe 4.*7 nov 2026/],
  ["las hectáreas de una parcela", { op: "hectareas", parcela: "Naranjo — Rancho Dos", hectareas: 3.5 }, [0, 0, 0, 0, 0], /Naranjo.*3\.5 hectáreas/],
  ["una máquina", { op: "maquina", nombre: "Trilladora vieja", tipo: "cosechadora", valor: 250000, por_hora: 0 }, [0, 0, 0, 0, 0], /Trilladora vieja/],
  ["cuándo entró alguien a trabajar", { op: "entro a trabajar", persona: "Pedro", fecha: "2020-01-15" }, null, /Pedro trabaja aquí desde el 15 ene 2020/],
  ["cancelar una prueba", { op: "cancelar", que: "gasto", id: "eg9", monto: 4800, motivo: "Era de prueba" }, [0, -4800, 0, -4800, 0], /Se cancela el gasto de \$4,800 del 1 nov 2026: Prueba/],
  ["una nota", { op: "nota", texto: "Se revisó la cuenta del chile", parcela: "San Felipe 4" }, [0, 0, 0, 0, 0], /Nota en la bitácora/],
  ["una regla del rancho", { op: "regla", regla: "descanso_cortes", vale: "aparte" }, null, /Siempre son descanso/],
];
const cosa = (que) => COSAS.find(x => x[0] === que)[1];
for (const [que, renglon, mueve, dice] of COSAS) test(`se_mete_una_vez_se_dice_antes_y_se_deshace_completo: ${que}`, () => {
  const antes = crudo(), t = paq(renglon), a = cuentas(antes), [r] = mira(antes, t); assert.equal(r.estado, "lista", r.dice); assert.match(r.dice, dice);
  const m = mete(antes, t); assert.equal(m.ok, true, m.dice); const b = cuentas(m.datos); if (mueve) assert.deepEqual(Object.keys(b).map(x => sumarDinero(b[x], -a[x])), mueve);
  assert.deepEqual(mira(m.datos, t).map(x => x.estado), ["ya"], "pegarlo otra vez no lo repite"); assert.equal(mete(m.datos, t).ok, false, "y no hay nada que meter");
  const [h] = paquetesMetidos(ver(m.datos).eventos); assert.deepEqual([h.id, h.titulo, h.renglones, h.quien], ["prueba", "Una prueba", 1, "Luis de Prueba"]);
  const l = loQueMetio(h.evento, ver(m.datos)); assert.deepEqual(l.map(x => [x.renglon, x.cancelado]), [[1, false]]); assert.doesNotMatch(l[0].dice, /undefined|null|NaN|\bUn registro\b/); assert.ok(l[0].dice.length > 8, l[0].dice);
  const u = deshacerPaquete(h.evento, { ...ctx(m.datos), motivo: "Me equivoqué" }); assert.equal(u.ok, true, u.dice); assert.deepEqual(u.quedan, []); const c = aplicarA(m.datos, u.ops); assert.deepEqual(cuentas(c), a, "las cuentas quedan como estaban");
  assert.equal(paquetesMetidos(ver(c).eventos).length, 0); const [otra] = mira(c, t); assert.equal(otra.estado, "lista", "y se puede volver a meter"); const d = mete(c, t); assert.equal(d.ok, true, d.dice); assert.deepEqual(cuentas(d.datos), b);
});

test("todo_lo_que_se_mete_dice_de_que_paquete_salio_y_quien_lo_metio", () => {
  const m = mete(crudo(), paq(G(), COSAS[0][1])), nuevos = m.ops.filter(o => o.tipo === "add" && o.sec !== "proveedores");
  for (const o of nuevos) { const x = o.sec === "eventos" ? o.item.datos : o.item; if (o.item.tipo !== "paquete_metido") assert.deepEqual([x.dePaquete.id, typeof x.dePaquete.renglon], ["prueba", "number"]); assert.equal((o.item.quien || o.item.registradoPor).nombre, "Luis de Prueba"); }
  const e = m.ops.find(o => o.item?.tipo === "paquete_metido").item; assert.deepEqual([e.datos.titulo, e.datos.renglones, e.datos.hechos.length], ["Una prueba", 2, nuevos.length], "queda un hecho con todo lo que se metió (también la ficha del cliente)");
});

/* ════════════ LO QUE NO SE METE SOLO ════════════ */
test("lo_que_ya_alguien_capturo_por_su_lado_se_dice_y_solo_entra_si_luis_dice_que_es_otro", () => {
  const c = crudo(); c.egresos.push({ id: "egX", fecha: "2026-12-02", concepto: "Combustible", monto: 500, categoria: "otro", metodo: "efectivo" });
  const t = paq(G(), G({ concepto: "Grúa", monto: 900 })), r = mira(c, t); assert.deepEqual(r.map(x => x.estado), ["parecida", "lista"]); assert.match(r[0].porque, /Combustible/);
  const m = mete(c, t); assert.deepEqual([m.metidos, m.datos.egresos.length], [1, 3], "sólo entra el que no se parece"); const s = mete(c, t, { con: new Set([1]) }); assert.equal(s.datos.egresos.length, 4, "si dice que es otro, entra");
  const sin = mete(c, t, { sin: new Set([2]) }); assert.equal(sin.ok, false, "y el que se despalomea no entra"); assert.match(sin.dice, /nada/i);
});

test("un_renglon_que_no_se_puede_no_detiene_a_los_demas_y_dice_por_que", () => {
  const r = mira(crudo(), paq({ op: "siembra", parcela: "Naranjo", cultivo: "Tomatillo", fecha: "2026-11-07" }, { op: "siembra", parcela: "Las Palmas", cultivo: "Tomatillo", fecha: "2026-11-07" }, { op: "siembra", parcela: "San Felipe 4", cultivo: "Aguacate", fecha: "2026-11-07" }, { op: "cancelar", que: "gasto", id: "eg9", monto: 48, motivo: "x" }, { op: "caja de la raya", dice: "DE NADA", monto: 1, fecha: "2026-11-14", fue: "venta" }, { op: "entregado", a: "Cliente Inventado" }, G()));
  assert.deepEqual(r.map(x => x.estado), ["mal", "mal", "mal", "mal", "mal", "mal", "lista"]); assert.match(r[0].porque, /Hay 2 parcelas.*Rancho Uno.*Rancho Dos/); assert.match(r[1].porque, /No hay una parcela/); assert.match(r[2].porque, /No hay un cultivo/); assert.match(r[3].porque, /es de \$4,800 y el paquete dice \$48/); assert.match(r[4].porque, /no hay un renglón/i); assert.match(r[5].porque, /no tiene ninguna deuda/i);
});

test("donde_trabajo_lo_que_la_raya_no_dice_solo_llena_lo_que_falta_y_dice_cuanto_es", () => {
  const T = (mas) => mira(crudo(), paq({ op: "trabajo de la raya", de: "Cuadrilla Inventada", del: "2026-11-09", al: "2026-11-14", actividad: "Juntar", ...mas }))[0];
  assert.match(T({}).porque, /dónde fue/); assert.match(T({ donde: "bodega", cultivo: "Tomatillo" }).dice, /Juntar en la bodega \(Tomatillo\)/); assert.match(T({ cultivo: "Tomatillo" }).dice, /Juntar de Tomatillo, sin saber en qué parcela/); assert.match(T({ donde: "general" }).dice, /general del rancho/);
  assert.match(T({ de: "Pedro Inventado", cultivo: "Tomatillo" }).porque, /no hay nada/i, "sus días sí dicen dónde fueron"); assert.match(T({ del: "2026-01-01", al: "2026-01-06", cultivo: "Tomatillo" }).porque, /no hay nada/i); assert.match(T({ actividad: "Zarandear", cultivo: "Tomatillo" }).avisos[0], /"Zarandear" no está en el catálogo/);
  const m = mete(crudo(), paq({ op: "trabajo de la raya", de: "Cuadrilla Inventada", del: "2026-11-09", al: "2026-11-14", actividad: "Juntar", parcela: "San Felipe 4" })), a = ver(m.datos).actividadesContables.find(x => x.trabajadorNombre === "Cuadrilla Inventada"); assert.deepEqual([a.tipo, a.parcelaId, a.costoTotal], ["Juntar", "p1", 700]);
});

test("si_se_dice_de_una_sola_persona_dice_lo_suyo_y_no_lo_de_todos_los_que_no_traen_sus_dias", () => {
  const sinDias = (contraparte, renglon, monto) => ({ ...HOJA, clase: "raya_pago", renglon, fecha: "2026-11-14", llave: `p:${renglon}`, contraparte, monto, abono: 0 }), c = crudo();
  c.eventos.push(ev("historico_lote", "2026-11-21", { docId: "d2", documento: "otra raya inventada.xlsx", renglones: [sinDias("MARIA INVENTADA", 61, 1000), sinDias("JOSE INVENTADO", 62, 1500)].map(x => ({ ...x, documento: "otra raya inventada.xlsx" })) }));
  const T = (de) => mira(c, paq({ op: "trabajo de la raya", de, del: "2026-11-09", al: "2026-11-14", actividad: "Juntar", cultivo: "Tomatillo" }))[0];
  assert.match(T("María Inventada").dice, /\$1,000 que la hoja no dice/); assert.match(T("los que no traen sus días").dice, /\$2,500 que la hoja no dice/);
  const de = (d, n) => ver(d).actividadesContables.find(x => x.trabajadorNombre === n), m = mete(c, paq({ op: "trabajo de la raya", de: "María Inventada", del: "2026-11-09", al: "2026-11-14", actividad: "Juntar", cultivo: "Tomatillo" })).datos;
  assert.deepEqual([de(m, "MARIA INVENTADA").cultivo, de(m, "JOSE INVENTADO").cultivo || ""], ["Tomatillo", ""], "y a los demás no los mueve");
});

test("una_factura_no_entra_dos_veces_aunque_ya_se_haya_capturado_por_otro_lado_y_su_abono_va_a_ella", () => {
  const F1 = "6f9619ff-8b86-d011-b42d-00c04fc964ff", F2 = "AAAAAAAA-0000-4000-8000-000000000002", conFactura = (mas) => G({ proveedor: "Fertilizantes Inventados", concepto: "Urea", monto: 9000, categoria: "insumos", destino: "produccion", ...mas });
  assert.match(mira(crudo(), paq(conFactura({ factura: "123" })))[0].porque, /folio fiscal/);
  const c = crudo(); c.egresos.push({ id: "eg-xml", fecha: "2026-10-02", concepto: "UREA 46", monto: 9000, categoria: "insumos", uuid: F1.toUpperCase(), proveedor: "FERTILIZANTES INVENTADOS SA DE CV" });
  assert.equal(mira(c, paq(conFactura({ factura: F1 })))[0].estado, "ya", "la subieron en XML, otro día y con otro nombre");
  const m = mete(crudo(), paq(conFactura({ factura: F1 }), conFactura({ factura: F2, pago: "fiado", monto: 4000 }), conFactura({ concepto: "Sulfato", factura: "bbbbbbbb-0000-4000-8000-000000000003", pago: "fiado", monto: 4000 }))), e = m.datos.egresos.filter(x => x.uuid);
  assert.deepEqual(e.map(x => [x.uuid, x.tieneComprobanteFiscal]), [[F1.toUpperCase(), true], [F2, true], ["BBBBBBBB-0000-4000-8000-000000000003", true]]);
  const r = mete(m.datos, paq({ op: "abono", a: "Fertilizantes Inventados", monto: 4000, fecha: "2026-12-10", factura: "BBBBBBBB-0000-4000-8000-000000000003" })); assert.deepEqual(r.datos.creditos.map(x => [x.concepto, vivos(x.abonos).length]), [["Urea", 0], ["Sulfato", 1]]);
  assert.match(mira(m.datos, paq({ op: "abono", a: "Fertilizantes Inventados", monto: 4000, fecha: "2026-12-10", factura: F1 }))[0].porque, /no tiene ninguna deuda/i, "la que se pagó de contado no se debe");
});

test("lo_que_dieron_en_cosas_dice_para_que_fue_y_lo_que_no_se_sabe_no_se_cuenta_callado", () => {
  const cosas = (mas) => ({ op: "deuda", de: "Cliente Inventado", dio: "cosas", concepto: "Costales", monto: 1500, fecha: "2026-10-30", ...mas }), una = (r) => mira(crudo(), paq(r))[0];
  assert.equal(una(cosas()).estado, "mal", "sin decir para qué fue, los costos del año no lo verían"); assert.match(una(cosas()).porque, /para qué fue/);
  assert.match(una(cosas({ para: "almacen" })).dice, /cuando se use/); assert.match(una(cosas({ para: "general" })).dice, /gasto general/); assert.match(una(cosas({ maquina: "Tractor azul" })).dice, /cuenta de Tractor azul/); assert.match(una(cosas({ parcela: "San Felipe 4" })).dice, /costo de San Felipe 4/);
  const g = una(G({ categoria: "insumos" })); assert.equal(g.estado, "lista"); assert.match(g.avisos[0], /no cuenta en los costos hasta que se diga/);
  for (const mas of [{ destino: "produccion" }, { parcela: "San Felipe 4" }, { maquina: "Tractor azul" }]) assert.deepEqual(una(G({ categoria: "insumos", ...mas })).avisos, []);
});

test("lo_sensible_no_se_mete_sin_el_permiso_de_la_cuenta", () => {
  const r = mira(crudo(), paq(cosa("lo que un trabajador ya debía"), cosa("una regla del rancho")), { permitido: () => false }); assert.deepEqual(r.map(x => x.estado), ["mal", "mal"]); for (const x of r) assert.match(x.porque, /permiso/i);
});

/* ════════════ UN PAQUETE COMPLETO ════════════ */
const CHILE = [["dinero", "Adeudo", 60000, "2026-10-30"], ["dinero", "Préstamo", 50000, "2026-10-31"], ["cosas", "Costales", 1500, "2026-10-30"]].map(([dio, concepto, monto, fecha]) => ({ op: "deuda", de: "Cliente Inventado", dio, concepto, monto, fecha, se_paga: "cosecha", ...(dio === "cosas" ? { para: "produccion" } : {}) }));
test("las_deudas_del_cliente_y_lo_que_ya_se_le_entrego_entran_en_un_solo_paquete", () => {
  const t = paq(...CHILE, { op: "entregado", a: "Cliente Inventado", monto: 90000 }), antes = crudo(), a = cuentas(antes), r = mira(antes, t); assert.deepEqual(r.map(x => x.estado), ["lista", "lista", "lista", "lista"], r.map(x => x.porque).join()); assert.match(r[3].dice, /se le bajan \$90,000.*Se le quedan debiendo \$21,500/);
  const m = mete(antes, t), b = cuentas(m.datos); assert.deepEqual(Object.keys(b).map(x => sumarDinero(b[x], -a[x])), [0, 1500, 110000, 0, 21500]);
  assert.deepEqual([m.datos.proveedores.length, m.datos.creditos.length], [2, 3], "una sola ficha para el cliente"); assert.deepEqual(m.datos.creditos.map(c => saldoCredito(c).saldo).sort((x, y) => x - y), [0, 0, 21500], "lo entregado paga primero lo del 30 de octubre, y lo que falta queda en el préstamo");
  assert.deepEqual(mira(m.datos, t).map(x => x.estado), ["ya", "ya", "ya", "ya"]);
  const u = deshacerPaquete(paquetesMetidos(ver(m.datos).eventos)[0].evento, { ...ctx(m.datos), motivo: "No era así" }), c = aplicarA(m.datos, u.ops); assert.deepEqual(cuentas(c), a); assert.equal(c.creditos.every(x => x.cancelado && /No era así/.test(x.motivoCancelacion)), true, "el dinero no se borra: se cancela con su motivo");
  const otra = mete(c, t); assert.equal(otra.ok, true, otra.dice); assert.deepEqual(cuentas(otra.datos), b, "y se puede meter de nuevo");
});
test("si_se_deja_fuera_un_renglon_los_que_dependen_de_el_se_vuelven_a_calcular", () => {
  const t = paq(...CHILE, { op: "entregado", a: "Cliente Inventado" }), r = mira(crudo(), t, { sin: new Set([2]) }); assert.match(r[3].dice, /28,500 de más/); const cruza = paq(...CHILE, { op: "entregado", a: "Cliente Inventado", monto: 70000 }); assert.match(mira(crudo(), cruza)[3].porque, /hay \$90,000 por bajarle y el paquete dice \$70,000/);
});
test("al_deshacer_se_respeta_lo_que_alguien_ya_hizo_despues", () => {
  const m = mete(crudo(), paq(CHILE[0], { op: "hectareas", parcela: "San Felipe 4", hectareas: 7 }, { op: "maquina", nombre: "Bomba nueva", tipo: "bomba" })), d = m.datos;
  const cr = d.creditos[0]; d.creditos[0] = { ...cr, abonos: [{ id: "abX", fecha: HOY, tipo: "dinero", monto: 100 }] }; d.parcelas[0] = { ...d.parcelas[0], hectareas: 9 }; const mq = d.maquinaria.find(x => x.nombre === "Bomba nueva"); d.egresos.push({ id: "egZ", fecha: HOY, monto: 5, concepto: "Empaque", vehiculoId: mq.id, categoria: "refacciones" });
  const u = deshacerPaquete(paquetesMetidos(ver(d).eventos)[0].evento, { ...ctx(d), motivo: "x" }), c = aplicarA(d, u.ops); assert.deepEqual([c.creditos[0].cancelado, c.parcelas[0].hectareas, c.maquinaria.length], [undefined, 9, 2]); assert.equal(u.quedan.length, 3); assert.match(u.quedan.join(" "), /ya tiene algo registrado.*alguien la cambió.*ya tiene abonos/s);
});

test("un_abono_del_paquete_baja_la_deuda_mas_vieja_y_no_puede_ser_mas_de_lo_que_se_debe", () => {
  const c = crudo(); c.creditos = [{ id: "cr2", concepto: "Fertilizante", proveedorId: "pv1", monto: 9000, fecha: "2026-11-05", recibido: "cosas", abonos: [], estado: "activo" }, { id: "cr1", concepto: "Semilla", proveedorId: "pv1", monto: 1000, fecha: "2026-10-05", recibido: "cosas", abonos: [{ id: "x", monto: 300, fecha: "2026-11-01" }], estado: "activo" }];
  const A = (mas) => paq({ op: "abono", a: "refaccionaria INVENTADA", monto: 700, fecha: "2026-12-10", ...mas }), a = cuentas(c), [r] = mira(c, A()); assert.match(r.dice, /Deuda: Semilla; quedan \$0/); assert.match(mira(c, A({ monto: 701 }))[0].porque, /se le deben \$700/); assert.match(mira(c, A({ de: "Fertilizante", monto: 5000 }))[0].dice, /quedan \$4,000/);
  assert.deepEqual([mira(c, A({ monto: 300, fecha: "2026-11-02" }))[0].estado, mira(c, A({ a: "Nadie" }))[0].estado], ["parecida", "mal"]);
  const m = mete(c, A()), d = m.datos.creditos.find(x => x.id === "cr1"); assert.deepEqual([d.estado, d.abonos.length, sumarDinero(cuentas(m.datos).sale, -a.sale)], ["pagado", 2, 700]); assert.deepEqual(mira(m.datos, A()).map(x => x.estado), ["ya"]);
  const u = deshacerPaquete(paquetesMetidos(ver(m.datos).eventos)[0].evento, { ...ctx(m.datos), motivo: "no fue" }), v = aplicarA(m.datos, u.ops); assert.deepEqual(cuentas(v), a); assert.equal(v.creditos.find(x => x.id === "cr1").abonos.length, 2, "el abono queda tachado, no se borra"); assert.deepEqual(cuentas(mete(v, A()).datos), cuentas(m.datos));
});
test("cancelar_un_hecho_del_historial_se_puede_y_al_deshacer_se_dice_que_no_regresa_solo", () => {
  const t = paq({ op: "cancelar", que: "registro", id: SALIO.id, motivo: "Se capturó de prueba" }), m = mete(crudo(), t); assert.equal(m.ok, true, m.dice); assert.equal(sumarDinero(cuentas(m.datos).vende, -cuentas(crudo()).vende), -90000); assert.deepEqual(mira(m.datos, t).map(x => x.estado), ["ya"]);
  const u = deshacerPaquete(paquetesMetidos(ver(m.datos).eventos)[0].evento, { ...ctx(m.datos), motivo: "x" }); assert.match(u.quedan.join(), /no regresa solo/);
  assert.match(deshacerPaquete(u.ops.at(-1).item, { ...ctx(m.datos), motivo: "x" }).dice, /ya se había deshecho/); assert.match(deshacerPaquete(m.evento, ctx(m.datos)).dice, /por qué/);
});
test("el_mismo_paquete_metido_en_dos_aparatos_sin_senal_es_lo_mismo_y_no_se_duplica", () => {
  const t = paq(CHILE[0], CHILE[2], G({ pago: "fiado", proveedor: "Gasolinera Inventada" })), ids = (m) => m.ops.filter(o => o.item.tipo !== "paquete_metido").map(o => `${o.sec}|${o.item.id}`); assert.deepEqual(ids(mete(crudo(), t)), ids(mete(crudo(), t, { cuando: "2026-12-24T19:00:00.000Z" })), "los mismos identificadores, también las fichas");
});
test("dos_renglones_iguales_del_paquete_son_dos_cosas", () => {
  const t = paq(G(), G()), m = mete(crudo(), t); assert.deepEqual([m.metidos, m.datos.egresos.length], [2, 3]); assert.deepEqual(mira(m.datos, t).map(x => x.estado), ["ya", "ya"]);
});
test("lo_que_se_le_cuenta_a_claude_sale_de_los_registros_y_dice_lo_que_ya_se_cancelo", () => {
  const m = mete(crudo(), paq(G(), COSAS[3][1], ...CHILE, { op: "entregado", a: "Cliente Inventado" })), p = paquetesMetidos(ver(m.datos).eventos)[0], t = contarleAClaude(p, ver(m.datos));
  assert.match(t, /^Metido en AgroGestión el 24 dic 2026: "Una prueba" \(prueba\), 6 de 6\.\n1\. Gasto: Diésel, \$500, del 1 dic 2026\n2\. Deuda con Refaccionaria Inventada: Balero, \$480, del 1 dic 2026 \(y su gasto\)\n3\. Deuda con Cliente Inventado: Adeudo, \$60,000/); assert.match(t, /\n6\. A Cliente Inventado se le bajaron \$90,000 de su deuda$/);
  const d = structuredClone(m.datos), g = d.egresos.find(x => x.concepto === "Diésel"); Object.assign(g, { cancelado: true, motivoCancelacion: "No era" }); assert.deepEqual(loQueMetio(p.evento, ver(d)).slice(0, 2).map(x => x.cancelado), [true, false]); assert.match(contarleAClaude(p, ver(d)), /1\. Gasto: Diésel.*ya está cancelado/);
  assert.match(loQueMetio(p.evento, ver({ ...d, egresos: [], creditos: [], proveedores: [] }))[0].dice, /ya no está/);
});
test("el_hecho_que_guarda_que_se_metio_no_lleva_cantidades_ni_nombres_porque_le_llega_a_quien_no_ve_las_deudas", () => {
  const m = mete(crudo(), paq(...CHILE, { op: "entregado", a: "Cliente Inventado" }, cosa("lo que un trabajador ya debía"), G())), t = JSON.stringify(m.evento); assert.ok(m.evento.datos.hechos.length > 5);
  for (const x of ["60000", "60,000", "50000", "90000", "Cliente Inventado", "Adeudo", "Costales", "Juan", "3000", "Diésel"]) assert.ok(!t.includes(x), x);
});
/* ════════════ LA GUÍA ════════════ */
test("la_guia_de_los_paquetes_dice_todas_las_operaciones_con_sus_datos_y_su_ejemplo_se_puede_pegar", () => {
  const guia = readFileSync(new URL("../docs/PAQUETES.md", import.meta.url), "utf8"), filas = new Map([...guia.matchAll(/^\| `([^`]+)` \| (.+?) \| (.+) \|$/gm)].map(m => [m[1], m[2]]));
  assert.deepEqual([...filas.keys()].sort(), Object.keys(OPERACIONES_DE_PAQUETE).sort(), "ni falta una operación ni sobra otra");
  for (const [op, o] of Object.entries(OPERACIONES_DE_PAQUETE)) {
    const datos = new Map([...filas.get(op).matchAll(/`([^`]+)`(\\\*)?/g)].map(m => [m[1], !!m[2]]).filter(([k]) => o.campos[k.replace(/ /g, "_")]));
    assert.deepEqual([...datos.keys()].sort(), Object.keys(o.campos).map(k => k.replace(/_/g, " ")).sort(), op); for (const [k, si] of datos) assert.equal(si, o.campos[k.replace(/ /g, "_")].si, `${op}: «${k}» ${si ? "no" : "sí"} es obligatorio`);
  }
  const ejemplo = guia.match(/```\n(AGROGESTION[\s\S]+?)```/)[1], l = leerPaquete(ejemplo); assert.equal(l.ok, true, l.dice); assert.deepEqual(l.renglones.map(r => r.mal), ["", ""]); assert.equal(l.aviso, "", "sin huella no avisa de nada");
});
