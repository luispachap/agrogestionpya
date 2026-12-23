// LA CUENTA DE CADA MÁQUINA (src/equipos.js; Luis y Migue, 23 dic). Datos inventados.
import test from "node:test";
import assert from "node:assert/strict";
import { maquinaDeTexto, tipoDeNombre, descomponer, repararMaquina, descomposturasDe, diasParada, reparacionesDeRaya, ligarDeRaya, cuentasDeMaquinas, totalesDeMaquinas, hojaDeMaquinas } from "./equipos.js";
import { cancelarEvento } from "./eventos.js";
import { sumarDinero } from "./calculos.js";
const Q = { id: "u1", nombre: "ADMIN", rol: "admin" }, HOY = "2026-12-23", TR = { id: "m1", nombre: "Tractor alto con cabina", tipo: "tractor" }, CAM = { id: "m2", nombre: "Camioneta azul", tipo: "vehiculo", valor_reposicion: 100000 };
let n = 0; const az = () => (++n) / 1000, C = (f) => `${f}T15:00:00Z`;
const rompe = (evs, maquina, fecha, extra = {}) => { const r = descomponer({ eventos: evs, maquina, falla: "la bomba", fecha, hoy: HOY, quien: Q, cuando: C(fecha), azar: az(), ...extra }); assert.ok(r.ok, r.dice); evs.push(r.evento); return r.evento; };
const queda = (evs, id, fecha) => { const r = repararMaquina({ descompostura: descomposturasDe(evs).find(d => d.id === id), fecha, queSeHizo: "se cambió", hoy: HOY, quien: Q, cuando: C(fecha), azar: az() }); assert.ok(r.ok, r.dice); evs.push(r.evento); };
const cuentas = (x) => cuentasDeMaquinas({ maquinaria: [TR, CAM], desde: "2025-12-24", hasta: HOY, ...x });

test("lo_escrito_en_la_raya_dice_que_maquina_se_arreglo_aunque_venga_mal_escrito", () => {
  const casos = { "GO1 TRAC ALTO CON CAVINA": "Tractor alto con cabina", "GO1 TRC ALTO CON CAVINA": "Tractor alto con cabina", "GO1 TRAC ALTO CON C": "Tractor alto con cabina", "GO1 TRAC ALTO CONK": "Tractor alto con cabina", "GO1 TRC CON CABINA ALTO": "Tractor alto con cabina", "GO1 ALTO CON CAVINA": "Tractor alto con cabina", "ARREGLA TRACTOR ALTO CON CABINA": "Tractor alto con cabina",
    "G01 TRAC ALTO SIN CA": "Tractor alto sin cabina", "GO1 TRAC ALTO SIN": "Tractor alto sin cabina", "G01 TRC ALTO SIN CAVINA": "Tractor alto sin cabina", "GO 1 TRAC ALTO": "Tractor alto", "GO1 TRAC 90": "Tractor 90", "GO1 TRACTOR 90": "Tractor 90", "G01 TRACTOR AZUL": "Tractor azul", "BANDA PARA TRAC AZUL": "Tractor azul", "GO1 TRAC 110 CAVINA": "Tractor 110 con cabina",
    "GO1 SENBRADORA D AJO": "Sembradora de ajo", "GO1 SEMBRADORA DE AJOS": "Sembradora de ajo", "GO1 MANAGEDORA DE CARRERA": "Manojeadora de carrera", "GO1 MANOJEADORAS": "Manojeadora", "GO1 AFLOJADORA D AJOS": "Aflojadora", "GO1 SUR SUELO": "Subsuelo", "GO1 MOLINO": "Molino", "GO1 SUBURBAN": "Suburban", "GO1 RAM AZUL": "Ram azul", "DE TORNILLOS PARA DESBARADORA": "Desvaradora", "BALEROS PARA REMOLQUE": "Remolque", "ARREGLA BANANA": "Banana" };
  for (const [t, m] of Object.entries(casos)) assert.equal(maquinaDeTexto(t), m, t);
  for (const t of ["GO1", "MECANICO"]) assert.equal(maquinaDeTexto(t), "?", `${t}: se reparó algo, no dice qué`);
  for (const t of ["REPARA TARIMAS", "ARREGLA TARIMAS", "ARREGLA TUBERIA", "TRILLAR", "TRILLA FRIJOL", "ARRIMA MANOJEADORA", "TRCTOR", "REPARAR", "DESHIERBE", ""]) assert.equal(maquinaDeTexto(t), "", `${t}: no es arreglar una máquina`);
  assert.equal(tipoDeNombre("Tractor azul"), "tractor"); assert.equal(tipoDeNombre("Suburban"), "vehiculo"); assert.equal(tipoDeNombre("Traila gris"), "remolque");
});
test("una_maquina_parada_no_se_descompone_otra_vez_y_no_queda_antes_de_descomponerse", () => {
  const evs = [], d = rompe(evs, TR, "2026-12-10");
  assert.match(descomponer({ eventos: evs, maquina: TR, falla: "otra", fecha: HOY, hoy: HOY, quien: Q, cuando: C(HOY) }).dice, /ya está descompuesta/);
  assert.equal(descomponer({ eventos: [], maquina: TR, falla: "x", fecha: "2026-12-24", hoy: HOY, quien: Q, cuando: C(HOY) }).ok, false, "no se descompone mañana");
  assert.equal(repararMaquina({ descompostura: descomposturasDe(evs)[0], fecha: "2026-12-09", hoy: HOY, quien: Q, cuando: C(HOY) }).ok, false);
  queda(evs, d.id, "2026-12-15"); assert.equal(descomposturasDe(evs)[0].hasta, "2026-12-15");
  const c = cancelarEvento(evs[1], { motivo: "todavía no quedaba", quien: Q, cuando: C(HOY) }); assert.equal(descomposturasDe([evs[0], c.evento])[0].hasta, null, "cancelar «ya quedó» la regresa a descompuesta");
});
test("los_dias_parada_no_se_cuentan_dos_veces_y_una_falla_que_no_la_para_no_cuenta", () => {
  const evs = []; const a = rompe(evs, TR, "2026-12-01"); queda(evs, a.id, "2026-12-05");                    // 1, 2, 3 y 4
  const b = rompe(evs, TR, "2026-12-08"); queda(evs, b.id, "2026-12-08");                                    // el mismo día: uno
  rompe(evs, TR, "2026-12-10", { parada: false });                                                           // con falla, pero trabaja
  assert.equal(diasParada(descomposturasDe(evs), "2026-11-01", HOY).size, 5);
  assert.equal(diasParada(descomposturasDe(evs), "2026-12-03", HOY).size, 3, "sólo lo de dentro del periodo");
  rompe(evs, TR, "2026-12-20"); assert.equal(diasParada(descomposturasDe(evs), "2026-11-01", HOY).size, 9, "si sigue parada cuenta hasta hoy");
});
test("cada_peso_entra_una_vez_y_reparar_va_aparte_de_usarla", () => {
  const partes = [{ vehiculoId: "m1", fecha: "2026-12-02", trabajadorId: "t1", actividad: "Rastreo", minutos: 480, monto: 400, beneficiaId: "p1" }, { vehiculoId: "m1", fecha: "2026-12-03", trabajadorId: "t2", actividad: "Reparar la máquina", minutos: 480, monto: 350 }];
  const consumos = [{ destino: { tipo: "vehiculo", id: "m1" }, fecha: "2026-12-02", articulo: "Diésel", categoria: "combustible", cantidad: 40, unidad: "L", costo: 1000 }, { destino: { tipo: "vehiculo", id: "m1" }, fecha: "2026-12-03", articulo: "Filtro", categoria: "refaccion", cantidad: 1, unidad: "pza", costo: 250.5 }];
  const egresos = [{ id: "e1", fecha: "2026-12-03", vehiculoId: "m1", concepto: "Taller: bomba", categoria: "servicios", monto: 3000 }, { id: "e2", fecha: "2026-12-04", vehiculoId: "m1", concepto: "Seguro anual", categoria: "administrativo", monto: 900 }, { id: "e3", fecha: "2026-12-04", vehiculoId: "m1", concepto: "Doble", categoria: "servicios", monto: 777, cancelado: { motivo: "x" } }];
  const c = cuentas({ partes, consumos, egresos }).find(x => x.id === "m1");
  assert.deepEqual(c.por, { refacciones: 3250.5, manoReparacion: 350, combustible: 1000, operador: 400, fijo: 900, renta: 0 });
  assert.equal(c.reparacion, 3600.5); assert.equal(c.total, 5900.5, "lo cancelado no cuenta"); assert.equal(c.total, sumarDinero(...c.renglones.map(r => r.monto)));
  assert.equal(c.diasTrabajo, 1, "el día que la arreglaron no es día de trabajo"); assert.equal(c.horas, 8); assert.equal(c.veces, 1);
});
test("la_raya_de_antes_se_liga_a_su_maquina_por_el_nombre_o_por_lo_que_se_diga_y_no_se_pierde_nada", () => {
  const R = (fecha, escrito, costoMO) => ({ fecha, costoMO, trabajadorNombre: "ANA INVENTADA", _deRaya: { escrito } });
  const raya = [R("2026-05-04", "GO1 TRAC ALTO CON CAVINA", 300), R("2026-05-05", "GO1 TRC ALTO CON C", 300), R("2026-06-10", "GO1 TRAC ALTO", 310), R("2026-06-11", "GO1 RAM AZUL", 200), R("2026-06-12", "MECANICO", 500), R("2026-06-12", "DESHIERBE", 250)];
  const antes = reparacionesDeRaya({ actividades: raya, maquinaria: [TR, CAM] });
  assert.deepEqual(antes.nombres.map(x => [x.nombre, x.dias, x.monto, x.maquinaId]), [["Tractor alto con cabina", 2, 600, "m1"], ["Tractor alto", 1, 310, null], ["Ram azul", 1, 200, null]]); assert.deepEqual(antes.sinDecir, { dias: 1, monto: 500 });
  const evs = [ligarDeRaya({ nombre: "Tractor alto", maquinaId: "m1", quien: Q, cuando: C(HOY), fecha: HOY, azar: az() }), ligarDeRaya({ nombre: "Ram azul", maquinaId: "m2", quien: Q, cuando: C(HOY), fecha: HOY, azar: az() })];
  const c = cuentas({ raya, eventos: evs }); assert.equal(c.find(x => x.id === "m1").por.manoReparacion, 910); assert.equal(c.find(x => x.id === "m2").reparacion, 200);
  assert.equal(c.find(x => x.id === "m1").veces, 2, "dos días seguidos son una reparación");
  evs.push(ligarDeRaya({ nombre: "Ram azul", maquinaId: null, quien: Q, cuando: C(HOY).replace("15:", "16:"), fecha: HOY, azar: az() })); assert.equal(cuentas({ raya, eventos: evs }).find(x => x.id === "m2").reparacion, 0, "lo último que se dijo gana");
});
test("la_refaccion_pagada_al_otro_dia_es_del_mismo_arreglo_y_el_dia_de_una_persona_sale_en_un_renglon", () => {
  const evs = [], d = rompe(evs, CAM, "2026-12-01"); queda(evs, d.id, "2026-12-03");
  const corte = (monto) => ({ vehiculoId: "m2", fecha: "2026-12-02", trabajadorId: "t1", actividad: "Reparar la máquina", minutos: 180, monto });
  const c = cuentas({ eventos: evs, partes: [corte(120), corte(120.01), corte(119.99)], egresos: [{ id: "e1", fecha: "2026-12-04", vehiculoId: "m2", concepto: "Batería", categoria: "refacciones", monto: 900 }] }).find(x => x.id === "m2");
  assert.equal(c.veces, 1); assert.equal(c.renglones.filter(r => r.tipo === "manoReparacion").length, 1); assert.equal(c.por.manoReparacion, 360);
});
test("las_senales_salen_con_su_cuenta_y_lo_que_no_se_sabe_se_dice", () => {
  const nada = cuentas({}).find(x => x.id === "m1"); assert.equal(nada.revisar, false); assert.deepEqual(nada.falta, ["todavía no tiene nada registrado"]);
  const evs = [], d = rompe(evs, CAM, "2026-12-01"); queda(evs, d.id, "2026-12-11");
  const g = (monto) => [{ id: "e1", fecha: "2026-12-05", vehiculoId: "m2", concepto: "Motor", categoria: "servicios", monto }], dias = (k) => Array.from({ length: k }, (_, i) => ({ vehiculoId: "m2", fecha: `2026-11-${String(i + 1).padStart(2, "0")}`, actividad: "Acarreo de insumos", minutos: 60, monto: 50, beneficiaId: "p1" }));
  const cara = cuentas({ eventos: evs, egresos: g(50000), partes: dias(4) }).find(x => x.id === "m2");
  assert.equal(cara.pct, 50); assert.equal(cara.diasParada, 10); assert.equal(cara.senales.length, 2); assert.match(cara.senales[0], /50% de lo que cuesta reponerla/); assert.match(cara.senales[1], /10 días parada contra 4 días/);
  const bien = cuentas({ eventos: evs, egresos: g(49000), partes: dias(12) }).find(x => x.id === "m2"); assert.equal(bien.revisar, false);
  const sin = cuentas({ eventos: evs, egresos: g(49000) }).find(x => x.id === "m2"); assert.ok(!sin.senales.some(t => /descompuesta/.test(t)), "sin saber cuánto trabajó no se dice que trabajó poco"); assert.ok(sin.falta.some(t => /días que trabajó/.test(t)));
  const t = totalesDeMaquinas([cara]); assert.equal(t.reparacion, 50000); assert.equal(t.revisar, 1);
  const h = hojaDeMaquinas([cara, nada], { periodo: "Últimos 12 meses", sinDecir: { dias: 2, monto: 700 } }); assert.equal(h.secciones[0].tabla.filas.length, 1, "la que no tiene nada no sale"); assert.equal(h.secciones[0].tabla.total[3].dinero, 50000); assert.ok(h.notas.some(x => /2 días de mecánico/.test(x)));
});
