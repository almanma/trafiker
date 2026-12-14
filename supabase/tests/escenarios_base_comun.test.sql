-- Escenarios de la spec base-comun-de-notas que dependen del esquema:
-- una nota una vez, URL limpia, enlace obligatorio, extracto corto, hechos con
-- varias coberturas, tono separado, fechas de Colombia y tendencias sin radar.
-- Corre como el dueño de la base (como la recolección): prueba las reglas de
-- las tablas, no los permisos (esos están en permisos.test.sql).
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Cada nota se guarda una sola vez
select ok(
  exists (
    select 1 from public.radar_story_matches a
    join public.radar_story_matches b on b.story_id = a.story_id
    where a.radar_id = '00000000-0000-4000-8000-00000000d00a'
      and b.radar_id = '00000000-0000-4000-8000-00000000d00b'
  ),
  'dos radares, una nota: los dos radares apuntan al mismo hecho'
);
select throws_ok(
  $$ insert into public.articles (media_id, url, titular, publicado_at)
     select media_id, url, 'Copia', now() from public.articles limit 1 $$,
  '23505', null,
  'la misma URL no crea una nota nueva'
);
select throws_ok(
  $$ insert into public.articles (media_id, url, titular, publicado_at)
     select media_id,
            url || case when url like '%?%' then '&' else '?' end || 'utm_source=x&fbclid=y#arriba',
            'Copia con seguimiento', now()
     from public.articles limit 1 $$,
  '23505', null,
  'la misma URL con parámetros de seguimiento tampoco crea una nota nueva'
);
select is(
  private.limpiar_url('https://medio.co/nota?id=7&utm_campaign=x&gclid=1#top'),
  'https://medio.co/nota?id=7',
  'la URL limpia conserva los parámetros que no son de seguimiento'
);

-- Toda nota lleva su fuente
select throws_ok(
  $$ insert into public.articles (media_id, url, titular, publicado_at)
     select id, null, 'Sin enlace', now() from public.media limit 1 $$,
  '23502', null,
  'una nota sin URL no se guarda'
);
select throws_ok(
  $$ insert into public.articles (media_id, url, titular, publicado_at)
     select id, 'sin-enlace', 'Enlace roto', now() from public.media limit 1 $$,
  '23514', null,
  'una nota con un enlace que no es http(s) no se guarda'
);

-- Sin texto completo
select throws_ok(
  $$ insert into public.articles (media_id, url, titular, extracto, publicado_at)
     select id, 'https://medio.co/larga', 'Larga', repeat('a', 2000), now() from public.media limit 1 $$,
  '23514', null,
  'un extracto de 2.000 caracteres se rechaza'
);
select hasnt_column('public', 'articles', 'texto', 'las notas no tienen columna para el texto completo');

-- Hechos que agrupan notas
select ok(
  exists (
    select 1 from public.story_articles sa
    join public.articles a on a.id = sa.article_id
    group by sa.story_id
    having count(distinct a.media_id) >= 3
       and bool_and(a.url is not null and a.publicado_at is not null)
  ),
  'un hecho guarda tres coberturas o más, cada una con su medio, su hora y su enlace'
);

-- Nada privado en la base común
select has_column('public', 'story_articles', 'tono', 'el tono frente al hecho está en la cobertura común');
select has_column('public', 'radar_story_matches', 'tono_protagonista', 'el tono frente al protagonista está en el resultado de cada radar');
select hasnt_column('public', 'stories', 'radar_id', 'un hecho no pertenece a ningún radar');
select hasnt_column('public', 'articles', 'radar_id', 'una nota no pertenece a ningún radar');
select hasnt_column('public', 'story_articles', 'tono_protagonista', 'la cobertura común no guarda el tono frente a un protagonista');

-- Línea editorial a validar
insert into public.media (slug, nombre, fuente_tipo) values ('medio-nuevo-prueba', 'Medio nuevo', 'rss');
select is((select linea::text from public.media where slug = 'medio-nuevo-prueba'), 'a_validar', 'un medio recién agregado entra «a validar»');
select throws_ok(
  $$ update public.media set linea = 'centro' where slug = 'medio-nuevo-prueba' $$,
  '23514', null,
  'no se le pone línea editorial sin una persona que la valide'
);

-- Fechas en hora de Colombia (con el servidor en UTC)
set local timezone = 'UTC';
select is(public.fecha_colombia('2026-12-24 23:30:00-05'), date '2026-12-24', 'una nota de las 11:30 p. m. del 24 cuenta para el 24');

-- Tendencias agregadas
select hasnt_column('public', 'trend_points', 'radar_id', 'las tendencias no dependen de ningún radar');
select hasnt_column('public', 'trend_points', 'client_id', 'ni de ningún cliente');

select * from finish();
rollback;
