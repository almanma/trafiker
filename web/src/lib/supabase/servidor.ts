import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/db/database.types";
import { supabasePublico } from "@/lib/entorno";

/**
 * Cliente de Supabase para el servidor (páginas, acciones y rutas). Lee la
 * sesión de las cookies y consulta como esa cuenta: valen las reglas (RLS).
 */
export async function clienteServidor() {
  const { url, anon } = supabasePublico();
  const almacen = await cookies();
  return createServerClient<Database>(url, anon, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          /* Desde un Server Component no se pueden escribir cookies; el proxy renueva la sesión. */
        }
      },
    },
  });
}
