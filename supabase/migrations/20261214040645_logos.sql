-- ════════════════════════════════════════════════════════════════════
-- Logos de los clientes en Supabase Storage (cambio guardar-radares, D6).
--
-- Carpeta privada `logos`: máximo 150 KB, solo PNG, JPG o WebP (el servicio
-- de Storage rechaza lo demás). Cada logo vive en `<radar_id>/logo.<ext>`, y
-- `radars.logo_path` apunta ahí.
--
-- Reglas sobre `storage.objects`, a partir del radar de la ruta:
--   · subir, cambiar o borrar: administradora de la agencia de ese radar;
--   · leer: quien tiene acceso a ese radar (el cliente B no baja el logo
--     del radar de A, aunque sepa la ruta).
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', false, 153600, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- El radar de una ruta `<radar_id>/…`. Vacío si la primera carpeta no es un id
-- válido (así una ruta rara no rompe la regla: simplemente no da permiso).
create or replace function private.radar_de_ruta(ruta text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(ruta, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(ruta, '/', 1)::uuid
  end;
$$;
revoke execute on function private.radar_de_ruta(text) from public, anon;
grant execute on function private.radar_de_ruta(text) to authenticated, service_role;

create policy "logos: lee quien tiene acceso al radar" on storage.objects
  for select to authenticated
  using (bucket_id = 'logos' and private.has_radar_access(private.radar_de_ruta(name)));

create policy "logos: sube la administradora del radar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'logos' and private.is_admin_of_radar(private.radar_de_ruta(name)));

create policy "logos: cambia la administradora del radar" on storage.objects
  for update to authenticated
  using (bucket_id = 'logos' and private.is_admin_of_radar(private.radar_de_ruta(name)))
  with check (bucket_id = 'logos' and private.is_admin_of_radar(private.radar_de_ruta(name)));

create policy "logos: borra la administradora del radar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'logos' and private.is_admin_of_radar(private.radar_de_ruta(name)));
