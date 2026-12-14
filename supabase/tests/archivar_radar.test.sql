-- Archivar y restaurar un radar (cambio guardar-radares): «Archivar» reemplaza a
-- «Eliminar». El cliente deja de ver el radar, y al restaurarlo vuelve con sus
-- marcas de calibración. Se corre con `supabase test db`; todo se deshace al final.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- ───────── Datos de prueba (como servidor) ─────────
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@prueba.test'),
  ('cccccccc-0000-0000-0000-00000000000b', 'cliente-b@prueba.test');
insert into public.organizations (id, nombre, slug) values ('00000000-0000-0000-0000-00000000a001', 'Agencia', 'agencia-prueba');
insert into public.clients (id, organization_id, nombre) values ('00000000-0000-0000-0000-00000000c00b', '00000000-0000-0000-0000-00000000a001', 'Cliente B');
insert into public.memberships (user_id, organization_id, rol) values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000a001', 'admin');
insert into public.memberships (user_id, client_id, rol) values ('cccccccc-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000c00b', 'cliente');
-- Con una versión anterior: dentro de la transacción de la prueba, now() es siempre la misma hora.
insert into public.radars (id, client_id, nombre, updated_at) values ('00000000-0000-0000-0000-00000000d0bb', '00000000-0000-0000-0000-00000000c00b', 'Radar de Antioquia (prueba)', '2026-01-01');
insert into public.calibration_marks (radar_id, story_id, valor, marked_by)
select '00000000-0000-0000-0000-00000000d0bb', id, 'importa', 'aaaaaaaa-0000-0000-0000-000000000001' from public.stories order by slug limit 3;

create temporary table antes (version timestamptz) on commit drop;
insert into antes select updated_at from public.radars where id = '00000000-0000-0000-0000-00000000d0bb';
grant select on antes to authenticated;

-- ───────── El cliente B no puede archivar su radar ─────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000b","role":"authenticated"}', true);
update public.radars set archived_at = now() where id = '00000000-0000-0000-0000-00000000d0bb';
select is((select count(*)::int from public.radars where id = '00000000-0000-0000-0000-00000000d0bb'), 1, 'el cliente B intenta archivar su radar y lo sigue viendo');

-- ───────── La administradora lo archiva ─────────
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
update public.radars set archived_at = now() where id = '00000000-0000-0000-0000-00000000d0bb';
select isnt((select archived_at from public.radars where id = '00000000-0000-0000-0000-00000000d0bb'), null, 'la administradora archiva el radar');
select is((select count(*)::int from public.calibration_marks where radar_id = '00000000-0000-0000-0000-00000000d0bb'), 3, 'sus marcas de calibración siguen ahí');
select throws_ok(
  $$ select public.guardar_radar('{"id": "00000000-0000-0000-0000-00000000d0bb", "nombre": "Radar de Antioquia (prueba)"}', (select version from antes)) $$,
  'TRC01', null, 'quien lo estaba editando ya no puede guardar encima: archivar cambia la versión'
);

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.radars where id = '00000000-0000-0000-0000-00000000d0bb'), 0, 'el cliente B ya no ve el radar archivado');

-- ───────── La administradora lo restaura ─────────
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.radars where id = '00000000-0000-0000-0000-00000000d0bb'), 1, 'la administradora sí ve el radar archivado');
update public.radars set archived_at = null where id = '00000000-0000-0000-0000-00000000d0bb';
select is((select count(*)::int from public.calibration_marks where radar_id = '00000000-0000-0000-0000-00000000d0bb'), 3, 'al restaurar, el radar vuelve con sus 3 marcas');

select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is((select count(*)::int from public.radars where id = '00000000-0000-0000-0000-00000000d0bb'), 1, 'el cliente B vuelve a ver su radar');
select is((select count(*)::int from public.calibration_marks), 0, 'y sigue sin ver las marcas de calibración');

select * from finish();
rollback;
