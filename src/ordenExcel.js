// LA ORDEN SEMANAL DE EXCEL (Luis, 9 dic: «lo que no está hecho… hazlo»; es la hoja «sem. NN» de Fito).
//
// Su hoja trae un cuadro por parcela, acomodados uno junto al otro y en varios pisos:
//
//      Fertirriego en el cultivo: AJO            Superficie en Ha: 7
//      Parcela: R4        Fecha: 07/12/2026
//      Fertilizantes:   Dosis kg/ha   Fertilizante total:   Productos Extras:   Dosis/ha: Lt o Kg   Producto total
//      Fosfonitrato         25            175                  serenade              3
//      MAP                  25            175
//
// Aquí sólo se LEE y se PROPONE. Reglas:
//   · No inventa: de un cuadro se toma lo que tiene dosis mayor que cero; un cuadro sin nada se cuenta y no se pasa.
//   · La parcela se propone sólo si el nombre escrito casa con UNA parcela («R4» = Rancho 4, «53» = El 53);
//     «GÜERO(52)» con dos Güeros no se escoge: lo dice la persona.
//   · Las hectáreas de la hoja NO cambian las de la parcela solas: se enseñan y la persona decide.
//   · Los «extras» (lo que va por el riego y no es fertilizante) vienen sin decir si son litros o kilos: se enseñan
//     aparte y sólo pasan a la orden si la persona dice la unidad.
//   · El cuadro de existencias de la hoja («en stock») no se lee: la existencia la lleva el almacén.
// Puro: no escribe nada. Lo que pasa a la orden se revisa y se guarda con la orden de siempre (`nutri_orden`).
import { fechaDeExcel, normal } from "./nutricion.js";

const celda = (v) => (v === null || v === undefined ? "" : String(v).trim());
const num = (v) => { if (v === null || v === undefined || v === "") return null; if (typeof v === "number") return Number.isFinite(v) ? v : null; const x = Number(String(v).trim().replace(",", ".")); return Number.isFinite(x) ? x : null; };
const esRotulo = (v) => /^(parcela|fecha|superficie en ha|fertilizantes|dosis|fertilizante total|productos? extras?|producto total|fertiliriego|fertirriego|numero de semana|totales?)\b/.test(normal(v));

// `hojas` = [{ nombre, filas }] como salen del Excel.
export function leerOrdenSemanal(hojas = []) {
  const ordenes = [], noSon = [];
  for (const h of hojas) {
    const filas = h.filas || [], bloques = [];
    let vacios = 0, semana = null;
    for (let r = 0; r < filas.length; r++) {
      const f = filas[r] || [];
      for (let c = 0; c < f.length; c++) {
        if (semana === null && /^numero de semana/.test(normal(f[c]))) semana = num(f[c + 1]);
        if (normal(f[c]) !== "parcela") continue;
        const escrita = celda(f[c + 1]);
        // La fecha, en ese mismo renglón, a la derecha y antes del siguiente cuadro.
        let fecha = null;
        for (let k = c + 2; k <= c + 5; k++) if (normal(f[k]) === "fecha") { fecha = fechaDeExcel(f[k + 1]); break; }
        // El renglón de encabezados («Fertilizantes:») está debajo; arriba, el cultivo y la superficie.
        let re = -1;
        for (let k = r + 1; k <= r + 3 && re < 0; k++) if (/^fertilizantes/.test(normal((filas[k] || [])[c]))) re = k;
        if (re < 0) continue;
        const enc = filas[re] || [];
        let cExtra = -1;
        for (let k = c + 1; k <= c + 6; k++) if (/^productos? extras?/.test(normal(enc[k]))) { cExtra = k; break; }
        const ancho = cExtra >= 0 ? cExtra + 3 : c + 3;
        let hectareas = null, cultivo = "";
        for (let k = r - 1; k >= Math.max(0, r - 2); k--) {
          const a = filas[k] || [];
          for (let j = c; j < ancho; j++) {
            if (/^superficie en ha/.test(normal(a[j]))) { const v = num(a[j + 1]); if (v > 0) hectareas = v; }
            else if (!cultivo && celda(a[j]) && !esRotulo(a[j]) && num(a[j]) === null && j > c) cultivo = celda(a[j]);
          }
          if (hectareas !== null || cultivo) break;
        }
        const productos = [], extras = [];
        for (let i = re + 1; i < filas.length; i++) {
          const g = filas[i] || [], nombre = celda(g[c]);
          if (esRotulo(g[c]) || normal(g[c]) === "parcela") break;
          const nombreExtra = cExtra >= 0 ? celda(g[cExtra]) : "";
          if (!nombre && !nombreExtra) { if (i > re + 1) break; continue; }
          const d = num(g[c + 1]);
          if (nombre && d !== null && d > 0) productos.push({ nombre, dosis: d, unidad: "kg/ha" });
          if (nombreExtra && !esRotulo(nombreExtra) && num(nombreExtra) === null) { const de = num(g[cExtra + 1]); if (de !== null && de > 0) extras.push({ nombre: nombreExtra, dosis: de }); }
        }
        if (!productos.length && !extras.length) { vacios++; continue; }
        bloques.push({ parcelaEscrita: escrita, cultivo, fecha, hectareas, productos, extras, renglon: r + 1 });
      }
    }
    if (bloques.length) ordenes.push({ hoja: h.nombre, semana, fecha: bloques.map(b => b.fecha).filter(Boolean).sort().pop() || null, bloques, vacios });
    else noSon.push({ hoja: h.nombre, dice: vacios ? "tiene la forma de la orden semanal pero ningún cuadro con dosis" : "no trae cuadros de «Parcela:» con sus «Fertilizantes:»" });
  }
  return { ordenes, noSon };
}

// A cuál parcela de la app se refiere lo escrito. Sólo cuando casa con UNA; si no, null (lo dice la persona).
export function proponerParcela(escrita, parcelas = []) {
  const n = normal(escrita);
  if (!n) return null;
  const con = (prueba) => { const c = parcelas.filter(p => prueba(normal(p.nombre), normal(p.clave))); return c.length === 1 ? c[0].id : null; };
  const exacta = con((nom, cl) => nom === n || (cl && cl === n));
  if (exacta) return exacta;
  let m = /^r ?(\d+)$/.exec(n); if (m) return con(nom => nom === `rancho ${m[1]}`);
  m = /^sf ?(\d+)$/.exec(n); if (m) return con(nom => nom === `san felipe ${m[1]}`);
  m = /^(\d+)$/.exec(n); if (m) return con(nom => nom.split(" ").includes(m[1]) && nom.split(" ").length <= 2);
  return null;
}

// Los renglones para la orden, de los cuadros que ya tienen parcela. `unidadDeExtra` = { "<renglón>|<nombre>": "L/ha" | "kg/ha" }
// para los extras que la persona dijo en qué se miden; los demás no pasan.
export function renglonesDeOrdenExcel(bloques = [], unidadDeExtra = {}) {
  const renglones = [], sinParcela = [];
  for (const b of bloques) {
    if (!b.parcelaId) { sinParcela.push(b.parcelaEscrita || `renglón ${b.renglon}`); continue; }
    for (const p of b.productos) renglones.push({ parcelaId: b.parcelaId, insumoId: null, nombre: p.nombre, dosis: p.dosis, unidad: "kg/ha" });
    for (const x of b.extras) { const u = unidadDeExtra[`${b.renglon}|${x.nombre}`]; if (u === "L/ha" || u === "kg/ha") renglones.push({ parcelaId: b.parcelaId, insumoId: null, nombre: x.nombre, dosis: x.dosis, unidad: u }); }
  }
  return { renglones, sinParcela };
}

// Las hectáreas que dice la hoja para parcelas que en la app no las tienen: sólo se PROPONEN.
export function hectareasDeLaHoja(bloques = [], parcelas = []) {
  const vistas = new Map();
  for (const b of bloques) {
    if (!b.parcelaId || !(b.hectareas > 0)) continue;
    const p = parcelas.find(x => x.id === b.parcelaId);
    if (!p || Number(p.hectareas) > 0) continue;
    const ya = vistas.get(p.id);
    if (ya && ya.hectareas !== b.hectareas) { ya.distintas = true; continue; }
    vistas.set(p.id, { parcelaId: p.id, parcela: p.nombre, hectareas: b.hectareas, distintas: false });
  }
  return [...vistas.values()].filter(x => !x.distintas);
}
