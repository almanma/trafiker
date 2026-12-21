// ESQUELETO. Topes de lo que escribe una persona (S12). Al aplicar serán esquemas de zod, uno por acción.

export const TOPES = {
  nombreCliente: 120,
  nombreMedio: 120,
  feed: 500,
  region: 100,
  /** Tamaño total de un pedido, antes de leerlo. */
  pedidoBytes: 1_000_000,
} as const;

export type Revisado<T> = { ok: true; datos: T } | { ok: false; mensaje: string };

/** Tipo, largo y formato. El feed, además, pasa por enlacePermitido(). */
export function revisarMedio(_datos: unknown): Revisado<{ nombre: string; tipo: string; feed: string; region: string }> {
  throw new Error("Esqueleto: sin implementar");
}

export function revisarNombreCliente(_datos: unknown): Revisado<string> {
  throw new Error("Esqueleto: sin implementar");
}

/** Lo que ve la persona cuando algo falla por dentro. El detalle va solo a los registros del servidor. */
export function mensajeSeguro(_error: unknown): string {
  throw new Error("Esqueleto: sin implementar");
}
