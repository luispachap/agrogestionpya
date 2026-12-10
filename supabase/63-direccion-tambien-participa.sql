-- ============================================================
--  AgroGestión — Hoja 63: Dirección también participa
--
--  Decisión de Luis (9 dic): «dale capacidades a él también de mandar y dirigir, de hacer los recorridos, solicitar
--  compras y demás… él también quiere estar involucrado en el rancho». Hasta hoy el perfil de Dirección sólo leía.
--
--  Lo que se le da, y nada más:
--    · Escribir en Mensajes y hablar con AgroGestión (`chat`: crear y corregir su mensaje al confirmar una propuesta).
--    · Mandar tareas (`tareas`: crear y corregir).
--    · Pedir compras (`solicitudes_compra`: crear y corregir; pedir no es comprar: registrar la compra sigue siendo de
--      la administración).
--    · Levantar una incidencia (`incidencias`: crear).
--    · Hacer recorridos y abrir conversaciones (`eventos`: crear; los hechos sensibles —pagos, préstamos, cierres,
--      reglas— siguen pidiendo su permiso por operación, hoja 37, y Dirección no tiene ninguno).
--    · Subir las fotos de sus recorridos (`archivos`: crear y corregir su ficha).
--
--  Y EL AGRÓNOMO VE LOS COSTOS (Luis, 9 dic: «no puede ir por la vida ciego a los costos… sería hasta insultante que
--  después de que él registre el dinero, se le esconda»). Ya leía gastos, compras, actividades y el almacén; se le
--  agrega LEER ventas, deudas con proveedores y caja chica, para que el resultado que vea sea completo y no a medias.
--  Sólo leer. Banco, socios y aportaciones siguen como están (hojas 54 y 55).
--
--  Lo que NO cambia (Dirección): no captura dinero (gastos, ingresos, caja, pagos, préstamos), no toca al personal, el almacén,
--  las parcelas ni los permisos, y no borra nada.
--  No borra ningún dato. Se puede correr las veces que haga falta. Requiere las hojas 24, 26 y 35.
-- ============================================================
update permisos_rol set crear = true
 where rol = 'dueno' and tabla in ('chat', 'tareas', 'solicitudes_compra', 'incidencias', 'eventos', 'archivos');
update permisos_rol set editar = true
 where rol = 'dueno' and tabla in ('chat', 'tareas', 'solicitudes_compra', 'archivos');

insert into permisos_rol (rol, tabla, leer, crear, editar, borrar) values
  ('agronomo', 'ingresos',  true, false, false, false),
  ('agronomo', 'creditos',  true, false, false, false),
  ('agronomo', 'cajachica', true, false, false, false)
on conflict (rol, tabla) do update set leer = true;

-- CÓMO COMPROBAR
--   select tabla, leer, crear, editar, borrar from permisos_rol
--    where rol = 'agronomo' and tabla in ('ingresos', 'creditos', 'cajachica');   → sólo leer.
--   select tabla, leer, crear, editar, borrar from permisos_rol
--    where rol = 'dueno' and (crear or editar or borrar) order by tabla;
--   → archivos, chat, solicitudes_compra y tareas: crear y editar; eventos e incidencias: sólo crear;
--     bitacora y avances_fase como estaban. Ninguna de dinero.
