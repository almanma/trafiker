-- Registro de cambios de configuración (spec cuentas-y-permisos).
-- Se corre con `supabase test db`. Todo pasa dentro de una transacción que se deshace al final.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- ───────── Datos de prueba (como servidor) ─────────
-- Cuentas: aaaa… = administradora · cccc…0a = cliente A
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@prueba.test'),
  ('cccccccc-0000-0000-0000-00000000000a', 'cliente-a@prueba.test');
insert into public.organizations (id, nombre, slug) values ('00000000-0000-0000-0000-00000000a001', 'Agencia', 'agencia');
insert into public.clients (id, organization_id, nombre) values ('00000000-0000-0000-0000-00000000c00a', '00000000-0000-0000-0000-00000000a001', 'Cliente A');
insert into public.memberships (user_id, organization_id, rol) values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000a001', 'admin');
insert into public.memberships (user_id, client_id, rol) values ('cccccccc-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000c00a', 'cliente');
insert into public.radars (id, client_id, nombre) values ('00000000-0000-0000-0000-00000000d00a', '00000000-0000-0000-0000-00000000c00a', 'Radar A');
insert into public.radar_keywords (radar_id, palabra) values ('00000000-0000-0000-0000-00000000d00a', 'metro');

-- ───────── La administradora quita «metro» ─────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

delete from public.radar_keywords where palabra = 'metro';

select is(
  (select count(*)::int from public.audit_log where tabla = 'radar_keywords' and accion = 'delete'),
  1, 'quitar una palabra clave deja una fila en el registro'
);
select is(
  (select actor_id from public.audit_log where tabla = 'radar_keywords' and accion = 'delete'),
  'aaaaaaaa-0000-0000-0000-000000000001'::uuid, 'la fila dice qué cuenta hizo el cambio'
);
select is(
  (select antes ->> 'palabra' from public.audit_log where tabla = 'radar_keywords' and accion = 'delete'),
  'metro', 'la fila dice qué se quitó'
);
select is(
  (select (antes ->> 'radar_id')::uuid from public.audit_log where tabla = 'radar_keywords' and accion = 'delete'),
  '00000000-0000-0000-0000-00000000d00a'::uuid, 'la fila dice de qué radar se quitó'
);
select ok(
  (select created_at is not null from public.audit_log where tabla = 'radar_keywords' and accion = 'delete'),
  'la fila tiene fecha y hora'
);

-- Guardar sin cambiar nada no deja fila.
update public.radars set nombre = nombre where id = '00000000-0000-0000-0000-00000000d00a';
select is(
  (select count(*)::int from public.audit_log where tabla = 'radars' and accion = 'update'),
  0, 'guardar sin cambios no deja fila'
);

-- Nadie con sesión escribe en el registro a mano.
select throws_ok(
  $$ insert into public.audit_log (tabla, accion) values ('radars', 'insert') $$,
  '42501', null, 'nadie escribe el registro a mano'
);

-- ───────── La cuenta de cliente no ve el registro ─────────
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is((select count(*)::int from public.audit_log), 0, 'el cliente no ve ninguna fila del registro');

select * from finish();
rollback;
