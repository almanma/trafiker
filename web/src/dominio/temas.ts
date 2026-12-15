import type { Tendencia } from "@/mocks/tipos";
import { normalizar } from "./criterio";

/**
 * Llave corta de un tema: su nombre sin tildes ni mayúsculas, con guiones
 * («Servicios públicos» → «servicios-publicos»). Es el `slug` del catálogo
 * `topics` de la base.
 */
export const slugTema = (nombre: string) => normalizar(nombre).replace(/ /g, "-").slice(0, 60);

/**
 * Cambio del último día frente al anterior, en %, y su lectura. Umbral: ±10 %.
 * Lo usan las dos fuentes: en los mocks el delta estaba escrito a mano.
 */
export function resumirSerie(dias: number[]): { delta: number; tendencia: Tendencia } {
  const hoy = dias.at(-1) ?? 0;
  const ayer = dias.at(-2) ?? 0;
  const delta = ayer > 0 ? Math.round(((hoy - ayer) / ayer) * 100) : hoy > 0 ? 100 : 0;
  return { delta, tendencia: delta >= 10 ? "sube" : delta <= -10 ? "baja" : "estable" };
}
