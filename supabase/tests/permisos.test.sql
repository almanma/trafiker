-- Permisos dentro de la base (spec cuentas-y-permisos; design.md, «Seguridad»).
-- Se corre con `supabase test db`. Todo pasa dentro de una transacción que se deshace al final.
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

-- ───────── Datos de prueba (como servidor) ─────────
-- Cuentas:
--   aaaa…01 admin de la agencia 1 · aaaa…02 admin de OTRA agencia
--   cccc…0a cliente A · cccc…0b cliente B · cccc…ab asesor de A y de B
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@prueba.test'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'admin-otra@prueba.test'),
  ('cccccccc-0000-0000-0000-00000000000a', 'cliente-a@prueba.test'),
  ('cccccccc-0000-0000-0000-00000000000b', 'cliente-b@prueba.test'),
  ('cccccccc-0000-0000-0000-0000000000ab', 'asesor@prueba.test');

insert into public.organizations (id, nombre, slug) values
  ('00000000-0000-0000-0000-00000000a001', 'Agencia', 'agencia'),
  ('00000000-0000-0000-0000-00000000a002', 'Otra agencia', 'otra');
insert into public.clients (id, organization_id, nombre) values
  ('00000000-0000-0000-0000-00000000c00a', '00000000-0000-0000-0000-00000000a001', 'Cliente A'),
  ('00000000-0000-0000-0000-00000000c00b', '00000000-0000-0000-0000-00000000a001', 'Cliente B'),
  ('00000000-0000-0000-0000-00000000c00f', '00000000-0000-0000-0000-00000000a002', 'Cliente de otra agencia');
insert into public.memberships (user_id, organization_id, client_id, rol) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000a001', null, 'admin'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000a002', null, 'admin'),
  ('cccccccc-0000-0000-0000-00000000000a', null, '00000000-0000-0000-0000-00000000c00a', 'cliente'),
  ('cccccccc-0000-0000-0000-00000000000b', null, '00000000-0000-0000-0000-00000000c00b', 'cliente'),
  ('cccccccc-0000-0000-0000-0000000000ab', null, '00000000-0000-0000-0000-00000000c00a', 'cliente'),
  ('cccccccc-0000-0000-0000-0000000000ab', null, '00000000-0000-0000-0000-00000000c00b', 'cliente');

-- Radares: A, A archivado, B y uno de la otra agencia.
insert into public.radars (id, client_id, nombre, archived_at) values
  ('00000000-0000-0000-0000-00000000d00a', '00000000-0000-0000-0000-00000000c00a', 'Radar A', null),
  ('00000000-0000-0000-0000-00000000d0aa', '00000000-0000-0000-0000-00000000c00a', 'Radar A viejo', now()),
  ('00000000-0000-0000-0000-00000000d00b', '00000000-0000-0000-0000-00000000c00b', 'Radar B', null),
  ('00000000-0000-0000-0000-00000000d00f', '00000000-0000-0000-0000-00000000c00f', 'Radar ajeno', null);

-- Parte privada del radar A.
insert into public.radar_keywords (radar_id, palabra) values ('00000000-0000-0000-0000-00000000d00a', 'metro');
insert into public.radar_strategy (radar_id, tono, postura) values ('00000000-0000-0000-0000-00000000d00a', 'Firme', 'Defender el metro');
insert into public.radar_actors (id, radar_id, nombre) values ('00000000-0000-0000-0000-0000000ac001', '00000000-0000-0000-0000-00000000d00a', 'Concejo de Bogotá');
insert into public.radar_actor_relations (radar_actor_id, relacion) values ('00000000-0000-0000-0000-0000000ac001', 'entidad');
-- En el radar B, la sección Ideas está apagada.
insert into public.radar_sections (radar_id, element_id, visible, orden) values ('00000000-0000-0000-0000-00000000d00b', '/ideas', false, 5);

-- Base común: un medio, tres hechos. S1 entró a A, S2 entró a B, S3 a ninguno.
insert into public.media (id, slug, nombre, fuente_tipo) values ('00000000-0000-0000-0000-00000000e001', 'medio', 'Medio', 'rss');
insert into public.ingestion_runs (media_id, estado) values ('00000000-0000-0000-0000-00000000e001', 'ok');
insert into public.articles (id, media_id, url, titular, publicado_at) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000e001', 'https://medio.co/1', 'Nota 1', now()),
  ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-00000000e001', 'https://medio.co/2', 'Nota 2', now());
insert into public.stories (id, slug, titular, fecha) values
  ('00000000-0000-0000-0000-00000000b001', 's1', 'Hecho 1', current_date),
  ('00000000-0000-0000-0000-00000000b002', 's2', 'Hecho 2', current_date),
  ('00000000-0000-0000-0000-00000000b003', 's3', 'Hecho 3', current_date);
insert into public.story_articles (story_id, article_id) values
  ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000f001'),
  ('00000000-0000-0000-0000-00000000b002', '00000000-0000-0000-0000-00000000f002');
insert into public.radar_story_matches (id, radar_id, story_id, nivel, entro_por_usuario, criterio_version) values
  ('00000000-0000-0000-0000-000000009001', '00000000-0000-0000-0000-00000000d00a', '00000000-0000-0000-0000-00000000b001', 'contexto', 'Coincide con una palabra clave del radar', '1'),
  ('00000000-0000-0000-0000-000000009002', '00000000-0000-0000-0000-00000000d00b', '00000000-0000-0000-0000-00000000b002', 'agenda', 'Entró por: el tema Salud en su territorio', '1');
insert into public.radar_match_reasons (match_id, tipo, texto) values ('00000000-0000-0000-0000-000000009001', 'clave', 'metro');
insert into public.claims (id, story_id, texto, dicho_url) values
  ('00000000-0000-0000-0000-00000000ca01', '00000000-0000-0000-0000-00000000b001', 'Dato 1', 'https://medio.co/1'),
  ('00000000-0000-0000-0000-00000000ca02', '00000000-0000-0000-0000-00000000b002', 'Dato 2', 'https://medio.co/2');
insert into public.fact_checks (claim_id, veredicto, fuente, fuente_tipo, url) values
  ('00000000-0000-0000-0000-00000000ca01', 'falso', 'Verificador', 'fact_checker', 'https://verificador.co/1');

-- Salida: briefs de A (uno listo, uno en borrador), ideas de A y de B, una marca en A.
insert into public.briefs (radar_id, fecha, edicion, estado) values
  ('00000000-0000-0000-0000-00000000d00a', current_date, 'manana', 'listo'),
  ('00000000-0000-0000-0000-00000000d00a', current_date, 'tarde', 'borrador');
insert into public.content_ideas (id, radar_id, titulo, formato) values
  ('00000000-0000-0000-0000-00000001de0a', '00000000-0000-0000-0000-00000000d00a', 'Idea de A', 'video'),
  ('00000000-0000-0000-0000-00000001de0b', '00000000-0000-0000-0000-00000000d00b', 'Idea de B', 'hilo');
insert into public.calibration_marks (radar_id, story_id, valor, marked_by) values
  ('00000000-0000-0000-0000-00000000d00a', '00000000-0000-0000-0000-00000000b001', 'importa', 'aaaaaaaa-0000-0000-0000-000000000001');

-- ═════════ Sin sesión ═════════
set local role anon;
select throws_ok($$ select * from public.radars $$, '42501', null, 'sin sesión no se puede leer ningún radar');
select throws_ok($$ select * from public.media_health $$, '42501', null, 'sin sesión no se ve ni la salud de los medios');

-- ═════════ Cliente A ═════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select results_eq($$ select nombre from public.radars order by nombre $$, $$ values ('Radar A') $$,
  'el cliente A ve solo su radar activo: ni el archivado, ni el de B, ni el de otra agencia');
select is_empty($$ select 1 from public.radars where id = '00000000-0000-0000-0000-00000000d00b' $$,
  'pedir el radar de B por su id no devuelve nada, igual que si no existiera');
select results_eq($$ select nombre from public.clients $$, $$ values ('Cliente A') $$, 'el cliente A solo ve su cliente');
select results_eq($$ select slug from public.stories $$, $$ values ('s1') $$, 'el cliente A solo ve los hechos que entraron a su radar');
select results_eq($$ select titular from public.articles $$, $$ values ('Nota 1') $$, 'y solo las notas de esos hechos');
select results_eq($$ select entro_por_usuario from public.radar_story_matches $$, $$ values ('Coincide con una palabra clave del radar') $$,
  'el cliente recibe el «Entró por…» ya escrito, sin la palabra clave');

select is_empty($$ select 1 from public.radar_keywords $$, 'el cliente no recibe palabras clave, ni de su propio radar');
select is_empty($$ select 1 from public.radar_strategy $$, 'el cliente no recibe tono ni postura');
select is_empty($$ select 1 from public.radar_actor_relations $$, 'el cliente no recibe la relación de los actores');
select is_empty($$ select 1 from public.radar_match_reasons $$, 'el cliente no recibe los motivos completos');
select is_empty($$ select 1 from public.calibration_marks $$, 'el cliente no recibe marcas de calibración');
select is_empty($$ select 1 from public.ingestion_runs $$, 'el cliente no lee las lecturas de los medios');
select results_eq($$ select nombre from public.radar_actors $$, $$ values ('Concejo de Bogotá') $$, 'el cliente sí ve el nombre del actor, sin su relación');

select results_eq($$ select edicion::text from public.briefs $$, $$ values ('manana') $$, 'el cliente ve el brief listo y no el borrador');
select results_eq($$ select titulo from public.content_ideas $$, $$ values ('Idea de A') $$, 'el cliente A ve solo las ideas de su radar');
select results_eq($$ select veredicto::text from public.fact_checks $$, $$ values ('falso') $$, 'el cliente ve la verificación de su hecho');
select is((select count(*)::int from public.claims), 1, 'y no la afirmación de un hecho ajeno');
select is((select count(*)::int from public.media_health where slug = 'medio'), 1, 'el cliente ve el estado de los medios');
select is((select ultimo_estado::text from public.media_health where slug = 'medio'), 'ok', 'con su última lectura');
select is((select count(*)::int from public.profiles), 1, 'el cliente ve solo su propio perfil');

-- Escribir
select lives_ok($$ update public.content_ideas set columna = 'produccion' where titulo = 'Idea de A' $$, 'el cliente puede mover su idea de columna');
select throws_ok($$ update public.content_ideas set titulo = 'Otra cosa' where titulo = 'Idea de A' $$, '42501', null, 'pero no puede editarla');
select throws_ok($$ insert into public.radar_keywords (radar_id, palabra) values ('00000000-0000-0000-0000-00000000d00a', 'peajes') $$,
  '42501', null, 'el cliente no puede agregar palabras clave');
select throws_ok($$ insert into public.memberships (user_id, organization_id, rol) values ('cccccccc-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000a001', 'admin') $$,
  '42501', null, 'el cliente no puede darse acceso de administrador');
update public.memberships set rol = 'admin', client_id = null, organization_id = '00000000-0000-0000-0000-00000000a001' where user_id = 'cccccccc-0000-0000-0000-00000000000a';
select results_eq($$ select rol::text from public.memberships where user_id = 'cccccccc-0000-0000-0000-00000000000a' $$, $$ values ('cliente') $$,
  'el cliente intenta cambiar su rol y sigue siendo cliente');

-- ═════════ Cliente B: Ideas apagada ═════════
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select is_empty($$ select 1 from public.content_ideas $$, 'con Ideas apagada, el cliente B no recibe ideas');
select results_eq($$ select slug from public.stories $$, $$ values ('s2') $$, 'el cliente B solo ve su hecho');

-- ═════════ Asesor de A y de B ═════════
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-0000000000ab","role":"authenticated"}', true);
select results_eq($$ select nombre from public.radars order by nombre $$, $$ values ('Radar A'), ('Radar B') $$,
  'una persona de dos clientes ve los radares de los dos');

-- ═════════ Administradora de la agencia ═════════
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$ select nombre from public.radars order by nombre $$, $$ values ('Radar A'), ('Radar A viejo'), ('Radar B') $$,
  'la administradora ve todos los radares de su agencia, también los archivados, y ninguno de otra');
select results_eq($$ select palabra from public.radar_keywords $$, $$ values ('metro') $$, 'la administradora sí ve las palabras clave');
select results_eq($$ select postura from public.radar_strategy $$, $$ values ('Defender el metro') $$, 'y la postura');
select lives_ok($$ insert into public.memberships (user_id, client_id, rol) values ('cccccccc-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000c00a', 'cliente') $$,
  'la administradora puede dar acceso a otra persona');
delete from public.memberships where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is((select count(*)::int from public.memberships where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 1,
  'la administradora no puede quitarse su propio acceso');

-- ═════════ Administradora de OTRA agencia ═════════
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
select results_eq($$ select nombre from public.radars $$, $$ values ('Radar ajeno') $$, 'la admin de otra agencia solo ve los radares de su agencia');
select is_empty($$ select 1 from public.radar_keywords $$, 'y no ve las palabras clave de la agencia 1');

select * from finish();
rollback;
