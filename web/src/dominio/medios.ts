import type { MedioIdentidad } from "@/datos/tipos";
import type { Linea } from "@/mocks/tipos";

/** Las líneas editoriales, en el orden en que se muestran. */
export const lineas: { id: Linea; nombre: string }[] = [
  { id: "izquierda", nombre: "Izquierda" },
  { id: "centro", nombre: "Centro" },
  { id: "derecha", nombre: "Derecha" },
  { id: "a-validar", nombre: "A validar" },
];

export const nombreLinea: Record<Linea, string> = {
  izquierda: "Izquierda",
  centro: "Centro",
  derecha: "Derecha",
  "a-validar": "A validar",
};

/** Los medios de una lista, agrupados por línea editorial. */
export function mediosPorLinea<T extends { linea: Linea }>(lista: T[]) {
  return lineas.map((l) => ({ ...l, medios: lista.filter((m) => m.linea === l.id) }));
}

/**
 * Un medio que no está en la lista (por ejemplo, uno nuevo en la base): se
 * muestra su código tal cual y la línea «a validar», nunca un espacio vacío.
 */
export function medioDesconocido(id: string): MedioIdentidad {
  return { id, nombre: id, inicial: id.slice(0, 2).toUpperCase(), tipo: "RSS", region: "", alcance: "nacional", linea: "a-validar", lineaEjemplo: false };
}

/** Los medios por nombre, en orden alfabético del español: el mismo orden con las dos fuentes. */
export function ordenarMedios<T extends { nombre: string }>(lista: T[]): T[] {
  return [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
}

/** Buscador por código sobre una lista de medios. */
export function buscadorDeMedios(lista: MedioIdentidad[]): (id: string) => MedioIdentidad {
  const porId = new Map(lista.map((m) => [m.id, m]));
  return (id) => porId.get(id) ?? medioDesconocido(id);
}
