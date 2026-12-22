-- ════════════════════════════════════════════════════════════════════════
-- Recolección real con IA (cambio recoleccion-real, grupo 2)
--
-- · `ai_runs`: el registro de cada corrida (modelo, tokens, costo estimado).
-- · `articulos_pendientes`: las notas reales que todavía no tienen hecho.
-- · `guardar_lote_clasificado()`: guarda un lote ya clasificado de una sola vez.
-- · `retirar_lineas_de_ejemplo()`: las líneas de ejemplo vuelven a «a validar».
--
-- Todo esto lo usa solo el servidor (service role), desde `npm run recolectar`.
-- ════════════════════════════════════════════════════════════════════════

-- ───────── D7. Registro de cada corrida de la IA ─────────

create table public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  inicio timestamptz not null default now(),
  fin timestamptz,
  modelo text,                                          -- null si no se clasificó (por ejemplo, sin credenciales)
  tokens_entrada integer not null default 0 check (tokens_entrada >= 0),
  tokens_salida integer not null default 0 check (tokens_salida >= 0),
  tokens_cache_lectura integer not null default 0 check (tokens_cache_lectura >= 0),
  tokens_cache_escritura integer not null default 0 check (tokens_cache_escritura >= 0),
  costo_usd numeric(10, 4) not null default 0 check (costo_usd >= 0), -- estimado: la factura la da Anthropic
  notas_nuevas integer not null default 0 check (notas_nuevas >= 0),
  hechos_creados integer not null default 0 check (hechos_creados >= 0),
  hechos_actualizados integer not null default 0 check (hechos_actualizados >= 0),
  notas_pendientes integer not null default 0 check (notas_pendientes >= 0),
  lineas_retiradas integer not null default 0 check (lineas_retiradas >= 0),
  error text
);
create index ai_runs_por_inicio on public.ai_runs (inicio desc);

alter table public.ai_runs enable row level security;
-- Solo la leen las administradoras. Nadie la escribe desde la app: solo el servidor.
create policy "leen las administradoras" on public.ai_runs
  for select to authenticated using ((select private.is_any_admin()));
revoke insert, update, delete on public.ai_runs from anon, authenticated;

-- ───────── D3. Notas reales sin hecho ─────────
-- De los últimos 3 días. Las notas de ejemplo siempre tienen hecho, así que
-- nunca aparecen aquí.

create view public.articulos_pendientes
with (security_invoker = true) as
  select a.id, a.media_id, m.nombre as medio, a.url, a.titular, a.extracto, a.publicado_at, a.canal
  from public.articles a
  join public.media m on m.id = a.media_id
  where a.publicado_at >= now() - interval '3 days'
    and not exists (select 1 from public.story_articles sa where sa.article_id = a.id);

revoke all on public.articulos_pendientes from public, anon, authenticated;
grant select on public.articulos_pendientes to service_role;

-- ───────── D3 y D5. Guardar un lote ya clasificado ─────────
-- El código ya validó todo (temas y territorios del catálogo, actores y datos
-- escritos en las notas). Esta función solo guarda, de una sola vez: si algo
-- falla, no queda nada del lote.
--
-- Forma de p_lote:
-- {
--   "nuevos": [{ "clave": "n1", "slug": "…", "titular": "…", "resumen": "…", "fecha": "AAAA-MM-DD",
--                "topic_id": uuid|null, "territory_id": "bogota"|null,
--                "actores": [{ "nombre": "…", "menciones": 1 }],
--                "datos": [{ "dato": "…", "fuente": "…", "url": "https://…" }] }],
--   "existentes": [{ "hecho": uuid, "actores": […], "datos": […] }],
--   "notas": [{ "articulo": uuid, "hecho": uuid|null, "clave": "n1"|null,
--               "tono": "favor"|"neutral"|"contra"|null, "intensidad": 1 }]
-- }
-- Devuelve { "creados": n, "actualizados": m, "hechos": { "n1": uuid, … } }.

create or replace function public.guardar_lote_clasificado(p_lote jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  n jsonb;
  e jsonb;
  x jsonb;
  hechos jsonb := '{}'::jsonb;
  hecho uuid;
  creados integer := 0;
  actualizados integer := 0;
begin
  -- Hechos nuevos: siempre reales.
  for n in select * from jsonb_array_elements(coalesce(p_lote -> 'nuevos', '[]'::jsonb)) loop
    insert into public.stories (slug, titular, resumen, fecha, topic_id, territory_id, es_ejemplo)
    values (
      n ->> 'slug', n ->> 'titular', n ->> 'resumen', (n ->> 'fecha')::date,
      (n ->> 'topic_id')::uuid, n ->> 'territory_id', false
    )
    returning id into hecho;
    hechos := hechos || jsonb_build_object(n ->> 'clave', hecho);
    creados := creados + 1;
    perform private.sumar_actores_y_datos(hecho, n);
  end loop;

  -- Hechos que ya existían: solo reales, y solo se les suman actores y datos.
  for e in select * from jsonb_array_elements(coalesce(p_lote -> 'existentes', '[]'::jsonb)) loop
    hecho := (e ->> 'hecho')::uuid;
    if not exists (select 1 from public.stories s where s.id = hecho and not s.es_ejemplo) then
      raise exception 'El hecho % no existe o es de ejemplo', hecho using errcode = 'TRV02';
    end if;
    perform private.sumar_actores_y_datos(hecho, e);
  end loop;

  -- Cada nota, a su hecho: uno nuevo (por su clave) o uno real que ya existía.
  for x in select * from jsonb_array_elements(coalesce(p_lote -> 'notas', '[]'::jsonb)) loop
    hecho := coalesce((x ->> 'hecho')::uuid, (hechos ->> (x ->> 'clave'))::uuid);
    if hecho is null then
      raise exception 'La nota % no tiene hecho', x ->> 'articulo' using errcode = 'TRV02';
    end if;
    if not exists (select 1 from public.stories s where s.id = hecho and not s.es_ejemplo) then
      raise exception 'El hecho % no existe o es de ejemplo', hecho using errcode = 'TRV02';
    end if;
    insert into public.story_articles (story_id, article_id, tono, intensidad)
    values (hecho, (x ->> 'articulo')::uuid, (x ->> 'tono')::public.tono, coalesce((x ->> 'intensidad')::smallint, 1));
    if x ->> 'hecho' is not null then
      actualizados := actualizados + 1;
    end if;
  end loop;

  return jsonb_build_object('creados', creados, 'actualizados', actualizados, 'hechos', hechos);
end;
$$;

-- Suma actores (sin repetir: el mismo nombre normalizado suma menciones) y
-- datos clave (sin repetir el mismo dato) a un hecho.
create or replace function private.sumar_actores_y_datos(hecho uuid, origen jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  a jsonb;
  d jsonb;
  siguiente smallint;
begin
  for a in select * from jsonb_array_elements(coalesce(origen -> 'actores', '[]'::jsonb)) loop
    insert into public.story_actors (story_id, nombre, menciones)
    values (hecho, a ->> 'nombre', coalesce((a ->> 'menciones')::integer, 1))
    on conflict (story_id, nombre_normalizado)
      do update set menciones = public.story_actors.menciones + excluded.menciones;
  end loop;

  select coalesce(max(f.orden) + 1, 0) into siguiente from public.story_facts f where f.story_id = hecho;
  for d in select * from jsonb_array_elements(coalesce(origen -> 'datos', '[]'::jsonb)) loop
    if not exists (select 1 from public.story_facts f where f.story_id = hecho and f.dato = d ->> 'dato') then
      insert into public.story_facts (story_id, dato, fuente, url, orden)
      values (hecho, d ->> 'dato', d ->> 'fuente', d ->> 'url', siguiente);
      siguiente := siguiente + 1;
    end if;
  end loop;
end;
$$;

revoke execute on function public.guardar_lote_clasificado(jsonb) from public, anon, authenticated;
grant execute on function public.guardar_lote_clasificado(jsonb) to service_role;
revoke execute on function private.sumar_actores_y_datos(uuid, jsonb) from public, anon, authenticated;
grant execute on function private.sumar_actores_y_datos(uuid, jsonb) to service_role;

-- ───────── D10. Las líneas de ejemplo vuelven a «a validar» ─────────
-- Solo las que siguen siendo de ejemplo: una línea que validó una
-- administradora ya no es de ejemplo y no se toca. Cada cambio queda en el
-- registro de cambios. Devuelve cuántas líneas cambió.

create or replace function public.retirar_lineas_de_ejemplo()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  cuantas integer;
begin
  with antes as (
    select m.id, m.linea from public.media m where m.linea_es_ejemplo for update
  ), cambiadas as (
    update public.media m
    set linea = 'a_validar', linea_es_ejemplo = false
    from antes
    where m.id = antes.id
    returning m.id, antes.linea as linea_antes
  ), registro as (
    insert into public.audit_log (organization_id, actor_id, tabla, registro_id, accion, antes, despues)
    select null, null, 'media', c.id::text, 'update',
           jsonb_build_object('linea', c.linea_antes, 'linea_es_ejemplo', true),
           jsonb_build_object('linea', 'a_validar', 'linea_es_ejemplo', false, 'motivo', 'primera recolección real')
    from cambiadas c
    returning 1
  )
  select count(*) into cuantas from registro;
  return cuantas;
end;
$$;

revoke execute on function public.retirar_lineas_de_ejemplo() from public, anon, authenticated;
grant execute on function public.retirar_lineas_de_ejemplo() to service_role;
