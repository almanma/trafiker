// ESQUELETO. Lo que lee la página «Seguridad» (solo administradoras, solo lectura; S8).
import type { Gravedad, TipoEvento } from "./tipos";

export interface EventoVisible {
  id: number;
  tipo: TipoEvento;
  gravedad: Gravedad;
  desde: string;
  veces: number;
  frenado: boolean;
  seHabriaFrenado: boolean;
}

/** Consulta con la sesión de la persona, NO con la llave del servidor: así la base también revisa el rol. */
export async function eventosRecientes(_dias = 30): Promise<EventoVisible[]> {
  throw new Error("Esqueleto: sin implementar");
}
