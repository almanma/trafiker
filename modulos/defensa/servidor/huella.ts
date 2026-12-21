// ESQUELETO. Huellas HMAC con DEFENSA_CLAVE_HUELLA (S5).

/** Huella de la dirección. Solo confía en la cabecera que pone Vercel, no en las que manda el navegador. */
export function huellaDeOrigen(_cabeceras: Headers): string {
  throw new Error("Esqueleto: sin implementar");
}

/** Huella de una cuenta o de un correo (en minúsculas y sin espacios). */
export function huellaDeCuenta(_correoOId: string): string {
  throw new Error("Esqueleto: sin implementar");
}
