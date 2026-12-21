/**
 * D7. Precios para estimar el costo de cada corrida, en USD por millón de tokens.
 * Es una estimación: la factura real la da Anthropic.
 * Haiku 5.5 cobra estos precios por peticiones de hasta 100.000 tokens; los lotes quedan muy por debajo.
 * Escribir en la caché cuesta 1,25 veces la entrada y leer de ella, 0,1 veces.
 */
import type { UsoIA } from "./clasificador";

export const PRECIOS: Record<string, { entrada: number; salida: number }> = {
  "claude-haiku-5-5": { entrada: 0.1, salida: 0.5 },
};

export function costoEstimado(modelo: string, uso: UsoIA): number {
  const p = PRECIOS[modelo];
  if (!p) return 0;
  const millon = 1_000_000;
  return (uso.entrada * p.entrada + uso.cacheEscritura * p.entrada * 1.25 + uso.cacheLectura * p.entrada * 0.1 + uso.salida * p.salida) / millon;
}
