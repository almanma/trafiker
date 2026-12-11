-- ════════════════════════════════════════════════════════════════════════
-- Migración 3 · Fuentes y recolección
-- La base común del radar general: medios, cada lectura de un medio y cada
-- nota publicada. Una nota se guarda UNA sola vez, con su enlace y sin su
-- texto completo (spec base-comun-de-notas; P8).
-- Diseño: openspec/changes/base-de-datos/design.md (D1, D7, D8, D10).
-- ════════════════════════════════════════════════════════════════════════

create type public.fuente_tipo as enum ('rss', 'google_news', 'gdelt');
create type public.linea_editorial as enum ('izquierda', 'centro', 'derecha', 'a_validar');
create type public.ingesta_estado as enum ('corriendo', 'ok', 'error');
create type public.canal_nota as enum ('prensa', 'redes');

-- Dirección limpia de una nota: sin el «#…» final ni parámetros de
-- seguimiento (utm_…, fbclid, gclid…). Los demás parámetros se conservan en
-- su orden, porque algunos medios los usan para identificar la nota.
create or replace function private.limpiar_url(url text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  with u as (
    select split_part(btrim(url), '#', 1) as sin_fragmento
  ),
  partes as (
    select
      case when strpos(sin_fragmento, '?') > 0 then left(sin_fragmento, strpos(sin_fragmento, '?') - 1) else sin_fragmento end as base,
      case when strpos(sin_fragmento, '?') > 0 then substr(sin_fragmento, strpos(sin_fragmento, '?') + 1) else '' end as consulta
    from u
  ),
  limpia as (
    select p.base, string_agg(t.param, '&' order by t.n) as consulta
    from partes p
    left join lateral unnest(string_to_array(p.consulta, '&')) with ordinality as t (param, n)
      on t.param <> ''
      and t.param !~* '^(utm_[^=]*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|mc_cid|mc_eid|igshid|_ga|_gl|ref_src)(=|$)'
    group by p.base
  )
  select base || coalesce('?' || nullif(consulta, ''), '') from limpia;
$$;

-- Catálogo común de medios.
create table public.media (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nombre text not null,
  inicial text,
  fuente_tipo public.fuente_tipo not null,
  feed text,
  region text,
  alcance public.alcance,
  -- Todo medio entra «a validar»: el sistema nunca asigna línea editorial por su cuenta.
  linea public.linea_editorial not null default 'a_validar',
  linea_es_ejemplo boolean not null default false, -- línea puesta solo para la demo
  linea_validada_por uuid references auth.users (id) on delete set null,
  linea_validada_at timestamptz,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Una línea distinta de «a validar» la puso una persona (o es de ejemplo).
  check (linea = 'a_validar' or linea_es_ejemplo or (linea_validada_por is not null and linea_validada_at is not null))
);

-- Ahora que existe `media`, el radar puede apuntar a sus medios.
alter table public.radar_media
  add constraint radar_media_media_id_fkey foreign key (media_id) references public.media (id) on delete restrict;

-- Cada lectura de un medio. De aquí sale su salud.
create table public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.media (id) on delete cascade,
  inicio timestamptz not null default now(),
  fin timestamptz,
  estado public.ingesta_estado not null default 'corriendo',
  notas_leidas integer not null default 0 check (notas_leidas >= 0),
  notas_nuevas integer not null default 0 check (notas_nuevas >= 0),
  error text
);
create index ingestion_runs_por_medio on public.ingestion_runs (media_id, inicio desc);

-- Cada nota publicada por un medio. Sin texto completo: titular, extracto
-- corto (máximo 500 caracteres) y enlace.
create table public.articles (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references public.media (id) on delete restrict,
  url text not null check (url ~* '^https?://[^/]+'),
  url_hash text not null unique, -- sha-256 de la URL limpia: una nota, un registro
  titular text not null check (btrim(titular) <> ''),
  extracto text check (char_length(extracto) <= 500),
  publicado_at timestamptz not null,
  canal public.canal_nota not null default 'prensa',
  ingestion_run_id uuid references public.ingestion_runs (id) on delete set null,
  created_at timestamptz not null default now()
);
create index articles_por_medio on public.articles (media_id, publicado_at desc);
create index articles_por_fecha on public.articles (publicado_at desc);

-- Antes de guardar: limpiar la URL y calcular su huella (hash).
create or replace function private.preparar_articulo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.url := private.limpiar_url(new.url);
  new.url_hash := encode(extensions.digest(convert_to(new.url, 'UTF8'), 'sha256'), 'hex');
  return new;
end;
$$;
create trigger preparar_articulo
  before insert or update of url on public.articles
  for each row execute function private.preparar_articulo();

-- Salud de cada medio: su última lectura y cuántas notas publicó hoy (hora de
-- Colombia). Es una vista: se calcula sola y respeta los permisos de quien la lee.
create view public.media_health
with (security_invoker = true)
as
select
  m.id as media_id,
  m.slug,
  ultima.estado as ultimo_estado,
  ultima.inicio as ultima_lectura,
  (
    select count(*)
    from public.articles a
    where a.media_id = m.id
      and (a.publicado_at at time zone 'America/Bogota')::date = (now() at time zone 'America/Bogota')::date
  ) as notas_hoy
from public.media m
left join lateral (
  select r.estado, r.inicio
  from public.ingestion_runs r
  where r.media_id = m.id
  order by r.inicio desc
  limit 1
) ultima on true;

-- ───────── updated_at y RLS ─────────

create trigger set_updated_at before update on public.media for each row execute function private.set_updated_at();

alter table public.media enable row level security;
alter table public.ingestion_runs enable row level security;
alter table public.articles enable row level security;
