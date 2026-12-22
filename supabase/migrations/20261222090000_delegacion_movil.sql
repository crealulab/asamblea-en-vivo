-- =====================================================================
-- Asamblea en vivo · Delegar el voto desde el móvil del socio
--
-- Un socio que no puede ir abre el enlace de la asamblea, se identifica
-- con el código de su tarjeta (sin marcarse presente), busca al socio que
-- le va a representar y autoriza la delegación. Queda registrada con
-- fecha y hora. La delegación cuenta cuando el representante llega a la
-- sala (igual que el quórum ya hacía) y se anula sola si llega el propio
-- socio que delegó.
--
-- Es una opción de cada asociación (Configuración), desactivada por
-- defecto: hay estatutos que exigen la autorización firmada en papel.
--
-- Todo va por funciones «security definer» con search_path vacío: el
-- móvil del socio nunca escribe directamente en las tablas.
-- =====================================================================

alter table public.asociaciones add column if not exists delegacion_movil boolean not null default false;
comment on column public.asociaciones.delegacion_movil is
  'Si los socios pueden delegar su voto desde su móvil (con su código personal).';
-- La asociación de demostración la tiene activada para enseñarla.
update public.asociaciones set delegacion_movil = true where es_demo;

alter table public.delegaciones add column if not exists origen text not null default 'papel';
alter table public.delegaciones drop constraint if exists delegaciones_origen_valido;
alter table public.delegaciones add constraint delegaciones_origen_valido check (origen in ('papel', 'movil'));
comment on column public.delegaciones.origen is
  'papel: la registró la secretaría con la autorización escrita · movil: la autorizó el socio con su código.';

-- Búsquedas de representante por móvil: frena a quien quiera recorrer el censo.
create table if not exists public.busquedas_delegacion (
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  auth_uid uuid not null,
  ventana_desde timestamptz not null default now(),
  cuenta integer not null default 0,
  primary key (asamblea_id, auth_uid)
);
alter table public.busquedas_delegacion enable row level security;
revoke all on public.busquedas_delegacion from anon, authenticated;


-- ---------------------------------------------------------------------
-- Datos públicos de la entrada: se añade si se puede delegar desde el móvil.
-- ---------------------------------------------------------------------
drop function if exists public.info_asamblea_por_token(text);

create function public.info_asamblea_por_token(p_token text)
returns table (
  titulo text,
  fecha date,
  hora_primera time,
  lugar text,
  asociacion text,
  estado public.estado_asamblea,
  tema text,
  logo_url text,
  delegacion_movil boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.titulo, a.fecha, a.hora_primera, a.lugar, s.nombre, a.estado, s.tema, s.logo_url,
    s.delegacion_movil and s.max_delegaciones > 0
  from public.asambleas a
  join public.asociaciones s on s.id = a.asociacion_id
  where a.token_qr = p_token;
$$;


-- ---------------------------------------------------------------------
-- El móvil del socio: si está en la sala, a quién representa y en quién ha delegado.
-- ---------------------------------------------------------------------
create or replace function public.mi_asistencia(p_token text)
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
    'presente', p.presente,
    'llegada_en', p.llegada_en,
    'representa', coalesce((
      select jsonb_agg(s2.nombre || ' ' || s2.apellidos order by s2.numero_socio)
      from public.delegaciones d
      join public.participantes p2 on p2.id = d.representado_id
      join public.socios s2 on s2.id = p2.socio_id
      where d.representante_id = p.id
    ), '[]'::jsonb),
    'mi_delegacion', (
      select jsonb_build_object(
        'representante', s3.nombre || ' ' || s3.apellidos,
        'origen', d.origen,
        'creada_en', d.creada_en,
        'representante_presente', p3.presente
      )
      from public.delegaciones d
      join public.participantes p3 on p3.id = d.representante_id
      join public.socios s3 on s3.id = p3.socio_id
      where d.representado_id = p.id
    )
  )
  from public.asambleas a
  join public.participantes p on p.asamblea_id = a.id
  join public.socios so on so.id = p.socio_id
  where a.token_qr = p_token and p.auth_uid = auth.uid() and auth.uid() is not null;
$$;


-- ---------------------------------------------------------------------
-- Comprueba el código de un socio con el mismo límite de intentos que la entrada.
-- Uso interno: solo la llaman las funciones de abajo.
-- Devuelve {ok: true, participante_id} o {ok: false, error, ...}.
-- ---------------------------------------------------------------------
create function public.comprobar_codigo_socio(p_asamblea uuid, p_uid uuid, p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_intento public.intentos_acceso%rowtype;
  v_codigo text;
  v_part public.participantes%rowtype;
  max_fallos constant integer := 5;
begin
  select * into v_intento from public.intentos_acceso
  where asamblea_id = p_asamblea and auth_uid = p_uid;
  if found and v_intento.bloqueado_hasta is not null and v_intento.bloqueado_hasta > now() then
    return jsonb_build_object('ok', false, 'error', 'demasiados_intentos', 'hasta', v_intento.bloqueado_hasta);
  end if;

  v_codigo := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  select * into v_part from public.participantes
  where asamblea_id = p_asamblea and codigo_acceso = v_codigo and v_codigo <> '';
  if not found then
    insert into public.intentos_acceso as i (asamblea_id, auth_uid, fallos)
    values (p_asamblea, p_uid, 1)
    on conflict (asamblea_id, auth_uid) do update
      set fallos = case when i.bloqueado_hasta is not null then 1 else i.fallos + 1 end,
          bloqueado_hasta = null
    returning * into v_intento;
    if v_intento.fallos >= max_fallos then
      update public.intentos_acceso
        set bloqueado_hasta = now() + interval '15 minutes'
        where asamblea_id = p_asamblea and auth_uid = p_uid;
      return jsonb_build_object('ok', false, 'error', 'demasiados_intentos', 'hasta', now() + interval '15 minutes');
    end if;
    return jsonb_build_object('ok', false, 'error', 'codigo_incorrecto', 'quedan', max_fallos - v_intento.fallos);
  end if;

  delete from public.intentos_acceso where asamblea_id = p_asamblea and auth_uid = p_uid;
  return jsonb_build_object('ok', true, 'participante_id', v_part.id);
end;
$$;


-- ---------------------------------------------------------------------
-- Registrar la llegada. Igual que antes, y además:
--  · un móvil que se identificó solo para delegar se marca presente al llegar
--    (y su delegación se anula sola, con el disparador que ya existía);
--  · si el código se usó en otro móvil solo para delegar (sin estar en la
--    sala), el móvil nuevo lo toma: el código es la prueba de quién es.
-- ---------------------------------------------------------------------
create or replace function public.registrar_asistencia(p_token text, p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_asamblea public.asambleas%rowtype;
  v_res jsonb;
  v_part public.participantes%rowtype;
  v_nombre text;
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

  -- ¿Este móvil ya estaba vinculado? Entonces no hace falta el código.
  select * into v_part from public.participantes
  where asamblea_id = v_asamblea.id and auth_uid = v_uid;
  if not found then
    v_res := public.comprobar_codigo_socio(v_asamblea.id, v_uid, p_codigo);
    if not (v_res ->> 'ok')::boolean then
      return v_res;
    end if;
    select * into v_part from public.participantes where id = (v_res ->> 'participante_id')::uuid;
    if v_part.auth_uid is not null and v_part.presente then
      -- El código ya se usó en otro móvil que está en la sala: solo la secretaría puede liberarlo.
      return jsonb_build_object('ok', false, 'error', 'codigo_ya_usado');
    end if;
  end if;

  if not v_part.presente or v_part.auth_uid is distinct from v_uid then
    update public.participantes
      set auth_uid = v_uid, presente = true, llegada_en = coalesce(llegada_en, now())
      where id = v_part.id;
    insert into public.registro_eventos (asamblea_id, tipo, detalle, autor)
      values (v_asamblea.id, 'asistencia_registrada', jsonb_build_object('participante_id', v_part.id), v_uid);
  end if;

  select nombre || ' ' || apellidos into v_nombre from public.socios where id = v_part.socio_id;
  return jsonb_build_object('ok', true, 'participante_id', v_part.id, 'nombre', v_nombre, 'derecho_voto', v_part.derecho_voto);
end;
$$;


-- ---------------------------------------------------------------------
-- El socio que no va se identifica con su código, sin marcarse presente.
-- ---------------------------------------------------------------------
create function public.identificar_para_delegar(p_token text, p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_asamblea public.asambleas%rowtype;
  v_activa boolean;
  v_res jsonb;
  v_part public.participantes%rowtype;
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
  select s.delegacion_movil and s.max_delegaciones > 0 into v_activa
  from public.asociaciones s where s.id = v_asamblea.asociacion_id;
  if not v_activa then
    return jsonb_build_object('ok', false, 'error', 'delegacion_movil_desactivada');
  end if;

  select * into v_part from public.participantes where asamblea_id = v_asamblea.id and auth_uid = v_uid;
  if found then
    return jsonb_build_object('ok', true, 'participante_id', v_part.id);
  end if;

  v_res := public.comprobar_codigo_socio(v_asamblea.id, v_uid, p_codigo);
  if not (v_res ->> 'ok')::boolean then
    return v_res;
  end if;
  select * into v_part from public.participantes where id = (v_res ->> 'participante_id')::uuid;
  if v_part.presente then
    return jsonb_build_object('ok', false, 'error', 'ya_presente');
  end if;
  if not v_part.derecho_voto then
    return jsonb_build_object('ok', false, 'error', 'sin_voto');
  end if;

  update public.participantes set auth_uid = v_uid where id = v_part.id;
  insert into public.registro_eventos (asamblea_id, tipo, detalle, autor)
    values (v_asamblea.id, 'socio_identificado_para_delegar', jsonb_build_object('participante_id', v_part.id), v_uid);
  return jsonb_build_object('ok', true, 'participante_id', v_part.id);
end;
$$;


-- ---------------------------------------------------------------------
-- Busca representante: mínimo 3 caracteres, como mucho 5 resultados, solo
-- socios con voto de esta asamblea que pueden representar, sin el propio socio.
-- Límite: 30 búsquedas cada 10 minutos por móvil.
-- ---------------------------------------------------------------------
create function public.buscar_representante(p_token text, p_texto text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_asamblea public.asambleas%rowtype;
  v_yo public.participantes%rowtype;
  v_busq public.busquedas_delegacion%rowtype;
  v_texto text;
  v_patron text;
  v_resultados jsonb;
begin
  select * into v_asamblea from public.asambleas where token_qr = p_token;
  if not found or v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'enlace_no_valido');
  end if;
  select * into v_yo from public.participantes where asamblea_id = v_asamblea.id and auth_uid = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sin_identificar');
  end if;

  v_texto := translate(lower(trim(coalesce(p_texto, ''))), 'áàäéèëíìïóòöúùüñç', 'aaaeeeiiiooouuunc');
  if char_length(v_texto) < 3 then
    return jsonb_build_object('ok', false, 'error', 'texto_corto');
  end if;
  v_texto := left(v_texto, 60);

  insert into public.busquedas_delegacion as b (asamblea_id, auth_uid, ventana_desde, cuenta)
  values (v_asamblea.id, v_uid, now(), 1)
  on conflict (asamblea_id, auth_uid) do update
    set cuenta = case when b.ventana_desde < now() - interval '10 minutes' then 1 else b.cuenta + 1 end,
        ventana_desde = case when b.ventana_desde < now() - interval '10 minutes' then now() else b.ventana_desde end
  returning * into v_busq;
  if v_busq.cuenta > 30 then
    return jsonb_build_object('ok', false, 'error', 'demasiadas_busquedas');
  end if;

  v_patron := '%' || regexp_replace(v_texto, '([%_\\])', '\\\1', 'g') || '%';
  select coalesce(jsonb_agg(r order by r.numero), '[]'::jsonb) into v_resultados
  from (
    select p.id, so.nombre || ' ' || so.apellidos as nombre, so.numero_socio as numero
    from public.participantes p
    join public.socios so on so.id = p.socio_id
    where p.asamblea_id = v_asamblea.id
      and p.id <> v_yo.id
      and p.derecho_voto
      and not exists (select 1 from public.delegaciones d where d.representado_id = p.id)
      and (
        translate(lower(so.nombre || ' ' || so.apellidos), 'áàäéèëíìïóòöúùüñç', 'aaaeeeiiiooouuunc') like v_patron
        or so.numero_socio = trim(p_texto)
      )
    order by so.numero_socio
    limit 5
  ) r;
  return jsonb_build_object('ok', true, 'resultados', v_resultados);
end;
$$;


-- ---------------------------------------------------------------------
-- El socio autoriza la delegación desde su móvil.
-- Mismas reglas que registrar_delegacion(), salvo que el representante
-- puede no haber llegado todavía (cuenta cuando llegue).
-- ---------------------------------------------------------------------
create function public.delegar_mi_voto(p_token text, p_representante uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_asamblea public.asambleas%rowtype;
  v_rdo public.participantes%rowtype;
  v_rte public.participantes%rowtype;
  v_activa boolean;
  v_max integer;
  v_ya integer;
  v_id uuid;
  v_nombre_rte text;
  v_nombre_rdo text;
  v_asociacion text;
begin
  select * into v_asamblea from public.asambleas where token_qr = p_token;
  if not found or v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'enlace_no_valido');
  end if;
  if v_asamblea.estado not in ('convocada', 'en_curso') then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;
  select s.delegacion_movil and s.max_delegaciones > 0, s.max_delegaciones, s.nombre into v_activa, v_max, v_asociacion
  from public.asociaciones s where s.id = v_asamblea.asociacion_id;
  if not v_activa then
    return jsonb_build_object('ok', false, 'error', 'delegacion_movil_desactivada');
  end if;

  select * into v_rdo from public.participantes where asamblea_id = v_asamblea.id and auth_uid = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sin_identificar');
  end if;
  -- Bloquea la fila del representante: dos delegaciones a la vez no pueden pasarse del límite.
  select * into v_rte from public.participantes where id = p_representante for update;
  if not found or v_rte.asamblea_id <> v_asamblea.id then
    return jsonb_build_object('ok', false, 'error', 'no_es_de_esta_asamblea');
  end if;

  if v_rdo.id = v_rte.id then
    return jsonb_build_object('ok', false, 'error', 'misma_persona');
  end if;
  if not v_rdo.derecho_voto then
    return jsonb_build_object('ok', false, 'error', 'representado_sin_voto');
  end if;
  if v_rdo.presente then
    return jsonb_build_object('ok', false, 'error', 'representado_presente');
  end if;
  if exists (select 1 from public.delegaciones where representado_id = v_rdo.id) then
    return jsonb_build_object('ok', false, 'error', 'ya_ha_delegado');
  end if;
  if exists (select 1 from public.delegaciones where representante_id = v_rdo.id) then
    return jsonb_build_object('ok', false, 'error', 'representado_representa');
  end if;
  if not v_rte.derecho_voto then
    return jsonb_build_object('ok', false, 'error', 'representante_sin_voto');
  end if;
  if exists (select 1 from public.delegaciones where representado_id = v_rte.id) then
    return jsonb_build_object('ok', false, 'error', 'representante_ha_delegado');
  end if;
  select count(*) into v_ya from public.delegaciones where representante_id = v_rte.id;
  if v_ya >= v_max then
    return jsonb_build_object('ok', false, 'error', 'limite', 'max', v_max);
  end if;

  select nombre || ' ' || apellidos into v_nombre_rte from public.socios where id = v_rte.socio_id;
  select nombre || ' ' || apellidos into v_nombre_rdo from public.socios where id = v_rdo.socio_id;

  -- Con una votación abierta, el disparador delegaciones_fijas_durante_votacion lo impide.
  begin
    insert into public.delegaciones (asamblea_id, representado_id, representante_id, origen)
      values (v_asamblea.id, v_rdo.id, v_rte.id, 'movil')
      returning id into v_id;
  exception when raise_exception then
    return jsonb_build_object('ok', false, 'error', 'votacion_abierta');
  end;
  insert into public.registro_eventos (asamblea_id, tipo, detalle, autor)
    values (v_asamblea.id, 'delegacion_registrada', jsonb_build_object(
      'delegacion_id', v_id, 'representado_id', v_rdo.id, 'representante_id', v_rte.id,
      'origen', 'movil',
      'autorizacion', format('%s autoriza a %s a representarle en «%s» de %s.', v_nombre_rdo, v_nombre_rte, v_asamblea.titulo, v_asociacion)),
      v_uid);
  return jsonb_build_object('ok', true, 'id', v_id, 'representante', v_nombre_rte);
end;
$$;


-- ---------------------------------------------------------------------
-- El socio anula su delegación desde el móvil, hasta que empiece la asamblea.
-- ---------------------------------------------------------------------
create function public.anular_mi_delegacion(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_asamblea public.asambleas%rowtype;
  v_yo public.participantes%rowtype;
  v_del public.delegaciones%rowtype;
begin
  select * into v_asamblea from public.asambleas where token_qr = p_token;
  if not found or v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'enlace_no_valido');
  end if;
  select * into v_yo from public.participantes where asamblea_id = v_asamblea.id and auth_uid = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sin_identificar');
  end if;
  select * into v_del from public.delegaciones where representado_id = v_yo.id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sin_delegacion');
  end if;
  if v_asamblea.estado <> 'convocada' then
    return jsonb_build_object('ok', false, 'error', 'ya_empezada');
  end if;

  delete from public.delegaciones where id = v_del.id;
  insert into public.registro_eventos (asamblea_id, tipo, detalle, autor)
    values (v_asamblea.id, 'delegacion_anulada', jsonb_build_object(
      'representado_id', v_del.representado_id, 'representante_id', v_del.representante_id,
      'motivo', 'Anulada por el socio desde su móvil'), v_uid);
  return jsonb_build_object('ok', true);
end;
$$;


-- ---------------------------------------------------------------------
-- Delegación en papel (secretaría): igual que antes, y además no deja que
-- delegue quien ya representa a otros (podía pasar con delegaciones del móvil
-- hechas a alguien que aún no ha llegado).
-- ---------------------------------------------------------------------
create or replace function public.registrar_delegacion(
  p_representado uuid,
  p_representante uuid,
  p_autorizacion_escrita boolean,
  p_nota text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rdo public.participantes%rowtype;
  v_rte public.participantes%rowtype;
  v_estado public.estado_asamblea;
  v_max integer;
  v_ya integer;
  v_id uuid;
begin
  select * into v_rdo from public.participantes where id = p_representado;
  if not found or not public.es_secretaria_de_asamblea(v_rdo.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  select * into v_rte from public.participantes where id = p_representante for update;
  if not found or v_rte.asamblea_id <> v_rdo.asamblea_id then
    return jsonb_build_object('ok', false, 'error', 'no_es_de_esta_asamblea');
  end if;

  select a.estado, s.max_delegaciones into v_estado, v_max
  from public.asambleas a join public.asociaciones s on s.id = a.asociacion_id
  where a.id = v_rdo.asamblea_id;
  if v_estado not in ('convocada', 'en_curso') then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;
  if not coalesce(p_autorizacion_escrita, false) then
    return jsonb_build_object('ok', false, 'error', 'falta_autorizacion');
  end if;

  if p_representado = p_representante then
    return jsonb_build_object('ok', false, 'error', 'misma_persona');
  end if;
  if not v_rdo.derecho_voto then
    return jsonb_build_object('ok', false, 'error', 'representado_sin_voto');
  end if;
  if v_rdo.presente then
    return jsonb_build_object('ok', false, 'error', 'representado_presente');
  end if;
  if exists (select 1 from public.delegaciones where representado_id = p_representado) then
    return jsonb_build_object('ok', false, 'error', 'ya_ha_delegado');
  end if;
  if exists (select 1 from public.delegaciones where representante_id = p_representado) then
    return jsonb_build_object('ok', false, 'error', 'representado_representa');
  end if;
  if not v_rte.derecho_voto then
    return jsonb_build_object('ok', false, 'error', 'representante_sin_voto');
  end if;
  if not v_rte.presente then
    return jsonb_build_object('ok', false, 'error', 'representante_ausente');
  end if;
  if exists (select 1 from public.delegaciones where representado_id = p_representante) then
    return jsonb_build_object('ok', false, 'error', 'representante_ha_delegado');
  end if;
  select count(*) into v_ya from public.delegaciones where representante_id = p_representante;
  if v_ya >= v_max then
    return jsonb_build_object('ok', false, 'error', 'limite', 'max', v_max);
  end if;

  insert into public.delegaciones (asamblea_id, representado_id, representante_id, origen)
    values (v_rdo.asamblea_id, p_representado, p_representante, 'papel')
    returning id into v_id;
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (v_rdo.asamblea_id, 'delegacion_registrada', jsonb_build_object(
      'delegacion_id', v_id, 'representado_id', p_representado, 'representante_id', p_representante,
      'origen', 'papel', 'autorizacion_escrita', true, 'nota', nullif(trim(coalesce(p_nota, '')), '')));
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;


-- ---------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------
revoke execute on function public.info_asamblea_por_token(text) from public;
grant execute on function public.info_asamblea_por_token(text) to anon, authenticated, service_role;

revoke execute on function public.comprobar_codigo_socio(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.comprobar_codigo_socio(uuid, uuid, text) to service_role;

revoke execute on function public.identificar_para_delegar(text, text) from public, anon;
revoke execute on function public.buscar_representante(text, text) from public, anon;
revoke execute on function public.delegar_mi_voto(text, uuid) from public, anon;
revoke execute on function public.anular_mi_delegacion(text) from public, anon;
grant execute on function public.identificar_para_delegar(text, text) to authenticated, service_role;
grant execute on function public.buscar_representante(text, text) to authenticated, service_role;
grant execute on function public.delegar_mi_voto(text, uuid) to authenticated, service_role;
grant execute on function public.anular_mi_delegacion(text) to authenticated, service_role;
