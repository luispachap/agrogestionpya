// QUIÉN PODRÍA SER, POR LO QUE COBRA Y CUÁNDO (23 dic). Las rayas de 2026 traen a la gente por su nombre y la bitácora de nómina, desde
// el 16 de noviembre, por como se le dice: el mismo trabajador tiene dos nombres y su historia quedaba partida («Fulanito, 25 días» en
// un año completo). Un apodo no se parece al nombre, pero la semana que se paga es la misma y las semanas de uno empiezan donde acaban
// las del otro. Aquí sólo se PROPONE, con su porqué; quién es lo dice una persona.
import { llaveDeNombre } from "./costoRaya.js";
import { sumarDinero } from "./calculos.js";
import { esPagoDeGrupo, esCuadrilla } from "./porPersona.js";

// Lo que ganó cada nombre cada semana: nombre → semana (su último día) → { monto, dias }.
export function semanasPorNombre(actividades = []) {
  const m = new Map();
  for (const a of actividades || []) {
    if (!a?._deRaya || !(Number(a.costoMO) > 0) || esPagoDeGrupo(a) || esCuadrilla(a.trabajadorNombre)) continue;
    const k = llaveDeNombre(a.trabajadorNombre), s = a._deRaya.semana?.hasta || a.fecha; if (!k) continue;
    if (!m.has(k)) m.set(k, new Map()); const x = m.get(k).get(s) || { monto: 0, dias: new Set() };
    x.monto = sumarDinero(x.monto, Number(a.costoMO)); x.dias.add(a.fecha); m.get(k).set(s, x);
  }
  return m;
}
// Lo que cobra de costumbre: el importe de semana completa que más se repite en sus últimas doce semanas (al menos tres veces).
export function semanaDeSiempre(semanas) {
  if (!semanas) return null;
  const veces = new Map(); for (const [, x] of [...semanas].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12)) { const v = Math.round(x.monto); veces.set(v, (veces.get(v) || 0) + 1); }
  const [v, n] = [...veces].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] || []; return n >= 3 ? v : null;
}
const seEnciman = (a, b) => { let n = 0; for (const s of a?.keys() || []) if (b?.has(s)) n++; return n; };

export function porLoQueCobra(nombre, { historial, trabajadores = [], ligadas = new Map() } = {}) {
  const suyas = historial?.get(nombre), cobra = semanaDeSiempre(suyas); if (!cobra) return { cobra: null, ids: [], estorban: [] };
  const nombresDe = (id) => [...ligadas].filter(([, l]) => l.trabajadorId === id).map(([n]) => n), ids = [], estorban = [];
  for (const t of trabajadores) {
    if (!t || t.activo === false || Math.abs((Number(t.sueldo_semana) || Number(t.sueldo_dia) * 6 || 0) - cobra) > 5) continue;   // la semana se redondea distinto en cada hoja
    const encima = nombresDe(t.id).filter(n => seEnciman(suyas, historial.get(n)));
    if (!encima.length) ids.push(t.id);
    // Otro nombre ya está dicho como esa persona, sale en las mismas semanas y NO cobra lo mismo: uno de los dos no es.
    else if (encima.every(n => semanaDeSiempre(historial.get(n)) !== cobra)) estorban.push({ id: t.id, nombres: encima });
  }
  return { cobra, ids, estorban };
}
// Dos nombres dichos de la MISMA persona que cobran las mismas semanas no pueden ser la misma: alguno está mal ligado.
export function nombresEncimados({ historial, ligadas = new Map() } = {}) {
  const por = new Map(); for (const [n, l] of ligadas) { if (!historial?.has(n)) continue; if (!por.has(l.trabajadorId)) por.set(l.trabajadorId, []); por.get(l.trabajadorId).push(n); }
  const sale = [];
  for (const [trabajadorId, ns] of por) for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) { const semanas = seEnciman(historial.get(ns[i]), historial.get(ns[j])); if (semanas) sale.push({ trabajadorId, nombres: [ns[i], ns[j]], semanas }); }
  return sale;
}
