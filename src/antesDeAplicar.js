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
