import type { Radar } from "./Estado";
import { vistaInicial } from "./catalogo";

/** Radar sin datos: el respaldo con DATA_SOURCE=supabase cuando la cuenta todavía no tiene radares. */
export const radarVacio: Radar = {
  id: "",
  nombre: "Sin radar",
  otrosNombres: [],
  creado: "",
  territorio: "",
  territorioIds: [],
  objetivo: "",
  tamano: "",
  roles: "",
  temas: [],
  actores: [],
  relaciones: {},
  lecturas: [],
  mediosPropios: [],
  claves: [],
  tono: "",
  postura: "",
  briefs: "",
  vista: vistaInicial(),
};
