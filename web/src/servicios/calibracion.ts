import type { SupabaseClient } from "@supabase/supabase-js";
import type { Marca, ValorMarca } from "@/dominio/calibracion";
import type { Database } from "@/lib/db/database.types";

type Cliente = SupabaseClient<Database>;

export type ResultadoMarca =
  | { ok: true; marca: Marca | null }
  | { ok: false; motivo: "sin-permiso" | "invalido" | "error"; mensaje: string };

const sinPermiso = { ok: false as const, motivo: "sin-permiso" as const, mensaje: "Solo la responsable de calibrar este radar puede marcar." };

/**
 * Guarda, cambia o quita (`valor` null) la marca de una nota en un radar, con
 * la sesión de la persona (escrituras-en-la-base, D2). Hay una sola marca por
 * nota y radar: cambiarla la deja a nombre de quien la cambió. La base rechaza
 * a cualquiera que no sea la responsable; aquí se revisa antes para responder
 * con un motivo claro.
 */
export async function marcarNotaEnBase(db: Cliente, radarId: string, notaId: string, valor: ValorMarca | null): Promise<ResultadoMarca> {
  const { data: yo } = await db.auth.getUser();
  if (!yo.user) return sinPermiso;
  const [fila, nota, perfil] = await Promise.all([
    db.from("radar_calibration").select("responsable_id").eq("radar_id", radarId).maybeSingle(),
    db.from("stories").select("id").eq("slug", notaId).maybeSingle(),
    db.from("profiles").select("nombre").eq("id", yo.user.id).maybeSingle(),
  ]);
  if (fila.error || nota.error) return { ok: false, motivo: "error", mensaje: (fila.error ?? nota.error)!.message };
  if (fila.data?.responsable_id !== yo.user.id) return sinPermiso;
  if (!nota.data) return { ok: false, motivo: "invalido", mensaje: "Esa nota no existe." };

  if (!valor) {
    const { error } = await db.from("calibration_marks").delete().eq("radar_id", radarId).eq("story_id", nota.data.id);
    return error ? resultadoError(error) : { ok: true, marca: null };
  }
  const { data, error } = await db
    .from("calibration_marks")
    .upsert({ radar_id: radarId, story_id: nota.data.id, valor, marked_by: yo.user.id, marked_at: new Date().toISOString() }, { onConflict: "radar_id,story_id" })
    .select("valor, marked_at")
    .single();
  if (error) return resultadoError(error);
  return { ok: true, marca: { marca: data.valor, por: perfil.data?.nombre ?? "Sin nombre", fecha: data.marked_at } };
}

function resultadoError(error: { code?: string; message: string }): ResultadoMarca {
  /* 42501: la base no la deja (por ejemplo, dejó de ser la responsable mientras marcaba). */
  return error.code === "42501" ? sinPermiso : { ok: false, motivo: "error", mensaje: error.message };
}
