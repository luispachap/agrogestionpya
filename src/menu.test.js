import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { todaLaApp } from "./todaLaApp.js";
import {
  GRUPOS, FUNCIONES, PANTALLAS_DE, RETIRADAS, destinoDe, PARTES_DE_COMO_VAMOS, REGISTRAR, paraRegistrar, conRegistrar, topeBarra, DE_FABRICA, TOPE_BARRA, TOPE_INICIO, menuDe, menuAgrupado, pestanasDe, familiaDe, FAMILIAS, buscarEnMenu, prefsVacias, prefsDe, conPrefs,
  ancladasDe, enBarraDe, barraDe, ENFOQUES, faltaEnfoque, elegirEnfoque, alternarGrupo, mezclarPrefs, sellarAcomodo, mismoAcomodo, alternarInicio, alternarBarra, moverEnInicio, volverALoDeFabrica, anotarUso, masUsadas,
  TARJETAS, estaQuitada, quitarTarjeta, ponerTarjeta, tarjetasPorVolver, buscarTarjetas,
} from "./menu.js";

const APP = todaLaApp();
const ICONOS = readFileSync(new URL("./icons.jsx", import.meta.url), "utf8");
const BANDERA = { admin: "isAdmin", encargado: "isEncargado", trabajador: "isTrab", cuadrilla: "isCuad", externo: "isExterno", agronomo: "isAgronomo", dueno: "isDueno", finanzas: "isFinanzas", bodega: "isBodega" };
const quePinta = (rol) => {
  const m = new RegExp("\\{" + BANDERA[rol] + " && <>([\\s\\S]*?)</>\\}").exec(APP);
  return new Set([...m[1].matchAll(/page === "([^"]+)"/g)].map(x => x[1]));
};

test("el_menu_no_ofrece_a_nadie_una_pantalla_que_la_app_no_le_sabe_abrir", () => {
  for (const rol of Object.keys(PANTALLAS_DE)) {
    const pinta = quePinta(rol);
    for (const id of PANTALLAS_DE[rol]) assert.ok(pinta.has(id), `${rol} no tiene la pantalla "${id}"`);
  }
});

test("ninguna_pantalla_del_administrador_se_queda_fuera_del_menu", () => {
  // "home" es el inicio y "mas-funciones" era el cajón de sastre que el menú reemplaza.
  const faltan = [...quePinta("admin")].filter(id => !["home", "mas-funciones"].includes(id) && !PANTALLAS_DE.admin.includes(id));
  assert.deepEqual(faltan, []);
});

test("cada_pantalla_tiene_nombre_grupo_que_existe_e_icono_dibujado", () => {
  const grupos = new Set(GRUPOS.map(g => g.id));
  for (const [id, fn] of Object.entries(FUNCIONES)) {
    assert.ok(fn.nombre && fn.sub, id);
    assert.ok(grupos.has(fn.grupo), `${id}: grupo ${fn.grupo}`);
    assert.ok(ICONOS.includes(`"${fn.icono}"`) || ICONOS.includes(`"${fn.icono.replace(/️/g, "")}"`), `${id}: el icono ${fn.icono} no está dibujado`);
  }
  for (const rol of Object.keys(PANTALLAS_DE)) for (const id of PANTALLAS_DE[rol]) assert.ok(FUNCIONES[id], `${rol}: ${id} sin ficha`);
});

test("lo_de_fabrica_de_cada_perfil_solo_trae_pantallas_suyas_y_cabe", () => {
  for (const rol of Object.keys(PANTALLAS_DE)) {
    const d = DE_FABRICA[rol];
    for (const id of [...d.barra, ...d.inicio]) assert.ok(PANTALLAS_DE[rol].includes(id), `${rol}: ${id}`);
    assert.ok(d.barra.length <= TOPE_BARRA && d.inicio.length <= TOPE_INICIO);
  }
});

test("el_trabajador_no_ve_el_dinero_ni_buscandolo", () => {
  const ids = menuDe("trabajador").flatMap(g => g.funciones.map(x => x.id));
  assert.ok(!ids.includes("contabilidad") && !ids.includes("socios") && !ids.includes("arranque"));
  assert.deepEqual(buscarEnMenu("trabajador", "finanzas"), []);
  assert.equal(buscarEnMenu("admin", "nomina")[0].id, "nomina", "encuentra sin acento");
  assert.ok(menuDe("trabajador").every(g => g.funciones.length > 0), "sin grupos vacíos");
});

test("quien_no_ha_acomodado_nada_ve_lo_de_su_perfil_y_quien_vacio_su_inicio_lo_ve_vacio", () => {
  assert.deepEqual(ancladasDe("admin", prefsVacias()), DE_FABRICA.admin.inicio);
  assert.deepEqual(ancladasDe("admin", { ...prefsVacias(), inicio: [] }), []);
});

test("anclar_y_soltar_del_inicio_y_de_la_barra_con_su_tope", () => {
  let p = prefsVacias();
  p = alternarInicio("admin", p, "banco").prefs;
  assert.ok(ancladasDe("admin", p).includes("banco"));
  p = alternarInicio("admin", p, "banco").prefs;
  assert.ok(!ancladasDe("admin", p).includes("banco"));
  assert.equal(enBarraDe("admin", p).length, topeBarra("admin"));
  assert.equal(topeBarra("admin"), 2, "con «+ Registrar» en medio caben dos");
  const lleno = alternarBarra("admin", p, "corrida");
  assert.ok(lleno.dice.includes("caben") && !enBarraDe("admin", lleno.prefs).includes("corrida"), "la barra llena avisa y no mete otro");
  p = alternarBarra("admin", p, "nomina").prefs;
  p = alternarBarra("admin", p, "corrida").prefs;
  assert.deepEqual(enBarraDe("admin", p), ["contabilidad", "corrida"]);
});

test("nadie_ancla_una_pantalla_que_no_es_de_su_perfil_aunque_venga_guardada", () => {
  assert.deepEqual(alternarInicio("trabajador", prefsVacias(), "contabilidad").prefs, prefsVacias());
  assert.deepEqual(ancladasDe("trabajador", { ...prefsVacias(), inicio: ["contabilidad", "mis", "no-existe", "mis"] }), ["mis"]);
});

test("mover_un_acceso_lo_sube_o_lo_baja_y_en_la_orilla_no_hace_nada", () => {
  const p = { ...prefsVacias(), inicio: ["papeles", "banco", "corrida"] };
  assert.deepEqual(moverEnInicio("admin", p, "corrida", -1).inicio, ["papeles", "corrida", "banco"]);
  assert.equal(moverEnInicio("admin", p, "papeles", -1), p);
  assert.equal(volverALoDeFabrica(p).inicio, null);
});

test("lo_que_mas_usas_sale_de_la_costumbre_y_no_repite_lo_ya_anclado", () => {
  let p = prefsVacias();
  for (let i = 0; i < 5; i++) p = anotarUso(p, "banco", `2026-11-1${i}`);
  for (let i = 0; i < 9; i++) p = anotarUso(p, "papeles", `2026-11-1${i}`);   // ya está anclado de fábrica
  p = anotarUso(p, "dron", "2026-11-19");                                      // una vez por curiosidad
  p = anotarUso(p, "no-existe", "2026-11-19");
  assert.deepEqual(masUsadas("admin", p).map(x => x.id), ["banco"]);
  assert.deepEqual(masUsadas("trabajador", p), [], "el uso de otro perfil no le abre pantallas");
});

test("las_preferencias_son_de_cada_persona_en_el_mismo_telefono", () => {
  let todas = conPrefs({}, "luis", { ...prefsVacias(), inicio: ["banco"] });
  todas = conPrefs(todas, "migue", { ...prefsVacias(), inicio: ["corrida"] });
  assert.deepEqual(prefsDe(todas, "luis").inicio, ["banco"]);
  assert.deepEqual(prefsDe(todas, "migue").inicio, ["corrida"]);
  assert.deepEqual(prefsDe(todas, "otro"), prefsVacias());
  assert.deepEqual(prefsDe(null, "luis"), prefsVacias());
});

test("el_contador_y_el_capataz_abren_con_cosas_distintas_aunque_los_dos_puedan_todo", () => {
  const contador = elegirEnfoque(prefsVacias(), "dinero"), capataz = elegirEnfoque(prefsVacias(), "campo");
  assert.ok(faltaEnfoque("admin", prefsVacias()) && !faltaEnfoque("admin", contador) && !faltaEnfoque("agronomo", prefsVacias()));
  assert.deepEqual(barraDe("admin", contador).map(x => x.id), ["contabilidad", "nomina"]);
  assert.deepEqual(barraDe("admin", capataz).map(x => x.id), ["checador", "eldia"]);
  assert.equal(menuDe("admin", contador)[0].id, "dinero");
  assert.equal(menuDe("admin", capataz)[0].id, "campo");
  assert.ok(ancladasDe("admin", capataz).includes("registrar-actividad") && !ancladasDe("admin", capataz).includes("contpaqi"));
  // el enfoque no le quita ni le da pantallas a nadie
  const cuenta = (p) => menuDe("admin", p).reduce((n, g) => n + g.funciones.length, 0);
  assert.equal(cuenta(contador), cuenta(capataz));
  assert.equal(cuenta(contador), PANTALLAS_DE.admin.filter(id => !destinoDe("admin", id)).length);
});

test("lo_de_cada_enfoque_son_pantallas_del_administrador_y_cabe", () => {
  const grupos = GRUPOS.map(g => g.id).sort();
  for (const e of ENFOQUES) {
    for (const id of [...(e.barra || []), ...(e.inicio || [])]) assert.ok(PANTALLAS_DE.admin.includes(id), `${e.id}: ${id}`);
    assert.ok((e.barra || []).length <= TOPE_BARRA && (e.inicio || []).length <= TOPE_INICIO);
    if (e.orden) assert.deepEqual([...e.orden].sort(), grupos, `${e.id}: el orden trae todos los grupos`);
  }
});

test("el_enfoque_de_administrador_no_le_abre_nada_a_otro_perfil", () => {
  const p = elegirEnfoque(prefsVacias(), "dinero");
  assert.deepEqual(ancladasDe("agronomo", p), DE_FABRICA.agronomo.inicio);
  assert.equal(menuDe("agronomo", p)[0].id, "campo");
});

test("esconder_un_grupo_no_quita_el_permiso_y_nunca_se_esconden_todos", () => {
  let p = prefsVacias();
  p = alternarGrupo("agronomo", p, "campo").prefs;
  assert.ok(menuDe("agronomo", p).find(g => g.id === "campo").oculto);
  assert.equal(buscarEnMenu("agronomo", "aplicaciones")[0].id, "aplicaciones", "buscando sigue saliendo");
  const visibles = () => menuDe("agronomo", p).filter(g => !g.oculto).length;
  for (const g of menuDe("agronomo", p)) p = alternarGrupo("agronomo", p, g.id).prefs;
  assert.ok(visibles() >= 1);
  assert.ok(alternarGrupo("externo", prefsVacias(), "gente").dice.includes("al menos un grupo") || menuDe("externo", prefsVacias()).length > 1);
});

test("entre_dos_aparatos_gana_el_acomodo_mas_reciente_y_el_uso_se_junta", () => {
  const tel = sellarAcomodo({ ...prefsVacias(), inicio: ["banco"], uso: { nomina: { n: 5, ult: "b" }, banco: { n: 1, ult: "a" } } }, "2026-11-19T10:00:00Z");
  const compu = sellarAcomodo({ ...prefsVacias(), inicio: ["corrida"], enfoque: "campo", uso: { nomina: { n: 2, ult: "a" }, dron: { n: 4, ult: "c" } } }, "2026-11-19T12:00:00Z");
  const m = mezclarPrefs(tel, compu);
  assert.deepEqual(m.inicio, ["corrida"]); assert.equal(m.enfoque, "campo");
  assert.deepEqual(m.uso, { nomina: { n: 5, ult: "b" }, banco: { n: 1, ult: "a" }, dron: { n: 4, ult: "c" } });
  assert.deepEqual(mezclarPrefs(compu, tel).inicio, ["corrida"], "sin importar de qué lado se mezcle");
  assert.deepEqual(mezclarPrefs(tel, null).inicio, ["banco"], "si en la nube no hay nada, se queda lo del teléfono");
  assert.deepEqual(mezclarPrefs(prefsVacias(), compu).inicio, ["corrida"], "un teléfono nuevo toma lo de la nube");
  assert.ok(mismoAcomodo(m, compu) && !mismoAcomodo(m, tel));
});

/* ── Familias: varias funciones en una pantalla (Luis, 28 nov) ── */
test("cada_pantalla_vive_en_una_sola_familia_y_en_el_grupo_de_su_familia", () => {
  const vistas = new Set();
  for (const f of FAMILIAS) for (const m of f.miembros) {
    assert.ok(FUNCIONES[m.id], `${f.nombre}: ${m.id} no existe`);
    assert.ok(!vistas.has(m.id), `${m.id} está en dos familias`); vistas.add(m.id);
    assert.equal(FUNCIONES[m.id].grupo, f.grupo, `${m.id} cambió de grupo al entrar a ${f.nombre}`);
    assert.ok(m.pestana.length <= 24, `pestaña larga: ${m.pestana}`);
  }
});
test("juntar_pantallas_no_le_quita_ninguna_funcion_a_ningun_perfil", () => {
  for (const rol of Object.keys(PANTALLAS_DE)) {
    const alcanza = new Set(menuAgrupado(rol, prefsVacias()).flatMap(g => g.funciones.flatMap(x => x.familia || [x.id])));
    for (const id of PANTALLAS_DE[rol]) {
      // Una pantalla retirada se alcanza por la que se quedó con lo que hacía.
      assert.ok(alcanza.has(destinoDe(rol, id) || id), `${rol} ya no llega a ${id}`);
    }
    for (const g of menuAgrupado(rol, prefsVacias())) for (const x of g.funciones) for (const id of x.familia || [x.id]) assert.ok(PANTALLAS_DE[rol].includes(id), `${rol} ve ${id} sin tenerla`);
  }
});
test("el_menu_del_administrador_queda_en_menos_de_la_mitad_de_entradas", () => {
  const cuenta = (m) => m.reduce((n, g) => n + g.funciones.length, 0);
  const antes = cuenta(menuDe("admin", prefsVacias())), ahora = cuenta(menuAgrupado("admin", prefsVacias()));
  assert.ok(ahora <= antes / 2, `${antes} → ${ahora}`);
});
test("a_quien_solo_le_toca_una_pantalla_de_la_familia_no_le_salen_pestanas_ni_las_de_otros", () => {
  assert.equal(pestanasDe("externo", "reporte"), null);
  const enc = pestanasDe("encargado", "caja");
  assert.ok(!enc || enc.pestanas.every(p => PANTALLAS_DE.encargado.includes(p.id)));
  assert.equal(pestanasDe("encargado", "banco"), null, "Banco y socios no son del encargado");
  const a = pestanasDe("admin", "estibas");
  assert.deepEqual(a.pestanas.map(p => p.pestana), ["Corrida", "Estibas", "Ajo terminado"]);
  assert.equal(a.pestanas.find(p => p.aqui).id, "estibas");
  assert.equal(pestanasDe("admin", "asistencia").pestanas.filter(p => p.pestana === "Pase de lista").length, 1);
  assert.equal(pestanasDe("admin", "nomina"), null); assert.equal(familiaDe("chat"), null);
});

test("la_barra_de_fabrica_no_gasta_dos_botones_en_la_misma_familia", () => {
  // Con las pestañas de familia, dos hermanas en la barra son el mismo botón dos veces.
  const revisar = (rol, barra, quien) => {
    const fams = (barra || []).map(id => familiaDe(id)?.nombre).filter(Boolean);
    assert.equal(new Set(fams).size, fams.length, `${quien}: ${barra}`);
  };
  for (const [rol, d] of Object.entries(DE_FABRICA)) revisar(rol, d.barra, rol);
  for (const e of ENFOQUES) revisar("admin", e.barra, e.id);
});

// ── Las tarjetas del inicio se quitan y se vuelven a encontrar (Luis, 5 dic) ──
test("quitar_una_tarjeta_del_inicio_es_de_cada_quien_y_se_vuelve_a_poner", () => {
  const p0 = prefsVacias();
  assert.deepEqual(p0.quitadas, [], "de fábrica no hay nada quitado");
  const p1 = quitarTarjeta(p0, "preguntas");
  assert.ok(estaQuitada(p1, "preguntas") && !estaQuitada(p1, "empezar"));
  assert.notEqual(p1, p0, "devuelve preferencias nuevas, no cambia las que recibió"); assert.deepEqual(p0.quitadas, []);
  assert.equal(quitarTarjeta(p1, "preguntas"), p1, "quitarla dos veces no cambia nada (ni le pone otra hora al acomodo)");
  assert.equal(quitarTarjeta(p1, "una-que-no-existe"), p1, "sólo se quita lo que está dado de alta como tarjeta");
  const p2 = ponerTarjeta(p1, "preguntas");
  assert.ok(!estaQuitada(p2, "preguntas")); assert.equal(ponerTarjeta(p2, "preguntas"), p2, "ponerla cuando ya está no cambia nada");
  // Es de cada persona: en el mismo teléfono, lo que quitó una no se le quita a la otra.
  const todas = conPrefs(conPrefs({}, "fito", p1), "migue", p0);
  assert.ok(estaQuitada(prefsDe(todas, "fito"), "preguntas") && !estaQuitada(prefsDe(todas, "migue"), "preguntas"));
  // Lo guardado con algo que ya no es una tarjeta (o repetido) no estorba.
  assert.deepEqual(prefsDe({ x: { quitadas: ["preguntas", "preguntas", "ya-no-existe", 7] } }, "x").quitadas, ["preguntas"]);
  assert.deepEqual(prefsDe({ x: { quitadas: "preguntas" } }, "x").quitadas, []);
});

test("solo_se_ofrece_volver_a_poner_la_tarjeta_que_hoy_tendria_algo_que_decir", () => {
  const todo = quitarTarjeta(quitarTarjeta(prefsVacias(), "preguntas"), "empezar");
  // Nada quitado: nada que ofrecer, haya lo que haya.
  assert.deepEqual(tarjetasPorVolver("admin", prefsVacias(), { preguntas: 24, empezar: true }), []);
  // El administrador quitó las dos y las dos tienen algo: se ofrecen con lo que dirían.
  const dos = tarjetasPorVolver("admin", todo, { preguntas: 24, empezar: true });
  assert.deepEqual(dos.map(x => x.id), ["empezar", "preguntas"], "en el orden en que salen en el inicio");
  assert.equal(dos[1].dice, "Tiene 24 preguntas para ti"); assert.equal(dos[1].nombre, "AgroGestión te pregunta"); assert.ok(dos[0].dice && dos[0].icono);
  assert.equal(tarjetasPorVolver("admin", todo, { preguntas: 1 })[0].dice, "Tiene 1 pregunta para ti");
  assert.equal(tarjetasPorVolver("admin", todo, { preguntas: 20, delCampo: true })[0].dice, "Tiene 20 preguntas del campo, por si las sabes");
  // Sin preguntas por contestar no se ofrece: ponerla y que no salga nada es peor que no ofrecerla.
  assert.deepEqual(tarjetasPorVolver("agronomo", todo, { preguntas: 0 }), []);
  assert.deepEqual(tarjetasPorVolver("agronomo", todo, {}), []);
  // «Para empezar» deja de ofrecerse en cuanto hay un día de trabajo registrado: ya no tendría nada que decir.
  assert.deepEqual(tarjetasPorVolver("admin", todo, { preguntas: 0, empezar: false }), []);
  // A cada quien lo suyo: «Para empezar» es de la administración; al agrónomo no se le ofrece aunque la traiga quitada.
  assert.deepEqual(tarjetasPorVolver("agronomo", todo, { preguntas: 3, empezar: true }).map(x => x.id), ["preguntas"]);
  assert.deepEqual(tarjetasPorVolver("encargado", todo, { preguntas: 3, empezar: true }), [], "y a quien no tiene esas tarjetas, nada");
  // Buscando en el menú también se encuentran, sin acentos ni mayúsculas.
  assert.deepEqual(buscarTarjetas(dos, "PREGUNTA").map(x => x.id), ["preguntas"]);
  assert.deepEqual(buscarTarjetas(dos, "gestion").map(x => x.id), ["preguntas"]);
  assert.deepEqual(buscarTarjetas(dos, "empezar").map(x => x.id), ["empezar"]);
  assert.deepEqual(buscarTarjetas(dos, "banco"), []); assert.deepEqual(buscarTarjetas(dos, "  "), []); assert.deepEqual(buscarTarjetas(null, "preguntas"), []);
});

test("lo_que_se_quito_del_inicio_sigue_a_la_persona_a_otro_aparato_y_dejarlo_como_venia_lo_regresa", () => {
  // En el teléfono quitó la tarjeta hoy; en la computadora traía su acomodo de ayer, sin quitar nada.
  const tel = sellarAcomodo(quitarTarjeta({ ...prefsVacias(), inicio: ["banco"] }, "preguntas"), "2026-12-05T10:00:00.000Z");
  const compu = sellarAcomodo({ ...prefsVacias(), inicio: ["banco"] }, "2026-12-04T10:00:00.000Z");
  assert.ok(estaQuitada(mezclarPrefs(compu, tel), "preguntas"), "la computadora toma lo más reciente: ahí tampoco sale");
  assert.ok(estaQuitada(mezclarPrefs(tel, compu), "preguntas"), "y el teléfono no la revive por lo viejo de la nube");
  assert.ok(!mismoAcomodo(tel, compu), "quitar una tarjeta es un cambio de acomodo: se sube");
  assert.ok(mismoAcomodo(tel, { ...tel, uso: { banco: { n: 9 } } }), "el puro uso no");
  // Si después la volvió a poner en la computadora, eso es lo más reciente y gana entero.
  const compu2 = sellarAcomodo(ponerTarjeta(mezclarPrefs(compu, tel), "preguntas"), "2026-12-06T08:00:00.000Z");
  assert.ok(!estaQuitada(mezclarPrefs(tel, compu2), "preguntas"));
  // Lo guardado antes de que existiera esto no trae `quitadas`: es «nada quitado», no un error.
  assert.deepEqual(mezclarPrefs({ inicio: ["banco"], cuando: "2026-11-01T00:00:00.000Z" }, null).quitadas, []);
  // «Dejarlo como venía» regresa también las tarjetas.
  assert.deepEqual(volverALoDeFabrica(tel).quitadas, []);
});

test("cada_tarjeta_que_se_puede_quitar_tiene_nombre_icono_y_dueno_y_la_pantalla_la_usa", () => {
  for (const [id, t] of Object.entries(TARJETAS)) {
    assert.ok(t.nombre && t.sub && t.icono, id);
    assert.ok(Array.isArray(t.perfiles) && t.perfiles.length > 0 && t.perfiles.every(r => PANTALLAS_DE[r]), `${id}: sus perfiles existen`);
    assert.ok(new RegExp(`"${t.icono}":`).test(ICONOS), `${id}: su icono está en el mapa de iconos`);
    assert.ok(APP.includes(`useTarjetaDelInicio("${id}")`), `${id}: la tarjeta que sale en el inicio trae su ✕`);
    assert.ok(APP.includes(`aria-label="${t.nombre}"`), `${id}: la tarjeta se llama igual que como se ofrece volver a ponerla`);
  }
  // El renglón para volver a ponerlas está en «Tus accesos» y en el menú, y los dos leen la misma lista.
  assert.ok((APP.match(/<TarjetasQuitadas /g) || []).length >= 2, "en los dos lados");
  assert.ok(/tarjetas: tarjetasMenu/.test(APP) && /tarjetasPorVolver\(rolMenu, prefsMenu, estado\)/.test(APP), "la lista sale de lo que la persona quitó y de lo que hoy hay");
});

// ── Lo retirado del menú (Luis, 17 dic: «muchas pantallas hacen exactamente lo mismo») ──
test("lo_retirado_no_sale_en_el_menu_ni_en_las_pestanas_ni_en_el_buscador_y_su_destino_si", () => {
  for (const rol of Object.keys(PANTALLAS_DE)) for (const id of PANTALLAS_DE[rol]) {
    const d = destinoDe(rol, id); if (!d) continue;
    const ids = menuAgrupado(rol, prefsVacias()).flatMap(g => g.funciones.flatMap(x => x.familia || [x.id]));
    assert.ok(!ids.includes(id), `${rol} todavía ve ${id}`);
    assert.ok(ids.includes(d), `${rol} no ve ${d}`);
    assert.ok(!buscarEnMenu(rol, FUNCIONES[id].nombre).some(x => x.id === id), `${rol} encuentra ${id} buscando`);
    const p = pestanasDe(rol, d); if (p) assert.ok(!p.pestanas.some(m => m.id === id), `${id} sigue de pestaña`);
  }
});
test("el_registro_del_dia_se_queda_en_la_tabla_por_cortes", () => {
  assert.equal(destinoDe("admin", "registro-masivo"), "eldia");
  assert.equal(destinoDe("encargado", "reparto"), "eldia");
  assert.deepEqual(barraDe("encargado", prefsVacias()).map(x => x.id), ["checador", "eldia"]);
});
test("quien_tenia_anclada_una_retirada_se_queda_con_su_destino_sin_repetir", () => {
  const p = { ...prefsVacias(), inicio: ["registro-masivo", "reparto", "eldia", "resumen", "proyeccion"], barra: ["operacion", "panel-parcelas"] };
  assert.deepEqual(ancladasDe("admin", p), ["eldia", "panel-financiero"]);
  assert.deepEqual(enBarraDe("admin", p), ["panel-parcelas"]);
});
test("la_caja_de_la_bodega_se_le_queda_a_quien_no_tiene_el_punto_de_venta", () => {
  assert.equal(destinoDe("admin", "caja-bodega"), "pos");
  assert.equal(destinoDe("dueno", "caja-bodega"), null);
  assert.ok(menuAgrupado("dueno", prefsVacias()).some(g => g.funciones.some(x => (x.familia || [x.id]).includes("caja-bodega"))));
});
test("como_vamos_le_ensena_a_cada_perfil_solo_las_partes_que_ya_veia", () => {
  for (const [rol, partes] of Object.entries(PARTES_DE_COMO_VAMOS)) {
    assert.ok(PANTALLAS_DE[rol].includes("panel-financiero"), rol);
    assert.equal(partes.includes("semana"), PANTALLAS_DE[rol].includes("resumen"), `${rol}: semana`);
    assert.equal(partes.includes("viene"), PANTALLAS_DE[rol].includes("proyeccion"), `${rol}: lo que viene`);
  }
  assert.ok(!PARTES_DE_COMO_VAMOS.agronomo.includes("viene"), "el agrónomo no ve el pago estimado del personal");
  for (const rol of Object.keys(PANTALLAS_DE)) if (PANTALLAS_DE[rol].includes("panel-financiero")) assert.ok(PARTES_DE_COMO_VAMOS[rol], `${rol} abre ¿Cómo vamos? sin partes`);
});

// ── «+ Registrar» (Luis, 17 dic) ──
test("registrar_ofrece_a_cada_quien_solo_lo_que_puede_abrir_y_cada_cosa_va_a_una_pantalla_que_existe", () => {
  for (const x of REGISTRAR) assert.ok(FUNCIONES[x.pagina], x.pagina);
  for (const rol of Object.keys(PANTALLAS_DE)) for (const g of paraRegistrar(rol)) for (const x of g.cosas) {
    assert.ok(PANTALLAS_DE[rol].includes(x.pagina) && !destinoDe(rol, x.pagina), `${rol}: ${x.pagina}`);
  }
  assert.ok(!conRegistrar("trabajador") && !conRegistrar("bodega"), "la gente de campo tiene su propio inicio, la bodega su punto de venta");
  assert.ok(!paraRegistrar("agronomo").some(g => g.cosas.some(x => x.pagina === "nomina")), "el agrónomo no paga al personal");
  assert.equal(paraRegistrar("encargado")[0].cosas[0].pagina, "eldia", "lo primero es el trabajo de hoy");
  for (const rol of Object.keys(PANTALLAS_DE)) assert.ok(enBarraDe(rol, prefsVacias()).length <= topeBarra(rol));
});
