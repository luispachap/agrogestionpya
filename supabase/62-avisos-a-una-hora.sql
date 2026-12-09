-- ============================================================
--  HOJA 62 — AVISOS A UNA HORA (instalada el 8 dic 2026, con Luis presente)
--
--  Dos avisos que no nacen de un registro sino del reloj:
--    · resumen_dia: todos los días a las 7 de la noche (hora del rancho), a
--      Dirección y a la administración. SÓLO si ese día se registró algo.
--    · lunes: los lunes a las 8 de la mañana, a la administración.
--
--  El aviso no lleva cifras ni nombres: dice que ya está y abre el inicio de
--  la app, donde el resumen se calcula con la sesión de quien lo abre. Quién
--  lo recibe y con qué palabras lo decide la función `avisar` (nucleo.ts);
--  cada quien lo puede apagar en Mensajes → «Avisos en este teléfono».
--
--  La base sólo pone el reloj: llama a la misma función de siempre, con el
--  mismo secreto (avisos_llaves, que ninguna cuenta lee). Si no hay con qué
--  llamar, no pasa nada. No cuesta: el reloj (pg_cron) viene con la base.
--
--  La función `avisar` se volvió a desplegar antes de instalarla (versión 5).
--  Donde la base no trae reloj (la de pruebas), la hoja deja la función y no programa nada.
--  PARA QUITARLO: select cron.unschedule('agro_resumen_dia'); select cron.unschedule('agro_lunes');
-- ============================================================

create or replace function avisar_a_la_hora(p_cual text)
returns void language plpgsql security definer set search_path = public as $$
declare v record; v_dia text;
begin
  if p_cual not in ('resumen_dia', 'lunes') then return; end if;
  if to_regproc('net.http_post') is null then return; end if;
  select url, secreto into v from avisos_llaves where id = 'unico';
  if v.url is null or v.secreto is null then return; end if;
  -- El día es el del rancho, no el del servidor (que va en UTC: a las 7 de la noche de aquí ya es mañana allá).
  v_dia := to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD');
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using v.url, jsonb_build_object('programado', p_cual, 'dia', v_dia),
          jsonb_build_object('Content-Type', 'application/json', 'x-aviso-secreto', v.secreto);
exception when others then null;
end $$;

revoke execute on function avisar_a_la_hora(text) from public, anon, authenticated;

-- El reloj va en UTC y Zacatecas es UTC−6 todo el año: 7 de la noche = 01:00 UTC; lunes 8 de la mañana = lunes 14:00 UTC.
-- cron.schedule con el mismo nombre reemplaza la tarea: instalar la hoja dos veces no la duplica.
do $do$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then return; end if;
  create extension if not exists pg_cron;
  perform cron.schedule('agro_resumen_dia', '0 1 * * *', $$select public.avisar_a_la_hora('resumen_dia')$$);
  perform cron.schedule('agro_lunes', '0 14 * * 1', $$select public.avisar_a_la_hora('lunes')$$);
end $do$;
