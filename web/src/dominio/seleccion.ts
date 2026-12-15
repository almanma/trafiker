import type { Entrada } from "@/datos/tipos";
import { seleccionar, type NotaComun, type NotaEvaluada, type RadarCriterio } from "./criterio";

/**
 * Las notas que muestra una pantalla del radar activo, en el orden del criterio.
 * Hoy, Matriz, Verificación, la paleta, el Mapa de actores y Semana usan esta
 * misma función, para que ninguna se salte el filtro del radar.
 *
 * - Con la base (`entradas`): el servidor ya decidió qué entra, en qué orden y con
 *   qué «Entró por…». Una nota sin entrada no se muestra.
 * - Con mocks (`entradas` null): se aplica el criterio aquí, con el radar activo.
 */
export function notasDelRadar<T extends NotaComun>(notas: T[], entradas: Entrada[] | null, radar: RadarCriterio): NotaEvaluada<T>[] {
  if (!entradas) return seleccionar(notas, radar);
  const porId = new Map(notas.map((n) => [n.id, n]));
  return entradas.flatMap((e) => {
    const nota = porId.get(e.notaId);
    return nota ? [{ nota, evaluacion: { nivel: e.nivel, motivos: e.motivos ?? [], textoUsuario: e.entroPor } }] : [];
  });
}
