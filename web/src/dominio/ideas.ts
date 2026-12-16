import type { Idea } from "@/mocks/tipos";

/**
 * Orden del tablero, igual con mocks y con la base: primero las ideas más
 * nuevas; las que se crearon a la vez (o las de ejemplo, sin fecha), por título.
 */
export function ordenarIdeas<T extends Idea>(ideas: T[]): T[] {
  return [...ideas].sort((a, b) => (b.creada ?? "").localeCompare(a.creada ?? "") || a.titulo.localeCompare(b.titulo, "es"));
}
