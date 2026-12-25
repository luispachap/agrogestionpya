// ¿Siguen de vacaciones? Quien estaba de vacaciones el último día registrado y ese día no tiene nada: se pregunta una vez por todos, y lo contesta una persona.
import { test } from "node:test";
import assert from "node:assert/strict";
import { nuevoEvento } from "./eventos.js";
import { registrarAusencia, ausenciasDe } from "./pagos.js";
import { ponerDiaSinTrabajo, comoEstaElDia } from "./diaFestivo.js";
import { quienesSiguen, ponerlesVacaciones } from "./vacacionesQueSiguen.js";

const ADM = { id: "u1", nombre: "Administración", rol: "admin" }; let k = 0;
const persona = (id, nombre, mas = {}) => ({ id, nombre, sueldo_dia: 500, activo: true, ...mas });
const ANA = persona("t1", "Ana Inventada"), BETO = persona("t2", "Beto Inventado"), CARLOS = persona("t3", "Carlos Inventado"), GENTE = [ANA, BETO, CARLOS];
const aus = (p, clase, fecha, mas = {}) => registrarAusencia({ trabajadorId: p.id, desde: fecha, clase, causa: "x", autorizo: "Administración", quien: ADM, cuando: `${fecha}T18:00:00Z`, azar: (++k) / 1e6, ...mas }).eventos;
const marca = (p, fecha) => nuevoEvento({ tipo: "marca", cuando: `${fecha}T13:00:00Z`, fecha, quien: ADM, azar: (++k) / 1e6, datos: { trabajadorId: p.id, clase: "entrada" } });
const siguen = (fecha, eventos, mas = {}) => quienesSiguen({ fecha, personas: GENTE, eventos, ...mas }).map(x => [x.nombre, x.el]);
// La semana de Navidad de 2026: miércoles 23, jueves 24, viernes 25 (descanso de ley), sábado 26.
const MIE = "2026-12-23", JUE = "2026-12-24", VIE = "2026-12-25", SAB = "2026-12-26";
const hasta23 = [...aus(ANA, "vacaciones", MIE), ...aus(BETO, "vacaciones", MIE), marca(CARLOS, MIE)];

test("quien_estaba_de_vacaciones_el_ultimo_dia_registrado_y_hoy_no_tiene_nada_sale_en_la_pregunta", () => {
  assert.deepEqual(siguen(JUE, hasta23), [["Ana Inventada", MIE], ["Beto Inventado", MIE]], "Carlos vino a trabajar: de él no se pregunta");
  // El jueves no se trabajó y el viernes fue festivo, puestos a todos: eso no dice que alguien haya regresado.
  const puestos = [JUE, VIE].reduce((ev, fecha) => [...ev, ...ponerDiaSinTrabajo({ dia: comoEstaElDia({ fecha, personas: GENTE, eventos: ev }), causa: "No se trabajó", quien: ADM, cuando: `${fecha}T18:00:00Z`, azar: (++k) / 1e6 }).eventos], hasta23);
  assert.equal(ausenciasDe(puestos, { desde: JUE, hasta: VIE }).length, 6); assert.deepEqual(siguen(SAB, puestos), [["Ana Inventada", MIE], ["Beto Inventado", MIE]]);
  assert.deepEqual(siguen(SAB, hasta23), [["Ana Inventada", MIE], ["Beto Inventado", MIE]], "aunque nadie haya registrado el jueves ni el viernes");
  assert.deepEqual(siguen("2026-12-28", hasta23), [["Ana Inventada", MIE], ["Beto Inventado", MIE]], "y el lunes también");
});

test("no_se_pregunta_de_quien_ya_regreso_ni_de_quien_ya_tiene_algo_ese_dia_ni_un_festivo_ni_un_domingo", () => {
  assert.deepEqual(siguen(SAB, [...hasta23, marca(ANA, JUE)]), [["Beto Inventado", MIE]], "Ana ya vino el jueves");
  assert.deepEqual(siguen(SAB, [...hasta23, marca(ANA, SAB), ...aus(BETO, "vacaciones", SAB)]), [], "los dos ya tienen dicho su sábado");
  assert.deepEqual(siguen(SAB, [...hasta23, ...aus(ANA, "falta", JUE)]), [["Beto Inventado", MIE]], "de Ana lo último fue una falta");
  assert.deepEqual(siguen(VIE, hasta23), [], "un festivo no gasta un día de vacaciones"); assert.deepEqual(siguen("2026-12-27", hasta23), [], "el domingo no les toca");
  assert.deepEqual(siguen("2027-01-20", hasta23), [], "de hace un mes ya no se supone nada");
  assert.deepEqual(quienesSiguen({ fecha: SAB, personas: [{ ...ANA, activo: false }, { ...BETO, diasAsistencia: [1, 2, 3, 4, 5] }], eventos: hasta23 }), [], "ni de quien ya no trabaja aquí, ni de quien no viene los sábados");
});

test("con_un_toque_quedan_de_vacaciones_los_que_se_dejaron_y_queda_quien_lo_dijo", () => {
  const gente = quienesSiguen({ fecha: SAB, personas: GENTE, eventos: hasta23 }), r = ponerlesVacaciones({ fecha: SAB, gente, menos: [BETO.id], quien: ADM, cuando: `${SAB}T18:00:00Z`, azar: 0.5 });
  assert.equal(r.ok, true); assert.deepEqual(r.eventos.map(e => [e.datos.trabajadorId, e.datos.clase, e.datos.paga, e.datos.autorizo, e.fecha]), [["t1", "vacaciones", true, "Administración", SAB]]);
  assert.equal(r.dice, "Ana Inventada queda de vacaciones el sábado 26. Se le paga en su semana y se descuenta de sus días.");
  const los2 = ponerlesVacaciones({ fecha: SAB, gente, quien: ADM, cuando: `${SAB}T18:00:00Z`, azar: 0.6 }); assert.equal(los2.dice, "Quedan de vacaciones el sábado 26: Ana Inventada y Beto Inventado. Se les paga en su semana y se descuenta de sus días."); assert.equal(new Set(los2.eventos.map(e => e.id)).size, 2);
  assert.equal(ponerlesVacaciones({ fecha: SAB, gente, menos: ["t1", "t2"], quien: ADM, cuando: "x" }).ok, false, "sin nadie, no hay nada que poner");
  assert.match(ponerlesVacaciones({ fecha: SAB, gente, quien: ADM, cuando: "x", semanaCerrada: true }).dice, /reabrirla/);
  assert.equal(ponerlesVacaciones({ fecha: SAB, gente, quien: { id: "x", nombre: "X", rol: "agronomo" }, cuando: "x" }).ok, false, "lo registra un encargado o un administrador");
});
