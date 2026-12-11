-- ════════════════════════════════════════════════════════════════════════
-- Migración 7 · Registro de cambios de configuración
-- Cada cambio a clientes, pertenencias, radares y sus tablas queda en
-- `audit_log` con quién, cuándo, qué tabla y fila, y el antes y el después
-- (spec cuentas-y-permisos: «Registro de cambios de configuración»).
-- ════════════════════════════════════════════════════════════════════════

create or replace function private.auditar()
returns trigger
language plpgsql
security definer -- escribe en audit_log, que nadie con sesión puede escribir
set search_path = ''
as $$
declare
  fila jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  radar uuid;
  org uuid;
begin
  -- Un update que no cambia nada (salvo updated_at) no es un cambio.
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'updated_at') = (to_jsonb(old) - 'updated_at') then
    return null;
  end if;

  radar := case
    when tg_table_name = 'radars' then (fila ->> 'id')::uuid
    when tg_table_name = 'radar_actor_relations' then (select a.radar_id from public.radar_actors a where a.id = (fila ->> 'radar_actor_id')::uuid)
    when fila ? 'radar_id' then (fila ->> 'radar_id')::uuid
  end;

  org := case
    when tg_table_name = 'clients' then (fila ->> 'organization_id')::uuid
    when tg_table_name = 'memberships' then coalesce(
      (fila ->> 'organization_id')::uuid,
      (select c.organization_id from public.clients c where c.id = (fila ->> 'client_id')::uuid))
    when tg_table_name = 'radars' then (select c.organization_id from public.clients c where c.id = (fila ->> 'client_id')::uuid)
    else (select c.organization_id from public.radars r join public.clients c on c.id = r.client_id where r.id = radar)
  end;

  -- Al borrar un radar, sus filas hijas se borran en cascada: ya no se sabe de
  -- qué agencia eran, y el borrado del radar mismo ya quedó registrado.
  if org is null and tg_op = 'DELETE' then
    return null;
  end if;

  insert into public.audit_log (organization_id, actor_id, tabla, registro_id, accion, antes, despues)
  values (
    org,
    (select auth.uid()),
    tg_table_name,
    coalesce(fila ->> 'id', fila ->> 'radar_actor_id', fila ->> 'radar_id'),
    lower(tg_op)::public.auditoria_accion,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end;
$$;

revoke execute on function private.auditar() from public, anon;

do $$
declare
  t text;
begin
  foreach t in array array[
    'clients', 'memberships', 'radars',
    'radar_strategy', 'radar_keywords', 'radar_aliases', 'radar_actors', 'radar_actor_relations',
    'radar_topics', 'radar_territories', 'radar_media', 'radar_sections'
  ] loop
    execute format(
      'create trigger auditar after insert or update or delete on public.%I for each row execute function private.auditar()',
      t
    );
  end loop;
end;
$$;
