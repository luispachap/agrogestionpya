// Las capturas del grupo: cada mensaje con quién, cuándo y qué; lo que no es texto no se inventa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mensajesDeLaCaptura, cuandoDe, decirDelGrupo } from "./capturasChat.js";

const lectura = { tipo: "conversacion", campos: { mensajes: [
  { quien: "Chuy Rancho", dia: "ayer", hora: "18:40", texto: "Compré 20 litros de diésel en 560 pesos" },
  { quien: "Chuy Rancho", dia: "ayer", hora: "18:41", texto: "[foto]" },
  { quien: "Pepe", dia: "hoy", hora: "7:05", texto: "ya andamos deshierbando en san felipe 2" },
  { quien: null, dia: null, hora: null, texto: "ok" },
  { quien: "yo", dia: "2026-11-30", hora: "25:99", texto: "Bien" },
  { quien: "Otro", dia: "2027-01-01", hora: "9:00", texto: "fecha del futuro" },
  { quien: "Nadie", texto: "   " },
] } };

test("de_la_captura_sale_cada_mensaje_con_quien_cuando_y_que_dijo", () => {
  const { mensajes, saltados } = mensajesDeLaCaptura(lectura, { dia: "2026-12-06" });
  assert.deepEqual(mensajes.map(m => [m.quien, m.fecha, m.hora, m.fechaSupuesta]), [
    ["Chuy Rancho", "2026-12-05", "18:40", false],
    ["Pepe", "2026-12-06", "07:05", false],
    [null, "2026-12-06", null, true],
    ["yo", "2026-11-30", null, false],
    ["Otro", "2026-12-06", "09:00", true],
  ], "ayer y hoy se cuentan desde el día en que se mandó la captura; una hora imposible o una fecha que no ha pasado no se cree");
  assert.equal(mensajes[0].texto, "Compré 20 litros de diésel en 560 pesos", "el texto tal cual");
  assert.deepEqual(saltados.map(x => x.porque), ["es foto, no texto", "no trae texto"], "lo que no es texto se dice y se salta");
});

test("sin_lectura_no_hay_mensajes_y_el_dia_supuesto_se_dice", () => {
  assert.deepEqual(mensajesDeLaCaptura(null, { dia: "2026-12-06" }), { mensajes: [], saltados: [] });
  assert.deepEqual(mensajesDeLaCaptura({ campos: { mensajes: "no es lista" } }), { mensajes: [], saltados: [] });
  assert.equal(cuandoDe({ fecha: "2026-12-05", hora: "18:40" }, "x"), "2026-12-05T18:40:00-06:00");
  assert.equal(cuandoDe({ fecha: null }, "respaldo"), "respaldo");
  assert.match(decirDelGrupo({ quien: "Pepe", fecha: "2026-12-06", hora: "07:05" }), /Lo dijo Pepe en el grupo el 2026-12-06 a las 07:05\.$/);
  assert.match(decirDelGrupo({ quien: null, fechaSupuesta: true }), /no se ve el nombre.*revísalo/);
});

import { clasificarMensaje } from "./chat.js";
import { propuestasDeLaPlatica } from "./mensajeria.js";
import { confirmarDelChat, preparar } from "./operaciones.js";
import { origenDelGrupo, numeroEnLaCaptura } from "./capturasChat.js";

test("lo_dicho_en_el_grupo_se_registra_con_quien_lo_dijo_y_su_dia_no_con_el_de_la_captura", () => {
  const LUIS = { id: "ad1", nombre: "LUIS DE PRUEBA", rol: "admin" };
  const { mensajes } = mensajesDeLaCaptura(lectura, { dia: "2026-12-06" });
  const m = { id: "msj1765000000000ab12cd3", de: LUIS, cuando: "2026-12-06T20:00:00-06:00", fecha: "2026-12-06", canal: "chat", propuestas: [] };
  for (const g of mensajes) {
    const e = clasificarMensaje({ mensaje: { id: `${m.id}g${g.k}`, de: m.de, cuando: cuandoDe(g, m.cuando), texto: g.texto }, personas: [], parcelas: [], insumos: [], hoy: g.fecha });
    for (const pr of propuestasDeLaPlatica(e.propuestas, { alAsistente: false })) m.propuestas.push({ ...pr, i: numeroEnLaCaptura(g.k, pr.i), delGrupo: origenDelGrupo(g, cuandoDe(g, m.cuando)) });
  }
  assert.equal(m.propuestas.length, 1, "de toda la captura sólo el diésel es algo que registrar; lo demás es plática");
  const pr = m.propuestas[0];
  assert.equal(pr.i, 100);
  const r = confirmarDelChat({ mensaje: m, propuesta: pr, quien: LUIS, hoy: "2026-12-06", cuando: "2026-12-06T20:05:00Z" });
  assert.equal(r.ok, true, r.dice);
  const reg = r.escrituras[0].registro;
  assert.equal(reg.monto, 560);
  assert.equal(reg.fecha, "2026-12-05", "pasó el día que se dijo en el grupo, no el día en que se mandó la captura");
  assert.equal(reg.origen.dijo, "Chuy Rancho (en el grupo)");
  assert.equal(reg.origen.confirmo, "LUIS DE PRUEBA");
  // Dos mensajes del grupo con el mismo importe no se toman por «el mismo dinero dicho dos veces».
  const otro = { ...pr, id: `${m.id}g9:0`, i: numeroEnLaCaptura(9, 0), delGrupo: { ...pr.delGrupo, k: 9, quien: "Pepe" } };
  const m2 = { ...m, propuestas: [pr, otro] };
  assert.equal(confirmarDelChat({ mensaje: m2, propuesta: otro, quien: LUIS, hoy: "2026-12-06" }).ok, true);
  assert.equal(preparar({ mensaje: { id: m.id, de: LUIS }, entendido: { propuestas: [pr, otro] } }).propuestas.filter(x => x.mismoDineroQue).length, 1, "(juntos sí se parecerían: por eso se preparan por separado)");
});
