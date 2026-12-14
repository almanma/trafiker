"use server";

import { revalidatePath } from "next/cache";
import { obtenerCuenta } from "@/lib/cuenta";
import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteServidor } from "@/lib/supabase/servidor";
import type { Radar } from "@/components/shell/Estado";
import { recalcularRadar } from "./criterio";
import { archivarRadarEnBase, crearClienteEnBase, guardarRadarEnBase } from "./radares";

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

/* ─── Guardar radares (cambio guardar-radares) ─────────────────────────── */

const soloAdmin = { ok: false as const, motivo: "sin-permiso" as const, mensaje: "Solo una administradora de la agencia puede hacer esto." };

/**
 * Guarda el radar completo en la base. `version` es la que se leyó al abrir el
 * radar; si otra persona guardó después, responde `conflicto` y no cambia nada.
 */
export async function guardarRadar(radar: Radar, opciones: { version?: string; clienteId?: string }) {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdmin;
  const r = await guardarRadarEnBase(await clienteServidor(), clienteAdmin(), radar, opciones);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/** Archiva un radar: deja de verse, pero conserva todo, también las marcas de calibración. */
export async function archivarRadar(radarId: string) {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdmin;
  const r = await archivarRadarEnBase(await clienteServidor(), radarId, true);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/** Devuelve un radar archivado a la lista. */
export async function restaurarRadar(radarId: string) {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdmin;
  const r = await archivarRadarEnBase(await clienteServidor(), radarId, false);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/** Crea un cliente nuevo en la agencia de la administradora. */
export async function crearCliente(nombre: string) {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdmin;
  const r = await crearClienteEnBase(await clienteServidor(), nombre);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}
