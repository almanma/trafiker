-- ════════════════════════════════════════════════════════════════════════
-- Migración 1 · Tenencia y catálogos
-- Quién es quién (agencia, clientes, usuarios y su rol) y los catálogos fijos
-- (territorios, temas y elementos de la vista).
-- Diseño: openspec/changes/base-de-datos/design.md (D2, D9, D10, D11).
--
-- Toda tabla nace con RLS activado y SIN reglas: hasta la migración de
-- permisos, solo el servidor (service role) puede leer o escribir.
-- ════════════════════════════════════════════════════════════════════════

-- Funciones internas: viven en el esquema `private`, que la API no expone.
create schema if not exists private;

-- Pone `updated_at` al cambiar una fila (D10).
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Para comparar textos igual que `normalizar()` de web/src/dominio/criterio.ts:
-- minúsculas, sin tildes y todo lo que no sea letra o número como un espacio.
create extension if not exists unaccent with schema extensions;

create or replace function private.normalizar(texto text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(texto, ''))), '[^[:alnum:]]+', ' ', 'g'));
$$;

-- ───────── Agencia, clientes, usuarios y pertenencias ─────────

create type public.membership_role as enum ('admin', 'cliente');

-- La agencia (P1). Hoy hay una sola, pero el modelo admite varias.
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Cada candidato o figura que contrata a la agencia.
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  nombre text not null check (btrim(nombre) <> ''),
  tipo text, -- candidato, magistrado…
  archived_at timestamptz, -- borrado lógico: archivar no borra
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, nombre)
);
create index clients_activos_por_organizacion on public.clients (organization_id) where archived_at is null;

-- Datos visibles de cada usuario: una fila por cada usuario de auth.users.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Al crear un usuario, se crea su perfil.
create or replace function private.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)));
  return new;
end;
$$;
create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function private.crear_perfil();

-- Une un usuario con la agencia (rol admin) o con un cliente (rol cliente).
-- El rol sale de aquí, nunca del navegador (D11).
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  client_id uuid references public.clients (id) on delete cascade,
  rol public.membership_role not null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Admin = solo agencia; cliente = solo cliente. Nunca las dos.
  constraint membership_destino check (
    (rol = 'admin' and organization_id is not null and client_id is null)
    or (rol = 'cliente' and client_id is not null and organization_id is null)
  ),
  unique (user_id, organization_id),
  unique (user_id, client_id)
);
create index memberships_por_usuario on public.memberships (user_id);
create index memberships_por_cliente on public.memberships (client_id);

-- ───────── Catálogos ─────────

create type public.territorio_tipo as enum ('departamento', 'nacional');

-- 32 departamentos, Bogotá D. C. y «nacional». Sale de web/src/dominio/territorios.ts:
-- una prueba (web/src/dominio/catalogos.test.ts) compara las dos listas.
create table public.territories (
  id text primary key, -- código legible: 'bogota', 'nacional' (D2)
  nombre text not null,
  abreviatura text,
  tipo public.territorio_tipo not null
);

-- Temas. Se llenan con el seed y los edita un administrador.
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nombre text not null unique,
  grupo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create type public.elemento_tipo as enum ('seccion', 'funcion', 'bloque_hoy');

-- Secciones, funciones y bloques de Hoy que se pueden prender o apagar por
-- radar (D6). Sale de web/src/components/shell/catalogo.ts.
create table public.view_elements (
  id text primary key, -- '/hoy', 'hoy:cifras' (D2)
  tipo public.elemento_tipo not null,
  seccion_id text references public.view_elements (id),
  nombre text not null,
  ayuda text,
  es_vista boolean not null default true, -- true: pestaña o bloque; false: un extra
  orden smallint not null,
  check ((tipo = 'seccion') = (seccion_id is null))
);

-- ───────── updated_at y RLS ─────────

create trigger set_updated_at before update on public.organizations for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.clients for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.memberships for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.topics for each row execute function private.set_updated_at();

alter table public.organizations enable row level security;
alter table public.clients enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.territories enable row level security;
alter table public.topics enable row level security;
alter table public.view_elements enable row level security;

-- ───────── Datos de los catálogos fijos ─────────
insert into public.territories (id, nombre, abreviatura, tipo) values
  ('san-andres', 'San Andrés', 'SAP', 'departamento'),
  ('la-guajira', 'La Guajira', 'LAG', 'departamento'),
  ('atlantico', 'Atlántico', 'ATL', 'departamento'),
  ('magdalena', 'Magdalena', 'MAG', 'departamento'),
  ('cesar', 'Cesar', 'CES', 'departamento'),
  ('cordoba', 'Córdoba', 'COR', 'departamento'),
  ('sucre', 'Sucre', 'SUC', 'departamento'),
  ('bolivar', 'Bolívar', 'BOL', 'departamento'),
  ('norte-de-santander', 'Norte de Santander', 'NSA', 'departamento'),
  ('choco', 'Chocó', 'CHO', 'departamento'),
  ('antioquia', 'Antioquia', 'ANT', 'departamento'),
  ('santander', 'Santander', 'SAN', 'departamento'),
  ('boyaca', 'Boyacá', 'BOY', 'departamento'),
  ('arauca', 'Arauca', 'ARA', 'departamento'),
  ('risaralda', 'Risaralda', 'RIS', 'departamento'),
  ('caldas', 'Caldas', 'CAL', 'departamento'),
  ('cundinamarca', 'Cundinamarca', 'CUN', 'departamento'),
  ('casanare', 'Casanare', 'CAS', 'departamento'),
  ('vichada', 'Vichada', 'VIC', 'departamento'),
  ('valle', 'Valle del Cauca', 'VAC', 'departamento'),
  ('quindio', 'Quindío', 'QUI', 'departamento'),
  ('tolima', 'Tolima', 'TOL', 'departamento'),
  ('bogota', 'Bogotá D. C.', 'BOG', 'departamento'),
  ('meta', 'Meta', 'MET', 'departamento'),
  ('guainia', 'Guainía', 'GUA', 'departamento'),
  ('cauca', 'Cauca', 'CAU', 'departamento'),
  ('huila', 'Huila', 'HUI', 'departamento'),
  ('caqueta', 'Caquetá', 'CAQ', 'departamento'),
  ('guaviare', 'Guaviare', 'GVR', 'departamento'),
  ('vaupes', 'Vaupés', 'VAU', 'departamento'),
  ('narino', 'Nariño', 'NAR', 'departamento'),
  ('putumayo', 'Putumayo', 'PUT', 'departamento'),
  ('amazonas', 'Amazonas', 'AMA', 'departamento'),
  ('nacional', 'Nacional', null, 'nacional');

insert into public.view_elements (id, tipo, seccion_id, nombre, ayuda, es_vista, orden) values
  ('/hoy', 'seccion', null, 'Hoy', null, true, 1),
  ('hoy:cifras', 'bloque_hoy', '/hoy', 'Recuadros de cifras', 'Hechos clave, tendencias, ideas, medios, por verificar', true, 1),
  ('hoy:resumen', 'bloque_hoy', '/hoy', 'Resumen ejecutivo', 'Los 3 puntos generados por IA', true, 2),
  ('hoy:hechos', 'bloque_hoy', '/hoy', 'Hechos clave', '6 noticias, 2 por tema', true, 3),
  ('hoy:otros', 'bloque_hoy', '/hoy', 'Otros hechos', 'Lista compacta del resto', true, 4),
  ('hoy:fuentes', 'bloque_hoy', '/hoy', 'Medios', 'Estado de cada medio', true, 5),
  ('/matriz', 'seccion', null, 'Matriz', null, true, 2),
  ('matriz:miradas', 'funcion', '/matriz', 'Mismo hecho, tres miradas', null, true, 1),
  ('matriz:matriz', 'funcion', '/matriz', 'Matriz', 'Qué medio contó qué y con qué tono', true, 2),
  ('/tendencias', 'seccion', null, 'Tendencias', null, true, 3),
  ('tendencias:medios', 'funcion', '/tendencias', 'Señal de medios', 'Notas publicadas por tema', true, 1),
  ('tendencias:trends', 'funcion', '/tendencias', 'Google Trends', 'Interés de búsqueda', true, 2),
  ('tendencias:semana', 'funcion', '/tendencias', 'Semana', 'Esta semana contra la anterior, por tema y nivel', true, 3),
  ('tendencias:mapa', 'funcion', '/tendencias', 'Mapa de actores', 'Dentro de las pestañas de Tendencias', false, 4),
  ('/verificacion', 'seccion', null, 'Verificación', null, true, 4),
  ('/ideas', 'seccion', null, 'Ideas', null, true, 5),
  ('ideas:convertir', 'funcion', '/ideas', 'Convertir en idea', 'Botón en el detalle de cada noticia y tecla E', false, 1),
  ('/fuentes', 'seccion', null, 'Medios', null, true, 6);
