// LOS REPORTES EN PDF CON EL FORMATO DE AGROSELECTOS (Luis, 18 dic: «que los reportes se pudieran hacer en PDF… con su
// formato… que esté bien ordenada la información»). Aquí sólo se ARMA la hoja: título, periodo y secciones con tablas.
// Las cifras salen tal cual de la cuenta de su pantalla (`ciclosDelRancho`, `costoDe`); aquí no se suma nada nuevo, sólo
// se acomoda (subtotales de lo que ya está en la misma tabla). La pinta `<HojaPdf>` (piezas.jsx) y se guarda como PDF
// desde la ventana de imprimir del teléfono o la computadora.
import { sumarDinero, mesEnPalabras } from "./calculos.js";
import { APARTADOS, MOMENTOS_DEL_CICLO } from "./ciclosDelRancho.js";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export { mesEnPalabras };
const dia = (f) => { const [a, m, d] = String(f || "").split("-"); return d ? `${Number(d)} ${MESES[Number(m) - 1].slice(0, 3)} ${a}` : ""; };
const $ = (n) => ({ dinero: Number(n) || 0 });
const MOM = Object.keys(MOMENTOS_DEL_CICLO);
const mayuscula = (t) => { const x = String(t || ""); return x.charAt(0).toUpperCase() + x.slice(1); };

// EL REPORTE POR CICLO. `R` = ciclosDelRancho(...). `nombreParcela(id)` = cómo se llama cada parcela.
export function hojaDeCiclos(R0, { nombreParcela = (id) => id, periodo = "Todo lo registrado", titulo = "Resultado por ciclo", fuera = null } = {}) {
  // En papel se lee de lo más viejo a lo más nuevo, cultivo por cultivo.
  const R = { ...R0, ciclos: [...R0.ciclos].sort((a, b) => a.cultivo.localeCompare(b.cultivo, "es") || String(a.primero).localeCompare(String(b.primero))) };
  const secciones = [];
  const cultivos = [...new Set(R.ciclos.map(c => c.cultivo))];
  // 1. Resumen: un renglón por ciclo, con subtotal por cultivo.
  const filas = [];
  for (const cu of cultivos) {
    const cs = R.ciclos.filter(c => c.cultivo === cu);
    for (const c of cs) filas.push([c.nombre, c.primero === c.ultimo ? dia(c.primero) : `${dia(c.primero)} – ${dia(c.ultimo)}`, $(c.costo), $(c.ingresos), $(c.utilidad)]);
    if (cs.length > 1) filas.push({ subtotal: true, celdas: [`Total ${cu}`, "", $(sumarDinero(...cs.map(c => c.costo))), $(sumarDinero(...cs.map(c => c.ingresos))), $(sumarDinero(...cs.map(c => c.utilidad)))] });
  }
  if (R.sinCultivo.costo || R.sinCultivo.ingresos) filas.push(["De ningún ciclo (general, ausencias…)", "", $(R.sinCultivo.costo), $(R.sinCultivo.ingresos), $(sumarDinero(R.sinCultivo.ingresos, -R.sinCultivo.costo))]);
  // `fuera`: lo del rancho que no es un trabajo ni un gasto de campo (`fueraDeLosCiclos`). Con eso el total del papel es el de Resultados.
  const general = fuera?.monto || 0; if (general) filas.push(["General del rancho (prestaciones, gastos chicos…)", "", $(general), $(0), $(-general)]);
  secciones.push({ titulo: "Resumen", tabla: { columnas: [{ t: "Ciclo" }, { t: "Fechas" }, { t: "Costo", num: true }, { t: "Ingresos", num: true }, { t: "Resultado", num: true }], filas,
    total: ["Total", "", $(sumarDinero(R.costo, general)), $(R.ingresos), $(sumarDinero(R.utilidad, -general))] },
    // Sin esto el ajo parece puro costo: lo que tomó la bodega entra al total y a ningún ciclo.
    ...(R.sinCultivo.deLaBodega > 0 ? { notas: [`De lo que no es de ningún ciclo, ${fmtPdf(R.sinCultivo.deLaBodega)} de ingresos es lo que tomó la bodega: su libro no dice de qué cultivo fue, y el resultado de cada ciclo va sin eso.`] } : {}) });
  // 2. Por momento: preparación, campo, cosecha, postcosecha.
  secciones.push({ titulo: "Costo por momento del ciclo", tabla: { columnas: [{ t: "Ciclo" }, ...MOM.map(k => ({ t: MOMENTOS_DEL_CICLO[k], num: true })), { t: "Total", num: true }],
    filas: R.ciclos.map(c => [c.nombre, ...MOM.map(k => $(c.momentos[k])), $(c.costo)]) } });
  // 3. Por concepto.
  secciones.push({ titulo: "Costo por concepto", tabla: { columnas: [{ t: "Ciclo" }, { t: "Mano de obra", num: true }, { t: "Insumos", num: true }, { t: "Maquinaria", num: true }, { t: "Gastos", num: true }, { t: "Total", num: true }],
    filas: R.ciclos.map(c => [c.nombre, $(c.manoDeObra), $(c.insumos), $(c.maquinaria), $(c.otros), $(c.costo)]) } });
  // 4. Cada ciclo: dónde se gastó.
  for (const c of R.ciclos) {
    const f = c.parcelas.map(p => [nombreParcela(p.parcelaId), $(p.costo), $(p.ingresos)]);
    if (c.enBodega) f.push(["En bodega", $(c.enBodega), $(0)]);
    if (c.sinLugar) f.push(["Sin parcela dicha", $(c.sinLugar), $(0)]);
    const otros = sumarDinero(c.ingresos, -sumarDinero(...c.parcelas.map(p => p.ingresos)));
    if (otros) f.push(["Ventas sin parcela", $(0), $(otros)]);
    const notas = [];
    if (c.preparacionDeTierras) notas.push(`De la preparación, preparación de tierras antes de sembrar: ${fmtPdf(c.preparacionDeTierras)}.`);
    if (c.deRaya) notas.push(`De la raya (sólo lo pagado en efectivo y lo dispersado dicho): ${fmtPdf(c.deRaya)}.`);
    if (c.porDecir.length) notas.push(`Por decir si son cosecha, postcosecha o preparación (van por su fecha): ${c.porDecir.slice(0, 8).map(p => `${p.actividad} ${fmtPdf(p.monto)}`).join(", ")}.`);
    secciones.push({ titulo: c.nombre, sub: true, tabla: { columnas: [{ t: "Dónde" }, { t: "Costo", num: true }, { t: "Ingresos", num: true }], filas: f, total: ["Total", $(c.costo), $(c.ingresos)] }, notas });
  }
  // 5. Sin cultivo, desglosado.
  if (R.sinCultivo.costo) {
    const s = R.sinCultivo, f = Object.entries(s.apartados || {}).filter(([k, v]) => v && k !== "ventas").sort((a, b) => b[1] - a[1]).map(([k, v]) => [APARTADOS[k], $(v)]);
    secciones.push({ titulo: "Lo que no es de ningún ciclo", tabla: { columnas: [{ t: "Qué es" }, { t: "Costo", num: true }], filas: f, total: ["Total", $(s.costo)] }, notas: ["No se reparte entre los ciclos."] });
  }
  if (general) secciones.push({ titulo: "Lo general del rancho", tabla: { columnas: [{ t: "Qué es" }, { t: "Costo", num: true }], filas: fuera.lineas.map(l => [l.nombre, $(l.monto)]), total: ["Total", $(general)] },
    notas: [`No es de ningún cultivo ni se reparte. Con esto el total son ${fmtPdf(fuera.total)}, lo mismo que Costos y gastos en Finanzas, Resultados.`] });
  return { titulo, periodo, secciones, notas: [
    "El ajo va de agosto a julio: la cosecha y la postcosecha al ciclo que se cosechó; la semilla y la preparación al que empieza. Los demás cultivos, una temporada por año, de su primera siembra o almácigo; lo de cosecha de principio de año es de la temporada del año anterior. Una venta va al ciclo que se cosechó.",
    R.cuadra ? "Todo suma exacto lo registrado: nada se cuenta dos veces." : "OJO: la suma no cuadra con lo registrado.",
    general ? "El costo de cada ciclo es el directo: lo general del rancho va aparte." : "Es el costo directo.",
  ] };
}

// EL CIERRE DE MES. `costo` = costoDe(data, { mes }); `R` = los ciclos de ese mes.
export function hojaDelCierre(costo, R, { mes, nombreParcela = (id) => id, nombreGasto = (k) => k, estado = "abierto" } = {}) {
  const secciones = [];
  secciones.push({ titulo: "Lo que costó el rancho", tabla: { columnas: [{ t: "Bloque" }, { t: "Importe", num: true }], filas: [
    ["1. Directos de producción en parcelas", $(costo.directo)],
    ["2. Indirectos atribuidos a parcelas", $(costo.indirecto)],
    ["   Indirectos pendientes de repartir", $(costo.pendiente)],
    ["   Indirectos que no son de producción", $(costo.noProduccion)],
    ["Trabajo de bodega de un cultivo", $(costo.bodega?.total)],
    ["Sin parcela", $(costo.sinParcela?.total)],
    ["3. Gastos generales de operación y administración", $(costo.generales?.total)],
  ].filter(r => r[1].dinero), total: ["Total del rancho", $(costo.rancho)] } });
  if (costo.renglones?.length) secciones.push({ titulo: "Por parcela", tabla: { columnas: [{ t: "Parcela" }, { t: "Directo", num: true }, { t: "Indirecto", num: true }, { t: "Completo", num: true }],
    filas: costo.renglones.map(r => [r.nombre || nombreParcela(r.parcelaId), $(r.directo), $(r.indirecto), $(r.completo)]), total: ["Total", $(costo.directo), $(costo.indirecto), $(costo.completo)] } });
  if (costo.bodega?.porCultivo?.length) secciones.push({ titulo: "Bodega por cultivo", tabla: { columnas: [{ t: "Cultivo" }, { t: "Importe", num: true }], filas: costo.bodega.porCultivo.map(b => [b.cultivo, $(b.monto)]), total: ["Total", $(costo.bodega.total)] } });
  if (costo.generales?.porCategoria?.length) secciones.push({ titulo: "Gastos generales", tabla: { columnas: [{ t: "Concepto" }, { t: "Importe", num: true }], filas: costo.generales.porCategoria.map(g => [mayuscula(nombreGasto(g.categoria)), $(g.monto)]), total: ["Total", $(costo.generales.total)] }, notas: ["Un gasto general nunca sube el costo de una parcela."] });
  if (R?.ciclos?.length || R?.sinCultivo?.costo) {
    const f = R.ciclos.map(c => [c.nombre, ...MOM.map(k => $(c.momentos[k])), $(c.costo)]);
    if (R.sinCultivo.costo) f.push(["Sin cultivo", ...MOM.map(() => $(0)), $(R.sinCultivo.costo)]);
    secciones.push({ titulo: "Costo directo del mes por ciclo", tabla: { columnas: [{ t: "Ciclo" }, ...MOM.map(k => ({ t: MOMENTOS_DEL_CICLO[k], num: true })), { t: "Total", num: true }], filas: f, total: ["Total", ...MOM.map(k => $(sumarDinero(...R.ciclos.map(c => c.momentos[k])))), $(R.costo)] } });
  }
  return { titulo: "Cierre de mes", periodo: mesEnPalabras(mes), estado: estado === "cerrado" ? "Mes cerrado" : estado === "reabierto" ? "Mes reabierto" : "Mes sin cerrar (las cifras pueden cambiar)", secciones,
    notas: ["Directo + indirecto + bodega + sin parcela + pendientes + no producción + gastos generales = total del rancho; cada peso está en un solo renglón."] };
}

export function fmtPdf(n) { const v = Number(n) || 0, a = Math.abs(v); const t = a.toLocaleString("es-MX", { minimumFractionDigits: a % 1 ? 2 : 0, maximumFractionDigits: 2 }); return `${v < 0 ? "−" : ""}$${t}`; }
