-- Revisa los datos de ejemplo que carga `supabase db reset` (seed.sql y seeds/ejemplo.sql).
-- Si cambian los mocks de la web, regenerar con `npm run seed:generar` y ajustar las cifras de abajo.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

-- Lo mismo que hoy muestra la web.
select is((select count(*)::int from public.stories), 40, '40 hechos, como notasSemana');
select is((select count(*)::int from public.media), 12, '12 medios, como los mocks');
select is((select count(*)::int from public.fact_checks), 6, '6 verificaciones');
select is((select count(*)::int from public.content_ideas), 6, '6 ideas');

-- Línea editorial: solo las cuatro de la demo, marcadas como ejemplo; el resto «a validar».
select results_eq(
  $$ select slug, linea::text from public.media where linea <> 'a_validar' order by slug $$,
  $$ values ('el-colombiano', 'derecha'), ('la-silla-vacia', 'centro'), ('noticias-uno', 'izquierda'), ('semana', 'derecha') $$,
  'solo los cuatro medios de la demo tienen línea editorial');
select is_empty($$ select 1 from public.media where linea <> 'a_validar' and not linea_es_ejemplo and linea_validada_por is null $$,
  'ninguna línea editorial queda como validada por una persona');

-- Veracidad: todo lleva su fuente.
select is_empty($$ select 1 from public.articles where coalesce(btrim(url), '') = '' $$, 'toda nota tiene enlace');
select is_empty($$ select 1 from public.story_facts where coalesce(btrim(url), '') = '' or coalesce(btrim(fuente), '') = '' $$, 'todo dato clave tiene fuente y enlace');
select is_empty($$ select 1 from public.claims where coalesce(btrim(dicho_url), '') = '' $$, 'toda afirmación tiene el enlace de dónde se dijo');
select is_empty($$ select 1 from public.fact_checks where coalesce(btrim(url), '') = '' $$, 'todo contraste tiene enlace');
select is_empty($$ select 1 from public.content_ideas where dato_texto is not null and (dato_url is null or dato_fuente is null) $$, 'todo dato de una idea tiene fuente y enlace');
select is_empty($$ select 1 from public.articles where char_length(extracto) > 500 $$, 'ningún extracto pasa de 500 caracteres');

-- Todo es de ejemplo.
select is_empty($$ select 1 from public.stories where not es_ejemplo $$, 'todos los hechos están marcados como ejemplo');
select is_empty($$ select 1 from public.trend_points where not es_ejemplo $$, 'todas las tendencias están marcadas como ejemplo');

-- Cuentas de prueba: cuatro, cada una con un solo acceso.
select results_eq(
  $$ select u.email::text, m.rol::text from auth.users u join public.memberships m on m.user_id = u.id where u.email like '%@trafiker.test' order by 1 $$,
  $$ values ('admin-2@trafiker.test', 'admin'), ('admin@trafiker.test', 'admin'), ('cliente-a@trafiker.test', 'cliente'), ('cliente-b@trafiker.test', 'cliente') $$,
  'cuatro cuentas de prueba: dos administradoras, cliente A y cliente B');

-- La responsable de calibrar los dos radares de ejemplo es la primera administradora.
select results_eq(
  $$ select r.nombre, u.email::text from public.radar_calibration k join public.radars r on r.id = k.radar_id join auth.users u on u.id = k.responsable_id order by 1 $$,
  $$ values ('Radar de ejemplo · Antioquia', 'admin@trafiker.test'), ('Radar de ejemplo · Bogotá', 'admin@trafiker.test') $$,
  'los radares de ejemplo tienen como responsable de calibrar a la administradora');

-- Lo privado del radar nunca llega escrito para el cliente: una palabra clave solo puede
-- aparecer en el «Entró por…» si otro motivo visible la explica (p. ej. el tema Seguridad).
select is_empty($$
  select 1 from public.radar_story_matches m
  join public.radar_keywords k on k.radar_id = m.radar_id
  where ' ' || private.normalizar(m.entro_por_usuario) || ' ' like '% ' || k.normalizada || ' %'
    and not exists (
      select 1 from public.radar_match_reasons r
      where r.match_id = m.id and r.tipo <> 'clave'
        and ' ' || private.normalizar(r.texto) || ' ' like '% ' || k.normalizada || ' %'
    )
$$, 'ningún «Entró por…» para el cliente deja ver una palabra clave');
select is_empty($$
  select 1 from public.radar_story_matches m
  where not exists (select 1 from public.radar_match_reasons r where r.match_id = m.id and r.tipo <> 'clave')
    and m.entro_por_usuario <> 'Coincide con una palabra clave del radar'
$$, 'si solo entró por palabra clave, el cliente ve el texto genérico');

select * from finish();
rollback;
