-- =====================================================================
-- Asamblea en vivo · Hito 9 · Quórum, inicio y segunda convocatoria
--
-- Constituir la asamblea y pasar a segunda convocatoria son actos con
-- efectos legales (LO 1/2002, art. 12). Por eso no se hacen escribiendo
-- en la tabla desde el navegador, sino con funciones que comprueban la
-- hora y el quórum en el servidor y lo dejan anotado en registro_eventos.
--
-- Las horas de la convocatoria se interpretan en hora de España peninsular.
-- =====================================================================

-- Quórum de una asamblea en este momento (mismo cálculo que src/reglas/quorum.ts).
-- Representado: socio con voto, ausente, que ha delegado en alguien presente.
create function public.quorum_asamblea(p_asamblea uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with a as (
    select asa.id, asa.convocatoria_actual, s.quorum_primera_num, s.quorum_primera_den, s.quorum_segunda_minimo
    from public.asambleas asa
    join public.asociaciones s on s.id = asa.asociacion_id
    where asa.id = p_asamblea
  ),
  c as (
    select
      count(*) filter (where p.derecho_voto) as censo,
      count(*) filter (where p.derecho_voto and p.presente) as presentes
    from public.participantes p where p.asamblea_id = p_asamblea
  ),
  r as (
    select count(*) as representados
    from public.delegaciones d
    join public.participantes rdo on rdo.id = d.representado_id
    join public.participantes rte on rte.id = d.representante_id
    where d.asamblea_id = p_asamblea and rdo.derecho_voto and not rdo.presente and rte.presente
  ),
  n as (
    select a.convocatoria_actual, c.censo, c.presentes, r.representados,
      greatest(1, case when a.convocatoria_actual = 'primera'
        then ceil(c.censo::numeric * a.quorum_primera_num / a.quorum_primera_den)::integer
        else a.quorum_segunda_minimo end) as necesarios
    from a, c, r
  )
  select jsonb_build_object(
    'convocatoria', convocatoria_actual,
    'censo_con_derecho', censo,
    'presentes', presentes,
    'representados', representados,
    'computables', presentes + representados,
    'necesarios', necesarios,
    'alcanzado', presentes + representados >= necesarios
  ) from n;
$$;


-- Hora (con zona) en que empieza cada convocatoria.
create function public.hora_convocatoria(p_asamblea uuid, p_convocatoria public.convocatoria)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_convocatoria = 'primera'
    then (a.fecha + a.hora_primera) at time zone 'Europe/Madrid'
    else greatest(
      (a.fecha + a.hora_segunda) at time zone 'Europe/Madrid',
      ((a.fecha + a.hora_primera) at time zone 'Europe/Madrid') + make_interval(mins => s.minutos_entre_convocatorias)
    ) end
  from public.asambleas a
  join public.asociaciones s on s.id = a.asociacion_id
  where a.id = p_asamblea;
$$;


-- Constituye la asamblea: solo a partir de la hora de la convocatoria en curso y con quórum.
create function public.iniciar_asamblea(p_asamblea uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_asamblea public.asambleas%rowtype;
  v_quorum jsonb;
  v_hora timestamptz;
begin
  if not public.es_secretaria_de_asamblea(p_asamblea) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  select * into v_asamblea from public.asambleas where id = p_asamblea for update;
  if v_asamblea.estado <> 'convocada' then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;
  v_hora := public.hora_convocatoria(p_asamblea, v_asamblea.convocatoria_actual);
  if now() < v_hora then
    return jsonb_build_object('ok', false, 'error', 'antes_de_hora', 'hora', v_hora);
  end if;
  v_quorum := public.quorum_asamblea(p_asamblea);
  if not (v_quorum ->> 'alcanzado')::boolean then
    return jsonb_build_object('ok', false, 'error', 'sin_quorum', 'quorum', v_quorum);
  end if;

  update public.asambleas set estado = 'en_curso', iniciada_en = now() where id = p_asamblea;
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (p_asamblea, 'asamblea_iniciada', v_quorum);
  return jsonb_build_object('ok', true, 'quorum', v_quorum);
end;
$$;


-- Pasa a segunda convocatoria: solo antes de empezar y a partir de su hora.
create function public.pasar_a_segunda(p_asamblea uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_asamblea public.asambleas%rowtype;
  v_hora timestamptz;
begin
  if not public.es_secretaria_de_asamblea(p_asamblea) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  select * into v_asamblea from public.asambleas where id = p_asamblea for update;
  if v_asamblea.estado <> 'convocada' or v_asamblea.convocatoria_actual <> 'primera' then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;
  v_hora := public.hora_convocatoria(p_asamblea, 'segunda');
  if now() < v_hora then
    return jsonb_build_object('ok', false, 'error', 'antes_de_hora', 'hora', v_hora);
  end if;

  -- Se anota el quórum que había en primera (no alcanzado o no se quiso constituir).
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (p_asamblea, 'segunda_convocatoria', jsonb_build_object('quorum_en_primera', public.quorum_asamblea(p_asamblea)));
  update public.asambleas set convocatoria_actual = 'segunda' where id = p_asamblea;
  return jsonb_build_object('ok', true);
end;
$$;


-- Permisos: solo usuarios con sesión; las funciones comprueban además que sea la secretaría.
revoke execute on function public.quorum_asamblea(uuid) from public, anon;
revoke execute on function public.hora_convocatoria(uuid, public.convocatoria) from public, anon;
revoke execute on function public.iniciar_asamblea(uuid) from public, anon;
revoke execute on function public.pasar_a_segunda(uuid) from public, anon;
grant execute on function public.quorum_asamblea(uuid) to service_role;
grant execute on function public.hora_convocatoria(uuid, public.convocatoria) to service_role;
grant execute on function public.iniciar_asamblea(uuid) to authenticated, service_role;
grant execute on function public.pasar_a_segunda(uuid) to authenticated, service_role;
