-- =====================================================================
-- Asamblea en vivo · Hito 18 · Mejoras para la hackathon
--
--   1. Modo ensayo: socios simulados que llegan, delegan y votan
--      (solo en la asociación de demostración).
--   2. Turno de palabra pedido desde el móvil.
--   3. (Los resultados animados no necesitan base de datos.)
--   4. Acta con código de verificación y huella SHA-256.
--
-- Se puede ejecutar más de una vez: todo usa «if not exists», «or replace»
-- o «drop … if exists» antes de crear.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;


-- ---------------------------------------------------------------------
-- 1. Modo ensayo
-- ---------------------------------------------------------------------

alter table public.participantes add column if not exists simulado boolean not null default false;
alter table public.delegaciones add column if not exists simulada boolean not null default false;
comment on column public.participantes.simulado is 'Llegada simulada en el modo ensayo (solo asociación de demostración).';

-- Comprueba que quien llama es secretaría de la asamblea y que la asociación es la de demostración.
create or replace function public.puede_ensayar(p_asamblea uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.es_secretaria_de_asamblea(p_asamblea) and exists (
    select 1 from public.asambleas a join public.asociaciones s on s.id = a.asociacion_id
    where a.id = p_asamblea and s.es_demo
  );
$$;

-- Llega un socio simulado (uno cada llamada, para que la sala lo vea en directo).
create or replace function public.simular_llegada(p_asamblea uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estado public.estado_asamblea;
  v_part public.participantes%rowtype;
  v_nombre text;
  v_quedan integer;
begin
  if not public.puede_ensayar(p_asamblea) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  select estado into v_estado from public.asambleas where id = p_asamblea;
  if v_estado not in ('convocada', 'en_curso') then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;

  -- Primero los que no han delegado (si llegase uno que delegó, su delegación se anularía).
  select p.* into v_part from public.participantes p
  where p.asamblea_id = p_asamblea and not p.presente and p.auth_uid is null
  order by exists (select 1 from public.delegaciones d where d.representado_id = p.id), random()
  limit 1
  for update skip locked;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sin_candidatos');
  end if;

  -- Misma actualización que registrar_asistencia(), sin móvil.
  update public.participantes set presente = true, llegada_en = coalesce(llegada_en, now()), simulado = true
    where id = v_part.id;
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (p_asamblea, 'asistencia_registrada', jsonb_build_object('participante_id', v_part.id, 'simulado', true));

  select nombre into v_nombre from public.socios where id = v_part.socio_id;
  select count(*) into v_quedan from public.participantes where asamblea_id = p_asamblea and not presente;
  return jsonb_build_object('ok', true, 'nombre', v_nombre, 'quedan', v_quedan);
end;
$$;

-- Delegación simulada: usa registrar_delegacion(), así respeta exactamente las mismas reglas y el límite.
create or replace function public.simular_delegacion(p_asamblea uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rdo uuid;
  v_rte uuid;
  v_max integer;
  v_res jsonb;
begin
  if not public.puede_ensayar(p_asamblea) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if exists (select 1 from public.puntos_orden where asamblea_id = p_asamblea and estado = 'votando') then
    return jsonb_build_object('ok', false, 'error', 'votacion_abierta');
  end if;
  select s.max_delegaciones into v_max
    from public.asambleas a join public.asociaciones s on s.id = a.asociacion_id where a.id = p_asamblea;

  select p.id into v_rdo from public.participantes p
  where p.asamblea_id = p_asamblea and p.derecho_voto and not p.presente
    and not exists (select 1 from public.delegaciones d where d.representado_id = p.id)
  order by random() limit 1;

  -- Representante: presente, con voto y por debajo del límite; mejor uno simulado.
  select p.id into v_rte from public.participantes p
  where p.asamblea_id = p_asamblea and p.derecho_voto and p.presente
    and (select count(*) from public.delegaciones d where d.representante_id = p.id) < v_max
  order by p.simulado desc, random() limit 1;

  if v_rdo is null or v_rte is null then
    return jsonb_build_object('ok', false, 'error', 'sin_candidatos');
  end if;

  v_res := public.registrar_delegacion(v_rdo, v_rte, true, 'Ensayo: delegación simulada');
  if (v_res ->> 'ok')::boolean then
    update public.delegaciones set simulada = true where id = (v_res ->> 'id')::uuid;
  end if;
  return v_res;
end;
$$;

-- Un voto simulado en la votación abierta. Solo votan los socios simulados (y sus representados):
-- los móviles de verdad que haya en la sala votan ellos mismos.
create or replace function public.simular_voto(p_punto uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_punto public.puntos_orden%rowtype;
  v_para uuid;
  v_por uuid;
  v_azar double precision := random();
  v_opcion public.opcion_voto;
  v_quedan integer;
begin
  select * into v_punto from public.puntos_orden where id = p_punto for update;
  if not found or not public.puede_ensayar(v_punto.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if v_punto.estado <> 'votando' then
    return jsonb_build_object('ok', false, 'error', 'votacion_cerrada');
  end if;

  -- Candidatos: simulados presentes con voto, y representados por un simulado presente.
  with candidatos as (
    select p.id as para, p.id as por from public.participantes p
    where p.asamblea_id = v_punto.asamblea_id and p.simulado and p.presente and p.derecho_voto
    union all
    select rdo.id, rte.id from public.delegaciones d
    join public.participantes rdo on rdo.id = d.representado_id
    join public.participantes rte on rte.id = d.representante_id
    where d.asamblea_id = v_punto.asamblea_id and rte.simulado and rte.presente
      and rdo.derecho_voto and not rdo.presente
  )
  select c.para, c.por into v_para, v_por from candidatos c
  where not exists (select 1 from public.votos v where v.punto_id = p_punto and v.participante_id = c.para)
  order by random() limit 1;
  if v_para is null then
    return jsonb_build_object('ok', false, 'error', 'sin_candidatos');
  end if;

  -- Reparto verosímil: mayoría de síes, algunos noes y pocas abstenciones.
  v_opcion := case when v_azar < 0.62 then 'si' when v_azar < 0.86 then 'no' else 'abstencion' end;

  -- Lo mismo que emitir_votos(): el voto y el contador.
  insert into public.votos (punto_id, participante_id, emitido_por, opcion) values (p_punto, v_para, v_por, v_opcion);
  perform set_config('asamblea.votacion', 'si', true);
  update public.puntos_orden set votos_emitidos = votos_emitidos + 1 where id = p_punto;
  perform set_config('asamblea.votacion', '', true);

  with candidatos as (
    select p.id as para from public.participantes p
    where p.asamblea_id = v_punto.asamblea_id and p.simulado and p.presente and p.derecho_voto
    union all
    select rdo.id from public.delegaciones d
    join public.participantes rdo on rdo.id = d.representado_id
    join public.participantes rte on rte.id = d.representante_id
    where d.asamblea_id = v_punto.asamblea_id and rte.simulado and rte.presente
      and rdo.derecho_voto and not rdo.presente
  )
  select count(*) into v_quedan from candidatos c
  where not exists (select 1 from public.votos v where v.punto_id = p_punto and v.participante_id = c.para);
  return jsonb_build_object('ok', true, 'quedan', v_quedan);
end;
$$;


-- ---------------------------------------------------------------------
-- 2. Turno de palabra
-- ---------------------------------------------------------------------

alter table public.asociaciones add column if not exists minutos_intervencion integer not null default 3;
alter table public.asociaciones drop constraint if exists minutos_intervencion_valido;
alter table public.asociaciones add constraint minutos_intervencion_valido check (minutos_intervencion between 1 and 30);

create table if not exists public.turnos_palabra (
  id uuid primary key default gen_random_uuid(),
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  participante_id uuid not null references public.participantes (id) on delete cascade,
  punto_id uuid references public.puntos_orden (id) on delete set null,
  -- pedido → hablando → terminado; o retirado (lo quita el socio) o saltado (lo salta la secretaría).
  estado text not null default 'pedido' check (estado in ('pedido', 'hablando', 'terminado', 'retirado', 'saltado')),
  pedido_en timestamptz not null default clock_timestamp(),
  inicio_en timestamptz,
  fin_en timestamptz
);
comment on table public.turnos_palabra is 'Cola del turno de palabra. No se borran filas: se cambia el estado (Realtime no filtra los DELETE).';
create index if not exists turnos_palabra_asamblea on public.turnos_palabra (asamblea_id);
-- Un socio solo puede tener un turno pendiente (pedido o hablando) a la vez.
create unique index if not exists un_turno_pendiente on public.turnos_palabra (participante_id)
  where estado in ('pedido', 'hablando');

alter table public.turnos_palabra enable row level security;
drop policy if exists "secretaria lee turnos" on public.turnos_palabra;
create policy "secretaria lee turnos" on public.turnos_palabra
  for select to authenticated using (public.es_secretaria_de_asamblea(asamblea_id));
drop policy if exists "socio lee su turno" on public.turnos_palabra;
create policy "socio lee su turno" on public.turnos_palabra
  for select to authenticated using (participante_id = public.mi_participante_en(asamblea_id));
-- Nadie escribe directamente: solo las funciones de abajo.
revoke all on public.turnos_palabra from anon, authenticated;
grant select on public.turnos_palabra to authenticated;
grant all on public.turnos_palabra to service_role;

-- Una asamblea finalizada no cambia: tampoco sus turnos.
create or replace function public.proteger_turnos_finalizada()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_asamblea uuid := case when tg_op = 'DELETE' then old.asamblea_id else new.asamblea_id end;
begin
  if coalesce(current_setting('asamblea.mantenimiento', true), '') = 'si' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if exists (select 1 from public.asambleas where id = v_asamblea and estado = 'finalizada') then
    raise exception 'La asamblea está finalizada y ya no se puede cambiar.' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists proteger_turnos_finalizada on public.turnos_palabra;
create trigger proteger_turnos_finalizada
  before insert or update or delete on public.turnos_palabra
  for each row execute function public.proteger_turnos_finalizada();

-- El socio pide la palabra desde el móvil.
create or replace function public.pedir_palabra(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_asamblea public.asambleas%rowtype;
  v_yo public.participantes%rowtype;
  v_punto uuid;
begin
  select * into v_asamblea from public.asambleas where token_qr = p_token;
  if not found or auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  select * into v_yo from public.participantes where asamblea_id = v_asamblea.id and auth_uid = auth.uid() for update;
  if not found or not v_yo.presente then
    return jsonb_build_object('ok', false, 'error', 'no_presente');
  end if;
  if v_asamblea.estado <> 'en_curso' then
    return jsonb_build_object('ok', false, 'error', 'asamblea_no_iniciada');
  end if;
  if exists (select 1 from public.turnos_palabra where participante_id = v_yo.id and estado in ('pedido', 'hablando')) then
    return jsonb_build_object('ok', false, 'error', 'ya_pedido');
  end if;
  -- El punto que se está tratando (el que se vota, o el último cerrado), solo como referencia.
  select id into v_punto from public.puntos_orden
    where asamblea_id = v_asamblea.id and estado = 'votando' limit 1;
  insert into public.turnos_palabra (asamblea_id, participante_id, punto_id)
    values (v_asamblea.id, v_yo.id, v_punto);
  return jsonb_build_object('ok', true);
end;
$$;

-- El socio retira su petición (solo si aún no está hablando).
create or replace function public.retirar_palabra(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_yo uuid;
begin
  select p.id into v_yo from public.asambleas a join public.participantes p on p.asamblea_id = a.id
    where a.token_qr = p_token and p.auth_uid = auth.uid() and auth.uid() is not null;
  if v_yo is null then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  update public.turnos_palabra set estado = 'retirado', fin_en = clock_timestamp()
    where participante_id = v_yo and estado = 'pedido';
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sin_turno');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Lo que ve el móvil: su turno, su posición en la cola y quién habla (solo nombre de pila).
create or replace function public.mi_turno(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select p.id, p.asamblea_id from public.asambleas a join public.participantes p on p.asamblea_id = a.id
    where a.token_qr = p_token and p.auth_uid = auth.uid() and auth.uid() is not null
  ),
  mio as (
    select t.* from public.turnos_palabra t, yo
    where t.participante_id = yo.id and t.estado in ('pedido', 'hablando')
  )
  select jsonb_build_object(
    'estado', (select estado from mio),
    'posicion', (select case when mio.estado = 'pedido' then (
                   select count(*) + 1 from public.turnos_palabra t
                   where t.asamblea_id = mio.asamblea_id and t.estado = 'pedido' and t.pedido_en < mio.pedido_en)
                 end from mio),
    'en_cola', (select count(*) from public.turnos_palabra t, yo where t.asamblea_id = yo.asamblea_id and t.estado = 'pedido')
  )
  from yo;
$$;

-- La secretaría da la palabra. Si había alguien hablando, su turno termina.
create or replace function public.dar_palabra(p_turno uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_turno public.turnos_palabra%rowtype;
begin
  select * into v_turno from public.turnos_palabra where id = p_turno for update;
  if not found or not public.es_secretaria_de_asamblea(v_turno.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if v_turno.estado <> 'pedido' then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;
  update public.turnos_palabra set estado = 'terminado', fin_en = clock_timestamp()
    where asamblea_id = v_turno.asamblea_id and estado = 'hablando';
  update public.turnos_palabra set estado = 'hablando', inicio_en = clock_timestamp() where id = p_turno;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.terminar_palabra(p_turno uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_turno public.turnos_palabra%rowtype;
begin
  select * into v_turno from public.turnos_palabra where id = p_turno for update;
  if not found or not public.es_secretaria_de_asamblea(v_turno.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if v_turno.estado <> 'hablando' then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;
  update public.turnos_palabra set estado = 'terminado', fin_en = clock_timestamp() where id = p_turno;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.saltar_turno(p_turno uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_turno public.turnos_palabra%rowtype;
begin
  select * into v_turno from public.turnos_palabra where id = p_turno for update;
  if not found or not public.es_secretaria_de_asamblea(v_turno.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if v_turno.estado <> 'pedido' then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;
  update public.turnos_palabra set estado = 'saltado', fin_en = clock_timestamp() where id = p_turno;
  return jsonb_build_object('ok', true);
end;
$$;

-- Ensayo: un socio simulado pide la palabra (para enseñar la cola sin móviles).
create or replace function public.simular_peticion_palabra(p_asamblea uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_part uuid;
begin
  if not public.puede_ensayar(p_asamblea) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if (select estado from public.asambleas where id = p_asamblea) <> 'en_curso' then
    return jsonb_build_object('ok', false, 'error', 'asamblea_no_iniciada');
  end if;
  select p.id into v_part from public.participantes p
  where p.asamblea_id = p_asamblea and p.simulado and p.presente
    and not exists (select 1 from public.turnos_palabra t where t.participante_id = p.id and t.estado in ('pedido', 'hablando'))
  order by random() limit 1;
  if v_part is null then
    return jsonb_build_object('ok', false, 'error', 'sin_candidatos');
  end if;
  insert into public.turnos_palabra (asamblea_id, participante_id) values (p_asamblea, v_part);
  return jsonb_build_object('ok', true);
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'turnos_palabra'
  ) then
    alter publication supabase_realtime add table public.turnos_palabra;
  end if;
end $$;


-- ---------------------------------------------------------------------
-- 4. Acta con código de verificación
-- ---------------------------------------------------------------------

alter table public.actas add column if not exists hash_sha256 text;
alter table public.actas add column if not exists codigo_verificacion text;
alter table public.actas add column if not exists definitiva_en timestamptz;
create unique index if not exists actas_codigo_verificacion on public.actas (codigo_verificacion)
  where codigo_verificacion is not null;

-- Misma normalización que src/lib/verificacion.ts: saltos de línea LF,
-- sin espacios ni tabuladores al final de cada línea y sin saltos de línea al final.
create or replace function public.normalizar_acta(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    regexp_replace(
      regexp_replace(coalesce(p_texto, ''), E'\r\n?', E'\n', 'g'),
      E'[ \t]+(\n|$)', E'\\1', 'g'),
    E'\n+$', '');
$$;

create or replace function public.huella_acta(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(convert_to(public.normalizar_acta(p_texto), 'UTF8'), 'sha256'), 'hex');
$$;

-- 10 caracteres sin los que se confunden (0/O, 1/I/L).
create or replace function public.nuevo_codigo_verificacion()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_codigo text;
begin
  loop
    v_bytes := extensions.gen_random_bytes(10);
    v_codigo := '';
    for i in 0..9 loop
      v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % length(v_alfabeto)) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.actas where codigo_verificacion = v_codigo);
  end loop;
  return v_codigo;
end;
$$;

-- Solo las funciones escriben la huella, el código y la fecha, y solo ellas pasan un acta a definitiva.
create or replace function public.proteger_verificacion_acta()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_funcion boolean := coalesce(current_setting('asamblea.acta', true), '') = 'si'
    or coalesce(current_setting('asamblea.mantenimiento', true), '') = 'si';
begin
  if v_funcion then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.estado <> 'borrador' or new.hash_sha256 is not null or new.codigo_verificacion is not null or new.definitiva_en is not null then
      raise exception 'Un acta nueva empieza como borrador y sin verificación.' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if (new.estado, new.hash_sha256, new.codigo_verificacion, new.definitiva_en)
      is distinct from (old.estado, old.hash_sha256, old.codigo_verificacion, old.definitiva_en) then
    raise exception 'Un acta solo pasa a definitiva con «Marcar como definitiva».' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_verificacion_acta on public.actas;
create trigger proteger_verificacion_acta
  before insert or update on public.actas
  for each row execute function public.proteger_verificacion_acta();

create or replace function public.marcar_acta_definitiva(p_acta uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_acta public.actas%rowtype;
  v_codigo text;
  v_hash text;
begin
  select * into v_acta from public.actas where id = p_acta for update;
  if not found or not public.es_secretaria_de_asamblea(v_acta.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if v_acta.estado <> 'borrador' then
    return jsonb_build_object('ok', false, 'error', 'ya_definitiva');
  end if;
  if length(trim(v_acta.contenido)) < 50 then
    return jsonb_build_object('ok', false, 'error', 'acta_vacia');
  end if;
  v_codigo := public.nuevo_codigo_verificacion();
  v_hash := public.huella_acta(v_acta.contenido);
  perform set_config('asamblea.acta', 'si', true);
  update public.actas
    set estado = 'definitiva', hash_sha256 = v_hash, codigo_verificacion = v_codigo, definitiva_en = clock_timestamp()
    where id = p_acta;
  perform set_config('asamblea.acta', '', true);
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (v_acta.asamblea_id, 'acta_definitiva', jsonb_build_object(
      'acta_id', p_acta, 'rectifica_a', v_acta.rectifica_a, 'caracteres', length(v_acta.contenido),
      'codigo_verificacion', v_codigo, 'hash_sha256', v_hash));
  return jsonb_build_object('ok', true, 'codigo', v_codigo, 'hash', v_hash);
end;
$$;

-- Las actas definitivas que ya existían reciben también su código y su huella.
do $$
declare
  v_acta record;
begin
  perform set_config('asamblea.mantenimiento', 'si', true);
  for v_acta in select id, contenido, actualizada_en from public.actas
      where estado = 'definitiva' and codigo_verificacion is null loop
    update public.actas set
      hash_sha256 = public.huella_acta(v_acta.contenido),
      codigo_verificacion = public.nuevo_codigo_verificacion(),
      definitiva_en = v_acta.actualizada_en
    where id = v_acta.id;
  end loop;
  perform set_config('asamblea.mantenimiento', '', true);
end $$;

-- Verificación pública: NUNCA devuelve el texto del acta (lleva nombres de socios).
create or replace function public.verificar_acta(p_codigo text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  v record;
  v_rect record;
begin
  if length(v_codigo) <> 10 then
    return jsonb_build_object('ok', false, 'error', 'no_encontrada');
  end if;
  select ac.id, ac.hash_sha256, ac.definitiva_en, a.titulo, a.fecha, s.nombre as asociacion
    into v
    from public.actas ac
    join public.asambleas a on a.id = ac.asamblea_id
    join public.asociaciones s on s.id = a.asociacion_id
    where ac.codigo_verificacion = v_codigo and ac.estado = 'definitiva';
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_encontrada');
  end if;
  select codigo_verificacion, definitiva_en into v_rect from public.actas
    where rectifica_a = v.id and estado = 'definitiva' order by definitiva_en limit 1;
  return jsonb_build_object(
    'ok', true,
    'asociacion', v.asociacion,
    'asamblea', v.titulo,
    'fecha_asamblea', v.fecha,
    'definitiva_en', v.definitiva_en,
    'hash', v.hash_sha256,
    'estado', case when v_rect.codigo_verificacion is null then 'vigente' else 'rectificada' end,
    'rectificada_por', v_rect.codigo_verificacion
  );
end;
$$;


-- ---------------------------------------------------------------------
-- Reiniciar la demostración: ahora también devuelve los minutos por intervención a 3.
-- (Los turnos y los socios simulados se borran con las asambleas.)
-- ---------------------------------------------------------------------

create or replace function public.reiniciar_demo()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_asoc uuid;
  v_asamblea uuid;
  v_borradas integer;
begin
  select a.id into v_asoc
  from public.perfiles_secretaria p
  join public.asociaciones a on a.id = p.asociacion_id
  where p.user_id = auth.uid() and a.es_demo;
  if v_asoc is null then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;

  perform set_config('asamblea.mantenimiento', 'si', true);
  perform set_config('asamblea.votacion', 'si', true);

  update public.puntos_orden set estado = 'cerrado'
    where estado = 'votando' and asamblea_id in (select id from public.asambleas where asociacion_id = v_asoc);
  delete from public.delegaciones where asamblea_id in (select id from public.asambleas where asociacion_id = v_asoc);
  delete from public.actas where rectifica_a is not null
    and asamblea_id in (select id from public.asambleas where asociacion_id = v_asoc);
  delete from public.asambleas where asociacion_id = v_asoc;
  get diagnostics v_borradas = row_count;
  delete from public.socios where asociacion_id = v_asoc;

  update public.asociaciones set
    quorum_primera_num = 1, quorum_primera_den = 3, quorum_segunda_minimo = 1, max_delegaciones = 2,
    dias_antelacion = 15, minutos_entre_convocatorias = 30, minutos_intervencion = 3, tema = 'crealu', logo_url = null
  where id = v_asoc;

  insert into public.socios (asociacion_id, numero_socio, nombre, apellidos, email, derecho_voto)
  select v_asoc, s.numero, s.nombre, s.apellidos, s.email, s.voto
  from (values
    ('001', 'Ana',    'Robles Prieto',    'ana.robles@example.com',     true),
    ('002', 'Bruno',  'Castaño Vidal',    'bruno.castano@example.com',  true),
    ('003', 'Carmen', 'Ibarra Soler',     'carmen.ibarra@example.com',  true),
    ('004', 'David',  'Montero Llorente', 'david.montero@example.com',  true),
    ('005', 'Elena',  'Quintana Ruiz',    'elena.quintana@example.com', true),
    ('006', 'Fermín', 'Ochoa Benítez',    'fermin.ochoa@example.com',   true),
    ('007', 'Gloria', 'Navas Cifuentes',  'gloria.navas@example.com',   true),
    ('008', 'Héctor', 'Lozano Arrieta',   'hector.lozano@example.com',  true),
    ('009', 'Irene',  'Valverde Gómez',   'irene.valverde@example.com', true),
    ('010', 'Javier', 'Peralta Moya',     'javier.peralta@example.com', true),
    ('011', 'Lucas',  'Esteve Marín',     'lucas.esteve@example.com',   true),
    ('012', 'Marta',  'Salcedo Bravo',    'marta.salcedo@example.com',  true),
    ('013', 'Nuria',  'Toledo Ferrer',    'nuria.toledo@example.com',   true),
    ('014', 'Óscar',  'Rivas Calderón',   'oscar.rivas@example.com',    true),
    ('015', 'Paula',  'Mendoza Aguirre',  'paula.mendoza@example.com',  true),
    ('016', 'Ramón',  'Gallardo Pastor',  'ramon.gallardo@example.com', true),
    ('017', 'Sofía',  'Herrero Campos',   'sofia.herrero@example.com',  true),
    ('018', 'Tomás',  'Del Pino Rojas',   null,                         false),
    ('019', 'Úrsula', 'Benavente Cano',   null,                         false),
    ('020', 'Víctor', 'Escudero Nieto',   null,                         false)
  ) as s (numero, nombre, apellidos, email, voto);

  insert into public.asambleas (id, asociacion_id, titulo, tipo, lugar, fecha, hora_primera, hora_segunda, presidente, secretario)
  values (
    case when v_asoc = '00000000-0000-4000-8000-000000000001'
      then '00000000-0000-4000-8000-000000000101'::uuid else gen_random_uuid() end,
    v_asoc, 'Asamblea General Ordinaria 2027', 'ordinaria', 'Local social, calle del Olivo 1 (ficticio)',
    '2027-02-20', '18:00', '18:30', 'Ana Robles Prieto', 'Carmen Ibarra Soler'
  )
  returning id into v_asamblea;

  insert into public.puntos_orden (asamblea_id, orden, titulo, descripcion, requiere_votacion, materia, tipo_mayoria) values
    (v_asamblea, 1, 'Lectura y aprobación del acta anterior', null, true, 'ordinaria', 'simple'),
    (v_asamblea, 2, 'Aprobación de cuentas de 2026', 'Ingresos y gastos del ejercicio.', true, 'ordinaria', 'simple'),
    (v_asamblea, 3, 'Modificación del artículo 8 de los estatutos', 'Cambio de la cuota anual.', true, 'estatutos', 'cualificada'),
    (v_asamblea, 4, 'Ruegos y preguntas', null, false, 'ordinaria', 'simple');

  perform set_config('asamblea.mantenimiento', '', true);
  perform set_config('asamblea.votacion', '', true);
  return jsonb_build_object('ok', true, 'asambleas_borradas', v_borradas);
end;
$$;


-- ---------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------

revoke execute on function public.puede_ensayar(uuid) from public, anon;
revoke execute on function public.simular_llegada(uuid) from public, anon;
revoke execute on function public.simular_delegacion(uuid) from public, anon;
revoke execute on function public.simular_voto(uuid) from public, anon;
revoke execute on function public.simular_peticion_palabra(uuid) from public, anon;
revoke execute on function public.pedir_palabra(text) from public, anon;
revoke execute on function public.retirar_palabra(text) from public, anon;
revoke execute on function public.mi_turno(text) from public, anon;
revoke execute on function public.dar_palabra(uuid) from public, anon;
revoke execute on function public.terminar_palabra(uuid) from public, anon;
revoke execute on function public.saltar_turno(uuid) from public, anon;
revoke execute on function public.nuevo_codigo_verificacion() from public, anon, authenticated;
revoke execute on function public.proteger_turnos_finalizada() from public, anon, authenticated;
revoke execute on function public.proteger_verificacion_acta() from public, anon, authenticated;
revoke execute on function public.marcar_acta_definitiva(uuid) from public, anon;
revoke execute on function public.reiniciar_demo() from public, anon;
revoke execute on function public.verificar_acta(text) from public;

grant execute on function public.puede_ensayar(uuid) to authenticated, service_role;
grant execute on function public.simular_llegada(uuid) to authenticated, service_role;
grant execute on function public.simular_delegacion(uuid) to authenticated, service_role;
grant execute on function public.simular_voto(uuid) to authenticated, service_role;
grant execute on function public.simular_peticion_palabra(uuid) to authenticated, service_role;
grant execute on function public.pedir_palabra(text) to authenticated, service_role;
grant execute on function public.retirar_palabra(text) to authenticated, service_role;
grant execute on function public.mi_turno(text) to authenticated, service_role;
grant execute on function public.dar_palabra(uuid) to authenticated, service_role;
grant execute on function public.terminar_palabra(uuid) to authenticated, service_role;
grant execute on function public.saltar_turno(uuid) to authenticated, service_role;
grant execute on function public.marcar_acta_definitiva(uuid) to authenticated, service_role;
grant execute on function public.reiniciar_demo() to authenticated, service_role;
grant execute on function public.verificar_acta(text) to anon, authenticated, service_role;
grant execute on function public.normalizar_acta(text) to anon, authenticated, service_role;
grant execute on function public.huella_acta(text) to anon, authenticated, service_role;
