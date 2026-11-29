// QUE SEA FÁCIL CAPTURAR (Luis, 28 nov). Lo que se puede decidir sin pantalla: cuándo una lista necesita buscador,
// si un renglón coincide con lo que se escribió, y qué se dice de una parcela sin enseñar datos que no tiene.
const llano = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// Con más de ocho opciones ya no caben en una pantalla del teléfono: se ofrece buscar.
export const DESDE_CUANTOS_SE_BUSCA = 8;
export const pideBuscador = (lista) => (lista || []).length > DESDE_CUANTOS_SE_BUSCA;

// «sn fel 2» encuentra «San Felipe 2»: sin acentos, sin importar el orden, cada palabra por su inicio o por dentro.
export function coincide(busca, ...textos) {
  const palabras = llano(busca).split(" ").filter(Boolean);
  if (!palabras.length) return true;
  const donde = llano(textos.filter(Boolean).join(" "));
  return palabras.every(p => donde.includes(p));
}

// Lo que se dice debajo del nombre de una parcela: su rancho, su cultivo y su superficie — sólo lo que se sabe.
// (Con los datos de arranque salía «undefined · undefined ha».)
export function subDeParcela(p, ranchos) {
  const rancho = (ranchos || []).find(r => r.id === p?.ranchoId)?.nombre;
  const ha = Number(p?.hectareas);
  return [rancho && rancho !== p?.nombre ? rancho : "", p?.cultivo || "", ha > 0 ? `${ha} ha` : ""].filter(Boolean).join(" · ");
}

// El renglón de una parcela en una lista para escoger: su nombre y, sólo si se sabe, rancho · cultivo · hectáreas.
// (Con los datos de arranque salía «SAN FELIPE 1 — » con la raya colgando y «( ha)».)
export const rotuloDeParcela = (p, ranchos) => { const sub = subDeParcela(p, ranchos); return `${p?.nombre || ""}${sub ? " — " + sub : ""}`; };

// «Igual que la última vez»: lo último que hizo ESA persona (su parcela y su actividad), para ofrecerlo de un toque.
// Sólo llena la captura; la persona todavía revisa y confirma. No se ofrece lo cancelado ni una parcela que ya no existe.
export function ultimaDe(actividades, parcelas, personaId) {
  if (!personaId) return null;
  const suyas = (actividades || []).filter(a => a && !a.cancelado && a.registradoPor?.id === personaId && a.parcelaId && a.tipo && !a.pendienteAprobacion);
  if (!suyas.length) return null;
  const llave = (a) => `${a.fecha || ""}|${a.capturado || a._actualizado || ""}`;
  const u = suyas.reduce((m, a) => (llave(a) >= llave(m) ? a : m));
  const parcela = (parcelas || []).find(p => p.id === u.parcelaId);
  return parcela ? { parcelaId: u.parcelaId, parcela: parcela.nombre, tipo: u.tipo, fecha: u.fecha || "" } : null;
}

// Las horas de siempre, de un toque (la barra sigue para las demás).
export const HORAS_RAPIDAS = [4, 6, 8, 10];
