// REVISAR ANTES DE APLICAR (lista de ideas del 8 dic; docs/PROPUESTAS.md). Al capturar una aplicación, la pantalla dice
// tres cosas que hoy nadie junta:
//   1. El clima de ese día para ese tipo de aplicación (`sePuedeAplicar` de clima.js: viento, lluvia que lava, calor).
//   2. Si el mismo ingrediente activo ya se aplicó en esa parcela hace pocos días: repetir el mismo modo de acción
//      seguido es como se hace resistente una plaga, y a veces es nomás que alguien no vio que ya se había aplicado.
//   3. Si la dosis pasa de la recomendada que se anotó en el producto.
// NO bloquea, NO ordena, NO dice «no apliques»: dice lo que encontró y Fito decide. Un dato que falta se dice como que
// falta (sin pronóstico, sin ingrediente anotado, sin dosis recomendada), nunca como que todo está bien.
import { sePuedeAplicar } from "./clima.js";
import { sumarDias, estaCancelado } from "./calculos.js";

// PROVISIONAL hasta que Fito diga cuántos días: dentro de esta ventana, repetir el ingrediente se avisa.
export const DIAS_MISMO_INGREDIENTE = 14;
// Arriba de la recomendada por más de esto, se avisa (la báscula y la mochila no son exactas).
export const TOLERANCIA_DOSIS = 0.1;

export const tipoDeClima = (tipo) => (tipo === "Fertirriego" ? "fertirriego" : tipo === "Herbicida" ? "herbicida" : "fumigar");

const sinAcentos = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// «Mancozeb 80%», «Glifosato 360 g/L + 2,4-D»: se queda el nombre, sin concentraciones. Un ingrediente por elemento.
export function ingredientes(texto) {
  return [...new Set(sinAcentos(texto).split(/\+|,(?!\d)|;|\by\b/)
    .map(x => x.replace(/[()]/g, " ").replace(/\d+([.,]\d+)?\s*(%|g\/l|g\/kg|ml\/l|gr\/l|g|ml|l)(?![a-z])/g, " ").replace(/(^|\s)\d+([.,]\d+)?(?=\s|$)/g, " ").replace(/\s+/g, " ").trim())
    .filter(x => x.length >= 3))];
}
const ingredientesDeProducto = (pr, inventario) => {
  const inv = pr?.insumoId ? (inventario || []).find(i => i.id === pr.insumoId) : null;
  return ingredientes(pr?.ingredienteActivo || inv?.ingredienteActivo || "");
};

// El mismo ingrediente en la misma parcela dentro de los últimos `dias` (sin contar lo cancelado ni la aplicación que
// se está capturando). Devuelve uno por ingrediente, el más reciente.
export function mismoIngredienteReciente({ aplicaciones = [], parcelaId, productos = [], inventario = [], fecha, dias = DIAS_MISMO_INGREDIENTE, sinId = null } = {}) {
  if (!parcelaId || !fecha) return [];
  const desde = sumarDias(fecha, -dias);
  const buscados = new Map();
  for (const pr of productos) for (const ing of ingredientesDeProducto(pr, inventario)) if (!buscados.has(ing)) buscados.set(ing, pr.nombre || "");
  if (!buscados.size) return [];
  const hallados = new Map();
  for (const a of aplicaciones || []) {
    if (!a || a.id === sinId || estaCancelado(a) || a.parcelaId !== parcelaId || !a.fecha || a.fecha < desde || a.fecha > fecha) continue;
    for (const pr of a.productos || []) for (const ing of ingredientesDeProducto(pr, inventario)) {
      if (!buscados.has(ing)) continue;
      const previo = hallados.get(ing);
      if (!previo || a.fecha > previo.fechaAnterior) {
        const diasAtras = Math.round((new Date(fecha + "T12:00:00Z") - new Date(a.fecha + "T12:00:00Z")) / 86400000);
        hallados.set(ing, { ingrediente: ing, producto: buscados.get(ing), productoAnterior: pr.nombre || "", fechaAnterior: a.fecha, diasAtras, aplicacionId: a.id, tipoAnterior: a.tipo || "" });
      }
    }
  }
  return [...hallados.values()];
}

// La dosis contra la recomendada anotada en el producto del almacén. Sólo se compara en la misma unidad.
export function dosisArriba({ productos = [], inventario = [] } = {}) {
  const sale = [];
  for (const pr of productos) {
    const inv = pr?.insumoId ? (inventario || []).find(i => i.id === pr.insumoId) : null;
    const rec = Number(String(inv?.dosisRec ?? "").replace(",", "."));
    const dosis = Number(pr?.dosis);
    if (!inv || !(rec > 0) || !(dosis > 0)) continue;
    if ((inv.unidadDosis || "") !== (pr.unidad || "")) { sale.push({ producto: pr.nombre, dosis, unidad: pr.unidad, recomendada: rec, unidadRec: inv.unidadDosis || "", comparable: false }); continue; }
    if (dosis > rec * (1 + TOLERANCIA_DOSIS)) sale.push({ producto: pr.nombre, dosis, unidad: pr.unidad, recomendada: rec, unidadRec: inv.unidadDosis, comparable: true, veces: Math.round((dosis / rec) * 10) / 10 });
  }
  return sale;
}

// Todo junto. El clima sólo para hoy o días por venir: de una aplicación ya hecha el pronóstico de ese día no sirve.
export function revisarAntesDeAplicar({ form, aplicaciones, inventario, pronostico, hoy } = {}) {
  const f = form || {};
  const clima = f.fecha && hoy && f.fecha >= hoy ? sePuedeAplicar({ pronostico, cuando: f.fecha, tipo: tipoDeClima(f.tipo), hoy }) : null;
  const ingrediente = mismoIngredienteReciente({ aplicaciones, parcelaId: f.parcelaId, productos: f.productos, inventario, fecha: f.fecha });
  const dosis = dosisArriba({ productos: f.productos, inventario });
  const sinIngrediente = (f.productos || []).filter(pr => !ingredientesDeProducto(pr, inventario).length).map(pr => pr.nombre).filter(Boolean);
  return { clima, ingrediente, dosis, sinIngrediente };
}

// EL CLIMA QUE HABÍA EL DÍA DE LA APLICACIÓN (Fito, 8 dic: «tal día había nubosidad, tanta humedad, hiciste una
// aplicación… y para el otro año, ten cuidado»). Al guardar una aplicación se le queda pegado lo que decía el
// pronóstico para ESE día: temperatura, humedad, viento y lluvia. Es el pronóstico de ese día, no una medición en la
// parcela, y así se dice. Si la fecha no está en el pronóstico que se tiene (una aplicación de hace una semana), no se
// guarda nada: no se inventa el clima de un día que no se vio.
const n1 = (x) => (Number.isFinite(Number(x)) && x !== null && x !== "" ? Math.round(Number(x) * 10) / 10 : null);
export function climaDelDia(pronostico, fecha) {
  const D = pronostico?.daily || {}, H = pronostico?.hourly || {};
  const i = Array.isArray(D.time) ? D.time.indexOf(fecha) : -1;
  // Las horas de ese día: de ahí sale la humedad y, si el resumen del día no vino, también lo demás.
  const ks = Array.isArray(H.time) ? H.time.map((t, k) => (String(t).slice(0, 10) === fecha ? k : -1)).filter(k => k >= 0) : [];
  if (i < 0 && !ks.length) return null;
  const deHoras = (campo) => ks.map(k => Number(H[campo]?.[k])).filter(Number.isFinite);
  const dia = (campo) => (i >= 0 ? n1(D[campo]?.[i]) : null);
  const o = (a, b) => (a !== null ? a : b);
  const t = deHoras("temperature_2m"), ll = deHoras("precipitation"), v = deHoras("wind_speed_10m"), r = deHoras("wind_gusts_10m"), hum = deHoras("relative_humidity_2m");
  const sale = {
    tMin: o(dia("temperature_2m_min"), t.length ? n1(Math.min(...t)) : null), tMax: o(dia("temperature_2m_max"), t.length ? n1(Math.max(...t)) : null),
    lluviaMm: o(dia("precipitation_sum"), ll.length ? n1(ll.reduce((a, b) => a + b, 0)) : null),
    viento: o(dia("wind_speed_10m_max"), v.length ? n1(Math.max(...v)) : null), rachas: o(dia("wind_gusts_10m_max"), r.length ? n1(Math.max(...r)) : null),
    humedadMin: hum.length ? Math.round(Math.min(...hum)) : null, humedadMax: hum.length ? Math.round(Math.max(...hum)) : null,
    de: "pronostico", fuente: "Open-Meteo",
  };
  return [sale.tMin, sale.tMax, sale.lluviaMm, sale.viento, sale.humedadMin].some(x => x !== null) ? sale : null;
}
export function climaEnPalabras(c) {
  if (!c) return "";
  const p = [];
  if (c.tMin !== null && c.tMax !== null) p.push(`${c.tMin} a ${c.tMax} °C`);
  if (c.humedadMin !== null) p.push(c.humedadMin === c.humedadMax ? `humedad ${c.humedadMin} %` : `humedad ${c.humedadMin} a ${c.humedadMax} %`);
  if (c.viento !== null) p.push(`viento hasta ${c.viento} km/h`);
  if (c.lluviaMm !== null) p.push(c.lluviaMm > 0 ? `lluvia ${c.lluviaMm} mm` : "sin lluvia");
  return p.join(" · ");
}

// LO DICHO DE UNA APLICACIÓN (Fito, 8 dic: «decirle: guárdame una aplicación foliar de tal en tal parcela»).
// El asistente no registra aplicaciones hablando (llevan dosis y tiempos de seguridad). Lo que sí hace es ABRIR la
// pantalla de Aplicaciones con lo que se alcanzó a entender ya puesto: la parcela, la clase de aplicación y los
// productos del almacén que se nombraron. La dosis y lo demás los pone la persona, y guarda ella. No adivina: si dos
// parcelas caben en la frase, no pone ninguna; un producto que no está en el almacén no se inventa.
const llano = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const TIPO_DICHO = [[/fertirrieg|fertirrig/, "Fertirriego"], [/de base|presiembra/, "Fertilización de base"], [/foliar/, "Foliar"], [/herbicida/, "Herbicida"], [/fungicida/, "Fungicida"], [/insecticida|plaga/, "Control de plagas"], [/bioestimulante|enraizador/, "Bioestimulante"]];
export function loDichoDeAplicacion(frase, { parcelas = [], inventario = [] } = {}) {
  const f = " " + llano(frase) + " ";
  if (!f.trim()) return null;
  // La parcela: el nombre completo dentro de la frase. Si un nombre contiene a otro («Rancho 1» y «Rancho 10»), vale el más largo.
  const caben = parcelas.filter(p => llano(p.nombre) && f.includes(" " + llano(p.nombre) + " ")).sort((a, b) => llano(b.nombre).length - llano(a.nombre).length);
  const distintas = caben.filter(p => !caben.some(q => q !== p && llano(q.nombre).includes(llano(p.nombre)) && llano(q.nombre) !== llano(p.nombre)));
  const tipo = (TIPO_DICHO.find(([re]) => re.test(f)) || [null, ""])[1];
  const productos = inventario.filter(i => llano(i.nombre).length >= 3 && f.includes(" " + llano(i.nombre) + " ")).map(i => ({ insumoId: i.id, nombre: i.nombre }));
  return { parcelaId: distintas.length === 1 ? distintas[0].id : "", tipo, productos, notas: String(frase).trim(), dudaDeParcela: distintas.length > 1 ? distintas.map(p => p.nombre) : [] };
}
