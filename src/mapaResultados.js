// LOS RESULTADOS EN EL MAPA (Luis, 21 dic: «que salga en el mapa los resultados y la información completa de cada
// parcela… hazlo completo»). El mapa ya pintaba y enseñaba conteos; aquí se arma, de CADA parcela y de cada ciclo que
// ha tenido, lo que ya calcula «Para decidir» (`analisisDelRancho`): lo que costó, por hectárea, en qué se fue, lo que
// salió por báscula, lo que valió y lo que dejó. Y el resumen del ciclo con sus parcelas, para verlo sobre el mapa.
//   · NO HAY OTRA CUENTA: cada cifra es la de `analisis.js` (los mismos renglones con ciclo de los reportes). Aquí sólo
//     se escoge la parcela, se ordena y se dice. Lo de cada parcela suma lo de su ciclo (hay prueba).
//   · Lo que no se sabe se DICE y no vale cero: sin hectáreas no hay «por hectárea»; sin báscula ni ventas no se sabe
//     lo que valió la cosecha ni lo que dejó.
//   · Un ciclo capturado a medias lo dice (`estado`, con su porqué): su resultado no se enseña como si estuviera entero.
//   · El color informa: verde si dejó, rojo si no alcanzó, gris si no se sabe. No dice qué hacer.
// No escribe nada.
import { sumarDinero, fmt, fmtN } from "./calculos.js";
import { GRIS, VERDE, ROJO, ESCALA, tonos } from "./capasMapa.js";
import { CONCEPTOS_DE_COSTO, ESTADOS_DE_CICLO, ORDEN_MOMENTOS, porQueNoPromedian } from "./analisis.js";
import { MOMENTOS } from "./cicloAgricola.js";

const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
const pct = (parte, todo) => (todo > 0 ? Math.round((parte / todo) * 1000) / 10 : 0);
const porOrden = (a, b) => String(b.orden).localeCompare(String(a.orden), "es", { numeric: true }) || String(a.nombre).localeCompare(String(b.nombre), "es");
export const NOMBRE_DE_MOMENTO = { preparacion: "Preparación", cultivo: "En el campo", cosecha: "Cosecha", postcosecha: "Postcosecha" };

// Los ciclos que se pueden escoger en el mapa, del más nuevo al más viejo, y cuál se enseña de entrada: el que va en
// curso con más costo; si ninguno va en curso, el más nuevo.
export function ciclosParaElMapa(analisis, hoy = "") {
  const lista = [...(analisis?.ciclos || [])].sort(porOrden).map(c => ({ clave: c.clave, nombre: c.nombre, cultivo: c.cultivo, estado: c.estado, costo: c.costo, parcelas: c.parcelas.length,
    enCurso: !c.terminado && (!c.hasta || !hoy || c.hasta >= hoy) }));
  const enCurso = lista.filter(c => c.enCurso && c.parcelas).sort((a, b) => b.costo - a.costo)[0];
  return { lista, deEntrada: (enCurso || lista.find(c => c.parcelas) || lista[0] || null)?.clave || "" };
}

// EL CICLO SOBRE EL MAPA: sus totales y sus parcelas, de la que más gastó por hectárea a la que menos.
export function resumenDelCiclo(ciclo) {
  if (!ciclo) return null;
  const ps = ciclo.parcelas.map(p => ({ parcelaId: p.parcelaId, nombre: p.nombre, costo: p.costo, ha: p.ha, porHa: p.porHa, vsPromedio: p.vsPromedio, suelta: !!p.suelta, enTierra: !!p.enTierra, kg: p.kg, kgHa: p.kgHa,
    valorCosecha: p.valorCosecha, utilidad: p.utilidad, utilidadHa: p.utilidadHa, parte: pct(p.costo, ciclo.costo) }));
  const enParcelas = ps.reduce((s, p) => sumarDinero(s, p.costo), 0);
  return { clave: ciclo.clave, nombre: ciclo.nombre, cultivo: ciclo.cultivo, estado: ciclo.estado, estadoDice: ESTADOS_DE_CICLO[ciclo.estado] || "", porque: ciclo.porqueIncompleto || [],
    costo: ciclo.costo, enParcelas, sinParcela: ciclo.sinParcela || 0, cuadra: sumarDinero(enParcelas, ciclo.sinParcela || 0) === ciclo.costo,
    ha: ciclo.ha, faltanHa: ciclo.faltanHa || [], sueltas: ciclo.sueltas || [], sinPromediar: porQueNoPromedian(ciclo), porHa: ciclo.porHa, kg: ciclo.kg || 0, kgHa: ciclo.kgHa, valorCosecha: ciclo.valorCosecha, ingresos: ciclo.ingresos || 0,
    // Lo que dejó sólo se dice si hay con qué: báscula con precio o ventas registradas de ese ciclo.
    utilidad: ciclo.valorCosecha != null || ciclo.ingresos ? ciclo.utilidad : null, costoKg: ciclo.costoKg,
    primero: ciclo.primero, ultimo: ciclo.ultimo, parcelas: ps, maxPorHa: Math.max(0, ...ps.map(p => p.porHa || 0)), maxCosto: Math.max(0, ...ps.map(p => p.costo || 0)) };
}

// TODO LO DE UNA PARCELA, ciclo por ciclo (del más nuevo al más viejo). `renglones` son los mismos con ciclo del
// análisis: de ahí salen sus momentos y su gasto mes por mes.
export function resultadosDeParcela(analisis, renglones = [], parcelaId) {
  const ciclos = [];
  for (const c of [...(analisis?.ciclos || [])].sort(porOrden)) {
    const p = c.parcelas.find(x => x.parcelaId === parcelaId); if (!p) continue;
    const mios = renglones.filter(r => r.parcelaId === parcelaId && r.ciclo?.clave === c.clave && r.tipo !== "ingreso");
    const mom = {}, mes = new Map(); let primero = "", ultimo = "";
    for (const r of mios) { const k = r.momento || "cultivo"; mom[k] = sumarDinero(mom[k] || 0, r.monto);
      const m = String(r.fecha || "").slice(0, 7); if (m) mes.set(m, sumarDinero(mes.get(m) || 0, r.monto));
      if (r.fecha && (!primero || r.fecha < primero)) primero = r.fecha; if (r.fecha && r.fecha > ultimo) ultimo = r.fecha; }
    ciclos.push({ clave: c.clave, nombre: c.nombre, cultivo: c.cultivo, orden: c.orden, estado: c.estado, estadoDice: ESTADOS_DE_CICLO[c.estado] || "", porque: c.porqueIncompleto || [],
      costo: p.costo, ha: p.ha, haDe: p.haDe, porHa: p.porHa, promedioHa: c.promedioParcelas, vsPromedio: p.vsPromedio, suelta: !!p.suelta, enTierra: !!p.enTierra, parte: pct(p.costo, c.costo), otrasParcelas: c.parcelas.filter(x => !x.suelta).length - 1,
      kg: p.kg, kgHa: p.kgHa, valorCosecha: p.valorCosecha, sinPrecioKg: p.sinPrecioKg, ingresos: p.ingresos, utilidad: p.utilidad, utilidadHa: p.utilidadHa,
      costoKg: p.kg ? r2(p.costo / p.kg) : null,
      conceptos: Object.entries(CONCEPTOS_DE_COSTO).map(([id, nombre]) => ({ id, nombre, costo: p.conceptos[id] || 0, parte: pct(p.conceptos[id] || 0, p.costo) })).filter(x => x.costo),
      actividades: p.actividades.map(a => ({ ...a, parte: pct(a.costo, p.costo) })),
      momentos: ORDEN_MOMENTOS.filter(k => mom[k]).map(k => ({ id: k, nombre: NOMBRE_DE_MOMENTO[k] || MOMENTOS[k] || k, costo: mom[k], parte: pct(mom[k], p.costo) })),
      porMes: [...mes.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([m, costo]) => ({ mes: m, costo })), primero, ultimo });
  }
  // Cada ciclo contra el anterior del MISMO cultivo en esta parcela: por hectárea si los dos la tienen; si no, en total.
  for (const [i, c] of ciclos.entries()) { const a = ciclos.slice(i + 1).find(x => x.cultivo === c.cultivo); if (!a) continue;
    const porHa = c.porHa != null && a.porHa != null, de = porHa ? a.porHa : a.costo, hoy = porHa ? c.porHa : c.costo;
    c.contraElAnterior = { nombre: a.nombre, porHa, antes: de, ahora: hoy, cambio: r2(hoy - de), pct: de ? r2((hoy - de) / de * 100) : null, parejo: c.estado !== "incompleto" && a.estado !== "incompleto" }; }
  return { ciclos, costo: ciclos.reduce((s, c) => sumarDinero(s, c.costo), 0) };
}

// QUÉ DICE EL COLOR, de un ciclo: lo que costó por hectárea, lo que dejó por hectárea o los kilos por hectárea.
export const CAPAS_DE_CICLO = { costo_ciclo: "Costo por hectárea del ciclo", resultado: "Lo que dejó por hectárea", kilos_ciclo: "Kilos por hectárea del ciclo" };
export function capaDeResultados(capa, { ciclo, parcelas = [] } = {}) {
  if (!CAPAS_DE_CICLO[capa]) return null;
  const m = new Map(), de = new Map((ciclo?.parcelas || []).map(p => [p.parcelaId, p])), fuera = { color: GRIS, dice: "sin nada en este ciclo", valor: null };
  const nombre = ciclo?.nombre || "ningún ciclo", aMedias = ciclo?.estado === "incompleto" ? " Este ciclo está capturado a medias: sus cifras son sólo lo registrado." : "";
  if (capa === "costo_ciclo") {
    const t = tonos([...de.values()].map(p => p.porHa).filter(v => v != null));
    for (const p of parcelas) { const x = de.get(p.id); m.set(p.id, !x ? fuera : x.porHa != null ? { color: t.de(x.porHa), dice: `${fmt(Math.round(x.porHa))} por hectárea`, valor: x.porHa } : { color: GRIS, dice: `${fmt(x.costo)}; sin hectáreas no se sabe por hectárea`, valor: null }); }
    return { porParcela: m, leyenda: [...escalones(t, (v) => fmt(Math.round(v))), { color: GRIS, texto: "Sin costo en el ciclo o sin hectáreas" }], nota: `Costo directo de ${nombre} entre las hectáreas de cada parcela en ese ciclo. Más oscuro es más gastado, no peor.${aMedias}` };
  }
  if (capa === "resultado") {
    for (const p of parcelas) { const x = de.get(p.id);
      m.set(p.id, !x ? fuera : x.utilidad == null ? { color: GRIS, dice: "no se sabe lo que dejó: sin báscula ni ventas", valor: null }
        : { color: x.utilidad >= 0 ? VERDE : ROJO, valor: x.utilidadHa ?? x.utilidad, dice: x.utilidadHa != null ? `${x.utilidad >= 0 ? "dejó" : "faltaron"} ${fmt(Math.abs(Math.round(x.utilidadHa)))} por hectárea` : `${x.utilidad >= 0 ? "dejó" : "faltaron"} ${fmt(Math.abs(x.utilidad))} (sin hectáreas)` }); }
    return { porParcela: m, leyenda: [{ color: VERDE, texto: "Lo que valió la cosecha pasa del costo" }, { color: ROJO, texto: "El costo pasa de lo que valió" }, { color: GRIS, texto: "No se sabe (sin báscula ni ventas)" }],
      nota: `${nombre}: lo que valió la cosecha (salidas por báscula con precio o, si no hay, ventas registradas) menos el costo directo, entre las hectáreas.${aMedias}` };
  }
  const t = tonos([...de.values()].map(p => p.kgHa).filter(v => v != null));
  for (const p of parcelas) { const x = de.get(p.id); m.set(p.id, !x ? fuera : x.kgHa != null ? { color: t.de(x.kgHa), dice: `${fmtN(x.kgHa)} kg por hectárea`, valor: x.kgHa } : { color: GRIS, dice: x.kg ? `${fmtN(Math.round(x.kg))} kg; sin hectáreas no se sabe por hectárea` : "sin salidas por báscula en este ciclo", valor: null }); }
  return { porParcela: m, leyenda: [...escalones(t, (v) => `${fmtN(v)} kg`), { color: GRIS, texto: "Sin báscula o sin hectáreas" }], nota: `Kilos netos por báscula de ${nombre} entre las hectáreas de cada parcela en ese ciclo.` };
}
function escalones(t, decir) {
  if (!t.cortes.length) return [];
  if (t.cortes.length < 3 || t.de(t.cortes[0]) !== ESCALA[0]) return t.cortes.map(v => ({ color: t.de(v), texto: decir(v) }));
  return [{ color: ESCALA[0], texto: `Menos de ${decir(t.cortes[0])}` }, { color: ESCALA[1], texto: `Desde ${decir(t.cortes[0])}` }, { color: ESCALA[2], texto: `Desde ${decir(t.cortes[1])}` }, { color: ESCALA[3], texto: `Desde ${decir(t.cortes[2])}` }];
}
