-- =====================================================================
-- Asamblea en vivo · Hito 12 · Finalizar la asamblea y acta
--
-- Finalizar cierra la sesión y borra lo que ya no hace falta (RGPD,
-- conservación): los códigos personales, el vínculo con los móviles y los
-- intentos de acceso. El acta se redacta como borrador, se revisa y se
-- marca como definitiva; una definitiva no se puede cambiar (libro de
-- actas, LO 1/2002 art. 14): se corrige con una rectificación.
-- =====================================================================

-- Finaliza la asamblea. No se puede con una votación abierta.
create function public.finalizar_asamblea(p_asamblea uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estado public.estado_asamblea;
  v_quorum jsonb;
begin
  if not public.es_secretaria_de_asamblea(p_asamblea) then
    return jsonb_build_object('ok', false, 'error', 'sin_permiso');
  end if;
  select estado into v_estado from public.asambleas where id = p_asamblea for update;
  if v_estado <> 'en_curso' then
    return jsonb_build_object('ok', false, 'error', 'estado_no_valido');
  end if;
  if exists (select 1 from public.puntos_orden where asamblea_id = p_asamblea and estado = 'votando') then
    return jsonb_build_object('ok', false, 'error', 'votacion_abierta');
  end if;

  v_quorum := public.quorum_asamblea(p_asamblea);
  update public.asambleas set estado = 'finalizada', finalizada_en = now() where id = p_asamblea;
  -- Conservación mínima: los códigos y las sesiones de los móviles ya no sirven para nada.
  update public.participantes set codigo_acceso = null, auth_uid = null where asamblea_id = p_asamblea;
  delete from public.intentos_acceso where asamblea_id = p_asamblea;
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (p_asamblea, 'asamblea_finalizada', v_quorum);
  return jsonb_build_object('ok', true);
end;
$$;


-- Una asamblea finalizada ya no cambia (es la base del acta).
-- Las funciones que lo necesiten en el futuro (reiniciar la demo) usarán la variable asamblea.mantenimiento.
create function public.proteger_asamblea_finalizada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.estado = 'finalizada' and coalesce(current_setting('asamblea.mantenimiento', true), '') <> 'si' then
    raise exception 'La asamblea está finalizada y ya no se puede cambiar.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger proteger_asamblea_finalizada
  before update on public.asambleas
  for each row execute function public.proteger_asamblea_finalizada();


-- Actas: solo de asambleas finalizadas, como mucho un borrador a la vez,
-- y una rectificación solo puede corregir un acta definitiva de la misma asamblea.
create unique index un_borrador_por_asamblea on public.actas (asamblea_id) where estado = 'borrador';

create function public.comprobar_acta_nueva()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.asambleas where id = new.asamblea_id and estado = 'finalizada') then
    raise exception 'El acta se redacta cuando la asamblea ha finalizado.' using errcode = 'P0001';
  end if;
  if new.estado <> 'borrador' then
    raise exception 'Un acta nueva empieza como borrador.' using errcode = 'P0001';
  end if;
  if new.rectifica_a is not null and not exists (
    select 1 from public.actas where id = new.rectifica_a and asamblea_id = new.asamblea_id and estado = 'definitiva'
  ) then
    raise exception 'Solo se puede rectificar un acta definitiva de la misma asamblea.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger comprobar_acta_nueva
  before insert on public.actas
  for each row execute function public.comprobar_acta_nueva();


-- Marca un borrador como definitiva y lo anota en el registro. No tiene vuelta atrás.
create function public.marcar_acta_definitiva(p_acta uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_acta public.actas%rowtype;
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
  update public.actas set estado = 'definitiva' where id = p_acta;
  insert into public.registro_eventos (asamblea_id, tipo, detalle)
    values (v_acta.asamblea_id, 'acta_definitiva', jsonb_build_object(
      'acta_id', p_acta, 'rectifica_a', v_acta.rectifica_a, 'caracteres', length(v_acta.contenido)));
  return jsonb_build_object('ok', true);
end;
$$;


revoke execute on function public.finalizar_asamblea(uuid) from public, anon;
revoke execute on function public.marcar_acta_definitiva(uuid) from public, anon;
revoke execute on function public.proteger_asamblea_finalizada() from public, anon, authenticated;
revoke execute on function public.comprobar_acta_nueva() from public, anon, authenticated;
grant execute on function public.finalizar_asamblea(uuid) to authenticated, service_role;
grant execute on function public.marcar_acta_definitiva(uuid) to authenticated, service_role;
