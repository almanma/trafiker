import { z } from "zod";

/**
 * De dónde lee la app: los mocks de siempre o la base de Supabase.
 * `mocks` es el valor por defecto (y el de Vercel mientras no haya base remota).
 */
export type FuenteDatos = "mocks" | "supabase";

export function fuenteDatos(): FuenteDatos {
  const valor = process.env.DATA_SOURCE?.trim() || "mocks";
  const r = z.enum(["mocks", "supabase"]).safeParse(valor);
  if (!r.success) throw new Error(`DATA_SOURCE debe ser «mocks» o «supabase», no «${valor}».`);
  return r.data;
}

/** Dirección y llave pública de Supabase. Las dos pueden llegar al navegador. */
export function supabasePublico() {
  const r = z
    .object({ url: z.url(), anon: z.string().min(20) })
    .safeParse({ url: process.env.NEXT_PUBLIC_SUPABASE_URL, anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY });
  if (!r.success) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en web/.env.local (ver CONTRIBUTING.md).");
  return r.data;
}
