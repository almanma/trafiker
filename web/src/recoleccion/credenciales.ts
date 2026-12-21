/**
 * D12. Antes de clasificar, revisa que la IA esté conectada. Hace una consulta gratuita (la lista de modelos):
 * no gasta tokens. Este archivo no lee ni muestra ninguna clave: el SDK las busca solo.
 */
import Anthropic, { APIConnectionError, AuthenticationError, CredentialsError, PermissionDeniedError } from "@anthropic-ai/sdk";

export type EstadoIA = { conectada: true } | { conectada: false; motivo: string };

/** Los pasos para conectar la IA, para el resumen de la corrida. */
export const COMO_CONECTAR = [
  "Para conectar la IA, elige una de estas dos formas y vuelve a correr `npm run recolectar`:",
  "  1. Inicia sesión en la consola de Anthropic con `ant auth login` (es una cuenta distinta de claude.ai y no hace falta crear una clave).",
  "  2. O crea una clave en la consola de Anthropic y ponla en `web/.env.local` como ANTHROPIC_API_KEY=… (nunca la pegues en el chat).",
  "Si Claude Code te avisa que su propio inicio de sesión (/login) está por vencer, haz /login antes de seguir.",
].join("\n");

export interface ClienteModelos {
  models: { list: (params: { limit: number }) => PromiseLike<unknown> };
}

export async function revisarIA(cliente: ClienteModelos = new Anthropic()): Promise<EstadoIA> {
  try {
    await cliente.models.list({ limit: 1 });
    return { conectada: true };
  } catch (e) {
    if (e instanceof CredentialsError) return { conectada: false, motivo: "falta conectar la IA: no hay clave ni sesión de Anthropic en este computador" };
    if (e instanceof AuthenticationError || e instanceof PermissionDeniedError) return { conectada: false, motivo: "la clave o la sesión de Anthropic no es válida o venció" };
    if (e instanceof APIConnectionError) return { conectada: false, motivo: "no hay conexión con la IA de Anthropic" };
    return { conectada: false, motivo: `no se pudo revisar la conexión con la IA: ${e instanceof Error ? e.message : String(e)}` };
  }
}
