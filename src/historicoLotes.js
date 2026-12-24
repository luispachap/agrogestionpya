// El histórico que dejó la importación (eventos `historico_lote`, de 400 renglones cada uno), leído renglón por renglón.
// Vive aparte de importacion.js para que el cálculo de costos no tenga que cargar todo el importador.
import { vigentes } from "./eventos.js";

export const T_HISTORICO = "historico_lote";
// Qué de lo que trajeron los documentos CUENTA en el rancho (costos, resultado y flujo): lo de la raya y su caja. Lo demás del
// histórico es sólo consulta. Una sola lista: la usa la cuenta (normalizar.js) y la pantalla que lo dice (Importar → Histórico), que
// decía «no está en los costos ni en el flujo» de todo, también de la raya (23 dic).
export const CLASES_DE_COSTO_RAYA = new Set(["raya", "raya_pago", "prestamo_raya", "raya_aguinaldo"]), CLASES_DE_CAJA_RAYA = new Set(["caja_raya"]);
export const cuentaEnElRancho = (clase) => CLASES_DE_COSTO_RAYA.has(clase) || CLASES_DE_CAJA_RAYA.has(clase);
export const CLASE_HISTORICA = { raya: "Rayas (quién hizo qué y dónde)", raya_pago: "Lo que se pagó en la raya", caja_raya: "La caja de la raya (lo que entró y lo que salió)", prestamo_raya: "Préstamos anotados en la raya", raya_aguinaldo: "Aguinaldo anotado en la raya",
  gasto: "Compras y gastos", referencia_clave: "Claves de un Excel anterior (referencia)", nomina: "Pagos al personal", combustible: "Combustible", actividad: "Actividades", venta: "Ventas", otro: "Otros comprobantes" };
export function renglonesDelHistorico(eventos = [], clases = null) {
  // Una semana de raya que volvió a entrar en otro archivo, con algo distinto: vale la última; la de antes se guarda y no cuenta. Con `clases`, de la
  // de antes sólo deja de contar eso (la bitácora vale por la raya en los días y lo pagado; la caja que sólo trae la raya sigue contando).
  const salen = [], vivos = vigentes(eventos), fuera = new Map();
  for (const e of vivos) if (e.tipo === "doc_incorporado") for (const x of e.datos?.reemplaza || []) { const k = `${x.docId}|${x.hoja}`, ya = fuera.get(k); fuera.set(k, ya === true || !x.clases ? true : new Set([...(ya || []), ...x.clases])); }
  const noCuenta = (docId, r) => { const f = r.hoja && fuera.size ? fuera.get(`${docId}|${r.hoja}`) : null; return f === true || !!f?.has(r.clase); };
  for (const e of vivos) {
    if (e.tipo !== T_HISTORICO) continue;
    (e.datos.renglones || []).forEach((r, i) => { if ((!clases || clases.has(r.clase)) && !noCuenta(e.datos.docId, r)) salen.push({ ...r, id: `${e.id}:${i}`, docId: e.datos.docId, documento: e.datos.documento, lote: e.id }); });
  }
  return salen;
}

// Qué tanto le sabe leer la app a un archivo. Sube cuando a uno ya metido se le puede leer algo más: 2 = la caja de la semana y el
// aguinaldo de la bitácora de nómina (23 dic). Lo que se metió antes no lo trae escrito: es 1.
export const LECTOR = 2;
// Los archivos ya metidos a los que les falta eso: las bitácoras que entraron con el lector de antes. Entra sólo lo que no estaba.
export function archivosPorCompletar(eventos = []) {
  const lector = new Map(), bitacoras = new Map();
  for (const e of vigentes(eventos)) {
    const d = e.datos || {};
    if (e.tipo === "doc_incorporado") lector.set(d.docId, Math.max(lector.get(d.docId) || 1, Number(d.lector) || 1));
    else if (e.tipo === T_HISTORICO && !bitacoras.has(d.docId) && (d.renglones || []).some(r => r.clase === "raya_pago" && r.dispersion != null)) bitacoras.set(d.docId, d.documento || "");
  }
  return [...bitacoras].filter(([id]) => (lector.get(id) || 1) < LECTOR).map(([docId, nombre]) => ({ docId, nombre }));
}
