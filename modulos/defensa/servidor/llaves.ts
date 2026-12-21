// ESQUELETO. Llaves solo en el servidor. Al aplicar, la primera línea será: import "server-only";

/** Nombres que NUNCA pueden llevar el prefijo NEXT_PUBLIC_, que las manda al navegador. */
export const SOLO_SERVIDOR = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ANTHROPIC_API_KEY",
  "WHATSAPP_TOKEN",
  "WHATSAPP_APP_SECRET",
  "DEFENSA_CLAVE_HUELLA",
] as const;

/** Al arrancar: avisa qué llave obligatoria falta, por su NOMBRE. Nunca escribe un valor. */
export function revisarLlaves(_obligatorias: readonly (typeof SOLO_SERVIDOR)[number][]): void {
  throw new Error("Esqueleto: sin implementar");
}
