-- Hito 19 (arreglo): convocar no es lo mismo que abrir el registro.
--
-- Antes, «convocada» significaba también «registro abierto»: para poder enviar la convocatoria había que abrir el
-- registro, y un socio podía marcarse presente desde casa semanas antes. Ahora:
--   - «Marcar como convocada» (en Censo y códigos) permite enviar la convocatoria y delegar desde el móvil;
--   - «Abrir el registro de asistencia» (en la Sala, el día de la asamblea) rellena registro_abierto_en, y solo
--     entonces los socios pueden registrarse como presentes.

alter table public.asambleas add column registro_abierto_en timestamptz;

-- Las asambleas que ya estaban convocadas o en curso tenían el registro abierto: se respeta.
update public.asambleas a
set registro_abierto_en = coalesce(
  (select min(e.creado_en) from public.registro_eventos e where e.asamblea_id = a.id and e.tipo = 'registro_abierto'),
  now())
where a.estado in ('convocada', 'en_curso') and a.registro_abierto_en is null;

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
  -- Convocada, pero la secretaría aún no ha abierto el registro en la sala.
  if v_asamblea.estado = 'convocada' and v_asamblea.registro_abierto_en is null then
    return jsonb_build_object('ok', false, 'error', 'registro_no_abierto');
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

revoke all on function public.registrar_asistencia(text, text) from public, anon;
grant execute on function public.registrar_asistencia(text, text) to authenticated, service_role;
