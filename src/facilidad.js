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
