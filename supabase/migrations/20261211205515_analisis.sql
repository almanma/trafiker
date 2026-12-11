-- ════════════════════════════════════════════════════════════════════════
-- Migración 4 · Análisis
-- Hechos (notas agrupadas) con su cobertura, actores, línea de tiempo, datos
-- clave y tres miradas; verificaciones comunes; series de tendencias; y el
-- resultado del criterio de cada radar, con sus motivos privados aparte.
-- Diseño: openspec/changes/base-de-datos/design.md (D3, D4, D5, D7, D8, D12).
-- ════════════════════════════════════════════════════════════════════════

create type public.tono as enum ('favor', 'neutral', 'contra');
create type public.tendencia as enum ('sube', 'estable', 'baja');
create type public.nivel as enum ('directa', 'cercana', 'agenda', 'contexto');
create type public.mirada_linea as enum ('izquierda', 'centro', 'derecha');
create type public.veredicto as enum ('verificado', 'enganoso', 'falso', 'sin_evidencia', 'sin_verificar');
create type public.motivo_tipo as enum ('nombre', 'actor', 'tema', 'clave');
create type public.contraste_tipo as enum ('oficial', 'fact_checker');
create type public.trend_fuente as enum ('medios', 'google_trends');
create type public.granularidad as enum ('hora', 'dia');

-- Fecha de Colombia de un momento (D7): «el brief del 24» no cambia según la
-- zona horaria del servidor.
create or replace function public.fecha_colombia(momento timestamptz)
returns date
language sql
stable
parallel safe
set search_path = ''
as $$
  select (momento at time zone 'America/Bogota')::date;
$$;

-- Hecho: varias notas sobre el mismo suceso. Es igual para todos los radares:
-- nada privado de un radar se guarda aquí (D1, D4).
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  titular text not null check (btrim(titular) <> ''),
  resumen text,
  resumen_ia text,
  confianza_ia smallint check (confianza_ia between 0 and 100),
  topic_id uuid references public.topics (id) on delete restrict,
  territory_id text references public.territories (id) on delete restrict,
  alcance public.alcance,
  fecha date not null, -- fecha de Colombia
  canal public.canal_nota not null default 'prensa',
  tendencia public.tendencia,
  delta integer,
  es_ejemplo boolean not null default false, -- datos de ejemplo: la pantalla lo dice
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index stories_por_fecha on public.stories (fecha desc);
create index stories_por_territorio on public.stories (territory_id, fecha);
create index stories_por_tema on public.stories (topic_id, fecha);

-- Cobertura de cada medio dentro del hecho. El tono es frente al HECHO (D4).
create table public.story_articles (
  story_id uuid not null references public.stories (id) on delete cascade,
  article_id uuid not null unique references public.articles (id) on delete cascade, -- una nota, un solo hecho
  tono public.tono,
  intensidad smallint not null default 1 check (intensidad between 1 and 3), -- 1 mención · 2 nota · 3 despliegue principal
  primary key (story_id, article_id)
);

-- Actores que nombra el hecho (texto normalizado, D5).
create table public.story_actors (
  story_id uuid not null references public.stories (id) on delete cascade,
  nombre text not null,
  nombre_normalizado text generated always as (private.normalizar(nombre)) stored,
  rol text,
  menciones integer not null default 1 check (menciones >= 0),
  check (private.normalizar(nombre) <> ''),
  primary key (story_id, nombre_normalizado)
);
create index story_actors_por_nombre on public.story_actors (nombre_normalizado);

-- Línea de tiempo del hecho.
create table public.story_timeline (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  ocurrido_at timestamptz,
  texto text not null,
  orden smallint not null default 0
);
create index story_timeline_por_hecho on public.story_timeline (story_id, orden);

-- Datos clave, siempre con su fuente y su enlace.
create table public.story_facts (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  dato text not null,
  fuente text not null,
  url text not null check (url ~* '^https?://[^/]+'),
  orden smallint not null default 0
);
create index story_facts_por_hecho on public.story_facts (story_id, orden);

-- Mismo hecho, tres miradas: qué titular de cada lado y qué palabras cambian.
create table public.story_perspectives (
  story_id uuid not null references public.stories (id) on delete cascade,
  linea public.mirada_linea not null,
  article_id uuid not null references public.articles (id) on delete cascade,
  resaltar text[] not null default '{}',
  primary key (story_id, linea)
);

-- Resultado del criterio: qué hechos entraron a cada radar y con qué nivel.
-- `entro_por_usuario` ya viene escrito en la versión de usuario: sin el texto
-- de las palabras clave ni la relación de los actores (D3).
create table public.radar_story_matches (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  nivel public.nivel not null,
  entro_por_usuario text not null,
  tono_protagonista public.tono, -- tono frente al protagonista del radar (D4); opcional
  evaluated_at timestamptz not null default now(),
  criterio_version text not null,
  unique (radar_id, story_id)
);
create index radar_story_matches_por_nivel on public.radar_story_matches (radar_id, nivel);
create index radar_story_matches_por_hecho on public.radar_story_matches (story_id);

-- 🔒 Privado: motivos completos del «Entró por…», con palabras clave y relaciones.
create table public.radar_match_reasons (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.radar_story_matches (id) on delete cascade,
  tipo public.motivo_tipo not null,
  texto text not null,
  relacion public.actor_relacion, -- solo para actores; vacío = «solo seguimiento»
  nacional boolean, -- solo para temas
  orden smallint not null default 0
);
create index radar_match_reasons_por_match on public.radar_match_reasons (match_id);

-- Afirmación por verificar: quién la dijo y dónde, con enlace (D12: comunes).
create table public.claims (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  texto text not null,
  quien text,
  media_id uuid references public.media (id) on delete set null,
  dicho_url text not null check (dicho_url ~* '^https?://[^/]+'),
  dicho_at timestamptz,
  article_id uuid references public.articles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index claims_por_hecho on public.claims (story_id);

-- Contraste y veredicto, con su fuente y su enlace.
create table public.fact_checks (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims (id) on delete cascade,
  veredicto public.veredicto not null default 'sin_verificar',
  confianza smallint check (confianza between 0 and 100),
  fuente text not null,
  fuente_tipo public.contraste_tipo not null,
  dice text,
  url text not null check (url ~* '^https?://[^/]+'),
  checked_at timestamptz not null default now()
);
create index fact_checks_por_afirmacion on public.fact_checks (claim_id, checked_at desc);

-- Series de tendencias por tema. Son agregados de la base común: nunca usan la
-- parte privada de un radar.
create table public.trend_points (
  topic_id uuid not null references public.topics (id) on delete cascade,
  fuente public.trend_fuente not null,
  granularidad public.granularidad not null,
  momento timestamptz not null,
  valor numeric not null check (valor >= 0),
  es_ejemplo boolean not null default false,
  primary key (topic_id, fuente, granularidad, momento)
);

-- Tabla de Semana: hechos por tema y nivel de cada radar, semana a semana
-- (lunes a domingo). Sale del criterio; nadie la escribe a mano (D8).
create view public.radar_weekly_counts
with (security_invoker = true)
as
select
  m.radar_id,
  date_trunc('week', s.fecha)::date as semana,
  s.topic_id,
  m.nivel,
  count(*)::integer as hechos
from public.radar_story_matches m
join public.stories s on s.id = m.story_id
group by m.radar_id, date_trunc('week', s.fecha), s.topic_id, m.nivel;

-- ───────── updated_at y RLS ─────────

create trigger set_updated_at before update on public.stories for each row execute function private.set_updated_at();

alter table public.stories enable row level security;
alter table public.story_articles enable row level security;
alter table public.story_actors enable row level security;
alter table public.story_timeline enable row level security;
alter table public.story_facts enable row level security;
alter table public.story_perspectives enable row level security;
alter table public.radar_story_matches enable row level security;
alter table public.radar_match_reasons enable row level security;
alter table public.claims enable row level security;
alter table public.fact_checks enable row level security;
alter table public.trend_points enable row level security;
