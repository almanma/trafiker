-- BORRADOR (esqueleto). NO está en supabase/migrations/: no se aplica con `supabase db reset`.
-- Diseño: openspec/changes/envio-whatsapp/design.md (E3, E4). Reemplaza D13 solo para el teléfono.

-- 🔒 Privado: quién recibe el brief de un radar, con su autorización (Ley 1581).
create table public.brief_recipients (
  id uuid primary key default gen_random_uuid(),
  radar_id uuid not null references public.radars (id) on delete cascade,
  telefono text not null check (telefono ~ '^\+[1-9][0-9]{7,14}$'),  -- E.164, p. ej. +573001234567
  nombre text,
  autorizado_por uuid not null default auth.uid() references public.profiles (id),
  autorizado_at timestamptz not null default now(),
  texto_autorizacion text not null check (btrim(texto_autorizacion) <> ''),
  baja_at timestamptz,
  unique (radar_id, telefono)
);
alter table public.brief_recipients enable row level security;
create policy "solo admin del radar" on public.brief_recipients for all to authenticated
  using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));

-- deliveries: a quién, id del mensaje en WhatsApp y estados de entrega. Nunca dos veces lo mismo.
alter type public.envio_estado add value 'entregado';
alter type public.envio_estado add value 'leido';
alter table public.deliveries
  add column recipient_id uuid references public.brief_recipients (id) on delete set null,
  add column mensaje_id text,
  add column intentos smallint not null default 0 check (intentos between 0 and 3),
  add constraint deliveries_una_vez unique (brief_id, recipient_id, canal);

-- TODO al aplicar: permisos de deliveries para el webhook (servidor), pruebas pgTAP (tasks 2.2).
