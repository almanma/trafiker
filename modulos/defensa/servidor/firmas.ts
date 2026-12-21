// ESQUELETO. Ante la duda, rechaza (S6).

/**
 * Revisa la firma HMAC-SHA256 de un webhook sobre el cuerpo SIN procesar, con comparación de tiempo
 * constante (para que el tiempo de respuesta no dé pistas). Sin firma o sin secreto: false.
 */
export function firmaValida(_cuerpo: string, _firma: string | null, _secreto: string | undefined): boolean {
  throw new Error("Esqueleto: sin implementar");
}
