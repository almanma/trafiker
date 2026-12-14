"use server";

import { redirect } from "next/navigation";
import { fuenteDatos } from "@/lib/entorno";
import { clienteServidor } from "@/lib/supabase/servidor";

export interface EstadoAcceso {
  error?: string;
}

/** Un solo mensaje para correo o contraseña: no dice cuál de los dos falló. */
const ERROR_ACCESO = "Correo o contraseña incorrectos";

export async function entrar(_previo: EstadoAcceso, formulario: FormData): Promise<EstadoAcceso> {
  /* Con mocks el acceso es de muestra: cualquier dato sigue al paso de verificación. */
  if (fuenteDatos() === "mocks") redirect("/login/2fa");

  const correo = String(formulario.get("correo") ?? "").trim();
  const clave = String(formulario.get("clave") ?? "");
  if (!correo || !clave) return { error: ERROR_ACCESO };

  const db = await clienteServidor();
  const { error } = await db.auth.signInWithPassword({ email: correo, password: clave });
  if (error) return { error: ERROR_ACCESO };
  redirect("/hoy");
}

/**
 * Cierra la sesión. No redirige: el navegador hace una carga completa de /login
 * (BotonSalir) para que no quede ninguna pantalla con datos en su memoria.
 */
export async function salir() {
  if (fuenteDatos() === "supabase") await (await clienteServidor()).auth.signOut();
}
