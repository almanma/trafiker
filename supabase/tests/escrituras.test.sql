-- Escrituras en la base (cambio escrituras-en-la-base): responsable de calibrar,
-- marcas, «Convertir en idea», agregar medios y validar la línea editorial.
-- Usa las cuentas y radares del seed. Todo pasa dentro de una transacción que
-- se deshace al final.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- Cuentas del seed: ad001 = administradora (responsable de los dos radares),
-- ad002 = administradora 2, c1a01 = cliente A (radar de Bogotá, d00a),
-- c1b01 = cliente B (radar de Antioquia, d00b).
create temporary table ids (nombre text primary key, id uuid) on commit drop;
insert into ids values
  ('admin', '00000000-0000-4000-8000-0000000ad001'),
  ('admin2', '00000000-0000-4000-8000-0000000ad002'),
  ('clienteA', '00000000-0000-4000-8000-0000000c1a01'),
  ('clienteB', '00000000-0000-4000-8000-0000000c1b01'),
  ('radarA', '00000000-0000-4000-8000-00000000d00a'),
  ('cupo', (select id from public.stories where slug = 'cupo-endeudamiento-bogota')),
  ('ajena', (select id from public.stories where slug = 'peajes-antioquia'));
grant select on ids to authenticated;

-- Entra como una cuenta del seed.
create function pg_temp.como(quien text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from ids where nombre = quien), 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;

-- ───────── D1. Responsable de calibrar ─────────

select pg_temp.como('clienteA');
select is_empty($$ select 1 from public.radar_calibration $$, 'un cliente no ve quién calibra su radar');

select pg_temp.como('admin');
select results_eq(
  $$ select responsable_id from public.radar_calibration where radar_id = (select id from ids where nombre = 'radarA') $$,
  $$ select id from ids where nombre = 'admin' $$,
  'la administradora ve la responsable del radar de Bogotá');

-- ───────── D2. Marcas ─────────

select lives_ok(
  $$ insert into public.calibration_marks (radar_id, story_id, valor) select (select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'cupo'), 'importa' $$,
  'la responsable marca una nota');

select pg_temp.como('admin2');
select results_eq(
  $$ select valor::text from public.calibration_marks $$,
  $$ values ('importa') $$,
  'otra administradora ve la marca');
select throws_ok(
  $$ insert into public.calibration_marks (radar_id, story_id, valor) select (select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'ajena'), 'no' $$,
  '42501', null, 'otra administradora no puede marcar');
update public.calibration_marks set valor = 'no';
reset role;
select results_eq($$ select valor::text from public.calibration_marks $$, $$ values ('importa') $$, 'otra administradora tampoco cambia una marca');

select pg_temp.como('clienteA');
select is_empty($$ select 1 from public.calibration_marks $$, 'un cliente no lee las marcas de su radar');

-- Cambia la responsable: las marcas se quedan con el radar.
select pg_temp.como('admin');
select lives_ok(
  $$ update public.radar_calibration set responsable_id = (select id from ids where nombre = 'admin2') where radar_id = (select id from ids where nombre = 'radarA') $$,
  'la administradora elige otra responsable');
reset role;
select isnt_empty(
  $$ select 1 from public.audit_log where tabla = 'radar_calibration' and accion = 'update' $$,
  'el cambio de responsable queda en el registro de cambios');

select pg_temp.como('admin2');
update public.calibration_marks set valor = 'no', marked_by = (select id from ids where nombre = 'admin2'), marked_at = now();
reset role;
select results_eq(
  $$ select valor::text, marked_by from public.calibration_marks $$,
  $$ select 'no', id from ids where nombre = 'admin2' $$,
  'la nueva responsable cambia una marca heredada y queda a su nombre');
select is((select count(*)::int from public.calibration_marks), 1, 'sigue habiendo una sola marca por nota');

select pg_temp.como('admin');
select throws_ok(
  $$ insert into public.calibration_marks (radar_id, story_id, valor) select (select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'ajena'), 'no' $$,
  '42501', null, 'la responsable anterior ya no marca');

-- Si la responsable deja la agencia, nadie marca.
reset role;
delete from public.memberships where user_id = (select id from ids where nombre = 'admin2');
select pg_temp.como('admin2');
select throws_ok(
  $$ insert into public.calibration_marks (radar_id, story_id, valor) select (select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'ajena'), 'no' $$,
  '42501', null, 'una responsable que dejó la agencia ya no marca');
reset role;
insert into public.memberships (user_id, organization_id, rol) values ('00000000-0000-4000-8000-0000000ad002', '00000000-0000-4000-8000-00000000a001', 'admin');

-- ───────── D3. Convertir en idea ─────────

select pg_temp.como('admin');
select results_eq(
  $$ select titulo, columna::text, dato_fuente is not null and dato_url is not null, angulo
     from public.convertir_en_idea((select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'cupo')) $$,
  $$ select titular, 'sugerida', true, 'Por definir' from public.stories where slug = 'cupo-endeudamiento-bogota' $$,
  'la administradora crea una idea con el titular y el dato clave de la noticia, con su fuente');

select pg_temp.como('clienteA');
select lives_ok(
  $$ select public.convertir_en_idea((select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'cupo')) $$,
  'el cliente A crea una idea con «Convertir en idea» prendida');
select throws_ok(
  $$ select public.convertir_en_idea((select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'ajena')) $$,
  'TRV01', null, 'una noticia que no entró al radar se rechaza');
select throws_ok(
  $$ insert into public.content_ideas (radar_id, titulo, formato) select id, 'Idea inventada', 'hilo' from ids where nombre = 'radarA' $$,
  '42501', null, 'el cliente no puede escribir una idea directo en la tabla');
select throws_ok(
  $$ update public.content_ideas set titulo = 'Otro título' $$,
  '42501', null, 'el cliente no puede cambiar el título de una idea');
select lives_ok(
  $$ update public.content_ideas set columna = 'produccion' where radar_id = (select id from ids where nombre = 'radarA') $$,
  'el cliente sí puede mover ideas de columna');

reset role;
update public.radar_sections set visible = false where radar_id = '00000000-0000-4000-8000-00000000d00a' and element_id = 'ideas:convertir';
select pg_temp.como('clienteA');
select throws_ok(
  $$ select public.convertir_en_idea((select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'cupo')) $$,
  '42501', null, 'con «Convertir en idea» apagada, el cliente no crea ideas');

select pg_temp.como('clienteB');
select throws_ok(
  $$ select public.convertir_en_idea((select id from ids where nombre = 'radarA'), (select id from ids where nombre = 'cupo')) $$,
  '42501', null, 'el cliente B no crea ideas en el radar de Bogotá');

-- ───────── D4. Agregar un medio ─────────

select pg_temp.como('admin');
select results_eq(
  $$ select slug, linea::text, linea_es_ejemplo, created_by from public.agregar_medio('Vanguardia', 'rss', 'https://www.vanguardia.com/rss', 'Santander') $$,
  $$ select 'vanguardia', 'a_validar', false, id from ids where nombre = 'admin' $$,
  'la administradora agrega un medio con su línea «a validar»');
select throws_ok(
  $$ select public.agregar_medio(' el tiempo ', 'rss', 'https://otro.example/rss', null) $$,
  '23505', null, 'un medio con el mismo nombre se rechaza');
select throws_ok(
  $$ select public.agregar_medio('Otro nombre', 'rss', 'https://www.eltiempo.com/rss/politica.xml', null) $$,
  '23505', null, 'un medio con el mismo feed se rechaza');

select pg_temp.como('clienteA');
select throws_ok(
  $$ select public.agregar_medio('Medio del cliente', 'rss', 'https://cliente.example/rss', null) $$,
  '42501', null, 'un cliente no puede agregar medios');
select throws_ok(
  $$ insert into public.media (slug, nombre, fuente_tipo) values ('directo', 'Directo', 'rss') $$,
  '42501', null, 'un cliente no puede escribir un medio directo en la tabla');

-- ───────── D5. Validar la línea editorial ─────────

update public.media set linea = 'izquierda' where slug = 'el-tiempo';
reset role;
select is((select linea::text from public.media where slug = 'el-tiempo'), 'a_validar', 'un cliente no cambia la línea editorial');

select pg_temp.como('admin');
update public.media set linea = 'centro' where slug = 'el-tiempo';
reset role;
select results_eq(
  $$ select linea::text, linea_validada_por, linea_validada_at is not null from public.media where slug = 'el-tiempo' $$,
  $$ select 'centro', id, true from ids where nombre = 'admin' $$,
  'validar una línea guarda quién la puso y cuándo');

select pg_temp.como('admin');
update public.media set linea = 'derecha' where slug = 'semana';
reset role;
select is((select linea_es_ejemplo from public.media where slug = 'semana'), false, 'confirmar una línea de ejemplo la deja de mostrar como ejemplo');

-- ───────── D9. guardar_radar y la responsable ─────────

select pg_temp.como('admin');
create temporary table nuevo on commit drop as
  select public.guardar_radar('{"client_id": "00000000-0000-4000-8000-00000000c00a", "nombre": "Radar de prueba de escrituras"}') as r;
reset role;
select results_eq(
  $$ select responsable_id from public.radar_calibration where radar_id = (select (r ->> 'id')::uuid from nuevo) $$,
  $$ select id from ids where nombre = 'admin' $$,
  'un radar nuevo queda con quien lo creó como responsable');

select pg_temp.como('admin');
select throws_ok(
  $$ select public.guardar_radar(jsonb_build_object('id', r ->> 'id', 'client_id', '00000000-0000-4000-8000-00000000c00a', 'nombre', 'Radar de prueba de escrituras', 'responsable_calibracion', '00000000-0000-4000-8000-0000000c1a01'), (r ->> 'version')::timestamptz) from nuevo $$,
  'TRV01', null, 'una cuenta de cliente no puede ser la responsable');
select lives_ok(
  $$ select public.guardar_radar(jsonb_build_object('id', r ->> 'id', 'client_id', '00000000-0000-4000-8000-00000000c00a', 'nombre', 'Radar de prueba de escrituras', 'responsable_calibracion', '00000000-0000-4000-8000-0000000ad002'), (r ->> 'version')::timestamptz) from nuevo $$,
  'la administradora elige a la administradora 2 al guardar el radar');
reset role;
select results_eq(
  $$ select responsable_id from public.radar_calibration where radar_id = (select (r ->> 'id')::uuid from nuevo) $$,
  $$ select id from ids where nombre = 'admin2' $$,
  'el radar queda con la administradora 2 como responsable');

select * from finish();
rollback;
