"use server";

import { revalidatePath } from "next/cache";
import { obtenerCuenta } from "@/lib/cuenta";
import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteServidor } from "@/lib/supabase/servidor";
import { recalcularRadar } from "./criterio";

/**
 * Recalcula qué notas entran a un radar. Se llama después de guardar cualquier
 * cambio del radar (actores, temas, palabras clave, territorio, otros nombres),
 * para que Hoy refleje el radar nuevo.
 *
 * Solo una administradora con acceso a ese radar puede pedirlo; el cálculo y la
 * escritura los hace el servidor con su propia llave.
 */
export async function recalcularCriterio(radarId: string): Promise<{ entradas: number }> {
  const cuenta = await obtenerCuenta();
  if (cuenta?.rol !== "admin") throw new Error("Solo una administradora puede recalcular el criterio.");
  /* Con la sesión de la persona: si las reglas no le dejan ver el radar, no existe para ella. */
  const { data } = await (await clienteServidor()).from("radars").select("id").eq("id", radarId).maybeSingle();
  if (!data) throw new Error("Ese radar no existe.");
  const entradas = await recalcularRadar(clienteAdmin(), radarId);
  revalidatePath("/hoy");
  return { entradas: entradas.length };
}
