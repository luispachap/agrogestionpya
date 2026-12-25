// EL ORIGEN DE UNA TARIMA O CAJA CON ESCANEAR SU ETIQUETA (lista de ideas del 8 dic: «cuando un cliente reclama, hoy hay
// que reconstruirlo de memoria»). La etiqueta de la estiba lleva un QR con su código; al escanearlo sale su cadena y, de
// cada parcela de origen, el ciclo, la cosecha y lo que se le aplicó en ese ciclo. Sólo junta lo que ya está registrado.
import { estaCancelado } from "./calculos.js";
import { sembradoEl, naceDeLaRaya } from "./siembras.js";

export const textoDeEstiba = (estiba) => (estiba?.codigo ? `AGRO1:E:${estiba.codigo}` : "");
export function leerEstiba(texto, estibas = []) {
  const s = String(texto || "").trim();
  const p = s.split(":");
  // También se acepta el código escrito a mano (AS-C-012), por si la etiqueta está borrosa.
  const codigo = p.length >= 3 && p[0] === "AGRO1" && p[1] === "E" ? p.slice(2).join(":") : /^AS-[A-Z]-\d+$/i.test(s) ? s.toUpperCase() : null;
  if (!codigo) return { ok: false, dice: "Ese código no es de una etiqueta de estiba." };
  const e = (estibas || []).find(x => String(x.codigo).toUpperCase() === codigo.toUpperCase());
  return e ? { ok: true, estiba: e } : { ok: false, dice: `La estiba ${codigo} no está en este aparato.` };
}

// De cada parcela de origen: el ciclo en que se cosechó (el que estaba vigente en la fecha de la estiba más vieja de la
// cadena), las aplicaciones de ese ciclo (de la siembra a la cosecha) con sus productos, y quién las aplicó.
export function origenDe({ parcelasIds = [], fechaMasVieja, parcelas = [], siembras = [], aplicaciones = [] }) {
  return [...new Set(parcelasIds)].map(pid => {
    const p = (parcelas || []).find(x => x.id === pid);
    const ciclos = (siembras || []).filter(s => s.parcelaId === pid && s.fechaSiembra && (!fechaMasVieja || s.fechaSiembra <= fechaMasVieja)).sort((a, b) => String(b.fechaSiembra).localeCompare(String(a.fechaSiembra)));
    const ciclo = ciclos[0] || null;
    const desde = ciclo?.fechaSiembra || null, hasta = fechaMasVieja || null;
    const aps = (aplicaciones || []).filter(a => a && !estaCancelado(a) && a.parcelaId === pid && (!desde || a.fecha >= desde) && (!hasta || a.fecha <= hasta))
      .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))
      .map(a => ({ fecha: a.fecha, tipo: a.tipo || "", productos: (a.productos || []).map(x => x.nombre).filter(Boolean), aplicaron: (a.ejecutores || []).map(x => x.nombre).filter(Boolean) }));
    return { parcelaId: pid, parcela: p?.nombre || "(ya no está en el catálogo)", ciclo: ciclo ? { cultivo: ciclo.cultivoNombre || "", variedad: ciclo.variedadNombre || "", siembra: sembradoEl(ciclo), cosecha: naceDeLaRaya(ciclo) && ciclo.fechaCosechaReal === ciclo.deLaRaya.hasta ? null : ciclo.fechaCosechaReal || null } : null, aplicaciones: aps, sinCiclo: !ciclo };
  });
}
