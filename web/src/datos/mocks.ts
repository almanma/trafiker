import { medios } from "@/mocks/medios";
import { brief, notasDeHoy } from "@/mocks/noticias";
import { radarEjemplo } from "@/mocks/radar";
import { temas } from "@/mocks/tendencias";
import { verificaciones } from "@/mocks/verificaciones";
import type { Repositorio } from "./tipos";

/** Los datos de ejemplo de siempre. Es la fuente por defecto (`DATA_SOURCE=mocks`). */
export const repositorioMocks: Repositorio = {
  async hoy() {
    return { brief, notas: notasDeHoy, entradas: null, medios, verificaciones, temas, esEjemplo: true };
  },
  async radares() {
    return [radarEjemplo];
  },
  async clientes() {
    return [];
  },
  async medios() {
    return medios;
  },
};
