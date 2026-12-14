-- ════════════════════════════════════════════════════════════════════
-- Guardar un radar completo de una sola vez (cambio guardar-radares, D1).
--
-- `guardar_radar` recibe el radar entero en JSON y, en una sola transacción,
-- crea o actualiza la fila de `radars` y ajusta sus 9 tablas hijas. Si algo
-- falla, no queda nada a medias.
--
-- · Corre con los permisos de quien la llama (security invoker): las reglas
--   RLS de siempre deciden quién puede, y el registro de cambios guarda la
--   cuenta real.
-- · Solo cambia lo que cambió: borra lo que ya no está, agrega lo nuevo y
--   actualiza lo distinto. Así `audit_log` dice «quitó “metro”» y no «borró
--   todo y lo volvió a escribir».
-- · Versión (D3): para editar hay que mandar el `updated_at` que se leyó. Si
--   el radar cambió desde entonces, no guarda nada y responde `conflicto`.
--
-- Errores (SQLSTATE):
--   TRC01  conflicto: otra persona guardó el radar mientras se editaba
--   TRV01  dato inválido: tema o medio desconocido, radar que no existe…
--   42501  sin permiso: no es administradora de ese cliente o radar
--
-- Forma de p_radar (lo arma web/src/dominio/radarGuardado.ts):
--   { id?, client_id, nombre, protagonista, objetivo, tamano, roles,
--     ediciones: text[], nombre_cliente, logo_path?,
--     otros_nombres: text[], claves: text[], tono, postura,
--     actores: [{ nombre, relacion | null }], temas: [nombre],
--     territorios: [territory_id],
--     medios: [{ slug, canal }],
--     medios_propios: [{ nombre, url, canal, alcance }],
--     secciones: [{ elemento, visible, orden }] }
-- ════════════════════════════════════════════════════════════════════

create or replace function public.guardar_radar(p_radar jsonb, p_version timestamptz default null)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := nullif(p_radar ->> 'id', '')::uuid;
  v_cliente uuid := nullif(p_radar ->> 'client_id', '')::uuid;
  v_actual public.radars;
  v_faltan text;
  v_version timestamptz;
begin
  -- ───────── Crear o editar, con permiso y versión ─────────
  if v_id is null then
    if v_cliente is null then
      raise exception 'falta el cliente del radar' using errcode = 'TRV01';
    end if;
    if not private.is_admin_of_client(v_cliente) then
      raise exception 'solo una administradora de la agencia puede crear radares' using errcode = '42501';
    end if;
    -- El id se genera antes: un `insert … returning` pediría ver la fila nueva,
    -- y la regla de lectura (`has_radar_access`) todavía no la ve en ese paso.
    v_id := gen_random_uuid();
    insert into public.radars (id, client_id, nombre)
    values (v_id, v_cliente, p_radar ->> 'nombre');
  else
    -- Primero el permiso: para una cuenta sin permiso, un radar ajeno y uno
    -- que no existe responden igual.
    if not private.is_admin_of_radar(v_id) then
      raise exception 'solo una administradora de la agencia puede cambiar este radar' using errcode = '42501';
    end if;
    select * into v_actual from public.radars where id = v_id for update;
    if not found then
      raise exception 'el radar no existe' using errcode = 'TRV01';
    end if;
    if p_version is null or v_actual.updated_at <> p_version then
      raise exception 'otra persona guardó este radar mientras se editaba' using errcode = 'TRC01';
    end if;
    if v_cliente is not null and v_cliente <> v_actual.client_id then
      raise exception 'un radar no cambia de cliente' using errcode = 'TRV01';
    end if;
  end if;

  -- ───────── Datos del radar ─────────
  -- Siempre toca updated_at: es la versión del radar completo, aunque solo
  -- cambie una tabla hija. (El registro de cambios ignora un update que solo
  -- cambia updated_at.)
  update public.radars set
    nombre = p_radar ->> 'nombre',
    protagonista = nullif(btrim(p_radar ->> 'protagonista'), ''),
    objetivo = nullif(p_radar ->> 'objetivo', ''),
    tamano = nullif(p_radar ->> 'tamano', ''),
    roles = nullif(p_radar ->> 'roles', ''),
    ediciones = coalesce(array(select jsonb_array_elements_text(p_radar -> 'ediciones'))::public.brief_edicion[], '{}'),
    nombre_cliente = nullif(btrim(p_radar ->> 'nombre_cliente'), ''),
    logo_path = case when p_radar ? 'logo_path' then nullif(p_radar ->> 'logo_path', '') else logo_path end,
    updated_at = now()
  where id = v_id
  returning updated_at into v_version;

  -- ───────── 🔒 Tono y postura ─────────
  if nullif(p_radar ->> 'tono', '') is null and nullif(p_radar ->> 'postura', '') is null then
    delete from public.radar_strategy where radar_id = v_id;
  else
    insert into public.radar_strategy as s (radar_id, tono, postura)
    values (v_id, nullif(p_radar ->> 'tono', ''), nullif(p_radar ->> 'postura', ''))
    on conflict (radar_id) do update set tono = excluded.tono, postura = excluded.postura
    where (s.tono, s.postura) is distinct from (excluded.tono, excluded.postura);
  end if;

  -- ───────── 🔒 Palabras clave y otros nombres (por su forma normalizada) ─────────
  delete from public.radar_keywords k where k.radar_id = v_id
    and not exists (select 1 from jsonb_array_elements_text(coalesce(p_radar -> 'claves', '[]')) x where private.normalizar(x) = k.normalizada);
  insert into public.radar_keywords as k (radar_id, palabra)
  select distinct on (private.normalizar(x)) v_id, btrim(x)
  from jsonb_array_elements_text(coalesce(p_radar -> 'claves', '[]')) x
  where private.normalizar(x) <> ''
  on conflict (radar_id, normalizada) do update set palabra = excluded.palabra
  where k.palabra <> excluded.palabra;

  delete from public.radar_aliases a where a.radar_id = v_id
    and not exists (select 1 from jsonb_array_elements_text(coalesce(p_radar -> 'otros_nombres', '[]')) x where private.normalizar(x) = a.normalizado);
  insert into public.radar_aliases as a (radar_id, alias)
  select distinct on (private.normalizar(x)) v_id, btrim(x)
  from jsonb_array_elements_text(coalesce(p_radar -> 'otros_nombres', '[]')) x
  where private.normalizar(x) <> ''
  on conflict (radar_id, normalizado) do update set alias = excluded.alias
  where a.alias <> excluded.alias;

  -- ───────── Actores y 🔒 su relación (sin fila = solo seguimiento) ─────────
  delete from public.radar_actors a where a.radar_id = v_id
    and not exists (select 1 from jsonb_array_elements(coalesce(p_radar -> 'actores', '[]')) x where private.normalizar(x ->> 'nombre') = a.nombre_normalizado);
  insert into public.radar_actors as a (radar_id, nombre)
  select distinct on (private.normalizar(x ->> 'nombre')) v_id, btrim(x ->> 'nombre')
  from jsonb_array_elements(coalesce(p_radar -> 'actores', '[]')) x
  where private.normalizar(x ->> 'nombre') <> ''
  on conflict (radar_id, nombre_normalizado) do update set nombre = excluded.nombre
  where a.nombre <> excluded.nombre;

  delete from public.radar_actor_relations r
  using public.radar_actors a
  where a.id = r.radar_actor_id and a.radar_id = v_id
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_radar -> 'actores', '[]')) x
      where private.normalizar(x ->> 'nombre') = a.nombre_normalizado and nullif(x ->> 'relacion', '') is not null
    );
  insert into public.radar_actor_relations as r (radar_actor_id, relacion)
  select distinct on (a.id) a.id, (x ->> 'relacion')::public.actor_relacion
  from jsonb_array_elements(coalesce(p_radar -> 'actores', '[]')) x
  join public.radar_actors a on a.radar_id = v_id and a.nombre_normalizado = private.normalizar(x ->> 'nombre')
  where nullif(x ->> 'relacion', '') is not null
  on conflict (radar_actor_id) do update set relacion = excluded.relacion
  where r.relacion <> excluded.relacion;

  -- ───────── Temas (del catálogo, por nombre) ─────────
  select string_agg(x, ', ') into v_faltan
  from jsonb_array_elements_text(coalesce(p_radar -> 'temas', '[]')) x
  where not exists (select 1 from public.topics t where t.nombre = x);
  if v_faltan is not null then
    raise exception 'temas que no están en el catálogo: %', v_faltan using errcode = 'TRV01';
  end if;
  delete from public.radar_topics rt where rt.radar_id = v_id
    and not exists (
      select 1 from jsonb_array_elements_text(coalesce(p_radar -> 'temas', '[]')) x
      join public.topics t on t.nombre = x
      where t.id = rt.topic_id
    );
  insert into public.radar_topics (radar_id, topic_id)
  select v_id, t.id from public.topics t
  where t.nombre in (select jsonb_array_elements_text(coalesce(p_radar -> 'temas', '[]')))
  on conflict do nothing;

  -- ───────── Territorios ─────────
  select string_agg(x, ', ') into v_faltan
  from jsonb_array_elements_text(coalesce(p_radar -> 'territorios', '[]')) x
  where not exists (select 1 from public.territories t where t.id = x);
  if v_faltan is not null then
    raise exception 'territorios desconocidos: %', v_faltan using errcode = 'TRV01';
  end if;
  delete from public.radar_territories rt where rt.radar_id = v_id
    and not exists (select 1 from jsonb_array_elements_text(coalesce(p_radar -> 'territorios', '[]')) x where x = rt.territory_id);
  insert into public.radar_territories (radar_id, territory_id)
  select v_id, x from jsonb_array_elements_text(coalesce(p_radar -> 'territorios', '[]')) x
  on conflict do nothing;

  -- ───────── Medios: del catálogo (medio + canal) y propios ─────────
  select string_agg(x ->> 'slug', ', ') into v_faltan
  from jsonb_array_elements(coalesce(p_radar -> 'medios', '[]')) x
  where not exists (select 1 from public.media m where m.slug = x ->> 'slug');
  if v_faltan is not null then
    raise exception 'medios desconocidos: %', v_faltan using errcode = 'TRV01';
  end if;
  delete from public.radar_media rm where rm.radar_id = v_id and rm.media_id is not null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_radar -> 'medios', '[]')) x
      join public.media m on m.slug = x ->> 'slug'
      where m.id = rm.media_id and (x ->> 'canal') = rm.canal::text
    );
  insert into public.radar_media (radar_id, media_id, canal)
  select distinct v_id, m.id, (x ->> 'canal')::public.lectura_canal
  from jsonb_array_elements(coalesce(p_radar -> 'medios', '[]')) x
  join public.media m on m.slug = x ->> 'slug'
  on conflict (radar_id, media_id, canal) do nothing;

  delete from public.radar_media rm where rm.radar_id = v_id and rm.media_id is null
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_radar -> 'medios_propios', '[]')) x
      where (x ->> 'nombre') = rm.nombre_propio and (x ->> 'url') = rm.url_propia
        and (x ->> 'canal') = rm.canal::text and (x ->> 'alcance') is not distinct from rm.alcance_propio::text
    );
  insert into public.radar_media (radar_id, nombre_propio, url_propia, canal, alcance_propio)
  select distinct v_id, x ->> 'nombre', x ->> 'url', (x ->> 'canal')::public.lectura_canal, (x ->> 'alcance')::public.alcance
  from jsonb_array_elements(coalesce(p_radar -> 'medios_propios', '[]')) x
  where not exists (
    select 1 from public.radar_media rm
    where rm.radar_id = v_id and rm.media_id is null and rm.nombre_propio = x ->> 'nombre' and rm.url_propia = x ->> 'url'
      and rm.canal::text = x ->> 'canal' and rm.alcance_propio::text is not distinct from x ->> 'alcance'
  );

  -- ───────── Vista: qué está prendido y en qué orden ─────────
  delete from public.radar_sections s where s.radar_id = v_id
    and not exists (select 1 from jsonb_array_elements(coalesce(p_radar -> 'secciones', '[]')) x where x ->> 'elemento' = s.element_id);
  insert into public.radar_sections as s (radar_id, element_id, visible, orden)
  select v_id, x ->> 'elemento', (x ->> 'visible')::boolean, (x ->> 'orden')::smallint
  from jsonb_array_elements(coalesce(p_radar -> 'secciones', '[]')) x
  on conflict (radar_id, element_id) do update set visible = excluded.visible, orden = excluded.orden
  where (s.visible, s.orden) is distinct from (excluded.visible, excluded.orden);

  return jsonb_build_object('id', v_id, 'version', v_version);
end;
$$;

comment on function public.guardar_radar(jsonb, timestamptz) is
  'Guarda un radar completo en una transacción, con los permisos de quien llama. Ver la migración para la forma del JSON y los errores.';

revoke execute on function public.guardar_radar(jsonb, timestamptz) from public, anon;
grant execute on function public.guardar_radar(jsonb, timestamptz) to authenticated, service_role;
