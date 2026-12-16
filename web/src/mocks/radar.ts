import type { Radar } from "@/components/shell/Estado";
import { vistaDeEjemplo } from "@/components/shell/catalogo";
import { brief } from "./noticias";

/** Radar de muestra del prototipo. También lo usa el generador del seed (web/scripts/generar-seed.ts). */
export const radarEjemplo: Radar = {
  id: "ejemplo",
  nombre: "Radar de ejemplo · Bogotá",
  protagonista: "Andrea (ejemplo)",
  /* Para que el nivel «Directa» se vea en la demo: las notas de ejemplo dicen «Andrea». */
  otrosNombres: ["Andrea"],
  creado: "2026-11-24",
  territorio: "Bogotá D. C.",
  territorioIds: ["bogota"],
  objetivo: "Campaña electoral",
  tamano: "Local: Bogotá, toda la ciudad",
  roles: "Asesor político",
  temas: ["Seguridad", "Movilidad", "Salud"],
  /* Actores que sí aparecen en las noticias de ejemplo, para que el mapa tenga datos. */
  actores: ["Concejo de Bogotá", "Ministerio de Hacienda", "Gobernación del Cauca", "Ministerio de Salud", "Registraduría Nacional", "Banco de la República"],
  relaciones: { "Concejo de Bogotá": "entidad" },
  lecturas: ["el-tiempo:prensa", "la-silla-vacia:prensa", "noticias-uno:youtube"],
  mediosPropios: [],
  claves: ["seguridad", "Bogotá", "comercio"],
  tono: "Firme",
  postura: "Gestión con resultados medibles; tono firme y sin ataques personales.",
  briefs: "Brief mañana",
  vista: vistaDeEjemplo(brief.cliente),
  ejemplo: true,
};
