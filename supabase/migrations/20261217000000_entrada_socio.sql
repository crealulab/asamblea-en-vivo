-- =====================================================================
-- Asamblea en vivo · Hito 8 · Entrada del socio con QR + código personal
--
-- El socio no tiene cuenta. Su móvil abre una sesión ANÓNIMA de Supabase
-- (rol authenticated, sin email) y llama a registrar_asistencia() con el
-- token del QR y su código de 6 caracteres. La función comprueba todo y
-- vincula esa sesión con su fila de participantes.
--
-- El socio nunca escribe directamente en las tablas: solo puede llamar a
-- estas funciones. Son "security definer" (se ejecutan con permisos del
-- propietario) y tienen search_path vacío para que nadie las engañe.
-- =====================================================================

-- Intentos fallidos por sesión: frena a quien pruebe códigos al azar.
create table public.intentos_acceso (
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  auth_uid uuid not null,
  fallos integer not null default 0,
  bloqueado_hasta timestamptz,
  primary key (asamblea_id, auth_uid)
);
alter table public.intentos_acceso enable row level security;
-- Sin políticas y sin permisos: solo la usan las funciones de abajo.
revoke all on public.intentos_acceso from anon, authenticated;


-- Datos públicos de la asamblea para la pantalla de entrada (antes de escribir el código).
-- Solo lo imprescindible: nada de socios ni de códigos.
create function public.info_asamblea_por_token(p_token text)
returns table (titulo text, fecha date, hora_primera time, lugar text, asociacion text, estado public.estado_asamblea)
language sql
stable
security definer
set search_path = ''
as $$
  select a.titulo, a.fecha, a.hora_primera, a.lugar, s.nombre, a.estado
  from public.asambleas a
  join public.asociaciones s on s.id = a.asociacion_id
  where a.token_qr = p_token;
$$;


-- Si este móvil ya está registrado en la asamblea, devuelve sus datos (para no pedir el código otra vez).
create function public.mi_asistencia(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'participante_id', p.id,
    'nombre', so.nombre || ' ' || so.apellidos,
    'derecho_voto', p.derecho_voto,
    'llegada_en', p.llegada_en
  )
  from public.asambleas a
  join public.participantes p on p.asamblea_id = a.id
  join public.socios so on so.id = p.socio_id
  where a.token_qr = p_token and p.auth_uid = auth.uid() and auth.uid() is not null;
$$;


-- Registra la llegada del socio. Devuelve {ok: true, ...} o {ok: false, error: '...'}.
-- No lanza excepciones para los errores normales: así se guarda el contador de intentos.
create function public.registrar_asistencia(p_token text, p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_asamblea public.asambleas%rowtype;
  v_intento public.intentos_acceso%rowtype;
  v_codigo text;
  v_part public.participantes%rowtype;
  v_nombre text;
  max_fallos constant integer := 5;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'sin_sesion');
  end if;

  select * into v_asamblea from public.asambleas where token_qr = p_token;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'enlace_no_valido');
  end if;
  if v_asamblea.estado not in ('convocada', 'en_curso') then
    return jsonb_build_object('ok', false, 'error', 'registro_cerrado');
  end if;

  -- ¿Este móvil ya estaba registrado? Entonces no hace falta el código.
  select * into v_part from public.participantes
  where asamblea_id = v_asamblea.id and auth_uid = v_uid;
  if found then
    select nombre || ' ' || apellidos into v_nombre from public.socios where id = v_part.socio_id;
    return jsonb_build_object('ok', true, 'participante_id', v_part.id, 'nombre', v_nombre, 'derecho_voto', v_part.derecho_voto);
  end if;

  select * into v_intento from public.intentos_acceso
  where asamblea_id = v_asamblea.id and auth_uid = v_uid;
  if found and v_intento.bloqueado_hasta is not null and v_intento.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'error', 'demasiados_intentos', 'hasta', v_intento.bloqueado_hasta);
  end if;

  -- Mayúsculas y sin espacios ni guiones: «abc 234» vale igual que «ABC234».
  v_codigo := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));

  select * into v_part from public.participantes
  where asamblea_id = v_asamblea.id and codigo_acceso = v_codigo and v_codigo <> '';
  if not found then
    insert into public.intentos_acceso as i (asamblea_id, auth_uid, fallos)
    values (v_asamblea.id, v_uid, 1)
    on conflict (asamblea_id, auth_uid) do update
      set fallos = case when i.bloqueado_hasta is not null then 1 else i.fallos + 1 end,
          bloqueado_hasta = null
    returning * into v_intento;
    if v_intento.fallos >= max_fallos then
      update public.intentos_acceso
        set bloqueado_hasta = now() + interval '15 minutes'
        where asamblea_id = v_asamblea.id and auth_uid = v_uid;
      return jsonb_build_object('ok', false, 'error', 'demasiados_intentos', 'hasta', now() + interval '15 minutes');
    end if;
    return jsonb_build_object('ok', false, 'error', 'codigo_incorrecto', 'quedan', max_fallos - v_intento.fallos);
  end if;

  if v_part.auth_uid is not null then
    -- El código ya se usó en otro móvil: solo la secretaría puede liberarlo.
    return jsonb_build_object('ok', false, 'error', 'codigo_ya_usado');
  end if;

  update public.participantes
    set auth_uid = v_uid, presente = true, llegada_en = coalesce(llegada_en, now())
    where id = v_part.id;
  delete from public.intentos_acceso where asamblea_id = v_asamblea.id and auth_uid = v_uid;
  insert into public.registro_eventos (asamblea_id, tipo, detalle, autor)
    values (v_asamblea.id, 'asistencia_registrada', jsonb_build_object('participante_id', v_part.id), v_uid);

  select nombre || ' ' || apellidos into v_nombre from public.socios where id = v_part.socio_id;
  return jsonb_build_object('ok', true, 'participante_id', v_part.id, 'nombre', v_nombre, 'derecho_voto', v_part.derecho_voto);
end;
$$;


-- Permisos: la info pública la puede pedir cualquiera; registrarse exige sesión (aunque sea anónima).
revoke execute on function public.info_asamblea_por_token(text) from public;
revoke execute on function public.mi_asistencia(text) from public, anon;
revoke execute on function public.registrar_asistencia(text, text) from public, anon;
grant execute on function public.info_asamblea_por_token(text) to anon, authenticated, service_role;
grant execute on function public.mi_asistencia(text) to authenticated, service_role;
grant execute on function public.registrar_asistencia(text, text) to authenticated, service_role;
