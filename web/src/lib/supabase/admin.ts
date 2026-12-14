import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/database.types";
import { supabasePublico } from "@/lib/entorno";

/**
 * Cliente con la service role: se salta las reglas (RLS). Solo para tareas del
 * servidor que no actúan en nombre de una persona (p. ej. recalcular el criterio).
 *
 * `import "server-only"` hace que la compilación falle si un componente del
 * navegador lo importa, así la llave nunca llega al navegador.
 */
export function clienteAdmin() {
  const { url } = supabasePublico();
  const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!llave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY en web/.env.local (ver CONTRIBUTING.md).");
  return createClient<Database>(url, llave, { auth: { persistSession: false, autoRefreshToken: false } });
}
