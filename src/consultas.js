// PREGUNTARLE AL RANCHO (Luis, 9 dic: «¿sería posible hacer lo mismo acá?… constrúyelo; si no hay datos suficientes pues
// se dice y no pasa nada»).
//
// En la conversación con AgroGestión se puede PREGUNTAR, además de dejar registros: «¿cuánto llevo gastado este mes y en
// qué?», «¿cuándo aplicamos en El 53 y con qué?», «¿qué pendientes quedaron?». Reglas que no se rompen:
//   · LA CUENTA LA HACE LA APP, con las mismas funciones que usan sus pantallas (el cierre de mes, el almacén, el riego,
//     la báscula). Aquí no se suma dinero por otro lado, y ningún modelo calcula ni redacta una cifra.
//   · Lo que no hay se DICE: «no hay nada registrado» no es un cero, y lo que falta para contestar (hectáreas, la
//     ubicación del rancho) se nombra.
//   · Cada quien pregunta sólo lo que ya puede ver: la respuesta sale de una pantalla, y si su perfil no la tiene, no
//     se contesta (se dice de cuál es).
//   · No decide ni diagnostica: dice lo registrado, de qué fechas, y dónde se ve el detalle.
//   · Una pregunta que no se sabe contestar lo dice y enseña cuáles sí; no se guarda como registro.
// Puro: recibe los datos y devuelve texto. La lluvia es la única que pide algo a internet (el archivo histórico), y lo
// hace quien llama; aquí sólo se arma la respuesta.
import { dineroQueSeMovio, datosDelDinero, loQueFaltaCobrar, CLASES_DE_DINERO } from "./dineroMovido.js";
import { fmt, fmtN, sumarDias, diaConNombre, diaDeLaSemana, estaCancelado, sumarDinero, saldoCredito, nombreDelProveedor, Alza } from "./calculos.js";
import { normalP, parcelaDicha, periodoDicho, MESES, finDeMes, mesEnPalabras, diasEntre, Dice, elAnio, vaEmpezando, deQueHabla, deTodo, gastadoEn, porHectareaDe, vendidoEn, comoVa, aQuien, deTodos, cuando } from "./deQueSePregunta.js";
import { nombreDelCultivo } from "./ciclosDelRancho.js";
import { cultivoEn, cultivoDeParcela } from "./ciclos.js";
import { riegosDe, pozosDe, ultimoRiego } from "./riego.js";
import { leFaltaVencimiento } from "./deudas.js";
import { salidasDe } from "./salidas.js";
import { rendimientoPorBascula } from "./rendimiento.js";
import { hoyEnElRancho, decirDeLaGente } from "./hoy.js";
import { gastosComoSePagaron, resultadoDe, flujoDe } from "./cuentas.js";
import { faltaLaBodega, DICE_SIN_LA_BODEGA } from "./bodegaYRancho.js";
import { resumenDelPeriodo, ATRASO_DIAS } from "./climaHistorico.js";

export { normalP, parcelaDicha, periodoDicho };
const fechaEnPalabras = (f, hoy = "") => `${diaConNombre(f)} de ${MESES[Number(f.slice(5, 7)) - 1]}${hoy && f.slice(0, 4) !== hoy.slice(0, 4) ? ` de ${f.slice(0, 4)}` : ""}`;
const hace = (f, hoy) => { const d = diasEntre(f, hoy); return d === 0 ? "hoy" : d === 1 ? "ayer" : d > 1 ? `hace ${d} días` : `en ${-d} día${d === -1 ? "" : "s"}`; };
const bonito = (k) => String(k || "").replace(/_/g, " ");

// ¿ES UNA PREGUNTA? Empieza como pregunta o trae su signo. «Compramos…», «Juan regó…» no lo son.
// Sin signo ni acento («cuando acabe Juan, que riegue») no se sabe: `parece` lo deja a quien llama, que sólo la trata
// como pregunta si además no trae nada que registrar.
const sinSignos = (t) => String(t || "").trim().toLowerCase().replace(/^[¿¡\s]+/, "");
export function esPregunta(frase) {
  const t = String(frase || "").trim(), n = normalP(t);
  if (!n) return false;
  if (/[¿?]/.test(t)) return true;
  if (/^(cuánto|cuánta|cuántos|cuántas|cuándo|cuál|cuáles|quién|quiénes|qué|cómo)\b/.test(sinSignos(t))) return true;
  return /^(dime |comparame|compara |hace cuanto)/.test(n);
}
// «Cuando acabe el riego, que pasen al 4» es una instrucción, no una pregunta.
const ES_INSTRUCCION = /^cuando (se )?(acabe|acaben|termine|terminen|llegue|lleguen|salga|salgan|pueda|puedan|puedas|este|esten|haya|hayan|venga|vengan|empiece|empiecen|pase|pasen|deje|dejen)\b/;
export const parecePregunta = (frase) => { const n = sinCortesia(frase); return !ES_INSTRUCCION.test(n) && /^((a|de|en|por|para) )?(cuanto|cuanta|cuantos|cuantas|cuando|cual|cuales|quien|quienes|que |como va|como vamos|como estuvo)/.test(n); };

// COMO SE ESCRIBE EN UN CHAT (24 dic): «gastos del mes», «las deudas», «dame las ventas de noviembre», «oye cuánto le debemos al del chile». Sin signo, sin acento
// y a veces sin verbo, eso contestaba «esa pregunta todavía no la sé». Se quita la cortesía del principio, y lo que sólo NOMBRA algo que se sabe contestar (el
// `nombra` de cada consulta) es pregunta. No lo es si trae algo que registrar: una cantidad («gastos de gasolina 2500»), una lista («pendientes: comprar
// manguera») o más palabras que una pregunta corta. Ante la duda, no es pregunta: contestar de más estorba; dejar de anotar algo, se pierde.
const CORTESIA = /^(?:(?:oye|oiga|hey|hola|buenas?|buenos dias|buenas (?:tardes|noches)|bueno|pues|y|a ver|por favor|porfa|porfavor|disculpa|agrogestion|(?:me )?(?:puedes|podrias) (?:decirme|darme|ensenarme|mostrarme|pasarme|decir|dar|ensenar|mostrar|pasar)|(?:quiero|quisiera|necesito|ocupo) (?:ver|saber)|sabes|dime|dame|pasame|muestrame|ensename|mandame|ver) )+/;
const sinCortesia = (frase) => normalP(frase).replace(CORTESIA, "");
const SOLO_NOMBRA = /^(?:(?:los?|las?|el|mis?|nuestr[oa]s?|tod[oa]s?|total|resumen|reporte|lista|relacion|de|del) )*/;
const UNIDAD = "(?:kilos?|kgs?|cajas?|bultos?|litros?|lts?|toneladas?|tons?|pesos|mil|costales|arpillas|reguladores|personas|gente|horas|hectareas|has?|piezas|viajes?)";
const TRAE_ALGO = new RegExp(`\\b\\d+ ?${UNIDAD}\\b|\\b(?!20\\d\\d\\b)\\d{3,}\\b(?! (?:dias|semanas|meses))`);
const nombraAlgo = (frase) => {
  const n = sinCortesia(frase); if (/[:\n$]/.test(String(frase || "").trim()) || TRAE_ALGO.test(n) || n.split(" ").length > 12) return null;
  const que = n.replace(SOLO_NOMBRA, ""); return ORDEN.find(k => C[k].nombra?.test(que)) || null;
};

// ─── Las preguntas que se saben contestar ─────────────────────────────────────────────────────────────────────────
// `pantallas`: de cuál sale la respuesta; basta que el perfil tenga UNA. `ejemplo`: cómo se pregunta.
const DE_DINERO = /\b(gast|cost)/;   // «¿cuánto nos ha costado el riego?» pregunta por el dinero, no por cuándo se regó
const C = {}, CUAL = (h) => ({ texto: `¿De cuál: ${h.varias.join(" o ")}? Pregúntalo con su nombre completo.` });

C.gasto = {
  nombre: "Lo gastado en un mes y en qué", pantallas: ["contabilidad", "reportes"], irA: "contabilidad", ejemplo: "¿Cuánto llevo gastado este mes y en qué?",
  nombra: /^(gastos?|costos?)\b/,
  entiende: (n) => /\b(gast|costo|costado|cuesta|llevo|llevamos)/.test(n) && /\b(gast|cost)/.test(n) && !/por hectarea|por ha\b/.test(n),
  responde: ({ frase, data, hoy, costoDe }) => {
    const h = deQueHabla(frase, data), p = cuando(h, frase, hoy); if (h.varias) return CUAL(h);
    if (!deTodo(h)) return gastadoEn(h, { q: p, hoy, data, costoDe });
    const c = costoDe({ desde: p.desde, hasta: p.hasta });
    const fuera = [c.paraAlmacen > 0 ? `comprado para el almacén ${fmt(c.paraAlmacen)} (no es gasto hasta que se use)` : "", c.porClasificar?.monto > 0 ? `${c.porClasificar.n} compra${c.porClasificar.n === 1 ? "" : "s"} de insumos por clasificar, ${fmt(c.porClasificar.monto)}` : ""].filter(Boolean);
    if (!(c.rancho > 0)) return { sinDatos: true, texto: `No hay ningún gasto ni costo registrado ${p.dice}.${fuera.length ? ` Aparte, sin ser gasto todavía: ${fuera.join("; ")}.` : ""}` };
    const lineas = [];
    const top = (l, que, cuanto, n = 3) => l.filter(x => cuanto(x) > 0).sort((a, b) => cuanto(b) - cuanto(a)).slice(0, n).map(x => `${que(x)} ${fmt(cuanto(x))}`).join(", ");
    if (c.completo > 0) lineas.push(`· En las parcelas: ${fmt(c.completo)} (${top(c.renglones, r => r.nombre, r => r.completo)}${c.renglones.filter(r => r.completo > 0).length > 3 ? "…" : ""})`);
    if (c.bodega?.total > 0) lineas.push(`· Trabajo de bodega: ${fmt(c.bodega.total)}`);
    if (c.sinParcela?.total > 0) lineas.push(`· Sin parcela: ${fmt(c.sinParcela.total)}`);
    if (c.generales?.total > 0) lineas.push(`· Gastos generales: ${fmt(c.generales.total)} (${top(c.generales.porCategoria, x => bonito(x.categoria), x => x.monto)}${c.generales.porCategoria.filter(x => x.monto > 0).length > 3 ? "…" : ""})`);
    if (c.pendiente > 0) lineas.push(`· Indirectos todavía sin repartir: ${fmt(c.pendiente)}`);
    if (c.noProduccion > 0) lineas.push(`· Fuera de producción: ${fmt(c.noProduccion)}`);
    return { texto: [`${Dice(p)} ${p.hasta < hoy ? "fueron" : "el rancho lleva"} ${fmt(c.rancho)} entre costo y gasto:`, ...lineas, fuera.length ? `Aparte, sin ser gasto todavía: ${fuera.join("; ")}.` : "", "Es lo causado (lo usado y lo trabajado), no el dinero que salió del banco."].filter(Boolean).join("\n") };
  },
};

C.costoHa = {
  nombre: "Lo gastado por hectárea en cada parcela", pantallas: ["contabilidad", "reportes"], irA: "reportes", ejemplo: "¿Cuánto llevamos gastado por hectárea en El 53?",
  nombra: /^(gastos?|costos?) por (hectarea|ha)\b/,
  entiende: (n) => /por hectarea|por ha\b/.test(n) && /\b(gast|cost|llev)/.test(n),
  responde: ({ frase, data, hoy, costoDe }) => {
    const dicha = deQueHabla(frase, data), q = cuando(dicha, frase, hoy), p = q.deFabrica ? elAnio(hoy) : q, c = costoDe({ desde: p.desde, hasta: p.hasta });
    if (dicha.varias) return CUAL(dicha);
    if (dicha.cultivos && !dicha.parcela) return porHectareaDe(dicha, { hoy, data, numero: fmtN });
    let r = c.renglones.filter(x => x.completo > 0);
    if (dicha.parcela) r = r.filter(x => x.parcelaId === dicha.parcela.id);
    if (!r.length) return { sinDatos: true, texto: `No hay costo registrado ${p.dice} ${dicha.parcela ? `para ${dicha.parcela.nombre}` : "en ninguna parcela"}.` };
    const lineas = r.sort((a, b) => b.completo - a.completo).slice(0, 8).map(x => { const ha = Number((data.parcelas || []).find(p => p.id === x.parcelaId)?.hectareas) || 0; return `· ${x.nombre}: ${fmt(x.completo)}${ha > 0 ? ` en ${fmtN(ha)} ha = ${fmt(Math.round(x.completo / ha))} por hectárea` : " (no tiene hectáreas: por hectárea no se sabe)"}`; });
    return { texto: [`${Dice(p).replace(/,$/, "")}, costo completo (directo más lo indirecto ya repartido):`, ...lineas, r.length > 8 ? `…y ${r.length - 8} parcelas más.` : "", c.pendiente > 0 ? `Falta: ${fmt(c.pendiente)} de indirectos todavía no están repartidos a ninguna parcela.` : ""].filter(Boolean).join("\n") };
  },
};

C.aplicacion = {
  nombre: "Cuándo se aplicó en una parcela y con qué", pantallas: ["aplicaciones"], irA: "aplicaciones", ejemplo: "¿Cuándo aplicamos en El 53 y con qué?",
  nombra: /^(aplicaciones|fumigaciones)\b/,
  entiende: (n) => !DE_DINERO.test(n) && /\b(aplic|fumig|fertiliz|asperj|se le echo|le echamos|le pusimos)/.test(n) && /\b(cuando|que|ultima|ultimo|con que|hace cuanto)\b/.test(n),
  responde: ({ frase, data, hoy }) => {
    const dicha = deQueHabla(frase, data), nombre = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "una parcela que ya no está";
    if (dicha.varias) return CUAL(dicha);
    let l = (data.aplicaciones || []).filter(a => a && !estaCancelado(a) && a.fecha);
    if (dicha.parcela) l = l.filter(a => a.parcelaId === dicha.parcela.id);
    if (dicha.cultivos) l = l.filter(a => (a.cultivo ? [a.cultivo] : cultivoEn(data.siembras, a.parcelaId, a.fecha).cultivos).some(c => dicha.cultivos.includes(nombreDelCultivo(c))));
    const lugar = [dicha.cultivos?.join(" y "), dicha.parcela?.nombre].filter(Boolean).join(" en ");
    l.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    if (!l.length) return { sinDatos: true, texto: `No hay ninguna aplicación registrada${lugar ? ` en ${lugar}` : ""}.` };
    const una = (a) => `${fechaEnPalabras(a.fecha, hoy)} (${hace(a.fecha, hoy)})${dicha.parcela ? "" : `, ${nombre(a.parcelaId)}`}: ${a.tipo || "aplicación"}${(a.productos || []).length ? ` con ${a.productos.map(p => `${p.nombre}${p.dosis ? ` ${fmtN(Number(p.dosis))} ${p.unidad || ""}`.trimEnd() : ""}`).join(", ")}` : ", sin productos anotados"}`;
    const sinDosis = l.slice(0, 3).some(a => (a.productos || []).some(p => !p.dosis));
    return { texto: [`${lugar ? `En ${lugar}, la` : "La"} última aplicación registrada fue el ${una(l[0])}.`, ...l.slice(1, 3).map(a => `· Antes: el ${una(a)}.`), l.length > 3 ? `Hay ${l.length - 3} más en Aplicaciones.` : "", sinDosis ? "Falta: hay productos anotados sin dosis." : ""].filter(Boolean).join("\n") };
  },
};

C.riego = {
  nombre: "Cuándo se regó cada parcela", pantallas: ["riego"], irA: "riego", ejemplo: "¿Cuándo fue el último riego de Rancho 4?",
  nombra: /^riegos\b/,
  entiende: (n) => !DE_DINERO.test(n) && /\b(riego|riegos|rego|regamos|regaron|regar)\b/.test(n),
  responde: ({ frase, data, hoy }) => {
    const pozos = pozosDe(data.eventos || []), riegos = riegosDe(data.eventos || [], { pozos, parcelas: data.parcelas || [] }), dicha = deQueHabla(frase, data);
    if (dicha.varias) return CUAL(dicha);
    if (!riegos.length) return { sinDatos: true, texto: "No hay ningún riego registrado todavía." };
    // De un cultivo: las parcelas que hoy lo tienen, según el Calendario o, si no dice nada, lo anotado en su ficha.
    const lasDe = dicha.parcela ? [dicha.parcela] : (data.parcelas || []).filter(p => !dicha.cultivos || cultivoDeParcela(p, data.siembras, hoy).split(" y ").some(c => dicha.cultivos.includes(nombreDelCultivo(c))));
    if (!lasDe.length) return { sinDatos: true, texto: `Ninguna parcela tiene ${dicha.cultivos.join(" ni ")} sembrado hoy: no sé de cuáles decirte el riego.` };
    const u = ultimoRiego(riegos, lasDe, hoy);
    const una = (x) => x.ultimo ? `${x.parcela}: el ${fechaEnPalabras(x.ultimo, hoy)} (${hace(x.ultimo, hoy)})${x.lamina !== null ? `, ${fmtN(x.lamina)} mm de lámina` : ""}` : `${x.parcela}: no tiene ningún riego registrado`;
    if (dicha.parcela) return { texto: `${una(u[0])}.` };
    const con = u.filter(x => x.ultimo), sin = u.filter(x => !x.ultimo);
    return { texto: ["Último riego registrado, de la que lleva más días a la más reciente:", ...con.slice(0, 8).map(x => `· ${una(x)}`), sin.length ? `Sin ningún riego registrado: ${sin.length} parcela${sin.length === 1 ? "" : "s"}.` : ""].filter(Boolean).join("\n") };
  },
};

C.pendientes = {
  nombre: "Los pendientes y de quién son", pantallas: ["tareas", "eldia", "indicaciones"], irA: "tareas", ejemplo: "¿Qué pendientes quedaron esta semana y quién es el encargado?",
  nombra: /^(tareas )?pendientes\b/,
  entiende: (n) => /\b(pendiente|pendientes|falta por hacer|quedo por hacer|quedaron por hacer)\b/.test(n),
  responde: ({ data, hoy }) => {
    const gente = [...(data.trabajadores || []), ...(data.encargados || []), ...(data.cuadrillas || [])], quien = (id) => gente.find(g => g.id === id)?.nombre || "sin asignar";
    const lunes = sumarDias(hoy, 1 - diaDeLaSemana(hoy));
    const tareas = (data.tareas || []).filter(t => t && !estaCancelado(t) && t.estado !== "completada").map(t => ({ que: t.titulo || t.desc || "tarea", de: quien(t.asignadoA), fecha: t.fecha || "" }));
    const plan = (data.indicaciones || []).filter(i => i && i.tipo === "tarea" && i.estado === "mandada" && !estaCancelado(i) && i.fecha >= lunes && i.fecha <= hoy).map(i => ({ que: i.resumen || i.que || "tarea", de: quien(i.asignadoA), fecha: i.fecha }));
    const inc = (data.incidencias || []).filter(i => i && !estaCancelado(i) && i.estado === "pendiente").map(i => ({ que: i.desc || i.tipo || "incidencia", de: quien(i.trabajadorId), fecha: i.fecha || "" }));
    if (!tareas.length && !plan.length && !inc.length) return { sinDatos: true, texto: "No hay ningún pendiente registrado: ni tareas sin completar, ni tareas del plan de esta semana sin marcar como hechas, ni incidencias sin atender." };
    const bloque = (titulo, l) => l.length ? [`${titulo} (${l.length}):`, ...l.slice(0, 6).map(x => `· ${x.que} — ${x.de}${x.fecha ? `, del ${diaConNombre(x.fecha)}` : ""}`), l.length > 6 ? `  …y ${l.length - 6} más.` : ""].filter(Boolean) : [];
    return { texto: [...bloque("Tareas sin completar", tareas), ...bloque("Del plan de esta semana, sin marcar como hechas", plan), ...bloque("Incidencias sin atender", inc), plan.length ? "«Sin marcar como hecha» no quiere decir que no se hizo: sólo que nadie la marcó." : ""].filter(Boolean).join("\n") };
  },
};

// Lo que se debe, con el nombre de a quién como lo dice Deudas (una deuda puede traer sólo su proveedor del catálogo).
const conSaldo = (data) => (data.creditos || []).filter(c => c && !estaCancelado(c)).map(c => ({ ...c, proveedor: nombreDelProveedor(c, data.proveedores || []) || c.proveedor || "", saldo: saldoCredito(c).saldo })).filter(c => c.saldo > 0);
// Lo de UNA persona o un proveedor que se nombra: lo que se le debe, lo que nos debe por la báscula o lo que se le prestó.
function deUnaPersona(frase, { data, hoy, rolPuede }) {
  const vivos = rolPuede("deudas") ? conSaldo(data) : [], bascula = rolPuede("consignaciones") ? loQueFaltaCobrar(data).bascula : [];
  const nombre = (id) => [...(data.trabajadores || []), ...(data.encargados || [])].find(x => x.id === id)?.nombre || "", prestado = rolPuede("nomina") ? (data.prestamos || []).filter(x => x && !estaCancelado(x) && x.estado === "activo").map(x => ({ quien: nombre(x.trabajadorId), saldo: sumarDinero(Number(x.monto) || 0, -(Number(x.abonado) || 0)) })).filter(x => x.saldo > 0) : [];
  const quien = aQuien(frase, [...vivos.map(c => c.proveedor), ...bascula.map(x => x.quien), ...prestado.map(x => x.quien)]); if (!quien) return null;
  const debemos = vivos.filter(c => c.proveedor === quien), cobrar = bascula.filter(x => x.quien === quien), suyos = prestado.filter(x => x.quien === quien);
  return { texto: [debemos.length ? `A ${quien} se le debe ${fmt(sumarDinero(debemos.map(c => c.saldo)))} en ${debemos.length} deuda${debemos.length === 1 ? "" : "s"}.` : "", ...debemos.map(c => `· ${c.concepto || "Deuda"}: ${fmt(c.saldo)}${c.vencimiento ? `, ${c.vencimiento < hoy ? "se venció" : "se vence"} el ${fechaEnPalabras(c.vencimiento, hoy)}` : ""}`),
    ...cobrar.map(x => `${quien} debe ${fmt(x.monto)}, de ${x.salidas} ${x.salidas === 1 ? "salida" : "salidas"} por báscula.`), suyos.length ? `${quien} debe ${fmt(sumarDinero(suyos.map(x => x.saldo)))} de lo que se le prestó.` : ""].filter(Boolean).join("\n") };
}
// «¿Cuánto debe Fulano?», «¿cuánto le debemos a Fulano?»: el nombre dicho, si no es «la gente», «todos» o una fecha.
const nombreSinDeuda = (frase) => { const m = /\b(?:debe|deben|debemos|debo|debiendo)\s+(?:a\s+|al\s+)?(?:(?:el|la|los|las|don|doña|señor|sr)\s+)?([A-ZÁÉÍÓÚÑ][\p{L}]+)/u.exec(String(frase || "")); return m && !deTodos(m[1]) ? m[1] : ""; };
// «Uno $400, Otro $50 y 3 más»: lo de la misma persona, sumado y dicho una vez; de más a menos.
const porNombre = (l, cuantos) => { const m = new Map(); for (const [quien, monto] of l) m.set(quien, sumarDinero(m.get(quien) || 0, monto)); const x = [...m].sort((a, b) => b[1] - a[1]); return `${x.slice(0, cuantos).map(([quien, monto]) => `${quien} ${fmt(monto)}`).join(", ")}${x.length > cuantos ? ` y ${x.length - cuantos} más` : ""}`; };
C.cuentas = {
  nombre: "Lo que se debe y lo que falta por cobrar", pantallas: ["deudas", "consignaciones"], irA: "deudas", ejemplo: "Dime las cuentas por cobrar y por pagar del próximo mes",
  nombra: /^(cuentas|pagos) pendientes\b|^(cuentas )?por (cobrar|pagar)\b|^(deudas?|adeudos?)\b/,
  entiende: (n) => /por cobrar|por pagar|debemos|\bnos deben?\b|\bse deben?\b|\bcuanto deben?\b|\bdebo\b|deudas|deuda\b|adeud/.test(n),
  responde: ({ frase, data, hoy, rolPuede, porPagarDeLaSemana }) => {
    const lineas = [], uno = deUnaPersona(frase, { data, hoy, rolPuede }); if (uno) return uno;
    const otro = nombreSinDeuda(frase); if (otro) lineas.push(`A nombre de «${otro}» no hay nada registrado. Lo que sí hay:`);
    // «¿Quién nos debe?» pregunta por lo de ellos y «¿cuánto debemos?», por lo nuestro: se contesta eso. Preguntando por los dos (o sin decir), los dos.
    const n = normalP(frase), nos = /\b(nos|me|le|les) deben?\b|\bpor cobrar|\bprestam|\bprestad/.test(n), nuestro = /\bdebemos\b|\bdebo\b|\bpor pagar|\bdeudas?\b|\badeud|\bpagos pendientes\b|\bse deben?\b/.test(n), loSuyo = nos || !nuestro, loNuestro = nuestro || !nos;
    if (loNuestro && rolPuede("deudas")) {
      const vivos = conSaldo(data);
      const mesQueViene = sumarDias(finDeMes(hoy.slice(0, 7)), 1).slice(0, 7);
      const vencidas = vivos.filter(c => c.vencimiento && c.vencimiento < hoy), prox = vivos.filter(c => c.vencimiento && c.vencimiento.slice(0, 7) === mesQueViene), esteMes = vivos.filter(c => c.vencimiento && c.vencimiento >= hoy && c.vencimiento.slice(0, 7) === hoy.slice(0, 7)), conCosecha = vivos.filter(c => !c.vencimiento && !leFaltaVencimiento(c)), sinFecha = vivos.filter(leFaltaVencimiento);
      const S = (l) => fmt(sumarDinero(l.map(c => c.saldo))), quienes = (l) => porNombre(l.map(c => [c.proveedor || c.concepto || "sin nombre", c.saldo]), 3);
      if (!vivos.length) lineas.push("Por pagar: no hay ninguna deuda con saldo registrada.");
      else lineas.push(`Por pagar: ${S(vivos)} en ${vivos.length} deuda${vivos.length === 1 ? "" : "s"}.`,
        ...(vencidas.length ? [`· Ya vencidas: ${S(vencidas)} (${quienes(vencidas)})`] : []), ...(esteMes.length ? [`· Vencen en lo que queda de ${mesEnPalabras(hoy.slice(0, 7))}: ${S(esteMes)} (${quienes(esteMes)})`] : []),
        ...(prox.length || /\b(proximo mes|mes (que (viene|entra|sigue)|proximo|siguiente))\b/.test(n) ? [`· Vencen en ${mesEnPalabras(mesQueViene)}: ${prox.length ? `${S(prox)} (${quienes(prox)})` : "ninguna con esa fecha"}`] : []), ...(conCosecha.length ? [`· Se pagan con cosecha: ${S(conCosecha)} (${quienes(conCosecha)})`] : []), ...(sinFecha.length ? [`· Sin fecha de vencimiento: ${S(sinFecha)} en ${sinFecha.length}`] : []));
    }
    if (loSuyo && rolPuede("consignaciones")) {
      const q = loQueFaltaCobrar(data), pend = q.embarques, hay = q.bascula.length || q.deMas.length;
      if (!hay && !pend.length) lineas.push("Por cobrar: nada pendiente, ni de la báscula ni de embarques.");
      else {
        if (hay) lineas.push(`Por cobrar: ${fmt(q.total)}.`, ...q.bascula.slice(0, 5).map(x => `· ${x.quien} ${fmt(x.monto)}, de ${x.salidas} ${x.salidas === 1 ? "salida" : "salidas"} por báscula`), ...q.deMas.map(x => `· Se le entregó de más a ${x.quien}: ${fmt(x.monto)}`));
        if (pend.length) lineas.push(`${hay ? "· " : "Por cobrar: "}${pend.length} embarque${pend.length === 1 ? "" : "s"} pendiente${pend.length === 1 ? "" : "s"}, ${fmtN(Math.round(q.kgEmbarques))} kg.${pend.some(e => e.montoCobrado > 0) ? ` Llevan cobrado ${fmt(sumarDinero(pend.map(e => e.montoCobrado || 0)))}.` : ""} El importe no se sabe hasta que se pacta el precio de cada uno.`);
      }
    }
    if (rolPuede("nomina")) {
      // (Las deudas que se vencen ya van arriba; lo que la app no sabe, como la luz, viene sin monto.)
      const sem = loNuestro ? (porPagarDeLaSemana?.() || []).filter(x => x.de !== "deuda" && Number(x.monto) > 0) : []; if (sem.length) lineas.push("De esta semana, a la gente:", ...sem.map(x => `· ${x.concepto}: ${fmt(Number(x.monto))}`));
      const debe = !loSuyo ? [] : (data.prestamos || []).filter(x => x && !estaCancelado(x) && x.estado === "activo").map(x => ({ de: x.trabajadorId, saldo: sumarDinero(Number(x.monto) || 0, -(Number(x.abonado) || 0)) })).filter(x => x.saldo > 0), cuantos = new Set(debe.map(x => x.de)).size, gente = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(t => [t.id, t.nombre])), conNombre = debe.filter(x => gente.get(x.de));
      if (cuantos) lineas.push(`Prestado al personal: ${fmt(sumarDinero(debe.map(x => x.saldo)))} a ${cuantos} persona${cuantos === 1 ? "" : "s"}${conNombre.length ? ` (${porNombre(conNombre.map(x => [gente.get(x.de), x.saldo]), 6)})` : ""}.`);
    }
    return { texto: lineas.join("\n"), sinDatos: lineas.every(l => /no hay ning|nada pendiente|no hay nada/.test(l)) };
  },
};

C.rendimiento = {
  nombre: "Lo que salió por báscula, de un año contra el anterior", pantallas: ["rendimiento-parcelas", "salidas"], irA: "rendimiento-parcelas", ejemplo: "Compárame el rendimiento de este año contra el pasado",
  nombra: /^rendimientos?\b/,
  entiende: (n) => /\b(rendimiento|rindio|rindieron|kilos por hectarea|cuanto dio|cuanto salio|cuantos kilos|toneladas)\b/.test(n),
  responde: ({ frase, data, hoy }) => {
    const r = rendimientoPorBascula(salidasDe(data.eventos || []), data.parcelas || [], data.siembras || []), dicha = deQueHabla(frase, data), anio = hoy.slice(0, 4), antes = String(Number(anio) - 1);
    if (dicha.varias) return CUAL(dicha);
    const l = r.filter(x => x.kg > 0 && (!dicha.parcela || x.parcelaId === dicha.parcela.id) && (!dicha.cultivos || dicha.cultivos.includes(nombreDelCultivo(x.cultivo))));
    if (!l.length) return { sinDatos: true, texto: `No hay ninguna salida por báscula con su pesada completa${dicha.cultivos ? ` de ${dicha.cultivos.join(" ni de ")}` : ""}${dicha.parcela ? ` de ${dicha.parcela.nombre}` : ""}. Lo encajado en la corrida se ve aparte, en Rendimiento.` };
    const de = (a) => l.filter(x => x.anio === a), una = (x) => `${x.parcela} · ${x.cultivo || "sin cultivo"}: ${fmtN(Math.round(x.kg))} kg${x.kgHa !== null ? ` (${fmtN(x.kgHa)} kg por hectárea)` : " (sin hectáreas: por hectárea no se sabe)"}`;
    const lineas = [];
    for (const a of [anio, antes]) { const d = de(a); lineas.push(d.length ? `${a}: ${fmtN(Math.round(d.reduce((s, x) => s + x.kg, 0)))} kg por báscula` : `${a}: nada registrado por báscula`, ...d.slice(0, 5).map(x => `· ${una(x)}`)); }
    if (de(anio).length && de(antes).length) lineas.push("Son los kilos netos que marcó la báscula; no dice por qué un año dio más o menos.");
    else lineas.push("Todavía no hay dos años con qué comparar.");
    return { texto: lineas.join("\n") };
  },
};

C.hoy = {
  nombre: "Lo que se ha registrado hoy", pantallas: ["eldia", "operacion", "resumen"], irA: "eldia", ejemplo: "¿Qué se ha hecho hoy?",
  entiende: (n) => /\bhoy\b/.test(n) && /\b(que se hizo|que se ha hecho|que hicieron|quien vino|quienes vinieron|cuantos vinieron|como va|como vamos|que paso|que hay)\b/.test(n),
  responde: ({ data, hoy, ahora, rolPuede }) => {
    const h = hoyEnElRancho({ eventos: data.eventos || [], trabajadores: data.trabajadores || [], encargados: data.encargados || [], actividades: data.actividadesContables || data.actividades || [], asistencia: data.asistencia || [], parcelas: data.parcelas || [], egresos: gastosComoSePagaron(data), ingresos: data.ingresosContables || data.ingresos || [], movido: dineroQueSeMovio(datosDelDinero(data, hoy)).movs, incidencias: data.incidencias || [], aplicaciones: data.aplicaciones || [], hoy, ahora });
    const dinero = rolPuede("contabilidad");
    if (!h.hayAlgo && !(dinero && (h.gastos.cuantos || h.ventas.cuantos || h.pagos.cuantos))) return { sinDatos: true, texto: "Hoy no hay nada registrado todavía: nadie ha checado, ni hay trabajo ni aplicaciones capturadas. Eso no quiere decir que nadie vino." };
    const g = h.gente, lineas = [`Gente: hay registro de ${g.conAlgo} de ${g.total}; ${decirDeLaGente(g).join("; ")}.`];
    if (h.trabajos.length) lineas.push("Trabajo registrado:", ...h.trabajos.slice(0, 6).map(t => `· ${t.actividad} en ${t.parcela}: ${t.personas} persona${t.personas === 1 ? "" : "s"}`));
    else lineas.push("Trabajo: nada registrado todavía.");
    if (h.aplicaciones.length) lineas.push(`Aplicaciones: ${h.aplicaciones.map(a => `${a.parcela}${a.productos.length ? ` (${a.productos.join(", ")})` : ""}`).join("; ")}.`);
    if (h.incidencias.pendientes.length) lineas.push(`Incidencias sin atender: ${h.incidencias.pendientes.length}.`);
    if (dinero) lineas.push(`Gastos capturados hoy: ${h.gastos.cuantos ? `${h.gastos.cuantos}, ${fmt(h.gastos.total)}` : "ninguno"}. Ventas: ${h.ventas.cuantos ? `${h.ventas.cuantos}, ${fmt(h.ventas.total)}` : "ninguna"}.${h.pagos.cuantos ? ` Pagos a la gente: ${fmt(h.pagos.total)}.` : ""}`);
    return { texto: lineas.join("\n") };
  },
};

// Lo que se le pagó a la gente: el dinero que salió, del flujo de efectivo, con los nombres que tiene ahí.
C.pagado = {
  nombre: "Lo que se le pagó a la gente", pantallas: ["nomina"], irA: "nomina", ejemplo: "¿Cuánto le pagamos a la gente la semana pasada?",
  nombra: /^(pagos|nominas?|rayas?)\b/,
  entiende: (n) => (/\b(pagamos|pagaron|pagado|pago|pague)\b/.test(n) && /\b(a|al|de|en|la) /.test(n) && !/\bpor (pagar|cobrar)|\bfalta/.test(n)) || /\bcuanto (fue|es|salio) (de )?la (raya|nomina)\b/.test(n),
  responde: ({ frase, data, hoy, porPagarDeLaSemana }) => {
    const h = deQueHabla(frase, data), p = cuando(h, frase, hoy), n = normalP(h.otra || ""), aLaGente = !h.otra || /^(gente|rayas?|nominas?|personal|trabajador(es)?|sueldos?|salarios?)$/.test(n);
    if (!aLaGente) return { sinDatos: true, texto: `Lo de «${h.otra}» aparte no lo sé decir. Lo de una sola persona está en Mano de obra, en «Por persona»; de todos juntos sí: «¿Cuánto le pagamos a la gente la semana pasada?».` };
    const l = Object.entries(flujoDe(data, { desde: p.desde, hasta: p.hasta }).detalle).filter(([k, m]) => CLASES_DE_DINERO[k]?.grupo === "nomina" && m > 0).sort((a, b) => b[1] - a[1]);
    // Entre semana la raya todavía no se paga: se dice lo que falta, con la cuenta de «¿Alcanza para el sábado?».
    const sem = p.hasta === hoy ? (porPagarDeLaSemana?.() || []).filter(x => x.de !== "deuda" && Number(x.monto) > 0) : [], falta = sem.length ? `Falta por pagar: ${sem.map(x => `${x.concepto[0].toLowerCase()}${x.concepto.slice(1)} ${fmt(Number(x.monto))}`).join("; ")}.` : "";
    if (!l.length) return { sinDatos: !falta, texto: [`No hay ningún pago a la gente registrado ${p.dice}.`, falta].filter(Boolean).join("\n") };
    return { texto: [`${Dice(p)} se le pagaron ${fmt(sumarDinero(l.map(([, m]) => m)))} a la gente:`, ...l.map(([k, m]) => `· ${Alza(CLASES_DE_DINERO[k].nombre)}: ${fmt(m)}`), falta, "Es el dinero que salió esos días, no lo que se trabajó."].filter(Boolean).join("\n") };
  },
};
const SIN_BODEGA = (data, rol) => (faltaLaBodega(data, rol) ? DICE_SIN_LA_BODEGA : "");
C.venta = {
  nombre: "Lo vendido en un mes, un año o una semana", pantallas: ["contabilidad", "reportes"], irA: "contabilidad", ejemplo: "¿Cuánto vendimos este mes?",
  nombra: /^(ventas|ingresos)\b/,
  entiende: (n) => /\b(vendi(mos|eron|o|do)?|vendemos|ventas?|ingresos?)\b/.test(n) && !/\b(gast|cost)/.test(n),
  responde: ({ frase, data, hoy, rol }) => {
    const h = deQueHabla(frase, data), p = cuando(h, frase, hoy), falta = SIN_BODEGA(data, rol); if (h.varias) return CUAL(h);
    if (!deTodo(h)) { const x = vendidoEn(h, { q: p, hoy, data }); return { ...x, texto: [x.texto, falta].filter(Boolean).join("\n") }; }
    const r = resultadoDe(data, { desde: p.desde, hasta: p.hasta });
    if (!(r.ingresos > 0)) return { sinDatos: true, texto: `No hay ninguna venta registrada ${p.dice}.${falta ? ` ${falta}` : ""}` };
    const de = r.lineasIngreso.length > 1 || r.lineasIngreso[0]?.clave !== "captura" ? r.lineasIngreso.map(l => `· ${l.nombre}: ${fmt(l.monto)}`) : [];
    return { texto: [`${Dice(p)} ${p.hasta < hoy ? "fueron" : "van"} ${fmt(r.ingresos)} de ventas e ingresos${de.length ? ":" : "."}`, ...de, falta, "Es lo vendido, se haya cobrado o no."].filter(Boolean).join("\n") };
  },
};
C.resultado = {
  nombre: "Cómo vamos: lo vendido contra lo que costó", pantallas: ["contabilidad", "reportes"], irA: "contabilidad", ejemplo: "¿Cómo vamos este año?",
  nombra: /^(utilidad(es)?|ganancias?|perdidas|resultados?)\b/,
  entiende: (n) => /\bgan(amos|ado|ancias?)\b|\butilidad(es)?\b|\bperdi(mos|das?|do)\b|\bresultado (del|de este|de la|de esta) (ano|mes|semana|rancho)\b|\bcomo (vamos|va el rancho)( (este|esta|el|en el|en lo que va del|de) (ano|mes|semana|dinero)\b.*)?$|\bcomo (vamos|va|van|nos fue|salimos) (con|en) \w|\bcomo van? (el|la|los|las) (?!dias?\b)\w|\bcuanto (nos |me |les )?(ha |han )?(dejo|dejado|deja|dejan|dejaron)\b/.test(n),
  responde: ({ frase, data, hoy, rol, costoDe }) => {
    const h = deQueHabla(frase, data); if (h.varias) return CUAL(h);
    if (h.parcela || h.cultivos) { const x = comoVa(h, { q: cuando(h, frase, hoy), hoy, data, costoDe }), sin = SIN_BODEGA(data, rol); return { ...x, texto: [x.texto, sin].filter(Boolean).join("\n") }; }
    if (h.otra) return { sinDatos: true, texto: `Lo de «${h.otra}» no lo sé separar. Sí sé decir cómo va el rancho, un cultivo o una parcela: «¿Cómo vamos con el chile?», «¿Cómo vamos este año?».` };
    const q = periodoDicho(frase, hoy), ps = !q.deFabrica ? [q] : [periodoDicho("este año", hoy), ...(vaEmpezando(hoy) ? [periodoDicho("el año pasado", hoy)] : [])], falta = SIN_BODEGA(data, rol);
    const una = (p) => { const r = resultadoDe(data, { desde: p.desde, hasta: p.hasta }); return !r.ingresos && !r.egresos ? null : [`${Dice(p).replace(/,$/, "")}:`, `· Se vendió ${fmt(r.ingresos)}`, `· Costó ${fmt(r.egresos)}`, r.utilidad >= 0 ? `A favor: ${fmt(r.utilidad)}` : `En contra: ${fmt(-r.utilidad)}`].join("\n"); };
    const l = ps.map(una).filter(Boolean); if (!l.length) return { sinDatos: true, texto: `No hay ventas ni gastos registrados ${ps[0].dice}.` };
    return { texto: [...l, falta, "Es el resultado de Finanzas: lo vendido menos lo que costó. No es el dinero que hay."].filter(Boolean).join("\n") };
  },
};

// La lluvia es la única que necesita traer algo: quien llama trae los dos periodos y aquí se dicen.
C.lluvia = {
  nombre: "La lluvia de este año contra la del pasado", pantallas: ["chat"], irA: null, ejemplo: "Compárame la lluvia de este año contra la del año pasado", pide: "lluvia",
  nombra: /^lluvias?\b/,
  entiende: (n) => /\b(lluvia|lluvias|llovio|llovido|llover|temporal)\b/.test(n),
  responde: () => ({ texto: "" }),
};
export const CONSULTAS = C;
const ORDEN = ["lluvia", "riego", "aplicacion", "costoHa", "cuentas", "pendientes", "rendimiento", "hoy", "gasto", "pagado", "venta", "resultado"];

// Los dos periodos que se piden para la lluvia: del 1 de enero a lo último que tiene el archivo, este año y el pasado.
export function periodosDeLluvia(hoy) {
  const anio = Number(hoy.slice(0, 4)), hasta = sumarDias(hoy, -ATRASO_DIAS), mismo = `${anio - 1}${hasta.slice(4)}`;
  if (hasta < `${anio}-01-01`) return null;
  return { este: { desde: `${anio}-01-01`, hasta }, pasado: { desde: `${anio - 1}-01-01`, hasta: mismo }, anio, antes: anio - 1 };
}
export function decirLluvia({ hoy, donde, este, pasado }) {
  const p = periodosDeLluvia(hoy);
  if (!p) return { sinDatos: true, texto: "El archivo del clima va unos días atrás y de este año todavía no tiene nada." };
  if (!este?.ok || !pasado?.ok) return { sinDatos: true, texto: (este && !este.ok ? este.dice : pasado?.dice) || "No se pudo traer la lluvia." };
  const a = resumenDelPeriodo(este.dias, p.este), b = resumenDelPeriodo(pasado.dias, p.pasado);
  if (a.lluviaMm === null || b.lluviaMm === null) return { sinDatos: true, texto: "El archivo del clima no trajo la lluvia de esos días." };
  const dif = Math.round((a.lluviaMm - b.lluviaMm) * 10) / 10;
  return { texto: [`Del 1 de enero al ${Number(p.este.hasta.slice(8))} de ${MESES[Number(p.este.hasta.slice(5, 7)) - 1]}, en ${donde || "el rancho"}:`,
    `· ${p.anio}: ${fmtN(a.lluviaMm)} mm en ${a.diasConLluvia} día${a.diasConLluvia === 1 ? "" : "s"} con lluvia${a.heladas ? `, ${a.heladas} con helada` : ""}`,
    `· ${p.antes}: ${fmtN(b.lluviaMm)} mm en ${b.diasConLluvia} día${b.diasConLluvia === 1 ? "" : "s"} con lluvia${b.heladas ? `, ${b.heladas} con helada` : ""}`,
    dif === 0 ? "Llovió lo mismo." : `Este año ${dif > 0 ? "llovió" : "ha llovido"} ${fmtN(Math.abs(dif))} mm ${dif > 0 ? "más" : "menos"}.`,
    "Es una estimación por modelo para ese punto (archivo histórico de Open-Meteo), no un pluviómetro del rancho."].join("\n") };
}

// ─── Entender y contestar ─────────────────────────────────────────────────────────────────────────────────────────
// null = no es una pregunta (sigue el camino de los registros). Si lo es y no se sabe cuál, `consulta: null`.
// `segura: false` = empieza como pregunta pero sin signo ni acento, y sólo se devuelve si casa con una consulta.
export function entenderPregunta(frase) {
  const segura = esPregunta(frase), corta = segura ? null : nombraAlgo(frase);
  if (corta) return { consulta: corta, frase: String(frase).trim(), segura: true };
  if (!segura && !parecePregunta(frase)) return null;
  const n = normalP(frase), id = ORDEN.find(k => C[k].entiende(n)) || nombraAlgo(frase);
  if (!segura && !id) return null;
  return { consulta: id, frase: String(frase).trim(), segura };
}
export const loQueSeSabeContestar = (rolPuede = () => true) => ORDEN.map(k => C[k]).filter(c => c.pantallas.some(rolPuede));

// `pantallasDelRol`: las que ese perfil puede abrir. `costoDe({ desde, hasta })`: la cuenta del cierre, la misma de Finanzas.
export function contestar(pregunta, { data, hoy, ahora = null, pantallasDelRol = [], costoDe, rol = "", porPagarDeLaSemana = null }) {
  const rolPuede = (p) => pantallasDelRol.includes(p);
  if (!pregunta?.consulta) {
    const sabe = loQueSeSabeContestar(rolPuede);
    return { ok: false, clase: "no_se", texto: ["Esa pregunta todavía no la sé contestar. Las que sí:", ...sabe.map(c => `· ${c.ejemplo}`), ...(C.gasto.pantallas.some(rolPuede) ? ["Lo gastado, lo vendido y cómo vamos también se pregunta de un cultivo, de una parcela o de otras fechas: «¿Cuánto gastamos en el chile en noviembre?»."] : []), "Para dejar un registro, dímelo como siempre («Compramos…», «Terminamos…»)."].join("\n") };
  }
  const c = C[pregunta.consulta];
  if (!c.pantallas.some(rolPuede)) return { ok: false, clase: "sin_permiso", consulta: pregunta.consulta, texto: "Eso no lo puedo contestar con tu perfil: sale de una pantalla que no tienes. Pídeselo a la administración." };
  if (c.pide) return { ok: true, consulta: pregunta.consulta, pide: c.pide, irA: null, texto: "" };
  try {
    const r = c.responde({ frase: pregunta.frase, data: data || {}, hoy, ahora, costoDe, rolPuede, rol, porPagarDeLaSemana });
    return { ok: true, consulta: pregunta.consulta, sinDatos: !!r.sinDatos, irA: [r.irA, c.irA].find(x => x && rolPuede(x)) || c.pantallas.find(rolPuede) || null, texto: r.texto };
  } catch { return { ok: false, clase: "fallo", consulta: pregunta.consulta, texto: "No pude sacar esa cuenta. No cambió nada; se ve en su pantalla." }; }
}
