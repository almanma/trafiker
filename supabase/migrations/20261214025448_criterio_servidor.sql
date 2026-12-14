-- ════════════════════════════════════════════════════════════════════
-- El criterio se calcula en el servidor (web/src/servicios/criterio.ts) y su
-- resultado se guarda aquí. Esta función reemplaza de una vez todo lo que
-- entró a un radar: si algo falla, no queda a medias.
--
-- Solo la llama el servidor (service role): ni clientes ni administradoras
-- pueden escribir resultados a mano desde el navegador.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.reemplazar_entradas_radar(p_radar uuid, p_version text, p_entradas jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  e jsonb;
  m jsonb;
  v_match uuid;
  v_orden smallint;
  v_total integer := 0;
begin
  if not exists (select 1 from public.radars where id = p_radar) then
    raise exception 'El radar % no existe', p_radar;
  end if;

  -- Los motivos se borran con su entrada (on delete cascade).
  delete from public.radar_story_matches where radar_id = p_radar;

  for e in select * from jsonb_array_elements(coalesce(p_entradas, '[]'::jsonb)) loop
    insert into public.radar_story_matches (radar_id, story_id, nivel, entro_por_usuario, criterio_version, evaluated_at)
    values (p_radar, (e ->> 'story_id')::uuid, (e ->> 'nivel')::public.nivel, e ->> 'entro_por_usuario', p_version, now())
    returning id into v_match;

    v_orden := 0;
    for m in select * from jsonb_array_elements(coalesce(e -> 'motivos', '[]'::jsonb)) loop
      v_orden := v_orden + 1;
      insert into public.radar_match_reasons (match_id, tipo, texto, relacion, nacional, orden)
      values (v_match, (m ->> 'tipo')::public.motivo_tipo, m ->> 'texto', (m ->> 'relacion')::public.actor_relacion, (m ->> 'nacional')::boolean, v_orden);
    end loop;
    v_total := v_total + 1;
  end loop;

  return v_total;
end;
$$;

revoke all on function public.reemplazar_entradas_radar(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.reemplazar_entradas_radar(uuid, text, jsonb) to service_role;
