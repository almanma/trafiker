-- Guardar un radar completo con `guardar_radar` (cambio guardar-radares).
-- Se corre con `supabase test db`. Todo pasa dentro de una transacción que se deshace al final.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- ───────── Datos de prueba (como servidor) ─────────
-- aaaa…1 = administradora de la agencia 1 · aaaa…2 = administradora de otra agencia · cccc…0a = cliente A
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@prueba.test'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'admin-otra@prueba.test'),
  ('cccccccc-0000-0000-0000-00000000000a', 'cliente-a@prueba.test');
insert into public.organizations (id, nombre, slug) values
  ('00000000-0000-0000-0000-00000000a001', 'Agencia', 'agencia-prueba'),
  ('00000000-0000-0000-0000-00000000a002', 'Otra agencia', 'otra-agencia-prueba');
insert into public.clients (id, organization_id, nombre) values ('00000000-0000-0000-0000-00000000c00a', '00000000-0000-0000-0000-00000000a001', 'Cliente A');
insert into public.memberships (user_id, organization_id, rol) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000a001', 'admin'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000a002', 'admin');
insert into public.memberships (user_id, client_id, rol) values ('cccccccc-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000c00a', 'cliente');

-- Un radar completo, como lo arma la pantalla.
create temporary table radar_base (j jsonb) on commit drop;
insert into radar_base values ('{
  "client_id": "00000000-0000-0000-0000-00000000c00a",
  "nombre": "Radar de prueba",
  "protagonista": "Andrea Rojas",
  "objetivo": "Campaña electoral",
  "tamano": "Bogotá",
  "roles": "Concejal",
  "ediciones": ["manana", "noche"],
  "nombre_cliente": "Equipo Andrea",
  "otros_nombres": ["Andrea"],
  "claves": ["metro", "seguridad", "Bogotá"],
  "tono": "Firme",
  "postura": "Defender el metro",
  "actores": [{"nombre": "Concejo de Bogotá", "relacion": "entidad"}, {"nombre": "Juan Pérez", "relacion": null}],
  "temas": ["Seguridad", "Justicia", "Deportes"],
  "territorios": ["bogota", "cundinamarca"],
  "medios": [{"slug": "el-tiempo", "canal": "prensa"}, {"slug": "noticias-uno", "canal": "youtube"}],
  "medios_propios": [{"nombre": "Blog del barrio", "url": "https://blog.example", "canal": "redes", "alcance": "regional"}],
  "secciones": [{"elemento": "/hoy", "visible": true, "orden": 1}, {"elemento": "/matriz", "visible": false, "orden": 2}]
}');
grant select on radar_base to authenticated;
create temporary table guardado (id uuid, version timestamptz) on commit drop;
grant select, insert, update on guardado to authenticated;

select is((select prosecdef from pg_proc where proname = 'guardar_radar'), false, 'guardar_radar corre con los permisos de quien la llama (security invoker)');

-- ───────── La administradora crea un radar completo ─────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into guardado select (r ->> 'id')::uuid, (r ->> 'version')::timestamptz from (select public.guardar_radar(j) r from radar_base) x;
select isnt((select id from guardado), null, 'la administradora crea el radar y recibe su id');
select is((select count(*)::int from public.radar_keywords where radar_id = (select id from guardado)), 3, 'se guardan las 3 palabras clave');
select is((select count(*)::int from public.radar_aliases where radar_id = (select id from guardado)), 1, 'se guarda el otro nombre');
select is(
  (select array_agg(a.nombre || ':' || coalesce(r.relacion::text, 'seguimiento') order by a.nombre) from public.radar_actors a left join public.radar_actor_relations r on r.radar_actor_id = a.id where a.radar_id = (select id from guardado)),
  array['Concejo de Bogotá:entidad', 'Juan Pérez:seguimiento'], 'se guardan los actores con su relación (sin relación = solo seguimiento)'
);
select is(
  (select array_agg(t.nombre order by t.nombre) from public.radar_topics rt join public.topics t on t.id = rt.topic_id where rt.radar_id = (select id from guardado)),
  array['Deportes', 'Justicia', 'Seguridad'], 'se guardan temas de cualquier grupo del asistente'
);
select is((select count(*)::int from public.radar_territories where radar_id = (select id from guardado)), 2, 'se guardan los 2 territorios');
select is((select count(*)::int from public.radar_media where radar_id = (select id from guardado)), 3, 'se guardan las 2 lecturas con su canal y el medio propio');
select is((select postura from public.radar_strategy where radar_id = (select id from guardado)), 'Defender el metro', 'se guardan tono y postura');
select is((select ediciones::text from public.radars where id = (select id from guardado)), '{manana,noche}', 'se guardan los briefs elegidos');
select is((select visible from public.radar_sections where radar_id = (select id from guardado) and element_id = '/matriz'), false, 'se guarda la vista');

-- ───────── La administradora quita «metro»: el registro dice solo eso ─────────
reset role;
delete from public.audit_log;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

update guardado set version = (x.r ->> 'version')::timestamptz
from (
  select public.guardar_radar(
    jsonb_set(j, '{claves}', '["seguridad", "Bogotá"]') || jsonb_build_object('id', (select id from guardado)),
    (select version from guardado)
  ) r from radar_base
) x;
reset role;
select is(
  (select array_agg(antes ->> 'palabra') from public.audit_log where tabla = 'radar_keywords'),
  array['metro'], 'quitar «metro» deja una sola fila en el registro: el borrado de «metro»'
);
select is(
  (select count(*)::int from public.audit_log where tabla <> 'radar_keywords'),
  0, 'y ninguna fila de lo que no cambió (otros nombres, actores, temas, medios, vista)'
);
select is(
  (select actor_id from public.audit_log where tabla = 'radar_keywords'),
  'aaaaaaaa-0000-0000-0000-000000000001'::uuid, 'la fila dice qué cuenta hizo el cambio'
);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ───────── Cambiar una relación y quitar un actor ─────────
update guardado set version = (x.r ->> 'version')::timestamptz
from (
  select public.guardar_radar(
    jsonb_set(jsonb_set(j, '{claves}', '["seguridad", "Bogotá"]'), '{actores}', '[{"nombre": "Concejo de Bogotá", "relacion": "rival"}]') || jsonb_build_object('id', (select id from guardado)),
    (select version from guardado)
  ) r from radar_base
) x;
select is(
  (select array_agg(a.nombre || ':' || coalesce(r.relacion::text, 'seguimiento')) from public.radar_actors a left join public.radar_actor_relations r on r.radar_actor_id = a.id where a.radar_id = (select id from guardado)),
  array['Concejo de Bogotá:rival'], 'cambiar la relación y quitar un actor se guarda'
);

-- ───────── Versión vieja: conflicto, y no cambia nada ─────────
select throws_ok(
  $$ select public.guardar_radar(jsonb_set(j, '{postura}', '"Otra postura"') || jsonb_build_object('id', (select id from guardado)), '2000-01-01'::timestamptz) from radar_base $$,
  'TRC01', null, 'guardar con una versión vieja responde conflicto'
);
select is((select postura from public.radar_strategy where radar_id = (select id from guardado)), 'Defender el metro', 'y la postura sigue igual');
select is((select count(*)::int from public.radar_keywords where radar_id = (select id from guardado)), 2, 'y las palabras clave también');

-- ───────── Datos que no están en los catálogos ─────────
select throws_ok(
  $$ select public.guardar_radar(jsonb_set(j, '{temas}', '["Astronomía"]') || jsonb_build_object('id', (select id from guardado)), (select version from guardado)) from radar_base $$,
  'TRV01', null, 'un tema que no está en el catálogo se rechaza'
);
select throws_ok(
  $$ select public.guardar_radar(jsonb_set(j, '{medios}', '[{"slug": "medio-inventado", "canal": "prensa"}]') || jsonb_build_object('id', (select id from guardado)), (select version from guardado)) from radar_base $$,
  'TRV01', null, 'un medio que no está en el catálogo se rechaza'
);

-- ───────── Sin permiso ─────────
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok(
  $$ select public.guardar_radar(j || jsonb_build_object('id', (select id from guardado)), (select version from guardado)) from radar_base $$,
  '42501', null, 'el cliente A no puede cambiar su radar'
);
select throws_ok(
  $$ select public.guardar_radar(jsonb_set(j, '{nombre}', '"Radar del cliente"')) from radar_base $$,
  '42501', null, 'ni crear uno'
);

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$ select public.guardar_radar(j || jsonb_build_object('id', (select id from guardado)), (select version from guardado)) from radar_base $$,
  '42501', null, 'una administradora de otra agencia no puede cambiarlo'
);

reset role;
select is((select count(*)::int from public.radar_keywords where radar_id = (select id from guardado)), 2, 'después de los intentos sin permiso, el radar sigue igual');

select * from finish();
rollback;
