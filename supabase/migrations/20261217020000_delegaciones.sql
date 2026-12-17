-- =====================================================================
-- Asamblea en vivo · Hito 10 · Voto delegado con límite
--
-- La secretaría registra cada delegación cuando recibe la autorización
-- por escrito del socio que delega. El límite de representados por
-- persona (max_delegaciones de la asociación) se comprueba aquí, en el
-- servidor, y no se puede saltar: la secretaría ya no puede escribir
-- directamente en la tabla, solo mediante estas funciones.
-- =====================================================================

-- La secretaría pasa a solo LEER delegaciones; crear y anular va por funciones.
drop policy "secretaria gestiona delegaciones" on public.delegaciones;
create policy "secretaria lee delegaciones" on public.delegaciones
  for select to authenticated using (public.es_secretaria_de_asamblea(asamblea_id));


-- Registra una delegación. Devuelve {ok: true, id} o {ok: false, error}.
create function public.registrar_delegacion(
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
  -- Bloquea la fila del representante: dos registros a la vez no pueden pasarse del límite.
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

  -- Mismas reglas y en el mismo orden que src/reglas/delegaciones.ts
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

  insert into public.delegaciones (asamblea_id, representado_id, representante_id)
    values (v_rdo.asamblea_id, p_representado, p_representante)
    returning id into v_id;
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (v_rdo.asamblea_id, 'delegacion_registrada', jsonb_build_object(
      'delegacion_id', v_id, 'representado_id', p_representado, 'representante_id', p_representante,
      'autorizacion_escrita', true, 'nota', nullif(trim(coalesce(p_nota, '')), '')));
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;


-- Anula una delegación (por ejemplo, si el socio la revoca por escrito o hubo un error).
create function public.anular_delegacion(p_delegacion uuid, p_motivo text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_del public.delegaciones%rowtype;
begin
  select * into v_del from public.delegaciones where id = p_delegacion;
  if not found or not public.es_secretaria_de_asamblea(v_del.asamblea_id) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  delete from public.delegaciones where id = p_delegacion;
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (v_del.asamblea_id, 'delegacion_anulada', jsonb_build_object(
      'representado_id', v_del.representado_id, 'representante_id', v_del.representante_id,
      'motivo', nullif(trim(coalesce(p_motivo, '')), '')));
  return jsonb_build_object('ok', true);
end;
$$;


-- Si el socio que delegó llega a la sala, vota él: su delegación se anula sola.
create function public.revocar_delegacion_al_llegar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_del public.delegaciones%rowtype;
begin
  if new.presente and not old.presente then
    for v_del in delete from public.delegaciones where representado_id = new.id returning * loop
      insert into public.registro_eventos (asamblea_id, tipo, detalle)
        values (v_del.asamblea_id, 'delegacion_anulada', jsonb_build_object(
          'representado_id', v_del.representado_id, 'representante_id', v_del.representante_id,
          'motivo', 'El socio que delegó ha llegado a la asamblea'));
    end loop;
  end if;
  return new;
end;
$$;

create trigger revocar_delegacion_al_llegar
  after update of presente on public.participantes
  for each row execute function public.revocar_delegacion_al_llegar();


-- El socio ve en su móvil a quién representa: se amplía mi_asistencia.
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
    'llegada_en', p.llegada_en,
    'representa', coalesce((
      select jsonb_agg(s2.nombre || ' ' || s2.apellidos order by s2.numero_socio)
      from public.delegaciones d
      join public.participantes p2 on p2.id = d.representado_id
      join public.socios s2 on s2.id = p2.socio_id
      where d.representante_id = p.id
    ), '[]'::jsonb)
  )
  from public.asambleas a
  join public.participantes p on p.asamblea_id = a.id
  join public.socios so on so.id = p.socio_id
  where a.token_qr = p_token and p.auth_uid = auth.uid() and auth.uid() is not null;
$$;


revoke execute on function public.registrar_delegacion(uuid, uuid, boolean, text) from public, anon;
revoke execute on function public.anular_delegacion(uuid, text) from public, anon;
revoke execute on function public.revocar_delegacion_al_llegar() from public, anon, authenticated;
grant execute on function public.registrar_delegacion(uuid, uuid, boolean, text) to authenticated, service_role;
grant execute on function public.anular_delegacion(uuid, text) to authenticated, service_role;
