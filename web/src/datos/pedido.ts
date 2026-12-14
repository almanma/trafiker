import "server-only";
import { cookies } from "next/headers";
import { obtenerCuenta } from "@/lib/cuenta";
import { fuenteDatos } from "@/lib/entorno";
import { COOKIE_RADAR } from "@/lib/radarActivo";
import { repositorio } from ".";
import type { OpcionesLectura, Repositorio } from "./tipos";

/**
 * Lo que necesita una página para pedir sus datos: el repositorio, quién pide
 * (el rol sale de la sesión, nunca del navegador) y qué radar leer. Con la base,
 * el radar activo de la cookie; si ya no es de la cuenta, el primero que puede ver.
 * Se resuelve antes de leer: una pantalla apagada responde null y no se prueba con otro radar.
 */
export async function pedidoDePantalla(): Promise<{ repo: Repositorio; opciones: OpcionesLectura }> {
  const repo = await repositorio();
  const cuenta = await obtenerCuenta();
  const rol = cuenta?.rol;
  if (fuenteDatos() !== "supabase") return { repo, opciones: { rol } };
  const radarId = (await repo.radarVigente((await cookies()).get(COOKIE_RADAR)?.value)) ?? undefined;
  return { repo, opciones: { radarId, rol } };
}
