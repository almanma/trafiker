-- BORRADOR (esqueleto). NO está en supabase/migrations/: no se aplica con `supabase db reset`.
-- Diseño: openspec/changes/defensa-ataques/design.md (S3, S4, S5, S8).

create type public.evento_gravedad as enum ('baja', 'media', 'alta');

-- 🔒 Lee solo la administradora; escribe solo el servidor. Los eventos iguales se agrupan por ventana (columna `veces`).
create table public.security_events (
  id bigint generated always as identity primary key,
  tipo text not null,
  gravedad public.evento_gravedad not null,
  huella text not null,                                   -- HMAC, nunca el dato en claro
  user_id uuid references auth.users (id) on delete set null,
  organization_id uuid references public.organizations (id) on delete cascade, -- vacío: no se sabe de quién es
  ventana_desde timestamptz not null,
  veces integer not null default 1 check (veces > 0),
  frenado boolean not null default false,
  se_habria_frenado boolean not null default false,     -- modo «observar»
  created_at timestamptz not null default now(),
  unique (tipo, huella, ventana_desde)
);
create index security_events_por_fecha on public.security_events (created_at);

-- 🔒 Solo servidor. Frenos temporales: siempre vencen.
create table public.security_blocks (
  tipo text not null,
  huella text not null,
  hasta timestamptz not null,
  primary key (tipo, huella)
);

-- El cliente no recibe nada. La administradora solo lee, y sin la columna `huella`.
alter table public.security_events enable row level security;
alter table public.security_blocks enable row level security;
revoke all on public.security_events, public.security_blocks from anon, authenticated;
grant select (id, tipo, gravedad, user_id, organization_id, ventana_desde, veces, frenado, se_habria_frenado, created_at)
  on public.security_events to authenticated;
create policy "solo administradoras leen" on public.security_events for select to authenticated
  using (case when organization_id is null then private.is_any_admin() else private.is_admin_of_org(organization_id) end);

-- TODO al aplicar: función «anotar y contar» en un solo paso (insert ... on conflict do update
-- set veces = veces + 1 returning veces), ejecutable solo por service_role; borrado a 30 días.
