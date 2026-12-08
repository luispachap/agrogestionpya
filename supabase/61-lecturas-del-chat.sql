-- ============================================================
--  HOJA 61 — ENVIADO, RECIBIDO Y LEÍDO EN LOS MENSAJES
--
--  (Luis, 8 dic: «confirmaciones de envío y de lectura como en el WhatsApp…
--  también para los grupos… decir si alguien leyó o no algo, si se envió o
--  no, si se recibió o no».)
--
--  Por cada persona y cada conversación se guarda HASTA QUÉ MENSAJE recibió
--  (su teléfono ya lo bajó) y hasta cuál leyó (abrió la conversación con ese
--  mensaje a la vista). Son dos marcas por persona y conversación, no un
--  renglón por mensaje: de ahí la app saca las palomitas de cada mensaje.
--
--  Reglas:
--   · Sólo los participantes de una conversación ven sus marcas (la misma
--     regla con que se leen sus mensajes: `ve_conversacion`). La general la
--     ven los que tienen mensajería.
--   · Nadie escribe la tabla directo: se marca con `marcar_lectura`, que sólo
--     deja marcar en una conversación en la que se PARTICIPA (una consulta
--     excepcional es de sólo lectura y no deja marca: quien revisa una
--     conversación ajena no aparece como que «la leyó»).
--   · Una marca nunca regresa: se queda con la más adelantada.
--   · No guarda ningún texto: sólo la hora del último mensaje recibido o leído.
--  La conversación de cada quien con AgroGestión no lleva palomitas (no hay
--  otra persona): la app no la marca.
-- ============================================================

create table if not exists chat_lecturas (
  conversacion text not null,
  miembro      text not null,        -- la persona (su identificador en la app)
  nombre       text,
  recibido     text,                 -- la hora (`cuando`) del último mensaje que su teléfono bajó
  leido        text,                 -- la del último que tuvo a la vista
  cuenta       uuid,                 -- con qué cuenta se marcó (la pone la base)
  actualizado  timestamptz not null default now(),
  primary key (conversacion, miembro)
);
alter table chat_lecturas enable row level security;
revoke all on chat_lecturas from anon, authenticated;
grant select on chat_lecturas to authenticated;

drop policy if exists "ver lecturas" on chat_lecturas;
create policy "ver lecturas" on chat_lecturas for select
  using (puede('chat', 'leer') and ve_conversacion(conversacion));
-- Sin política de alta, cambio ni borrado: sólo entra por la función.

create or replace function marcar_lectura(p_conversacion text, p_miembro text, p_nombre text, p_recibido text, p_leido text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_conv text := coalesce(nullif(trim(p_conversacion), ''), 'general');
begin
  if auth.uid() is null or not puede('chat', 'leer') then return false; end if;
  if coalesce(trim(p_miembro), '') = '' then return false; end if;
  if v_conv <> 'general' and not participa_en(v_conv) then return false; end if;
  insert into chat_lecturas as l (conversacion, miembro, nombre, recibido, leido, cuenta, actualizado)
  values (v_conv, left(p_miembro, 120), left(coalesce(p_nombre, ''), 120), nullif(left(coalesce(p_recibido, ''), 40), ''), nullif(left(coalesce(p_leido, ''), 40), ''), auth.uid(), now())
  on conflict (conversacion, miembro) do update
    set recibido = greatest(coalesce(l.recibido, ''), coalesce(excluded.recibido, '')),
        leido = greatest(coalesce(l.leido, ''), coalesce(excluded.leido, '')),
        nombre = case when excluded.nombre <> '' then excluded.nombre else l.nombre end,
        cuenta = auth.uid(), actualizado = now();
  -- Lo leído también está recibido.
  update chat_lecturas set recibido = greatest(coalesce(recibido, ''), coalesce(leido, ''))
   where conversacion = v_conv and miembro = left(p_miembro, 120) and coalesce(leido, '') > coalesce(recibido, '');
  return true;
end $$;

revoke execute on function marcar_lectura(text, text, text, text, text) from public, anon;
grant execute on function marcar_lectura(text, text, text, text, text) to authenticated;
