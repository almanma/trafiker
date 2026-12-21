// ESQUELETO del webhook de WhatsApp (E5). Está FUERA de web/: no se compila ni se publica.
// Al aplicar se mueve a web/src/app/api/whatsapp/route.ts.

/** Meta verifica la dirección una vez: responde hub.challenge si hub.verify_token = WHATSAPP_VERIFY_TOKEN. */
export async function GET(_req: Request): Promise<Response> {
  throw new Error("Esqueleto: sin implementar");
}

/**
 * Avisos de WhatsApp. Antes de nada, revisar la firma X-Hub-Signature-256 con WHATSAPP_APP_SECRET.
 * - statuses: entregado / leido / fallido → actualizar deliveries por mensaje_id.
 * - messages con texto «BAJA» → baja_at del destinatario.
 */
export async function POST(_req: Request): Promise<Response> {
  throw new Error("Esqueleto: sin implementar");
}
