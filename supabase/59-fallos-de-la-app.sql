-- ============================================================
--  AGROGESTIÓN — Los fallos de la app quedan anotados
--  Agroselectos P&A
--
--  Cuando una pantalla truena o la base rechaza un registro, antes sólo lo
--  sabía el teléfono donde pasó. Aquí cada aparato deja una FICHA del fallo:
--  qué pasó, en qué pantalla, con qué perfil y en qué versión.
--
--  No lleva lo capturado: ni el registro que no subió, ni nombres, ni
--  importes (la app limpia el mensaje antes de mandarlo, `src/fallos.js`).
--
--  Reglas:
--   · Cualquier cuenta con perfil ANOTA, y sólo a su nombre.
--   · Sólo un superadministrador LEE.
--   · Nadie cambia ni borra: lo que falló, falló.
--   · Con tope por cuenta y por día, para que un error en ciclo no llene la base.
--
--  No es un dato del rancho: no pasa por los permisos por perfil (hoja 24),
--  ni lleva lápida (30), marca de espacio (31) ni marca de nacimiento (56).
--
--  Requiere la hoja 2. Cópialo COMPLETO: Supabase → SQL Editor → Run
-- ============================================================

create table if not exists fallos (
  id        uuid primary key default gen_random_uuid(),
  recibido  timestamptz not null default now(),
  cuenta    uuid not null default auth.uid(),
  clase     text not null check (clase in ('pantalla', 'codigo', 'promesa', 'base', 'ocupado')),
  mensaje   text not null check (length(mensaje) between 1 and 500),
  pila      text not null default '' check (length(pila) <= 2000),
  donde     text not null default '' check (length(donde) <= 120),
  pagina    text not null default '' check (length(pagina) <= 60),
  perfil    text not null default '' check (length(perfil) <= 30),
  version   text not null default '' check (length(version) <= 60),
  aparato   text not null default '' check (length(aparato) <= 200),
  huella    text not null check (length(huella) between 1 and 40),
  veces     integer not null default 1 check (veces between 1 and 999),
  cuando    timestamptz not null default now()
);
create index if not exists fallos_por_huella on fallos (huella, recibido desc);
create index if not exists fallos_por_dia on fallos (cuenta, recibido desc);

-- Un error que se repite sin parar no debe llenar la base gratuita: 200 fichas por cuenta al día.
create or replace function fallos_con_tope() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.cuenta := auth.uid();
  new.recibido := now();
  if (select count(*) from fallos f where f.cuenta = new.cuenta and f.recibido > now() - interval '1 day') >= 200 then
    raise exception 'tope_de_fallos: esta cuenta ya anotó 200 fallos hoy' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists a_fallos_con_tope on fallos;
create trigger a_fallos_con_tope before insert on fallos for each row execute function fallos_con_tope();
revoke all on function fallos_con_tope() from public, anon, authenticated;

alter table fallos enable row level security;
drop policy if exists "anotar un fallo" on fallos;
drop policy if exists "leer los fallos" on fallos;
create policy "anotar un fallo" on fallos for insert with check (tiene_perfil());
create policy "leer los fallos" on fallos for select using (es_superadmin());
-- Sin política de cambio ni de borrado: lo que no está, está negado.

revoke all on fallos from anon, authenticated;
grant insert, select on fallos to authenticated;
