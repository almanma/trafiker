import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/database.types";
import type { ColumnaIdea, Idea } from "@/mocks/tipos";

type Cliente = SupabaseClient<Database>;
type FilaIdea = Database["public"]["Tables"]["content_ideas"]["Row"];

export type ResultadoIdea =
  | { ok: true; idea: Idea }
  | { ok: false; motivo: "sin-permiso" | "invalido" | "error"; mensaje: string };

/** Columnas de `content_ideas` que lee la plataforma, con el slug de su noticia. */
export const COLUMNAS_IDEA = "id, columna, titulo, gancho, angulo, tono, formato, duracion, dato_texto, dato_fuente, dato_url, confianza, guion, created_at, stories(slug)";

/** Una fila de la base como la idea que dibuja el tablero. Sin dato clave, el dato queda vacío. */
export function aIdea(f: Pick<FilaIdea, "id" | "columna" | "titulo" | "gancho" | "angulo" | "tono" | "formato" | "duracion" | "dato_texto" | "dato_fuente" | "dato_url" | "confianza" | "guion" | "created_at"> & { stories: { slug: string } | null }): Idea {
  return {
    id: f.id,
    columna: f.columna,
    titulo: f.titulo,
    gancho: f.gancho ?? "",
    angulo: f.angulo ?? "",
    tono: f.tono ?? "",
    formato: f.formato,
    ...(f.duracion ? { duracion: f.duracion } : {}),
    dato: { texto: f.dato_texto ?? "", fuente: f.dato_fuente ?? "", url: f.dato_url ?? "" },
    confianza: f.confianza ?? 0,
    noticiaId: f.stories?.slug ?? "",
    guion: f.guion,
    creada: f.created_at,
  };
}

const sinPermiso = (mensaje: string) => ({ ok: false as const, motivo: "sin-permiso" as const, mensaje });
const resultadoError = (e: { code?: string; message: string }): ResultadoIdea =>
  e.code === "42501" ? sinPermiso("No puedes cambiar ideas en este radar.") : e.code === "TRV01" ? { ok: false, motivo: "invalido", mensaje: "Esa noticia no entró a este radar." } : { ok: false, motivo: "error", mensaje: e.message };

/**
 * Mueve una idea de columna, con la sesión de la persona. La base deja moverla
 * a una administradora del radar o a un cliente con «Ideas» prendida, y a un
 * cliente no le deja cambiar nada más que la columna.
 */
export async function moverIdeaEnBase(db: Cliente, id: string, columna: ColumnaIdea): Promise<ResultadoIdea> {
  const { data, error } = await db.from("content_ideas").update({ columna }).eq("id", id).select(COLUMNAS_IDEA).maybeSingle();
  if (error) return resultadoError(error);
  return data ? { ok: true, idea: aIdea(data) } : sinPermiso("No puedes mover esa idea.");
}

/**
 * Crea una idea desde una noticia del radar con `convertir_en_idea` (D3): la
 * base arma la idea con el titular y el primer dato clave de la noticia, con
 * su fuente. El navegador solo dice qué noticia.
 */
export async function convertirEnIdeaEnBase(db: Cliente, radarId: string, notaId: string): Promise<ResultadoIdea> {
  const nota = await db.from("stories").select("id").eq("slug", notaId).maybeSingle();
  if (nota.error) return resultadoError(nota.error);
  if (!nota.data) return { ok: false, motivo: "invalido", mensaje: "Esa noticia no entró a este radar." };
  const creada = await db.rpc("convertir_en_idea", { p_radar: radarId, p_story: nota.data.id });
  if (creada.error) return resultadoError(creada.error);
  const { data, error } = await db.from("content_ideas").select(COLUMNAS_IDEA).eq("id", (creada.data as FilaIdea).id).single();
  return error ? resultadoError(error) : { ok: true, idea: aIdea(data) };
}
