-- ============================================================
--  66 · ADMINISTRADOR DEL RANCHO (Luis, 16 dic; docs/ADMINISTRADOR-DEL-RANCHO.md)
--
--  Segregación de funciones: quien opera el dinero no administra el sistema que lo vigila.
--  El perfil `admin` (en pantalla: "Administración del rancho") ve y opera TODO lo que el superadministrador:
--  todas las tablas, todos los hechos (también la cuenta de los socios y la bodega) y todas las operaciones
--  sensibles (pagos, préstamos, cierre de semana, prestaciones, asistencia)… MENOS:
--    · cambiar las reglas del rancho (operación `cambiar_reglas`: ajustes, salario mínimo, sueldo de un socio);
--    · cerrar y reabrir el mes (operación `cerrar_mes`);
--    · lo que ya era SÓLO del superadministrador y no pasa por puede(): cuentas e invitaciones, perfiles,
--      permisos por perfil y por operación, topes de IA, fallos de la app, declarar el inicio, sellar el
--      espacio y restaurar respaldos.
--  Esas dos operaciones se le pueden OTORGAR a una cuenta de administración, como a cualquiera.
--  Lo "sólo otorgado" (mensajería, organización, banco y socios para Finanzas) sigue igual: hay que darlo.
--
--  Se CAMBIAN funciones (create or replace conserva sus permisos de ejecución); ninguna regla se quita.
--  No borra ningún dato ni cambia el perfil de nadie: eso lo hace un superadministrador desde Arranque → Cuentas.
--  Se puede correr las veces que haga falta. Requiere las hojas 24, 37, 64 y 65.
-- ============================================================

-- Antes de esta hoja el perfil `admin` no tenía nada (era el de la base anterior). Si al instalarla por PRIMERA vez
-- alguien lo tuviera, de golpe podría todo: se detiene y se dice. (Al volver a correrla ya no revisa: para entonces
-- `admin` ya significa administración del rancho.)
do $$ begin
  if to_regprocedure('fuera_del_administrador()') is null and exists (select 1 from perfiles where rol = 'admin') then
    raise exception 'Hay cuentas con el perfil viejo "admin". Antes de instalar la hoja 66, cámbialas a otro perfil.';
  end if;
end $$;

-- Las operaciones que NO vienen con ser administrador del rancho (la app tiene la misma lista: hay prueba).
create or replace function fuera_del_administrador()
returns text[] language sql immutable set search_path = public as $$
  select array['cambiar_reglas', 'cerrar_mes']::text[];
$$;
revoke execute on function fuera_del_administrador() from public, anon;
grant execute on function fuera_del_administrador() to authenticated;

-- Tablas: el administrador del rancho, igual que el superadministrador.
create or replace function puede(p_tabla text, p_accion text)
returns boolean language sql stable security definer set search_path = public
as $$
  select case
    when auth.uid() is null then false
    when (select rol from perfiles where id = auth.uid()) in ('superadmin', 'admin') then true
    else coalesce((
      select case p_accion
               when 'leer'   then pr.leer
               when 'crear'  then pr.crear
               when 'editar' then pr.editar
               when 'borrar' then pr.borrar
               else false end
      from permisos_rol pr
      join perfiles pf on pf.rol = pr.rol
      where pf.id = auth.uid() and pr.tabla = p_tabla
    ), false)
  end;
$$;

-- Operaciones sensibles: todas menos las de fuera_del_administrador(), salvo que se las hayan otorgado.
create or replace function puede_operar(p_operacion text)
returns boolean language sql stable security definer set search_path = public
as $$
  select case
    when auth.uid() is null then false
    when (select rol from perfiles where id = auth.uid()) = 'superadmin' then true
    when (select rol from perfiles where id = auth.uid()) is null then false
    when (select rol from perfiles where id = auth.uid()) = 'admin'
         and not (p_operacion = any (fuera_del_administrador())) then true
    else exists (select 1 from permisos_operacion where usuario = auth.uid() and operacion = p_operacion and revocado is null)
  end;
$$;

-- La cuenta de los socios y los hechos de la bodega: los ve también la administración del rancho.
create or replace function ve_cuenta_socios()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and (es_superadmin()
          or coalesce(mi_rol() in ('dueno', 'admin'), false)
          or exists (select 1 from permisos_operacion where usuario = auth.uid() and operacion = 'ver_cuenta_socios' and revocado is null));
$$;

create or replace function ve_evento_de_bodega(p_tipo text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and case
           when coalesce(mi_rol() = 'bodega', false) then p_tipo like 'bod\_%'
           when p_tipo like 'bod\_%' then es_superadmin() or coalesce(mi_rol() in ('dueno', 'admin'), false)
           else true
         end;
$$;

-- Se puede invitar a alguien como administración del rancho.
alter table invitaciones drop constraint invitaciones_rol_check,
  add constraint invitaciones_rol_check check (rol in ('superadmin','admin','dueno','finanzas','encargado','agronomo','bodega'));

-- CÓMO COMPROBAR
--   select fuera_del_administrador();                                   → {cambiar_reglas,cerrar_mes}
--   select pg_get_functiondef('puede_operar(text)'::regprocedure) ~ 'fuera_del_administrador';   → true
-- Ataques: pruebas/base/administrador.test.mjs
