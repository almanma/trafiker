import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/db/database.types";

/**
 * Cliente de Supabase para componentes del navegador. Usa la llave pública:
 * la base solo le deja ver lo que las reglas (RLS) permiten a la cuenta con sesión.
 */
export function clienteNavegador() {
  return createBrowserClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
