-- =====================================================================
-- Asamblea en vivo · Hito 17 · Alta autónoma de asociaciones
--
-- Cómo aplicarlo: Supabase > SQL Editor > New query, pega este archivo
-- entero y pulsa Run. Debe responder «Success. No rows returned».
--
-- Una secretaría se registra con email y contraseña (Supabase Auth),
-- confirma su correo y crea su asociación con crear_mi_asociacion().
-- =====================================================================


-- Qué versión de las condiciones de uso (y del contrato de encargado, art. 28 RGPD)
-- aceptó cada usuario y cuándo. Se guarda para poder demostrarlo.
create table public.aceptaciones_condiciones (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  version text not null,
  aceptado_en timestamptz not null default now(),
  unique (user_id, version)
);
alter table public.aceptaciones_condiciones enable row level security;

-- Cada usuario solo lee lo suyo. Nadie escribe directamente: solo la función de abajo.
create policy "cada usuario lee sus aceptaciones" on public.aceptaciones_condiciones
  for select to authenticated using (user_id = auth.uid());
revoke all on public.aceptaciones_condiciones from anon, authenticated;
grant select on public.aceptaciones_condiciones to authenticated;


-- Crea la asociación del usuario que ha iniciado sesión, con las reglas de la ley
-- por defecto, y le hace su secretaría. Solo una asociación por cuenta.
create function public.crear_mi_asociacion(p_nombre text, p_version_condiciones text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
  v_version text := btrim(coalesce(p_version_condiciones, ''));
  v_usuario auth.users%rowtype;
  v_asociacion uuid;
begin
  if v_uid is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' then
    return jsonb_build_object('ok', false, 'error', 'sin_sesion');
  end if;

  select * into v_usuario from auth.users where id = v_uid;
  if not found or v_usuario.email is null or v_usuario.email_confirmed_at is null then
    return jsonb_build_object('ok', false, 'error', 'email_sin_confirmar');
  end if;

  if exists (select 1 from public.perfiles_secretaria where user_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'ya_tiene_asociacion');
  end if;

  if char_length(v_nombre) < 3 or char_length(v_nombre) > 120 then
    return jsonb_build_object('ok', false, 'error', 'nombre_no_valido');
  end if;

  if v_version = '' or char_length(v_version) > 20 then
    return jsonb_build_object('ok', false, 'error', 'condiciones_no_aceptadas');
  end if;

  -- Reglas, tema y es_demo salen de los valores por defecto de la tabla
  -- (LO 1/2002, tema crealu, es_demo false).
  insert into public.asociaciones (nombre) values (v_nombre) returning id into v_asociacion;

  insert into public.perfiles_secretaria (user_id, asociacion_id, nombre)
  values (
    v_uid,
    v_asociacion,
    left(coalesce(nullif(btrim(v_usuario.raw_user_meta_data ->> 'nombre'), ''), split_part(v_usuario.email, '@', 1)), 120)
  );

  insert into public.aceptaciones_condiciones (user_id, version) values (v_uid, v_version)
  on conflict (user_id, version) do nothing;

  return jsonb_build_object('ok', true, 'asociacion_id', v_asociacion);
end;
$$;

revoke execute on function public.crear_mi_asociacion(text, text) from public, anon;
grant execute on function public.crear_mi_asociacion(text, text) to authenticated, service_role;
