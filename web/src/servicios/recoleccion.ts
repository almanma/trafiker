/**
 * Recolección real: lee cada medio activo del catálogo común una sola vez, guarda las notas nuevas
 * en `articles` y deja una fila por medio en `ingestion_runs`.
 * Necesita el cliente de administrador (service role): corre en el computador del equipo, nunca en el navegador.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/database.types";
import type { Lector, MedioALeer, NotaLeida } from "@/recoleccion/fuentes";

type Db = SupabaseClient<Database>;

export interface LecturaDeMedio {
  medio: string;
  nombre: string;
  notasLeidas: number;
  notasNuevas: number;
  error?: string;
}

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/** Los medios activos del catálogo común, cada uno una sola vez. */
export async function mediosActivos(db: Db): Promise<MedioALeer[]> {
  const { data, error } = await db.from("media").select("id, slug, nombre, fuente_tipo, feed").eq("activo", true).not("feed", "is", null).order("slug");
  if (error) throw new Error(`No se pudieron leer los medios: ${error.message}`);
  return (data ?? []).filter((m) => m.feed!.trim()).map((m) => ({ ...m, feed: m.feed! }));
}

/**
 * Guarda las notas de un medio. La base limpia el enlace (sin `utm_…`) y calcula su huella:
 * una nota que ya existe no se repite y cuenta como leída, no como nueva.
 */
export async function guardarNotas(db: Db, medioId: string, lecturaId: string, notas: NotaLeida[]): Promise<number> {
  if (notas.length === 0) return 0;
  const { data, error } = await db
    .from("articles")
    .upsert(
      notas.map((n) => ({
        media_id: medioId,
        url: n.url,
        url_hash: "", // la calcula la base
        titular: n.titular.slice(0, 500),
        extracto: n.extracto,
        publicado_at: n.publicado.toISOString(),
        canal: "prensa" as const,
        ingestion_run_id: lecturaId,
      })),
      { onConflict: "url_hash", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw new Error(`No se pudieron guardar las notas: ${error.message}`);
  return data?.length ?? 0;
}

/** Lee un medio y deja su fila en `ingestion_runs`. Un error se registra y no se lanza. */
async function leerUnMedio(db: Db, lector: Lector, medio: MedioALeer): Promise<LecturaDeMedio> {
  const { data: lectura, error } = await db.from("ingestion_runs").insert({ media_id: medio.id, estado: "corriendo" }).select("id").single();
  if (error || !lectura) throw new Error(`No se pudo registrar la lectura de ${medio.nombre}: ${error?.message}`);
  const resultado: LecturaDeMedio = { medio: medio.slug, nombre: medio.nombre, notasLeidas: 0, notasNuevas: 0 };
  try {
    const notas = await lector.leer(medio);
    resultado.notasLeidas = notas.length;
    resultado.notasNuevas = await guardarNotas(db, medio.id, lectura.id, notas);
  } catch (e) {
    resultado.error = mensaje(e);
  }
  const { error: errorFin } = await db
    .from("ingestion_runs")
    .update({
      fin: new Date().toISOString(),
      estado: resultado.error ? "error" : "ok",
      notas_leidas: resultado.notasLeidas,
      notas_nuevas: resultado.notasNuevas,
      error: resultado.error ?? null,
    })
    .eq("id", lectura.id);
  if (errorFin) throw new Error(`No se pudo cerrar la lectura de ${medio.nombre}: ${errorFin.message}`);
  return resultado;
}

/**
 * Lee todos los medios activos. Van a la vez, salvo los de GDELT, que hacen fila en su cola.
 * Un medio que falla queda «con error» y no frena a los demás.
 */
export async function recolectarNotas(db: Db, lector: Lector, medios?: MedioALeer[]): Promise<LecturaDeMedio[]> {
  const lista = medios ?? (await mediosActivos(db));
  return Promise.all(lista.map((m) => leerUnMedio(db, lector, m)));
}
