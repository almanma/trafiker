import { descargarDeInternet } from "./comun";
import { ColaGdelt, notasDeGdelt, urlGdelt } from "./gdelt";
import { notasDeGoogleNews, urlGoogleNews } from "./googleNews";
import { notasDeRss } from "./rss";
import type { Descargar, MedioALeer, NotaLeida } from "./tipos";

export type { Descargar, MedioALeer, NotaLeida, TipoFuente } from "./tipos";
export { ColaGdelt } from "./gdelt";

export interface Lector {
  leer: (medio: MedioALeer) => Promise<NotaLeida[]>;
}

/** Lee cada medio según su tipo de fuente. Nunca hace scraping ni lee el texto completo de las notas. */
export function crearLector({ descargar = descargarDeInternet, colaGdelt = new ColaGdelt() }: { descargar?: Descargar; colaGdelt?: ColaGdelt } = {}): Lector {
  return {
    async leer(medio) {
      switch (medio.fuente_tipo) {
        case "rss":
          return notasDeRss(await descargar(medio.feed));
        case "google_news":
          return notasDeGoogleNews(await descargar(urlGoogleNews(medio.feed)), medio.nombre);
        case "gdelt":
          return notasDeGdelt(await colaGdelt.ejecutar(() => descargar(urlGdelt(medio.feed))));
      }
    },
  };
}
