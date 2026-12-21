/**
 * Un clasificador sin IA, con respuestas fijas, para las pruebas y para revisar la corrida sin gastar tokens.
 * Por defecto junta las notas cuyo titular empieza con las mismas 4 palabras y las suma a un hecho enviado
 * si su titular empieza igual. No propone tema, territorio, actores ni datos.
 * Guarda cada entrada que recibe, para revisar qué se le habría enviado a la IA.
 */
import { normalizar } from "@/dominio/clasificacion";
import type { Clasificador, EntradaClasificador, PropuestaIA } from "./clasificador";
import { usoVacio } from "./clasificador";

const inicio = (titular: string) => normalizar(titular).split(" ").slice(0, 4).join(" ");

export function agruparPorTitular(entrada: EntradaClasificador): PropuestaIA {
  const refs = new Map<string, string>();
  for (const h of entrada.hechos) refs.set(inicio(h.titular), h.id);
  const hechos: PropuestaIA["hechos"] = [];
  const notas: PropuestaIA["notas"] = [];
  let n = 0;
  for (const nota of entrada.notas) {
    const clave = inicio(nota.titular);
    let ref = refs.get(clave);
    if (!ref) {
      ref = `nuevo-${++n}`;
      refs.set(clave, ref);
      hechos.push({ ref, tema: null, territorio: null, actores: [], datos: [] });
    }
    notas.push({ nota: nota.id, hecho: ref, tono: "neutral" });
  }
  return { hechos, notas };
}

export function crearClasificadorDePrueba(
  responder: (entrada: EntradaClasificador) => PropuestaIA | Promise<PropuestaIA> = agruparPorTitular,
): Clasificador & { entradas: EntradaClasificador[] } {
  const entradas: EntradaClasificador[] = [];
  return {
    modelo: "clasificador-de-prueba",
    entradas,
    async clasificar(entrada) {
      entradas.push(structuredClone(entrada));
      return { propuesta: await responder(entrada), uso: usoVacio() };
    },
  };
}
