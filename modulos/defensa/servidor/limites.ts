// ESQUELETO. Cuántos pedidos se aceptan (S10). SIN MEDIR: se ajustan con la tarea 4.1.
import type { Decision } from "./tipos";

export interface Limite {
  porCada: "origen" | "cuenta" | "servicio" | "todos";
  maximo: number;
  ventanaSegundos: number;
  /** vercel = se frena antes de llegar a la app; base = se cuenta en security_events. */
  donde: "vercel" | "base";
}

/** Los fallos de /login se cuentan aparte, en reglas.ts (login_fallido). */
export const LIMITES = {
  pantallas: { porCada: "origen", maximo: 120, ventanaSegundos: 60, donde: "vercel" },
  leer: { porCada: "cuenta", maximo: 60, ventanaSegundos: 60, donde: "base" },
  guardar: { porCada: "cuenta", maximo: 30, ventanaSegundos: 60, donde: "base" },
  recalcular: { porCada: "cuenta", maximo: 5, ventanaSegundos: 60, donde: "base" },
  subirLogo: { porCada: "cuenta", maximo: 10, ventanaSegundos: 3600, donde: "base" },
  webhook: { porCada: "servicio", maximo: 300, ventanaSegundos: 60, donde: "vercel" },
  /** Solo alerta: no frena a todos por culpa de uno. */
  total: { porCada: "todos", maximo: 600, ventanaSegundos: 60, donde: "vercel" },
} as const satisfies Record<string, Limite>;

export type TipoPedido = keyof typeof LIMITES;

/** Suma un pedido y dice si pasa. Al negar, quien llama responde 429 con «esperarSegundos». */
export async function contarPedido(_tipo: TipoPedido, _huella: string): Promise<Decision> {
  throw new Error("Esqueleto: sin implementar");
}
