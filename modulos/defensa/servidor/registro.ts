// ESQUELETO. Única puerta a security_events y security_blocks (con la llave del servidor).
import type { TipoEvento } from "./tipos";

/** Suma uno y devuelve el total de la ventana, en un solo paso (S3). */
export async function sumar(_tipo: TipoEvento, _huella: string, _userId?: string): Promise<number> {
  throw new Error("Esqueleto: sin implementar");
}

export async function frenar(_tipo: TipoEvento, _huella: string, _segundos: number): Promise<void> {
  throw new Error("Esqueleto: sin implementar");
}

/** Hasta cuándo está frenado, o null. */
export async function frenadoHasta(_tipo: TipoEvento, _huella: string): Promise<Date | null> {
  throw new Error("Esqueleto: sin implementar");
}
