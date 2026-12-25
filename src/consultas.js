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
import { nombreDeGasto } from "./cierreMes.js";
import { dineroQueSeMovio, datosDelDinero, loQueFaltaCobrar, CLASES_DE_DINERO } from "./dineroMovido.js";
import { fmt, fmtN, sumarDias, fechaLocal, diaConNombre, diasConNombre, diaDeLaSemana, estaCancelado, sumarDinero, saldoCredito, nombreDelProveedor, Alza, fechaDicha, periodoCorto, EN_DESCANSO } from "./calculos.js";
import { normalP, parcelaDicha, periodoDicho, MESES, finDeMes, mesEnPalabras, diasEntre, Dice, elAnio, vaEmpezando, deQueHabla, deTodo, gastadoEn, porHectareaDe, vendidoEn, comoVa, aQuien, losQueSeLlaman, deTodos, cuando, pideAQuien, aQuienSeVendio, cuantos, juntar, pideReparto, gastadoPor, quienDicho, TOCA_HACER, QUE_TOCA, POR_KILO, porKiloDe, loQueLaDice, loQueDejoCada, loUltimoVendido } from "./deQueSePregunta.js";
import { historiaDeLaBodega, noSuma } from "./historiaBodega.js";
import { ventasPorDia } from "./resumenBodega.js";
import { cuentaConElRancho } from "./cuentaBodega.js";
import { FALTA_DECIR_QUIEN, loHecho, quienLoHizo, esCuadrilla, trabajoPorPersona } from "./porPersona.js";
import { lugarDeActividad } from "./acomodoRaya.js";
import { catalogoDeClaves } from "./claves.js";
import { T_SALDO_RANCHO, cuentasPorCobrar, catalogoDeBodega, saldosDeProveedores } from "./bodega.js";
import { familiasDeProductos } from "./productosDeBodega.js";
import { cultivoDeRaya } from "./cultivos.js";
import { nombreDelCultivo } from "./ciclosDelRancho.js";
import { cultivoEn, cultivoDeParcela } from "./ciclos.js";
import { riegosDe, pozosDe, ultimoRiego, trabajosDeRiego, riegosSinParcela } from "./riego.js";
import { porCiclo } from "./porCiclo.js";
import { leFaltaVencimiento, loQueSeDebe, conQueSePaga, recibioDinero, abonadoEn } from "./deudas.js";
import { semanaDePago } from "./semanaDePago.js";
import { conFechasClaras, esPuraFecha, preguntaCuando } from "./fechasClaras.js";
import { preguntaDeLaRaya, loDeLaRaya, preguntaQueFalta, loQueFaltaRegistrar, delPagoQueViene, cuantoLesPago } from "./deLaRaya.js";
import { NOMBRA_EL_SALDO, preguntaSiAlcanza, loDeSiAlcanza } from "./siAlcanza.js";
import { salidasDelCiclo, fechasDelCiclo } from "./deQueCiclo.js";
import { sobreLoSembrado, hablaDeLoSembrado, loSembrado, preguntaCuandoSeHizo, trabajoDicho, cuandoSeHizo } from "./deLoSembrado.js";
import { pideVacaciones, quienDeVacaciones, sobreUno, deDinero, yaSeLePago, quienDelPersonal, nombreDicho, loDeUnaPersona, diasDeCadaQuien, decirNadie, suPrestamo, suSueldo, suRaya } from "./deUnaPersona.js";
import { CLASES_AUSENCIA, ausenciasDe } from "./pagos.js";
import { salidasDe, estadisticaPorCategoria } from "./salidas.js";
import { rendimientoPorBascula } from "./rendimiento.js";
import { hoyEnElRancho, decirDeLaGente, porqueSinRegistro, esDescanso } from "./hoy.js";
import { loTrabajado } from "./loTrabajado.js";
import { gastosComoSePagaron, resultadoDe, flujoDe } from "./cuentas.js";
import { faltaLaBodega, DICE_SIN_LA_BODEGA } from "./bodegaYRancho.js";
import { resumenDelPeriodo, ATRASO_DIAS, LLUVIA_QUE_CUENTA } from "./climaHistorico.js";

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
// «Salió» es de dinero si sigue la cosa («cuánto salió la reparación», «cuánto nos ha salido el chile») y de kilos si no («cuánto chile salió de El 53»).
const SALIO_DE_DINERO = /\bcuanto (nos |me |les )?(ha |han )?(salio|salieron|salido|sale|salen) (el|la|los|las|lo) (?!rayas?\b|nominas?\b)/;
// «¿En qué se fue el dinero?», «¿cuánto se nos ha ido en cintilla?»: en qué se gastó. «¿En qué se fue el chile?» es de un viaje, y «se va a…», de lo que viene.
const SE_FUE = /\b(?:en que|cuanto(?: dinero| lana| feria)?) se (?:nos |me )?(?:ha |han |esta )?(?:fue|fueron|va|van|iba|ido|yendo)\b(?! a\b)(?! (?:el|la|los|las) (?!dinero|lana|feria|mes|ano|semana))|\bdonde se (?:nos |me )?(?:ha )?(?:fue|va|ido) (?:el |la |tanto |tanta |todo |toda )*(?:dinero|lana|feria)\b/;
// «¿Cuánto cuesta el deshierbe del ajo?», «¿cuánto cuesta el chile?». El kilo y la hectárea los contesta su consulta; el día de alguien, la suya.
const CUESTA_ALGO = /\bcuanto (?:nos |me |les )?cuestan? (?:el|la|los|las) (?!kilos?\b|kg\b|hectareas?\b|ha\b|dias?\b|horas?\b|gente\b|trabajador|personas?\b)[a-z]{3,}/;
const DE_DINERO = /\b(gast|cost|cuest)/, CUESTA_HACER = /\b(cuesta|cuestan|sale|salio) (?!ayer\b)[a-z]{2,}[aei]r\b/;   // «¿cuánto nos ha costado el riego?» pregunta por el dinero, no por cuándo se regó
// «Pagamos de renta», «pagamos la luz»: una cosa. «Pagamos de sueldos», «pagamos la raya», «pagamos en noviembre», «le pagamos a Juan»: a la gente.
const UNA_COSA = new RegExp(`\\b(pagamos|pagaron|pagado|pagan|pague|se pago) (?:(?:hoy|ayer|antier|est[ea] (?:semana|mes|ano)|(?:la semana|el mes|el ano) pasad[oa]|el (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?: pasado)?|en (?:${MESES.join("|")})(?: de 20\\d\\d)?) )?(?:(?:de|por|el|la|los|las) )+(?!(?:la |el |los |las |lo de )?(?:ultim[oa]s? )?(?:gente|rayas?|nominas?|personal|personas?|trabajador(?:es)?|sueldos?|salarios?|aguinaldos?|transferencia|semanas?|mes|ano|dias?|este|esta|hoy|ayer|todo|total|cada|lunes|martes|miercoles|jueves|viernes|sabado|domingo|${MESES.join("|")}|20\\d\\d)\\b)[a-z]{3,}`);
const pagoDeUnaCosa = (n) => UNA_COSA.test(n);
const C = {}, CUAL = (h) => ({ texto: `¿De cuál: ${h.varias.join(" o ")}? Pregúntalo con su nombre completo.` });

// «¿Cuándo se pagó la raya?», «¿qué día le pagamos a Fulano?»: la fecha de la última vez (25 dic: contestaba lo pagado en el mes, sin decir cuándo).
const CUANDO = /^(y )?(cuando|que dia|que fecha|en que fecha)\b/, CUANDO_SE_PAGO = /^(y )?(cuando|que dia|que fecha|en que fecha) (fue |se |les? |nos )*(pagamos|pagaron|pago|pague|el ultimo pago)( (a la gente|al personal|a los trabajadores|(de )?la (ultima )?(raya|nomina)( pasada)?))?$/;
// «¿Cuándo pagamos la luz?»: el último trabajo o gasto que lo dice, con su fecha.
function cuandoFue(h, { data, hoy }) {
  const { t, g } = loQueLaDice("gasto", h, { desde: "", hasta: hoy }, data), f = [...t, ...g].map(x => x.fecha).sort().at(-1), dice = `«${h.otra}»`; if (!f) return { sinDatos: true, texto: `No hay ningún trabajo ni gasto que diga ${dice}.` };
  const son = [...g.filter(x => x.fecha === f).map(x => [x.concepto || bonito(x.categoria), Number(x.monto) || 0]), ...t.filter(x => x.fecha === f).map(x => [x.actividad, Number(x.monto) || 0])];
  return { texto: `Lo último que dice ${dice} es del ${fechaEnPalabras(f, hoy)} (${hace(f, hoy)}): ${fmt(sumarDinero(son.map(x => x[1])))}, ${juntar([...new Set(son.map(x => x[0]))].slice(0, 3))}.` };
}
C.gasto = {
  nombre: "Lo gastado en un mes y en qué", pantallas: ["contabilidad", "reportes"], irA: "contabilidad", ejemplo: "¿Cuánto llevo gastado este mes y en qué?",
  nombra: /^(gastos?|costos?)\b/,
  // «¿Cuánto llevamos de deshierbe?» y «¿cuánto pagamos de renta?» también preguntan por lo gastado.
  entiende: (n) => (/\b(gast|costo|costado|cuesta|llevo|llevamos)/.test(n) && /\b(gast|cost)/.test(n) && !/por hectarea|por ha\b/.test(n)) || /\bcuanto (llevo|llevamos) (de|en) (?!vend|venta|cosecha|kilos|toneladas|cajas|ingreso)\w/.test(n) || pagoDeUnaCosa(n)
    || /\b(que|cual) (cultivo|parcela|actividad|trabajo)\b.*\b(car[oa]s?|cost|gast)/.test(n) || SALIO_DE_DINERO.test(n) || SE_FUE.test(n) || CUESTA_ALGO.test(n) || CUESTA_HACER.test(n) || /\b(invertido|invertimos|invirtio|invirtieron)\b|\bcuanto\b.*\bmet(ido|imos|ieron|io)\b.* (al?|en|de) \w|\bcuanto\b.*\bmano de obra\b/.test(n),
  responde: ({ frase, data, hoy, costoDe }) => {
    const h = deQueHabla(frase, data, hoy), p = cuando(h, frase, hoy); if (h.varias) return CUAL(h);
    const alguien = quienDicho(frase, data); if (alguien) return { sinDatos: true, irA: "socios", texto: `Lo registrado no dice quién hizo cada gasto: de «${alguien}» no lo sé. Lo que puso cada socio de su bolsa está en Banco y socios → Socios.` };
    if (h.otra && CUANDO.test(normalP(frase))) return cuandoFue(h, { data, hoy });
    const reparto = pideReparto(frase, h), porCada = reparto && gastadoPor(reparto, h, { q: p, hoy, data, costoDe }); if (porCada) return porCada;
    if (!deTodo(h)) return gastadoEn(h, { q: p, hoy, data, costoDe });
    const c = costoDe({ desde: p.desde, hasta: p.hasta });
    const fuera = [c.paraAlmacen > 0 ? `comprado para el almacén ${fmt(c.paraAlmacen)} (no es gasto hasta que se use)` : "", c.porClasificar?.monto > 0 ? `${c.porClasificar.n} compra${c.porClasificar.n === 1 ? "" : "s"} de insumos por clasificar, ${fmt(c.porClasificar.monto)}` : ""].filter(Boolean);
    if (!(c.rancho > 0)) return { sinDatos: true, texto: `No hay ningún gasto ni costo registrado ${p.dice}.${fuera.length ? ` Aparte, sin ser gasto todavía: ${fuera.join("; ")}.` : ""}` };
    const lineas = [];
    const top = (l, que, cuanto, n = 3) => l.filter(x => cuanto(x) > 0).sort((a, b) => cuanto(b) - cuanto(a)).slice(0, n).map(x => `${que(x)} ${fmt(cuanto(x))}`).join(", ");
    if (c.completo > 0) lineas.push(`· En las parcelas: ${fmt(c.completo)} (${top(c.renglones, r => r.nombre, r => r.completo)}${c.renglones.filter(r => r.completo > 0).length > 3 ? "…" : ""})`);
    if (c.bodega?.total > 0) lineas.push(`· Trabajo de bodega: ${fmt(c.bodega.total)}`);
    if (c.sinParcela?.total > 0) lineas.push(`· Sin parcela: ${fmt(c.sinParcela.total)}`);
    if (c.generales?.total > 0) lineas.push(`· Gastos generales: ${fmt(c.generales.total)} (${top(c.generales.porCategoria, x => nombreDeGasto(x.categoria), x => x.monto)}${c.generales.porCategoria.filter(x => x.monto > 0).length > 3 ? "…" : ""})`);
    if (c.pendiente > 0) lineas.push(`· Indirectos todavía sin repartir: ${fmt(c.pendiente)}`);
    if (c.noProduccion > 0) lineas.push(`· Fuera de producción: ${fmt(c.noProduccion)}`);
    return { texto: [`${Dice(p)} ${p.hasta < hoy ? "fueron" : "el rancho lleva"} ${fmt(c.rancho)} entre costo y gasto:`, ...lineas, fuera.length ? `Aparte, sin ser gasto todavía: ${fuera.join("; ")}.` : "", "Es lo causado (lo usado y lo trabajado), no el dinero que salió del banco."].filter(Boolean).join("\n") };
  },
};

C.costoHa = {
  nombre: "Lo gastado por hectárea en cada parcela", pantallas: ["contabilidad", "reportes"], irA: "reportes", ejemplo: "¿Cuánto llevamos gastado por hectárea en El 53?",
  nombra: /^(gastos?|costos?) por (hectarea|ha)\b/,
  entiende: (n) => POR_KILO(n) || /\b(por|la|cada|una) (hectarea|ha)\b/.test(n) && /\b(gast|cost|cuest|llev|sale\b)/.test(n) && !/\b(kilos?|toneladas?|cajas?|rindio|rinde)\b/.test(n),
  responde: ({ frase, data, hoy, costoDe }) => {
    const dicha = deQueHabla(frase, data, hoy), q = cuando(dicha, frase, hoy), p = q.deFabrica ? elAnio(hoy) : q, c = costoDe({ desde: p.desde, hasta: p.hasta });
    if (dicha.varias) return CUAL(dicha); if (POR_KILO(normalP(frase))) return porKiloDe(dicha, { hoy, data, numero: fmtN });
    if (dicha.ciclos || (dicha.cultivos && !dicha.parcela)) return porHectareaDe(dicha, { hoy, data, numero: fmtN });
    let r = c.renglones.filter(x => x.completo > 0);
    if (dicha.parcela) r = r.filter(x => x.parcelaId === dicha.parcela.id);
    if (!r.length) return { sinDatos: true, texto: `No hay costo registrado ${p.dice} ${dicha.parcela ? `para ${dicha.parcela.nombre}` : "en ninguna parcela"}.` };
    const lineas = r.sort((a, b) => b.completo - a.completo).slice(0, 8).map(x => { const ha = Number((data.parcelas || []).find(p => p.id === x.parcelaId)?.hectareas) || 0; return `· ${x.nombre}: ${fmt(x.completo)}${ha > 0 ? ` en ${fmtN(ha)} ha = ${fmt(Math.round(x.completo / ha))} por hectárea` : " (no tiene hectáreas: por hectárea no se sabe)"}`; });
    return { texto: [`${Dice(p).replace(/,$/, "")}, costo completo (directo más lo indirecto ya repartido):`, ...lineas, r.length > 8 ? `…y ${r.length - 8} parcelas más.` : "", c.pendiente > 0 ? `Falta: ${fmt(c.pendiente)} de indirectos todavía no están repartidos a ninguna parcela.` : ""].filter(Boolean).join("\n") };
  },
};

// En un tramo corto basta el día con su nombre («el viernes 4»); en uno largo, la fecha.
const enUnMes = (p) => p.desde.slice(0, 7) === p.hasta.slice(0, 7) || p.hasta <= sumarDias(p.desde, 27);
// «¿Qué se aplicó la semana pasada?»: lo de esas fechas (25 dic: contestaba la última aplicación). Lo que sólo viene como trabajo no dice el producto; lo que está en
// los dos lados el mismo día, una vez.
function aplicadoEn(p, { l, trabajos, lugar, nombre, hoy, unaParcela }) {
  const en = (x) => x.fecha >= p.desde && x.fecha <= p.hasta, suyas = l.filter(en).sort((a, b) => a.fecha.localeCompare(b.fecha)), yaEsta = new Set(suyas.map(a => `${a.parcelaId}|${a.fecha}`)), por = new Map(), delMes = enUnMes(p), cual = (id) => (unaParcela ? "" : `${nombre(id)}: `), el = (f) => (delMes ? diaConNombre(f) : fechaDicha(f)), d = Dice(p).replace(/,$/, ""), aqui = lugar ? ` en ${lugar}` : "";
  for (const r of trabajos) if (en(r) && !yaEsta.has(`${r.parcelaId}|${r.fecha}`)) { const k = `${r.parcelaId}|${r.actividad}`; por.set(k, { ...r, dias: new Set([...(por.get(k)?.dias || []), r.fecha]) }); }
  const solos = [...por.values()].map(x => ({ ...x, dias: [...x.dias].sort() })).sort((a, b) => a.dias[0].localeCompare(b.dias[0])), una = (a) => `· ${cual(a.parcelaId)}${a.tipo || "aplicación"}${(a.productos || []).length ? ` con ${a.productos.map(x => `${x.nombre}${x.dosis ? ` ${fmtN(Number(x.dosis))} ${x.unidad || ""}`.trimEnd() : ""}`).join(", ")}` : ", sin productos anotados"}, el ${el(a.fecha)}`;
  if (!suyas.length && !solos.length) { const u = [...l, ...trabajos].filter(x => x.fecha <= hoy).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]; return { sinDatos: true, texto: `${Dice(p)} no hay ninguna aplicación registrada${aqui}.${u ? ` La última fue el ${fechaEnPalabras(u.fecha, hoy)} (${hace(u.fecha, hoy)})${unaParcela ? "" : `, en ${nombre(u.parcelaId)}`}.` : ""}` }; }
  const mas = (x, n) => (x.length > n ? [`· Y ${x.length - n} más`] : []);
  return { texto: [suyas.length ? `${d}${p.dice.includes(",") ? "," : ""} se aplicó${aqui}:` : `${Dice(p)} no hay ninguna aplicación registrada con su producto${aqui}.`, ...suyas.slice(0, 12).map(una), ...mas(suyas, 12), ...(solos.length ? [`En el trabajo registrado, sin decir con qué producto:`, ...solos.slice(0, 8).map(x => `· ${cual(x.parcelaId)}${x.actividad}, ${x.dias.length > 4 || !delMes ? cuantos(x.dias.length, "día", "días") : `el ${diasConNombre(x.dias)}`}`), ...mas(solos, 8)] : [])].join("\n") };
}
C.aplicacion = {
  nombre: "Cuándo se aplicó en una parcela y con qué", pantallas: ["aplicaciones"], irA: "aplicaciones", ejemplo: "¿Cuándo aplicamos en El 53 y con qué?",
  nombra: /^(aplicaciones|fumigaciones)\b/,
  entiende: (n) => !DE_DINERO.test(n) && (TOCA_HACER.test(n) || !/\b(deb(e|en|emos|o)|deudas?)\b/.test(n)) && /\b(aplic|fumig|fertiliz|asperj|se le echo|le echamos|le pusimos)/.test(n) && /\b(cuando|que|ultima|ultimo|con que|hace cuanto)\b/.test(n),
  responde: ({ frase, data, hoy }) => {
    const dicha = deQueHabla(frase, data, hoy), nombre = (id) => (data.parcelas || []).find(p => p.id === id)?.nombre || "una parcela que ya no está";
    if (dicha.varias) return CUAL(dicha);
    // De un ciclo: lo aplicado en sus parcelas mientras duró.
    const enSuCiclo = dicha.ciclos ? fechasDelCiclo(data, dicha.ciclos) : () => true;
    let l = (data.aplicaciones || []).filter(a => a && !estaCancelado(a) && a.fecha && enSuCiclo(a));
    if (dicha.parcela) l = l.filter(a => a.parcelaId === dicha.parcela.id);
    if (dicha.cultivos) l = l.filter(a => (a.cultivo ? [a.cultivo] : cultivoEn(data.siembras, a.parcelaId, a.fecha).cultivos).some(c => dicha.cultivos.includes(nombreDelCultivo(c))));
    const lugar = [dicha.diceCiclos || dicha.cultivos?.join(" y "), dicha.parcela?.nombre].filter(Boolean).join(" en ");
    l.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    // Fumigar o fertilizar también viene como trabajo en la raya y en la tabla del día: no dice el producto, pero sí cuándo fue.
    const de = /\bfertiliz/.test(normalP(frase)) ? /^(fertiliz|abonar)/i : /\b(fumig|asperj)/.test(normalP(frase)) ? /^(fumig|asperj)/i : /^(fumig|asperj|fertiliz|abonar|aplicar)/i;
    const trabajos = porCiclo(data).renglones.filter(r => r.tipo === "costo" && r.parcelaId && de.test(r.actividad || "") && (!dicha.ciclos || dicha.ciclos.some(c => c.clave === r.ciclo?.clave)) && (!dicha.parcela || r.parcelaId === dicha.parcela.id) && (!dicha.cultivos || dicha.cultivos.includes(r.cultivo))).sort((a, b) => b.fecha.localeCompare(a.fecha)), t = trabajos.find(r => r.fecha > (l[0]?.fecha || ""));
    const q = periodoDicho(frase, hoy); if (!q.deFabrica && !dicha.ciclos && !preguntaCuando(normalP(frase))) return aplicadoEn(q, { l, trabajos, lugar, nombre, hoy, unaParcela: !!dicha.parcela });
    const suTrabajo = t ? `${t.actividad}, el ${fechaEnPalabras(t.fecha, hoy)} (${hace(t.fecha, hoy)})${dicha.parcela ? "" : `, ${nombre(t.parcelaId)}`}, sin decir con qué producto.` : "";
    if (!l.length) return t ? { texto: `No hay ninguna aplicación registrada con su producto${lugar ? ` en ${lugar}` : ""}. En el trabajo registrado, lo último fue ${suTrabajo}` } : { sinDatos: true, texto: `No hay ninguna aplicación registrada${lugar ? ` en ${lugar}` : ""}.` };
    const una = (a) => `${fechaEnPalabras(a.fecha, hoy)} (${hace(a.fecha, hoy)})${dicha.parcela ? "" : `, ${nombre(a.parcelaId)}`}: ${a.tipo || "aplicación"}${(a.productos || []).length ? ` con ${a.productos.map(p => `${p.nombre}${p.dosis ? ` ${fmtN(Number(p.dosis))} ${p.unidad || ""}`.trimEnd() : ""}`).join(", ")}` : ", sin productos anotados"}`;
    const sinDosis = l.slice(0, 3).some(a => (a.productos || []).some(p => !p.dosis));
    return { texto: [`${lugar ? `En ${lugar}, la` : "La"} última aplicación registrada fue el ${una(l[0])}.`, ...l.slice(1, 3).map(a => `· Antes: el ${una(a)}.`), l.length > 3 ? `Hay ${l.length - 3} más en Aplicaciones.` : "", sinDosis ? "Falta: hay productos anotados sin dosis." : "", t ? `Después, en el trabajo registrado: ${suTrabajo}` : ""].filter(Boolean).join("\n") };
  },
};

// «¿Qué se regó ayer?», «¿se regó el ajo esta semana?», «¿cuánto se regó en noviembre?»: lo de esas fechas (25 dic: contestaba el último riego de cada una).
function regadoEn(p, { riegos, trabajos, dicha, data, hoy }) {
  const suya = (x) => (!dicha.parcela || x.parcelaId === dicha.parcela.id) && (!dicha.cultivos || cultivoEn(data.siembras, x.parcelaId, x.fecha).cultivos.some(c => dicha.cultivos.includes(nombreDelCultivo(c)))), en = (x) => x.fecha >= p.desde && x.fecha <= p.hasta && suya(x), nombre = (id) => (data.parcelas || []).find(x => x.id === id)?.nombre, todos = [...riegos, ...trabajos].filter(x => x.parcelaId && nombre(x.parcelaId)), dias = new Map();
  for (const x of todos.filter(en)) { const n = nombre(x.parcelaId); if (!dias.has(n)) dias.set(n, new Map()); dias.get(n).set(x.fecha, true); }
  const acts = (data.actividadesContables || data.actividades || []).filter(x => x.fecha <= p.hasta), sin = dicha.parcela ? 0 : riegosSinParcela({ actividades: acts, despuesDe: sumarDias(p.desde, -1) }).dias, uno = p.desde === p.hasta;
  if (!dias.size && !sin) { const u = todos.filter(x => x.fecha <= hoy && suya(x)).sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1); return { sinDatos: true, texto: `No hay ningún riego registrado${dicha.cultivos ? ` de ${dicha.cultivos.join(" ni ")}` : ""}${dicha.parcela ? ` en ${dicha.parcela.nombre}` : ""} ${p.dice}.${u ? ` El último fue el ${fechaEnPalabras(u.fecha, hoy)} (${hace(u.fecha, hoy)})${dicha.parcela ? "" : `, en ${nombre(u.parcelaId)}`}.` : ""}` }; }
  if (!dias.size) return { texto: `${Dice(p).replace(/,$/, "")} hay riego registrado, sin decir en qué parcela.` };
  const l = [...dias].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0], "es")).map(([n, d]) => (d.size > 1 ? `${n} (${d.size} días)` : n));
  return { texto: `${Dice(p)} se regó${dicha.cultivos ? `, de ${dicha.cultivos.join(" y ")}` : ""}: ${juntar(l)}.${sin ? uno ? " Además hay riego que no dice en qué parcela." : ` Además hay ${cuantos(sin, "día de riego que no dice", "días de riego que no dicen")} en qué parcela.` : ""}` };
}
C.riego = {
  nombre: "Cuándo se regó cada parcela", pantallas: ["riego"], irA: "riego", ejemplo: "¿Cuándo fue el último riego de Rancho 4?",
  nombra: /^riegos\b/,
  entiende: (n) => !DE_DINERO.test(n) && !quienHizo(n) && /\b(riego|riegos|rego|regamos|regaron|regar|regarse|riega|riegan)\b/.test(n),
  responde: ({ frase, data, hoy }) => {
    const pozos = pozosDe(data.eventos || []), riegos = riegosDe(data.eventos || [], { pozos, parcelas: data.parcelas || [] }), trabajos = trabajosDeRiego({ actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [] }), dicha = deQueHabla(frase, data);
    if (dicha.varias) return CUAL(dicha);
    if (!riegos.length && !trabajos.length) return { sinDatos: true, texto: "No hay ningún riego registrado todavía." };
    const q = periodoDicho(frase, hoy); if (!q.deFabrica && !preguntaCuando(normalP(frase))) return regadoEn(q, { riegos, trabajos, dicha, data, hoy });
    // De un cultivo: las parcelas que hoy lo tienen, según el Calendario o, si no dice nada, lo anotado en su ficha.
    const lasDe = dicha.parcela ? [dicha.parcela] : (data.parcelas || []).filter(p => p.activo !== false && (!dicha.cultivos || cultivoDeParcela(p, data.siembras, hoy).split(" y ").some(c => dicha.cultivos.includes(nombreDelCultivo(c)))));
    if (!lasDe.length) return { sinDatos: true, texto: `Ninguna parcela tiene ${dicha.cultivos.join(" ni ")} sembrado hoy: no sé de cuáles decirte el riego.` };
    const u = ultimoRiego(riegos, lasDe, hoy, trabajos);
    const una = (x) => x.ultimo ? `${x.parcela}: el ${fechaEnPalabras(x.ultimo, hoy)} (${hace(x.ultimo, hoy)})${x.lamina !== null ? `, ${fmtN(x.lamina)} mm de lámina` : ""}` : `${x.parcela}: no tiene ningún riego registrado`;
    const sinDecir = (despuesDe) => riegosSinParcela({ actividades: data.actividadesContables || data.actividades || [], despuesDe });
    if (dicha.parcela) { const x = sinDecir(u[0].ultimo || sumarDias(hoy, -60)); return { texto: `${una(u[0])}${u[0].deTrabajo ? ", por el trabajo registrado: sin horas de bomba" : ""}.${x.dias ? `\nDespués hay ${cuantos(x.dias, "día de riego que no dice", "días de riego que no dicen")} en qué parcela (el ${x.dias === 1 ? "" : "último, el "}${fechaDicha(x.ultimo)}): pudo ser ahí.` : ""}` }; }
    // De todo el rancho, primero lo que hoy tiene algo en la tierra: con las vacías arriba, el ajo no salía en la lista (25 dic).
    const conAlgo = dicha.cultivos ? [] : lasDe.filter(p => { const c = cultivoDeParcela(p, data.siembras, hoy); return c && c !== EN_DESCANSO; }), vacias = conAlgo.length ? lasDe.length - conAlgo.length : 0, ids = new Set(conAlgo.map(p => p.id)), cuentan = vacias ? u.filter(x => ids.has(x.parcelaId)) : u;
    const con = cuentan.filter(x => x.ultimo), sin = cuentan.filter(x => !x.ultimo);
    return { texto: [`Último riego registrado${dicha.cultivos ? ` de ${juntar(dicha.cultivos)}` : ""}${vacias ? " de lo que hoy tiene algo sembrado" : ", de la que lleva más días a la más reciente"}:`, ...con.slice(0, 8).map(x => `· ${una(x)}`), sin.length ? `Sin ningún riego registrado: ${sin.length} parcela${sin.length === 1 ? "" : "s"}.` : "", vacias ? `${vacias === 1 ? "Otra parcela no tiene" : `Otras ${vacias} parcelas no tienen`} nada sembrado.` : "", ((x) => (x.dias ? `${cuantos(x.dias, "día de riego de los últimos dos meses no dice", "días de riego de los últimos dos meses no dicen")} en qué parcela.` : ""))(sinDecir(sumarDias(hoy, -60)))].filter(Boolean).join("\n") };
  },
};

C.pendientes = {
  nombre: "Los pendientes y de quién son", pantallas: ["tareas", "eldia", "indicaciones"], irA: "tareas", ejemplo: "¿Qué pendientes quedaron esta semana y quién es el encargado?",
  nombra: /^(tareas )?pendientes\b/,
  entiende: (n) => /\b(pendiente|pendientes|falta por hacer|quedo por hacer|quedaron por hacer)\b/.test(n) || QUE_TOCA.test(n),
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
const ALe = (quien) => (/^(sr|se[ñn]or|ing|lic|dr)\b/i.test(quien) ? `Al ${quien}` : /^(sra|se[ñn]ora)\b/i.test(quien) ? `A la ${quien}` : `A ${quien}`);
// «¿Cuánto nos han prestado?»: el dinero que nos dieron, no el que se le prestó al personal (25 dic: contestaba lo segundo). «¿Qué préstamos tenemos?», los dos.
const NOS_PRESTARON = /\bnos (?:ha |han )?prest(?:o|aron|ado)\b/, QUE_PRESTAMOS = /\b(?:que|cuales|cuantos) (?:son los )?prestamos (?:tenemos|ha[y]|traemos|debemos)\b/, CUANDO_PAGARLE = /\bcuando (?:ha[y] que|toca|tenemos que|vamos a|se le va a) pagar(?:les?)? (?:al?|a la) \w/;
const LO_ABONADO = /\b(?:hemos|han|ha|he) (?:pagado|abonado)\b.*\b(?:deudas?|creditos?|adeudos?)\b|\b(?:pagamos|abonamos|pagaron|abonaron|se pago|se abono)\b.*\b(?:deudas?|creditos?|adeudos?)\b/;
function loQueNosPrestaron(data) {
  const l = (data.creditos || []).filter(c => c && !estaCancelado(c) && recibioDinero(c)); if (!l.length) return "No hay ningún préstamo registrado que nos hayan dado.";
  const de = (c) => nombreDelProveedor(c, data.proveedores || []) || c.proveedor || c.concepto || "sin nombre", d = loQueSeDebe(l);
  return [`En dinero nos han prestado ${fmt(sumarDinero(l.map(c => Number(c.monto) || 0)))}: ${porNombre(l.map(c => [de(c), Number(c.monto) || 0]), 4)}.`, d.total > 0 ? `De eso se deben todavía ${fmt(d.total)}.${conQueSePaga(d) ? ` ${conQueSePaga(d)}` : ""}` : "Ya no se debe nada de eso."].join("\n");
}
function deUnaPersona(frase, { data, hoy, ahora, rolPuede }) {
  // «¿Cuánto LE debemos a X?», de quien trabaja aquí: lo de su semana (la cuenta de Pagos al personal), y aparte lo que él debe.
  const personal = [...(data.trabajadores || []).map(t => ({ ...t, _tipo: "planta" })), ...(data.encargados || []).map(e => ({ ...e, _tipo: "encargado" }))], le = rolPuede("nomina") && /\ble (debemos|debo|debe)\b|\bfaltan? (por |de |que )?(pagar|dar|entregar)le\b/.test(normalP(frase)) ? aQuien(frase, personal.map(t => t.nombre)) : null;
  const vivos = rolPuede("deudas") ? conSaldo(data) : [], bascula = rolPuede("consignaciones") ? loQueFaltaCobrar(data).bascula : [];
  const nombre = (id) => [...(data.trabajadores || []), ...(data.encargados || [])].find(x => x.id === id)?.nombre || "", prestado = rolPuede("nomina") ? (data.prestamos || []).filter(x => x && !estaCancelado(x) && x.estado === "activo").map(x => ({ quien: nombre(x.trabajadorId), saldo: sumarDinero(Number(x.monto) || 0, -(Number(x.abonado) || 0)) })).filter(x => x.saldo > 0) : [];
  const quien = aQuien(frase, [...vivos.map(c => c.proveedor), ...bascula.map(x => x.quien), ...prestado.map(x => x.quien)]) || le;
  // De quien trabaja aquí y no debe nada, eso; no lo que se le debe a los proveedores ni lo que deben otros.
  if (!quien) { const suyo = rolPuede("nomina") && ELLOS_DEBEN.test(normalP(frase)) ? aQuien(frase, personal.map(t => t.nombre)) : null; return suyo ? { texto: `${suyo} no debe nada: no tiene ningún préstamo pendiente.` } : null; }
  const debemos = vivos.filter(c => c.proveedor === quien), cobrar = bascula.filter(x => x.quien === quien), suyos = prestado.filter(x => x.quien === quien);
  const sem = le === quien ? periodoDicho("esta semana", hoy) : null, falta = sem ? semanaDePago(data, { desde: sem.desde, hasta: sumarDias(sem.desde, 6), hoy, ahora: ahora || new Date().toISOString() }).de(personal.find(t => t.nombre === quien)).saldo.pendiente : 0, suya = sem ? Dice(sem).toLowerCase().replace(/,$/, "") : "";
  return { texto: [falta > 0.004 ? `A ${quien} le falta recibir ${fmt(falta)} de ${suya}, de lo registrado.` : sem && !debemos.length ? `A ${quien} no hay nada registrado que se le deba ${suya}.` : "", debemos.length ? [`${ALe(quien)} se le debe ${fmt(sumarDinero(debemos.map(c => c.saldo)))} en ${debemos.length} deuda${debemos.length === 1 ? "" : "s"}.`, conQueSePaga(loQueSeDebe(debemos))].filter(Boolean).join(" ") : "", ...debemos.map(c => `· ${c.concepto || "Deuda"}: ${fmt(c.saldo)}${c.vencimiento ? `, ${c.vencimiento < hoy ? "se venció" : "se vence"} el ${fechaEnPalabras(c.vencimiento, hoy)}` : ""}`),
    ...cobrar.map(x => `${quien} debe ${fmt(x.monto)}, de ${x.salidas} ${x.salidas === 1 ? "salida" : "salidas"} por báscula.`), suyos.length ? `${quien} debe ${fmt(sumarDinero(suyos.map(x => x.saldo)))} de lo que se le prestó.` : ""].filter(Boolean).join("\n") };
}
const ELLOS_DEBEN = /(?<!\b(?:se|le|les) )(?<!\bse (?:le|les) )\bdeben?\b/;
// «¿Cuánto debe Fulano?», «¿cuánto le debemos a Fulano?»: el nombre dicho, si no es «la gente», «todos» o una fecha.
const nombreSinDeuda = (frase) => { const m = /\b(?:debe|deben|debemos|debo|debiendo)\s+(?:a\s+|al\s+)?(?:(?:el|la|los|las|don|doña|señor|sr)\s+)?([A-ZÁÉÍÓÚÑ][\p{L}]+(?:\s+\p{Lu}\p{L}+)*)/u.exec(String(frase || "")); return m && !deTodos(m[1]) ? m[1] : ""; };
// «Uno $400, Otro $50 y 3 más»: lo de la misma persona, sumado y dicho una vez; de más a menos.
const porNombre = (l, cuantos) => { const m = new Map(); for (const [quien, monto] of l) m.set(quien, sumarDinero(m.get(quien) || 0, monto)); const x = [...m].sort((a, b) => b[1] - a[1]); return `${x.slice(0, cuantos).map(([quien, monto]) => `${quien} ${fmt(monto)}`).join(", ")}${x.length > cuantos ? ` y ${x.length - cuantos} más` : ""}`; };
const DE_QUE_SE_DEBE = /\b(?:debemos|debo|deudas?|se debe) de (?:los |las |la |el )?([a-z]{3,})/, NO_ES_COSA = new RegExp(`^(est[eao]s?|todos?|todas?|proxim[oa]|semanas?|mes|meses|anos?|gente|personal|trabajadores|rayas?|nominas?|aguinaldos?|bodega|rancho|socios|cosecha|ahorita|aqui|ayer|${MESES.join("|")})$`);
// «¿Cuánto hemos prestado?», «¿a quién le prestamos?»: sólo lo prestado al personal.
const LO_PRESTADO = /\b(a quien(es)? (le|les) prest(amos|aron|e|o)|(cuanto|que) (\w+ ){0,2}prest(ado|amos)|cuanto (hay|tenemos|se debe) (en|de) prestamos|quien(es)? (debe|deben|tiene|tienen) (un )?(prestamos?|prestado))\b/;
// «¿Cuánto prestamos en noviembre?»: lo que se entregó en esas fechas (25 dic: contestaba lo que se debe hoy). De lo que ya debían al arrancar no se sabe cuándo se les dio.
function prestadoEn(p, data) {
  const gente = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(t => [t.id, t.nombre])), todos = (data.prestamos || []).filter(x => x && !estaCancelado(x)), entregas = todos.filter(x => !x.deAntes).flatMap(x => (x.entregas?.length ? x.entregas : x.estado === "activo" || x.estado === "pagado" ? [{ fecha: x.fecha, monto: x.monto }] : []).map(e => ({ ...e, de: gente.get(x.trabajadorId) || "Sin nombre" }))).filter(e => e.fecha >= p.desde && e.fecha <= p.hasta).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const debe = sumarDinero(todos.filter(x => x.estado === "activo").map(x => Math.max(0, sumarDinero(Number(x.monto) || 0, -(Number(x.abonado) || 0))))), hoySeDebe = debe > 0.004 ? `Hoy se deben ${fmt(debe)} en total.` : "", el = (f) => (enUnMes(p) ? diaConNombre(f) : fechaDicha(f));
  if (!entregas.length) return { sinDatos: true, irA: "nomina", texto: [`${Dice(p)} no hay ningún préstamo al personal registrado.${todos.some(x => x.deAntes) ? " De lo que ya debían al arrancar la app no se sabe cuándo se les dio." : ""}`, hoySeDebe].filter(Boolean).join("\n") };
  return { irA: "nomina", texto: [`${Dice(p)} se prestaron ${fmt(sumarDinero(entregas.map(e => Number(e.monto) || 0)))} al personal:`, ...entregas.slice(0, 12).map(e => `· ${e.de}: ${fmt(Number(e.monto) || 0)}, el ${el(e.fecha)}`), entregas.length > 12 ? `· Y ${entregas.length - 12} más` : "", hoySeDebe].filter(Boolean).join("\n") };
}
C.cuentas = {
  nombre: "Lo que se debe y lo que falta por cobrar", pantallas: ["deudas", "consignaciones"], irA: "deudas", ejemplo: "Dime las cuentas por cobrar y por pagar del próximo mes",
  nombra: /^(cuentas|pagos) pendientes\b|^(cuentas )?por (cobrar|pagar)\b|^(deudas?|adeudos?)\b/,
  entiende: (n) => !TOCA_HACER.test(n) && preguntaDeLaRaya(n) !== "descuento" && (/por cobrar|por pagar|debemos|\b(nos|me) deben?\b|\bse (les? )?deben?\b|\bcuanto deben?\b|\bcuanto (tiene|trae) .*\bprestam|\bquien(es)? (nos |les? )?deben?\b|\bdeben? (algo|dinero|todavia|aun)\b|\bdebo\b|deudas|deuda\b|adeud/.test(n) || LO_PRESTADO.test(n) || NOS_PRESTARON.test(n) || QUE_PRESTAMOS.test(n) || CUANDO_PAGARLE.test(n) || /\bque (ha[y]|tenemos|tengo) que pagar\b/.test(n)),
  responde: ({ frase, data, hoy, ahora, rolPuede, porPagarDeLaSemana }) => {
    const abonado = LO_ABONADO.test(normalP(frase)) && rolPuede("deudas"), alguno = abonado && !quienDelPersonal(frase, data).persona ? aUnProveedor(frase, { data, hoy, p: periodoDicho(frase, hoy).deFabrica ? elAnio(hoy) : periodoDicho(frase, hoy), rolPuede }) : null; if (alguno) return alguno;
    const lineas = [], uno = deUnaPersona(frase, { data, hoy, ahora, rolPuede }) || conLaBodegaDe(frase, { data, hoy, rolPuede }); if (uno) return uno;
    const q = LO_PRESTADO.test(normalP(frase)) && rolPuede("nomina") ? periodoDicho(frase, hoy) : null; if (q && !q.deFabrica) return prestadoEn(q, data);
    if (NOS_PRESTARON.test(normalP(frase)) && rolPuede("deudas")) return { irA: "deudas", texto: loQueNosPrestaron(data) }; if (QUE_PRESTAMOS.test(normalP(frase)) && rolPuede("deudas")) lineas.push(loQueNosPrestaron(data));
    if (abonado) {
      const q = periodoDicho(frase, hoy), p = q.deFabrica ? elAnio(hoy) : q, x = abonadoEn(data.creditos, p), debe = loQueSeDebe(data.creditos).total;
      return { sinDatos: !(x.total > 0), irA: "deudas", texto: [x.total > 0 ? `${Dice(p)} se han abonado ${fmt(x.total)} a las deudas${!(x.cosecha > 0) ? ", todo con dinero" : !(x.dinero > 0) ? ", todo con cosecha" : `: con dinero ${fmt(x.dinero)} y con cosecha ${fmt(x.cosecha)}`}.` : `${Dice(p)} no hay ningún abono a las deudas registrado.`, debe > 0.004 ? `Se deben todavía ${fmt(debe)}.` : "No se debe nada."].join("\n") };
    }
    const otro = nombreSinDeuda(frase); if (otro) lineas.push(`A nombre de «${otro}» no hay nada registrado. Lo que sí hay:`);
    // «¿Cuánto debemos de fertilizante?»: las deudas que lo dicen, en su concepto o en el nombre de a quién se le debe.
    const que = DE_QUE_SE_DEBE.exec(normalP(frase))?.[1]; if (que && !NO_ES_COSA.test(que) && rolPuede("deudas")) {
      const suyas = conSaldo(data).filter(c => normalP(`${c.concepto || ""} ${c.proveedor || ""}`).split(" ").some(w => w.startsWith(que.replace(/e?s$/, "").slice(0, 8))));
      if (suyas.length) return { texto: [`De «${que}» se debe ${fmt(sumarDinero(suyas.map(c => c.saldo)))} en ${cuantos(suyas.length, "deuda", "deudas")}:`, ...suyas.map(c => `· ${[c.proveedor, c.concepto].filter(Boolean).join(", ")}: ${fmt(c.saldo)}`)].join("\n") };
      lineas.push(`No hay ninguna deuda que diga «${que}». Lo que sí hay:`);
    }
    // «¿Quién nos debe?» pregunta por lo de ellos y «¿cuánto debemos?», por lo nuestro: se contesta eso. Preguntando por los dos (o sin decir), los dos.
    const n = normalP(frase), seDebe = /\bse (les? )?deben?\b/.test(n), nos = (seDebe ? /\b(nos|me) deben?\b/ : /\b(nos|me|le|les|quien|quienes) deben?\b/).test(n) || /\bpor cobrar|\bprestam|\bprestad/.test(n) || (!!otro && ELLOS_DEBEN.test(n)), nuestro = seDebe || /\bdebemos\b|\bdebo\b|\bque pagar\b|\bpor pagar|\bdeudas?\b|\badeud|\bpagos pendientes\b/.test(n), soloPrestado = LO_PRESTADO.test(n), loSuyo = nos || !nuestro || soloPrestado, loNuestro = !soloPrestado && (nuestro || !nos);
    // «¿Cuánto se le debe a la gente?» es su semana, no los proveedores; y a los proveedores no se les debe la raya (25 dic: «se le debe» se leía al revés).
    const aLaGente = loNuestro && !loSuyo && /\b(a|al|de|del) ((toda )?la |los |mi )?(gente|personal|trabajador(es)?|muchachos|planta)\b/.test(n), aProveedores = /\bproveedor(es)?\b/.test(n);
    if (loNuestro && !aLaGente && rolPuede("deudas")) {
      const vivos = conSaldo(data);
      const mesQueViene = sumarDias(finDeMes(hoy.slice(0, 7)), 1).slice(0, 7);
      const vencidas = vivos.filter(c => c.vencimiento && c.vencimiento < hoy), prox = vivos.filter(c => c.vencimiento && c.vencimiento.slice(0, 7) === mesQueViene), esteMes = vivos.filter(c => c.vencimiento && c.vencimiento >= hoy && c.vencimiento.slice(0, 7) === hoy.slice(0, 7)), conCosecha = vivos.filter(c => !c.vencimiento && !leFaltaVencimiento(c)), sinFecha = vivos.filter(leFaltaVencimiento);
      const S = (l) => fmt(sumarDinero(l.map(c => c.saldo))), quienes = (l) => porNombre(l.map(c => [c.proveedor || c.concepto || "sin nombre", c.saldo]), 3);
      if (!vivos.length) lineas.push("Por pagar: no hay ninguna deuda con saldo registrada.");
      else lineas.push(`Por pagar: ${S(vivos)} en ${vivos.length} deuda${vivos.length === 1 ? "" : "s"}.`,
        ...(vencidas.length ? [`· Ya vencidas: ${S(vencidas)} (${quienes(vencidas)})`] : []), ...(esteMes.length ? [`· Vencen en lo que queda de ${mesEnPalabras(hoy.slice(0, 7))}: ${S(esteMes)} (${quienes(esteMes)})`] : []),
        ...(prox.length || /\b(proximo mes|mes (que (viene|entra|sigue)|proximo|siguiente))\b/.test(n) ? [`· Vencen en ${mesEnPalabras(mesQueViene)}: ${prox.length ? `${S(prox)} (${quienes(prox)})` : "ninguna con esa fecha"}`] : []), ...(conCosecha.length ? [`· Se pagan con cosecha: ${S(conCosecha)} (${quienes(conCosecha)})`] : []), ...(sinFecha.length ? [`· Sin fecha de vencimiento: ${S(sinFecha)} en ${sinFecha.length}`] : []));
    }
    if (loSuyo && !soloPrestado && rolPuede("consignaciones")) {
      const q = loQueFaltaCobrar(data), pend = q.embarques, hay = q.bascula.length || q.deMas.length;
      if (!hay && !pend.length) lineas.push("Por cobrar: nada pendiente, ni de la báscula ni de embarques.");
      else {
        if (hay) lineas.push(`Por cobrar: ${fmt(q.total)}.`, ...q.bascula.slice(0, 5).map(x => `· ${x.quien} ${fmt(x.monto)}, de ${x.salidas} ${x.salidas === 1 ? "salida" : "salidas"} por báscula`), ...q.deMas.map(x => `· Se le entregó de más a ${x.quien}: ${fmt(x.monto)}`));
        if (pend.length) lineas.push(`${hay ? "· " : "Por cobrar: "}${pend.length} embarque${pend.length === 1 ? "" : "s"} pendiente${pend.length === 1 ? "" : "s"}, ${fmtN(Math.round(q.kgEmbarques))} kg.${pend.some(e => e.montoCobrado > 0) ? ` Llevan cobrado ${fmt(sumarDinero(pend.map(e => e.montoCobrado || 0)))}.` : ""} El importe no se sabe hasta que se pacta el precio de cada uno.`);
      }
      // Lo que le deben a la bodega sus clientes: es de la misma empresa y con otra cuenta (25 dic: «nada pendiente», con quince clientes que deben).
      const clientes = rolPuede("caja-bodega") || rolPuede("pos") ? cuentasPorCobrar((data.eventos || []).filter(e => typeof e?.tipo === "string" && e.tipo.startsWith("bod_")), hoy) : [];
      if (clientes.length) lineas.push(`A la bodega le deben sus clientes ${fmt(sumarDinero(clientes.map(c => c.debe)))} (${clientes.length}). Va en la cuenta de la bodega.`);
    }
    if (rolPuede("nomina")) {
      // (Las deudas que se vencen ya van arriba; lo que la app no sabe, como la luz, viene sin monto.)
      const sem = loNuestro && !aProveedores ? (porPagarDeLaSemana?.() || []).filter(x => x.de !== "deuda" && Number(x.monto) > 0) : []; if (sem.length) lineas.push("De esta semana, a la gente:", ...sem.map(x => `· ${x.concepto}: ${fmt(Number(x.monto))}`));
      const debe = !loSuyo ? [] : (data.prestamos || []).filter(x => x && !estaCancelado(x) && x.estado === "activo").map(x => ({ de: x.trabajadorId, saldo: sumarDinero(Number(x.monto) || 0, -(Number(x.abonado) || 0)) })).filter(x => x.saldo > 0), cuantos = new Set(debe.map(x => x.de)).size, gente = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(t => [t.id, t.nombre])), conNombre = debe.filter(x => gente.get(x.de));
      if (soloPrestado && !cuantos) lineas.push("No hay nada prestado al personal que siga pendiente.");
      if (cuantos) lineas.push(`Prestado al personal: ${fmt(sumarDinero(debe.map(x => x.saldo)))} a ${cuantos} persona${cuantos === 1 ? "" : "s"}${conNombre.length ? ` (${porNombre(conNombre.map(x => [gente.get(x.de), x.saldo]), 6)})` : ""}.`);
    }
    if (!lineas.length) return { sinDatos: true, texto: aLaGente && rolPuede("nomina") ? "A la gente no se le debe nada, de lo registrado." : "Eso no lo puedo contestar con tu perfil: sale de una pantalla que no tienes. Pídeselo a la administración." };
    return { texto: lineas.join("\n"), sinDatos: lineas.every(l => /no hay ning|nada pendiente|no hay nada/.test(l)) };
  },
};

function kilosPorBascula({ frase, data, hoy }) {
  const dicha = deQueHabla(frase, data, hoy), anio = hoy.slice(0, 4), antes = String(Number(anio) - 1); if (dicha.varias) return CUAL(dicha);
  // «Al Sr Fulano»: las suyas. «Por báscula» no es el nombre de nadie.
  const de0 = dicha.otra && !/^(basculas?|pesadas?|salidas?|envios?|kilos?)$/.test(normalP(dicha.otra)) ? normalP(dicha.otra) : "", delCiclo = dicha.ciclos ? salidasDelCiclo(data, dicha.ciclos) : null, todas = salidasDe(data.eventos || []).filter(s => !delCiclo || delCiclo.has(s.id)), suyas = de0 ? todas.filter(s => normalP(`${s.cliente || ""} ${s.destino || ""}`).split(" ").some(x => x.startsWith(de0))) : todas;
  if (de0 && !suyas.length) return { sinDatos: true, texto: `No hay ninguna salida por báscula que diga «${dicha.otra}».` };
  // «¿Cuántos kilos salieron en noviembre?»: los de esas fechas (25 dic: contestaba los del año). Un año entero es la comparación de abajo.
  const q = cuando(dicha, frase, hoy), deFechas = !q.deFabrica && !(q.desde.endsWith("-01-01") && (q.hasta === hoy || q.hasta.endsWith("-12-31")));
  if (deFechas) {
    const mias = suyas.filter(s => s.neto > 0 && (!dicha.parcela || s.parcelaId === dicha.parcela.id) && (!dicha.cultivos || dicha.cultivos.includes(nombreDelCultivo(s.cultivo)))), en = mias.filter(s => s.fecha >= q.desde && s.fecha <= q.hasta), kg = (l) => fmtN(Math.round(l.reduce((t, s) => t + s.neto, 0))), d = Dice(q).replace(/,$/, ""), por = new Map();
    const deQue = `${dicha.cultivos && !dicha.ciclos ? ` de ${juntar(dicha.cultivos)}` : ""}${dicha.parcela ? ` de ${dicha.parcela.nombre}` : ""}`, dinero = /\bcuanto (salio|ha salido)\b/.test(normalP(frase)) && !dicha.cultivos && !dicha.parcela ? `Si preguntas por el dinero: «¿Cuánto dinero salió ${q.dice.split(",")[0].split(" (")[0]}?».` : "";
    if (!en.length) { const u = mias.filter(s => s.fecha <= hoy).map(s => s.fecha).sort().at(-1); return { sinDatos: true, texto: [`${d} no salió nada${deQue} por báscula.${u ? ` Lo último fue el ${fechaEnPalabras(u, hoy)} (${hace(u, hoy)}): ${kg(mias.filter(s => s.fecha === u))} kg.` : ""}`, dinero].filter(Boolean).join("\n") }; }
    for (const s of en) { const k = `${(data.parcelas || []).find(p => p.id === s.parcelaId)?.nombre || "Sin parcela"} · ${s.cultivo || "sin cultivo"}`; por.set(k, [...(por.get(k) || []), s]); }
    return { texto: [`${d} salieron ${kg(en)} kg${deQue} por báscula:`, ...[...por].sort((a, b) => b[1].reduce((t, s) => t + s.neto, 0) - a[1].reduce((t, s) => t + s.neto, 0)).slice(0, 8).map(([k, l]) => `· ${k}: ${kg(l)} kg`), dinero].filter(Boolean).join("\n") };
  }
  const r = rendimientoPorBascula(suyas, data.parcelas || [], data.siembras || []);
  const l = r.filter(x => x.kg > 0 && (!dicha.parcela || x.parcelaId === dicha.parcela.id) && (!dicha.cultivos || dicha.cultivos.includes(nombreDelCultivo(x.cultivo))));
  if (!l.length) return { sinDatos: true, texto: `No hay ninguna salida por báscula con su pesada completa${dicha.cultivos ? ` de ${dicha.cultivos.join(" ni de ")}` : ""}${dicha.parcela ? ` de ${dicha.parcela.nombre}` : ""}. Lo encajado en la corrida se ve aparte, en Rendimiento.` };
  const de = (a) => l.filter(x => x.anio === a), una = (x) => `${x.parcela} · ${x.cultivo || "sin cultivo"}: ${fmtN(Math.round(x.kg))} kg${x.kgHa !== null ? ` (${fmtN(x.kgHa)} kg por hectárea)` : " (sin hectáreas: por hectárea no se sabe)"}`;
  const lineas = de0 ? [`Lo que dice «${dicha.otra}»:`] : [];
  for (const a of [anio, antes]) { const d = de(a); lineas.push(d.length ? `${a}: ${fmtN(Math.round(d.reduce((s, x) => s + x.kg, 0)))} kg por báscula` : `${a}: nada registrado por báscula`, ...d.slice(0, 5).map(x => `· ${una(x)}`)); }
  if (de(anio).length && de(antes).length) lineas.push("Son los kilos netos que marcó la báscula; no dice por qué un año dio más o menos.");
  else lineas.push("Todavía no hay dos años con qué comparar.");
  return { texto: lineas.join("\n") };
}
C.rendimiento = {
  nombre: "Lo que salió por báscula, de un año contra el anterior", pantallas: ["rendimiento-parcelas", "salidas"], irA: "rendimiento-parcelas", ejemplo: "Compárame el rendimiento de este año contra el pasado",
  nombra: /^rendimientos?\b/,
  entiende: (n) => /\b(rendimiento|rindio|rindieron|kilos por hectarea|cuantos kilos|toneladas)\b/.test(n) || (/\bcuant[oa]s? (\w+ ){0,3}(cosechamos|cosecharon|cosecho|cosechado|levantamos)\b/.test(n) && !/\b(cost|cuest|gast|vend)/.test(n)) || (/\bcuant[oa]s? (\w+ ){0,2}(dio|dieron|salio|salieron|sacamos|sacaron)\b/.test(n) && !/\b(salio|salieron) (el|la|los|las|lo)\b(?! (?:\d{1,2} de|lunes|martes|miercoles|jueves|viernes|sabado|domingo|semana|mes|ano)\b)/.test(n) && !/\b(rayas?|nominas?|sueldos?|salarios?|dinero|efectivo|aguinaldos?|prestamos?|adelantos?|abonos?|transferencias?|bonos?|vacaciones|prestaciones)\b/.test(n)),
  // Preguntando por lo VENDIDO, lo que de eso vendió la bodega va aparte.
  responde: (x) => { const r = kilosPorBascula(x), mas = /\bvend/.test(normalP(x.frase)) ? tambienEnLaBodega(deQueHabla(x.frase, x.data, x.hoy), { ...x, p: periodoDicho(x.frase, x.hoy) }) : ""; return mas ? { ...r, sinDatos: false, texto: `${r.texto}\n${mas}` } : r; },
};

// De un día: hoy, ayer, el lunes, el 3 de diciembre. A «¿quiénes vinieron?» se contesta con sus nombres (24 dic: contestaba cuántos, y «¿qué se hizo ayer?» no se entendía).
const DE_UN_DIA = /\b(hoy|ayer|antier|anteayer|antes de ayer)\b|\bel (pasado )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b|\bel \d{1,2} de [a-z]/, PIDE_QUIEN = /\bquien(es)?\b/, PIDE_LOS_QUE_NO = /\b(falt(o|aron)|no (vino|vinieron|trabajo|trabajaron|llego|llegaron))\b/;
const dondeFue = (t) => (t.parcela === "Sin parcela" ? " (sin decir en qué parcela)" : ` en ${t.parcela}`);
// «¿Quién regó ayer?», «¿quiénes sacaron semilla el sábado?»: qué trabajo, por cómo empieza su nombre («regó» es Regar o Riego; «sembró», Siembra). Lo que no es
// un trabajo (vino, faltó, pagó, compró…) no entra aquí. `null` si no se pregunta eso de un día.
const NO_ES_TRABAJO = /^(vino|vinieron|falt|trabaj|lleg|chec|entr|sal|fue|estuv|pag|compr|vend|cobr|prest|dijo|dij|hiz|hic|anduv|deb|qued)/;
function quienHizo(n) {
  const m = DE_UN_DIA.test(n) && n.match(/\bquien(?:es)? ([a-z]{3,}?)(aron|ieron|eron|io|o) ?([a-z]{4,})?/); if (!m || NO_ES_TRABAJO.test(m[1] + m[2])) return null;
  return { dicho: m[1] + m[2], raices: [m[1], m[1].replace(/e([^aeiou]+)$/, "ie$1"), m[1].replace(/o([^aeiou]+)$/, "ue$1")], que: m[3] && !/^(ayer|antier|anteayer|lunes|martes|miercoles|jueves|viernes|sabado|domingo|pasado)$/.test(m[3]) ? m[3] : "" };
}
// «¿Qué se hizo la semana pasada?»: varios días, juntos por trabajo y lugar, con cuántos días y cuántos fueron el día que más (25 dic: sólo sabía de un día).
const DE_VARIOS_DIAS = new RegExp(`\\b(esta|la) semana\\b|\\beste mes\\b|\\bel mes pasado\\b|\\bultimos? \\d+ dias\\b|\\ben (${MESES.join("|")})\\b|\\bdel \\d{1,2} (de [a-z]+ )?al \\d{1,2} de [a-z]+\\b|\\b(este|el) ano\\b|\\bde (${MESES.join("|")}) a (${MESES.join("|")})\\b|\\bdesde (${MESES.join("|")})\\b|\\ben (todo )?20\\d\\d\\b|\\bultim[oa]s? (\\w+ )?(dias|semanas|mes|meses|ano)\\b`), QUE_SE_HIZO = /\bque (se (les? )?(hizo|ha hecho|trabajo|ha trabajado)|(les? )?(hicieron|hicimos|han hecho|hemos hecho)|(hizo|ha hecho) (la gente|el personal))\b/, HECHO_AHI = (n) => QUE_SE_HIZO.test(n) && /\b(en|al?) \w/.test(n) && !DE_UN_DIA.test(n) && !DE_VARIOS_DIAS.test(n);
// LO DE UN CULTIVO en una lista de trabajos (25 dic): de cuál es cada uno lo dice la cuenta por ciclo; lo pintado que todavía no cuesta, el Calendario; y lo de la bodega, su nombre
// («Bodega · Chile»). Con `ciclo`, sólo lo de ese ciclo.
function esDelCultivo(data, cultivos, ciclo = "") {
  const por = new Map(), base = (id, bodega) => id || (bodega ? "b" : ""), es = (r) => cultivos.includes(r.cultivo) && (!ciclo || r.ciclo?.clave === ciclo), pon = (k, r) => { if (!por.has(k)) por.set(k, []); por.get(k).push(r); };
  for (const r of porCiclo(data).renglones) if (r.tipo === "costo" && base(r.parcelaId, r.enBodega)) { pon(`${base(r.parcelaId, r.enBodega)}|${r.fecha}|${r.actividad}`, r); if (r.parcelaId) pon(`${r.parcelaId}|${r.fecha}`, r); }
  return (x) => { const b = base(x.parcelaId, x.cultivoBodega), l = b && (por.get(`${b}|${x.fecha}|${x.tipo}`) || por.get(`${b}|${x.fecha}`)); return !b ? false : l ? l.some(es) : (x.parcelaId ? cultivoEn(data.siembras, x.parcelaId, x.fecha).cultivos : [x.cultivoBodega]).some(c => cultivos.includes(nombreDelCultivo(c))); };
}
// «¿Qué se ha hecho en Rancho 4?», «¿qué se le ha hecho al ajo?», sin decir cuándo: lo de su último ciclo, desde el primer día.
function loHechoAhi({ frase, data, hoy }) {
  const h = deQueHabla(frase, data, hoy); if (h.varias) return CUAL(h);
  if (!h.parcela && h.cultivos) {
    const suyos = porCiclo(data).renglones.filter(r => r.tipo === "costo" && h.cultivos.includes(r.cultivo) && r.ciclo && r.fecha <= hoy).sort((a, b) => b.fecha.localeCompare(a.fecha)), c = suyos[0]?.ciclo; if (!c) return { sinDatos: true, texto: `No hay trabajo registrado en ${juntar(h.cultivos)}. Eso no quiere decir que nadie fue.` };
    const desde = suyos.filter(r => r.ciclo.clave === c.clave).at(-1).fecha, m = loTrabajado(data, { desde, hasta: hoy, hoy, porLugar: false, suyo: esDelCultivo(data, h.cultivos, c.clave) }).lista.map(g => [g.tipo, g.dias]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));
    return { irA: "resumen", texto: [`En ${c.nombre}, desde el ${fechaDicha(desde)}:`, ...m.slice(0, 10).map(([tipo, dias]) => `· ${tipo}: ${dias ? cuantos(dias, "día", "días") : "sin decir qué días"}`), m.length > 10 ? `· Y ${cuantos(m.length - 10, "trabajo", "trabajos")} más` : ""].filter(Boolean).join("\n") };
  }
  if (!h.parcela) return { sinDatos: true, texto: "¿De qué parcela o de qué días? Por ejemplo: «¿Qué se ha hecho en Rancho 4?» o «¿Qué se hizo la semana pasada?»." };
  const suyos = porCiclo(data).renglones.filter(r => r.tipo === "costo" && r.parcelaId === h.parcela.id && r.fecha <= hoy).sort((a, b) => b.fecha.localeCompare(a.fecha)), c = suyos.find(r => r.ciclo)?.ciclo, delCiclo = c ? suyos.filter(r => r.ciclo?.clave === c.clave) : suyos;
  if (!delCiclo.length) return { sinDatos: true, texto: `No hay trabajo registrado en ${h.parcela.nombre}. Eso no quiere decir que nadie fue.` };
  const desde = delCiclo.at(-1).fecha, { lista: l } = loTrabajado(data, { desde, hasta: hoy, hoy, suyo: (x) => x.parcelaId === h.parcela.id });
  return { irA: "parcelas", texto: [`En ${h.parcela.nombre}, desde el ${fechaDicha(desde)}${c ? ` (${c.nombre})` : ""}:`, ...l.slice(0, 10).map(g => `· ${g.tipo}: ${!g.dias ? "sin decir qué días" : `${cuantos(g.dias, "día", "días")}${g.mas > 1 ? `, hasta ${g.mas} personas` : ""}`}`), l.length > 10 ? `· Y ${cuantos(l.length - 10, "trabajo", "trabajos")} más` : ""].filter(Boolean).join("\n") };
}
function loDeVariosDias(p, { frase, data, hoy }) {
  if (/\bcuadrillas?\b/.test(normalP(frase))) return loDeLasCuadrillas(p, { data, hoy });
  const dicha = deQueHabla(frase, data), enBodega = !dicha.parcela && /\bbodega\b/.test(normalP(frase)); if (dicha.varias) return CUAL(dicha);
  const deCultivo = !enBodega && !dicha.parcela && dicha.cultivos ? esDelCultivo(data, dicha.cultivos) : null, lugar = enBodega ? "la bodega" : dicha.parcela?.nombre || (deCultivo ? juntar(dicha.cultivos) : ""), { lista: l, sinDias } = loTrabajado(data, { desde: p.desde, hasta: p.hasta, hoy, suyo: deCultivo || (lugar ? (x, donde) => (enBodega ? /^Bodega\b/.test(donde) : x.parcelaId === dicha.parcela.id) : null) }), d = `${Alza(p.dice).replace(/,$/, "")}${lugar ? `, en ${lugar}` : ""}`;
  const pagado = !lugar && sinDias.monto > 0 ? `Además se pagaron ${fmt(sinDias.monto)} sin decir qué días ni qué se hizo.` : "";
  if (!l.length) return { sinDatos: !pagado, irA: "resumen", texto: [`${d}, no hay trabajo registrado. Eso no quiere decir que nadie fue.`, pagado].filter(Boolean).join("\n") };
  return { irA: "resumen", texto: [`${d}:`, ...l.slice(0, 10).map(g => `· ${g.tipo}${lugar && !enBodega && !deCultivo ? "" : g.donde === "Sin parcela" ? " (sin decir en qué parcela)" : ` en ${g.donde}`}: ${!g.dias ? "sin decir qué días" : `${cuantos(g.dias, "día", "días")}, ${g.mas > 1 ? `hasta ${cuantos(g.mas, "persona", "personas")}` : "1 persona"}${g.sinHoras ? "; todavía sin sus horas" : ""}`}`), l.length > 10 ? `· Y ${l.length - 10} más` : "", pagado].filter(Boolean).join("\n") };
}
// «¿Qué hicieron las cuadrillas en noviembre?»: lo de ellas (25 dic: contestaba con lo de toda la gente). La raya de una cuadrilla trae cuántos fueron y a veces nada más.
function loDeLasCuadrillas(p, { data, hoy }) {
  const { lista: l, sinDias } = loTrabajado(data, { desde: p.desde, hasta: p.hasta, hoy, cuadrillas: true }), d = Alza(p.dice).replace(/,$/, ""), pagado = sinDias.monto > 0 ? `Además se les pagaron ${fmt(sinDias.monto)} sin decir qué días ni qué hicieron.` : "";
  if (!l.length) return { sinDatos: !pagado, irA: "resumen", texto: [`${d} no hay trabajo de cuadrillas registrado.`, pagado].filter(Boolean).join("\n") };
  const que = (g) => (/^cuadrilla$/i.test(g.tipo) ? `Sin decir qué hicieron${g.donde === "Sin parcela" ? " ni en dónde" : `, en ${g.donde}`}` : `${g.tipo}${g.donde === "Sin parcela" ? " (sin decir en qué parcela)" : ` en ${g.donde}`}`);
  return { irA: "resumen", texto: [`${d}, las cuadrillas:`, ...l.slice(0, 10).map(g => `· ${que(g)}: ${!g.dias ? "sin decir qué días" : `${cuantos(g.dias, "día", "días")}${g.mas > 1 ? `, hasta ${g.mas} personas` : ""}`}`), l.length > 10 ? `· Y ${l.length - 10} más` : "", pagado].filter(Boolean).join("\n") };
}
// «¿Quién faltó esta semana?», «¿quiénes vinieron la semana pasada?»: la semana de cada quien, la misma de Pagos al personal (25 dic: sólo sabía de un día). De
// quien no hay nada no se dice que faltó: no se sabe.
const VINO_O_FALTO = /\bquien(es)? (no )?(han? )?(vino|vinieron|venido|falto|faltaron|faltado|trabajo|trabajaron|trabajado)\b/;
function quienesEnVariosDias(p, { frase, data, hoy, ahora }) {
  // De medio año no se dice día por día quién no tiene registro: los días de cada quien o, si se pregunta quién faltó, las faltas que se registraron.
  if (p.hasta > sumarDias(p.desde, 62)) {
    if (!/\b(falto|faltaron|faltado|no (ha |han )?(vino|vinieron|venido))\b/.test(normalP(frase))) return losQueMasDias(p, data);
    const por = new Map(), nombre = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(t => [t.id, t.nombre])); for (const e of ausenciasDe(data.eventos || [], { desde: p.desde, hasta: p.hasta })) if (e.datos?.clase === "falta" && nombre.has(e.datos.trabajadorId)) por.set(e.datos.trabajadorId, (por.get(e.datos.trabajadorId) || 0) + 1);
    const sinRegistro = "De quien no tiene registro un día no se sabe si vino."; return { sinDatos: !por.size, irA: "resumen", texto: por.size ? [`${Dice(p).replace(/,$/, "")}, faltas registradas:`, ...[...por].sort((a, b) => b[1] - a[1]).map(([id, k]) => `· ${nombre.get(id)}: ${cuantos(k, "día", "días")}`), sinRegistro].join("\n") : `${Dice(p)} no hay ninguna falta registrada. ${sinRegistro}` };
  }
  const s = diasDeCadaQuien(data, { desde: p.desde, hasta: p.hasta, hoy, ahora: ahora || new Date().toISOString() }), d = Dice(p).replace(/,$/, ""), cuales = (l) => (l.length > 4 ? cuantos(l.length, "día", "días") : diasConNombre(l));
  // Los mismos días de varios se dicen una vez: «Beto y Caro (lunes 7 y martes 8); Dani (martes 8)».
  const con = (titulo, cs, dias) => { const por = new Map(); for (const c of cs) { const k = cuales(dias(c)); por.set(k, [...(por.get(k) || []), c.p.nombre]); } return por.size ? `· ${titulo}: ${[...por].sort((a, b) => b[1].length - a[1].length).map(([k, l]) => `${juntar(l)} (${k})`).join("; ")}` : ""; };
  const cuentas = (data.trabajadores || []).filter(t => t && t.activo !== false && !t._porBaja).map(t => s.de({ ...t, _tipo: "planta" })).sort((a, b) => String(a.p.nombre).localeCompare(String(b.p.nombre), "es")), ausente = (c) => c.sem.dias.filter(x => x.estado.startsWith("ausencia"));
  const deLaHoja = cuentas.filter(c => c.restoDeLaHoja > 0), quiza = cuentas.filter(c => c.quizaEnLaHoja && !c.dias), sin = cuentas.filter(c => c.sinExplicar.length && !deLaHoja.includes(c) && !quiza.includes(c)), sinMarcas = cuentas.filter(c => c.faltanMarcas.length), nadie = s.nadie;
  if (!cuentas.some(c => c.dias || c.restoDeLaHoja > 0 || c.faltanMarcas.length || ausente(c).length)) return { sinDatos: true, irA: "resumen", texto: `${d} nadie tiene nada registrado. Eso no quiere decir que nadie fue.` };
  const clases = [...new Set(cuentas.flatMap(c => ausente(c).map(x => x.clase)))], suyos = (k) => con(CLASES_AUSENCIA[k]?.nombre || "Ausencia", cuentas.filter(c => ausente(c).some(x => x.clase === k)), c => ausente(c).filter(x => x.clase === k).map(x => x.fecha));
  const linea = (titulo, l) => (l?.length ? `· ${titulo}: ${juntar(l)}` : ""), completos = cuentas.filter(c => c.dias && !sin.includes(c) && !deLaHoja.includes(c) && !sinMarcas.includes(c) && !quiza.includes(c) && !ausente(c).length);
  return { irA: "resumen", texto: [`${d}, de ${cuantos(cuentas.length, "persona", "personas")}:`, clases.includes("falta") ? suyos("falta") : "", con("Sin ningún registro algún día (no se sabe si vinieron)", sin, c => c.sinExplicar), con("En la tabla, sin entrada ni salida", sinMarcas, c => c.faltanMarcas),
    ...clases.filter(k => k !== "falta").map(suyos), linea("La raya les pagó algo sin decir qué días", deLaHoja.map(c => c.p.nombre)), linea("La raya trae su nombre y falta decir si es la misma persona", quiza.map(c => c.p.nombre)),
    linea("Con todos los días que se han registrado", completos.map(c => c.p.nombre)), decirNadie(nadie)].filter(Boolean).join("\n") };
}
// «¿Quién ha trabajado más días?» (25 dic: contestaba quién no tenía registro): los mismos días que enseña Equipo (`trabajoPorPersona`).
const MAS_DIAS = /\bquien(?:es)? (?:han? )?(?:trabajado|trabajo|trabajaron|venido|vino|vinieron) mas\b/;
function losQueMasDias(p, data) {
  const t = trabajoPorPersona({ actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [], desde: p.desde, hasta: p.hasta }), l = (data.trabajadores || []).filter(x => x && x.activo !== false && !x._porBaja).map(x => ({ nombre: x.nombre, dias: t.get(x.id)?.dias || 0 })).sort((a, b) => b.dias - a.dias || String(a.nombre).localeCompare(String(b.nombre), "es")), con = l.filter(x => x.dias), sin = l.filter(x => !x.dias);
  if (!con.length) return { sinDatos: true, irA: "mano-obra", texto: `${Dice(p)} no hay días registrados de nadie.` };
  return { irA: "mano-obra", texto: [`${Dice(p).replace(/,$/, "")}, los días registrados de cada quien, de más a menos:`, ...con.map(x => `· ${x.nombre}: ${cuantos(x.dias, "día", "días")}`), sin.length ? `De ${juntar(sin.map(x => x.nombre))} no hay ninguno.` : ""].filter(Boolean).join("\n") };
}
// QUIÉN ANDUVO EN UNA PARCELA, O EN LA BODEGA, varios días (25 dic: contestaba la semana de todos). Los que hicieron lo mismo los mismos días, en un renglón. `null` si no
// se dijo de dónde.
const ANDUVO = /\b(quien(es)?|cuant[oa]s|cuant[oa]s? (gente|personas|trabajadores)) (se |han? )?(anduvo|anduvieron|andado|andan?|estuvo|estuvieron|estado|trabajo|trabajaron|trabajado|fue|fueron|ido|hubo)\b.* en \w/;
function quienesEnLugar(p, { frase, data, hoy }) {
  const dicha = deQueHabla(frase, data), enBodega = !dicha.parcela && /\bbodega\b/.test(normalP(frase)); if (dicha.varias) return CUAL(dicha); const deCultivo = !enBodega && !dicha.parcela && dicha.cultivos ? esDelCultivo(data, dicha.cultivos) : null; if (!dicha.parcela && !enBodega && !deCultivo) return null;
  const lugar = enBodega ? "la bodega" : dicha.parcela?.nombre || juntar(dicha.cultivos), d = `${Dice(p).replace(/,$/, "")}, en ${lugar}`, parcela = (id) => (data.parcelas || []).find(x => x.id === id)?.nombre, fichas = new Map([...(data.trabajadores || []), ...(data.encargados || [])].map(t => [t.id, t.nombre])), por = new Map(), iguales = new Map();
  for (const x of loHecho({ actividades: data.actividadesContables || data.actividades || [], eventos: data.eventos || [], catalogo: catalogoDeClaves(data.eventos || []), hasta: hoy, cuantas: Infinity, quien: quienLoHizo(data), nombre: (id) => fichas.get(id) || "" })) {
    if (x.fecha < p.desde || x.fecha > p.hasta || (deCultivo ? !deCultivo(x) : enBodega ? !/^Bodega\b/.test(lugarDeActividad(x, parcela)) : x.parcelaId !== dicha.parcela.id)) continue;
    for (const q of x.quienes || []) { const g = por.get(q) || { dias: [], que: [] }; por.set(q, { dias: [...g.dias, x.fecha], que: [...g.que, x.tipo] }); }
  }
  if (!por.size) return { sinDatos: true, irA: "resumen", texto: `${d} no hay trabajo registrado. Eso no quiere decir que nadie fue.` };
  for (const [q, g] of por) { const dias = [...new Set(g.dias)].sort(), que = [...new Set(g.que)].sort(), k = `${dias.join()}|${que.join()}`; if (!iguales.has(k)) iguales.set(k, { dias, que, son: [] }); iguales.get(k).son.push(q); }
  const grupos = [...por.keys()].filter(esCuadrilla).length, gente = por.size - grupos, l = [...iguales.values()].sort((a, b) => b.dias.length - a.dias.length || b.son.length - a.son.length);
  return { irA: "resumen", texto: [`${d} ${por.size === 1 ? "anduvo" : "anduvieron"} ${juntar([gente ? cuantos(gente, "persona", "personas") : "", grupos ? cuantos(grupos, "cuadrilla", "cuadrillas") : ""].filter(Boolean))}:`,
    ...l.slice(0, 12).map(g => `· ${juntar(g.son.sort((a, b) => a.localeCompare(b, "es")))}: ${g.dias.length > 6 ? cuantos(g.dias.length, "día", "días") : diasConNombre(g.dias)} (${juntar(g.que)})`), l.length > 12 ? `· Y ${cuantos(l.slice(12).reduce((k, g) => k + g.son.length, 0), "más", "más")}` : ""].filter(Boolean).join("\n") };
}
// Lo que se pregunta como de ahorita, sin decir el día, es de hoy: «¿quién anda en la bodega?», «¿quién no vino?» (25 dic). Se le pone el día y se contesta igual.
function deAhorita(n) {
  if (DE_VARIOS_DIAS.test(n) || DE_UN_DIA.test(n)) return "";
  const h = n.match(/\bque (?:andan?|estan?) haciendo(?: la gente| el personal)?( en \w.*)?$/); if (h) return `que se ha hecho hoy${h[1] || ""}`;
  const m = n.match(/\b(?:quien(?:es)?|cuant[oa]s|cuant[oa]s? (?:personas|gente|trabajadores)) (?:andan?|estan?|hay)( trabajando)?( ahorita| ahora)?( en (?!vacacion|incapacidad|permiso|su casa)\w.*)?$/); if (m && (m[1] || m[3])) return m[3] ? `quien anduvo hoy${m[3].replace(/ (ahorita|ahora)$/, "")}` : "quien vino hoy";
  return /\bquien(es)? (no )?(vino|vinieron|falto|faltaron|llego|llegaron)( a trabajar)?$/.test(n) ? `${n} hoy` : "";
}
// «¿Se trabajó el jueves?», «¿vinieron ayer?», «¿hubo gente hoy?»: lo mismo que «¿quién vino el jueves?» (25 dic). Sólo si después no se dice de quién.
const SI_HUBO = /^(?:(?:y|oye|si) )*(?:se trabajo|trabajaron|vinieron|hubo (?:trabajo|gente|personal)|(?:vino|trabajo|llego) (?:(?:la )?gente|alguien|el personal))(?: a trabajar| todos)* ((?:hoy|ayer|antier|anteayer|el (?:pasado )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)|el \d{1,2} de [a-z]+)(?: en la (?:manana|tarde))?)( en \w.*)?$/;
const comoQuienVino = (n) => { const m = SI_HUBO.exec(n); return m ? `quien ${m[2] ? "trabajo" : "vino"} ${m[1]}${m[2] || ""}` : ""; };
C.hoy = {
  nombre: "Lo que se hizo un día y quién vino", pantallas: ["eldia", "operacion", "resumen"], irA: "eldia", ejemplo: "¿Qué se ha hecho hoy?",
  entiende: (n) => !!quienHizo(n) || !!deAhorita(n) || !!comoQuienVino(n) || MAS_DIAS.test(n) || HECHO_AHI(n) || (DE_VARIOS_DIAS.test(n) && (QUE_SE_HIZO.test(n) || VINO_O_FALTO.test(n) || ANDUVO.test(n))) || DE_UN_DIA.test(n) && ANDUVO.test(n) || DE_UN_DIA.test(n) && /\b(que se (hizo|ha hecho|trabajo)|que (hizo|ha hecho) (la gente|el personal)|que (hicieron|hicimos|paso|ha[y](?! que\b))|(quien|quienes|cuantos|cuant[oa]s? (gente|personas|trabajadores)) (no )?(vino|vinieron|falto|faltaron|trabajo|trabajaron|llego|llegaron|checo|checaron|hubo|anduvo|anduvieron)|como va|como vamos|en que (se )?(anda|andan|anduvo|anduvieron|trabajo|trabajaron|estuvo|estuvieron))\b/.test(n),
  responde: ({ frase: dicho, data, hoy, ahora, rolPuede }) => {
    if (HECHO_AHI(normalP(dicho))) return loHechoAhi({ frase: dicho, data, hoy });
    if (MAS_DIAS.test(normalP(dicho))) return losQueMasDias(periodoDicho(dicho, hoy), data);
    const frase = deAhorita(normalP(dicho)) || comoQuienVino(normalP(dicho)) || dicho, p = periodoDicho(frase, hoy), dia = p.desde === p.hasta ? p.desde : hoy, esHoy = dia === hoy, n = normalP(frase);
    if (DE_VARIOS_DIAS.test(n) && !DE_UN_DIA.test(n)) { if (QUE_SE_HIZO.test(n)) return loDeVariosDias(p, { frase, data, hoy }); const ahi = ANDUVO.test(n) && !PIDE_LOS_QUE_NO.test(n) ? quienesEnLugar(p, { frase, data, hoy }) : null; if (ahi) return ahi; if (VINO_O_FALTO.test(n) || ANDUVO.test(n)) return quienesEnVariosDias(p, { frase, data, hoy, ahora }); }
    const h = hoyEnElRancho({ eventos: data.eventos || [], trabajadores: data.trabajadores || [], encargados: data.encargados || [], actividades: data.actividadesContables || data.actividades || [], asistencia: data.asistencia || [], parcelas: data.parcelas || [], egresos: gastosComoSePagaron(data), ingresos: data.ingresosContables || data.ingresos || [], movido: dineroQueSeMovio(datosDelDinero(data, hoy)).movs, incidencias: data.incidencias || [], aplicaciones: data.aplicaciones || [], hoy: dia, ahora, deVerdad: hoy });
    // «¿Quién trabajó ayer en la bodega?», «¿qué se hizo ayer en Rancho 4?»: sólo lo de ese lugar, con sus nombres (contestaba con los de todos).
    const dicha = deQueHabla(frase, data), enBodega = !dicha.parcela && /\bbodega\b/.test(n); if (dicha.varias) return CUAL(dicha);
    const deCultivo = !enBodega && !dicha.parcela && dicha.cultivos ? esDelCultivo(data, dicha.cultivos) : null;
    if ((dicha.parcela || enBodega || deCultivo) && !PIDE_LOS_QUE_NO.test(n)) {
      const lugar = enBodega ? "la bodega" : dicha.parcela?.nombre || juntar(dicha.cultivos), l = h.trabajos.filter(t => (deCultivo ? deCultivo({ parcelaId: t.parcelaId, fecha: dia, tipo: t.actividad, cultivoBodega: /^Bodega · (.+)$/.exec(t.parcela)?.[1] }) : enBodega ? /^Bodega\b/.test(t.parcela) : t.parcelaId === dicha.parcela.id)), dia1 = Dice(p).replace(/,$/, "");
      if (!l.length) return { sinDatos: true, texto: `${dia1}, no hay trabajo registrado en ${lugar}. Eso no quiere decir que nadie fue.` };
      return { texto: [`${dia1}, en ${lugar}:`, ...l.map(t => `· ${t.actividad}${enBodega || deCultivo ? ` (${t.parcela})` : ""}: ${t.nombres.length ? juntar(t.nombres) : cuantos(t.personas || t.registros, "persona", "personas")}`)].join("\n") };
    }
    const hizo = quienHizo(n);
    if (hizo) {
      const palabras = (t) => normalP(t.actividad).split(" "), con = h.trabajos.filter(t => palabras(t).some(w => hizo.raices.some(r => w.startsWith(r)))), justo = hizo.que ? con.filter(t => palabras(t).some(w => w.startsWith(hizo.que.slice(0, 5)))) : [], l = justo.length ? justo : con;
      if (!l.length) return { sinDatos: true, texto: `${Dice(p).replace(/,$/, "")}, no hay trabajo registrado que diga «${(String(frase).match(/\p{L}+/gu) || []).find(w => normalP(w) === hizo.dicho) || hizo.dicho}».${h.trabajos.length ? ` Lo registrado: ${juntar([...new Set(h.trabajos.map(t => t.actividad))])}.` : ""}` };
      return { texto: [`${Dice(p).replace(/,$/, "")}:`, ...l.map(t => `· ${t.actividad}${dondeFue(t)}: ${t.nombres.length ? juntar(t.nombres) : cuantos(t.personas || t.registros, "persona", "personas")}`)].join("\n") };
    }
    const g = h.gente, deEseDia = esHoy ? "hoy" : "ese día", encima = esHoy ? [] : [`${Dice(p).replace(/,$/, "")}:`];
    const libre = g.descanso ? `${Alza(esDescanso(g))}.` : "";   // el domingo no se pregunta quién faltó
    if (PIDE_QUIEN.test(n) && g.total) {
      const q = g.quienes, no = [...q.explicados.map(x => `· ${x.clase}: ${juntar(x.nombres)}`), q.sin.length ? `· Sin ningún registro (${porqueSinRegistro(g)}): ${juntar(q.sin)}` : ""].filter(Boolean);
      if (libre) return { texto: [...encima, PIDE_LOS_QUE_NO.test(n) ? "" : `Con registro ${deEseDia}: nadie.`, libre].filter(Boolean).join("\n") };
      if (PIDE_LOS_QUE_NO.test(n)) return { texto: [...encima, no.length ? `De ${g.total} personas, no hay trabajo registrado de:` : `Hay registro de las ${g.total} personas.`, ...no].join("\n") };
      return { texto: [...encima, `Con registro ${deEseDia}: ${q.con.length ? juntar(q.con) : esHoy ? "nadie todavía" : "nadie"}.`, ...no].join("\n") };
    }
    const dinero = rolPuede("contabilidad");
    if (!h.hayAlgo && !(dinero && (h.gastos.cuantos || h.ventas.cuantos || h.pagos.cuantos))) return { sinDatos: true, texto: libre ? `${Dice(p)} no hay nada registrado. ${libre}` : esHoy ? "Hoy no hay nada registrado todavía: nadie ha checado, ni hay trabajo ni aplicaciones capturadas. Eso no quiere decir que nadie vino." : `${Dice(p)} no hay nada registrado. Eso no quiere decir que nadie vino.` };
    const lineas = [...encima, `Gente: hay registro de ${g.conAlgo} de ${g.total}; ${decirDeLaGente(g).join("; ")}.`];
    if (h.trabajos.length) lineas.push("Trabajo registrado:", ...h.trabajos.slice(0, 6).map(t => `· ${t.actividad}${dondeFue(t)}: ${cuantos(t.personas, "persona", "personas")}`), h.trabajos.length > 6 ? `· Y ${h.trabajos.length - 6} más` : "");
    else lineas.push(esHoy ? "Trabajo: nada registrado todavía." : "Trabajo: nada registrado.");
    if (h.aplicaciones.length) lineas.push(`Aplicaciones: ${h.aplicaciones.map(a => `${a.parcela}${a.productos.length ? ` (${a.productos.join(", ")})` : ""}`).join("; ")}.`);
    if (h.incidencias.pendientes.length) lineas.push(`Incidencias sin atender: ${h.incidencias.pendientes.length}.`);
    if (dinero) lineas.push(`${esHoy ? "Gastos capturados hoy" : "Gastos de ese día"}: ${h.gastos.cuantos ? `${h.gastos.cuantos}, ${fmt(h.gastos.total)}` : "ninguno"}. Ventas: ${h.ventas.cuantos ? `${h.ventas.cuantos}, ${fmt(h.ventas.total)}` : "ninguna"}.${h.pagos.cuantos ? ` Pagos a la gente: ${fmt(h.pagos.total)}.` : ""}`);
    return { texto: lineas.filter(Boolean).join("\n") };
  },
};

// Lo que se le va a pagar («¿cuánto hay que pagar de raya el sábado?») es lo que falta de esta semana: el sábado que viene, no el que pasó.
const LO_QUE_SE_VA_A_PAGAR = /\b(vamos a|ha[y] que|toca|tocara) (pagar|pagarles?|darles?)\b.*\b(gente|rayas?|nominas?|personal|trabajadores)\b|\bcuanto (le|les) (toca|va a tocar|vamos a dar) a (la gente|los trabajadores)\b|\b(ocupamos|ocupo|necesitamos|necesito|se (ocupa|necesita)|hace falta) (\w+ )?para (la raya|la nomina|pagar(les?)?|el sabado|la gente|esta semana|manana|hoy)\b|\bcuanto (se )?((va|vamos|voy|van) a |ha[y] que |tengo que |tenemos que )?(ocupar|ocupamos|ocupa|necesitar|necesitamos|juntar)\b.*\b(sabado|raya|nomina|gente|semana)\b|\bcuanto (se (va|van) a|vamos a|voy a|van a|ha[y] que|tengo que|nos toca) pagar( (hoy|manana|(el|este) sabado|esta semana))?$/;
// «¿Cuánto es de raya?», «¿de cuánto es la nómina?»: sin decir de cuándo, la de esta semana.
const CUANTO_ES_LA_RAYA = /\bcuanto (es|sera|seria|son|sale|fue|salio|va a (ser|salir)|viene siendo) ((de|por|en) )?(la |las |los |lo de |lo de la )?(rayas?|nominas?|sueldos)\b|\bde cuanto (es|sera|va a ser|fue|salio) (la )?(raya|nomina)\b/;
// EL AGUINALDO: la hoja de todos de Pagos al personal → Prestaciones (`hojaDeAguinaldo`), que da quien llama. 25 dic: «¿cuánto se debe de aguinaldo?» contestaba
// las deudas del rancho, y «¿a quién le falta?» no la sabía. Lo que se fue generando en el costo es de `gasto`, y los pagos de otras fechas, de `pagado`.
const deQuienes = (l) => { const n = l.map(f => f.nombre); return n.length > 7 ? `${n.slice(0, 6).join(", ")} y ${n.length - 6} más` : n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n.at(-1)}` : n[0]; };
const comoVaElAguinaldo = (h) => {
  const sin = h.sinDecir.filter(f => !f.deHoja), deHoja = h.porRegistrar?.filas || [], pagados = h.filas.filter(f => f.pagado > 0).length, l = [];
  if (pagados) l.push(`· Pagado: ${fmt(h.pagado)} a ${cuantos(pagados, "persona", "personas")}`);
  if (h.falta > 0) l.push(`· Falta por pagar: ${fmt(h.falta)} a ${deQuienes(h.porPagar)}`);
  if (deHoja.length) l.push(`· La hoja de la semana trae lo que se le dio a ${cuantos(deHoja.length, "persona", "personas")}, ${fmt(h.porRegistrar.total)}, y falta registrarlo`);
  if (sin.length) l.push(`· Sin decir cuánto se le dio a ${sin.length === h.filas.length ? "nadie" : deQuienes(sin)}.${h.propuestoSinDecir > 0 ? ` Por ley ${sin.length === 1 ? "le" : "les"} tocan ${fmt(h.propuestoSinDecir)}.` : ""}`);
  return l.length === (pagados ? 1 : 0) ? [...l, "· No falta nada por pagar ni por registrar."] : l;
};
C.aguinaldo = {
  nombre: "El aguinaldo de la gente", pantallas: ["nomina"], irA: "nomina", ejemplo: "¿Cuánto falta de aguinaldo?",
  nombra: /^aguinaldos?\b/,
  entiende: (n) => /\baguinaldos?\b/.test(n) && /\b(faltan?|debe[ns]?|debemos|tocan?|es|son|sera|ser|ya|quien(es)?|pendientes?|(vamos|van|voy|va) a|ha[y] que|tenemos que|pagad[oa]s?|pagamos|pagaron)\b/.test(n) && !/\b(gast\w*|cost\w*|gener\w*)\b/.test(n),
  responde: ({ frase, aguinaldo }) => {
    const h = aguinaldo?.(), donde = "Se dice y se paga en Pagos al personal → Prestaciones."; if (!h?.filas?.length) return { sinDatos: true, texto: "El aguinaldo de cada quien se dice y se paga en Pagos al personal → Prestaciones, de noviembre a febrero." };
    const quien = aQuien(frase, h.filas.map(f => f.nombre)), f = quien && h.filas.find(x => x.nombre === quien);
    if (f) return { texto: f.det ? `El aguinaldo de ${h.anio} de ${f.nombre} es de ${fmt(f.monto)} y ${f.falta <= 0 ? "ya se le pagó" : f.pagado > 0 ? `le faltan ${fmt(f.falta)}` : "falta pagárselo"}.`
      : f.deHoja ? `La hoja de la semana dice que a ${f.nombre} se le dieron ${fmt(f.deHoja.monto)} de aguinaldo de ${h.anio}, y falta registrarlo. ${donde}`
      : `Del aguinaldo de ${h.anio} de ${f.nombre} nadie ha dicho cuánto se le dio.${f.propuesto != null ? ` Por ley le tocan ${fmt(f.propuesto)}.` : ""}` };
    return { texto: [`El aguinaldo de ${h.anio}, de ${cuantos(h.filas.length, "persona", "personas")}:`, ...comoVaElAguinaldo(h), donde].join("\n") };
  },
};
const LE_HEMOS_DADO = /\bcuanto (?:se )?(?:les? )?(?:he |hemos |han |ha )?(?:dado|abonado|dimos|abonamos|abonaron) (?:al?|a la) (?!(?:las? |los )?(?:deudas?|creditos?|prestamos?)\b)\w/;
// Lo que se le pagó a la gente: el dinero que salió, del flujo de efectivo, con los nombres que tiene ahí.
// «¿Cuánto falta de pagar?» (25 dic: la pregunta del sábado, y no la sabía). «Falta POR pagar», sin decir de quién, es todo lo que se debe: la contesta `cuentas`.
const FALTA_PAGAR = /\bfaltan? (de |que (le|les) |para )?(pagar|pagarles?|paguemos|darles?)\b/;
function ultimaVez(movs, a, hoy) {
  const por = new Map(); for (const m of movs) if (m.fecha <= hoy) por.set(m.fecha, sumarDinero(por.get(m.fecha) || 0, m.monto)); const [u, antes] = [...por].sort((x, y) => y[0].localeCompare(x[0]));
  if (!u) return { sinDatos: true, texto: `No hay ningún pago ${a} registrado.` };
  return { texto: [`La última vez que se ${/^a las /.test(a) ? "les" : "le"} pagó ${a} fue el ${fechaEnPalabras(u[0], hoy)} (${hace(u[0], hoy)}): ${fmt(u[1])}.`, antes ? `Antes de ésa, el ${fechaEnPalabras(antes[0], hoy)}: ${fmt(antes[1])}.` : ""].filter(Boolean).join("\n") };
}
// «¿Cuánto le hemos pagado a Agroinsumos?»: lo que salió a su nombre (gastos, compras, abonos a sus deudas) y lo que se le debe.
function aUnProveedor(frase, { data, hoy, p, rolPuede }) {
  if (!rolPuede("contabilidad") && !rolPuede("deudas")) return null;
  const movs = dineroQueSeMovio(datosDelDinero(data, hoy)).movs.filter(m => m.lado === "sale" && m.quien && !["nomina", "prestamos", "bodega"].includes(m.grupo)), deudas = conSaldo(data), quien = aQuien(frase, [...movs.map(m => m.quien), ...deudas.map(c => c.proveedor)]); if (!quien) return null;
  const suyos = movs.filter(m => m.quien === quien), l = suyos.filter(m => m.fecha >= p.desde && m.fecha <= p.hasta), debe = sumarDinero(deudas.filter(c => c.proveedor === quien).map(c => c.saldo)), por = new Map(); for (const m of l) por.set(m.clase, sumarDinero(por.get(m.clase) || 0, m.monto));
  const u = suyos.map(m => m.fecha).filter(f => f <= hoy).sort().at(-1), seDebe = debe > 0.004 ? `Se le deben ${fmt(debe)}.` : "", a = ALe(quien).replace(/^A/, "a"), conCosecha = abonadoEn(data.creditos, { ...p, deQuien: c => (nombreDelProveedor(c, data.proveedores || []) || c.proveedor) === quien }), entregas = conCosecha.entregas > 1 ? `, en ${conCosecha.entregas} entregas` : "";
  if (!l.length && conCosecha.cosecha > 0) return { irA: "deudas", texto: [`${Dice(p)} se le han pagado ${a} ${fmt(conCosecha.cosecha)} con cosecha${entregas}; con dinero, nada.`, seDebe].filter(Boolean).join("\n") };
  if (!l.length) return { sinDatos: true, irA: "deudas", texto: [`No hay ningún pago ${a} registrado ${p.dice}.${u ? ` El último fue el ${fechaDicha(u)}.` : ""}`, seDebe].filter(Boolean).join("\n") };
  return { irA: "deudas", texto: [`${Dice(p)} se le pagaron ${fmt(sumarDinero(l.map(m => m.monto)))} ${a}:`, ...[...por].sort((a, b) => b[1] - a[1]).map(([k, m]) => `· ${Alza(CLASES_DE_DINERO[k].nombre)}: ${fmt(m)}`), conCosecha.cosecha > 0 ? `Además, con cosecha: ${fmt(conCosecha.cosecha)}${entregas}.` : "", seDebe].filter(Boolean).join("\n") };
}
C.pagado = {
  nombre: "Lo que se le pagó a la gente", pantallas: ["nomina"], irA: "nomina", ejemplo: "¿Cuánto le pagamos a la gente la semana pasada?",
  nombra: /^(pagos|nominas?|rayas?)\b/,
  entiende: (n) => LO_QUE_SE_VA_A_PAGAR.test(n) || cuantoLesPago(n) || CUANTO_ES_LA_RAYA.test(n) || !!preguntaDeLaRaya(n) || FALTA_PAGAR.test(n) || CUANDO_SE_PAGO.test(n) || LE_HEMOS_DADO.test(n) || /\bcuanto (se )?(dio|dieron|dimos|entregamos|entrego|repartimos|repartio) (de|en) (los |las |la )?(rayas?|nominas?|sueldos?|salarios?|aguinaldos?|prestaciones|vacaciones|bonos?|primas?)\b/.test(n) || (/\b(pagamos|pagaron|pagado|pago|pague)\b/.test(n) && /\b((a|al|de|en|la) |por transferencia\b|(pagamos|pagaron|pague|se (les? )?pago) (hoy|ayer|antier|est[ea]|el (lunes|martes|miercoles|jueves|viernes|sabado|domingo))\b)/.test(n) && !/\bpor (pagar|cobrar)|\bfalta/.test(n) && !pagoDeUnaCosa(n)),
  responde: ({ frase, data, hoy, ahora, rolPuede, porPagarDeLaSemana, aguinaldo }) => {
    const suya = loDeLaRaya(frase, { data, hoy, ahora }); if (suya) return suya;   // a quién le falta, y cuánto en efectivo y por transferencia
    const sinPagar = FALTA_PAGAR.test(normalP(frase)), h = deQueHabla(frase, data), porVenir = sinPagar || LO_QUE_SE_VA_A_PAGAR.test(normalP(frase)) || (cuantoLesPago(frase) && delPagoQueViene(frase)) || (CUANTO_ES_LA_RAYA.test(normalP(frase)) && periodoDicho(frase, hoy).deFabrica), p = porVenir ? periodoDicho(sinPagar && /\bpasad[ao]\b/.test(normalP(frase)) ? "la semana pasada" : "esta semana", hoy) : cuando(h, frase, hoy), n = normalP(h.otra || ""), aLaGente = porVenir || !h.otra || /^(gente|rayas?|nominas?|personal|trabajador(es)?|sueldos?|salarios?)$/.test(n);
    if (!aLaGente) {
      // De una persona o de las cuadrillas: los mismos pagos del flujo, los que llevan su nombre («Cuadrilla X · flete» es de Cuadrilla X).
      const movs = dineroQueSeMovio(datosDelDinero(data, hoy)).movs.filter(m => m.grupo === "nomina" && m.lado === "sale" && m.quien), de = (m) => String(m.quien).split(" · ")[0], todas = /^cuadrillas?$/.test(n);
      // Cómo se pagó («por transferencia») o qué se pagó («aguinaldo»): no es el nombre de nadie.
      if (/^(transferencias?|efectivo|aguinaldos?|vacaciones|primas?|bonos?|bajas?|finiquitos?|prestacion(es)?)$/.test(n)) {
        const re = new RegExp(`\\b${n.replace(/(es|s)$/, "")}`), esas = dineroQueSeMovio(datosDelDinero(data, hoy)).movs.filter(m => m.grupo === "nomina" && m.lado === "sale" && re.test(normalP(`${CLASES_DE_DINERO[m.clase]?.nombre || ""} ${m.concepto || ""} ${m.medio || ""}`)));
        const l = esas.filter(m => m.fecha >= p.desde && m.fecha <= p.hasta), u = esas.map(m => m.fecha).filter(f => f <= hoy).sort().at(-1), por = new Map(); for (const m of l) por.set(m.clase, sumarDinero(por.get(m.clase) || 0, m.monto));
        const suyo = /^aguinaldos?$/.test(n) && p.hasta >= sumarDias(hoy, -60) ? aguinaldo?.() : null;   // el de este año: también cómo va
        if (!l.length) return { sinDatos: true, texto: [`No hay ningún pago de «${h.otra}» registrado ${p.dice}.${u ? ` El último fue el ${fechaDicha(u)}.` : ""}`, ...(/^vacaciones$/.test(n) ? ["Los días de vacaciones se pagan con la raya: van en lo que le toca a cada quien."] : []), ...(suyo?.filas.length ? [`Del aguinaldo de ${suyo.anio}, de ${cuantos(suyo.filas.length, "persona", "personas")}:`, ...comoVaElAguinaldo(suyo)] : [])].join("\n") };
        return { texto: [`${Dice(p)} se pagaron ${fmt(sumarDinero(l.map(m => m.monto)))} de «${h.otra}»:`, ...[...por].sort((a, b) => b[1] - a[1]).map(([k, m]) => `· ${Alza(CLASES_DE_DINERO[k].nombre)}: ${fmt(m)}`), "Es el dinero que salió esos días, no lo que se trabajó."].join("\n") };
      }
      const quien = todas ? "" : aQuien(frase, [...(data.trabajadores || []).map(t => t.nombre), ...movs.map(de)]), a = todas ? "a las cuadrillas" : `a ${quien}`;
      const prov = todas || quien ? null : aUnProveedor(frase, { data, hoy, p: p.deFabrica ? elAnio(hoy) : p, rolPuede }) || (rolPuede("caja-bodega") || rolPuede("pos") ? leComproA(deLaBodega(data), p, frase, hoy) : null); if (prov) return prov;
      if (!todas && !quien) return { sinDatos: true, texto: `No hay ningún pago a nombre de «${h.otra}». De todos juntos: «¿Cuánto le pagamos a la gente la semana pasada?». Lo que trabajó cada quien está en Mano de obra, en «Por persona».` };
      const parecido = (m) => !todas && m.quien.endsWith(FALTA_DECIR_QUIEN) && normalP(m.quien.slice(0, -FALTA_DECIR_QUIEN.length)) === normalP(quien), otro = movs.filter(m => parecido(m) && m.fecha >= p.desde && m.fecha <= p.hasta);
      const aparte = otro.length ? `Aparte, la raya trae ${fmt(sumarDinero(otro.map(m => m.monto)))} a nombre de «${otro[0].quien.slice(0, -FALTA_DECIR_QUIEN.length)}» y falta decir si es la misma persona.` : "";
      const suyos = movs.filter(m => (todas ? /^cuadrilla\b/.test(normalP(m.quien)) : de(m) === quien)), l = suyos.filter(m => m.fecha >= p.desde && m.fecha <= p.hasta), por = new Map(); for (const m of l) { const k = todas ? de(m) : CLASES_DE_DINERO[m.clase]?.nombre || m.concepto; por.set(k, sumarDinero(por.get(k) || 0, m.monto)); }
      if (CUANDO.test(normalP(frase))) { const r = ultimaVez(suyos, a, hoy); return { ...r, texto: [r.texto, aparte].filter(Boolean).join("\n") }; }
      if (!l.length) { const u = suyos.map(m => m.fecha).filter(f => f <= hoy).sort().at(-1); return { sinDatos: true, texto: `No hay ningún pago ${a} registrado ${p.dice}.${u ? ` El último fue el ${fechaDicha(u)}.` : ""}${aparte ? `\n${aparte}` : ""}` }; }
      return { texto: [`${Dice(p)} se ${todas ? "les" : "le"} pagaron ${fmt(sumarDinero(l.map(m => m.monto)))} ${a}:`, ...[...por].sort((x, y) => y[1] - x[1]).map(([k, m]) => `· ${Alza(k)}: ${fmt(m)}`), aparte, "Es el dinero que salió esos días, no lo que se trabajó."].filter(Boolean).join("\n") };
    }
    if (CUANDO.test(normalP(frase)) && !porVenir) return ultimaVez(dineroQueSeMovio(datosDelDinero(data, hoy)).movs.filter(m => m.grupo === "nomina" && m.lado === "sale"), "a la gente", hoy);
    const l = Object.entries(flujoDe(data, { desde: p.desde, hasta: p.hasta }).detalle).filter(([k, m]) => CLASES_DE_DINERO[k]?.grupo === "nomina" && m > 0).sort((a, b) => b[1] - a[1]);
    // Entre semana la raya todavía no se paga: se dice lo que falta, con la cuenta de «¿Alcanza para el sábado?».
    // De una semana que ya pasó, lo que se quedó sin pagar de ELLA (semanasSinPagar).
    const sem = p.hasta === hoy || sinPagar ? (porPagarDeLaSemana?.() || []).filter(x => x.de !== "deuda" && Number(x.monto) > 0 && (p.hasta === hoy || x.desde === p.desde)) : [], falta = sinPagar && !sem.length ? (p.hasta === hoy ? "De lo que la app sabe, no falta nada por pagar esta semana." : "De lo registrado esa semana no falta nada por pagar.") : sem.length ? `Falta por pagar: ${sem.map(x => `${x.concepto[0].toLowerCase()}${x.concepto.slice(1)} ${fmt(Number(x.monto))}`).join("; ")}.` : "";
    if (!l.length) return { sinDatos: !falta, texto: [`No hay ningún pago a la gente registrado ${p.dice}.`, falta].filter(Boolean).join("\n") };
    return { texto: [`${Dice(p)} se le pagaron ${fmt(sumarDinero(l.map(([, m]) => m)))} a la gente:`, ...l.map(([k, m]) => `· ${Alza(CLASES_DE_DINERO[k].nombre)}: ${fmt(m)}`), falta, "Es el dinero que salió esos días, no lo que se trabajó."].filter(Boolean).join("\n") };
  },
};
// SI ALCANZA PARA LO DE LA SEMANA, Y CUÁNTO DINERO SE SABE (src/siAlcanza.js): lo de la pantalla ¿Alcanza?, sin otra cuenta.
C.alcanza = {
  nombre: "Si alcanza el dinero para lo de la semana", pantallas: ["aldia"], irA: "aldia", ejemplo: "¿Alcanza para la raya?",
  nombra: NOMBRA_EL_SALDO, entiende: (n) => !!preguntaSiAlcanza(n),
  responde: ({ frase, data, hoy, porPagarDeLaSemana }) => loDeSiAlcanza(frase, { data, hoy, porPagar: porPagarDeLaSemana?.() || [] }),
};
// EL DINERO QUE ENTRÓ Y EL QUE SALIÓ: el flujo de Finanzas (24 dic: «¿cuánto dinero salió esta semana?» contestaba los kilos de la báscula).
function loQueSeMovioEn(como, { p, entra, sale, data, hoy, falta }) {
  const suyo = como === "en efectivo" ? /efectivo/i : /transfer|spei|dep[oó]sito|tarjeta/i, movs = dineroQueSeMovio(datosDelDinero(data, hoy)).movs.filter(m => m.fecha >= p.desde && m.fecha <= p.hasta), S = (l) => sumarDinero(l.map(m => m.monto)), dos = entra === sale;
  const parte = (lado, dice) => {
    const l = movs.filter(m => m.lado === lado), en = l.filter(m => suyo.test(m.medio || "")), sin = l.filter(m => !m.medio), por = new Map(); for (const m of en) por.set(m.clase, sumarDinero(por.get(m.clase) || 0, m.monto));
    return [en.length ? `${Dice(p)} ${dice} ${fmt(S(en))} ${como}:` : `${Dice(p)} no ${lado === "sale" ? "salió" : "entró"} nada ${como}.`, ...[...por].sort((a, b) => b[1] - a[1]).map(([k, m]) => `· ${Alza(CLASES_DE_DINERO[k]?.nombre || k)}: ${fmt(m)}`), sin.length ? `Otros ${fmt(S(sin))} no dicen con qué se ${lado === "sale" ? "pagaron" : "cobraron"}.` : ""];
  };
  return { texto: [...(entra || dos ? parte("entra", "entraron") : []), ...(sale || dos ? parte("sale", "salieron") : []), falta, "Es el dinero que cambió de mano, como en el flujo de Finanzas; no es la utilidad."].filter(Boolean).join("\n") };
}
C.flujo = {
  nombre: "El dinero que entró y el que salió", pantallas: ["contabilidad"], irA: "contabilidad", ejemplo: "¿Cuánto dinero salió esta semana?",
  nombra: /^flujo\b/,
  entiende: (n) => /\bflujo (de )?(efectivo|dinero|caja)\b/.test(n) || ((m) => !!m && (!m[2] || esPuraFecha(m[2]) || /^(est[ea]|en) \w+$/.test(m[2])))(/\bcuanto (entro|ha entrado|entra)(?: (.+))?$/.exec(n)) || (/\b(dinero|efectivo|por transferencia)\b/.test(n) && /\b(entro|entraron|entrado|entra|salio|salieron|salido|sale|se movio)\b/.test(n)) || (/\bcuanto (se |hemos |han )?(transferimos|transfirio|transfirieron|transferido)\b/.test(n) && !/\b(gente|personal|trabajadores|nominas?|rayas?)\b/.test(n)),
  responde: ({ frase, data, hoy, rol }) => {
    const n = normalP(frase), p = periodoDicho(frase, hoy), f = flujoDe(data, { desde: p.desde, hasta: p.hasta }), entra = /\b(entro|entraron|entrado|entra)\b/.test(n), sale = /\b(salio|salieron|salido|sale|transferimos|transfirio|transfirieron|transferido)\b/.test(n), falta = SIN_BODEGA(data, rol);
    // «¿Cuánto EFECTIVO salió?», «¿cuánto transferimos?»: sólo lo que se movió así. («Flujo de efectivo» es todo el dinero.)
    const como = /\btransfer|\btransfir/.test(n) ? "por transferencia" : /\befectivo\b/.test(n) && !/\bflujo\b/.test(n) ? "en efectivo" : ""; if (como) return loQueSeMovioEn(como, { p, entra, sale, data, hoy, falta });
    const de = (lado) => Object.entries(f.detalle).filter(([k, m]) => f.lados[k] === lado && m > 0).sort((a, b) => b[1] - a[1]).map(([k, m]) => `· ${Alza(CLASES_DE_DINERO[k]?.nombre || k)}: ${fmt(m)}`), dos = entra === sale;
    if (!(dos ? f.ingresos + f.egresos : entra ? f.ingresos : f.egresos)) return { sinDatos: true, texto: `No hay dinero que haya ${dos ? "entrado ni salido" : entra ? "entrado" : "salido"} registrado ${p.dice}.${falta ? ` ${falta}` : ""}` };
    const parte = (lado, dice, monto) => (monto > 0 ? [`${dice} ${fmt(monto)}:`, ...de(lado)] : [`${dice} $0.`]), d = Dice(p);
    return { texto: [...(entra || dos ? parte("ingresos", `${d} entraron`, f.ingresos) : []), ...(sale || dos ? parte("egresos", dos ? "Y salieron" : `${d} salieron`, f.egresos) : []), dos ? (f.neto >= 0 ? `Entró ${fmt(f.neto)} más de lo que salió.` : `Salió ${fmt(-f.neto)} más de lo que entró.`) : "", falta, "Es el dinero que cambió de mano, como en el flujo de Finanzas; no es la utilidad."].filter(Boolean).join("\n") };
  },
};
// LO DE LA BODEGA ES DE LA BODEGA (24 dic). «Ventas de la bodega de noviembre» contestaba lo que ella le tomó al rancho, no lo que vendió; y a «¿cuánto nos debe la
// bodega?», que no había nada por cobrar, teniendo su cuenta en el Punto de venta. Lo vendido sale de la serie de «Mes por mes»; lo que se deben, de `cuentaConElRancho`.
// Lo que vendió la bodega producto por producto; `de`: sólo los que lo dicen en su nombre. Un mes que no trae su detalle no se adivina: se dice cuánto falta. `null`
// si no hay detalle de esas fechas (y si no se dijeron fechas, se busca en lo que va del año).
// «De chile» son todos los chiles, aunque su renglón no lo diga; «de guajillo», los que lo dicen.
function losQueDicen(de, { cultivos, evs, con }) {
  const busca = normalP(de).split(" ")[0].replace(/(es|s)$/, ""), familias = new Set((cultivos?.length ? cultivos : [de]).map(cultivoDeRaya).filter(Boolean)), familia = familiasDeProductos([...con.map(x => x.producto), ...catalogoDeBodega(evs).map(x => x.enTicket || x.nombre)]);
  return con.filter(x => (familias.size ? familias.has(familia(x.producto)) : normalP(x.producto).replace(/#/g, " ").split(/\s+/).some(w => w.startsWith(busca))));
}
// El dinero con SUS kilos: los que un libro trae sin importe van aparte (25 dic: juntos, el kilo parecía más barato de lo que fue).
const kilosDe = (k) => `${fmtN(Math.round(k))} kg`;
function pesosYKilos(l) {
  const pesos = sumarDinero(l.map(x => x.importe || 0)), sin = l.reduce((t, x) => t + (x.kilosSinImporte || 0), 0), kg = l.reduce((t, x) => t + (x.kilos || 0), 0) - sin;
  return { pesos, sin, kg, dice: pesos > 0 ? `${fmt(pesos)}${kg > 0.5 ? ` (${kilosDe(kg)})` : ""}` : kilosDe(kg + sin) };
}
const deLaBodega = (data) => (data.eventos || []).filter(e => typeof e?.tipo === "string" && e.tipo.startsWith("bod_"));
// Preguntando por un producto sin decir de dónde: lo que de eso vendió la bodega, junto a lo del rancho (25 dic: «¿cuánto ajo se vendió?» contestaba que nada, con la
// bodega vendiéndolo). Sólo a quien la puede ver. Si no trae su detalle por producto, se dice.
function tambienEnLaBodega(h, { data, p: q, hoy, rolPuede }) {
  // «Chile guajillo» es el guajillo; «chile al Sr Fulano», de un cliente del rancho: ahí la bodega no tiene que ver.
  const cultivos = h.cultivos?.length && !h.otra ? h.cultivos : null, de = cultivos ? juntar(cultivos).toLowerCase() : h.otra || ""; if (!de || h.parcela || h.ciclos || !(rolPuede("caja-bodega") || rolPuede("pos"))) return "";
  const evs = deLaBodega(data), p = q.deFabrica ? elAnio(hoy) : q, x = evs.length ? historiaDeLaBodega(evs, { desde: p.desde, hasta: p.hasta, hoy }) : null, cuando = p.dice.replace(/,$/, ""); if (!(x?.total.ventas > 0)) return "";
  const con = (x.productos || []).filter(y => y.importe > 0 || y.kilos > 0), l = con.length ? losQueDicen(de, { cultivos, evs, con }) : [], k = pesosYKilos(l);
  if (k.pesos > 0) return `La bodega vendió ${fmt(k.pesos)} de ${de}${k.kg > 0.5 || k.sin > 0.5 ? ` (${[k.kg > 0.5 ? kilosDe(k.kg) : "", k.sin > 0.5 ? `${k.kg > 0.5 ? "y " : ""}${kilosDe(k.sin)}${k.kg > 0.5 ? " más" : ""} que sus libros traen sin importe` : ""].filter(Boolean).join(", ")})` : ""} ${cuando}: es de sus libros.`;
  if (l.length) return `La bodega vendió ${k.dice} de ${de} ${cuando}: sus libros no dicen en cuánto.`;
  return con.length || !cultivos ? "" : `La bodega vendió ${fmt(x.total.ventas)} de todos sus productos ${cuando}: cuánto fue de ${de} no viene por separado.`;
}
function delProducto(de, { cultivos, evs, p, hoy, h, v }) {
  const todos = (h.productos || []).filter(x => x.importe > 0 || x.kilos > 0); if (!todos.length) { if (!p.deFabrica) return null; const a = elAnio(hoy), x = historiaDeLaBodega(evs, { desde: a.desde, hasta: a.hasta, hoy }); return (x.productos || []).some(y => y.importe > 0 || y.kilos > 0) ? delProducto(de, { cultivos, evs, p: a, hoy, h: x, v: x.total.ventas }) : null; }
  const con = todos.filter(x => x.importe > 0), S = (l) => pesosYKilos(l).pesos, una = (x) => `· ${x.producto}: ${pesosYKilos([x]).dice}`, faltan = sumarDinero(v, -S(con)), sin = faltan > Math.max(1, v * 0.01) ? `De ${fmt(faltan)} de lo vendido no hay detalle por producto.` : "", mudos = (l) => { const k = pesosYKilos(l).sin; return k > 0.5 ? `Aparte vendió ${kilosDe(k)} que sus libros traen sin importe.` : ""; };
  // Un año o un mes de puros libros sin importe: por kilos.
  if (!de && !con.length) { const l = [...todos].sort((a, b) => b.kilos - a.kilos); return { texto: [`${Dice(p)}, lo que vendió la bodega, de más a menos kilos:`.replace(",,", ","), ...l.slice(0, 8).map(una), l.length > 8 ? `· Otros ${l.length - 8}: ${pesosYKilos(l.slice(8)).dice}` : "", `En total, ${fmt(v)}: sus libros no dicen cuánto fue de cada producto.`].filter(Boolean).join("\n") }; }
  if (!de) return { texto: [`${Dice(p)}, lo que vendió la bodega, de más a menos:`.replace(",,", ","), ...con.slice(0, 8).map(una), con.length > 8 ? `· Otros ${con.length - 8}: ${fmt(S(con.slice(8)))}` : "", `En total, ${fmt(v)}.`, mudos(todos), sin].filter(Boolean).join("\n") };
  const suyos = losQueDicen(de, { cultivos, evs, con: todos }), k = pesosYKilos(suyos), conPrecio = suyos.filter(x => x.importe > 0);
  if (suyos.length && !(k.pesos > 0)) return { texto: `${Dice(p)} la bodega vendió ${k.dice} de ${de}: sus libros no dicen en cuánto.\nDe todos sus productos vendió ${fmt(v)}.` };
  if (!suyos.length) return { sinDatos: true, texto: [`${Dice(p)} la bodega no vendió nada que diga «${de}». De todos sus productos vendió ${fmt(v)}.`, sin].filter(Boolean).join("\n") };
  return { texto: [`${Dice(p)} la bodega vendió ${fmt(k.pesos)} de ${de}${k.kg > 0.5 ? ` (${kilosDe(k.kg)})` : ""}:`, ...conPrecio.slice(0, 8).map(una), conPrecio.length > 8 ? `· Otros ${conPrecio.length - 8}: ${fmt(S(conPrecio.slice(8)))}` : "", mudos(suyos), `De todos sus productos vendió ${fmt(v)}.`, sin].filter(Boolean).join("\n") };
}
// «¿Cuánto nos ha dado la bodega?», «¿cuánto le hemos prestado?»: el dinero entre ella y el rancho, el mismo del flujo (25 dic: contestaba los kilos de la báscula
// y lo prestado al personal). «¿Cuánto AJO le hemos mandado?» es producto, no dinero.
const DINERO_CON_LA_BODEGA = /\bcuanto (?:dinero |efectivo |lana )?(?:le |les |nos |me |se le )?(?:ha |han |hemos |he )?(?:dio|da|dan|dado|dimos|entreg\w+|mando|mandado|mandamos|deposit\w+|abon\w+|prest\w+|puesto|pusimos|paso|pasado|transf\w+)\b(?!.*\bclientes?\b).*\bbodega\b/;
function entreLaBodegaYElRancho(q, { n, data, hoy }) {
  const b = data.conLaBodega || {}, p = q.deFabrica ? periodoDicho("este año", hoy) : q, de = (l) => (l || []).filter(x => x.fecha >= p.desde && x.fecha <= p.hasta), S = (l) => fmt(sumarDinero(l.map(x => Number(x.monto) || 0))), dias = (l) => cuantos(new Set(l.map(x => x.fecha)).size, "día", "días");
  const entrego = de(b.entrego), puso = de(b.presto), aElla = /\ba la bodega\b/.test(n), l = aElla ? puso : entrego, otra = aElla ? entrego : puso, viejo = b.antes?.hasta && p.desde <= b.antes.hasta ? Number(aElla ? b.antes.presto : b.antes.entrego) || 0 : 0;
  const antes = viejo > 0 ? `${Alza(periodoCorto(b.antes.desde, b.antes.hasta))} ${aElla ? "le había puesto" : "había entregado"} ${fmt(viejo)}: no está en el flujo, que empieza cuando la app tiene la nómina del rancho.` : "";
  if (!l.length) return { sinDatos: !antes, irA: "contabilidad", texto: [`${Dice(p)} no hay nada registrado que ${aElla ? "el rancho le haya puesto a la bodega" : "la bodega le haya entregado al rancho"}.`, antes].filter(Boolean).join("\n") };
  return { irA: "contabilidad", texto: [`${Dice(p)} ${aElla ? "el rancho le puso a la bodega" : "la bodega le entregó al rancho"} ${S(l)} en ${dias(l)}.`, otra.length ? (aElla ? `Ella le entregó ${S(otra)}.` : `El rancho le puso a ella ${S(otra)}.`) : "", antes].filter(Boolean).join("\n") };
}
// UN CLIENTE O UN PROVEEDOR DE LA BODEGA, por su nombre: lo que él le debe y lo que ella le debe (25 dic: «a nombre de «Fulano» no hay nada registrado»). Si dos se llaman parecido, los dos.
function conLaBodegaDe(frase, { data, hoy, rolPuede }) {
  const evs = rolPuede("caja-bodega") || rolPuede("pos") ? deLaBodega(data) : []; if (!evs.length) return null;
  const deben = cuentasPorCobrar(evs, hoy), debe = saldosDeProveedores(evs, hoy).filter(x => x.debe > 0), son = new Set(losQueSeLlaman(frase.replace(/\bbodega\b/giu, " "), [...deben.map(x => x.cliente), ...debe.map(x => x.proveedor)])); if (!son.size || son.size > 4) return null;
  const l = [...deben.filter(x => son.has(x.cliente)).map(x => `${x.cliente} le debe a la bodega ${fmt(x.debe)}${x.notas.length > 1 ? ` en ${x.notas.length} notas` : ""}.`), ...debe.filter(x => son.has(x.proveedor)).map(x => `La bodega le debe a ${x.proveedor} ${fmt(x.debe)}.`)];
  return { irA: "caja-bodega", texto: `${l.join("\n")} Va en la cuenta de la bodega.` };
}
// Lo que le compró a uno solo y lo que le pagó, de sus libros (por proveedor sólo vienen los meses completos).
function leComproA(evs, p, frase, hoy) {
  const de = (x) => { const h = historiaDeLaBodega(evs, { desde: x.desde, hasta: x.hasta, hoy }), l = h.proveedores, c = h.completos, quien = aQuien(frase, l.map(y => y.proveedor)), desde = `${c[0]}-01`, hasta = c.length ? finDeMes(c.at(-1)) : ""; return { quien, suyo: l.find(y => y.proveedor === quien), completo: c.length > 0 && x.hasta === hasta, cuando: c.length ? Alza(periodoCorto(desde, hasta)) : "" }; };
  const saldos = saldosDeProveedores(evs, hoy), conSaldo1 = saldos.find(y => y.proveedor === aQuien(frase, saldos.map(z => z.proveedor))), en = de(p), anio = en.cuando ? en : de(elAnio(hoy)), quien = en.quien || anio.quien || conSaldo1?.proveedor; if (!quien) return null;
  const linea = (y) => (y ? `le compró a ${quien} ${fmt(y.compras || 0)}${y.pagos > 0 ? ` y le pagó ${fmt(y.pagos)}` : ""}` : `no le compró nada a ${quien}`), debe = conSaldo1?.debe || 0;
  return { sinDatos: !anio.suyo, irA: "caja-bodega", texto: [en.cuando ? `${en.completo ? Dice(p) : en.cuando} la bodega ${linea(en.suyo)}.` : `${Dice(p)} el mes no está completo en sus libros.${anio.cuando ? ` ${anio.cuando} ${linea(anio.suyo)}.` : ""}`, debe > 0.004 ? `Le debe ${fmt(debe)}.` : ""].filter(Boolean).join("\n") };
}
// CÓMO SE COBRÓ lo que vendió la bodega: de contado, a crédito, en efectivo o por transferencia. No son nombres de productos (25 dic: «no vendió nada que diga «crédito»»).
const COMO_SE_COBRO = /\b(?:a credito|fiad[oa]s?|fio|fiaron|de contado|(?:en |por )?(?:efectivo|transferencias?))\b/, LE_PAGO_LA_BODEGA = /\b(?:pagado|pago|pagaron|abonado|abono) la bodega a \w/;
function comoSeCobro(evs, p, hoy) {
  const h = historiaDeLaBodega(evs, { desde: p.desde, hasta: p.hasta, hoy }), t = h.total; if (!(t.ventas > 0) || [t.creditos, t.efectivo, t.transferencia].every(x => x == null)) return null;
  // Lo que falta para sumar lo vendido: días sin decir cómo se cobraron, o en que el programa y el libro no dicen lo mismo de lo vendido.
  const k = noSuma(h), s = sumarDinero(t.sinCobro?.monto || 0, Math.max(0, k.dif), Math.max(0, k.otro)), deMas = -Math.min(0, k.otro) - Math.min(0, k.dif), recibio = [t.efectivo > 0 ? `${fmt(t.efectivo)} en efectivo` : "", t.transferencia > 0 ? `${fmt(t.transferencia)} por transferencia` : ""].filter(Boolean);
  return { irA: "caja-bodega", texto: [`${Dice(p)} la bodega vendió ${fmt(t.ventas)}: ${juntar([t.contado > 0 ? `de contado ${fmt(t.contado)}` : "", t.creditos > 0 ? `a crédito ${fmt(t.creditos)}` : "", s > 0 ? `${fmt(s)} sin decir cómo se cobraron` : ""].filter(Boolean))}.`, deMas > 1 ? `Son ${fmt(deMas)} más que lo vendido: así está en sus libros.` : "", recibio.length ? `Recibió ${juntar(recibio)}, de contado y de lo que le abonaron.` : ""].filter(Boolean).join("\n") };
}
// LA BODEGA CONTRA EL AÑO PASADO (25 dic: contestaba sólo lo del año pasado): los mismos días de los dos.
const CONTRA_ANTES = /\b(?:contra|con|que|o|y|vs) (?:el |lo del? )?(?:ano )?(?:pasado|anterior)\b/;
function bodegaContraAntes(evs, n, hoy) {
  const q = periodoDicho(n.replace(CONTRA_ANTES, " ").replace(/\s+/g, " "), hoy), p = q.deFabrica ? elAnio(hoy) : q, antes = unAnioAntes(p), S = (x) => historiaDeLaBodega(evs, { desde: x.desde, hasta: x.hasta, hoy }).total.ventas || 0, v = S(p), w = S(antes), dif = sumarDinero(v, -w), anio = antes.desde.slice(0, 4);
  if (!(v > 0) && !(w > 0)) return null;
  return { irA: "caja-bodega", texto: `${Dice(p)} la bodega vendió ${fmt(v)}.\n${w > 0 ? `En los mismos días de ${anio}, ${fmt(w)}: este año lleva ${dif === 0 ? "lo mismo" : `${fmt(Math.abs(dif))} ${dif > 0 ? "más" : "menos"} (${Math.round(Math.abs(dif) / w * 100)}%)`}.` : `De los mismos días de ${anio} no hay nada registrado.`}` };
}
// «¿Cuánto GASTÓ la bodega?» es lo de sus libros; «¿cuánto se ha gastado EN la bodega?», lo que el rancho trabajó ahí (25 dic: las dos contestaban lo segundo).
const CUENTAS_DE_LA_BODEGA = /\b(?:gasto|gastado|gastos|compro|comprado|compras|gano|ganado|ganancias?|utilidad(?:es)?|sueldos|perdio)\b(?: \w+){0,2} ?(?:de |la de )?\bla bodega\b/, EN_LA_BODEGA = /\b(?:en|para|a) la bodega\b/, SUS_SUELDOS = /\b(sueldos|lonches?)\b.*\bbodega\b|\bbodega\b.*\b(sueldos|lonches?)\b/;
const SUS_PROVEEDORES = /\bbodega\b.*\bproveedor(?:es)?\b|\bproveedor(?:es)?\b.*\bbodega\b|\ba quien(?:es)? (?:les? )?debe la bodega\b|\bcuanto debe la bodega$/;
function deSusLibros(evs, p, n, hoy, frase = "") {
  const t = historiaDeLaBodega(evs, { desde: p.desde, hasta: p.hasta, hoy }).total, partes = [["gastos", t.gastos], ["sueldos", t.sueldos], ["lonches", t.lonches]].filter(([, m]) => m > 0), gasto = sumarDinero(partes.map(([, m]) => m)), compro = Number(t.compras) || 0, d = Dice(p);
  const que = SUS_SUELDOS.exec(n)?.slice(1).find(Boolean); if (que) { const m = /^s/.test(que) ? t.sueldos : t.lonches, cual = /^s/.test(que) ? "sueldos" : "lonches"; return m > 0 ? { irA: "caja-bodega", texto: `${d} la bodega pagó ${fmt(m)} de ${cual}.` } : { sinDatos: true, irA: "caja-bodega", texto: `${d} no hay nada registrado de ${cual} de la bodega.` }; }
  const gano = /\b(gan|utilidad|perdio)/.test(n), compra = /\bcompr/.test(n), suyo = compra ? leComproA(evs, p, frase, hoy) : null; if (suyo) return suyo;
  const hay = gano ? t.ventas > 0 || gasto > 0 || compro > 0 : compra ? compro > 0 : gasto > 0;
  if (!hay) return { sinDatos: true, irA: "caja-bodega", texto: `${d} no hay nada registrado de lo que ${gano ? "vendió, compró ni gastó" : compra ? "compró" : "gastó"} la bodega.` };
  if (gano) return { irA: "caja-bodega", texto: `${d} la bodega vendió ${fmt(t.ventas || 0)}, compró ${fmt(compro)} de mercancía y gastó ${fmt(gasto)}.\nCuánto ganó no se sabe: sus libros no dicen lo que costó cada cosa que vendió.` };
  if (compra) return { irA: "caja-bodega", texto: `${d} la bodega compró ${fmt(compro)} de mercancía.` };
  return { irA: "caja-bodega", texto: [`${d} la bodega gastó ${fmt(gasto)}${partes.length > 1 ? `: ${juntar(partes.map(([k, m]) => `${k} ${fmt(m)}`))}` : ""}.`, compro > 0 ? `Aparte compró ${fmt(compro)} de mercancía: no es gasto, es lo que vende.` : ""].filter(Boolean).join("\n") };
}
function aSusProveedores(evs, hoy) {
  const l = saldosDeProveedores(evs, hoy).filter(x => x.debe > 0); if (!l.length) return { sinDatos: true, irA: "caja-bodega", texto: "La bodega no le debe nada a ningún proveedor, de lo registrado." };
  return { irA: "caja-bodega", texto: [`La bodega les debe ${fmt(sumarDinero(l.map(x => x.debe)))} a ${cuantos(l.length, "proveedor", "proveedores")}:`, ...l.slice(0, 6).map(x => `· ${x.proveedor}: ${fmt(x.debe)}`), l.length > 6 ? `· Y ${l.length - 6} más` : ""].filter(Boolean).join("\n") };
}
// LO QUE LA BODEGA LE TOMÓ AL RANCHO: lo que el rancho le vendió es el mismo hecho (25 dic: empezaba con todo lo que ella vendió, y «¿cuánto NOS compró?» daba lo que
// ella les compró a sus proveedores).
const LE_TOMO = /\b(?:vendimos|vendido|vendemos|mandamos|mandado)\b.*\ba la bodega\b|\bnos (?:ha |han )?(?:compr|tom)(?:o|ado|aron)\b.*\bbodega\b|\bbodega\b.*\bnos (?:ha )?(?:compr|tom)(?:o|ado)\b|\b(?:tomo|tomado)\b.*\bla bodega\b/;
function loQueLeTomo(q, { frase, data, hoy }) {
  const x = deQueHabla(frase, data), deQue = x.cultivos?.length ? juntar(x.cultivos).toLowerCase() : /\bcuant[oa]s? (?!(?:nos|les?|se|hemos|han?|dinero|producto|mercancia|todo|mas|kilos?|kg|toneladas?|cajas?|tomo|compro)\b)([a-z]{3,}) /.exec(normalP(frase))?.[1] || "", kilos = /\b(kilos?|kg|toneladas?|cajas?)\b/.test(normalP(frase)), todo = (data.conLaBodega?.vendido || []).filter(x => x.fecha <= hoy), de = (p) => todo.filter(x => x.fecha >= p.desde && x.fecha <= p.hasta), S = (l) => sumarDinero(l.map(x => Number(x.monto) || 0)), l = de(q), a = elAnio(hoy), anio = S(de(a)), u = todo.map(x => x.fecha).sort().at(-1);
  if (!l.length) return { sinDatos: true, irA: "caja-bodega", texto: `${Dice(q)} la bodega no le tomó nada al rancho, de lo registrado.${u ? ` Lo último fue el ${fechaDicha(u)}.` : ""}` };
  return { irA: "caja-bodega", texto: `${Dice(q)} la bodega le tomó al rancho ${fmt(S(l))} de producto, en ${cuantos(new Set(l.map(x => x.fecha)).size, "día", "días")}.${q.deFabrica && Math.abs(anio - S(l)) > 0.004 ? ` ${Dice(a).replace(/,$/, "")}, ${fmt(anio)}.` : ""}\nEs lo que ella anota en su cuenta con el rancho: ${deQue ? `cuánto fue de ${deQue} no lo dice` : `no dice ${kilos ? "cuántos kilos ni " : ""}de qué cultivo`}.` };
}
C.bodega = {
  nombre: "Lo que vendió la bodega y lo que se deben ella y el rancho", pantallas: ["caja-bodega", "pos"], ejemplo: "¿Cuánto vendió la bodega este mes?",
  nombra: /^(ventas?|ingresos) (totales )?(de|en) (la )?bodega\b|^(gastos?|compras?|sueldos|utilidad(es)?|ganancias?) (totales )?(de|que hizo) (la )?bodega\b|^cuentas? (de|con|entre) (la )?bodega\b/,
  entiende: (n) => DINERO_CON_LA_BODEGA.test(n) || LE_TOMO.test(n) || (CUENTAS_DE_LA_BODEGA.test(n) && !EN_LA_BODEGA.test(n)) || SUS_PROVEEDORES.test(n) || SUS_SUELDOS.test(n) || LE_PAGO_LA_BODEGA.test(n) || (/\bbodega\b/.test(n) && COMO_SE_COBRO.test(n) && /\b(vend\w*|ventas?|entr[oa]\w*|recib\w*|cobr\w*|fio|fiaron|fiado)\b/.test(n)) || /\bcompar\w*\b.*\bbodega\b/.test(n) || (/\bbodega\b/.test(n) && /\b(vend\w*|ventas?|debe\w*|debo|deudas?|por cobrar)\b/.test(n) && !/\b(gast|cost)/.test(n)) || (/\b(debe|deben|debemos|debo) (\w+ )?al rancho\b/.test(n) && !/\bquien(es)?\b/.test(n)) || /\bcomo (le )?(va|vamos|van|anda|fue)\b.*\bbodega\b/.test(n),
  responde: ({ frase, data, hoy, rol, rolPuede }) => {
    const n = normalP(frase), evs = deLaBodega(data); if (!evs.length && faltaLaBodega(data, rol)) return { sinDatos: true, texto: DICE_SIN_LA_BODEGA };
    if (DINERO_CON_LA_BODEGA.test(n)) return entreLaBodegaYElRancho(periodoDicho(frase, hoy), { n, data, hoy });
    if (LE_TOMO.test(n)) return loQueLeTomo(periodoDicho(frase, hoy), { frase, data, hoy });
    const suyo = /\b(debe\w*|debo)\b/.test(n) ? conLaBodegaDe(frase, { data, hoy, rolPuede }) : null; if (suyo) return suyo;
    if (SUS_PROVEEDORES.test(n)) return aSusProveedores(evs, hoy);
    if (LE_PAGO_LA_BODEGA.test(n)) { const x = leComproA(evs, periodoDicho(frase, hoy), frase, hoy); if (x) return x; }
    const cobro = COMO_SE_COBRO.test(n) && !/\b(debe\w*|debo)\b/.test(n) ? comoSeCobro(evs, periodoDicho(frase, hoy), hoy) : null; if (cobro) return cobro;
    if ((CUENTAS_DE_LA_BODEGA.test(n) && !EN_LA_BODEGA.test(n)) || SUS_SUELDOS.test(n)) return deSusLibros(evs, periodoDicho(frase, hoy), n, hoy, frase);
    const contra = CONTRA_ANTES.test(n) ? bodegaContraAntes(evs, n, hoy) : null; if (contra) return contra;
    // Lo que le deben sus clientes: las notas a crédito del Punto de venta (25 dic: contestaba lo prestado al personal).
    if (/\bpor cobrar\b|\bdeben? (\w+ )?a la bodega\b/.test(n) && !/\b(rancho|vend\w*|ventas?)\b/.test(n)) {
      const l = cuentasPorCobrar(evs, hoy); if (!l.length) return { sinDatos: true, irA: "pos", texto: "A la bodega no le debe nadie, de lo registrado." };
      return { irA: "pos", texto: [`A la bodega le deben ${fmt(sumarDinero(l.map(c => c.debe)))} en ${cuantos(l.length, "cliente", "clientes")}:`, ...l.slice(0, 6).map(c => `· ${c.cliente}: ${fmt(c.debe)}`), l.length > 6 ? `· Y ${l.length - 6} más` : ""].filter(Boolean).join("\n") };
    }
    if (/\b(debe\w*|debo|deudas?|cuentas?)\b/.test(n) && !/\bvend|\bventas?\b/.test(n)) {
      const k = cuentaConElRancho(evs), inicio = k.movimientos.find(m => m.clase === "inicial"), otros = k.movimientos.length - (inicio ? 1 : 0); if (!k.movimientos.length && !evs.some(e => e.tipo === T_SALDO_RANCHO)) return { sinDatos: true, irA: "pos", texto: "No hay nada registrado en la cuenta de la bodega con el rancho." };
      const suya = !/\b(debemos|debo|debe el rancho) (\w+ )?a la bodega\b/.test(n);
      return { irA: "pos", texto: [k.saldo > 0.004 ? `La bodega le debe al rancho ${fmt(k.saldo)}.` : k.saldo < -0.004 ? `${suya ? "La bodega no le debe nada al rancho: es al revés, el rancho" : "El rancho"} tiene ${fmt(-k.saldo)} que son de la bodega.` : "Están a mano la bodega y el rancho.",
        inicio ? `${inicio.dice}: ${fmt(Math.abs(inicio.monto))}${otros ? `; desde entonces, ${cuantos(otros, "movimiento", "movimientos")}` : ". Desde entonces no hay otro movimiento"}.` : "", k.porCobrarDelRancho > 0.004 ? `Además hay ${fmt(k.porCobrarDelRancho)} de producto del rancho vendido a crédito que todavía no se cobra.` : ""].filter(Boolean).join("\n") };
    }
    const p = periodoDicho(frase, hoy), h = historiaDeLaBodega(evs, { desde: p.desde, hasta: p.hasta, hoy }), v = h.total.ventas;
    // De un producto («de ajo»): la cuenta es de todo lo que vendió. Se dice, en vez de darla como si fuera la de ése (25 dic).
    const x = deQueHabla(frase, data), de = x.cultivos?.length ? juntar(x.cultivos).toLowerCase() : x.otra && !/\bbodega\b/.test(normalP(x.otra)) ? x.otra : /\bcuant[oa]s? (?!(?:nos|les|hoy|ayer|dinero|todo|mas)\b)([a-z]{3,}) (?:se )?(?:ha |hemos |han )?vend/.exec(n)?.[1] || "";
    // Por producto: «¿qué se vendió más?» o lo de uno solo, con el detalle de los meses que lo traen.
    const masVendido = /\b(que|cual|cuales) .*\b(mas|mejor)\b|\bmas (se )?vend|\bproductos?\b/.test(n); if (masVendido || de) { const y = delProducto(masVendido ? "" : de, { cultivos: x.cultivos, evs, p, hoy, h, v }); if (y) return y; }
    if (!(v > 0)) { const u = ventasPorDia(evs, {}).filter(x => x.ventas > 0 && x.fecha <= hoy).map(x => x.fecha).sort().at(-1); return { sinDatos: true, texto: `No hay ventas de la bodega registradas ${p.dice}.${u ? ` Lo último que hay es del ${fechaDicha(u)}.` : ""}` }; }
    const q = h.deQuien, dicho = sumarDinero(q.rancho || 0, q.terceros || 0, q.sinDecir || 0), tomo = sumarDinero((data.conLaBodega?.vendido || []).filter(x => x.fecha >= p.desde && x.fecha <= p.hasta).map(x => x.monto));
    return { texto: [`${Dice(p)} la bodega vendió ${fmt(v)}${h.total.dias ? ` en ${cuantos(h.total.dias, "día", "días")}` : ""}${de ? ", de todos sus productos" : ""}.`, de ? `Cuánto fue de ${de} se ve por producto en el reporte de la bodega.` : "", q.rancho > 0 && Math.abs(dicho - v) < 1 ? `· De eso, producto del rancho: ${fmt(q.rancho)}` : "", tomo > 0 ? `· En esas fechas le tomó al rancho: ${fmt(tomo)}` : "", "A las ventas del rancho sólo entra lo que la bodega le toma."].filter(Boolean).join("\n") };
  },
};
// «¿A cuánto se vendió el chile?»: el precio por kilo de cada clase, de lo que salió por báscula con su precio (25 dic: contestaba el total vendido).
function aCuantoSeVendio(h, { p, data }) {
  const delCiclo = h.ciclos ? salidasDelCiclo(data, h.ciclos) : null, suyas = salidasDe(data.eventos || []).filter(x => (!delCiclo || delCiclo.has(x.id)) && x.fecha >= p.desde && x.fecha <= p.hasta && (!h.parcela || x.parcelaId === h.parcela.id) && (!h.cultivos || h.cultivos.includes(nombreDelCultivo(x.cultivo)))), clase = h.otra ? normalP(h.otra).slice(0, 5) : "", de = [h.cultivos ? juntar(h.cultivos) : "", h.otra && !suyas.some(x => x.categorias.some(c => normalP(c.categoria).startsWith(clase))) ? `«${h.otra}»` : ""].filter(Boolean).join(" y ");
  const filas = estadisticaPorCategoria(suyas).filas.filter(f => f.precioPromedio > 0 && (!clase || normalP(f.categoria).startsWith(clase))), precios = (k) => new Set(suyas.flatMap(x => x.categorias.filter(c => c.categoria === k && c.precioKg > 0).map(c => c.precioKg))).size;
  if (!filas.length) return { sinDatos: true, irA: "salidas", texto: `No hay ninguna venta por báscula${de ? ` de ${de}` : ""}${h.parcela ? ` en ${h.parcela.nombre}` : ""} con su precio por kilo ${p.dice}.` };
  return { irA: "salidas", texto: [`${de || "Lo vendido"}${h.parcela ? ` de ${h.parcela.nombre}` : ""}, por báscula, ${p.dice}:`, ...filas.map(f => `· ${f.categoria}: ${fmt(f.precioPromedio)} el kilo${precios(f.categoria) > 1 ? " en promedio" : ""} (${fmtN(f.kg - f.kgSinPrecio)} kg${f.kgSinPrecio > 0 ? `, y ${fmtN(f.kgSinPrecio)} kg sin precio` : ""})`)].join("\n") };
}
// «¿Cuánto nos ha comprado Fulano?» es «¿cuánto le hemos vendido a Fulano?».
const queLeVendimos = (frase) => frase.replace(/\bnos (?:han? )?compr(?:ó|o|ado|aron) (?:el |la )?(?=(?:sra?|señora?|ing|lic|dr)\b)/i, "le hemos vendido al ").replace(/\b[Nn]os (?:han? )?compr(?:ó|o|ado|aron) (?=(?:don |doña )?\p{Lu})/u, "le hemos vendido a ");
const SIN_BODEGA = (data, rol) => (faltaLaBodega(data, rol) ? DICE_SIN_LA_BODEGA : "");
C.venta = {
  nombre: "Lo vendido en un mes, un año o una semana", pantallas: ["contabilidad", "reportes"], irA: "contabilidad", ejemplo: "¿Cuánto vendimos este mes?",
  nombra: /^(ventas|ingresos)\b/,
  entiende: (n) => /\b(vendi(mos|eron|o|do)?|vendemos|ventas?|ingresos?)\b|\bnos (ha |han )?compr(o|aron|ado)\b/.test(n) && !/\b(gast|cost)/.test(n),
  responde: ({ frase: dicha, data, hoy, rol, rolPuede }) => {
    const frase = queLeVendimos(dicha), h = deQueHabla(frase, data, hoy), p = cuando(h, frase, hoy), falta = SIN_BODEGA(data, rol); if (h.varias) return CUAL(h);
    if (CUANDO.test(normalP(frase))) { const u = loUltimoVendido(h, { hoy, data }); return u.fecha ? { texto: [`Lo último vendido${u.de} es del ${fechaEnPalabras(u.fecha, hoy)} (${hace(u.fecha, hoy)}): ${fmt(u.monto)}${u.que.length ? `, ${juntar(u.que.slice(0, 3))}` : ""}.`, falta].filter(Boolean).join("\n") } : { sinDatos: true, texto: [`No hay ninguna venta registrada${u.de}.`, falta].filter(Boolean).join("\n") }; }
    const alguien = quienDicho(frase, data); if (alguien) return { sinDatos: true, texto: `Lo registrado no dice quién hizo cada venta: de «${alguien}» no lo sé.` };
    if (/\ba (cuanto|como)\b|\bprecios?\b/.test(normalP(frase))) return aCuantoSeVendio(h, { p: p.deFabrica ? elAnio(hoy) : p, data });
    const conQuien = pideAQuien(frase); if (!deTodo(h)) { const x = vendidoEn(h, { q: p, hoy, data, conQuien }), enBodega = tambienEnLaBodega(h, { data, p, hoy, rolPuede }); return { ...x, ...(enBodega ? { sinDatos: false } : {}), texto: [x.texto, enBodega, falta].filter(Boolean).join("\n") }; }
    const r = resultadoDe(data, { desde: p.desde, hasta: p.hasta });
    if (!(r.ingresos > 0)) return { sinDatos: true, texto: `No hay ninguna venta registrada ${p.dice}.${falta ? ` ${falta}` : ""}` };
    const de = r.lineasIngreso.length > 1 || r.lineasIngreso[0]?.clave !== "captura" ? r.lineasIngreso.map(l => `· ${l.nombre}: ${fmt(l.monto)}`) : [];
    return { texto: [`${Dice(p)} ${p.hasta < hoy ? "fueron" : "van"} ${fmt(r.ingresos)} de ventas e ingresos${de.length ? ":" : "."}`, ...de, conQuien ? aQuienSeVendio(data, {}, p) : "", falta, "Es lo vendido, se haya cobrado o no."].filter(Boolean).join("\n") };
  },
};
const DEJO_MAS = /\b(que|cual|cuales) (?:(?:es|fue|son|fueron) )?(?:(?:el|los) )?(cultivos?|ciclos?|cosechas?)\b.*\b(dej[oa]|dejan|dejaron|dejado|gan[oa]|ganamos|rentables?)\b/;
C.resultado = {
  nombre: "Cómo vamos: lo vendido contra lo que costó", pantallas: ["contabilidad", "reportes"], irA: "contabilidad", ejemplo: "¿Cómo vamos este año?",
  nombra: /^(utilidad(es)?|ganancias?|perdidas|resultados?)\b/,
  entiende: (n) => DEJO_MAS.test(n) || /\bgan(amos|ancias?)\b|(?<!\b(?:de|del|el|un|nuestro) )\bganado\b(?! (?:hay|tenemos))|\butilidad(es)?\b|\bperdi(mos|das?|do)\b|\bresultado (del|de este|de la|de esta) (ano|mes|semana|rancho)\b|\bcomo (vamos|va el rancho)( (este|esta|el|en el|en este|en esta|en lo que va del|de) (ano|mes|semana|dinero|ciclo|temporada)\b.*)?$|\bcompar\w*\b.*\b(ciclos?|temporadas?)\b|\bcomo (vamos|va|van|nos fue|salimos) (con|en) \w|\bcomo van? (?!((el|los) )?dias?\b|todo\b|hoy\b|(la|las) cosas?\b|el rancho\b)\w|\bcuanto (nos |me |les )?(ha |han )?(dejo|dejado|deja|dejan|dejaron)\b/.test(n) || ((m) => !!m && esPuraFecha(m[1]))(/\bcomo (?:vamos|va el rancho|nos fue|salimos) (.+)$/.exec(n)),
  responde: ({ frase, data, hoy, rol, costoDe }) => {
    const h = deQueHabla(frase, data, hoy); if (h.varias) return CUAL(h);
    if (DEJO_MAS.test(normalP(frase)) && !h.parcela && !h.cultivos && !h.ciclos) { const x = loQueDejoCada({ hoy, data }), sin = SIN_BODEGA(data, rol); return { ...x, texto: [x.texto, sin].filter(Boolean).join("\n") }; }
    if (h.parcela || h.cultivos || h.ciclos) { const x = comoVa(h, { q: cuando(h, frase, hoy), hoy, data, costoDe, porHa: /\bpor (hectarea|ha)\b/.test(normalP(frase)) }), sin = SIN_BODEGA(data, rol); return { ...x, texto: [x.texto, sin].filter(Boolean).join("\n") }; }
    if (h.otra) return { sinDatos: true, texto: `Lo de «${h.otra}» no lo sé separar. Sí sé decir cómo va el rancho, un cultivo o una parcela: «¿Cómo vamos con el chile?», «¿Cómo vamos este año?».` };
    const q = periodoDicho(frase, hoy), ps = !q.deFabrica ? [q] : [periodoDicho("este año", hoy), ...(vaEmpezando(hoy) ? [periodoDicho("el año pasado", hoy)] : [])], falta = SIN_BODEGA(data, rol);
    const una = (p) => { const r = resultadoDe(data, { desde: p.desde, hasta: p.hasta }); return !r.ingresos && !r.egresos ? null : [`${Dice(p).replace(/,$/, "")}:`, `· Se vendió ${fmt(r.ingresos)}`, `· Costó ${fmt(r.egresos)}`, r.utilidad >= 0 ? `A favor: ${fmt(r.utilidad)}` : `En contra: ${fmt(-r.utilidad)}`].join("\n"); };
    const l = ps.map(una).filter(Boolean); if (!l.length) return { sinDatos: true, texto: `No hay ventas ni gastos registrados ${ps[0].dice}.` };
    return { texto: [...l, falta, "Es el resultado de Finanzas: lo vendido menos lo que costó. No es el dinero que hay."].filter(Boolean).join("\n") };
  },
};

// La lluvia es la única que necesita traer algo: quien llama trae los dos periodos y aquí se dicen. Lo que viene («¿va a llover?») no es esto: es el
// pronóstico, que está en el inicio (25 dic: contestaba cuánto había llovido en el año).
const LO_QUE_VIENE = (n) => /\b(clima|pronostico|llover|llovera)\b/.test(n) && !/\b(llovio|llovido|lluvias?|temporal|compar\w*)\b/.test(n);
C.lluvia = {
  nombre: "La lluvia de este año contra la del pasado", pantallas: ["chat"], irA: null, ejemplo: "Compárame la lluvia de este año contra la del año pasado", pide: (n) => (LO_QUE_VIENE(n) ? null : "lluvia"),
  nombra: /^lluvias?\b/,
  entiende: (n) => /\b(lluvia|lluvias|llovio|llovido|llover|llueve|temporal|clima|pronostico|llovera)\b/.test(n),
  responde: () => ({ texto: "El clima de hoy y de los días que vienen está en el inicio, con la probabilidad de lluvia de cada día." }),
};
// Lo sembrado y cuándo se hizo un trabajo (deLoSembrado.js). Van casi al último: lo que otra consulta entiende (el riego, una aplicación, un pago) lo contesta ésa.
C.sembrado = {
  nombre: "Qué hay sembrado, dónde y desde cuándo", pantallas: ["panel-parcelas", "calendario", "parcelas"], irA: "panel-parcelas", ejemplo: "¿Qué hay sembrado?",
  nombra: /^(siembras|cultivos|parcelas)\b/,
  entiende: sobreLoSembrado,
  responde: ({ frase, data, hoy }) => loSembrado(frase, { data, hoy }),
};
C.trabajo = {
  nombre: "Cuándo se hizo un trabajo", pantallas: ["operacion", "eldia", "panel-parcelas"], irA: "panel-parcelas", ejemplo: "¿Cuándo se deshierbó Rancho 4?",
  entiende: preguntaCuandoSeHizo,
  responde: ({ frase, data, hoy }) => cuandoSeHizo(frase, { data, hoy }),
};
C.vacaciones = {
  nombre: "Quién está de vacaciones", pantallas: ["nomina", "eldia", "operacion", "personal"], irA: "personal", ejemplo: "¿Quién está de vacaciones?",
  entiende: pideVacaciones,
  responde: ({ frase, data, hoy }) => quienDeVacaciones(frase, { data, hoy }),
};
// Lo de una persona (deUnaPersona.js). Va al último: sólo se escoge si nadie más la entiende, o si se nombra a alguien del personal (`contestar`).
// QUÉ FALTA POR REGISTRAR DE LA SEMANA (src/deLaRaya.js), con los nombres y los días.
C.registrar = {
  nombre: "Qué falta por registrar de la semana", pantallas: ["nomina", "eldia"], irA: "eldia", ejemplo: "¿Qué falta por registrar?", nombra: /^(ya )?faltan? (algo |nada |dias? )?(por |de )?(registr|captur|anot|apunt)/,
  entiende: (n) => preguntaQueFalta(n), responde: ({ frase, data, hoy, ahora }) => loQueFaltaRegistrar(frase, { data, hoy, ahora }),
};
// CUÁNTA GENTE TRABAJA AQUÍ, y quiénes (los que siguen: sin los dados de baja).
C.gente = {
  nombre: "Cuánta gente trabaja aquí", pantallas: ["equipo", "personal", "nomina", "eldia"], ejemplo: "¿Cuántos trabajadores hay?",
  entiende: (n) => /^(y |oye )?(cuant[oa]s? (trabajadores|personas|gente|empleados)( de planta)? (ha[y]|tenemos|son|somos|trabajan?)|cuantos somos|quien(es)? trabajan?)( aqui| en el rancho| en la empresa| de planta| con nosotros)*$/.test(n),
  responde: ({ data }) => {
    const son = (l) => (l || []).filter(p => p && p.activo !== false && !p._porBaja).map(p => p.nombre).sort((a, b) => String(a).localeCompare(String(b), "es")), t = son(data.trabajadores), e = son(data.encargados); if (!t.length && !e.length) return { sinDatos: true, texto: "Todavía no hay nadie dado de alta en Personal." };
    return { texto: [`Trabajan aquí ${juntar([t.length ? cuantos(t.length, "persona", "personas") : "", e.length ? cuantos(e.length, "encargado", "encargados") : ""].filter(Boolean))}:`, t.length ? `${juntar(t)}.` : "", e.length ? `${e.length === 1 ? "Encargado" : "Encargados"}: ${juntar(e)}.` : ""].filter(Boolean).join("\n") };
  },
};
C.persona = {
  nombre: "Lo que le toca a una persona, qué hizo y si vino", pantallas: ["nomina", "mano-obra", "eldia", "operacion"], irA: "mano-obra", ejemplo: "¿Qué hizo Fulano esta semana?",
  nombra: /^(las |el |los )?(vacaciones|antiguedad|prestamos?) del? (?!.*(\d|\b(hoy|ayer|antier|manana|semana|mes|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b))/,
  entiende: sobreUno,
  responde: ({ frase, data, hoy, ahora, rolPuede }) => loDeUnaPersona(frase, { data, hoy, ahora, veLosPagos: rolPuede("nomina") }),
};
export const CONSULTAS = C;
const ORDEN = ["bodega", "lluvia", "riego", "aplicacion", "costoHa", "alcanza", "registrar", "gente", "flujo", "aguinaldo", "cuentas", "pendientes", "rendimiento", "hoy", "gasto", "pagado", "venta", "resultado", "vacaciones", "sembrado", "trabajo", "persona"];

const unAnioAntes = ({ desde, hasta }) => { const f = (x) => { const y = `${Number(x.slice(0, 4)) - 1}${x.slice(4)}`; return y.endsWith("-02-29") ? `${y.slice(0, 8)}28` : y; }; return { desde: f(desde), hasta: f(hasta) }; };
// Los dos periodos que se piden para la lluvia: del 1 de enero a lo último que tiene el archivo, este año y el pasado; o las fechas que se dijeron
// («en noviembre»), y las mismas de un año antes.
export function periodosDeLluvia(hoy, frase = "") {
  const anio = Number(hoy.slice(0, 4)), hasta = sumarDias(hoy, -ATRASO_DIAS), clara = conFechasClaras(frase, hoy), n = normalP(clara), q = frase && !/\b(este ano|temporal|contra|compar\w*)\b/.test(n) ? periodoDicho(clara, hoy) : null;
  if (q && !q.deFabrica) { const este = { desde: q.desde, hasta: q.hasta < hasta ? q.hasta : hasta }; return { este, pasado: unAnioAntes(este), anio: Number(q.desde.slice(0, 4)), antes: Number(q.desde.slice(0, 4)) - 1, dicho: q, ...(q.desde > hasta ? { falta: true } : {}) }; }
  if (hasta < `${anio}-01-01`) return null;
  const este = { desde: `${anio}-01-01`, hasta }; return { este, pasado: unAnioAntes(este), anio, antes: anio - 1 };
}
export function decirLluvia({ hoy, frase = "", donde, este, pasado }) {
  const p = periodosDeLluvia(hoy, frase);
  if (p?.falta) return { sinDatos: true, texto: `El archivo del clima va unos días atrás: todavía no trae lo de ${p.dicho.dice.replace(/^(en|desde) /, "")}. Lo de hoy y los días que vienen está en el inicio.` };
  if (!p) return { sinDatos: true, texto: "El archivo del clima va unos días atrás y de este año todavía no tiene nada." };
  if (!este?.ok || !pasado?.ok) return { sinDatos: true, texto: (este && !este.ok ? este.dice : pasado?.dice) || "No se pudo traer la lluvia." };
  const a = resumenDelPeriodo(este.dias, p.este), b = resumenDelPeriodo(pasado.dias, p.pasado), ES_ESTIMACION = "Es una estimación por modelo para ese punto (archivo histórico de Open-Meteo), no un pluviómetro del rancho.";
  // «¿Cuándo llovió?», «¿cuándo fue la última lluvia?»: ese día. (Contestaba cuánto lleva lloviendo en el año.)
  if (/\b(cuando|que dia|hace cuanto|ultima (lluvia|vez))\b/.test(normalP(frase))) {
    const u = [...pasado.dias, ...este.dias].filter(d => d.mm >= LLUVIA_QUE_CUENTA && d.dia <= p.este.hasta).sort((x, y) => x.dia.localeCompare(y.dia)).at(-1), llega = `El archivo del clima llega al ${fechaDicha(p.este.hasta)}.`;
    return u ? { texto: [`La última lluvia en ${donde || "el rancho"} fue el ${diaConNombre(u.dia)} de ${mesEnPalabras(u.dia.slice(0, 7))} (${hace(u.dia, hoy)}): ${fmtN(u.mm)} mm. ${llega}`, ES_ESTIMACION].join("\n") } : { sinDatos: true, texto: `En lo que trae el archivo no hay ningún día con lluvia. ${llega}` };
  }
  if (p.dicho) {
    const una = (x) => (x.lluviaMm === null ? "el archivo no trae datos" : `${fmtN(x.lluviaMm)} mm en ${cuantos(x.diasConLluvia, "día", "días")} con lluvia`);
    return { sinDatos: a.lluviaMm === null, texto: [`${Dice(p.dicho).replace(/,$/, "")}, en ${donde || "el rancho"}: ${una(a)}.${p.este.hasta < p.dicho.hasta ? ` El archivo llega al ${fechaDicha(p.este.hasta)}.` : ""}`, `En las mismas fechas de ${p.antes}: ${una(b)}.`, ES_ESTIMACION].join("\n") };
  }
  if (a.lluviaMm === null || b.lluviaMm === null) return { sinDatos: true, texto: "El archivo del clima no trajo la lluvia de esos días." };
  const dif = Math.round((a.lluviaMm - b.lluviaMm) * 10) / 10;
  return { texto: [`Del 1 de enero al ${Number(p.este.hasta.slice(8))} de ${MESES[Number(p.este.hasta.slice(5, 7)) - 1]}, en ${donde || "el rancho"}:`,
    `· ${p.anio}: ${fmtN(a.lluviaMm)} mm en ${a.diasConLluvia} día${a.diasConLluvia === 1 ? "" : "s"} con lluvia${a.heladas ? `, ${a.heladas} con helada` : ""}`,
    `· ${p.antes}: ${fmtN(b.lluviaMm)} mm en ${b.diasConLluvia} día${b.diasConLluvia === 1 ? "" : "s"} con lluvia${b.heladas ? `, ${b.heladas} con helada` : ""}`,
    dif === 0 ? "Llovió lo mismo." : `Este año ${dif > 0 ? "llovió" : "ha llovido"} ${fmtN(Math.abs(dif))} mm ${dif > 0 ? "más" : "menos"}.`,
    ES_ESTIMACION].join("\n") };
}

// ─── Entender y contestar ─────────────────────────────────────────────────────────────────────────────────────────
// null = no es una pregunta (sigue el camino de los registros). Si lo es y no se sabe cuál, `consulta: null`.
// `segura: false` = empieza como pregunta pero sin signo ni acento, y sólo se devuelve si casa con una consulta.
export function entenderPregunta(frase) {
  const segura = esPregunta(frase), corta = segura ? null : nombraAlgo(frase);
  if (corta) return { consulta: corta, frase: String(frase).trim(), segura: true };
  if (!segura && !parecePregunta(frase)) return null;
  const n = normalP(conFechasClaras(frase, fechaLocal())), id = ORDEN.find(k => C[k].entiende(n)) || nombraAlgo(frase);
  // «Qué hay sembrado», con acento y sin signo, es pregunta aunque no se sepa contestar; no es segura («qué bueno que ya regaron» no pregunta nada).
  if (!segura && !id) return /^qué (?!bueno|bien|mal|padre|chido|calor|frío|frio|lástima|lastima|pena|gusto|onda|tal\b)/.test(sinSignos(frase)) ? { consulta: null, frase: String(frase).trim(), segura: false } : null;
  return { consulta: id, frase: String(frase).trim(), segura };
}
export const loQueSeSabeContestar = (rolPuede = () => true) => ORDEN.map(k => C[k]).filter(c => c.pantallas.some(rolPuede));

// `pantallasDelRol`: las que ese perfil puede abrir. `costoDe({ desde, hasta })`: la cuenta del cierre, la misma de Finanzas.
// Un cultivo que aquí no se ha sembrado («la hectárea de calabaza») no se contesta con los demás (25 dic). Lo gastado, lo vendido y cómo va ya lo dicen a su modo.
const OTROS_CULTIVOS = /\b(calabazas?|calabacitas?|papas?|lechugas?|zanahorias?|brocoli|coliflor|repollo|pepinos?|sandias?|melon(es)?|tomatillos?|tomates?|jitomates?|cebollas?|maiz|avena|trigo|sorgo|cebada|cacahuates?|nopal(es)?|aguacates?|fresas?|espinacas?|cilantro|betabel(es)?|garbanzos?|lentejas?|habas?|duraznos?|uvas?|chiles?|ajos?|frijol(es)?|alfalfa)\b/, DE_LO_SEMBRADO = new Set(["costoHa", "rendimiento", "riego", "aplicacion", "sembrado", "hoy"]);
function noSeSiembraAqui(frase, data, hoy) { const m = OTROS_CULTIVOS.exec(normalP(frase)); if (!m) return ""; const h = deQueHabla(frase, data, hoy); return h.cultivos || h.parcela || h.varias || h.ciclos || h.noHay ? "" : `De «${m[1]}» no hay siembra ni costo registrado en el rancho.`; }
const CON_CICLO = new Set(["gasto", "costoHa", "venta", "resultado", "rendimiento", "aplicacion", "sembrado", "trabajo"]);
export function contestar(pregunta, { data, hoy, ahora = null, pantallasDelRol = [], costoDe, rol = "", porPagarDeLaSemana = null, aguinaldo = null }) {
  if (pregunta?.frase) pregunta = { ...pregunta, frase: conFechasClaras(pregunta.frase, hoy, data?.parcelas) };   // «el 19», «la quincena pasada», «desde el lunes»
  const rolPuede = (p) => pantallasDelRol.includes(p), n = normalP(pregunta?.frase || "");
  // «¿Cuánto ha ganado Fulano?» es de él, no el resultado del rancho; y si no se nombra a nadie, no es de una persona.
  if (pregunta && [null, "persona", "hoy", "resultado", "gasto", "trabajo", "vacaciones", "sembrado"].includes(pregunta.consulta) && sobreUno(n)) { const q = quienDelPersonal(pregunta.frase, data || {}); if (q.persona || q.varias) pregunta = { ...pregunta, consulta: "persona" }; else if (pregunta.consulta === "persona" && !nombreDicho(pregunta.frase)) pregunta = { ...pregunta, consulta: null }; }
  // «¿Cuánto le falta a Fulano por pagar?», «¿cuánto le hemos prestado a Fulano?»: su préstamo, no las deudas del rancho ni lo que deben todos (25 dic).
  if (pregunta && (suPrestamo(n) && [null, "cuentas", "pagado", "flujo"].includes(pregunta.consulta) || (yaSeLePago(n) || suSueldo(n) || suRaya(n) || (!preguntaDeLaRaya(n) && delPagoQueViene(pregunta.frase))) && pregunta.consulta === "pagado")) { const q = quienDelPersonal(pregunta.frase, data || {}); if (q.persona || q.varias) pregunta = { ...pregunta, consulta: "persona" }; }
  // «¿Qué hay de nuevo?» no habla de lo sembrado, ni «¿cuándo es la fiesta?» de un trabajo que esté registrado.
  if (pregunta?.consulta === "sembrado" && !hablaDeLoSembrado(pregunta.frase, data || {}) || pregunta?.consulta === "trabajo" && !trabajoDicho(pregunta.frase, data || {})) pregunta = { ...pregunta, consulta: null };
  if (!pregunta?.consulta) {
    const sabe = loQueSeSabeContestar(rolPuede);
    return { ok: false, clase: "no_se", texto: ["Esa pregunta todavía no la sé contestar. Las que sí:", ...sabe.map(c => `· ${c.ejemplo}`), ...(C.gasto.pantallas.some(rolPuede) ? ["Lo gastado, lo vendido y cómo vamos también se pregunta de un cultivo, de una parcela o de otras fechas: «¿Cuánto gastamos en el chile en noviembre?»."] : []), "Para dejar un registro, dímelo como siempre («Compramos…», «Terminamos…»)."].join("\n") };
  }
  const c = C[pregunta.consulta];
  if (!c.pantallas.some(rolPuede) || (pregunta.consulta === "persona" && deDinero(n) && !rolPuede("nomina"))) return { ok: false, clase: "sin_permiso", consulta: pregunta.consulta, texto: "Eso no lo puedo contestar con tu perfil: sale de una pantalla que no tienes. Pídeselo a la administración." };
  const pide = c.pide?.(n); if (pide) return { ok: true, consulta: pregunta.consulta, pide, irA: null, texto: "" };
  // Un ciclo que no existe («el ajo 2023-2024») se dice con los que hay, en vez de contestar de esas fechas.
  const noHay = CON_CICLO.has(pregunta.consulta) ? deQueHabla(pregunta.frase, data || {}, hoy).noHay : ""; if (noHay) return { ok: true, consulta: pregunta.consulta, sinDatos: true, irA: [c.irA].find(x => x && rolPuede(x)) || c.pantallas.find(rolPuede) || null, texto: noHay };
  const ajeno = DE_LO_SEMBRADO.has(pregunta.consulta) ? noSeSiembraAqui(pregunta.frase, data || {}, hoy) : ""; if (ajeno) return { ok: true, consulta: pregunta.consulta, sinDatos: true, irA: null, texto: ajeno };
  try {
    const r = c.responde({ frase: pregunta.frase, data: data || {}, hoy, ahora, costoDe, rolPuede, rol, porPagarDeLaSemana, aguinaldo });
    return { ok: true, consulta: pregunta.consulta, sinDatos: !!r.sinDatos, irA: [r.irA, c.irA].find(x => x && rolPuede(x)) || c.pantallas.find(rolPuede) || null, texto: r.texto };
  } catch { return { ok: false, clase: "fallo", consulta: pregunta.consulta, texto: "No pude sacar esa cuenta. No cambió nada; se ve en su pantalla." }; }
}
