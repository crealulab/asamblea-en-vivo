-- =====================================================================
-- Asamblea en vivo · Hito 11 · Votación en vivo
--
-- Abrir, votar y cerrar se hacen con funciones que comprueban todo en el
-- servidor: que la asamblea esté en curso, que el punto esté abierto, que
-- quien vota tenga derecho, esté presente (o representado) y no haya
-- votado ya. El resultado se calcula y se guarda al cerrar.
--
-- Voto secreto real: mientras la votación está abierta nadie, ni siquiera
-- la secretaría, puede leer qué ha votado cada persona; al cerrar se
-- guardan los totales y se borra la opción de cada voto (queda que votó).
-- =====================================================================

-- Contador de votos emitidos: las pantallas ven la participación en directo
-- (Realtime de puntos_orden) sin tener que leer los votos uno a uno.
alter table public.puntos_orden add column votos_emitidos integer not null default 0;


-- Los resultados y el estado de una votación solo los cambian las funciones de abajo.
-- Las funciones avisan con una variable de la transacción; el navegador no puede ponerla.
create function public.proteger_votacion()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_funcion boolean := coalesce(current_setting('asamblea.votacion', true), '') = 'si';
begin
  if tg_op = 'DELETE' then
    if old.estado <> 'pendiente' and not v_funcion then
      raise exception 'No se puede borrar un punto que ya se ha votado.' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if not v_funcion and (new.estado <> 'pendiente' or new.votos_emitidos <> 0 or new.aprobado is not null
        or new.votos_si is not null or new.votos_no is not null or new.votos_abstencion is not null
        or new.base_presentes_representados is not null or new.abierto_en is not null or new.cerrado_en is not null) then
      raise exception 'Un punto nuevo empieza pendiente y sin resultados.' using errcode = 'P0001';
    end if;
    return new;
  end if;
  -- UPDATE
  if not v_funcion and (new.estado, new.votos_emitidos, new.votos_si, new.votos_no, new.votos_abstencion,
      new.base_presentes_representados, new.aprobado, new.abierto_en, new.cerrado_en)
      is distinct from (old.estado, old.votos_emitidos, old.votos_si, old.votos_no, old.votos_abstencion,
      old.base_presentes_representados, old.aprobado, old.abierto_en, old.cerrado_en) then
    raise exception 'El estado y el resultado de una votación solo cambian al abrirla, votar o cerrarla.' using errcode = 'P0001';
  end if;
  if old.estado <> 'pendiente' and (new.titulo, new.descripcion, new.requiere_votacion, new.materia, new.tipo_mayoria,
      new.votacion_secreta, new.orden, new.asamblea_id)
      is distinct from (old.titulo, old.descripcion, old.requiere_votacion, old.materia, old.tipo_mayoria,
      old.votacion_secreta, old.orden, old.asamblea_id) then
    raise exception 'No se puede cambiar un punto que ya se ha votado.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger proteger_votacion
  before insert or update or delete on public.puntos_orden
  for each row execute function public.proteger_votacion();


-- Con una votación abierta no se registran ni anulan delegaciones: la base de la
-- votación no puede cambiar a mitad. Excepción: si llega el socio que delegó,
-- su delegación se anula sola (la presencia personal revoca la representación).
create function public.delegaciones_fijas_durante_votacion()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_asamblea uuid := case when tg_op = 'DELETE' then old.asamblea_id else new.asamblea_id end;
begin
  if not exists (select 1 from public.puntos_orden where asamblea_id = v_asamblea and estado = 'votando') then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' and exists (select 1 from public.participantes where id = old.representado_id and presente) then
    return old;
  end if;
  raise exception 'votacion_abierta' using errcode = 'P0001',
    hint = 'Cierra la votación antes de registrar o anular delegaciones.';
end;
$$;

create trigger delegaciones_fijas_durante_votacion
  before insert or delete on public.delegaciones
  for each row execute function public.delegaciones_fijas_durante_votacion();


-- Votos: la secretaría lee los votos nominales, y los secretos solo una vez cerrados
-- (y para entonces ya no tienen opción: solo queda quién votó).
drop policy "secretaria lee votos" on public.votos;
create policy "secretaria lee votos" on public.votos
  for select to authenticated using (
    exists (
      select 1 from public.puntos_orden p
      where p.id = punto_id and public.es_secretaria_de_asamblea(p.asamblea_id)
        and (not p.votacion_secreta or p.estado = 'cerrado')
    )
  );


-- Abre la votación de un punto. Solo una a la vez y con la asamblea en curso.
create function public.abrir_votacion(p_punto uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_punto public.puntos_orden%rowtype;
  v_estado public.estado_asamblea;
begin
  select * into v_punto from public.puntos_orden where id = p_punto for update;
  if not found or not public.es_secretaria_de_asamblea(v_punto.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  select estado into v_estado from public.asambleas where id = v_punto.asamblea_id for update;
  if v_estado <> 'en_curso' then
    return jsonb_build_object('ok', false, 'error', 'asamblea_no_iniciada');
  end if;
  if not v_punto.requiere_votacion then
    return jsonb_build_object('ok', false, 'error', 'no_requiere_votacion');
  end if;
  if v_punto.estado <> 'pendiente' then
    return jsonb_build_object('ok', false, 'error', 'ya_votado');
  end if;
  if exists (select 1 from public.puntos_orden where asamblea_id = v_punto.asamblea_id and estado = 'votando') then
    return jsonb_build_object('ok', false, 'error', 'otra_abierta');
  end if;

  perform set_config('asamblea.votacion', 'si', true);
  update public.puntos_orden set estado = 'votando', abierto_en = clock_timestamp() where id = p_punto;
  perform set_config('asamblea.votacion', '', true);
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (v_punto.asamblea_id, 'votacion_abierta', jsonb_build_object(
      'punto_id', p_punto, 'orden', v_punto.orden, 'titulo', v_punto.titulo,
      'tipo_mayoria', v_punto.tipo_mayoria, 'secreta', v_punto.votacion_secreta,
      'quorum', public.quorum_asamblea(v_punto.asamblea_id)));
  return jsonb_build_object('ok', true);
end;
$$;


-- Emite uno o varios votos desde el móvil: el del propio socio y, si representa
-- a otros, los de sus representados. p_votos: [{"participante": uuid, "opcion": "si"}, ...]
-- Todo o nada: si uno no vale, no se guarda ninguno.
create function public.emitir_votos(p_punto uuid, p_votos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_punto public.puntos_orden%rowtype;
  v_yo public.participantes%rowtype;
  v_voto jsonb;
  v_para uuid;
  v_opcion public.opcion_voto;
  v_vistos uuid[] := '{}';
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  -- Bloquea el punto: los votos y el cierre se hacen de uno en uno.
  select * into v_punto from public.puntos_orden where id = p_punto for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  select * into v_yo from public.participantes
    where asamblea_id = v_punto.asamblea_id and auth_uid = auth.uid();
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if v_punto.estado <> 'votando' then
    return jsonb_build_object('ok', false, 'error', 'votacion_cerrada');
  end if;
  if not v_yo.presente then
    return jsonb_build_object('ok', false, 'error', 'no_presente');
  end if;
  if jsonb_typeof(p_votos) <> 'array' or jsonb_array_length(p_votos) = 0 then
    return jsonb_build_object('ok', false, 'error', 'sin_votos');
  end if;

  for v_voto in select * from jsonb_array_elements(p_votos) loop
    begin
      v_para := (v_voto ->> 'participante')::uuid;
      v_opcion := (v_voto ->> 'opcion')::public.opcion_voto;
    exception when others then
      return jsonb_build_object('ok', false, 'error', 'voto_no_valido');
    end;
    if v_para is null or v_opcion is null or v_para = any (v_vistos) then
      return jsonb_build_object('ok', false, 'error', 'voto_no_valido');
    end if;
    v_vistos := v_vistos || v_para;

    if v_para = v_yo.id then
      if not v_yo.derecho_voto then
        return jsonb_build_object('ok', false, 'error', 'sin_derecho_voto');
      end if;
    elsif not exists (
      select 1 from public.delegaciones d
      join public.participantes rdo on rdo.id = d.representado_id
      where d.representado_id = v_para and d.representante_id = v_yo.id
        and rdo.derecho_voto and not rdo.presente
    ) then
      return jsonb_build_object('ok', false, 'error', 'no_representado');
    end if;
    if exists (select 1 from public.votos where punto_id = p_punto and participante_id = v_para) then
      return jsonb_build_object('ok', false, 'error', 'ya_votado');
    end if;
  end loop;

  -- Todo comprobado: se guardan los votos y se actualiza el contador.
  insert into public.votos (punto_id, participante_id, emitido_por, opcion)
    select p_punto, (e ->> 'participante')::uuid, v_yo.id, (e ->> 'opcion')::public.opcion_voto
    from jsonb_array_elements(p_votos) e;
  perform set_config('asamblea.votacion', 'si', true);
  update public.puntos_orden set votos_emitidos = votos_emitidos + jsonb_array_length(p_votos) where id = p_punto;
  perform set_config('asamblea.votacion', '', true);
  return jsonb_build_object('ok', true, 'votos', jsonb_array_length(p_votos));
end;
$$;


-- Cierra la votación: cuenta, decide con la regla de mayoría (la misma que
-- src/reglas/mayorias.ts), guarda el resultado y, si es secreta, borra las opciones.
create function public.cerrar_votacion(p_punto uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_punto public.puntos_orden%rowtype;
  v_si integer;
  v_no integer;
  v_abst integer;
  v_base integer;
  v_aprobado boolean;
begin
  select * into v_punto from public.puntos_orden where id = p_punto for update;
  if not found or not public.es_secretaria_de_asamblea(v_punto.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  if v_punto.estado <> 'votando' then
    return jsonb_build_object('ok', false, 'error', 'no_abierta');
  end if;

  select count(*) filter (where opcion = 'si'), count(*) filter (where opcion = 'no'),
         count(*) filter (where opcion = 'abstencion')
    into v_si, v_no, v_abst
    from public.votos where punto_id = p_punto;

  -- Base: presentes y representados con voto al cerrar. Quien ya votó cuenta
  -- siempre (por ejemplo, si después se liberó su código), así nunca hay más votos que base.
  select count(*) into v_base
  from public.participantes p
  where p.asamblea_id = v_punto.asamblea_id and p.derecho_voto and (
    p.presente
    or exists (
      select 1 from public.delegaciones d join public.participantes rte on rte.id = d.representante_id
      where d.representado_id = p.id and rte.presente)
    or exists (select 1 from public.votos v where v.punto_id = p_punto and v.participante_id = p.id)
  );

  v_aprobado := case when v_punto.tipo_mayoria = 'simple' then v_si > v_no else v_si * 2 > v_base end;

  perform set_config('asamblea.votacion', 'si', true);
  update public.puntos_orden set
    estado = 'cerrado', cerrado_en = clock_timestamp(), votos_si = v_si, votos_no = v_no, votos_abstencion = v_abst,
    base_presentes_representados = v_base, aprobado = v_aprobado
  where id = p_punto;
  perform set_config('asamblea.votacion', '', true);
  if v_punto.votacion_secreta then
    update public.votos set opcion = null where punto_id = p_punto;
  end if;
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (v_punto.asamblea_id, 'votacion_cerrada', jsonb_build_object(
      'punto_id', p_punto, 'orden', v_punto.orden, 'titulo', v_punto.titulo, 'tipo_mayoria', v_punto.tipo_mayoria,
      'si', v_si, 'no', v_no, 'abstencion', v_abst, 'base', v_base, 'aprobado', v_aprobado,
      'secreta', v_punto.votacion_secreta));
  return jsonb_build_object('ok', true, 'si', v_si, 'no', v_no, 'abstencion', v_abst, 'base', v_base, 'aprobado', v_aprobado);
end;
$$;


-- Lo que ve el móvil del socio: la votación abierta, por quién puede votar
-- (él y sus representados) y si ya lo ha hecho, y el último resultado.
create function public.mi_votacion(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select p.* from public.asambleas a
    join public.participantes p on p.asamblea_id = a.id
    where a.token_qr = p_token and p.auth_uid = auth.uid() and auth.uid() is not null
  ),
  abierto as (
    select po.* from public.puntos_orden po, yo
    where po.asamblea_id = yo.asamblea_id and po.estado = 'votando'
  ),
  ultimo as (
    select po.* from public.puntos_orden po, yo
    where po.asamblea_id = yo.asamblea_id and po.estado = 'cerrado'
    order by po.cerrado_en desc, po.orden desc limit 1
  ),
  por_quien as (
    select p.id, s.nombre || ' ' || s.apellidos as nombre, p.id = yo.id as soy_yo, s.numero_socio
    from yo, public.participantes p join public.socios s on s.id = p.socio_id
    where yo.presente and p.derecho_voto and (
      p.id = yo.id
      or (not p.presente and exists (
        select 1 from public.delegaciones d where d.representado_id = p.id and d.representante_id = yo.id))
    )
  )
  select jsonb_build_object(
    'punto', (select jsonb_build_object('id', id, 'orden', orden, 'titulo', titulo, 'descripcion', descripcion,
        'tipo_mayoria', tipo_mayoria, 'secreta', votacion_secreta) from abierto),
    'votantes', coalesce((
      select jsonb_agg(jsonb_build_object('participante', q.id, 'nombre', q.nombre, 'yo', q.soy_yo,
          'ha_votado', exists (select 1 from public.votos v, abierto where v.punto_id = abierto.id and v.participante_id = q.id))
        order by q.soy_yo desc, q.numero_socio)
      from por_quien q
    ), '[]'::jsonb),
    'ultimo', (select jsonb_build_object('orden', orden, 'titulo', titulo, 'tipo_mayoria', tipo_mayoria,
        'si', votos_si, 'no', votos_no, 'abstencion', votos_abstencion,
        'base', base_presentes_representados, 'aprobado', aprobado) from ultimo)
  )
  from yo;
$$;


revoke execute on function public.abrir_votacion(uuid) from public, anon;
revoke execute on function public.emitir_votos(uuid, jsonb) from public, anon;
revoke execute on function public.cerrar_votacion(uuid) from public, anon;
revoke execute on function public.mi_votacion(text) from public, anon;
revoke execute on function public.proteger_votacion() from public, anon, authenticated;
revoke execute on function public.delegaciones_fijas_durante_votacion() from public, anon, authenticated;
grant execute on function public.abrir_votacion(uuid) to authenticated, service_role;
grant execute on function public.emitir_votos(uuid, jsonb) to authenticated, service_role;
grant execute on function public.cerrar_votacion(uuid) to authenticated, service_role;
grant execute on function public.mi_votacion(text) to authenticated, service_role;
