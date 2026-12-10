-- ============================================================
--  AgroGestión — Hoja 64: la cuenta de cada socio con el rancho
--
--  Decisión de Luis (10 dic): el sueldo de los socios (lo que de él paga el rancho) se genera
--  cada semana se trabaje lo que se trabaje; lo pagado y lo descontado se registran; lo que se les debe se calcula.
--  «Está bien que todos lo veamos»: lo ve la familia, y NADIE más baja estos hechos a su teléfono.
--
--  Tres tipos de hecho nuevos, sensibles como los pagos (hoja 37: la base los sella con la cuenta que los sube):
--    · socio_sueldo     cuánto gana por semana desde qué lunes      → cambiar_reglas
--    · socio_pago       lo que se le entregó                        → autorizar_pagos (pide importe)
--    · socio_descuento  lo que se le quita de una semana, con motivo → autorizar_pagos (pide importe)
--
--  QUIÉN LOS VE (y quién puede subirlos o tocarlos): `ve_cuenta_socios()`
--    · un superadministrador,
--    · Dirección, por su perfil,
--    · y una cuenta a la que un superadministrador le otorgue `ver_cuenta_socios` (Arranque → Cuentas).
--      Es SÓLO OTORGADO: ser agrónomo, encargado o finanzas no lo da.
--  Las tres reglas de la tabla `eventos` (leer, crear, editar) se CAMBIAN para agregar esa condición a los tipos
--  `socio_*`; para todos los demás tipos quedan exactamente igual. No se borra ni se mueve ningún dato.
--  Se puede correr las veces que haga falta. Requiere las hojas 24, 35, 37, 52 y 53.
-- ============================================================
insert into operaciones_sensibles (tipo, operacion, pide_importe, solo_otorgado) values
  ('socio_sueldo',            'cambiar_reglas',     false, false),
  ('socio_pago',              'autorizar_pagos',    true,  false),
  ('socio_descuento',         'autorizar_pagos',    true,  false),
  ('consulta_cuenta_socios',  'ver_cuenta_socios',  false, true)
on conflict (tipo) do update set operacion = excluded.operacion, pide_importe = excluded.pide_importe, solo_otorgado = excluded.solo_otorgado;

create or replace function ve_cuenta_socios()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and (es_superadmin()
          or coalesce(mi_rol() = 'dueno', false)
          or exists (select 1 from permisos_operacion where usuario = auth.uid() and operacion = 'ver_cuenta_socios' and revocado is null));
$$;
revoke execute on function ve_cuenta_socios() from public, anon;
grant execute on function ve_cuenta_socios() to authenticated;

-- Se CAMBIAN las tres reglas (no se quitan y se vuelven a poner: no hay un instante sin regla).
alter policy "leer eventos" on eventos
  using (puede('eventos', 'leer') and (tipo not like 'socio\_%' or ve_cuenta_socios()));
alter policy "crear eventos" on eventos
  with check (puede('eventos', 'crear') and (estado = 'vigente' or restaurado is not null) and (tipo not like 'socio\_%' or ve_cuenta_socios()));
alter policy "editar eventos" on eventos
  using (puede('eventos', 'editar') and (tipo not like 'socio\_%' or ve_cuenta_socios()))
  with check (puede('eventos', 'editar') and (tipo not like 'socio\_%' or ve_cuenta_socios()));

-- CÓMO COMPROBAR
--   select tipo, operacion, pide_importe, solo_otorgado from operaciones_sensibles where tipo like 'socio\_%' or tipo = 'consulta_cuenta_socios';
--   select usuario, otorgado from permisos_operacion where operacion = 'ver_cuenta_socios' and revocado is null;   → a quién se le dio
