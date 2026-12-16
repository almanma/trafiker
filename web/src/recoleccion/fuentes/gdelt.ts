import { limpiarTexto, notasValidas } from "./comun";
import type { NotaLeida } from "./tipos";

export const ESPERA_GDELT_MS = 5_000;

/** La API de documentos de GDELT: notas de las últimas 24 horas para la consulta del medio. */
export function urlGdelt(consulta: string): string {
  return `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(consulta)}&mode=artlist&format=json&timespan=1d&maxrecords=75&sort=datedesc`;
}

/** `20261216T153000Z` → fecha. */
function fechaGdelt(valor: unknown): Date | undefined {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(String(valor ?? ""));
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : undefined;
}

/** Notas de una respuesta de GDELT. GDELT no trae extracto. */
export function notasDeGdelt(texto: string): NotaLeida[] {
  let datos: { articles?: Array<Record<string, unknown>> };
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new Error(`GDELT no respondió JSON: ${texto.trim().slice(0, 120)}`);
  }
  return notasValidas(
    (datos.articles ?? []).map((a) => ({ url: String(a.url ?? ""), titular: limpiarTexto(a.title), extracto: null, publicado: fechaGdelt(a.seendate) })),
  );
}

export interface Reloj {
  ahora: () => number;
  dormir: (ms: number) => Promise<void>;
}
export const relojReal: Reloj = { ahora: () => Date.now(), dormir: (ms) => new Promise((r) => setTimeout(r, ms)) };

/**
 * Las peticiones a GDELT van de a una, con al menos 5 s entre el final de una y el inicio de la siguiente
 * (más estricto que contar desde el inicio).
 */
export class ColaGdelt {
  private ultimoFin = Number.NEGATIVE_INFINITY;
  private cadena: Promise<unknown> = Promise.resolve();
  constructor(private reloj: Reloj = relojReal, private esperaMs = ESPERA_GDELT_MS) {}

  ejecutar<T>(tarea: () => Promise<T>): Promise<T> {
    const turno = this.cadena.then(async () => {
      const falta = this.ultimoFin + this.esperaMs - this.reloj.ahora();
      if (falta > 0) await this.reloj.dormir(falta);
      try {
        return await tarea();
      } finally {
        this.ultimoFin = this.reloj.ahora();
      }
    });
    this.cadena = turno.catch(() => undefined);
    return turno;
  }
}
