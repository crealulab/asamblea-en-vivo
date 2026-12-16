-- =====================================================================
-- Asamblea en vivo · Hito 3 · Esquema inicial
--
-- Cómo aplicarlo: Supabase > SQL Editor > New query, pega este archivo
-- entero y pulsa Run. Se puede ejecutar una sola vez sobre un proyecto
-- vacío.
--
-- Contenido:
--   1. Tipos enumerados (listas cerradas de valores)
--   2. Tablas
--   3. Funciones auxiliares de permisos
--   4. Reglas de seguridad por fila (RLS)
--   5. Disparadores (triggers): actas definitivas y fechas de cambio
--   6. Tiempo real (Realtime)
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Tipos enumerados
-- ---------------------------------------------------------------------

create type public.convocatoria as enum ('primera', 'segunda');
create type public.tipo_mayoria as enum ('simple', 'cualificada');
create type public.materia as enum ('ordinaria', 'estatutos', 'disolucion', 'bienes', 'remuneracion');
create type public.estado_asamblea as enum ('borrador', 'convocada', 'en_curso', 'finalizada');
create type public.estado_punto as enum ('pendiente', 'votando', 'cerrado');
create type public.opcion_voto as enum ('si', 'no', 'abstencion');
create type public.estado_acta as enum ('borrador', 'definitiva');


-- ---------------------------------------------------------------------
-- 2. Tablas
-- ---------------------------------------------------------------------

-- Asociación y sus reglas (valores por defecto de la LO 1/2002, art. 12).
create table public.asociaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  cif text,
  quorum_primera_num integer not null default 1,
  quorum_primera_den integer not null default 3,
  quorum_segunda_minimo integer not null default 1 check (quorum_segunda_minimo >= 0),
  max_delegaciones integer not null default 2 check (max_delegaciones >= 0),
  dias_antelacion integer not null default 15 check (dias_antelacion >= 0),
  minutos_entre_convocatorias integer not null default 30 check (minutos_entre_convocatorias >= 0),
  creada_en timestamptz not null default now(),
  constraint quorum_primera_valido check (
    quorum_primera_num > 0 and quorum_primera_den > 0 and quorum_primera_num <= quorum_primera_den
  )
);
comment on table public.asociaciones is 'Asociaciones y sus reglas de quórum y mayorías (configurables según estatutos).';

-- Quién es secretaría (administración) de cada asociación.
create table public.perfiles_secretaria (
  user_id uuid primary key references auth.users (id) on delete cascade,
  asociacion_id uuid not null references public.asociaciones (id) on delete cascade,
  nombre text not null
);
comment on table public.perfiles_secretaria is 'Usuarios de Supabase Auth con rol de secretaría en una asociación.';

-- Relación actualizada de asociados (LO 1/2002, art. 14). Datos mínimos: sin DNI, teléfono ni dirección.
create table public.socios (
  id uuid primary key default gen_random_uuid(),
  asociacion_id uuid not null references public.asociaciones (id) on delete cascade,
  numero_socio text not null,
  nombre text not null,
  apellidos text not null,
  email text,
  derecho_voto boolean not null default true,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (asociacion_id, numero_socio)
);
comment on table public.socios is 'Censo maestro de la asociación (relación de asociados, art. 14 LO 1/2002).';

create table public.asambleas (
  id uuid primary key default gen_random_uuid(),
  asociacion_id uuid not null references public.asociaciones (id) on delete cascade,
  titulo text not null,
  tipo text not null default 'ordinaria' check (tipo in ('ordinaria', 'extraordinaria')),
  lugar text,
  fecha date not null,
  hora_primera time not null,
  hora_segunda time not null,
  convocada_en date,
  presidente text,
  secretario text,
  estado public.estado_asamblea not null default 'borrador',
  convocatoria_actual public.convocatoria not null default 'primera',
  -- Código que va dentro del QR. 32 caracteres aleatorios: imposible de adivinar.
  token_qr text not null unique default replace(gen_random_uuid()::text, '-', ''),
  iniciada_en timestamptz,
  finalizada_en timestamptz,
  creada_en timestamptz not null default now(),
  constraint segunda_despues_de_primera check (hora_segunda > hora_primera)
);
comment on column public.asambleas.convocada_en is 'Fecha de envío de la convocatoria, para comprobar los 15 días de antelación.';

create table public.puntos_orden (
  id uuid primary key default gen_random_uuid(),
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  orden integer not null check (orden > 0),
  titulo text not null,
  descripcion text,
  requiere_votacion boolean not null default true,
  materia public.materia not null default 'ordinaria',
  tipo_mayoria public.tipo_mayoria not null default 'simple',
  votacion_secreta boolean not null default true,
  estado public.estado_punto not null default 'pendiente',
  -- Resultado guardado al cerrar la votación (para el acta y el historial).
  votos_si integer,
  votos_no integer,
  votos_abstencion integer,
  base_presentes_representados integer,
  aprobado boolean,
  abierto_en timestamptz,
  cerrado_en timestamptz,
  unique (asamblea_id, orden)
);

-- Foto del censo para una asamblea concreta: quién tenía derecho a voto ese día.
create table public.participantes (
  id uuid primary key default gen_random_uuid(),
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  socio_id uuid not null references public.socios (id) on delete cascade,
  derecho_voto boolean not null,
  -- Código personal de 6 caracteres, válido solo para esta asamblea. Se borra al finalizar.
  codigo_acceso text,
  presente boolean not null default false,
  llegada_en timestamptz,
  -- Sesión anónima del móvil del socio (Supabase Auth). Se borra al finalizar.
  auth_uid uuid,
  unique (asamblea_id, socio_id),
  unique (asamblea_id, codigo_acceso),
  unique (asamblea_id, auth_uid)
);

create table public.delegaciones (
  id uuid primary key default gen_random_uuid(),
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  representado_id uuid not null unique references public.participantes (id) on delete cascade,
  representante_id uuid not null references public.participantes (id) on delete cascade,
  creada_en timestamptz not null default now(),
  constraint no_representarse_a_si_mismo check (representado_id <> representante_id)
);
comment on column public.delegaciones.representado_id is 'Único: cada socio solo puede delegar una vez.';

create table public.votos (
  id uuid primary key default gen_random_uuid(),
  punto_id uuid not null references public.puntos_orden (id) on delete cascade,
  -- Por quién cuenta el voto (el propio socio o su representado).
  participante_id uuid not null references public.participantes (id) on delete cascade,
  -- Quién pulsó el botón.
  emitido_por uuid not null references public.participantes (id) on delete cascade,
  -- En votación secreta se pone a null al cerrar: queda que votó, no qué votó.
  opcion public.opcion_voto,
  emitido_en timestamptz not null default now(),
  unique (punto_id, participante_id)
);

-- Libro de actas. Una acta definitiva no se modifica: se corrige con otra que la rectifica.
create table public.actas (
  id uuid primary key default gen_random_uuid(),
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  contenido text not null default '',
  estado public.estado_acta not null default 'borrador',
  generada_con_ia boolean not null default false,
  rectifica_a uuid references public.actas (id),
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now()
);

-- Registro de lo que ocurre en la sesión, para poder justificar el acta.
create table public.registro_eventos (
  id bigint generated always as identity primary key,
  asamblea_id uuid not null references public.asambleas (id) on delete cascade,
  tipo text not null,
  detalle jsonb not null default '{}'::jsonb,
  autor uuid default auth.uid(),
  creado_en timestamptz not null default now()
);

-- Índices para las búsquedas más frecuentes.
create index on public.socios (asociacion_id);
create index on public.asambleas (asociacion_id);
create index on public.puntos_orden (asamblea_id);
create index on public.participantes (asamblea_id);
create index on public.participantes (auth_uid);
create index on public.delegaciones (asamblea_id);
create index on public.delegaciones (representante_id);
create index on public.votos (punto_id);
create index on public.actas (asamblea_id);
create index on public.registro_eventos (asamblea_id);


-- ---------------------------------------------------------------------
-- 3. Funciones auxiliares de permisos
--    security definer: se ejecutan con permisos del propietario para poder
--    consultar perfiles_secretaria sin que las propias reglas RLS lo impidan.
--    search_path vacío: evita que alguien las engañe con tablas falsas.
-- ---------------------------------------------------------------------

create function public.es_secretaria_de(p_asociacion uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles_secretaria
    where user_id = auth.uid() and asociacion_id = p_asociacion
  );
$$;

create function public.es_secretaria_de_asamblea(p_asamblea uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.asambleas a
    join public.perfiles_secretaria p on p.asociacion_id = a.asociacion_id
    where a.id = p_asamblea and p.user_id = auth.uid()
  );
$$;

-- ¿El usuario actual (sesión anónima del móvil) es participante de esta asamblea?
create function public.mi_participante_en(p_asamblea uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.participantes
  where asamblea_id = p_asamblea and auth_uid = auth.uid() and auth.uid() is not null;
$$;


-- ---------------------------------------------------------------------
-- 4. Reglas de seguridad por fila (RLS)
--    Con RLS activado, nadie ve ni toca una fila salvo que una política
--    lo permita. Las acciones de los socios (registrarse, votar) se harán
--    con funciones específicas en próximos hitos, nunca escribiendo
--    directamente en las tablas.
-- ---------------------------------------------------------------------

alter table public.asociaciones enable row level security;
alter table public.perfiles_secretaria enable row level security;
alter table public.socios enable row level security;
alter table public.asambleas enable row level security;
alter table public.puntos_orden enable row level security;
alter table public.participantes enable row level security;
alter table public.delegaciones enable row level security;
alter table public.votos enable row level security;
alter table public.actas enable row level security;
alter table public.registro_eventos enable row level security;

-- Asociaciones: la secretaría ve y edita la suya. Nadie las crea desde la app.
create policy "secretaria lee su asociacion" on public.asociaciones
  for select to authenticated using (public.es_secretaria_de(id));
create policy "secretaria edita su asociacion" on public.asociaciones
  for update to authenticated using (public.es_secretaria_de(id)) with check (public.es_secretaria_de(id));

-- Perfil: cada usuario ve el suyo.
create policy "cada usuario lee su perfil" on public.perfiles_secretaria
  for select to authenticated using (user_id = auth.uid());

-- Socios: solo la secretaría de esa asociación.
create policy "secretaria gestiona socios" on public.socios
  for all to authenticated
  using (public.es_secretaria_de(asociacion_id))
  with check (public.es_secretaria_de(asociacion_id));

-- Asambleas: la secretaría las gestiona; el socio registrado ve la suya.
create policy "secretaria gestiona asambleas" on public.asambleas
  for all to authenticated
  using (public.es_secretaria_de(asociacion_id))
  with check (public.es_secretaria_de(asociacion_id));
create policy "participante lee su asamblea" on public.asambleas
  for select to authenticated using (public.mi_participante_en(id) is not null);

-- Orden del día: igual que las asambleas.
create policy "secretaria gestiona puntos" on public.puntos_orden
  for all to authenticated
  using (public.es_secretaria_de_asamblea(asamblea_id))
  with check (public.es_secretaria_de_asamblea(asamblea_id));
create policy "participante lee puntos" on public.puntos_orden
  for select to authenticated using (public.mi_participante_en(asamblea_id) is not null);

-- Participantes: la secretaría todo; el socio solo su propia fila.
create policy "secretaria gestiona participantes" on public.participantes
  for all to authenticated
  using (public.es_secretaria_de_asamblea(asamblea_id))
  with check (public.es_secretaria_de_asamblea(asamblea_id));
create policy "participante lee su fila" on public.participantes
  for select to authenticated using (auth_uid = auth.uid());

-- Delegaciones: la secretaría las registra; el socio ve las que le afectan.
create policy "secretaria gestiona delegaciones" on public.delegaciones
  for all to authenticated
  using (public.es_secretaria_de_asamblea(asamblea_id))
  with check (public.es_secretaria_de_asamblea(asamblea_id));
create policy "participante lee sus delegaciones" on public.delegaciones
  for select to authenticated using (
    public.mi_participante_en(asamblea_id) in (representado_id, representante_id)
  );

-- Votos: nadie inserta directamente (se hará con una función que valida todo).
-- La secretaría puede leerlos para el recuento; el socio solo los que emitió.
create policy "secretaria lee votos" on public.votos
  for select to authenticated using (
    exists (
      select 1 from public.puntos_orden p
      where p.id = punto_id and public.es_secretaria_de_asamblea(p.asamblea_id)
    )
  );
create policy "participante lee sus votos" on public.votos
  for select to authenticated using (
    exists (
      select 1 from public.participantes pa
      where pa.id = emitido_por and pa.auth_uid = auth.uid()
    )
  );

-- Actas y registro: solo la secretaría.
create policy "secretaria gestiona actas" on public.actas
  for all to authenticated
  using (public.es_secretaria_de_asamblea(asamblea_id))
  with check (public.es_secretaria_de_asamblea(asamblea_id));
create policy "secretaria lee registro" on public.registro_eventos
  for select to authenticated using (public.es_secretaria_de_asamblea(asamblea_id));
create policy "secretaria anota en registro" on public.registro_eventos
  for insert to authenticated with check (public.es_secretaria_de_asamblea(asamblea_id));


-- ---------------------------------------------------------------------
-- 5. Disparadores
-- ---------------------------------------------------------------------

-- Un acta definitiva no se puede modificar ni borrar (libro de actas).
create function public.proteger_acta_definitiva()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.estado = 'definitiva' then
    raise exception 'El acta es definitiva y no se puede modificar. Crea una rectificación.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  new.actualizada_en := now();
  return new;
end;
$$;

create trigger proteger_acta_definitiva
  before update or delete on public.actas
  for each row execute function public.proteger_acta_definitiva();


-- ---------------------------------------------------------------------
-- 6. Tiempo real: estas tablas avisan de sus cambios a las pantallas.
--    Realtime respeta las reglas RLS: cada pantalla solo recibe lo que puede leer.
-- ---------------------------------------------------------------------

alter publication supabase_realtime add table
  public.asambleas,
  public.puntos_orden,
  public.participantes,
  public.delegaciones,
  public.votos;
