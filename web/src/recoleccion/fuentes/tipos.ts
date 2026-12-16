/** Lo que devuelve cualquier lector de fuentes, antes de guardarse en `articles`. */
export interface NotaLeida {
  url: string;
  titular: string;
  /** Texto del medio, sin HTML y con 500 caracteres como máximo. `null` si el medio no trae extracto. */
  extracto: string | null;
  publicado: Date;
}

export type TipoFuente = "rss" | "google_news" | "gdelt";

/** Un medio del catálogo común, con lo necesario para leerlo. */
export interface MedioALeer {
  id: string;
  slug: string;
  nombre: string;
  fuente_tipo: TipoFuente;
  /** El feed (RSS), la búsqueda (Google News) o la consulta (GDELT). */
  feed: string;
}

/** Descarga una dirección y devuelve el texto. En las pruebas se reemplaza por archivos de ejemplo. */
export type Descargar = (url: string) => Promise<string>;
