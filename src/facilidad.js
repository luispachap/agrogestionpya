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

// DESHACER LO RECIÉN CAPTURADO. Cinco minutos, sólo quien la capturó, y sólo una actividad «sola»: si movió el almacén
// (insumos), una máquina o una cosecha, deshacerla aquí dejaría eso volando, así que no se ofrece: se corrige en su
// pantalla. Deshacer no borra: la actividad queda como rechazada, con quién y por qué, y deja de contar.
export const DESHACER_MS = 5 * 60 * 1000;
export const ROLES_QUE_DESHACEN = ["trabajador", "encargado", "admin", "cuadrilla"];
// Quién la capturó es la sesión que la guardó en ESTE teléfono (un encargado captura a nombre de otros).
export function seDeshace(act, { ahora, capturadaEn, capturadaPor, sesionId, rol } = {}) {
  if (!act || !sesionId || !ROLES_QUE_DESHACEN.includes(rol)) return false;
  if (act.cancelado || act.estado === "rechazado") return false;
  if (capturadaPor !== sesionId) return false;
  if (!(capturadaEn > 0) || ahora < capturadaEn || ahora - capturadaEn > DESHACER_MS) return false;
  if ((act.insumos || []).length || act.maquinariaId || act.cosecha) return false;
  return true;
}
export function deshecha(act, { quien, ahora, capturadaEn }) {
  const min = Math.max(0, Math.round((ahora - capturadaEn) / 60000));
  return { ...act, estado: "rechazado", deshecha: true, motivoRechazo: `La deshizo quien la capturó, ${min < 1 ? "al momento" : `a los ${min} min`} de registrarla`, revisadoPor: quien, revisadoEn: new Date(ahora).toISOString() };
}

// LO QUE YA NO SE USA NO SE OFRECE, Y NO SE BORRA (Migue, 22 dic: «Carretera 1 y Tulo ya no nos las rentan»; «Gera ya
// no está»). Una parcela que se dejó de trabajar o una persona que ya no trabaja aquí queda con `activo: false`: sale de
// las listas para escoger y todo lo que ya se registró con ella sigue contando igual en reportes, costos y pagos.
export const enUso = (lista) => (Array.isArray(lista) ? lista : []).filter(p => p && p.activo !== false);
// La nave dada de alta entre los ranchos (para tener su ubicación): al checar ya está «La nave», no se ofrece dos veces.
export const esLaNave = (r, parcelas) => /^(la )?nave\b/i.test(String(r?.nombre || "").trim()) && !(parcelas || []).some(p => p?.ranchoId === r.id);
// Un rancho del que ya no se trabaja NINGUNA de sus parcelas (se dejó de rentar) tampoco se ofrece. El que no tiene parcelas sí.
export const ranchosEnUso = (ranchos, parcelas) => enUso(ranchos).filter(r => { const suyas = (parcelas || []).filter(p => p?.ranchoId === r.id); return !suyas.length || enUso(suyas).length > 0; });
// Para dejar de usarla: sólo marca, con quién y cuándo. Regresarla quita la marca y deja dicho que estuvo fuera.
export function dejarDeUsar(registro, { motivo = "", quien, hoy }) {
  if (!registro) return { ok: false, dice: "Falta decir cuál." };
  return { ok: true, registro: { ...registro, activo: false, fuera: { desde: hoy, motivo: String(motivo || "").trim(), por: quien?.nombre || "" } } };
}
export function volverAUsar(registro, { quien, hoy }) {
  if (!registro) return { ok: false, dice: "Falta decir cuál." };
  const { fuera, ...resto } = registro;
  return { ok: true, registro: { ...resto, activo: true, fueraAntes: [...(registro.fueraAntes || []), ...(fuera ? [{ ...fuera, hasta: hoy, regresoPor: quien?.nombre || "" }] : [])] } };
}
