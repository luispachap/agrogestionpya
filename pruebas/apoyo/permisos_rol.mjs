// Lo que cada perfil puede hacer en cada tabla, tal como queda en una base armada con las hojas SQL (todas sus altas y
// cambios ya aplicados). Lo lee la nube de imitación para negar lo que la base niega.
//   node pruebas/apoyo/permisos_rol.mjs   → { rol: { tabla: { leer, crear, editar, borrar, solo_cambia, nunca_toca, borra_lo_suyo } } }
// La letra chica (hoja 60): `solo_cambia` = al corregir sólo cambian esos campos; `nunca_toca` = campos que ese perfil no
// pone ni cambia; `borra_lo_suyo` = borra sólo lo que subió su cuenta.
import { armarBase, verdad } from "../base/base.mjs";
const db = await armarBase();
const filas = await verdad(db, "select rol, tabla, leer, crear, editar, borrar, solo_cambia, nunca_toca, borra_lo_suyo from permisos_rol order by rol, tabla");
const r = {};
for (const f of filas) (r[f.rol] ||= {})[f.tabla] = { leer: f.leer, crear: f.crear, editar: f.editar, borrar: f.borrar, solo_cambia: f.solo_cambia, nunca_toca: f.nunca_toca, borra_lo_suyo: f.borra_lo_suyo };
// Las tablas cuya regla de ALTA acepta además el renglón que ya existe de quien puede corregirlo (hoja 60: parcelas).
// Sin eso, quien corrige y no da de alta no podría subir «encima de lo que haya», que es como sube la app.
const alta = await verdad(db, "select tablename from pg_policies where schemaname = 'public' and cmd = 'INSERT' and with_check ~ 'editar' order by 1");
r._alta_acepta_corregir = alta.map(f => f.tablename);
console.log(JSON.stringify(r));
