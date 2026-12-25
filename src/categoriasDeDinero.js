// DE QUÉ ES UN GASTO O UN INGRESO. Una sola lista: la usan la captura de Finanzas y lo que se mete de un paquete (src/paquete.js).
import { normalizar } from "./lectura.js";
export const CATEGORIAS_DE_INGRESO = [["venta_cosecha", "Venta de cosecha"], ["venta_subproducto", "Subproducto"], ["apoyo", "Apoyo/subsidio"], ["devolucion_iva", "Devolución de IVA"], ["otro", "Otro ingreso"]];
export const CATEGORIAS_DE_EGRESO = [["servicios", "Servicios (luz, agua)"], ["maquinaria", "Renta de maquinaria"], ["refacciones", "Refacciones y taller"], ["mano_obra", "Mano de obra externa"], ["transporte", "Transporte/flete"], ["insumos", "Insumos (fertilizante, agroquímico, combustible…)"], ["administrativo", "Administrativo"], ["financiero", "Financiero/intereses"], ["otro", "Otro gasto"]];
// De qué es, por lo que dice el concepto de la factura o la frase con que se contó. «otro»: ninguna de estas palabras.
const CATEGORIA_POR_PALABRA = [
  [/\b(CFE|ENERGIA ELECTRICA|LUZ|AGUA POTABLE|TELMEX|TELCEL|INTERNET|TELEFON)/, "servicios"],
  [/\b(FLETE|TRANSPORTE|ACARREO|CASETA|PEAJE)/, "transporte"],
  [/\b(DIESEL|GASOLINA|MAGNA|PREMIUM|COMBUSTIBLE|FERTILIZ|UREA|FOSFATO|SULFATO|NITRATO|HERBICID|FUNGICID|INSECTICID|AGROQUIM|SEMILLA|ADHERENTE|FOLIAR|CINTILLA|PLASTICO|RAFIA|HILO|CAJA)/, "insumos"],
  [/\b(RENTA DE MAQUIN|MAQUILA|BARBECHO|RASTRA)/, "maquinaria"],
  [/\b(HONORARIO|CONTAB|NOTARI|PAPELER|TRAMITE|DERECHOS|PREDIAL|TENENCIA|SEGURO)/, "administrativo"],
  [/\b(INTERES|COMISION BANC|ANUALIDAD)/, "financiero"],
];
export const categoriaDe = (textoConcepto) => { const t = normalizar(textoConcepto); const hit = CATEGORIA_POR_PALABRA.find(([re]) => re.test(t)); return hit ? hit[1] : "otro"; };
// De una factura con varios renglones. El flete acompaña a lo que se compró, no dice qué fue: la urea con su flete salía como «transporte» y nadie preguntaba si entró al almacén (25 dic).
// Con material, o con algo que no se reconoce junto a su flete, queda como insumo por clasificar, que es donde se pregunta.
export function categoriaDeRenglones(conceptos) {
  const son = new Set(conceptos.map(categoriaDe)); if (son.has("insumos") || (son.has("transporte") && son.has("otro"))) return "insumos";
  return CATEGORIA_POR_PALABRA.map(([, c]) => c).find(c => son.has(c)) || "otro";
}
// De lo que se contó hablando («urea y su flete»): si cabe en dos, no se escoge, y lo que no se reconoce tampoco. Queda como insumo por clasificar, que es donde se pregunta qué fue.
export const categoriaDeLoDicho = (frase) => { const t = normalizar(frase), son = [...new Set(CATEGORIA_POR_PALABRA.filter(([re]) => re.test(t)).map(([, c]) => c))]; return son.length === 1 ? son[0] : "insumos"; };
