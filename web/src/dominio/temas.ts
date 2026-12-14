import { normalizar } from "./criterio";

/**
 * Llave corta de un tema: su nombre sin tildes ni mayúsculas, con guiones
 * («Servicios públicos» → «servicios-publicos»). Es el `slug` del catálogo
 * `topics` de la base.
 */
export const slugTema = (nombre: string) => normalizar(nombre).replace(/ /g, "-").slice(0, 60);
