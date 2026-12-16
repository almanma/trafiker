import type { SupabaseClient } from "@supabase/supabase-js";
import { calcularEntradas, VERSION_CRITERIO, type EntradaCalculada, type NotaComun, type RadarCriterio, type Relacion } from "@/dominio/criterio";
import { ordenarArticulos } from "@/dominio/hoy";
import type { Database } from "@/lib/db/database.types";

type Cliente = SupabaseClient<Database>;

function datos<T>(r: { data: T | null; error: { message: string } | null }, que: string): T {
  if (r.error) throw new Error(`No se pudo leer ${que}: ${r.error.message}`);
  return r.data as T;
}

/**
 * La configuración del radar que usa el criterio, incluida la parte privada
 * (palabras clave y relaciones). Necesita un cliente que pueda leerla: el de
 * administrador (service role) o la sesión de una administradora.
 */
export async function leerRadarCriterio(db: Cliente, radarId: string): Promise<RadarCriterio> {
  const [radar, alias, actores, temas, claves, territorios, lecturas] = await Promise.all([
    db.from("radars").select("protagonista").eq("id", radarId).single(),
    db.from("radar_aliases").select("alias").eq("radar_id", radarId),
    db.from("radar_actors").select("nombre, radar_actor_relations(relacion)").eq("radar_id", radarId),
    db.from("radar_topics").select("topics(nombre)").eq("radar_id", radarId),
    db.from("radar_keywords").select("palabra").eq("radar_id", radarId),
    db.from("radar_territories").select("territory_id").eq("radar_id", radarId),
    db.from("radar_media").select("canal, media(slug)").eq("radar_id", radarId).not("media_id", "is", null),
  ]);
  const filasActores = datos(actores, "los actores del radar");
  const relaciones: Record<string, Relacion> = {};
  for (const a of filasActores) {
    const rel = (a.radar_actor_relations as { relacion: Relacion } | { relacion: Relacion }[] | null) ?? null;
    const r = Array.isArray(rel) ? rel[0] : rel;
    if (r) relaciones[a.nombre] = r.relacion;
  }
  return {
    protagonista: datos(radar, "el radar").protagonista ?? undefined,
    otrosNombres: datos(alias, "los otros nombres").map((x) => x.alias),
    actores: filasActores.map((a) => a.nombre),
    relaciones,
    temas: datos(temas, "los temas del radar").flatMap((t) => (t.topics ? [t.topics.nombre] : [])),
    claves: datos(claves, "las palabras clave").map((c) => c.palabra),
    territorioIds: datos(territorios, "los territorios").map((t) => t.territory_id),
    lecturas: datos(lecturas, "los medios del radar").flatMap((l) => (l.media ? [`${l.media.slug}:${l.canal}`] : [])),
  };
}

/**
 * Las notas de la base común en la forma que espera el criterio. Devuelve
 * también el id interno de cada hecho, para guardar el resultado. Con `desde`,
 * solo las de esa fecha en adelante (por ejemplo, la semana de «Calibrar
 * criterio»). Con `esEjemplo`, solo las de ese tipo: un radar real nunca lee
 * notas de ejemplo, ni uno de ejemplo notas reales. Cada hecho llega con sus
 * actores y sus notas en una sola consulta.
 */
export async function leerNotasComunes(
  db: Cliente,
  filtro: { desde?: string; esEjemplo?: boolean } = {},
): Promise<{ notas: NotaComun[]; idPorSlug: Map<string, string> }> {
  let consulta = db
    .from("stories")
    .select("id, slug, titular, resumen, fecha, canal, territory_id, topics(nombre), story_actors(nombre), story_articles(intensidad, articles(media_id, titular, publicado_at, url))")
    .order("fecha", { ascending: false })
    .order("slug");
  if (filtro.desde) consulta = consulta.gte("fecha", filtro.desde);
  if (filtro.esEjemplo !== undefined) consulta = consulta.eq("es_ejemplo", filtro.esEjemplo);
  const [hechos, medios] = await Promise.all([consulta, db.from("media").select("id, slug")]);
  const slugMedio = new Map(datos(medios, "los medios").map((m) => [m.id, m.slug]));
  const hora = (iso: string) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "America/Bogota", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
  const filas = datos(hechos, "los hechos");
  const notas: NotaComun[] = filas.map((h) => ({
    id: h.slug,
    titular: h.titular,
    resumen: h.resumen ?? "",
    tema: h.topics?.nombre ?? "",
    territorioId: h.territory_id ?? "nacional",
    fecha: h.fecha,
    canal: h.canal,
    actores: h.story_actors.map((a) => ({ nombre: a.nombre })),
    /* Por hora de publicación, como en Hoy: la base no guarda un orden. */
    articulos: ordenarArticulos(
      h.story_articles
        .filter((e) => e.articles)
        .map((e) => ({ medioId: slugMedio.get(e.articles!.media_id) ?? "", titular: e.articles!.titular, hora: hora(e.articles!.publicado_at), intensidad: e.intensidad ?? 1, url: e.articles!.url, publicado: e.articles!.publicado_at })),
      (a) => a.publicado,
    ).map((a) => ({ medioId: a.medioId, titular: a.titular, hora: a.hora, intensidad: a.intensidad, url: a.url })),
  }));
  return { notas, idPorSlug: new Map(filas.map((h) => [h.slug, h.id])) };
}

/**
 * Recalcula qué notas entran a un radar y reemplaza el resultado guardado, de
 * una sola vez. Usa el cliente de administrador (service role): solo el
 * servidor escribe resultados. Devuelve lo que entró.
 */
export async function recalcularRadar(admin: Cliente, radarId: string): Promise<EntradaCalculada[]> {
  const { data: fila, error: errorRadar } = await admin.from("radars").select("es_ejemplo").eq("id", radarId).maybeSingle();
  if (errorRadar || !fila) throw new Error(`No se pudo leer el radar: ${errorRadar?.message ?? "no existe"}`);
  const esEjemplo = fila.es_ejemplo;
  const [radar, { notas, idPorSlug }] = await Promise.all([leerRadarCriterio(admin, radarId), leerNotasComunes(admin, { esEjemplo })]);
  const entradas = calcularEntradas(notas, radar);
  const filas = entradas.map((e) => ({
    story_id: idPorSlug.get(e.notaId)!,
    nivel: e.nivel,
    entro_por_usuario: e.entroPorUsuario,
    motivos: e.motivos.map((m) => ({
      tipo: m.tipo,
      texto: m.texto,
      relacion: m.tipo === "actor" && m.relacion !== "seguimiento" ? m.relacion : null,
      nacional: m.tipo === "tema" ? m.nacional : null,
    })),
  }));
  const { error } = await admin.rpc("reemplazar_entradas_radar", { p_radar: radarId, p_version: VERSION_CRITERIO, p_entradas: filas });
  if (error) throw new Error(`No se pudo guardar el resultado del criterio: ${error.message}`);
  return entradas;
}
