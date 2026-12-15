/**
 * Reglas de la pantalla Hoy que también usa el servidor (para no enviar lo que
 * un bloque apagado no muestra).
 */

export const MAX_CLAVE = 6;
export const MAX_POR_TEMA = 2;

/**
 * Hechos clave: las primeras notas en el orden del criterio, hasta MAX_CLAVE y
 * con un máximo de MAX_POR_TEMA por tema. El resto va a «Otros hechos», en ese
 * mismo orden.
 */
export function hechosClave<T extends { tema: string }>(ordenadas: T[]) {
  const porTema = new Map<string, number>();
  const clave: T[] = [];
  for (const n of ordenadas) {
    if (clave.length >= MAX_CLAVE) break;
    const usados = porTema.get(n.tema) ?? 0;
    if (usados >= MAX_POR_TEMA) continue;
    porTema.set(n.tema, usados + 1);
    clave.push(n);
  }
  const resto = ordenadas.filter((n) => !clave.includes(n));
  return { clave, resto };
}

/**
 * Orden fijo de los artículos de una nota: primero el que se publicó antes
 * (`momento`, comparable como texto); empate, por medio y por enlace. Lo usan
 * las dos fuentes para que la tarjeta y el detalle muestren los medios en el
 * mismo orden: la base no guarda un orden propio.
 */
export function ordenarArticulos<T extends { medioId: string; url: string }>(articulos: T[], momento: (a: T) => string): T[] {
  return articulos
    .map((a) => ({ a, m: momento(a) }))
    .sort((x, y) => x.m.localeCompare(y.m) || x.a.medioId.localeCompare(y.a.medioId) || x.a.url.localeCompare(y.a.url))
    .map((x) => x.a);
}
