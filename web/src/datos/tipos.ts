import type { Radar } from "@/components/shell/Estado";
import type { Marcas } from "@/dominio/calibracion";
import type { Motivo, NotaComun, Nivel } from "@/dominio/criterio";
import type { Idea, Medio, Noticia, SerieTema, Verificacion } from "@/mocks/tipos";

/**
 * Lo que necesita la pantalla Hoy, venga de los mocks o de la base. Usa las
 * mismas formas que la interfaz ya conoce (`mocks/tipos.ts`), para que las
 * pantallas no cambien al cambiar la fuente.
 */
export interface BriefDelDia {
  /** AAAA-MM-DD, hora de Colombia. */
  fecha: string;
  /** HH:MM de la última actualización. */
  actualizado: string;
  /** Nombre del cliente para el saludo. */
  cliente: string;
  /** «Brief mañana», «Brief tarde» o «Brief noche». */
  edicion: string;
  /** Ventana que cubre, p. ej. «5 a. m. – 11 a. m.». */
  horario: string;
  enTreintaSegundos: string[];
}

export type NotaHoy = Noticia & NotaComun;

/** Qué hecho entró al radar, ya calculado en el servidor. El texto es el de usuario: sin palabras clave. */
export interface Entrada {
  notaId: string;
  nivel: Nivel;
  entroPor: string;
  /** Motivos completos: solo para administradoras. Una cuenta de cliente no los recibe. */
  motivos?: Motivo[];
}

/** Quién pide: una cuenta de cliente no recibe lo que su radar tiene apagado. */
export type RolLectura = "admin" | "cliente";

export interface DatosHoy {
  brief: BriefDelDia;
  /**
   * Con mocks: todas las notas del día (la pantalla aplica el criterio).
   * Con Supabase: solo las que entraron al radar.
   */
  notas: NotaHoy[];
  /** null = la pantalla calcula el criterio (mocks). */
  entradas: Entrada[] | null;
  medios: Medio[];
  verificaciones: Verificacion[];
  temas: SerieTema[];
  /** true = todo lo que se muestra es de ejemplo («Datos de ejemplo»). */
  esEjemplo: boolean;
}

/** Las notas que entraron a un radar, con su «Entró por…». */
export interface NotasDelRadar<T extends NotaComun = NotaHoy> {
  /** Último día que cubren (AAAA-MM-DD, hora de Colombia). */
  fecha: string;
  /** Con mocks: todas las notas (la pantalla aplica el criterio). Con Supabase: solo las que entraron, en el orden del criterio. */
  notas: T[];
  /** null = la pantalla calcula el criterio (mocks). */
  entradas: Entrada[] | null;
  /** true = todo lo que se muestra es de ejemplo («Datos de ejemplo»). */
  esEjemplo: boolean;
}

/** Matriz: las notas del día del radar. A un cliente con «Mismo hecho, tres miradas» o «Matriz» apagada no le llega lo de esa función. */
export type DatosMatriz = NotasDelRadar;

/** Verificación: los datos verificados de las notas del día del radar. */
export interface DatosVerificacion extends NotasDelRadar {
  verificaciones: Verificacion[];
}

/** Actor o término que más crece. */
export interface Ascenso {
  nombre: string;
  delta: number;
  menciones: number;
}

export interface Semanas {
  actual: { desde: string; hasta: string };
  anterior: { desde: string; hasta: string };
}

/**
 * Tendencias. Las series son de la base común (no dependen del radar); Semana y el
 * Mapa de actores, del radar. Una función apagada para un cliente llega vacía o null.
 */
export interface DatosTendencias {
  /** Rótulos del eje: 24 horas, 7 días y 30 días que terminan el día del brief. */
  etiquetas: { h24: string[]; d7: string[]; d30: string[] };
  /** «Señal de medios»: notas por tema. */
  temas: SerieTema[];
  /** «Google Trends»: índice de interés 0–100 por tema. */
  trends: Pick<SerieTema, "tema" | "h24" | "d7" | "d30">[];
  /** Actores y términos en ascenso. null = todavía no hay dato. */
  enAscenso: { actores: Ascenso[]; terminos: Ascenso[] } | null;
  /** Notas del día para el Mapa de actores. null = función apagada. */
  mapa: NotasDelRadar | null;
  /** 14 días de notas para Semana. null = función apagada. */
  semana: (NotasDelRadar<NotaComun> & { semanas: Semanas }) | null;
  esEjemplo: boolean;
}

/** Lo que de un medio puede ver toda cuenta: quién es, no cómo está la lectura. */
export type MedioIdentidad = Pick<Medio, "id" | "nombre" | "inicial" | "tipo" | "region" | "alcance" | "linea" | "lineaEjemplo">;

/** Lo que la paleta (⌘K) necesita de una nota: nada más. */
export interface NotaIndice {
  id: string;
  titular: string;
  tema: string;
}

/**
 * Notas del día para la paleta. Con la base, ya son las que ve la cuenta en Hoy
 * (`listo`). Con mocks, todas: el navegador aplica el criterio del radar activo.
 */
export type IndiceNotas = { listo: true; notas: NotaIndice[] } | { listo: false; notas: NotaComun[] };

/** Una persona que puede calibrar: una administradora de la agencia. */
export interface Administradora {
  id: string;
  nombre: string;
}

/**
 * «Calibrar criterio» de un radar: solo para administradoras.
 * `marcas` es null con mocks: ahí las marcas viven en el navegador.
 */
export interface DatosCalibracion {
  radarId: string | null;
  /** Las notas de los 14 días que terminan en el último día con notas, de toda la base común. */
  notas: NotaComun[];
  marcas: Marcas | null;
  /** null = el radar no tiene responsable (o la que tenía ya no es administradora). */
  responsable: Administradora | null;
  /** La cuenta es la responsable: puede marcar y aplicar sugerencias. */
  puedoMarcar: boolean;
  esEjemplo: boolean;
}

/**
 * El tablero de Ideas de un radar. `ideas` es null con mocks: ahí las ideas
 * viven en la memoria de la página.
 */
export interface DatosIdeas {
  radarId: string | null;
  ideas: Idea[] | null;
  esEjemplo: boolean;
}

/** Qué radar y quién pide. Sin radarId: el primero que la cuenta puede ver. */
export interface OpcionesLectura {
  radarId?: string;
  rol?: RolLectura;
}

export interface Repositorio {
  /** El radar que toca leer: el pedido si la cuenta lo puede ver; si no, el primero que puede ver. null = ninguno (o mocks, donde el servidor no conoce los radares). */
  radarVigente(radarId?: string): Promise<string | null>;
  /** Datos de Hoy para un radar. null = no hay radar. */
  hoy(opciones?: OpcionesLectura): Promise<DatosHoy | null>;
  /** Matriz del radar. null = no hay radar, o la sección está apagada para el cliente. */
  matriz(opciones?: OpcionesLectura): Promise<DatosMatriz | null>;
  /** Verificación del radar. null = no hay radar, o la sección está apagada para el cliente. */
  verificaciones(opciones?: OpcionesLectura): Promise<DatosVerificacion | null>;
  /** Tendencias. null = no hay radar, o la sección está apagada para el cliente. */
  tendencias(opciones?: OpcionesLectura): Promise<DatosTendencias | null>;
  /** Índice liviano de las notas del día del radar, para la paleta. Si el radar pedido ya no es de la cuenta, el primero que puede ver. */
  indice(opciones?: OpcionesLectura): Promise<IndiceNotas>;
  /** Una nota del radar. null = no existe, la cuenta no la puede ver o no entró al radar. */
  noticia(id: string, opciones?: OpcionesLectura): Promise<NotaHoy | null>;
  /** Radares que la cuenta puede ver, en el orden del selector. A una administradora también le llegan los archivados. */
  radares(): Promise<Radar[]>;
  /** Clientes de la agencia (para el asistente). A una cuenta de cliente no le llega ninguno. */
  clientes(): Promise<ClienteAgencia[]>;
  /** Identidad de los medios, para toda cuenta: sin estado de lectura. */
  medios(): Promise<MedioIdentidad[]>;
  /** Medios con su estado (página Medios). null = la sección está apagada para el cliente. */
  estadoMedios(opciones?: OpcionesLectura): Promise<Medio[] | null>;
  /** Notas, marcas y responsable de «Calibrar criterio». null = la cuenta no es administradora, o no hay radar. */
  calibracion(opciones?: OpcionesLectura): Promise<DatosCalibracion | null>;
  /** Administradoras de la agencia del radar, para elegir la responsable de calibrar. A un cliente, ninguna. */
  administradoras(radarId: string): Promise<Administradora[]>;
  /** Ideas del radar. null = no hay radar, o «Ideas» está apagada para el cliente. */
  ideas(opciones?: OpcionesLectura): Promise<DatosIdeas | null>;
}

export interface ClienteAgencia {
  id: string;
  nombre: string;
}
