// ============================================================
//  AgroGestión — Hablarle a la app
//
//  Gera anda en la troca entre parcelas. No va a teclear un formulario de
//  ocho campos con las manos llenas de tierra, y si la app se lo exige, la
//  respuesta no es que capture mejor: es que no capture.
//
//  Aquí puede decir, a viva voz y como se dice de verdad:
//
//    «Hoy en San Felipe 1 anduvieron Juan, Pedro y el Chato regando desde las
//     siete. Se compraron doscientos litros de diésel en la gasolinera de la
//     entrada, tres mil ochocientos pesos. Y hace falta un filtro para el
//     tractor 3, ya está sonando feo.»
//
//  Y de ahí salen TRES movimientos distintos: una actividad con tres
//  trabajadores, un gasto, y una necesidad que se le manda a quien compra.
//
//  ─────────────────────────────────────────────────────────────
//  CÓMO SE TRANSCRIBE, DE GRATIS A CARO
//  ─────────────────────────────────────────────────────────────
//  1. El dictado que ya trae el teléfono (`SpeechRecognition`). Gratis, y en
//     Android funciona sin señal. Es el camino normal.
//  2. Si el teléfono no lo trae, se graba el audio y se manda a la Edge
//     Function. Cuesta, y necesita señal — se dice, no se esconde.
//  3. Y siempre queda escribir el texto a mano y clasificarlo igual.
//
//  ─────────────────────────────────────────────────────────────
//  LO QUE NO HACE
//  ─────────────────────────────────────────────────────────────
//  · NO guarda nada solo. Entiende, propone, y espera el sí. Un sistema que
//    registra la nómina de tres personas porque creyó oír un nombre hace más
//    daño que uno que no entiende nada.
//  · NO inventa a quién se refiere. Si dice "el Chato" y hay dos Chatos, los
//    enseña los dos y que la persona elija.
//  · NO tira lo que no entendió. Lo que no cupo en ningún movimiento se
//    guarda como nota, con el audio, para que nadie pierda lo que dijo.
//
//  Sus pruebas están en src/voz.test.js.
// ============================================================

import { normalizar, aNumero, aFecha } from "./lectura.js";
import { fechaLocal, multiplicarDinero, enPlural } from "./calculos.js";

/* ════════════ NÚMEROS DICHOS CON LA BOCA ════════════ */

// "tres mil ochocientos" → 3800. El dictado del teléfono a veces entrega los
// números en letra, y un gasto que quedó en null porque decía "tres mil" es
// un gasto perdido.
const UNIDADES = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
  siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13,
  catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18,
  diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23,
  veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27,
  veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50,
  sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
  doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500,
  seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
};

export function numeroDicho(texto) {
  // La coma es de miles («1,000»); el punto seguido de cifras es el decimal («28.50» son veintiocho pesos con cincuenta,
  // no 2,850: con el punto borrado, el litro de diésel salía cien veces más caro).
  const t = normalizar(texto).toLowerCase().replace(/,/g, "").replace(/\.(?!\d)/g, "");
  const palabras = t.split(/\s+/).filter(Boolean);
  let total = 0, parcial = 0, hubo = false;
  for (const p of palabras) {
    if (p === "y") continue;
    if (p === "mil") { parcial = (parcial === 0 ? 1 : parcial) * 1000; total += parcial; parcial = 0; hubo = true; continue; }
    if (p === "millon" || p === "millones") { parcial = (parcial === 0 ? 1 : parcial) * 1000000; total += parcial; parcial = 0; hubo = true; continue; }
    if (UNIDADES[p] !== undefined) { parcial += UNIDADES[p]; hubo = true; continue; }
    // Un dígito suelto también cuenta ("doscientos 50").
    const n = aNumero(p);
    if (n !== null) { parcial += n; hubo = true; continue; }
  }
  if (!hubo) return null;
  return total + parcial;
}

// Todos los números de una frase, vengan en cifra o en letra, con lo que
// dicen a su lado (pesos, litros, cajas, hectáreas).
const UNIDADES_MEDIDA = ["litros", "litro", "kilos", "kilo", "kg", "cajas", "caja", "bultos", "bulto",
  "hectareas", "hectarea", "has", "ha", "toneladas", "tonelada", "pesos", "peso", "horas", "hora", "costales", "costal",
  // Con qué se mide el avance en el campo, y cuánta gente anduvo (un número de personas no es una lista de nombres).
  "reguladores", "regulador", "camas", "cama", "surcos", "surco", "hilos", "hilo", "melgas", "melga", "tablas", "tabla", "piezas", "pieza", "tareas", "tarea", "personas", "persona", "gentes", "gente"];
export const UNIDADES_DE_AVANCE_DICHAS = ["reguladores", "regulador", "camas", "cama", "surcos", "surco", "hilos", "hilo", "melgas", "melga", "tablas", "tabla", "piezas", "pieza", "tareas", "tarea", "hectareas", "hectarea", "has", "ha", "cajas", "caja", "toneladas", "tonelada"];

export function numerosDichos(texto) {
  const t = normalizar(texto).toLowerCase();
  const palabras = t.split(/\s+/);
  const res = [];
  let buffer = [];
  const cerrar = (unidad) => {
    if (buffer.length === 0) return;
    const v = numeroDicho(buffer.join(" "));
    if (v !== null) res.push({ valor: v, unidad: unidad || null, dicho: buffer.join(" ") });
    buffer = [];
  };
  for (const p of palabras) {
    const limpio = p.replace(/[^a-z0-9.]/g, "").replace(/\.(?!\d)/g, "").replace(/^\./, "");
    if (UNIDADES[limpio] !== undefined || limpio === "mil" || limpio === "y" || aNumero(limpio) !== null || limpio === "millon" || limpio === "millones") {
      if (limpio !== "y" || buffer.length > 0) buffer.push(limpio);
      continue;
    }
    if (UNIDADES_MEDIDA.includes(limpio)) { cerrar(limpio); continue; }
    cerrar(null);
  }
  cerrar(null);
  return res;
}

/* ════════════ A QUIÉN SE REFIERE ════════════ */

// Encuentra a las personas que se nombraron. Compara por nombre y por apodo,
// sin acentos.
//
// Si hay dos que encajan igual de bien, NO elige: los devuelve los dos. Dos
// personas con el mismo apodo no son la misma persona, y meterle un día de
// trabajo al que no fue es un problema de nómina y de confianza.
export function aQuienesSeRefiere(texto, personas) {
  const t = normalizar(texto);
  const hallados = [];
  const ambiguos = [];

  const candidatos = (persona) => {
    const nombres = [persona.nombre, persona.apodo, persona.alias].filter(Boolean);
    // También el primer nombre y el primer apellido por separado.
    for (const n of [...nombres]) {
      const partes = String(n).trim().split(/\s+/);
      if (partes.length > 1) nombres.push(partes[0], partes[partes.length - 1]);
    }
    return [...new Set(nombres.map(normalizar))].filter(n => n.length >= 3);
  };

  const porNombre = new Map();
  for (const p of personas || []) {
    for (const n of candidatos(p)) {
      if (!palabraCompleta(t, n)) continue;
      if (!porNombre.has(n)) porNombre.set(n, []);
      porNombre.get(n).push(p);
    }
  }
  for (const [nombre, gente] of porNombre) {
    if (gente.length === 1) {
      if (!hallados.some(h => h.id === gente[0].id)) hallados.push(gente[0]);
    } else {
      ambiguos.push({ dijo: nombre, candidatos: gente });
    }
  }
  return {
    personas: hallados,
    ambiguos,
    porque: ambiguos.length > 0
      ? `Dijo "${ambiguos.map(a => a.dijo).join('", "')}" y hay más de una persona con ese nombre. Elige tú cuál: meterle un día de trabajo al que no fue es un problema de nómina y de confianza.`
      : hallados.length > 0 ? `Se entendió: ${hallados.map(p => p.nombre).join(", ")}.` : "No se reconoció ningún nombre de la lista.",
  };
}

function palabraCompleta(texto, palabra) {
  const i = texto.indexOf(palabra);
  if (i === -1) return false;
  const antes = i === 0 ? " " : texto[i - 1];
  const despues = texto[i + palabra.length] ?? " ";
  return !/[A-Z0-9]/.test(antes) && !/[A-Z0-9]/.test(despues);
}

/* ════════════ DE QUÉ PARCELA HABLA ════════════ */

// En el rancho nadie dice el nombre completo del catalogo. La parcela se llama
// "El 53" y Gera dice "se van a LA 53". Por eso tambien se busca el nombre sin
// su articulo — pero con un cuidado: si lo que queda es SOLO un numero, ese
// numero suelto se confunde con una cantidad ("se compraron 53 sacos"), y
// asignarle el trabajo a la parcela equivocada es peor que no reconocerla.
// Asi que un nombre que es puro numero solo cuenta cuando viene precedido de
// "la", "el", "parcela" o "lote" — que es como se dice de verdad.
const SIN_ARTICULO = /^(?:EL|LA|LOS|LAS)\s+/;

function nombraLaParcela(t, nombre) {
  const n = normalizar(nombre);
  if (palabraCompleta(t, n)) return true;
  const pelon = n.replace(SIN_ARTICULO, "").trim();
  if (!pelon || pelon === n) return false;
  if (!palabraCompleta(t, pelon)) return false;
  // Si lo que quedó es puro número, exigir la palabra que lo vuelve parcela.
  // Se busca a mano en vez de armar una expresión regular con el número
  // adentro: meter texto dentro de un patrón es cómo se cuelan los errores de
  // escape, y aquí un patrón mal armado no truena — deja de reconocer la
  // parcela y nadie se entera.
  if (/^[0-9]+$/.test(pelon)) {
    const antesDeParcela = ["LA", "EL", "PARCELA", "LOTE", "CUADRO"];
    return antesDeParcela.some(w => palabraCompleta(t, `${w} ${pelon}`));
  }
  return true;
}

export function deQueParcela(texto, parcelas) {
  const t = normalizar(texto);
  const encontradas = (parcelas || []).filter(p => p.nombre && nombraLaParcela(t, p.nombre));
  return {
    parcelas: encontradas,
    // Si nombró dos, no elige: puede que de verdad haya hablado de las dos.
    seguro: encontradas.length === 1,
    porque: encontradas.length === 0
      ? "No se nombró ninguna parcela conocida."
      : encontradas.length === 1 ? `Se entendió: ${encontradas[0].nombre}.`
      : `Se nombraron varias: ${encontradas.map(p => p.nombre).join(", ")}. Puede que de verdad haya hablado de todas — dilo tú.`,
  };
}

/* ════════════ QUÉ QUISO DECIR ════════════ */

export const TIPOS_DICHO = ["actividad", "gasto", "necesidad", "incidencia", "cosecha", "avance", "nota"];

const SENAS = {
  gasto: ["compre", "compramos", "se compro", "se compraron", "compraron", "pague", "pagamos", "se pago", "costo", "costaron", "gaste", "gastamos", "gastaron", "se gasto", "se gastaron", "factura", "ticket", "gasolinera", "pesos"],
  necesidad: ["hace falta", "falta", "necesito", "necesitamos", "se acabo", "ya no hay", "hay que comprar", "urge", "conseguir"],
  incidencia: ["se descompuso", "se rompio", "se poncho", "fallo", "no prende", "se atasco", "accidente", "se lastimo", "se cayo", "problema"],
  cosecha: ["cosechamos", "se cosecho", "cortamos", "se corto", "sacamos", "salieron", "cajas de", "arpillas"],
  // Cuánto se avanzó de un trabajo, en la unidad en que se dice en el campo («terminamos dos reguladores»).
  avance: ["terminamos", "acabamos", "se terminaron", "se termino", "avanzamos", "llevamos", "quedaron pendientes", "regulador", "reguladores", "surcos", "camas", "melgas"],
  actividad: ["anduvieron", "trabajaron", "estuvieron", "regando", "sembrando", "fumigando", "barbechando", "rastreando", "limpiando", "aplicando", "desde las", "jornada"],
};

// Parte lo dicho en FRASES y clasifica cada una por su cuenta. Gera no habla
// de una cosa a la vez: en un mismo audio van la cuadrilla, el diésel y el
// filtro que hace falta.
export function partirEnDichos(texto) {
  return String(texto || "")
    .split(/(?<=[.;])\s+|\s+(?:y luego|luego|tambien|también|aparte|por cierto|otra cosa)\s+/i)
    .map(f => f.trim())
    .filter(f => f.length > 3);
}

// Clasifica UNA frase. Y si no reconoce nada, es "nota" — que se guarda
// igual. Lo que no se entendió no se tira: se guarda con el audio, para que
// nadie pierda lo que dijo.
export function clasificarDicho(frase) {
  const t = normalizar(frase);
  const puntos = Object.entries(SENAS).map(([tipo, senas]) => ({
    tipo, n: senas.filter(s => t.includes(normalizar(s))).length,
  })).sort((a, b) => b.n - a.n);

  if (!puntos[0] || puntos[0].n === 0) {
    return { tipo: "nota", seguro: false, porque: "No se reconoció de qué se trata. Se guarda como nota para que no se pierda." };
  }
  // Empate: no adivina.
  if (puntos[1] && puntos[1].n === puntos[0].n) {
    return {
      tipo: "nota", seguro: false, empate: [puntos[0].tipo, puntos[1].tipo],
      porque: `Podría ser ${puntos[0].tipo} o ${puntos[1].tipo}. Dilo tú; mientras tanto se guarda como nota.`,
    };
  }
  return { tipo: puntos[0].tipo, seguro: puntos[0].n >= 2, porque: `Suena a ${puntos[0].tipo}.` };
}

/* ════════════ PRECIO DE UNO O PRECIO DE TODO ════════════ */

// 24 nov: «compramos diésel a 28 pesos… fueron 1000 litros» se propuso como un gasto de $28. De una compra dicha se
// sacan HECHOS, cada uno con lo que se dijo: cuánto se compró, lo que costó CADA UNO y lo que costó TODO. El importe sale
// de juntarlos (`resolverCompra`), y nunca se propone el precio de uno como si fuera el total.
const UNIDADES_PRECIO = "kilo|kg|litro|lt|bulto|costal|caja|pieza|metro|tonelada|rollo|saco|galon|uno|una|arpilla";
// «28 pesos el litro», «a 580 cada uno», «por kilo»: lo que se dice junto al precio cuando es de UNA unidad.
export const POR_UNIDAD_DICHO = new RegExp(`\\b(el|la|por|cada|c\\/u|x)\\s+(${UNIDADES_PRECIO})\\b|\\bcada uno\\b|\\bc\\/u\\b|\\bpor pieza\\b`);
const escapar = (d) => String(d || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
const plano_ = (frase) => normalizar(frase).toLowerCase().replace(/,(?=\d)/g, "");
// ¿Ese número es lo de CADA UNO? «marca»: lo dice («28 pesos el litro», «el litro a 28», «580 cada uno»); «a»: sólo la
// «a» delante («a 28 pesos»), que casi siempre es por unidad pero también puede ser lo de todo («lo compré a 28 mil»).
export function porUnidadDe(frase, numero) {
  const t = plano_(frase), d = escapar(numero?.dicho);
  if (!d) return null;
  const despues = new RegExp(`(^|[^\\d.])${d}(?![\\d.])\\s*(pesos\\s+)?((el|la|por|cada|c\\/u|x)\\s+(${UNIDADES_PRECIO})\\b|cada\\s+un[oa]\\b|c\\/u)`);
  const antes = new RegExp(`\\b(el|la|cada|por)\\s+(${UNIDADES_PRECIO})\\s+((salio|salia|esta|estaba|costo|anda|a|en|de)\\s+)*\\$?\\s*${d}(?![\\d.])`);
  if (despues.test(t) || antes.test(t)) return "marca";
  return new RegExp(`(^|\\s)a\\s+\\$?\\s*${d}(?![\\d.])`).test(t) ? "a" : null;
}
export const esPrecioPorUnidad = (frase, numero) => porUnidadDe(frase, numero) != null;
const multiplicar = (precio, cantidad) => multiplicarDinero(precio, cantidad);
// Lo que se compra por unidad (una frase de horas o de gente no es la cantidad de una compra).
const UNIDADES_DE_COMPRA = ["litros", "litro", "kilos", "kilo", "kg", "cajas", "caja", "bultos", "bulto", "toneladas", "tonelada", "costales", "costal", "piezas", "pieza", "arpillas", "arpilla", "rollos", "rollo", "metros", "metro", "galones", "galon"];
const SINGULAR = { litros: "litro", kilos: "kilo", cajas: "caja", bultos: "bulto", toneladas: "tonelada", costales: "costal", piezas: "pieza", arpillas: "arpilla", rollos: "rollo", metros: "metro", galones: "galón" };
const unidadEnSingular = (u) => SINGULAR[u] || u || "unidad";
const pesoDe = (n) => `$${Number(n).toLocaleString("es-MX", Number.isInteger(Number(n)) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ARTICULOS_ = ["un", "una", "uno"];
// Arriba de esto, un «a N» con cantidad se pregunta: si se entendiera al revés, el error sería grande.
export const PREGUNTAR_DESDE = 100000;

// Lo que dice UNA frase de una compra.
export function hechosDeCompra(frase, numeros) {
  const cantidad = (numeros || []).find(n => UNIDADES_DE_COMPRA.includes(n.unidad)) || null;
  const dinero = (numeros || []).filter(n => n !== cantidad && (n.unidad === "pesos" || (!n.unidad && !ARTICULOS_.includes(String(n.dicho).trim()))));
  const marcados = dinero.map(n => ({ n, por: porUnidadDe(frase, n) }));
  const precio = marcados.find(x => x.por) || null;
  const totales = marcados.filter(x => !x.por);
  const total = totales.find(x => x.n.unidad === "pesos") || totales[totales.length - 1] || null;
  return {
    cantidad, precio: precio ? precio.n.valor : null, porA: precio?.por === "a", total: total ? total.n.valor : null,
    articulo: (numeros || []).some(n => !n.unidad && ARTICULOS_.includes(String(n.dicho).trim())),
  };
}
// De los hechos, el importe: lo de todo si se dijo; si no, cada uno × cuántos. Lo que no se puede saber, se pregunta.
export function resolverCompra({ cantidad, precio, porA, total, articulo }) {
  const q = cantidad?.valor > 0 ? cantidad.valor : null, u = unidadEnSingular(cantidad?.unidad), cuantos = q ? `${q.toLocaleString("es-MX")} ${cantidad.unidad}` : "";
  if (precio != null && total != null) {
    if (q && Math.abs(multiplicar(precio, q) - total) > 0.5)
      return { monto: null, precioUnitario: precio, falta: ["cuánto costó en total"], porque: `Se dijo ${pesoDe(precio)} por ${u} y ${pesoDe(total)} en total, y con ${cuantos} no cuadran: falta saber cuánto fue en total.` };
    return { monto: total, precioUnitario: precio, falta: [], porque: `Se entendió ${pesoDe(total)} en total${q ? ` (${cuantos} a ${pesoDe(precio)})` : ""}.` };
  }
  if (precio != null) {
    if (q) {
      const prod = multiplicar(precio, q);
      if (porA && prod >= PREGUNTAR_DESDE)
        return { monto: null, precioUnitario: precio, falta: ["si es por unidad o el total"], porque: `Se dijo ${cuantos} a ${pesoDe(precio)}: si es lo de cada ${u}, son ${pesoDe(prod)}; si es lo de todo, ${pesoDe(precio)}.` };
      return { monto: prod, precioUnitario: precio, falta: [], porque: `Se entendió ${pesoDe(precio)} por ${u} × ${cuantos} = ${pesoDe(prod)}.` };
    }
    if (articulo && porA) return { monto: precio, precioUnitario: null, falta: [], porque: `Se entendió ${pesoDe(precio)}.` };   // «un filtro a 350 pesos»
    return { monto: null, precioUnitario: precio, falta: ["cuántos fueron"], porque: `Se entendió ${pesoDe(precio)} por cada uno: falta saber cuántos fueron.` };
  }
  if (total != null) return { monto: total, precioUnitario: null, falta: [], porque: null };
  return { monto: null, precioUnitario: null, falta: ["cuánto costó"], porque: null };
}
// Junta lo que dice una frase de después con lo que ya se sabía, sin cambiar lo que ya se había dicho.
function juntarHechos(a, b) {
  const r = { ...a };
  if (!r.cantidad && b.cantidad) r.cantidad = b.cantidad;
  if (r.precio == null && b.precio != null) { r.precio = b.precio; r.porA = b.porA; }
  if (r.total == null && b.total != null) r.total = b.total;
  return r;
}
const aporta = (a, b) => (!a.cantidad && b.cantidad) || (a.precio == null && b.precio != null) || (a.total == null && b.total != null);

/* ════════════ LA PROPUESTA COMPLETA ════════════ */

// Toma lo dicho y arma los movimientos que PROPONE. No guarda nada: eso lo
// hace la app cuando la persona confirma, uno por uno.
export function entenderLoDicho({ texto, personas, parcelas, insumos, hoy }) {
  const dia = hoy || fechaLocal();
  const frases = partirEnDichos(texto);
  const propuestas = frases.map((frase, i) => {
    const clase = clasificarDicho(frase);
    const quienes = aQuienesSeRefiere(frase, personas);
    const donde = deQueParcela(frase, parcelas);
    const numeros = numerosDichos(frase);
    const fecha = aFecha(frase) || dia;

    const base = {
      i, frase, tipo: clase.tipo, seguro: clase.seguro, porque: clase.porque,
      fecha, personas: quienes.personas, ambiguos: quienes.ambiguos,
      parcelas: donde.parcelas, numeros,
      // Lo que la app NO pudo llenar, por su nombre. Un campo vacío que nadie
      // señala es un campo que nadie llena.
      falta: [],
    };

    if (clase.tipo === "gasto") {
      // El monto sale de un número dicho CON "pesos", o de un número suelto
      // que no sea el artículo. "Se compró UN filtro" no son $1 — "un" ahí es
      // un artículo, no una cantidad. Inventar ese peso es peor que dejar el
      // gasto sin monto: un monto en blanco se pregunta, uno de $1 se guarda
      // y nadie lo vuelve a mirar.
      const h = hechosDeCompra(frase, numeros);
      // La cantidad de la compra; si no es de las de compra (horas, gente), se conserva como antes por si dice algo.
      const otraCantidad = numeros.find(n => n.unidad && n.unidad !== "pesos" && n.unidad !== "peso");
      if (h.cantidad || otraCantidad) base.cantidad = h.cantidad || otraCantidad;
      base._compra = h;
      const r = resolverCompra(h);
      base.monto = r.monto; if (r.precioUnitario != null) base.precioUnitario = r.precioUnitario;
      base.falta.push(...r.falta); if (r.porque) base.porque = r.porque;
    }
    if (clase.tipo === "actividad") {
      if (quienes.personas.length === 0 && quienes.ambiguos.length === 0) base.falta.push("quién trabajó");
      if (donde.parcelas.length === 0) base.falta.push("en qué parcela");
      const horas = numeros.find(n => n.unidad === "horas" || n.unidad === "hora");
      if (horas) base.horas = horas.valor;
    }
    if (clase.tipo === "cosecha") {
      const cajas = numeros.find(n => ["cajas", "caja", "arpillas", "costales", "costal", "kilos", "kilo", "kg"].includes(n.unidad));
      base.cantidad = cajas || null;
      if (!cajas) base.falta.push("cuánto se cosechó");
      if (donde.parcelas.length === 0) base.falta.push("de qué parcela");
    }
    if (clase.tipo === "avance") {
      // Sólo lo que se dijo: cuánto y en qué unidad. Ni porcentaje ni superficie: dos reguladores no son «la mitad».
      const cuanto = numeros.find(n => UNIDADES_DE_AVANCE_DICHAS.includes(n.unidad)) || null, gente = numeros.find(n => /^(personas?|gentes?)$/.test(n.unidad || "")) || null;
      base.cantidad = cuanto; base.personasN = gente ? gente.valor : null;
      if (!cuanto) base.falta.push("cuánto se avanzó y en qué (reguladores, surcos, cajas…)");
      if (donde.parcelas.length === 0) base.falta.push("en qué parcela");
      if (donde.parcelas.length > 1) base.falta.push("en cuál de las parcelas que nombraste");
    }
    if (clase.tipo === "necesidad" || clase.tipo === "incidencia") {
      // Estas no necesitan número: lo que necesitan es llegar a alguien.
      base.paraQuien = clase.tipo === "necesidad" ? "quien compra" : "el encargado";
    }
    return base;
  });

  // Lo que se dice enseguida de un avance y es DE ese avance —cuánta gente anduvo, qué quedó pendiente— se le pega,
  // en vez de volverse otra cosa: «trabajaron siete personas y mañana hay que terminar lo que falta» no es una
  // actividad de siete desconocidos ni una compra.
  for (let i = 1; i < propuestas.length; i++) {
    const p = propuestas[i], previo = propuestas.slice(0, i).reverse().find(x => !x.parteDe);
    if (!previo || previo.tipo !== "avance" || p.tipo === "avance" || p.parcelas.length || p.personas.length) continue;
    const gente = p.numeros.find(n => /^(personas?|gentes?)$/.test(n.unidad || "")), t = normalizar(p.frase).toLowerCase();
    const pendiente = /\b(manana|pendiente|pendientes|lo que falta|falta por|terminar|acabar|seguir|continuar)\b/.test(t);
    if (!gente && !pendiente) continue;
    if (gente && previo.personasN == null) previo.personasN = gente.valor;
    if (pendiente) { const q = p.numeros.find(n => UNIDADES_DE_AVANCE_DICHAS.includes(n.unidad)); previo.pendiente = { texto: p.frase, cantidad: q ? q.valor : null, unidad: q ? q.unidad : null }; }
    p.parteDe = previo.i; p.tipo = "nota"; p.seguro = true; p.porque = "Va con el avance de arriba.";
  }

  // Lo mismo con una compra: «Compramos diésel a 28 pesos. Fueron 1000 litros.» La segunda frase no es otra cosa
  // (24 nov salió como nota suelta y el gasto se quedó en $28): es cuánto se compró, o cuánto costó, de lo de arriba.
  // Sólo si la frase no trae su propia compra, persona ni parcela, y sólo llena lo que a la compra le faltaba.
  for (let i = 1; i < propuestas.length; i++) {
    const p = propuestas[i], previo = propuestas.slice(0, i).reverse().find(x => !x.parteDe);
    if (!previo || previo.tipo !== "gasto" || !previo._compra || !["nota", "gasto"].includes(p.tipo) || p.parcelas.length || p.personas.length) continue;
    const t = normalizar(p.frase).toLowerCase();
    if (/\b(compr|pag|gast|factur|presta)/.test(t)) continue;
    const h = hechosDeCompra(p.frase, p.numeros);
    // Un número suelto sólo cuenta como total si la frase lo dice («fueron 28 mil», «en total…»).
    if (h.total != null && !p.numeros.some(n => n.unidad === "pesos") && !/^(y\s+)?(fueron|fue|eran|era|son|salio|salieron|costo|costaron|en total|total|todo)\b/.test(t)) h.total = null;
    if (!aporta(previo._compra, h)) continue;
    previo._compra = juntarHechos(previo._compra, h);
    const r = resolverCompra(previo._compra);
    previo.cantidad = previo._compra.cantidad || previo.cantidad; previo.monto = r.monto; previo.precioUnitario = r.precioUnitario ?? undefined;
    if (previo.precioUnitario === undefined) delete previo.precioUnitario;
    previo.falta = [...previo.falta.filter(f => !["cuánto costó", "cuántos fueron", "cuánto costó en total", "si es por unidad o el total"].includes(f)), ...r.falta];
    if (r.porque) previo.porque = r.porque;
    previo.frase = `${previo.frase} ${p.frase}`.trim();
    p.parteDe = previo.i; p.tipo = "nota"; p.seguro = true; p.porque = "Va con la compra de arriba."; delete p.monto; delete p.cantidad; delete p.precioUnitario; p.falta = [];
  }
  for (const p of propuestas) delete p._compra;
  return {
    frases: frases.length,
    propuestas,
    // NADA se guarda solo. Está aquí explícito para que nadie lo cambie sin
    // darse cuenta: registrar la nómina de tres personas porque se creyó oír
    // un nombre hace más daño que no entender nada.
    guardaSolo: false,
    resumen: resumirPropuestas(propuestas),
  };
}

function resumirPropuestas(props) {
  const porTipo = {};
  for (const p of props) porTipo[p.tipo] = (porTipo[p.tipo] || 0) + 1;
  const partes = Object.entries(porTipo).map(([t, n]) => `${n} ${t}${n > 1 ? "s" : ""}`);
  const conDudas = props.filter(p => p.falta.length > 0 || p.ambiguos.length > 0).length;
  return partes.length === 0
    ? "No se entendió nada de lo dicho. Se guarda el audio completo como nota."
    : `Se entendieron ${partes.join(", ")}.` + (conDudas > 0 ? enPlural(` ${conDudas} necesita(n) que completes algo antes de guardarse.`) : "");
}
