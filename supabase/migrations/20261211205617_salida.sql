-- ════════════════════════════════════════════════════════════════════════
-- Migración 5 · Salida, calibración y auditoría
-- Lo que produce cada radar (brief del día, envíos, ideas de contenido), las
-- marcas de calibración y el registro de cambios de configuración.
-- Diseño: openspec/changes/base-de-datos/design.md (D10, D12, D13).
-- ════════════════════════════════════════════════════════════════════════

create type public.brief_estado as enum ('borrador', 'listo', 'enviado', 'error');
create type public.envio_canal as enum ('correo', 'whatsapp');
create type public.envio_estado as enum ('pendiente', 'enviado', 'fallido');
create type public.idea_columna as enum ('sugerida', 'produccion', 'publicada', 'descartada');
create type public.idea_formato as enum ('video', 'carrusel', 'hilo');
create type public.marca_valor as enum ('importa', 'no', 'saltar');
create type public.auditoria_accion as enum ('insert', 'update', 'delete');

-- Brief de un radar: una fila por fecha (de Colombia) y edición.
create table public.briefs (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  fecha date not null,
  edicion public.brief_edicion not null,
  estado public.brief_estado not null default 'borrador',
  resumen text[] not null default '{}' check (cardinality(resumen) <= 3), -- «en 30 segundos»
  ventana_desde timestamptz,
  ventana_hasta timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ventana_desde is null or ventana_hasta is null or ventana_desde < ventana_hasta),
  unique (radar_id, fecha, edicion)
);

-- Cada intento de envío de un brief. NO guarda correo ni teléfono (D13, P9).
create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references public.briefs (id) on delete cascade,
  canal public.envio_canal not null,
  estado public.envio_estado not null default 'pendiente',
  intento_at timestamptz not null default now(),
  error text
);
create index deliveries_por_brief on public.deliveries (brief_id);

-- Ideas de contenido: son estrategia, así que pertenecen a un radar (D12).
create table public.content_ideas (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  story_id uuid references public.stories (id) on delete set null,
  columna public.idea_columna not null default 'sugerida',
  titulo text not null check (btrim(titulo) <> ''),
  gancho text,
  angulo text,
  tono text, -- tono de la pieza (texto libre), no el enum `tono`
  formato public.idea_formato not null,
  duracion text,
  dato_texto text,
  dato_fuente text,
  dato_url text check (dato_url ~* '^https?://[^/]+'),
  confianza smallint check (confianza between 0 and 100),
  guion text[] not null default '{}',
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Un dato sin fuente no se publica: si hay dato, hay fuente y enlace.
  check (dato_texto is null or (dato_fuente is not null and dato_url is not null))
);
create index content_ideas_por_columna on public.content_ideas (radar_id, columna);

-- 🔒 Privado: marcas de calibración. Una por persona, nota y radar.
create table public.calibration_marks (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  valor public.marca_valor not null,
  marked_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  marked_at timestamptz not null default now(),
  unique (radar_id, story_id, marked_by)
);
create index calibration_marks_por_radar on public.calibration_marks (radar_id);

-- 🔒 Privado: quién cambió qué en la configuración. Lo escriben triggers,
-- nunca una persona a mano (los triggers llegan con la migración de permisos).
create table public.audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid references public.organizations (id) on delete set null,
  actor_id uuid, -- auth.uid() de quien hizo el cambio; vacío si fue el servidor
  tabla text not null,
  registro_id text,
  accion public.auditoria_accion not null,
  antes jsonb,
  despues jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_por_organizacion on public.audit_log (organization_id, created_at desc);
create index audit_log_por_registro on public.audit_log (tabla, registro_id);

-- ───────── updated_at y RLS ─────────

create trigger set_updated_at before update on public.briefs for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.content_ideas for each row execute function private.set_updated_at();

alter table public.briefs enable row level security;
alter table public.deliveries enable row level security;
alter table public.content_ideas enable row level security;
alter table public.calibration_marks enable row level security;
alter table public.audit_log enable row level security;
