// ════════════════════════════════════════════════════════════════════════
//  SALARIOS MÍNIMOS — el catálogo oficial, año por año
//
//  El salario mínimo lo fija cada diciembre la Comisión Nacional de los
//  Salarios Mínimos (CONASAMI) y se publica en el Diario Oficial de la
//  Federación (DOF). Hay dos: el GENERAL (el resto del país; Zacatecas y
//  Aguascalientes están aquí) y el de la ZONA LIBRE DE LA FRONTERA NORTE.
//
//  Reglas de este archivo:
//   · Un cálculo usa el salario mínimo VIGENTE EN SU FECHA, no el de hoy.
//   · Los valores anteriores no se pisan: el histórico se conserva.
//   · No se inventa: si el año de la fecha todavía no está en el catálogo, la
//     respuesta es «no sé» (monto: null) y lo que dependa de él queda por revisar.
//     Nunca se usa el del año pasado como si siguiera vigente.
//   · Se actualiza con un evento (`salario_minimo`, sensible: permiso
//     «cambiar las reglas»), con su fuente en el DOF, su evidencia (liga
//     oficial o foto/PDF), quién y cuándo. `alertaDeSalarioMinimo` avisa
//     cuando falta el del año en curso o, en diciembre, el del siguiente. Corregir un año es
//     otro evento para la misma fecha: gana el más reciente y queda el anterior.
//
//  `verificado` dice contra qué se cotejó cada renglón de fábrica (19 nov 2026; el de 2027, el 23 de diciembre de 2026 en
//  sidof.segob.gob.mx/notas/docFuente/5808309):
//    "texto"   se leyó el importe en el texto de la resolución oficial (DOF)
//    "tabla"   la publicación en el DOF está confirmada; el importe se cotejó
//              con una reproducción de la tabla de CONASAMI, no con el texto
// ════════════════════════════════════════════════════════════════════════
import { nuevoEvento, vigentes, negado } from "./eventos.js";

export const T_SALARIO_MINIMO = "salario_minimo";
export const ZONAS = { general: "General (resto del país)", frontera: "Zona Libre de la Frontera Norte" };
const R = "Resolución del H. Consejo de Representantes de la CONASAMI";
export const CATALOGO_OFICIAL = [
  { desde: "2019-01-01", general: 102.68, frontera: 176.72, fuente: `${R}, DOF 26/12/2018`, verificado: "texto" },
  { desde: "2020-01-01", general: 123.22, frontera: 185.56, fuente: `${R}, DOF de diciembre de 2019`, verificado: "texto" },
  { desde: "2021-01-01", general: 141.70, frontera: 213.39, fuente: `${R}, DOF de diciembre de 2020`, verificado: "texto" },
  { desde: "2022-01-01", general: 172.87, frontera: 260.34, fuente: `${R}, DOF 08/12/2021`, verificado: "tabla" },
  { desde: "2023-01-01", general: 207.44, frontera: 312.41, fuente: `${R}, DOF 07/12/2022`, verificado: "texto" },
  { desde: "2024-01-01", general: 248.93, frontera: 374.89, fuente: `${R}, DOF 12/12/2023`, verificado: "tabla" },
  { desde: "2025-01-01", general: 278.80, frontera: 419.88, fuente: `${R}, DOF 19/12/2024`, verificado: "texto" },
  { desde: "2026-01-01", general: 315.04, frontera: 440.87, fuente: `${R}, DOF de diciembre de 2025`, verificado: "texto" },
  { desde: "2027-01-01", general: 348.12, frontera: 462.91, fuente: `${R}, DOF 21/12/2026`, verificado: "texto" },
];
const limpio = (s) => String(s || "").trim();
const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || "");
const centavos = (n) => Math.round(Number(n) * 100) / 100;

// El catálogo vigente: lo de fábrica más lo capturado. Para una misma fecha de inicio gana lo capturado más reciente;
// lo que quedó sustituido se conserva en `anteriores`.
export function catalogoDe(eventos = []) {
  const por = new Map(CATALOGO_OFICIAL.map(c => [c.desde, { ...c, origen: "fabrica", anteriores: [] }]));
  for (const e of vigentes(eventos).filter(e => e.tipo === T_SALARIO_MINIMO).sort((a, b) => a.cuando.localeCompare(b.cuando))) {
    const antes = por.get(e.datos.desde);
    por.set(e.datos.desde, { desde: e.datos.desde, general: e.datos.general, frontera: e.datos.frontera, fuente: e.datos.fuente, liga: e.datos.liga || "", evidencia: e.datos.evidencia || null, nota: e.datos.nota || "", porConfirmar: !!e.datos.porConfirmar, origen: "capturado", evento: e.id, por: e.quien?.nombre || "", capturado: e.fecha,
      anteriores: antes ? [...antes.anteriores, { general: antes.general, frontera: antes.frontera, fuente: antes.fuente, origen: antes.origen, por: antes.por || "", capturado: antes.capturado || "" }] : [] });
  }
  return [...por.values()].sort((a, b) => a.desde.localeCompare(b.desde));
}

// El salario mínimo por día vigente en una fecha. `monto: null` = no se sabe (y `dice` explica qué falta).
export function salarioMinimoEn(fecha, zona = "general", eventos = []) {
  const z = ZONAS[zona] ? zona : "general";
  if (!esFecha(fecha)) return { monto: null, zona: z, dice: "Falta la fecha para saber qué salario mínimo aplica." };
  const cat = catalogoDe(eventos), r = cat.filter(c => c.desde <= fecha).pop();
  if (!r) return { monto: null, zona: z, dice: `El catálogo de salarios mínimos empieza en ${cat[0].desde.slice(0, 4)}; no tiene el de ${fecha.slice(0, 4)}.` };
  // El salario mínimo cambia cada 1 de enero. Si el renglón que tocaría es de un año anterior, falta capturar el de ese año.
  if (r.desde.slice(0, 4) !== fecha.slice(0, 4)) return { monto: null, zona: z, dice: `Falta capturar el salario mínimo oficial de ${fecha.slice(0, 4)} (el último del catálogo es el de ${r.desde.slice(0, 4)}). No se usa el anterior como si siguiera vigente.` };
  if (!(r[z] > 0)) return { monto: null, zona: z, dice: `El catálogo no tiene el importe de «${ZONAS[z]}» para ${fecha.slice(0, 4)}.` };
  return { monto: r[z], zona: z, desde: r.desde, fuente: r.fuente, origen: r.origen, verificado: r.verificado || null, dice: "" };
}

// ¿Falta un salario mínimo? Dos casos, y ninguno se resuelve solo:
//   urgente  no está el del año EN CURSO: lo que dependa de él ya no se puede calcular;
//   aviso    ya es diciembre y no está el del año que viene (la CONASAMI lo resuelve y el DOF lo publica en diciembre).
// Nunca propone un importe: sólo dice que falta y de dónde tiene que salir.
export function alertaDeSalarioMinimo(hoy, zona = "general", eventos = []) {
  if (!esFecha(hoy)) return null;
  const anio = Number(hoy.slice(0, 4)), este = salarioMinimoEn(hoy, zona, eventos);
  const deDonde = "Se captura con los importes de la resolución de la CONASAMI publicada en el Diario Oficial de la Federación; no se usa el del año anterior.";
  if (este.monto == null) return { nivel: "urgente", anio, dice: `Falta el salario mínimo oficial de ${anio}. Mientras no esté, la prima de antigüedad de una baja queda por revisar. ${deDonde}` };
  if (hoy.slice(5, 7) === "12" && salarioMinimoEn(`${anio + 1}-01-01`, zona, eventos).monto == null)
    return { nivel: "aviso", anio: anio + 1, dice: `Falta el salario mínimo oficial de ${anio + 1}, que empieza a regir el 1 de enero. ${deDonde}` };
  return null;
}

const OFICIAL = /^https:\/\/([a-z0-9-]+\.)*(dof\.gob\.mx|sidof\.segob\.gob\.mx|gob\.mx)(\/|$)/i;
// Agregar un año (o corregir uno). Pide la publicación oficial de donde sale Y su evidencia:
// la liga a la publicación en un sitio oficial (dof.gob.mx, sidof.segob.gob.mx, gob.mx) o una foto o PDF de ella.
export function capturarSalarioMinimo({ permitido, eventos = [], desde, general, frontera, fuente, liga = "", evidencia = null, nota = "", quien, cuando, fecha, azar }) {
  { const no = negado(quien, permitido, "El catálogo de salarios mínimos lo actualiza un administrador."); if (no) return { ok: false, dice: no }; }
  if (!esFecha(desde)) return { ok: false, dice: "Falta desde qué fecha rige." };
  const g = centavos(general), f = centavos(frontera);
  if (!(g > 0)) return { ok: false, dice: "Falta el salario mínimo general por día." };
  if (!(f > 0)) return { ok: false, dice: "Falta el salario mínimo por día de la Zona Libre de la Frontera Norte." };
  if (f < g) return { ok: false, dice: "El de la frontera norte no puede ser menor que el general. Revisa los dos importes." };
  if (limpio(fuente).length < 8) return { ok: false, dice: "Falta la publicación oficial de donde sale (por ejemplo: «Resolución de la CONASAMI, DOF del 9 de diciembre de 2026»)." };
  // ANUNCIADO, FALTA EL DOF (Luis, 10 dic: «no lo han publicado en el DOF y quiere del DOF»). La CONASAMI lo resuelve y el
  // gobierno lo anuncia días antes de que salga en el Diario Oficial; el 1 de enero rige igual. Se deja capturar con el
  // anuncio y su liga (o foto), marcado «anunciado, falta el DOF» (`porConfirmar`), y vale para las cuentas. Cuando salga en
  // el DOF se vuelve a capturar con esa publicación: lo anunciado queda como historial.
  const delDof = /dof|diario oficial/i.test(fuente);
  if (delDof && limpio(liga) && !OFICIAL.test(limpio(liga))) return { ok: false, dice: "La liga tiene que ser de un sitio oficial (dof.gob.mx, sidof.segob.gob.mx o gob.mx). Si la tienes de otro lado, mejor sube una foto o el PDF de la publicación." };
  if (!delDof && limpio(liga) && !/^https:\/\/\S+$/i.test(limpio(liga))) return { ok: false, dice: "La liga tiene que empezar con https://." };
  if (!limpio(liga) && !evidencia) return { ok: false, dice: delDof ? "Falta la evidencia: la liga a la publicación en el Diario Oficial, o una foto o PDF de ella." : "Falta la evidencia: la liga del anuncio (de preferencia de gob.mx), o una foto o PDF de él." };
  const cat = catalogoDe(eventos), mismo = cat.find(c => c.desde === desde), previo = cat.filter(c => c.desde < desde).pop(), avisos = [];
  if (!delDof) avisos.push("Queda como anunciado: falta su publicación en el Diario Oficial. Vale para las cuentas desde ya; cuando salga, vuelve a capturarlo con esa publicación.");
  if (mismo && mismo.general === g && mismo.frontera === f && (!delDof || !mismo.porConfirmar)) return { ok: false, dice: "Ese año ya está en el catálogo con esos mismos importes." };
  if (mismo) avisos.push(`Ya había importes para esa fecha (${mismo.general} y ${mismo.frontera}). Quedan como historial; desde ahora valen los nuevos.`);
  if (previo && g < previo.general) avisos.push(`El general que capturaste (${g}) es menor que el del periodo anterior (${previo.general}). Se guarda; revisa que no sea un error de dedo.`);
  if (previo && g > previo.general * 1.5) avisos.push(`El general que capturaste (${g}) sube más de 50 % contra el anterior (${previo.general}). Se guarda; revisa que no sea un error de dedo.`);
  return { ok: true, avisos, evento: nuevoEvento({ tipo: T_SALARIO_MINIMO, cuando, fecha, quien, azar, datos: { desde, general: g, frontera: f, fuente: limpio(fuente), ...(delDof ? {} : { porConfirmar: true }), ...(limpio(liga) ? { liga: limpio(liga) } : {}), ...(evidencia ? { evidencia } : {}), nota: limpio(nota) } }) };
}
