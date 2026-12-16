-- =====================================================================
-- Asamblea en vivo · Hito 3 · Permisos de tabla (GRANT)
--
-- Por qué existe este archivo: en los proyectos nuevos de Supabase, las
-- tablas creadas con SQL no dan permiso automático a los roles de la API.
-- Sin estos GRANT, Postgres rechaza cualquier consulta ("permission denied")
-- antes incluso de mirar las reglas RLS.
--
-- Dos capas de seguridad:
--   1. GRANT: qué rol puede tocar la tabla (esta migración).
--   2. RLS: qué filas puede ver o cambiar (migración del esquema inicial).
--
-- Roles de Supabase:
--   anon          -> sin sesión. NO recibe permisos sobre tablas.
--   authenticated -> con sesión (secretaría o socio con sesión anónima).
--                    Recibe permisos, y RLS decide qué filas.
--   service_role  -> scripts con la secret key (se salta RLS).
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Funciones auxiliares de permisos: solo para usuarios con sesión.
revoke execute on function public.es_secretaria_de(uuid) from public, anon;
revoke execute on function public.es_secretaria_de_asamblea(uuid) from public, anon;
revoke execute on function public.mi_participante_en(uuid) from public, anon;
grant execute on function public.es_secretaria_de(uuid) to authenticated, service_role;
grant execute on function public.es_secretaria_de_asamblea(uuid) to authenticated, service_role;
grant execute on function public.mi_participante_en(uuid) to authenticated, service_role;

-- Las tablas que se creen en próximos hitos recibirán los mismos permisos.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
