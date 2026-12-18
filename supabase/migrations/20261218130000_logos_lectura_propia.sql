-- Hito 17 · Arreglo: la secretaría no podía guardar el logo.
--
-- La migración 20261218090000 quitó la lectura pública del bucket «logos» (para que no se pudieran
-- listar los archivos). Pero Supabase Storage necesita permiso de lectura (SELECT) para subir
-- con «upsert», para reemplazar y para borrar, así que la subida fallaba con
-- «new row violates row-level security policy».
--
-- Solución: cada secretaría puede leer SOLO la carpeta de su asociación. Nadie puede listar las demás.
-- Las URL públicas de los logos siguen funcionando para todos porque el bucket es público.
-- Se puede ejecutar más de una vez.

drop policy if exists "secretaria lee logos de su asociacion" on storage.objects;

create policy "secretaria lee logos de su asociacion" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'logos'
    and split_part(name, '/', 1) in (
      select asociacion_id::text
      from public.perfiles_secretaria
      where user_id = auth.uid()
    )
  );
