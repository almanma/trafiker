import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { fuenteDatos } from "@/lib/entorno";
import { clienteServidor } from "@/lib/supabase/servidor";

export type Rol = "admin" | "cliente";
export interface Cuenta {
  correo: string;
  rol: Rol;
}

/**
 * La cuenta con sesión y su rol, leídos en el servidor. Con DATA_SOURCE=mocks
 * no hay cuentas: devuelve null y el modo sigue siendo el del botón.
 * El rol sale de la base (memberships), nunca del navegador.
 */
export const obtenerCuenta = cache(async (): Promise<Cuenta | null> => {
  if (fuenteDatos() === "mocks") return null;
  /* Solo al responder un pedido real: la sesión no se prerenderiza (cacheComponents). */
  await connection();
  const db = await clienteServidor();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.from("memberships").select("rol").eq("user_id", user.id);
  return { correo: user.email ?? "", rol: data?.some((m) => m.rol === "admin") ? "admin" : "cliente" };
});
