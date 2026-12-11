-- ════════════════════════════════════════════════════════════════════════
-- Migración 2 · Radar
-- El radar de cada cliente: su filtro y su vista. Lo privado (tono y postura,
-- palabras clave y relaciones de actores) va en tablas propias, para que una
-- sola regla «solo administradores» las cierre enteras (D1).
-- Diseño: openspec/changes/base-de-datos/design.md (D1, D6, D10).
-- ════════════════════════════════════════════════════════════════════════

create type public.radar_estado as enum ('activo', 'pausado');
create type public.brief_edicion as enum ('manana', 'tarde', 'noche');
create type public.actor_relacion as enum ('rival', 'aliado', 'entidad'); -- sin fila = «solo seguimiento»
create type public.lectura_canal as enum ('prensa', 'radio', 'youtube', 'telegram', 'whatsapp', 'redes');
create type public.alcance as enum ('local', 'regional', 'nacional', 'internacional');

-- El radar.
create table public.radars (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete restrict,
  nombre text not null check (btrim(nombre) <> ''),
  protagonista text,
  objetivo text,
  tamano text,
  roles text, -- texto del asistente
  ediciones public.brief_edicion[] not null default '{}',
  nombre_cliente text, -- saludo de Hoy y encabezado
  logo_path text, -- ruta del logo en Storage (bucket privado `logos`)
  estado public.radar_estado not null default 'activo',
  es_ejemplo boolean not null default false,
  archived_at timestamptz, -- borrado lógico
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, nombre)
);
create index radars_activos_por_cliente on public.radars (client_id) where archived_at is null;

-- 🔒 Privado: tono y postura.
create table public.radar_strategy (
  radar_id uuid primary key references public.radars (id) on delete cascade,
  tono text,
  postura text check (char_length(postura) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 🔒 Privado: palabras clave.
create table public.radar_keywords (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  palabra text not null,
  normalizada text generated always as (private.normalizar(palabra)) stored,
  created_at timestamptz not null default now(),
  check (private.normalizar(palabra) <> ''),
  unique (radar_id, normalizada)
);

-- Otros nombres del protagonista (cuentan como nivel «Directa»).
create table public.radar_aliases (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  alias text not null,
  normalizado text generated always as (private.normalizar(alias)) stored,
  created_at timestamptz not null default now(),
  check (private.normalizar(alias) <> ''),
  unique (radar_id, normalizado)
);

-- Actores que sigue el radar.
create table public.radar_actors (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  nombre text not null,
  nombre_normalizado text generated always as (private.normalizar(nombre)) stored,
  created_at timestamptz not null default now(),
  check (private.normalizar(nombre) <> ''),
  unique (radar_id, nombre_normalizado)
);

-- 🔒 Privado: relación de un actor con el protagonista.
create table public.radar_actor_relations (
  radar_actor_id uuid primary key references public.radar_actors (id) on delete cascade,
  relacion public.actor_relacion not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Temas del radar.
create table public.radar_topics (
  radar_id uuid not null references public.radars (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete restrict,
  primary key (radar_id, topic_id)
);

-- Territorios del radar. Sin filas = «sin dato».
create table public.radar_territories (
  radar_id uuid not null references public.radars (id) on delete cascade,
  territory_id text not null references public.territories (id) on delete restrict,
  primary key (radar_id, territory_id)
);

-- Medios que lee el radar, con su canal, o medios propios con su enlace.
-- La llave hacia `media` se agrega en la migración de fuentes.
create table public.radar_media (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  media_id uuid, -- vacío si es un medio propio
  canal public.lectura_canal not null,
  nombre_propio text,
  url_propia text check (url_propia ~* '^https?://'),
  alcance_propio public.alcance,
  created_at timestamptz not null default now(),
  check (
    (media_id is not null and nombre_propio is null and url_propia is null)
    or (media_id is null and nombre_propio is not null and url_propia is not null)
  ),
  unique (radar_id, media_id, canal)
);

-- Vista del radar: qué está prendido y en qué orden (D6).
create table public.radar_sections (
  radar_id uuid not null references public.radars (id) on delete cascade,
  element_id text not null references public.view_elements (id) on delete restrict,
  visible boolean not null default true,
  orden smallint not null,
  primary key (radar_id, element_id)
);

-- ───────── updated_at y RLS ─────────

create trigger set_updated_at before update on public.radars for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.radar_strategy for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.radar_actor_relations for each row execute function private.set_updated_at();

alter table public.radars enable row level security;
alter table public.radar_strategy enable row level security;
alter table public.radar_keywords enable row level security;
alter table public.radar_aliases enable row level security;
alter table public.radar_actors enable row level security;
alter table public.radar_actor_relations enable row level security;
alter table public.radar_topics enable row level security;
alter table public.radar_territories enable row level security;
alter table public.radar_media enable row level security;
alter table public.radar_sections enable row level security;
