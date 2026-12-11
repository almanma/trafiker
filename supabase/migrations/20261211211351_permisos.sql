-- ════════════════════════════════════════════════════════════════════════
-- Migración 6 · Permisos (RLS)
-- Quién lee y quién escribe cada tabla. Las reglas están DENTRO de la base:
-- aunque alguien pida los datos sin pasar por las pantallas, la base no le
-- entrega lo que no le corresponde (spec cuentas-y-permisos).
-- Diseño: openspec/changes/base-de-datos/design.md, sección «Seguridad».
-- ════════════════════════════════════════════════════════════════════════

-- ───────── 1. Permisos de base: sin sesión, nada ─────────

-- `anon` (sin sesión) no necesita ninguna tabla. Se le quita todo, también en
-- las tablas que se creen después.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- TRUNCATE (vaciar una tabla), TRIGGER y REFERENCES no pasan por RLS: nadie
-- con sesión los necesita.
revoke truncate, trigger, references on all tables in schema public from authenticated;
alter default privileges in schema public revoke truncate, trigger, references on tables from authenticated;

-- ───────── 2. Funciones de apoyo ─────────
-- `security definer`: leen `memberships`, `clients` y `radars` sin pasar por
-- las reglas de esas tablas (así no se llaman a sí mismas en bucle). Todas
-- usan auth.uid(), nunca un dato que mande el navegador.

create or replace function private.is_admin_of_org(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.user_id = (select auth.uid()) and m.rol = 'admin' and m.organization_id = org
  );
$$;

create or replace function private.is_any_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.user_id = (select auth.uid()) and m.rol = 'admin'
  );
$$;

create or replace function private.is_admin_of_client(cliente uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clients c
    join public.memberships m on m.organization_id = c.organization_id
    where c.id = cliente and m.user_id = (select auth.uid()) and m.rol = 'admin'
  );
$$;

create or replace function private.is_admin_of_radar(radar uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.radars r
    join public.clients c on c.id = r.client_id
    join public.memberships m on m.organization_id = c.organization_id
    where r.id = radar and m.user_id = (select auth.uid()) and m.rol = 'admin'
  );
$$;

-- ¿Quién consulta es admin de la agencia de esa persona? (para ver su perfil)
create or replace function private.is_admin_of_user(usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships suya
    left join public.clients c on c.id = suya.client_id
    join public.memberships mia
      on mia.organization_id = coalesce(suya.organization_id, c.organization_id)
    where suya.user_id = usuario and mia.user_id = (select auth.uid()) and mia.rol = 'admin'
  );
$$;

create or replace function private.has_client_access(cliente uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin_of_client(cliente) or exists (
    select 1 from public.memberships m
    join public.clients c on c.id = m.client_id
    where m.client_id = cliente and m.user_id = (select auth.uid()) and m.rol = 'cliente'
      and c.archived_at is null
  );
$$;

-- Admin del radar, o cuenta de su cliente si ni el radar ni el cliente están archivados.
create or replace function private.has_radar_access(radar uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin_of_radar(radar) or exists (
    select 1 from public.radars r
    join public.clients c on c.id = r.client_id
    join public.memberships m on m.client_id = r.client_id
    where r.id = radar and m.user_id = (select auth.uid()) and m.rol = 'cliente'
      and r.archived_at is null and c.archived_at is null
  );
$$;

-- La base común la ve cualquier admin; un cliente, solo lo que entró a sus radares.
create or replace function private.can_see_story(hecho uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_any_admin() or exists (
    select 1 from public.radar_story_matches x
    where x.story_id = hecho and private.has_radar_access(x.radar_id)
  );
$$;

-- Sin fila en radar_sections = prendido.
create or replace function private.section_visible(radar uuid, elemento text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.visible from public.radar_sections s where s.radar_id = radar and s.element_id = elemento),
    true
  );
$$;

-- Las reglas corren como `authenticated`: necesita entrar al esquema y usar las funciones.
grant usage on schema private to authenticated, service_role;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

-- ───────── 3. Tenencia y catálogos ─────────

create policy "admin ve su agencia" on public.organizations
  for select to authenticated using (private.is_admin_of_org(id));

create policy "ver clientes con acceso" on public.clients
  for select to authenticated using (private.has_client_access(id));
create policy "admin crea clientes" on public.clients
  for insert to authenticated with check (private.is_admin_of_org(organization_id));
create policy "admin cambia clientes" on public.clients
  for update to authenticated using (private.is_admin_of_client(id)) with check (private.is_admin_of_org(organization_id));

create policy "ver el perfil propio o los de su agencia" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or private.is_admin_of_user(id));
create policy "cambiar el perfil propio" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "ver pertenencias propias o de su agencia" on public.memberships
  for select to authenticated using (
    user_id = (select auth.uid())
    or (organization_id is not null and private.is_admin_of_org(organization_id))
    or (client_id is not null and private.is_admin_of_client(client_id))
  );
-- Nadie crea, cambia ni borra su propia pertenencia.
create policy "admin da acceso a otros" on public.memberships
  for insert to authenticated with check (
    user_id <> (select auth.uid())
    and ((organization_id is not null and private.is_admin_of_org(organization_id))
      or (client_id is not null and private.is_admin_of_client(client_id)))
  );
create policy "admin cambia el acceso de otros" on public.memberships
  for update to authenticated
  using (
    user_id <> (select auth.uid())
    and ((organization_id is not null and private.is_admin_of_org(organization_id))
      or (client_id is not null and private.is_admin_of_client(client_id)))
  )
  with check (
    user_id <> (select auth.uid())
    and ((organization_id is not null and private.is_admin_of_org(organization_id))
      or (client_id is not null and private.is_admin_of_client(client_id)))
  );
create policy "admin quita el acceso de otros" on public.memberships
  for delete to authenticated using (
    user_id <> (select auth.uid())
    and ((organization_id is not null and private.is_admin_of_org(organization_id))
      or (client_id is not null and private.is_admin_of_client(client_id)))
  );

create policy "todos ven territorios" on public.territories for select to authenticated using (true);
create policy "todos ven la vista" on public.view_elements for select to authenticated using (true);
create policy "todos ven temas" on public.topics for select to authenticated using (true);
create policy "admin crea temas" on public.topics for insert to authenticated with check (private.is_any_admin());
create policy "admin cambia temas" on public.topics for update to authenticated using (private.is_any_admin()) with check (private.is_any_admin());

-- ───────── 4. Radar ─────────

create policy "ver radares con acceso" on public.radars
  for select to authenticated using (private.has_radar_access(id));
create policy "admin crea radares" on public.radars
  for insert to authenticated with check (private.is_admin_of_client(client_id));
create policy "admin cambia radares" on public.radars
  for update to authenticated using (private.is_admin_of_radar(id)) with check (private.is_admin_of_client(client_id));
create policy "admin borra radares" on public.radars
  for delete to authenticated using (private.is_admin_of_radar(id));

-- Partes del radar que también ve el cliente.
create policy "ver con acceso al radar" on public.radar_aliases for select to authenticated using (private.has_radar_access(radar_id));
create policy "admin del radar" on public.radar_aliases for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));
create policy "ver con acceso al radar" on public.radar_actors for select to authenticated using (private.has_radar_access(radar_id));
create policy "admin del radar" on public.radar_actors for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));
create policy "ver con acceso al radar" on public.radar_topics for select to authenticated using (private.has_radar_access(radar_id));
create policy "admin del radar" on public.radar_topics for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));
create policy "ver con acceso al radar" on public.radar_territories for select to authenticated using (private.has_radar_access(radar_id));
create policy "admin del radar" on public.radar_territories for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));
create policy "ver con acceso al radar" on public.radar_media for select to authenticated using (private.has_radar_access(radar_id));
create policy "admin del radar" on public.radar_media for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));
create policy "ver con acceso al radar" on public.radar_sections for select to authenticated using (private.has_radar_access(radar_id));
create policy "admin del radar" on public.radar_sections for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));

-- 🔒 Privado: solo administradoras del radar, para todo.
create policy "solo admin del radar" on public.radar_strategy for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));
create policy "solo admin del radar" on public.radar_keywords for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));
create policy "solo admin del radar" on public.radar_actor_relations for all to authenticated
  using (private.is_admin_of_radar((select a.radar_id from public.radar_actors a where a.id = radar_actor_id)))
  with check (private.is_admin_of_radar((select a.radar_id from public.radar_actors a where a.id = radar_actor_id)));

-- ───────── 5. Fuentes ─────────

create policy "todos ven medios" on public.media for select to authenticated using (true);
-- Admin solo cambia la línea editorial, y queda como quien la validó.
create policy "admin valida la línea editorial" on public.media
  for update to authenticated
  using (private.is_any_admin())
  with check (private.is_any_admin() and (linea_validada_por is null or linea_validada_por = (select auth.uid())));
revoke insert, update, delete on public.media from authenticated;
grant update (linea, linea_validada_por, linea_validada_at) on public.media to authenticated;

create policy "admin ve lecturas" on public.ingestion_runs for select to authenticated using (private.is_any_admin());

create policy "ver notas de hechos visibles" on public.articles
  for select to authenticated using (
    private.is_any_admin()
    or exists (select 1 from public.story_articles sa where sa.article_id = articles.id and private.can_see_story(sa.story_id))
  );

-- Salud de los medios: se lee como dueña, para que el cliente vea el estado sin
-- leer las lecturas ni todas las notas. Solo expone estado, hora y conteo.
alter view public.media_health set (security_invoker = false);
revoke all on public.media_health from anon;
grant select on public.media_health to authenticated;

-- ───────── 6. Análisis ─────────

create policy "ver hechos visibles" on public.stories for select to authenticated using (private.can_see_story(id));
create policy "ver hechos visibles" on public.story_articles for select to authenticated using (private.can_see_story(story_id));
create policy "ver hechos visibles" on public.story_actors for select to authenticated using (private.can_see_story(story_id));
create policy "ver hechos visibles" on public.story_timeline for select to authenticated using (private.can_see_story(story_id));
create policy "ver hechos visibles" on public.story_facts for select to authenticated using (private.can_see_story(story_id));
create policy "ver hechos visibles" on public.story_perspectives for select to authenticated using (private.can_see_story(story_id));
create policy "ver hechos visibles" on public.claims for select to authenticated using (private.can_see_story(story_id));
create policy "ver hechos visibles" on public.fact_checks
  for select to authenticated using (exists (select 1 from public.claims c where c.id = claim_id and private.can_see_story(c.story_id)));

create policy "todos ven tendencias" on public.trend_points for select to authenticated using (true);

create policy "ver con acceso al radar" on public.radar_story_matches for select to authenticated using (private.has_radar_access(radar_id));
-- 🔒 Privado: motivos completos.
create policy "solo admin del radar" on public.radar_match_reasons
  for select to authenticated using (private.is_admin_of_radar((select x.radar_id from public.radar_story_matches x where x.id = match_id)));

-- ───────── 7. Salida ─────────

create policy "admin ve todos los briefs" on public.briefs for select to authenticated using (private.is_admin_of_radar(radar_id));
create policy "cliente ve briefs listos" on public.briefs
  for select to authenticated using (private.has_radar_access(radar_id) and estado in ('listo', 'enviado'));

create policy "admin ve envíos" on public.deliveries
  for select to authenticated using (exists (select 1 from public.briefs b where b.id = brief_id and private.is_admin_of_radar(b.radar_id)));

create policy "admin del radar" on public.content_ideas for all to authenticated using (private.is_admin_of_radar(radar_id)) with check (private.is_admin_of_radar(radar_id));
create policy "cliente ve ideas si Ideas está prendida" on public.content_ideas
  for select to authenticated using (private.has_radar_access(radar_id) and private.section_visible(radar_id, '/ideas'));
create policy "cliente mueve ideas" on public.content_ideas
  for update to authenticated
  using (private.has_radar_access(radar_id) and private.section_visible(radar_id, '/ideas'))
  with check (private.has_radar_access(radar_id) and private.section_visible(radar_id, '/ideas'));

-- Una cuenta que no es admin del radar solo puede cambiar la columna de la idea.
create or replace function private.solo_mover_idea()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_admin_of_radar(old.radar_id)
     and (to_jsonb(new) - 'columna' - 'updated_at') is distinct from (to_jsonb(old) - 'columna' - 'updated_at') then
    raise exception 'Solo se puede mover la idea de columna' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger solo_mover_idea before update on public.content_ideas
  for each row execute function private.solo_mover_idea();

-- 🔒 Privado: marcas de calibración. Cada una a nombre de quien marca.
create policy "solo admin del radar" on public.calibration_marks
  for all to authenticated
  using (private.is_admin_of_radar(radar_id))
  with check (private.is_admin_of_radar(radar_id) and marked_by = (select auth.uid()));

-- 🔒 Privado: registro de cambios.
create policy "admin ve el registro de su agencia" on public.audit_log
  for select to authenticated using (private.is_admin_of_org(organization_id));
