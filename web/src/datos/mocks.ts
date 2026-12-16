import type { NotaComun } from "@/dominio/criterio";
import { ordenarArticulos } from "@/dominio/hoy";
import { ordenarMedios } from "@/dominio/medios";
import { resumirSerie } from "@/dominio/temas";
import { medios as mediosEjemplo } from "@/mocks/medios";
import { brief, notasDeHoy } from "@/mocks/noticias";
import { radarEjemplo } from "@/mocks/radar";
import { notasSemana, semanas } from "@/mocks/semana";
import { dias30, dias7, enAscenso, horas24, interesTrends, temas as temasEjemplo } from "@/mocks/tendencias";
import type { Medio } from "@/mocks/tipos";
import { verificaciones } from "@/mocks/verificaciones";
import { ordenarSemana, QUIEN_MARCA_EJEMPLO } from "@/dominio/calibracion";
import type { Administradora, MedioIdentidad, NotaHoy, NotasDelRadar, Repositorio } from "./tipos";

/**
 * Los mocks solo traen la hora. La edición de la mañana cubre desde el mediodía
 * anterior: en las notas de Hoy, una hora desde las 12:00 es del día antes (la
 * misma regla con la que `generar-seed` fecha los artículos en la base). Las
 * notas de días anteriores son de un solo día.
 */
const idsHoy = new Set(notasDeHoy.map((n) => n.id));
const momentoEnLaEdicion = (a: { hora: string }) => (a.hora >= "12:00" ? "0 " : "1 ") + a.hora;
function conArticulosOrdenados<T extends NotaComun>(n: T): T {
  return { ...n, articulos: ordenarArticulos([...n.articulos], idsHoy.has(n.id) ? momentoEnLaEdicion : (a) => a.hora) };
}

const notasDelDia: NotaHoy[] = notasDeHoy.map(conArticulosOrdenados);
const delDia: NotasDelRadar = { fecha: brief.fecha, notas: notasDelDia, entradas: null, esEjemplo: true };

/* Lo mismo que hace la base: medios por nombre y el cambio de cada tema calculado de su serie. */
const medios = ordenarMedios(mediosEjemplo);
const temas = temasEjemplo.map((t) => ({ ...t, ...resumirSerie(t.d30) }));

const identidad = ({ id, nombre, inicial, tipo, region, alcance, linea, lineaEjemplo }: Medio): MedioIdentidad => ({ id, nombre, inicial, tipo, region, alcance, linea, lineaEjemplo });

/**
 * Los datos de ejemplo de siempre. Es la fuente por defecto (`DATA_SOURCE=mocks`).
 * El servidor no conoce los radares de mocks (viven en el navegador): devuelve
 * todas las notas y cada pantalla aplica el criterio del radar activo.
 */
export const repositorioMocks: Repositorio = {
  async radarVigente() {
    return null;
  },
  async hoy() {
    return { brief, notas: notasDelDia, entradas: null, medios, verificaciones, temas, esEjemplo: true };
  },
  async matriz() {
    return delDia;
  },
  async verificaciones() {
    return { ...delDia, verificaciones };
  },
  async tendencias() {
    return {
      etiquetas: { h24: horas24, d7: dias7, d30: dias30 },
      temas,
      trends: interesTrends,
      enAscenso,
      mapa: delDia,
      semana: { fecha: brief.fecha, notas: notasSemana.map(conArticulosOrdenados), entradas: null, esEjemplo: true, semanas },
      esEjemplo: true,
    };
  },
  async indice() {
    return { listo: false, notas: notasDelDia };
  },
  async noticia(id) {
    return notasDelDia.find((n) => n.id === id) ?? null;
  },
  async radares() {
    return [radarEjemplo];
  },
  async clientes() {
    return [];
  },
  async medios() {
    return medios.map(identidad);
  },
  async estadoMedios() {
    return medios;
  },
  /* Con mocks las marcas viven en el navegador (`marcas: null`) y «administración» es la responsable. */
  async calibracion() {
    return { radarId: null, notas: ordenarSemana(notasSemana.map(conArticulosOrdenados)), marcas: null, responsable: administracion, puedoMarcar: true, esEjemplo: true };
  },
  async administradoras() {
    return [administracion];
  },
  /* Con mocks las ideas viven en la memoria de la página (`ideas: null`). */
  async ideas() {
    return { radarId: null, ideas: null, esEjemplo: true };
  },
};

const administracion: Administradora = { id: "administracion", nombre: QUIEN_MARCA_EJEMPLO };
