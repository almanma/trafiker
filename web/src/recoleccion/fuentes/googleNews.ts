import { notasValidas, recortarExtracto } from "./comun";
import { leerItems } from "./rss";
import type { NotaLeida } from "./tipos";

/** La búsqueda de Google News en español de Colombia. `busqueda` es el `feed` del medio, p. ej. `site:semana.com when:1d`. */
export function urlGoogleNews(busqueda: string): string {
  return `https://news.google.com/rss/search?q=${encodeURIComponent(busqueda)}&hl=es-419&gl=CO&ceid=CO:es-419`;
}

const sinTildes = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Quita el « - Nombre del medio» que Google News agrega al final del titular. */
export function quitarMedio(titular: string, medio: string | undefined): string {
  if (!medio) return titular;
  const i = titular.lastIndexOf(" - ");
  if (i <= 0) return titular;
  return sinTildes(titular.slice(i + 3).trim()) === sinTildes(medio.trim()) ? titular.slice(0, i).trim() : titular;
}

/**
 * Notas de una búsqueda de Google News. El enlace es el de Google News, que lleva a la nota del medio:
 * el feed no trae la dirección original. La descripción de Google News solo repite el titular,
 * así que en ese caso la nota queda sin extracto.
 */
export function notasDeGoogleNews(xml: string, nombreMedio: string): NotaLeida[] {
  return notasValidas(
    leerItems(xml).map((i) => {
      const medio = i.fuente ?? nombreMedio;
      const titular = quitarMedio(quitarMedio(i.titular, medio), nombreMedio);
      const descripcion = i.descripcion.replace(new RegExp(`\\s*${medio.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`), "").trim();
      const repiteTitular = !descripcion || sinTildes(descripcion) === sinTildes(titular) || sinTildes(descripcion) === sinTildes(i.titular);
      return { url: i.url, titular, extracto: repiteTitular ? null : recortarExtracto(descripcion), publicado: i.publicado };
    }),
  );
}
