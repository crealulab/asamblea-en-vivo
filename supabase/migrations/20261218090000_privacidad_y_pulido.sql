-- =====================================================================
-- Asamblea en vivo · Privacidad y pulido (tras los hitos 14-16)
--
-- Cómo aplicarlo: Supabase > SQL Editor > New query, pega este archivo
-- entero y pulsa Run. Debe responder «Success. No rows returned».
--
-- Contenido:
--   1. Logos: sin listado público y solo URL del propio Storage
--   2. IA: registro de usos y límite de 10 por hora y asamblea
--   3. Derechos RGPD: exportar y anonimizar los datos de un socio
--   4. Demostración: asociación de ejemplo que se puede reiniciar
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Logos
-- ---------------------------------------------------------------------

-- El bucket es público: las URL de los logos funcionan sin esta política,
-- y quitándola nadie puede listar los archivos (ni los UUID de las asociaciones).
drop policy if exists "logos publicos se leen" on storage.objects;

-- El logo solo puede apuntar al bucket «logos» de Storage, nunca a una web externa.
alter table public.asociaciones
  add constraint asociaciones_logo_url_valida check (
    logo_url is null
    or (logo_url like 'https://%' and position('/storage/v1/object/public/logos/' in logo_url) > 0)
  );


-- ---------------------------------------------------------------------
-- 2. IA: límite de uso
--    Tabla propia (y no registro_eventos) para no mezclar el gasto de la IA
--    con el registro que justifica el acta.
-- ---------------------------------------------------------------------

create table public.usos_ia (
  id bigint generated always as identity primary key,
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  user_id uuid not null default auth.uid(),
  creado_en timestamptz not null default now()
);
create index on public.usos_ia (asamblea_id, creado_en);
alter table public.usos_ia enable row level security;
-- Sin políticas y sin permisos: solo la usa la función de abajo.
revoke all on public.usos_ia from anon, authenticated;

-- La llama la función de Netlify con el token de la secretaría antes de llamar a la IA.
create function public.registrar_uso_ia(p_asamblea uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_usos constant integer := 10;
begin
  if auth.uid() is null or not public.es_secretaria_de_asamblea(p_asamblea) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  -- Una petición a la vez por asamblea, para que dos clics seguidos no se salten el límite.
  perform pg_advisory_xact_lock(hashtext('usos_ia:' || p_asamblea::text));
  if (select count(*) from public.usos_ia
      where asamblea_id = p_asamblea and creado_en > now() - interval '1 hour') >= max_usos then
    return jsonb_build_object('ok', false, 'error', 'limite_ia');
  end if;
  insert into public.usos_ia (asamblea_id) values (p_asamblea);
  return jsonb_build_object('ok', true);
end;
$$;


-- ---------------------------------------------------------------------
-- 3. Derechos RGPD de los socios (arts. 15, 17 y 20)
-- ---------------------------------------------------------------------

-- Acceso y portabilidad: todo lo que la app guarda de un socio, en JSON.
-- Los votos secretos no se incluyen: no están unidos a la persona.
create function public.exportar_datos_socio(p_socio uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_socio public.socios%rowtype;
begin
  select * into v_socio from public.socios where id = p_socio;
  if not found or not public.es_secretaria_de(v_socio.asociacion_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;

  return jsonb_build_object(
    'ok', true,
    'datos', jsonb_build_object(
      'generado_en', now(),
      'asociacion', (select nombre from public.asociaciones where id = v_socio.asociacion_id),
      'ficha', jsonb_build_object(
        'numero_socio', v_socio.numero_socio,
        'nombre', v_socio.nombre,
        'apellidos', v_socio.apellidos,
        'email', v_socio.email,
        'derecho_voto', v_socio.derecho_voto,
        'activo', v_socio.activo,
        'alta_en', v_socio.creado_en
      ),
      'asistencias', coalesce((
        select jsonb_agg(jsonb_build_object(
          'asamblea', a.titulo, 'fecha', a.fecha, 'estado', a.estado,
          'derecho_voto', pa.derecho_voto, 'presente', pa.presente, 'llegada_en', pa.llegada_en
        ) order by a.fecha)
        from public.participantes pa
        join public.asambleas a on a.id = pa.asamblea_id
        where pa.socio_id = p_socio
      ), '[]'::jsonb),
      'delegaciones', coalesce((
        select jsonb_agg(jsonb_build_object(
          'asamblea', a.titulo, 'fecha', a.fecha,
          'papel', case when pr.socio_id = p_socio then 'delegó su voto' else 'representó a otro socio' end,
          'otro_socio', case when pr.socio_id = p_socio
            then so_rep.nombre || ' ' || so_rep.apellidos
            else so_pr.nombre || ' ' || so_pr.apellidos end,
          'registrada_en', d.creada_en
        ) order by a.fecha)
        from public.delegaciones d
        join public.asambleas a on a.id = d.asamblea_id
        join public.participantes pr on pr.id = d.representado_id
        join public.participantes rep on rep.id = d.representante_id
        join public.socios so_pr on so_pr.id = pr.socio_id
        join public.socios so_rep on so_rep.id = rep.socio_id
        where pr.socio_id = p_socio or rep.socio_id = p_socio
      ), '[]'::jsonb),
      'votos_nominales', coalesce((
        select jsonb_agg(jsonb_build_object(
          'asamblea', a.titulo, 'fecha', a.fecha, 'punto', pt.orden || '. ' || pt.titulo,
          'opcion', v.opcion,
          'emitido_por_representante', v.emitido_por <> v.participante_id,
          'emitido_en', v.emitido_en
        ) order by a.fecha, pt.orden)
        from public.votos v
        join public.participantes pa on pa.id = v.participante_id
        join public.puntos_orden pt on pt.id = v.punto_id
        join public.asambleas a on a.id = pt.asamblea_id
        where pa.socio_id = p_socio and not pt.votacion_secreta and v.opcion is not null
      ), '[]'::jsonb)
    )
  );
end;
$$;

-- Supresión: se quitan los datos personales del socio. Se conservan los recuentos
-- y las actas definitivas, que la asociación debe guardar por ley (art. 17.3.b RGPD).
create function public.anonimizar_socio(p_socio uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_socio public.socios%rowtype;
begin
  select * into v_socio from public.socios where id = p_socio for update;
  if not found or not public.es_secretaria_de(v_socio.asociacion_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if v_socio.nombre = 'Socio anonimizado' and v_socio.email is null and not v_socio.activo then
    return jsonb_build_object('ok', false, 'error', 'ya_anonimizado');
  end if;
  if exists (
    select 1 from public.participantes pa join public.asambleas a on a.id = pa.asamblea_id
    where pa.socio_id = p_socio and a.estado = 'en_curso'
  ) then
    return jsonb_build_object('ok', false, 'error', 'asamblea_en_curso');
  end if;

  update public.socios
    set nombre = 'Socio anonimizado', apellidos = numero_socio, email = null, activo = false
    where id = p_socio;
  -- Sin códigos ni sesiones pendientes en asambleas que aún no se han celebrado.
  update public.participantes set codigo_acceso = null, auth_uid = null where socio_id = p_socio;
  return jsonb_build_object('ok', true);
end;
$$;


-- ---------------------------------------------------------------------
-- 4. Demostración
-- ---------------------------------------------------------------------

alter table public.asociaciones add column es_demo boolean not null default false;
comment on column public.asociaciones.es_demo is 'Asociación ficticia de demostración: su secretaría puede reiniciarla.';

-- Solo la asociación de ejemplo del seed (todo ficticio).
update public.asociaciones set es_demo = true where id = '00000000-0000-4000-8000-000000000001';

-- Nadie puede marcar su asociación como demo desde la app (eso le permitiría borrarla).
create function public.proteger_es_demo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.es_demo is distinct from old.es_demo
      and coalesce(current_setting('asamblea.mantenimiento', true), '') <> 'si' then
    raise exception 'No se puede cambiar si una asociación es de demostración.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger proteger_es_demo
  before update on public.asociaciones
  for each row execute function public.proteger_es_demo();

-- El libro de actas sigue siendo intocable, salvo en mantenimiento (solo lo activa reiniciar_demo).
create or replace function public.proteger_acta_definitiva()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.estado = 'definitiva' and coalesce(current_setting('asamblea.mantenimiento', true), '') <> 'si' then
    raise exception 'El acta es definitiva y no se puede modificar. Crea una rectificación.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  new.actualizada_en := now();
  return new;
end;
$$;

-- Deja la asociación de demostración como recién creada: borra sus asambleas
-- (con votos, delegaciones y actas) y vuelve a crear el censo y la asamblea de ejemplo.
create function public.reiniciar_demo()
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

  -- Las protecciones se levantan solo dentro de esta transacción.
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
    dias_antelacion = 15, minutos_entre_convocatorias = 30, tema = 'crealu', logo_url = null
  where id = v_asoc;

  -- Mismo censo ficticio que supabase/seed.sql (example.com no llega a nadie).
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
-- Permisos: ninguna función para anon; las de trigger, para nadie.
-- ---------------------------------------------------------------------

revoke execute on function public.registrar_uso_ia(uuid) from public, anon;
revoke execute on function public.exportar_datos_socio(uuid) from public, anon;
revoke execute on function public.anonimizar_socio(uuid) from public, anon;
revoke execute on function public.reiniciar_demo() from public, anon;
revoke execute on function public.proteger_es_demo() from public, anon, authenticated;
grant execute on function public.registrar_uso_ia(uuid) to authenticated, service_role;
grant execute on function public.exportar_datos_socio(uuid) to authenticated, service_role;
grant execute on function public.anonimizar_socio(uuid) to authenticated, service_role;
grant execute on function public.reiniciar_demo() to authenticated, service_role;
