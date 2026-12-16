// VER LA APP COMO OTRO PERFIL (Luis, 14 dic: «un modo de vista para ver desde mi cuenta de superadministrador la vista de
// todos los tipos de cuenta… que sea funcional… y que por la barra de arriba pueda regresar»).
//
// Es la MISMA cuenta viendo las pantallas de otro perfil. No es entrar como otra persona:
//  · sólo la ofrece una cuenta de superadministrador, y sólo vive mientras la app está abierta (recargar regresa);
//  · lo que se capture ahí es DE VERDAD y sube con la cuenta de quien mira: la base lo valida con esa cuenta, no con el
//    perfil que se está viendo (aquí no se toca ningún permiso de la base);
//  · queda dicho quién lo capturó de verdad (`vista.de`, que `conAutor` copia a `registradoPor.porCuenta`);
//  · lo sensible (pagos, cierres, reglas) NO se ofrece en la vista: ese perfil no lo tiene por serlo.
// Puro: no lee ni escribe nada.
import { sesionDeCampo } from "./acceso.js";

// Qué perfiles se pueden ver. Los de campo son UNA persona del catálogo: hay que decir cuál.
export const PERFILES_DE_VISTA = [
  // Administración del rancho (hoja 66): todo lo del rancho menos cuentas, permisos, reglas y cierre de mes.
  { rol: "admin", nombre: "Administración del rancho" },
  { rol: "dueno", nombre: "Dirección" },
  { rol: "finanzas", nombre: "Finanzas" },
  { rol: "encargado", nombre: "Encargado" },
  { rol: "agronomo", nombre: "Agronomía" },
  { rol: "bodega", nombre: "Bodega (punto de venta)" },
  { rol: "trabajador", nombre: "Trabajador", catalogo: "trabajadores" },
  { rol: "cuadrilla", nombre: "Cuadrilla", catalogo: "cuadrillas" },
  { rol: "externo", nombre: "Externo", catalogo: "externos" },
];

export const puedeVerComo = (sesion) => !!(sesion && sesion.cuenta && sesion.superadmin && !sesion.vista);

// De quién se puede ver la pantalla en un perfil de campo: gente activa del catálogo, por nombre.
export function personasPara(rol, data) {
  const p = PERFILES_DE_VISTA.find(x => x.rol === rol);
  if (!p || !p.catalogo) return [];
  return ((data && data[p.catalogo]) || []).filter(x => x && x.id && x.activo !== false && !x._porBaja)
    .slice().sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"));
}

// La sesión con que se pinta la app mientras se ve como otro perfil.
export function sesionDeVista(real, { rol, persona = null } = {}) {
  if (!puedeVerComo(real)) return { ok: false, dice: "Sólo un superadministrador, desde su propia cuenta, puede ver la app como otro perfil." };
  const p = PERFILES_DE_VISTA.find(x => x.rol === rol);
  if (!p) return { ok: false, dice: "Ese perfil no existe." };
  const vista = { rol, perfil: p.nombre, de: { id: real.id, nombre: real.nombre || "" } };
  if (p.catalogo) {
    if (!persona || !persona.id) return { ok: false, dice: `Di de quién quieres ver la pantalla (${p.nombre.toLowerCase()}).` };
    return { ok: true, sesion: { ...sesionDeCampo(rol, persona), cuenta: true, superadmin: false, vista: { ...vista, persona: persona.nombre || "" } } };
  }
  return { ok: true, sesion: { role: rol, id: real.id, nombre: real.nombre || "", cuenta: true, superadmin: false, vista } };
}

// Lo que dice la franja de arriba.
export function textoDeVista(sesion) {
  const v = sesion && sesion.vista;
  if (!v) return "";
  const perfil = String(v.perfil || "").replace(/\s*\(.*\)$/, "");   // «Bodega (punto de venta)» no cabe en un teléfono angosto
  return v.persona ? `Viendo como ${perfil}: ${v.persona}` : `Viendo como ${perfil}`;
}
