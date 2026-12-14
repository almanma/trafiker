import "server-only";
import { connection } from "next/server";
import { fuenteDatos } from "@/lib/entorno";
import { clienteServidor } from "@/lib/supabase/servidor";
import { repositorioMocks } from "./mocks";
import { crearRepositorioSupabase } from "./supabase";
import type { Repositorio } from "./tipos";

export type { Ascenso, ClienteAgencia, DatosHoy, DatosMatriz, DatosTendencias, DatosVerificacion, Entrada, IndiceNotas, MedioIdentidad, NotaIndice, NotaHoy, NotasDelRadar, OpcionesLectura, Repositorio, RolLectura, Semanas } from "./tipos";

/**
 * El repositorio que toca según `DATA_SOURCE`. Con Supabase, consulta como la
 * cuenta con sesión: la base solo devuelve lo que sus reglas le permiten ver.
 */
export async function repositorio(): Promise<Repositorio> {
  if (fuenteDatos() === "mocks") return repositorioMocks;
  /* Datos de una cuenta: solo al responder un pedido real, nunca en el prerender. */
  await connection();
  return crearRepositorioSupabase(await clienteServidor());
}
