-- Personalización de marca por asociación.

alter table public.asociaciones
  add column tema text not null default 'crealu'
    constraint asociaciones_tema_valido
    check (tema in ('crealu', 'bosque', 'oceano', 'uva', 'coral')),
  add column logo_url text;

comment on column public.asociaciones.tema is 'Tema visual predefinido de la asociación.';
comment on column public.asociaciones.logo_url is 'URL pública del logo PNG, JPG/JPEG o WebP de la asociación.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'logos',
  'logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "logos publicos se leen" on storage.objects
  for select to public
  using (bucket_id = 'logos');

create policy "secretaria sube logo de su asociacion" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'logos'
    and split_part(name, '/', 1) in (
      select asociacion_id::text
      from public.perfiles_secretaria
      where user_id = auth.uid()
    )
  );

create policy "secretaria reemplaza logo de su asociacion" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'logos'
    and split_part(name, '/', 1) in (
      select asociacion_id::text
      from public.perfiles_secretaria
      where user_id = auth.uid()
    )
  )
  with check (
    bucket_id = 'logos'
    and split_part(name, '/', 1) in (
      select asociacion_id::text
      from public.perfiles_secretaria
      where user_id = auth.uid()
    )
  );

create policy "secretaria elimina logo de su asociacion" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'logos'
    and split_part(name, '/', 1) in (
      select asociacion_id::text
      from public.perfiles_secretaria
      where user_id = auth.uid()
    )
  );

-- Los datos públicos de la entrada incluyen la marca mínima de la asociación.
-- Su tipo de retorno cambia: CREATE OR REPLACE no puede modificar la forma
-- de una función RETURNS TABLE, por eso se elimina y se crea de nuevo.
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
  logo_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.titulo, a.fecha, a.hora_primera, a.lugar, s.nombre, a.estado, s.tema, s.logo_url
  from public.asambleas a
  join public.asociaciones s on s.id = a.asociacion_id
  where a.token_qr = p_token;
$$;

revoke execute on function public.info_asamblea_por_token(text) from public;
grant execute on function public.info_asamblea_por_token(text) to anon, authenticated, service_role;
