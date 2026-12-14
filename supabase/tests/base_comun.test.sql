-- Base común de notas (spec base-comun-de-notas): una sola copia para todos los radares,
-- y ningún cliente la puede escribir. Se corre con `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- ───────── Datos de prueba (como servidor) ─────────
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@prueba.test'),
  ('cccccccc-0000-0000-0000-00000000000a', 'cliente-a@prueba.test'),
  ('cccccccc-0000-0000-0000-00000000000b', 'cliente-b@prueba.test');
insert into public.organizations (id, nombre, slug) values ('00000000-0000-0000-0000-00000000a001', 'Agencia', 'agencia');
insert into public.clients (id, organization_id, nombre) values
  ('00000000-0000-0000-0000-00000000c00a', '00000000-0000-0000-0000-00000000a001', 'Cliente A'),
  ('00000000-0000-0000-0000-00000000c00b', '00000000-0000-0000-0000-00000000a001', 'Cliente B');
insert into public.memberships (user_id, organization_id, client_id, rol) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000a001', null, 'admin'),
  ('cccccccc-0000-0000-0000-00000000000a', null, '00000000-0000-0000-0000-00000000c00a', 'cliente'),
  ('cccccccc-0000-0000-0000-00000000000b', null, '00000000-0000-0000-0000-00000000c00b', 'cliente');
insert into public.radars (id, client_id, nombre) values
  ('00000000-0000-0000-0000-00000000d00a', '00000000-0000-0000-0000-00000000c00a', 'Radar A'),
  ('00000000-0000-0000-0000-00000000d00b', '00000000-0000-0000-0000-00000000c00b', 'Radar B');

-- Un hecho que entró a los dos radares, con una sola verificación.
insert into public.media (id, slug, nombre, fuente_tipo) values ('00000000-0000-0000-0000-00000000e001', 'medio', 'Medio', 'rss');
insert into public.articles (id, media_id, url, titular, publicado_at) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000e001', 'https://medio.co/1', 'Nota 1', now());
insert into public.stories (id, slug, titular, fecha) values ('00000000-0000-0000-0000-00000000b001', 's1', 'Hecho 1', current_date);
insert into public.story_articles (story_id, article_id) values ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000f001');
insert into public.radar_story_matches (radar_id, story_id, nivel, entro_por_usuario, criterio_version) values
  ('00000000-0000-0000-0000-00000000d00a', '00000000-0000-0000-0000-00000000b001', 'contexto', 'Entró por: un tema del radar', '1'),
  ('00000000-0000-0000-0000-00000000d00b', '00000000-0000-0000-0000-00000000b001', 'agenda', 'Entró por: un tema del radar', '1');
insert into public.claims (id, story_id, texto, dicho_url) values
  ('00000000-0000-0000-0000-00000000ca01', '00000000-0000-0000-0000-00000000b001', 'Dato 1', 'https://medio.co/1');
insert into public.fact_checks (id, claim_id, veredicto, fuente, fuente_tipo, url) values
  ('00000000-0000-0000-0000-0000000fc001', '00000000-0000-0000-0000-00000000ca01', 'falso', 'Verificador', 'fact_checker', 'https://verificador.co/1');
insert into public.topics (id, slug, nombre) values ('00000000-0000-0000-0000-0000000070a1', 'salud-prueba', 'Salud (prueba)');

-- ═════════ La misma verificación para los dos radares ═════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select results_eq($$ select id from public.fact_checks $$, $$ values ('00000000-0000-0000-0000-0000000fc001'::uuid) $$,
  'el cliente A lee la verificación del hecho');
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select results_eq($$ select id from public.fact_checks $$, $$ values ('00000000-0000-0000-0000-0000000fc001'::uuid) $$,
  'el cliente B lee esa misma verificación, no una copia');

-- ═════════ Un cliente no escribe en la base común ═════════
select throws_ok($$ insert into public.media (slug, nombre, fuente_tipo) values ('nuevo', 'Nuevo', 'rss') $$,
  '42501', null, 'el cliente no puede agregar medios');
update public.media set linea = 'centro';
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select linea::text from public.media where slug = 'medio'), 'a_validar', 'el cliente intenta asignar línea editorial a un medio y sigue «a validar»');
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$ insert into public.articles (media_id, url, titular, publicado_at) values ('00000000-0000-0000-0000-00000000e001', 'https://medio.co/9', 'Nota', now()) $$,
  '42501', null, 'el cliente no puede agregar notas');
select throws_ok($$ insert into public.stories (slug, titular, fecha) values ('s9', 'Hecho', current_date) $$,
  '42501', null, 'ni hechos');
update public.stories set titular = 'Cambiado';
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select titular from public.stories where slug = 's1'), 'Hecho 1', 'el cliente intenta cambiar un hecho y no cambia nada');
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$ insert into public.fact_checks (claim_id, veredicto, fuente, fuente_tipo, url) values ('00000000-0000-0000-0000-00000000ca01', 'verificado', 'Yo', 'fact_checker', 'https://x.co') $$,
  '42501', null, 'el cliente no puede agregar verificaciones');
delete from public.fact_checks;
select is((select count(*)::int from public.fact_checks where id = '00000000-0000-0000-0000-0000000fc001'), 1, 'ni borrarlas');
select throws_ok($$ insert into public.trend_points (topic_id, fuente, granularidad, momento, valor) values ('00000000-0000-0000-0000-0000000070a1', 'medios', 'dia', now(), 5) $$,
  '42501', null, 'el cliente no puede escribir tendencias');
select throws_ok($$ insert into public.topics (slug, nombre) values ('otro-prueba', 'Otro (prueba)') $$,
  '42501', null, 'el cliente no puede crear temas');

-- ═════════ La administradora tampoco escribe notas a mano ═════════
-- (la base común la llena solo el recolector, con la llave del servidor)
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$ insert into public.articles (media_id, url, titular, publicado_at) values ('00000000-0000-0000-0000-00000000e001', 'https://medio.co/9', 'Nota', now()) $$,
  '42501', null, 'la administradora no agrega notas desde la app');
select lives_ok($$ insert into public.topics (slug, nombre) values ('otro-prueba', 'Otro (prueba)') $$, 'la administradora sí puede crear temas');
select lives_ok($$ update public.media set linea = 'centro', linea_validada_por = 'aaaaaaaa-0000-0000-0000-000000000001', linea_validada_at = now() where slug = 'medio' $$,
  'y validar la línea editorial de un medio');

select * from finish();
rollback;
