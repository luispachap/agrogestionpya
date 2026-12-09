// LA HOJA DE PESTICIDAS POR EL RIEGO (Luis, 9 dic; es la hoja «USO DE PESTICIDAS VIA RIEGO» del Excel de Fito).
//
// Trae renglones con: semana · fecha · nombre del producto · proveedor · función · dosis (kg/ha o L/ha) · ingrediente
// activo · porcentaje. La hoja NO dice en qué parcela se aplicó, así que de aquí no sale ninguna aplicación: lo que se
// puede sacar sin inventar es el CATÁLOGO — qué productos usa, para qué son y qué ingrediente activo traen —, que es lo
// que la app necesita para avisar «el mismo ingrediente hace pocos días».
// Reglas: sólo PROPONE; un producto que ya está en el catálogo no se repite; entra sin existencia y sin costo (eso es
// del almacén); la reentrada y la carencia NO vienen en la hoja y quedan «no se sabe» hasta que se lean de la etiqueta.
import { normal } from "./nutricion.js";

const celda = (v) => (v === null || v === undefined ? "" : String(v).trim());
const num = (v) => { if (typeof v === "number") return Number.isFinite(v) ? v : null; const t = celda(v); if (!/^\d+([.,]\d+)?$/.test(t)) return null; return Number(t.replace(",", ".")); };
const TIPOS = [[/incec|insec/, "Insecticida"], [/fungi/, "Fungicida"], [/herbi/, "Herbicida"], [/bacteri/, "Bactericida"], [/acari/, "Acaricida"], [/nemati/, "Nematicida"]];
export const tipoDeFuncion = (f) => { const n = normal(f); if (!n) return ""; const t = TIPOS.find(([re]) => re.test(n)); return t ? t[1] : "Otro"; };

export function leerPesticidas(hojas = []) {
  const porNombre = new Map(), hojasLeidas = [];
  for (const h of hojas) {
    const filas = h.filas || [];
    let col = null, leyo = false;
    for (const f of filas) {
      const fila = f || [];
      const cNom = fila.findIndex(v => /^nombre de(l)? producto/.test(normal(v)));
      if (cNom >= 0) {
        const busca = (re) => fila.findIndex(v => re.test(normal(v)));
        col = { nombre: cNom, funcion: busca(/^funcion/), kg: busca(/^dosis.*kg/), l: busca(/^dosis.*l/), ia: busca(/^ingrediente activo/), pct: busca(/^porcentaje/) };
        continue;
      }
      if (!col) continue;
      const nombre = celda(fila[col.nombre]);
      if (!nombre || /^bitacora/.test(normal(nombre))) continue;
      const kg = col.kg >= 0 ? num(fila[col.kg]) : null, l = col.l >= 0 ? num(fila[col.l]) : null;
      const ia = col.ia >= 0 ? celda(fila[col.ia]) : "", pct = col.pct >= 0 ? num(fila[col.pct]) : null, funcion = col.funcion >= 0 ? celda(fila[col.funcion]) : "";
      const k = normal(nombre), x = porNombre.get(k) || { nombre, funcion: "", tipoAgro: "", ingredienteActivo: "", dosisRec: null, unidadDosis: "", veces: 0 };
      x.veces++; leyo = true;
      if (funcion && !x.funcion) { x.funcion = funcion; x.tipoAgro = tipoDeFuncion(funcion); }
      if (ia && !x.ingredienteActivo) x.ingredienteActivo = pct > 0 && pct <= 100 ? `${ia} ${pct}%` : ia;
      if (x.dosisRec === null) { if (l > 0) { x.dosisRec = l; x.unidadDosis = "L/ha"; } else if (kg > 0) { x.dosisRec = kg; x.unidadDosis = "kg/ha"; } }
      porNombre.set(k, x);
    }
    if (leyo) hojasLeidas.push(h.nombre);
  }
  return { productos: [...porNombre.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)), hojas: hojasLeidas };
}

// Lo que se daría de alta en el catálogo, y lo que ya estaba (por nombre, sin acentos ni mayúsculas).
export function articulosDePesticidas(productos = [], inventario = []) {
  const ya = new Set((inventario || []).map(a => normal(a.nombre)));
  const nuevos = [], yaEstaban = [];
  for (const p of productos) {
    if (ya.has(normal(p.nombre))) { yaEstaban.push(p.nombre); continue; }
    nuevos.push({ nombre: p.nombre, cat: "agroquimico", emoji: "🧴", unidad: p.unidadDosis === "kg/ha" ? "kg" : "L", existencia: 0, costo_unit: 0, minimo: 0,
      tipoAgro: p.tipoAgro || "", paraQueSirve: p.tipoAgro === "Otro" ? p.funcion : "", ingredienteActivo: p.ingredienteActivo || "", dosisRec: p.dosisRec ?? "", unidadDosis: p.unidadDosis || "L/ha", deHojaDeExcel: true });
  }
  return { nuevos, yaEstaban };
}
