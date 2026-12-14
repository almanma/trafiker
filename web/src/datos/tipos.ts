import type { Radar } from "@/components/shell/Estado";
import type { Motivo, NotaComun, Nivel } from "@/dominio/criterio";
import type { Medio, Noticia, SerieTema, Verificacion } from "@/mocks/tipos";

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

export interface Repositorio {
  /** Datos de Hoy para un radar. Sin radarId: el primero que la cuenta puede ver. null = no hay radar. */
  hoy(opciones?: { radarId?: string; rol?: RolLectura }): Promise<DatosHoy | null>;
  /** Radares que la cuenta puede ver, en el orden del selector. A una administradora también le llegan los archivados. */
  radares(): Promise<Radar[]>;
  /** Clientes de la agencia (para el asistente). A una cuenta de cliente no le llega ninguno. */
  clientes(): Promise<ClienteAgencia[]>;
  /** Medios que se pueden elegir en el asistente. */
  medios(): Promise<Medio[]>;
}

export interface ClienteAgencia {
  id: string;
  nombre: string;
}
