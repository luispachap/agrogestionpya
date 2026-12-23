// REVISIÓN A FONDO DE LAS CUENTAS (22 dic 2026). Dos cosas: cada error que se encontró deja su prueba con nombre, y
// cientos de semanas inventadas al azar donde LO QUE SE LE DEBE A LA GENTE tiene que ser igual a LO QUE SE CARGA AL COSTO.
import test from "node:test";
import assert from "node:assert/strict";
import { repartirDinero, multiplicarDinero, sumarDinero, sueldoVigente, sueldoDeAlta, conSueldoSemanal, anotarCambioDeSueldo, calcularCostoManoObra, sumarDias } from "./calculos.js";
import { condicionesDe, provisionDe } from "./prestaciones.js";
import { integrar } from "./salarioIntegrado.js";
import { manoDeObra, asignar, terminar, anotarTareas, decidirJornada, cambiarHorario, cambiarDescansos, BODEGA_GENERAL } from "./cuadrillas.js";
import { cortesVigentes, pintar, marcasPorLoPintado } from "./cortes.js";
import { semanaDe, registrarAusencia, ausenciasDe } from "./pagos.js";
import { pagadoSinActividad } from "./personal.js";
import { costoDelMes } from "./cierreMes.js";
import { costoDeVehiculos } from "./vehiculos.js";
import { nuevoEvento } from "./eventos.js";
import { normalizeData } from "./normalizar.js";

const LUN = "2026-12-07", admin = { rol: "admin", id: "adm", nombre: "Admin" };
const a_ = (f, h) => new Date(`${f}T${h}:00-06:00`).toISOString();
let k = 0; const azar = () => (++k) / 1e7;
const marca = (t, f, h, sentido) => nuevoEvento({ tipo: "marca", cuando: a_(f, h), fecha: f, quien: admin, azar: azar(), datos: { trabajadorId: t, sentido } });

test("repartir_unos_centavos_entre_muchos_nunca_deja_a_nadie_en_negativo", () => {
  for (let n = 1; n <= 60; n++) for (const total of [0.01, 0.05, 0.37, 1, 99.99, 1234.56, -0.05, -10]) {
    const r = repartirDinero(total, Array(n).fill(1));
    assert.equal(sumarDinero(r), total); assert.ok(r.every(x => x * Math.sign(total) >= 0), `${total} entre ${n}: ${r}`);
  }
});
test("a_quien_no_le_toca_nada_no_le_cae_el_centavo_que_sobra", () => {
  assert.deepEqual(repartirDinero(100, [1, 1, 1, 0]), [33.33, 33.33, 33.34, 0]);
  assert.deepEqual(repartirDinero(3500, [1, 1, 1, 1, 1, 1]), [583.33, 583.33, 583.33, 583.33, 583.33, 583.35], "la semana de Luis sigue igual");
});
test("un_precio_con_milesimas_no_se_redondea_antes_de_multiplicar", () => {
  assert.equal(multiplicarDinero(0.125, 40000), 5000); assert.equal(multiplicarDinero(0.004, 1000), 4); assert.equal(multiplicarDinero(544.4444444, 9), 4900);
  assert.equal(multiplicarDinero(1.005, 1), 1.01); assert.equal(multiplicarDinero(23.5, 40), 940); assert.equal(multiplicarDinero("", 3), 0);
});

const semanal = (extra = {}) => sueldoDeAlta(conSueldoSemanal({ id: "t1", nombre: "Persona A", sueldo_semana: 3500, fechaIngreso: "2020-01-06", ...extra }), "2026-12-08");
test("la_base_de_ley_es_la_semana_entre_7_tambien_antes_de_que_se_diera_de_alta_en_la_app", () => {
  const p = semanal(); assert.equal(sueldoVigente(p, "2026-11-30").deLey, 500); assert.equal(condicionesDe(p).baseDe("aguinaldo", "2026-11-30").monto, 500);
  // Los renglones que ya se guardaron sin decir la semana anterior también.
  const viejo = { ...p, historialSueldo: [{ desde: "2026-12-08", sueldo_dia: 583.33, anterior: 583.33, sueldo_semana: 3500 }] };
  assert.equal(condicionesDe(viejo).baseDe("vacaciones", "2026-10-31").monto, 500);
});
test("subir_el_sueldo_o_cambiar_los_dias_que_viene_no_cambia_lo_que_ya_gano", () => {
  const antes = semanal(), despues = anotarCambioDeSueldo(antes, conSueldoSemanal({ ...antes, sueldo_semana: 4200, diasAsistencia: [1, 2, 3, 4, 5] }), "2026-12-21");
  assert.equal(sueldoVigente(despues, "2026-12-14").sueldo, 583.33); assert.equal(sueldoVigente(despues, "2026-12-14").deLey, 500);
  assert.equal(sueldoVigente(despues, "2026-12-21").sueldo, 840); assert.equal(sueldoVigente(despues, "2026-12-21").deLey, 600);
  assert.equal(sueldoVigente(despues, "2026-12-01").deLey, 500, "y antes del alta, la semana de entonces");
});
test("el_salario_integrado_no_toma_la_semana_entre_6_como_si_fuera_un_ingreso_variable", () => {
  const persona = semanal(), cond = condicionesDe(persona), rem = Array.from({ length: 30 }, (_, i) => ({ fecha: sumarDias("2026-11-10", i), monto: 583.33 }));
  const r = integrar({ cond, diario: 500, n: 7, fecha: "2026-12-20", persona, remuneraciones: rem });
  assert.ok(!r.partes.some(p => p.clave === "variable:registrado"), JSON.stringify(r.partes));
  const mas = integrar({ cond, diario: 500, n: 7, fecha: "2026-12-20", persona, remuneraciones: rem.map(x => ({ ...x, monto: 683.33 })) });
  assert.equal(mas.partes.find(p => p.clave === "variable:registrado").porDia, 100, "lo que de verdad ganó de más sí cuenta");
});
test("quien_cobra_por_hora_no_se_lleva_el_dia_completo_por_una_actividad_de_cuatro_horas", () => {
  const act = [{ id: "a1", fecha: LUN, parcelaId: "p1", horas: 4, registradoPor: { id: "t1", tipo: "planta" } }];
  assert.equal(calcularCostoManoObra(act, [{ id: "t1", sueldo_dia: 400, modalidadPago: "hora" }]).costoPorParcela.p1, 200);
  assert.equal(calcularCostoManoObra(act, [{ id: "t1", sueldo_dia: 400 }]).costoPorParcela.p1, 400, "por día: su día completo, como siempre");
});
test("si_alguien_decidio_medio_dia_vale_aunque_falte_la_salida", () => {
  const t = { id: "t1", nombre: "A", sueldo_dia: 400 }, evs = [marca("t1", LUN, "07:00", "entrada")], ver = (l) => manoDeObra(l, [t], { hoy: "2026-12-10", ahora: a_("2026-12-10", "12:00") }).total;
  assert.equal(ver(evs), 400);
  const d = decidirJornada({ trabajadorId: "t1", fecha: LUN, situacion: "otra", pago: "medio", motivo: "Se fue temprano", quien: admin, cuando: a_("2026-12-08", "09:00"), azar: azar() });
  assert.equal(ver([...evs, d.evento]), 200);
});
test("a_quien_ya_no_trabaja_no_se_le_sigue_cargando_su_dia_y_lo_que_genero_se_queda", () => {
  const e = { id: "e1", nombre: "Enc", _tipo: "encargado", sueldo_dia: 500, calendario: [{ desde: LUN }], activo: false, fuera: { desde: "2026-12-09" } };
  assert.equal(pagadoSinActividad({ personas: [e], hoy: "2026-12-31" }).items.length, 3, "lunes, martes y su último día");
  const largo = pagadoSinActividad({ personas: [{ ...e, activo: true, fuera: null, calendario: [{ desde: "2020-01-06" }] }], hoy: "2026-12-31" }).items;
  assert.equal(largo.at(-1).fecha, "2026-12-31", "después de cuatro años el costo dejaba de contarse");
  const p = { ...semanal(), activo: false, fechaBaja: "2026-12-10" }, r = provisionDe(p, [], { inicio: "2026-12-01", hoy: "2026-12-31" });
  assert.ok(r.renglones.some(x => !x.previo)); assert.ok(r.renglones.every(x => x.fecha <= "2026-12-10"));
});
test("las_vacaciones_de_quien_no_tiene_cuenta_de_prestaciones_si_son_costo", () => {
  const t = { id: "t1", nombre: "A", sueldo_dia: 400 }, v = registrarAusencia({ trabajadorId: "t1", desde: LUN, clase: "vacaciones", autorizo: "Admin", quien: admin, cuando: a_(LUN, "08:00"), azar: azar() }).eventos;
  assert.equal(pagadoSinActividad({ personas: [t], ausencias: v, hoy: LUN }).items.length, 0, "con cuenta: ya se fueron generando");
  assert.equal(pagadoSinActividad({ personas: [t], ausencias: v, hoy: LUN, sinCuenta: new Set(["t1"]) }).items[0].monto, 400);
});
test("la_mercancia_de_una_compra_para_una_parcela_no_se_cuenta_al_comprarla_y_otra_vez_al_usarla", () => {
  const compra = { id: "c1", estado: "aprobada", fecha: LUN, parcelaId: "p1", monto: 1000, afectaInventario: true, items: [{ insumoId: "i1", nombre: "Urea", cantidad: 9 }] };
  const recibidas = [{ compraId: "c1", i: 0, cantidad: 9, costoUnit: 100, valor: 900 }];
  const c = costoDelMes({ mes: "2026-12", compras: [compra], recibidas, actividades: [{ fecha: LUN, parcelaId: "p1", costoTotal: 900 }] });
  assert.equal(c.directo, 1000); assert.equal(c.paraAlmacen, 900);
  assert.equal(costoDelMes({ mes: "2026-12", compras: [compra], recibidas: [] }).porValuar, 1000);
});
test("lo_personal_de_un_vehiculo_no_es_costo_del_rancho", () => {
  const r = costoDeVehiculos({ vehiculos: [{ id: "v1", nombre: "Camioneta" }], egresos: [{ id: "1", fecha: LUN, vehiculoId: "v1", monto: 500, categoria: "combustible" }, { id: "2", fecha: LUN, vehiculoId: "v1", monto: 300, categoria: "combustible", destino: "personal" }] });
  assert.equal(r[0].total, 500);
});

// ── Cientos de semanas al azar ──────────────────────────────────────────────
const semilla = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
test("en_cientos_de_semanas_al_azar_lo_que_se_le_debe_a_la_gente_es_lo_que_se_carga_al_costo", () => {
  const vistos = { festivo: 0, conElDia: 0, aparte: 0 };   // que de verdad se hayan probado, no sólo que no truene
  const LUNES = [LUN, "2026-12-21"];   // la segunda semana trae Navidad: ahí se puede decidir «su día y además el doble»
  for (let s = 1; s <= 400; s++) {
    const LUN = LUNES[s % 2], R = semilla(s), de = (...l) => l[Math.floor(R() * l.length)], si = (p) => R() < p;
    const gente = Array.from({ length: 1 + Math.floor(R() * 5) }, (_, i) => { const id = `t${i}`; return de(
      () => sueldoDeAlta(conSueldoSemanal({ id, nombre: id, sueldo_semana: 2000 + Math.floor(R() * 300000) / 100, diasAsistencia: de(undefined, [1, 2, 3, 4, 5]) }), "2026-12-01"),
      () => ({ id, nombre: id, sueldo_dia: 300 + Math.floor(R() * 40000) / 100 }), () => ({ id, nombre: id, sueldo_dia: 480, modalidadPago: "hora" }), () => ({ id, nombre: id, modalidadPago: "destajo" }))(); });
    const evs = [], acts = [], FIN = sumarDias(LUN, 6), hoy = sumarDias(FIN, 1);
    // A veces el horario es el de Migue (dos descansos) y el rancho dijo una vez qué se hace con ellos.
    if (si(0.6)) evs.push(cambiarHorario({ valor: "07:00-10:00,11:00-15:00,16:00-18:30", desde: LUN, quien: admin, cuando: a_(LUN, "06:00"), fecha: LUN, azar: azar() }).evento);
    if (si(0.6)) evs.push(cambiarDescansos({ valor: de("con_el_dia", "con_el_dia", "aparte", "preguntar"), desde: de(LUN, sumarDias(LUN, 2)), quien: admin, cuando: a_(LUN, "06:01"), fecha: LUN, azar: azar() }).evento);
    for (const t of gente) for (let f = LUN; f <= FIN; f = sumarDias(f, 1)) {
      const caso = R(), decidible = ["medio", "horas", "ninguno", "completo", ...(f === "2026-12-25" ? ["festivo", "festivo", "festivo"] : [])];
      if (si(0.35)) {
        // Pintado en la tabla por cortes, con su entrada y salida por lo pintado.
        const cortes = cortesVigentes(evs, f), sello = () => a_(hoy, `0${7 + (k % 3)}:00`);
        for (const c of cortes) if (si(0.85)) { const r = pintar({ eventos: evs, trabajadorIds: [t.id], fecha: f, corteId: c.id, cortes, ...de({ parcelaId: "p1" }, { parcelaId: "p2" }, { bodega: "Ajo" }), actividad: "Riego", quien: admin, capturado: sello(), azar: azar() }); assert.ok(r.ok, r.dice); evs.push(...r.eventos); }
        const m = marcasPorLoPintado({ eventos: evs, trabajadorId: t.id, fecha: f, cortes, quien: admin, capturado: a_(hoy, "12:00"), motivo: "x", azar: azar() }); if (m.ok) evs.push(...m.eventos);
        if (si(0.3)) evs.push(decidirJornada({ trabajadorId: t.id, fecha: f, situacion: "otra", pago: de(...decidible), motivo: "x", quien: admin, cuando: a_(hoy, "13:00"), azar: azar() }).evento);
      } else if (caso < 0.6) {
        evs.push(marca(t.id, f, de("07:00", "07:13", "08:40"), "entrada"));
        if (si(0.9)) evs.push(marca(t.id, f, de("17:00", "15:07", "13:31"), "salida"));
        for (const h of ["07:00", "10:05", "12:20"]) if (si(0.6)) {
          const d = de({ parcelaId: "p1" }, { parcelaId: "p2" }, { vehiculoId: "v1", vehiculo: "Camión" }, { bodega: "Ajo" }, { bodega: BODEGA_GENERAL }, null);
          const r = d ? asignar({ trabajadorIds: [t.id], ...d, actividad: de("Riego", "Deshierbe"), desde: a_(f, h), fecha: f, quien: admin, azar: azar() }) : terminar({ trabajadorIds: [t.id], desde: a_(f, h), fecha: f, quien: admin, azar: azar() });
          assert.ok(r.ok, r.dice); evs.push(r.evento);
        }
        if (si(0.15)) evs.push(decidirJornada({ trabajadorId: t.id, fecha: f, situacion: "otra", pago: de(...decidible), motivo: "x", quien: admin, cuando: a_(hoy, "09:00"), azar: azar() }).evento);
        // A veces además alguien tecleó su actividad: es el MISMO día, no otro.
        if (si(0.15) && t.modalidadPago !== "destajo") acts.push({ id: `a${acts.length}`, fecha: f, parcelaId: "p2", horas: de(4, 8), costoMO: 0, costoTotal: 0, registradoPor: { tipo: "planta", id: t.id } });
      } else if (caso < 0.8 && t.modalidadPago !== "destajo") for (const p of si(0.4) ? ["p1", "p2"] : ["p1"]) acts.push({ id: `a${acts.length}`, fecha: f, parcelaId: p, horas: de(3, 4, 7.5, 8), costoMO: 0, costoTotal: 0, registradoPor: { tipo: "planta", id: t.id } });
      else if (caso < 0.9) evs.push(...registrarAusencia({ trabajadorId: t.id, desde: f, clase: de("permiso", "falta", "vacaciones"), causa: "x", autorizo: "Admin", quien: admin, cuando: a_(f, "08:00"), azar: azar() }).eventos);
      if (si(0.15)) evs.push(anotarTareas({ produccion: [{ trabajadorId: t.id, cantidad: 1 + Math.floor(R() * 90) }], parcelaId: "p1", actividad: "Corte", unidad: "caja", tarifa: de(3.25, 12.5, 0.375), cuando: a_(f, "16:00"), fecha: f, quien: admin, azar: azar() }).evento);
    }
    // Con la MISMA función que usa la app para juntar todas las cuentas.
    const d = normalizeData({ trabajadores: gente, actividades: acts, eventos: evs }), mo = d.manoDeObraEventos, contables = d.actividadesContables, aus = ausenciasDe(evs);
    const debe = sumarDinero(gente.map(t => semanaDe({ trabajador: t, desde: LUN, hasta: FIN, hoy, devengado: mo.devengado, actividades: contables, ausencias: aus }).corresponde));
    const costo = sumarDinero(contables.map(a => a.costoMO), mo.totalAVehiculos, d.personalIndirecto.items.map(i => i.monto));
    assert.equal(costo, debe, `semana al azar ${s}: al costo ${costo}, a la gente ${debe}`);
    assert.ok(mo.partes.every(p => p.monto >= 0));
    vistos.festivo += mo.devengado.filter(d => d.festivo).length; vistos.conElDia += mo.tramos.filter(t => t.conElDia).length; vistos.aparte += mo.tramos.filter(t => t.causa === "descanso_autorizado" && !t.conElDia).length;
  }
  assert.ok(vistos.festivo > 20 && vistos.conElDia > 50 && vistos.aparte > 20, JSON.stringify(vistos));
});

// ── Los reportes por ciclo, la conciliación y «Para decidir» ────────────────
import { registrosDe, ciclosDelRancho, renglonesConCiclo } from "./ciclosDelRancho.js";
import { conciliarMes } from "./conciliacion.js";
import { cuentaDe } from "./prestaciones.js";
import { analisisDelRancho } from "./analisis.js";
test("en_los_reportes_por_ciclo_la_mercancia_de_una_compra_tampoco_se_cuenta_dos_veces", () => {
  const compra = { id: "c1", estado: "aprobada", fecha: LUN, parcelaId: "p1", monto: 1000, afectaInventario: true, items: [{ insumoId: "i1", nombre: "Urea", cantidad: 9 }] };
  const uso = { id: "a1", fecha: LUN, parcelaId: "p1", tipo: "Fertilizar", costoInsumos: 900, costoTotal: 900 };
  const r = ciclosDelRancho(registrosDe({ compras: [compra], actividades: [uso], almacen: { recibidas: [{ compraId: "c1", i: 0, cantidad: 9, costoUnit: 100, valor: 900 }] } }));
  assert.equal(r.costo, 1000);
});
test("lo_repartido_entre_dos_cultivos_suma_exacto_por_concepto_y_en_total", () => {
  const siembras = [{ id: "s1", parcelaId: "p1", cultivoNombre: "Chile", fechaSiembra: "2026-05-01", fechaCosechaReal: "2026-08-30" }, { id: "s2", parcelaId: "p1", cultivoNombre: "Frijol", fechaSiembra: "2026-07-01" }];
  for (const [mo, ins, maq] of [[100.01, 50.01, 0], [0.01, 0.01, 0.01], [333.33, 0.05, 12.07]]) {
    const l = renglonesConCiclo(registrosDe({ actividades: [{ id: "a", fecha: "2026-08-10", parcelaId: "p1", tipo: "Riego", costoMO: mo, costoInsumos: ins, costoMaq: maq, insumos: [{ nombre: "x", cantidad: 1, costo: ins }] }] }), { siembras });
    assert.equal(l.length, 2); assert.equal(sumarDinero(l.map(x => x.monto)), sumarDinero(mo, ins, maq));
    for (const x of l) assert.equal(x.monto, sumarDinero(...Object.values(x.que)));
    assert.equal(sumarDinero(l.flatMap(x => x.insumos.map(i => i.costo))), ins);
  }
});
test("las_vacaciones_tomadas_en_diciembre_no_bajan_lo_que_se_debia_en_noviembre", () => {
  const p = semanal(), cuenta = (tomadas) => cuentaDe(p, [], { inicio: "2026-11-01", hoy: "2026-12-31", vacacionesTomadas: tomadas });
  const debe = (c, mes) => conciliarMes({ mes, cuentas: [c] }).filas.find(f => f.concepto === "vacaciones").porPagar;
  const sin = cuenta([]), con = cuenta([{ fecha: "2026-12-10", monto: 583.33 }]);
  assert.equal(debe(con, "2026-11"), debe(sin, "2026-11")); assert.equal(debe(con, "2026-12"), sumarDinero(debe(sin, "2026-12"), -583.33));
});
test("los_kilos_de_una_parcela_sin_costos_capturados_tambien_son_del_ciclo", () => {
  const ciclo = { clave: "Chile|2026", nombre: "Chile 2026", desde: "2026-05-01", hasta: "", orden: "2026" };
  const a = analisisDelRancho([{ id: "1", tipo: "costo", monto: 100, fecha: "2026-06-01", cultivo: "Chile", parcelaId: "p1", que: { otros: 100 }, ciclo }],
    { salidas: [{ parcelaId: "p1", neto: 10, importe: 50 }, { parcelaId: "p2", neto: 30, importe: 90 }], renglonesDeSalidas: [{ ciclo }, { ciclo }] });
  assert.equal(a.ciclos[0].kg, 40); assert.equal(a.ciclos[0].valorCosecha, 140); assert.equal(a.ciclos[0].utilidad, 40);
});
