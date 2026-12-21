/**
 * La interfaz de cualquier clasificador de notas (D4). Hoy hay dos: el de Claude Haiku y uno de prueba.
 * Lo que entra es solo lo que D6 permite enviar a la IA: nada de radares ni de clientes.
 */

/** Una nota tal como se le envía a la IA. `id` es temporal: n1, n2… */
export interface NotaParaIA {
  id: string;
  medio: string;
  titular: string;
  extracto: string | null;
  /** Fecha de Colombia, AAAA-MM-DD. */
  fecha: string;
}

/** Un hecho de los últimos 2 días, para que la IA pueda sumarle notas. `id` es temporal: h1, h2… */
export interface HechoParaIA {
  id: string;
  titular: string;
  tema: string | null;
}

export interface EntradaClasificador {
  notas: NotaParaIA[];
  hechos: HechoParaIA[];
  temas: string[];
  territorios: string[];
}

export type Tono = "favor" | "neutral" | "contra";

/** Lo que propone la IA. Todavía no se confía en nada: lo revisa `validarLote()`. */
export interface PropuestaIA {
  /** Un hecho por cada suceso: `ref` es el id de un hecho enviado (h1…) o uno nuevo (nuevo-1…). */
  hechos: Array<{ ref: string; tema: string | null; territorio: string | null; actores: string[]; datos: string[] }>;
  /** Cada nota, a su hecho, con su tono. */
  notas: Array<{ nota: string; hecho: string; tono: Tono | null }>;
}

export interface UsoIA {
  entrada: number;
  salida: number;
  cacheLectura: number;
  cacheEscritura: number;
}

export interface ResultadoClasificador {
  propuesta: PropuestaIA;
  uso: UsoIA;
}

export interface Clasificador {
  /** El modelo que queda en el registro de la corrida. */
  modelo: string;
  clasificar(entrada: EntradaClasificador): Promise<ResultadoClasificador>;
}

/** Un fallo de la IA: rechazo, respuesta cortada o ilegible. Lleva el uso si la IA alcanzó a responder. */
export class ErrorDeIA extends Error {
  constructor(
    message: string,
    public uso?: UsoIA,
  ) {
    super(message);
    this.name = "ErrorDeIA";
  }
}

export const usoVacio = (): UsoIA => ({ entrada: 0, salida: 0, cacheLectura: 0, cacheEscritura: 0 });
export const sumarUso = (a: UsoIA, b: UsoIA): UsoIA => ({
  entrada: a.entrada + b.entrada,
  salida: a.salida + b.salida,
  cacheLectura: a.cacheLectura + b.cacheLectura,
  cacheEscritura: a.cacheEscritura + b.cacheEscritura,
});
