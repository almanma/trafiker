// ESQUELETO. Fuera de web/: no se compila ni se publica.

export type Modo = "apagado" | "observar" | "frenar";
export type Gravedad = "baja" | "media" | "alta";

export type TipoEvento =
  | "login_fallido"
  | "cuenta_bajo_ataque"
  | "abuso_accion"
  | "sin_permiso"
  | "firma_invalida"
  | "enlace_interno"
  | "entrada_invalida"
  | "ruta_prohibida"
  | "saturacion";

export interface Regla {
  gravedad: Gravedad;
  /** Cuántas veces se permiten dentro de la ventana. */
  limite: number;
  ventanaSegundos: number;
  /** 0 = solo anotar, nunca frenar. */
  frenoSegundos: number;
}

export type Decision = { permitido: true } | { permitido: false; esperarSegundos: number };
