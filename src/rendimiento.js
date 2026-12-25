// EL RENDIMIENTO: cuántos kilos dio cada parcela y cuántos por hectárea. Lo dicen Cosechas, Rendimiento por parcela, el mapa y el asistente: una sola cuenta.
//   · Dos medidas que NUNCA se suman: los kilos netos que marcó la báscula al salir y lo que quedó encajado en la corrida del ajo.
//   · Por hectárea SEMBRADA de ese cultivo, la que dice el Calendario (`hectareasDe`); si no lo dice, la de la parcela. Sin hectáreas no hay kilos por
//     hectárea: no es cero, no se sabe.
//   · Dos cosechas no van entre las mismas hectáreas: la báscula, por año; el ajo corrido, por su ciclo (lo que se corre en enero es del que se cosechó).
import { hectareasDe, rangoDeSiembra, COLA_DE_COSECHA_DIAS } from "./ciclos.js";
import { nombreDelCultivo } from "./ciclosDelRancho.js";
import { cicloDelAjo } from "./cicloAgricola.js";
import { sumarDias } from "./calculos.js";

const r3 = (x) => Math.round(x * 1000) / 1000, plano = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(), porHa = (kg, ha) => (ha > 0 && kg > 0 ? Math.round(kg / ha) : null);

// Por parcela, cultivo y año: los kilos netos que marcó la báscula y cómo se repartieron entre categorías. Una salida sin pesada completa NO cuenta (no se
// supone su peso): se dice cuántas son.
export function rendimientoPorBascula(salidas = [], parcelas = [], siembras = []) {
  const m = new Map();
  for (const s of salidas) {
    const anio = String(s.fecha || "").slice(0, 4), k = `${s.parcelaId || ""}|${plano(s.cultivo)}|${anio}`, cultivo = nombreDelCultivo(s.cultivo);
    const x = m.get(k) || { parcelaId: s.parcelaId || null, cultivo: s.cultivo || "", anio, kg: 0, salidas: 0, sinPesar: 0, sinClasificarKg: 0, cats: new Map(), suyas: new Set() }; m.set(k, x);
    // De qué siembra es: la de ese cultivo que estaba ese día, o la que se acababa de levantar.
    if (s.parcelaId) for (const q of siembras) if (q.parcelaId === s.parcelaId && nombreDelCultivo(q.cultivoNombre) === cultivo) { const { ini, fin } = rangoDeSiembra(q); if (s.fecha >= ini && s.fecha <= sumarDias(fin, COLA_DE_COSECHA_DIAS)) x.suyas.add(q); }
    if (s.neto === null || s.neto === undefined) { x.sinPesar += 1; continue; }
    x.kg = r3(x.kg + s.neto); x.salidas += 1;
    if (s.sinClasificar > 0) x.sinClasificarKg = r3(x.sinClasificarKg + s.sinClasificar);
    for (const c of s.categorias || []) x.cats.set(c.categoria, r3((x.cats.get(c.categoria) || 0) + (c.kg || 0)));
  }
  return [...m.values()].map(x => {
    const p = parcelas.find(q => q.id === x.parcelaId), { ha } = hectareasDe(p, [...x.suyas]);
    return { parcelaId: x.parcelaId, parcela: p ? p.nombre : "Sin parcela", cultivo: x.cultivo, anio: x.anio, kg: x.kg, salidas: x.salidas, sinPesar: x.sinPesar, sinClasificarKg: x.sinClasificarKg, ha, kgHa: porHa(x.kg, ha),
      categorias: [...x.cats.entries()].map(([categoria, kg]) => ({ categoria, kg, pct: x.kg > 0 ? Math.round((kg / x.kg) * 1000) / 10 : null })).sort((a, b) => b.kg - a.kg) };
  }).sort((a, b) => b.anio.localeCompare(a.anio) || b.kg - a.kg);
}

// Las corridas ya saben de qué parcela salió el ajo y cuántas cajas y kilos dio cada calibre. La que juntó varias parcelas se reparte en partes iguales, y se dice.
export function rendimientoDeCorridas(corridas = [], { parcelas = [], siembras = [] } = {}) {
  const m = new Map();
  for (const c of corridas) {
    const de = c.parcelasOrigen?.length ? c.parcelasOrigen : [null], parte = 1 / de.length, ciclo = cicloDelAjo(c.fecha, "postcosecha");
    for (const pid of de) {
      const k = `${ciclo?.fin || ""}|${pid || ""}`, x = m.get(k) || { parcelaId: pid, fin: ciclo?.fin || 0, ciclo: ciclo?.nombre || "Sin fecha", cajas: 0, kg: 0, cals: new Map(), corridas: 0, conMezcla: false }; m.set(k, x);
      x.corridas++; if (de.length > 1) x.conMezcla = true;
      for (const e of c.estibas || []) {
        const cajas = (Number(e.cajas) || 0) * parte, kg = (Number(e.neto) || 0) * parte, y = x.cals.get(e.calibre || "Otro") || { calibre: e.calibre || "Otro", cajas: 0, kg: 0 }; x.cals.set(y.calibre, y);
        x.cajas = r3(x.cajas + cajas); x.kg = r3(x.kg + kg); y.cajas = r3(y.cajas + cajas); y.kg = r3(y.kg + kg);
      }
    }
  }
  return [...m.values()].filter(x => x.cajas > 0).map(({ cals, ...x }) => {
    const p = parcelas.find(q => q.id === x.parcelaId), suyas = siembras.filter(s => s.parcelaId === x.parcelaId && nombreDelCultivo(s.cultivoNombre) === "Ajo" && cicloDelAjo(s.fechaSiembra, "cultivo")?.fin === x.fin), { ha } = hectareasDe(p, suyas);
    const calibres = [...cals.values()].sort((a, b) => String(a.calibre).localeCompare(String(b.calibre), undefined, { numeric: true }));
    return { ...x, parcela: p ? p.nombre : x.parcelaId ? "Una parcela que ya no está" : "Sin parcela ligada", ha, kgHa: porHa(x.kg, ha), calibres, comun: [...calibres].sort((a, b) => b.cajas - a.cajas)[0] || null };
  }).sort((a, b) => b.fin - a.fin || b.kg - a.kg);
}
