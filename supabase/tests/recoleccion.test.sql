-- Recolección real (cambio recoleccion-real, grupo 2): registro de corridas,
-- notas pendientes, guardar un lote clasificado y retirar las líneas de ejemplo.
-- Usa las cuentas y medios del seed. Todo pasa dentro de una transacción que
-- se deshace al final.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

create temporary table ids (nombre text primary key, id uuid) on commit drop;
insert into ids values
  ('admin', '00000000-0000-4000-8000-0000000ad001'),
  ('clienteA', '00000000-0000-4000-8000-0000000c1a01'),
  ('ejemplo', (select id from public.stories where slug = 'cupo-endeudamiento-bogota')),
  ('movilidad', (select id from public.topics where nombre = 'Movilidad')),
  ('el-tiempo', (select id from public.media where slug = 'el-tiempo')),
  ('caracol', (select id from public.media where slug = 'caracol'));
grant select on ids to authenticated, service_role;

create function pg_temp.como(quien text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from ids where nombre = quien), 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
create function pg_temp.id(quien text) returns uuid language sql as $$ select id from ids where nombre = quien $$;

-- Tres notas reales de hoy, todavía sin hecho.
insert into public.articles (id, media_id, url, url_hash, titular, extracto, publicado_at, canal) values
  ('00000000-0000-4000-8000-00000000a101', pg_temp.id('el-tiempo'), 'https://www.eltiempo.com/bogota/prueba-uno', '', 'El Concejo aplaza el cupo del metro', 'El cupo solicitado es de 2,3 billones de pesos.', now() - interval '2 hours', 'prensa'),
  ('00000000-0000-4000-8000-00000000a102', pg_temp.id('caracol'), 'https://caracol.com.co/prueba-dos', '', 'Otra vez sin cupo para el metro', 'El Concejo de Bogotá no votó.', now() - interval '1 hour', 'prensa'),
  ('00000000-0000-4000-8000-00000000a103', pg_temp.id('caracol'), 'https://caracol.com.co/prueba-tres', '', 'Nota pendiente', null, now(), 'prensa');

-- ───────── Notas pendientes ─────────

select is((select count(*)::int from public.articulos_pendientes), 3, 'las tres notas reales sin hecho están pendientes');
select is(
  (select count(*)::int from public.articulos_pendientes p join public.story_articles sa on sa.article_id = p.id),
  0, 'ninguna nota de ejemplo aparece como pendiente');

select pg_temp.como('admin');
select throws_ok('select * from public.articulos_pendientes', '42501', null, 'una administradora no lee las notas pendientes: solo el servidor');
reset role;

-- ───────── Guardar un lote clasificado ─────────

select pg_temp.como('admin');
select throws_ok(
  $$select public.guardar_lote_clasificado('{}'::jsonb)$$,
  '42501', null, 'una administradora no puede guardar un lote: solo el servidor');
reset role;

set local role service_role;
select is(
  (public.guardar_lote_clasificado(jsonb_build_object(
    'nuevos', jsonb_build_array(jsonb_build_object(
      'clave', 'n1', 'slug', 'prueba-cupo-metro', 'titular', 'El Concejo aplaza el cupo del metro',
      'resumen', 'El cupo solicitado es de 2,3 billones de pesos.', 'fecha', current_date,
      'topic_id', pg_temp.id('movilidad'), 'territory_id', 'bogota',
      'actores', jsonb_build_array(jsonb_build_object('nombre', 'Concejo de Bogotá', 'menciones', 1)),
      'datos', jsonb_build_array(jsonb_build_object('dato', 'El cupo solicitado es de 2,3 billones de pesos.', 'fuente', 'El Tiempo', 'url', 'https://www.eltiempo.com/bogota/prueba-uno')))),
    'notas', jsonb_build_array(jsonb_build_object('articulo', '00000000-0000-4000-8000-00000000a101', 'clave', 'n1', 'tono', 'neutral', 'intensidad', 2)))
  ) ->> 'creados')::int,
  1, 'un lote con un hecho nuevo crea un hecho');
reset role;

select is((select es_ejemplo from public.stories where slug = 'prueba-cupo-metro'), false, 'el hecho nuevo es real, no de ejemplo');
select is(
  (select count(*)::int from public.story_articles sa join public.stories s on s.id = sa.story_id where s.slug = 'prueba-cupo-metro'),
  1, 'la nota quedó en su hecho');
select is(
  (select fuente || ' ' || url from public.story_facts f join public.stories s on s.id = f.story_id where s.slug = 'prueba-cupo-metro'),
  'El Tiempo https://www.eltiempo.com/bogota/prueba-uno', 'el dato clave queda con su medio y su enlace');

-- Una nota del día siguiente se suma al hecho que ya existe, con un actor repetido.
set local role service_role;
select is(
  (public.guardar_lote_clasificado(jsonb_build_object(
    'existentes', jsonb_build_array(jsonb_build_object(
      'hecho', (select id from public.stories where slug = 'prueba-cupo-metro'),
      'actores', jsonb_build_array(jsonb_build_object('nombre', 'concejo de bogota', 'menciones', 1)))),
    'notas', jsonb_build_array(jsonb_build_object('articulo', '00000000-0000-4000-8000-00000000a102', 'hecho', (select id from public.stories where slug = 'prueba-cupo-metro'), 'tono', 'contra')))
  ) ->> 'actualizados')::int,
  1, 'una nota se suma a un hecho real que ya existía');
reset role;

select is(
  (select count(*)::int from public.story_articles sa join public.stories s on s.id = sa.story_id where s.slug = 'prueba-cupo-metro'),
  2, 'el hecho ahora tiene las dos notas');
select is(
  (select count(*)::int || ' ' || sum(menciones)::text from public.story_actors a join public.stories s on s.id = a.story_id where s.slug = 'prueba-cupo-metro'),
  '1 2', 'el mismo actor escrito distinto no se repite: suma menciones');
select is((select count(*)::int from public.articulos_pendientes), 1, 'solo queda pendiente la nota sin hecho');

-- Un lote con un error no deja nada guardado.
set local role service_role;
select throws_ok(
  format($$select public.guardar_lote_clasificado(jsonb_build_object(
    'nuevos', jsonb_build_array(jsonb_build_object('clave', 'n2', 'slug', 'prueba-no-debe-quedar', 'titular', 'No debe quedar', 'fecha', current_date)),
    'notas', jsonb_build_array(
      jsonb_build_object('articulo', '00000000-0000-4000-8000-00000000a103', 'clave', 'n2'),
      jsonb_build_object('articulo', '00000000-0000-4000-8000-00000000a103', 'hecho', '%s'))))$$, pg_temp.id('ejemplo')),
  'TRV02', null, 'un lote que intenta sumar una nota a un hecho de ejemplo se rechaza');
reset role;
select is((select count(*)::int from public.stories where slug = 'prueba-no-debe-quedar'), 0, 'y no deja hechos a medias');
select is((select count(*)::int from public.articulos_pendientes), 1, 'la nota sigue pendiente para la corrida siguiente');

-- ───────── Registro de cada corrida ─────────

insert into public.ai_runs (modelo, tokens_entrada, tokens_salida, costo_usd, hechos_creados)
values ('claude-haiku-5-5', 12000, 3000, 0.0027, 1);

select pg_temp.como('admin');
select is((select count(*)::int from public.ai_runs), 1, 'una administradora lee el registro de corridas');
select throws_ok(
  $$insert into public.ai_runs (modelo) values ('otro')$$,
  '42501', null, 'una administradora no escribe en el registro de corridas');
reset role;

select pg_temp.como('clienteA');
select is((select count(*)::int from public.ai_runs), 0, 'una cuenta de cliente no lee el registro de corridas');
reset role;

-- ───────── Retirar las líneas de ejemplo ─────────

-- Antes de la recolección, la administradora valida «derecha» para Semana.
select pg_temp.como('admin');
update public.media set linea = 'derecha' where slug = 'semana';
reset role;

select pg_temp.como('admin');
select throws_ok('select public.retirar_lineas_de_ejemplo()', '42501', null, 'una administradora no puede retirar las líneas: solo el servidor');
reset role;

set local role service_role;
select is(public.retirar_lineas_de_ejemplo(), 3, 'la primera recolección retira las 3 líneas que siguen siendo de ejemplo');
reset role;

select is(
  (select string_agg(slug || ':' || linea, ',' order by slug) from public.media where slug in ('el-colombiano', 'la-silla-vacia', 'noticias-uno')),
  'el-colombiano:a_validar,la-silla-vacia:a_validar,noticias-uno:a_validar', 'esas líneas quedan «a validar»');
select is(
  (select linea || ' ' || (linea_validada_por = pg_temp.id('admin'))::text from public.media where slug = 'semana'),
  'derecha true', 'la línea que validó la administradora no se toca');
select is(
  (select count(*)::int from public.audit_log where tabla = 'media' and despues ->> 'motivo' = 'primera recolección real'),
  3, 'cada línea retirada queda en el registro de cambios');

set local role service_role;
select is(public.retirar_lineas_de_ejemplo(), 0, 'las corridas siguientes ya no encuentran líneas de ejemplo');
reset role;

select * from finish();
rollback;
