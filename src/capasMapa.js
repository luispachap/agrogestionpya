// LAS CAPAS DEL MAPA (Luis, 9 dic, tras ver otro programa: «dale»). El mapa pintaba las parcelas sólo por su cultivo.
// Ahora se puede escoger QUÉ dice el color: hace cuánto se revisó, hace cuánto se regó, lo gastado por hectárea o lo
// que salió por báscula por hectárea. No calcula nada nuevo: cada capa lee la cuenta que ya hace su pantalla
// (`ultimasRevisiones`, `ultimoRiego`, `costoDe` del cierre, `rendimientoPorBascula`).
//   · Lo que no se sabe va en GRIS y dice por qué («sin riego registrado», «sin hectáreas»): nunca un cero pintado.
//   · A cada quien lo suyo: la capa de dinero sólo existe para quien ya tiene Finanzas o Reportes.
//   · Días sin revisar o sin regar van de verde a rojo; dinero y kilos van de claro a oscuro (más no es «mal»).
//   · El color informa; no dice qué hacer.
import { ultimasRevisiones, REVISAR_CADA_DIAS } from "./rutina.js";
import { riegosDe, pozosDe, ultimoRiego, trabajosDeRiego } from "./riego.js";
import { salidasDe } from "./salidas.js";
import { rendimientoPorBascula } from "./rendimiento.js";
import { fmt, fmtN } from "./calculos.js";

export const GRIS = "#8a8f98", VERDE = "#35b36b", AMBAR = "#e0a83a", ROJO = "#e0564a";
export const ESCALA = ["#bfe3f5", "#6bb8e0", "#2b83b8", "#124d78"];
export const CAPAS = {
  cultivo: { nombre: "Cultivo", pantallas: null },
  revision: { nombre: "Días sin revisión", pantallas: ["visitas"] },
  riego: { nombre: "Días sin riego", pantallas: ["riego"] },
  costo: { nombre: "Gastado por hectárea este año", pantallas: ["contabilidad", "reportes"] },
  rendimiento: { nombre: "Kilos por hectárea este año", pantallas: ["rendimiento-parcelas", "salidas"] },
  // Las de un CICLO (21 dic): las arma `mapaResultados.js` con la cuenta de «Para decidir»; aquí sólo se dice quién las tiene.
  costo_ciclo: { nombre: "Costo por hectárea del ciclo", pantallas: ["contabilidad", "reportes"], deCiclo: true },
  resultado: { nombre: "Lo que dejó por hectárea", pantallas: ["contabilidad", "reportes"], deCiclo: true },
  kilos_ciclo: { nombre: "Kilos por hectárea del ciclo", pantallas: ["rendimiento-parcelas", "salidas"], deCiclo: true },
};
export const capasPara = (pantallasDelRol = []) => Object.entries(CAPAS).filter(([, c]) => !c.pantallas || c.pantallas.some(p => pantallasDelRol.includes(p))).map(([id, c]) => ({ id, nombre: c.nombre, deCiclo: !!c.deCiclo }));
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 86400000);
const porDias = (dias, cada) => (dias <= cada ? VERDE : dias <= cada * 2 ? AMBAR : ROJO);

// De una lista de cifras, los cortes para cuatro tonos (por posición, no por promedio: una parcela muy cara no aplasta
// a las demás). Con una sola cifra hay un solo tono.
export function tonos(valores) {
  const v = [...new Set(valores.filter(x => Number.isFinite(x)))].sort((a, b) => a - b);
  if (!v.length) return { de: () => GRIS, cortes: [] };
  if (v.length <= ESCALA.length) return { de: (x) => ESCALA[Math.min(ESCALA.length - 1, Math.max(0, v.indexOf(x)) + (ESCALA.length - v.length))], cortes: v };
  const cortes = [1, 2, 3].map(k => v[Math.floor((v.length * k) / 4)]);
  return { de: (x) => ESCALA[cortes.filter(c => x >= c).length], cortes };
}

// Devuelve, de cada parcela, su color y lo que dice (`porParcela`: Map id → { color, dice, valor }), la leyenda y una
// nota. `capa` que el perfil no tiene → null (el mapa se queda por cultivo).
export function capaDelMapa(capa, { parcelas = [], data = {}, hoy, pantallasDelRol = [], costoDe } = {}) {
  if (!CAPAS[capa] || capa === "cultivo" || CAPAS[capa].deCiclo) return null;
  if (!capasPara(pantallasDelRol).some(c => c.id === capa)) return null;
  const m = new Map(), eventos = data.eventos || [];
  if (capa === "revision") {
    const u = ultimasRevisiones(eventos), cada = REVISAR_CADA_DIAS;
    for (const p of parcelas) { const x = u.get(p.id); if (!x) { m.set(p.id, { color: GRIS, dice: "sin revisión registrada", valor: null }); continue; } const d = diasEntre(x.fecha, hoy); m.set(p.id, { color: porDias(d, cada), dice: d === 0 ? "revisada hoy" : `${d} día${d === 1 ? "" : "s"} sin revisión`, valor: d }); }
    return { porParcela: m, leyenda: [{ color: VERDE, texto: `Hasta ${cada} días` }, { color: AMBAR, texto: `De ${cada + 1} a ${cada * 2}` }, { color: ROJO, texto: `Más de ${cada * 2}` }, { color: GRIS, texto: "Sin revisión registrada" }], nota: "Días desde la última revisión con fotos registrada en Visitas. Sin registro no quiere decir que nadie ha ido." };
  }
  if (capa === "riego") {
    const u = new Map(ultimoRiego(riegosDe(eventos, { pozos: pozosDe(eventos), parcelas: data.parcelas || [] }), parcelas, hoy, trabajosDeRiego({ actividades: data.actividadesContables || data.actividades || [], eventos })).map(x => [x.parcelaId, x]));
    for (const p of parcelas) { const x = u.get(p.id); if (!x?.ultimo) { m.set(p.id, { color: GRIS, dice: "sin riego registrado", valor: null }); continue; } m.set(p.id, { color: porDias(x.dias, 7), dice: x.dias === 0 ? "regada hoy" : `${x.dias} día${x.dias === 1 ? "" : "s"} sin riego`, valor: x.dias }); }
    return { porParcela: m, leyenda: [{ color: VERDE, texto: "Hasta 7 días" }, { color: AMBAR, texto: "De 8 a 14" }, { color: ROJO, texto: "Más de 14" }, { color: GRIS, texto: "Sin riego registrado" }], nota: "Días desde el último riego: lo anotado en Riego y el trabajo de regar de la raya y de la tabla del día. Cada cultivo pide su riego: el color sólo dice los días." };
  }
  const anio = hoy.slice(0, 4);
  if (capa === "costo") {
    const c = costoDe ? costoDe({ desde: `${anio}-01-01`, hasta: hoy }) : { renglones: [] }, de = new Map((c.renglones || []).map(r => [r.parcelaId, r.completo]));
    const porHa = new Map(parcelas.map(p => { const ha = Number(p.hectareas) || 0, t = de.get(p.id) || 0; return [p.id, t > 0 && ha > 0 ? Math.round(t / ha) : null]; }));
    const t = tonos([...porHa.values()].filter(v => v !== null));
    for (const p of parcelas) { const v = porHa.get(p.id), tot = de.get(p.id) || 0; m.set(p.id, v !== null ? { color: t.de(v), dice: `${fmt(v)} por hectárea`, valor: v } : { color: GRIS, dice: tot > 0 ? `${fmt(tot)}; sin hectáreas no se sabe por hectárea` : "sin costo registrado", valor: null }); }
    return { porParcela: m, leyenda: [...leyendaDeTonos(t, fmt), { color: GRIS, texto: "Sin costo o sin hectáreas" }], nota: `Costo completo de ${anio} entre las hectáreas de la parcela. Más oscuro es más gastado, no peor.` };
  }
  // Dos cultivos en el mismo año, en la misma tierra: van sumados, entre las hectáreas de la parcela.
  const r = new Map(); for (const x of rendimientoPorBascula(salidasDe(eventos), data.parcelas || [], data.siembras || [])) if (x.anio === anio && x.kg > 0) {
    const y = r.get(x.parcelaId); if (!y) { r.set(x.parcelaId, x); continue; }
    const kg = y.kg + x.kg, ha = Number(parcelas.find(p => p.id === x.parcelaId)?.hectareas) || 0; r.set(x.parcelaId, { kg, kgHa: ha > 0 ? Math.round(kg / ha) : null });
  }
  const t = tonos([...r.values()].map(x => x.kgHa).filter(v => v !== null && v !== undefined));
  for (const p of parcelas) { const x = r.get(p.id); m.set(p.id, x && x.kgHa !== null && x.kgHa !== undefined ? { color: t.de(x.kgHa), dice: `${fmtN(x.kgHa)} kg por hectárea`, valor: x.kgHa } : { color: GRIS, dice: x ? `${fmtN(Math.round(x.kg))} kg; sin hectáreas no se sabe por hectárea` : "sin salidas por báscula", valor: null }); }
  return { porParcela: m, leyenda: [...leyendaDeTonos(t, (v) => `${fmtN(v)} kg`), { color: GRIS, texto: "Sin báscula o sin hectáreas" }], nota: `Kilos netos por báscula de ${anio} entre las hectáreas sembradas. Si una parcela tuvo dos cultivos en el año, van sumados.` };
}
function leyendaDeTonos(t, decir) {
  if (!t.cortes.length) return [];
  if (t.cortes.length <= ESCALA.length && t.de(t.cortes[0]) !== ESCALA[0] || t.cortes.length < 3) return t.cortes.map(v => ({ color: t.de(v), texto: decir(v) }));
  return [{ color: ESCALA[0], texto: `Menos de ${decir(t.cortes[0])}` }, { color: ESCALA[1], texto: `Desde ${decir(t.cortes[0])}` }, { color: ESCALA[2], texto: `Desde ${decir(t.cortes[1])}` }, { color: ESCALA[3], texto: `Desde ${decir(t.cortes[2])}` }];
}
