-- ════════════════════════════════════════════════════════════════════
-- Escrituras en la base (cambio escrituras-en-la-base).
--
-- · D1  Responsable de calibrar: tabla privada `radar_calibration`.
-- · D2  Marcas del radar: una por nota; solo la responsable escribe.
-- · D3  `convertir_en_idea`: arma la idea con los datos de la base.
-- · D4  `agregar_medio`: una administradora suma un medio al catálogo común.
-- · D5  Validar la línea editorial: un trigger guarda quién y cuándo.
-- · D9  `guardar_radar` guarda la responsable (al final del archivo).
--
-- Errores (SQLSTATE):
--   42501  sin permiso
--   TRV01  dato inválido (nota que no entró al radar, responsable que no es admin…)
--   23505  medio repetido (por nombre o por feed)
-- ════════════════════════════════════════════════════════════════════

-- ───────── D1. Responsable de calibrar ─────────

-- 🔒 Privado: quién calibra cada radar. Fuera de `radars` porque los clientes
-- leen `radars`, y fuera de `radar_strategy` porque `guardar_radar` borra esa
-- fila cuando el radar no tiene tono ni postura.
create table public.radar_calibration (
  radar_id uuid primary key references public.radars (id) on delete cascade,
  responsable_id uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.radar_calibration for each row execute function private.set_updated_at();
alter table public.radar_calibration enable row level security;
create policy "admin del radar" on public.radar_calibration
  for all to authenticated
  using (private.is_admin_of_radar(radar_id))
  with check (private.is_admin_of_radar(radar_id));
create trigger auditar after insert or update or delete on public.radar_calibration
  for each row execute function private.auditar();

-- ¿Esa persona es administradora de la agencia del radar?
create or replace function private.es_admin_de_la_agencia(persona uuid, radar uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.radars r
    join public.clients c on c.id = r.client_id
    join public.memberships m on m.organization_id = c.organization_id
    where r.id = radar and m.user_id = persona and m.rol = 'admin'
  );
$$;

-- ¿Quien consulta es la responsable de calibrar el radar? Si dejó de ser
-- administradora de la agencia, ya no lo es, sin borrar nada.
create or replace function private.es_responsable(radar uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.radar_calibration k
    where k.radar_id = radar and k.responsable_id = (select auth.uid())
  ) and private.es_admin_de_la_agencia((select auth.uid()), radar);
$$;
revoke execute on function private.es_admin_de_la_agencia(uuid, uuid), private.es_responsable(uuid) from public, anon;
grant execute on function private.es_admin_de_la_agencia(uuid, uuid), private.es_responsable(uuid) to authenticated, service_role;

-- Al crear un radar, por cualquier camino (la pantalla, el seed o el
-- servidor), su responsable es quien lo creó.
create or replace function private.responsable_inicial()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.radar_calibration (radar_id, responsable_id)
  values (new.id, (select p.id from public.profiles p where p.id = new.created_by))
  on conflict (radar_id) do nothing;
  return null;
end;
$$;
create trigger responsable_inicial after insert on public.radars
  for each row execute function private.responsable_inicial();

-- Los radares que ya existen: igual, con quien los creó.
insert into public.radar_calibration (radar_id, responsable_id)
select r.id, p.id from public.radars r left join public.profiles p on p.id = r.created_by
on conflict do nothing;

-- ───────── D2. Marcas: una por nota y radar ─────────

alter table public.calibration_marks drop constraint calibration_marks_radar_id_story_id_marked_by_key;
alter table public.calibration_marks add constraint calibration_marks_radar_id_story_id_key unique (radar_id, story_id);

drop policy "solo admin del radar" on public.calibration_marks;
-- 🔒 Leen las administradoras del radar; nunca un cliente.
create policy "admin del radar lee" on public.calibration_marks
  for select to authenticated using (private.is_admin_of_radar(radar_id));
-- Escribe solo la responsable, y a su nombre.
create policy "la responsable marca" on public.calibration_marks
  for insert to authenticated
  with check (private.es_responsable(radar_id) and marked_by = (select auth.uid()));
create policy "la responsable cambia" on public.calibration_marks
  for update to authenticated
  using (private.es_responsable(radar_id))
  with check (private.es_responsable(radar_id) and marked_by = (select auth.uid()));
create policy "la responsable borra" on public.calibration_marks
  for delete to authenticated using (private.es_responsable(radar_id));

-- ───────── D3. Convertir en idea ─────────

-- Arma la idea con los datos de la base: el titular y el primer dato clave
-- con su fuente. No recibe texto del navegador, así nadie escribe un dato
-- inventado. La puede usar una administradora del radar, o un cliente si su
-- radar tiene prendidas «Ideas» y «Convertir en idea».
create or replace function public.convertir_en_idea(p_radar uuid, p_story uuid)
returns public.content_ideas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nota public.stories;
  v_dato public.story_facts;
  v_idea public.content_ideas;
begin
  if not (
    private.is_admin_of_radar(p_radar)
    or (private.has_radar_access(p_radar)
        and private.section_visible(p_radar, '/ideas')
        and private.section_visible(p_radar, 'ideas:convertir'))
  ) then
    raise exception 'no puede crear ideas en este radar' using errcode = '42501';
  end if;
  if not exists (select 1 from public.radar_story_matches x where x.radar_id = p_radar and x.story_id = p_story) then
    raise exception 'la noticia no entró a este radar' using errcode = 'TRV01';
  end if;

  select * into v_nota from public.stories where id = p_story;
  select * into v_dato from public.story_facts where story_id = p_story order by orden, id limit 1;

  insert into public.content_ideas (radar_id, story_id, titulo, gancho, angulo, tono, formato, dato_texto, dato_fuente, dato_url, confianza, created_by)
  values (
    p_radar, p_story, v_nota.titular,
    coalesce(v_dato.dato, v_nota.resumen),
    'Por definir', 'Por definir', 'hilo',
    v_dato.dato, v_dato.fuente, v_dato.url,
    v_nota.confianza_ia,
    (select auth.uid())
  )
  returning * into v_idea;
  return v_idea;
end;
$$;
comment on function public.convertir_en_idea(uuid, uuid) is
  'Crea una idea en «Sugerida» desde una noticia del radar, con su titular y su primer dato clave. Ver la migración escrituras.';
revoke execute on function public.convertir_en_idea(uuid, uuid) from public, anon;
grant execute on function public.convertir_en_idea(uuid, uuid) to authenticated, service_role;

-- ───────── D4. Agregar un medio al catálogo común ─────────

alter table public.media add column created_by uuid default auth.uid() references auth.users (id) on delete set null;
create unique index media_nombre_unico on public.media (lower(btrim(nombre)));
create unique index media_feed_unico on public.media (btrim(feed)) where feed is not null and btrim(feed) <> '';

create or replace function public.agregar_medio(p_nombre text, p_tipo public.fuente_tipo, p_feed text, p_region text)
returns public.media
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_base text;
  v_slug text;
  v_n int := 1;
  v_medio public.media;
begin
  if not private.is_any_admin() then
    raise exception 'solo una administradora puede agregar medios' using errcode = '42501';
  end if;
  if v_nombre = '' then
    raise exception 'falta el nombre del medio' using errcode = 'TRV01';
  end if;
  -- slug: el nombre sin tildes, en minúsculas y con guiones.
  v_base := trim(both '-' from regexp_replace(private.normalizar(v_nombre), '[^a-z0-9]+', '-', 'g'));
  if v_base = '' then v_base := 'medio'; end if;
  v_slug := v_base;
  while exists (select 1 from public.media where slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.media (slug, nombre, inicial, fuente_tipo, feed, region, linea, created_by)
  values (v_slug, v_nombre, upper(left(v_nombre, 2)), p_tipo, nullif(btrim(coalesce(p_feed, '')), ''), nullif(btrim(coalesce(p_region, '')), ''), 'a_validar', (select auth.uid()))
  returning * into v_medio;
  return v_medio;
end;
$$;
comment on function public.agregar_medio(text, public.fuente_tipo, text, text) is
  'Una administradora agrega un medio al catálogo común, con su línea «a validar». Un nombre o feed repetido responde 23505.';
revoke execute on function public.agregar_medio(text, public.fuente_tipo, text, text) from public, anon;
grant execute on function public.agregar_medio(text, public.fuente_tipo, text, text) to authenticated, service_role;

-- ───────── D5. Validar la línea editorial ─────────

-- Cuando una persona cambia (o confirma) la línea, queda a su nombre y deja de
-- ser de ejemplo. El servidor (sin sesión) puede escribir sin este paso.
create or replace function private.validar_linea()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is not null
     and (new.linea is distinct from old.linea or old.linea_es_ejemplo) then
    new.linea_validada_por := (select auth.uid());
    new.linea_validada_at := now();
    new.linea_es_ejemplo := false;
  end if;
  return new;
end;
$$;
create trigger validar_linea before update of linea on public.media
  for each row execute function private.validar_linea();
grant update (linea_es_ejemplo) on public.media to authenticated;

-- ───────── D9. `guardar_radar` guarda la responsable de calibrar ─────────
-- Igual que en la migración guardar_radar, más el bloque «Responsable de
-- calibrar». Forma de p_radar: la de esa migración, más
--   responsable_calibracion?: uuid | null  (si falta, no se toca)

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
  v_responsable uuid;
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

  -- ───────── 🔒 Responsable de calibrar (escrituras-en-la-base, D1 y D9) ─────────
  -- Al crear, el trigger `responsable_inicial` la deja en quien crea el radar.
  -- Si el JSON trae `responsable_calibracion`, se guarda esa persona, que tiene
  -- que ser administradora de la agencia.
  if p_radar ? 'responsable_calibracion' then
    v_responsable := nullif(p_radar ->> 'responsable_calibracion', '')::uuid;
    if v_responsable is not null and not private.es_admin_de_la_agencia(v_responsable, v_id) then
      raise exception 'la responsable de calibrar tiene que ser administradora de la agencia' using errcode = 'TRV01';
    end if;
    insert into public.radar_calibration as k (radar_id, responsable_id) values (v_id, v_responsable)
    on conflict (radar_id) do update set responsable_id = excluded.responsable_id
    where k.responsable_id is distinct from excluded.responsable_id;
  end if;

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
