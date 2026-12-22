/**
 * Un lector sin red, para revisar el comando completo sin traer noticias reales (`RECOLECTAR_FUENTES=prueba`).
 * Cada medio devuelve dos notas inventadas, con enlaces en `prueba-recolectar.example`:
 * una que comparten todos los medios (el mismo suceso) y una propia.
 */
import type { Lector } from "./index";

export const DOMINIO_PRUEBA = "https://prueba-recolectar.example/";

export function crearLectorDePrueba(): Lector {
  return {
    async leer(medio) {
      const ahora = Date.now();
      return [
        {
          url: `${DOMINIO_PRUEBA}${medio.slug}/regla-fiscal`,
          titular: "El Ministerio de Hacienda presenta la regla fiscal de prueba",
          extracto: `Nota inventada para revisar la recolección (${medio.nombre}).`,
          publicado: new Date(ahora - 2 * 60 * 60 * 1000),
        },
        {
          url: `${DOMINIO_PRUEBA}${medio.slug}/propia`,
          titular: `${medio.nombre}: nota de prueba propia`,
          extracto: null,
          publicado: new Date(ahora - 60 * 60 * 1000),
        },
      ];
    },
  };
}
