// ESQUELETO. Al aplicar, la primera línea será: import "server-only";
import type { Decision, TipoEvento } from "./tipos";

/** ¿Este origen o cuenta está frenado? Si la base falla, deja pasar y lo anota en el servidor (S6). */
export async function revisar(_tipo: TipoEvento, _huella: string): Promise<Decision> {
  throw new Error("Esqueleto: sin implementar");
}

/** Anota el evento y, si pasa el límite, frena. En «observar» solo marca «se habría frenado». */
export async function anotar(_tipo: TipoEvento, _huella: string, _userId?: string): Promise<Decision> {
  throw new Error("Esqueleto: sin implementar");
}
