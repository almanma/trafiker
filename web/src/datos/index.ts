import "server-only";
import { fuenteDatos } from "@/lib/entorno";
import { clienteServidor } from "@/lib/supabase/servidor";
import { repositorioMocks } from "./mocks";
import { crearRepositorioSupabase } from "./supabase";
import type { Repositorio } from "./tipos";

export type { DatosHoy, Entrada, NotaHoy, Repositorio } from "./tipos";

/**
 * El repositorio que toca según `DATA_SOURCE`. Con Supabase, consulta como la
 * cuenta con sesión: la base solo devuelve lo que sus reglas le permiten ver.
 */
export async function repositorio(): Promise<Repositorio> {
  if (fuenteDatos() === "mocks") return repositorioMocks;
  return crearRepositorioSupabase(await clienteServidor());
}
