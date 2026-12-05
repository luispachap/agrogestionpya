-- ============================================================
--  AgroGestión — Hoja 60: el agrónomo dice qué hay sembrado
--
--  Decisión de Luis (5 dic), después de medir el primer día: «los que deberían usarla son mis hermanos». Quien sabe
--  qué hay sembrado en cada parcela y cuántas hectáreas tiene es el agrónomo, y la base sólo le dejaba LEER parcelas y
--  siembras. El Calendario era del administrador y ese dato no llegaba nunca.
--
--  QUÉ LE DA, Y NADA MÁS
--    · SIEMBRAS: darlas de alta y corregirlas (el Calendario). El PRESUPUESTO del ciclo no es suyo: lo que mande en
--      ese campo no entra ni cambia; se queda como lo dejó la administración.
--    · Borrar una siembra: sólo las que subió SU cuenta (deshacer un error propio). Deja lápida, como todo borrado.
--    · PARCELAS: de una parcela que ya existe, sólo sus HECTÁREAS y su CULTIVO. No da de alta parcelas ni las borra, y
--      de lo demás (nombre, rancho, clave, ubicación…) lo que mande no cambia nada: se queda como estaba.
--
--  CÓMO
--    La letra chica vive junto al permiso, en la misma tabla `permisos_rol` (tres columnas nuevas), y la aplica un
--    candado de la BASE: la pantalla no es la puerta.
--      solo_cambia   — al corregir un renglón, este perfil sólo cambia estos campos; lo demás se queda como estaba.
--      nunca_toca    — campos que este perfil no pone al dar de alta ni cambia al corregir.
--      borra_lo_suyo — sin permiso de borrar en la tabla, puede borrar (con lápida) lo que subió su propia cuenta.
--    «Se queda como estaba» y no «se rechaza»: el teléfono sube el renglón entero y puede traer una copia vieja de lo
--    que no le toca (alguien le cambió el nombre a la parcela en otro aparato). Rechazarlo dejaría sus hectáreas «sin
--    subir» para siempre; ignorarlo deja entrar lo suyo y no le deja tocar lo ajeno.
--
--  A los superadministradores no los limita. No borra ningún dato. Se puede correr las veces que haga falta.
--  Requiere las hojas 24, 29, 30 y 56.
-- ============================================================

-- ── 1 · La letra chica, junto al permiso ────────────────────
alter table permisos_rol add column if not exists solo_cambia text[];
alter table permisos_rol add column if not exists nunca_toca text[];
alter table permisos_rol add column if not exists borra_lo_suyo boolean not null default false;
comment on column permisos_rol.solo_cambia is 'Al corregir un renglón que ya existe, este perfil sólo cambia estos campos (columna o llave dentro de datos). Lo demás se queda como estaba.';
comment on column permisos_rol.nunca_toca is 'Campos que este perfil no pone al dar de alta ni cambia al corregir.';
comment on column permisos_rol.borra_lo_suyo is 'Sin permiso de borrar en la tabla, puede borrar (con lápida) sólo lo que subió su propia cuenta.';

-- ── 2 · El candado que la aplica ────────────────────────────
create or replace function cuidar_campos()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  solo text[]; nunca text[]; k text;
  vieja jsonb; nueva jsonb; sale jsonb;
begin
  select pr.solo_cambia, pr.nunca_toca into solo, nunca
    from permisos_rol pr join perfiles pf on pf.rol = pr.rol
   where pf.id = auth.uid() and pr.tabla = tg_table_name;
  -- Sin letra chica para esta cuenta en esta tabla (o superadministrador, o el dueño de la base): nada que cuidar.
  if solo is null and nunca is null then return new; end if;

  nueva := to_jsonb(new);
  if jsonb_typeof(nueva->'datos') is distinct from 'object' then nueva := jsonb_set(nueva, '{datos}', '{}'::jsonb); end if;

  if tg_op = 'INSERT' then
    if nunca is not null then
      foreach k in array nunca loop
        if (nueva - 'datos') ? k then nueva := jsonb_set(nueva, array[k], 'null'::jsonb);
        else nueva := nueva #- array['datos', k]; end if;
      end loop;
      new := jsonb_populate_record(new, nueva);
    end if;
    return new;
  end if;

  vieja := to_jsonb(old);
  if jsonb_typeof(vieja->'datos') is distinct from 'object' then vieja := jsonb_set(vieja, '{datos}', '{}'::jsonb); end if;
  -- La lápida la pone borrar_registro(), que tiene su propia regla: si lo único que cambia es eso, no se toca.
  if current_setting('agro.lapida', true) = 'si'
     and (nueva - 'borrado' - 'actualizado') = (vieja - 'borrado' - 'actualizado') then
    return new;
  end if;

  if solo is not null then
    -- Todo como estaba, menos los campos nombrados (y la hora del cambio). Lo que llega vacío no borra lo que había.
    sale := jsonb_set(vieja, '{actualizado}', nueva->'actualizado');
    foreach k in array solo loop
      if (vieja - 'datos') ? k then                                           -- es una columna de la tabla
        if nueva ? k and jsonb_typeof(nueva->k) <> 'null' then sale := jsonb_set(sale, array[k], nueva->k); end if;
      elsif (nueva->'datos') ? k and jsonb_typeof(nueva->'datos'->k) <> 'null' then   -- va dentro de datos
        sale := jsonb_set(sale, array['datos', k], nueva->'datos'->k);
      end if;
    end loop;
  else
    sale := nueva;
  end if;
  if nunca is not null then
    foreach k in array nunca loop
      if (vieja - 'datos') ? k then sale := jsonb_set(sale, array[k], vieja->k);
      elsif (vieja->'datos') ? k then sale := jsonb_set(sale, array['datos', k], vieja->'datos'->k);
      else sale := sale #- array['datos', k]; end if;
    end loop;
  end if;
  new := jsonb_populate_record(new, sale);
  return new;
end $$;
-- Sólo la usa el candado de cada tabla: ninguna cuenta la llama.
revoke all on function cuidar_campos() from public, anon, authenticated;

-- ── 3 · Lo que se le da al agrónomo ─────────────────────────
update permisos_rol
   set crear = true, editar = true, nunca_toca = array['presupuesto'], borra_lo_suyo = true, actualizado = now()
 where rol = 'agronomo' and tabla = 'siembras';
update permisos_rol
   set editar = true, solo_cambia = array['cultivo', 'hectareas'], actualizado = now()
 where rol = 'agronomo' and tabla = 'parcelas';

-- El candado va en cada tabla que tenga letra chica. Su nombre empieza con «b_»: corre después de saber que es el
-- mismo registro (a_cuidar_identidad) y antes de los demás candados de la tabla. Se pone «o se reemplaza»: nunca se
-- quita para volverlo a poner (no hay un instante sin candado, y la hoja no trae ninguna orden que quite algo).
do $$
declare t text;
begin
  for t in select distinct tabla from permisos_rol where solo_cambia is not null or nunca_toca is not null loop
    if to_regclass('public.' || quote_ident(t)) is null then continue; end if;
    execute format('create or replace trigger b_cuidar_campos before insert or update on %I for each row execute function cuidar_campos()', t);
  end loop;
end $$;

-- ── 4 · Quien puede corregir y no dar de alta también sube ──
--  La app sube cada renglón «encima de lo que haya» (alta o corrección en una sola orden). Aunque el renglón ya exista
--  y la orden acabe corrigiendo, PostgreSQL revisa primero la regla de ALTA; y el agrónomo no da de alta parcelas. Sin
--  esto, sus hectáreas no subirían nunca. La regla de alta de `parcelas` acepta además el renglón que YA EXISTE de
--  quien puede corregirlo: lo que entra por ahí sólo puede acabar en una corrección (que pasa por la regla de
--  corregir y por el candado de arriba), nunca en una parcela nueva.
--  Se CAMBIA la regla que ya existe (la puso la hoja 24 con ese nombre); no se quita para volverla a poner: así no
--  hay un instante sin regla, y si un día no existiera, la hoja truena en vez de dejar dos reglas de alta.
alter policy "crear parcelas" on parcelas
  with check (
    puede('parcelas', 'crear')
    or (puede('parcelas', 'editar') and exists (select 1 from parcelas ya where ya.id = parcelas.id))
  );

-- ── 5 · Borrar lo suyo ──────────────────────────────────────
--  La misma función de la hoja 30, con dos cambios: quien no puede borrar en la tabla pero tiene `borra_lo_suyo` borra
--  sólo lo que subió su propia cuenta; y ya dice la verdad sobre si borró algo (antes contestaba «sí» siempre: contaba
--  la orden que apaga la lápida y no la que borra).
create or replace function borrar_registro(p_tabla text, p_id text)
returns boolean language plpgsql security definer set search_path = public
as $$
declare n integer; lo_suyo boolean := false; hay boolean;
begin
  if p_tabla in ('ingresos', 'egresos', 'prestamos', 'cajachica', 'creditos', 'estados_cuenta', 'archivos', 'auditoria') then
    raise exception 'Esto no se borra: se cancela';
  end if;
  if to_regclass('public.' || quote_ident(p_tabla)) is null
     or p_tabla in ('perfiles', 'permisos_rol', 'limites', 'uso_ia', 'operacion', 'invitaciones', 'preferencias', 'eventos') then
    raise exception 'Tabla desconocida';
  end if;
  if not puede(p_tabla, 'borrar') then
    select coalesce(pr.borra_lo_suyo, false) into lo_suyo
      from permisos_rol pr join perfiles pf on pf.rol = pr.rol
     where pf.id = auth.uid() and pr.tabla = p_tabla;
    if not coalesce(lo_suyo, false) then
      raise exception 'No tienes permiso para borrar en %', p_tabla using errcode = '42501';
    end if;
  end if;
  perform set_config('agro.lapida', 'si', true);
  if lo_suyo then
    execute format('update %I set borrado = now(), actualizado = now() where id = $1 and borrado is null and creado_por = $2', p_tabla) using p_id, auth.uid();
  else
    execute format('update %I set borrado = now(), actualizado = now() where id = $1 and borrado is null', p_tabla) using p_id;
  end if;
  get diagnostics n = row_count;
  perform set_config('agro.lapida', '', true);
  if lo_suyo and n = 0 then
    execute format('select exists (select 1 from %I where id = $1 and borrado is null)', p_tabla) into hay using p_id;
    if hay then
      raise exception 'Sólo puedes borrar lo que registró tu propia cuenta' using errcode = '42501';
    end if;
  end if;
  return n > 0;
end $$;

-- CÓMO COMPROBAR
--   select rol, tabla, leer, crear, editar, borrar, solo_cambia, nunca_toca, borra_lo_suyo from permisos_rol
--    where rol = 'agronomo' and tabla in ('parcelas', 'siembras');
--   → parcelas: leer y editar, solo_cambia {cultivo,hectareas} · siembras: leer, crear y editar, nunca_toca {presupuesto}, borra_lo_suyo.
--   select c.relname, tg.tgname from pg_trigger tg join pg_class c on c.oid = tg.tgrelid where tg.tgname = 'b_cuidar_campos';
--   → parcelas y siembras.
