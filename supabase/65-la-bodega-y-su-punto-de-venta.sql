-- ============================================================
--  65 · LA BODEGA Y SU PUNTO DE VENTA (Luis, 12–13 dic; docs/POS.md)
--
--  El punto de venta de la bodega vive dentro de AgroGestión. Quien manda en la bodega vende, cambia precios y
--  cancela sin pedir autorización: todo queda con su nombre. Para eso hace falta un PERFIL propio, `bodega`, que:
--    · sólo ve, sube y corrige los hechos de la bodega (los eventos `bod_*`): productos, precios, clientes y ventas;
--    · NO ve nada del rancho: ni la gente, ni los pagos, ni los costos, ni las parcelas, ni los mensajes;
--    · puede subir archivos (los comprobantes de sus gastos, en la etapa que sigue).
--  Y al revés: los hechos de la bodega (traen nombres de clientes y lo que deben) sólo le llegan a la
--  superadministración, a Dirección y a la bodega. A un encargado del rancho, al agrónomo o a Finanzas no les llegan.
--
--  Las ventas de la bodega NO son todavía ingresos del rancho: eso lo hará la cuenta rancho ↔ bodega.
--  No borra ningún dato. Se puede correr las veces que haga falta. Requiere las hojas 24, 26, 32, 35 y 64.
-- ============================================================
alter table perfiles drop constraint perfiles_rol_check,
  add constraint perfiles_rol_check check (rol in ('superadmin','admin','dueno','finanzas','encargado','agronomo','bodega'));
alter table permisos_rol drop constraint permisos_rol_rol_check,
  add constraint permisos_rol_rol_check check (rol in ('dueno','finanzas','encargado','agronomo','bodega'));
alter table invitaciones drop constraint invitaciones_rol_check,
  add constraint invitaciones_rol_check check (rol in ('superadmin','dueno','finanzas','encargado','agronomo','bodega'));

insert into permisos_rol (rol, tabla, leer, crear, editar, borrar) values
  ('bodega', 'eventos',  true, true, true, false),
  ('bodega', 'archivos', true, true, true, false)
on conflict (rol, tabla) do update set leer = excluded.leer, crear = excluded.crear, editar = excluded.editar, borrar = excluded.borrar;

-- ¿Esta cuenta puede ver (y subir o corregir) un hecho de ese tipo, por ser o no ser de la bodega?
create or replace function ve_evento_de_bodega(p_tipo text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and case
           when coalesce(mi_rol() = 'bodega', false) then p_tipo like 'bod\_%'
           when p_tipo like 'bod\_%' then es_superadmin() or coalesce(mi_rol() = 'dueno', false)
           else true
         end;
$$;
revoke execute on function ve_evento_de_bodega(text) from public, anon;
grant execute on function ve_evento_de_bodega(text) to authenticated;

-- Se CAMBIAN las tres reglas (no se quitan y se vuelven a poner: no hay un instante sin regla).
alter policy "leer eventos" on eventos
  using (puede('eventos', 'leer') and (tipo not like 'socio\_%' or ve_cuenta_socios()) and ve_evento_de_bodega(tipo));
alter policy "crear eventos" on eventos
  with check (puede('eventos', 'crear') and (estado = 'vigente' or restaurado is not null) and (tipo not like 'socio\_%' or ve_cuenta_socios()) and ve_evento_de_bodega(tipo));
alter policy "editar eventos" on eventos
  using (puede('eventos', 'editar') and (tipo not like 'socio\_%' or ve_cuenta_socios()) and ve_evento_de_bodega(tipo))
  with check (puede('eventos', 'editar') and (tipo not like 'socio\_%' or ve_cuenta_socios()) and ve_evento_de_bodega(tipo));

-- CÓMO COMPROBAR
--   select tabla, leer, crear, editar, borrar from permisos_rol where rol = 'bodega';      → eventos y archivos
--   select count(*) from perfiles where rol = 'bodega';                                    → las cuentas de la bodega
