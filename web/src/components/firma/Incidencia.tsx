"use client";

import { ExternalLink } from "lucide-react";
import { useApp } from "@/components/shell/Estado";
import { Insignia } from "@/components/ui/Insignia";
import { cn } from "@/lib/cn";
import { nombreNivel, textoEntrada, type Evaluacion, type Nivel, type NotaComun } from "@/dominio/criterio";
import { medioPorId } from "@/mocks/medios";

/** Nivel de incidencia de una nota en el candidato. «Directa» se destaca con el color de marca. */
export function InsigniaNivel({ nivel, className }: { nivel: Nivel; className?: string }) {
  return (
    <Insignia tono={nivel === "directa" ? "marca" : "neutro"} className={className} title="Incidencia en el candidato">
      {nombreNivel(nivel)}
    </Insignia>
  );
}

/**
 * «Entró por…» de una nota. Lee el modo aquí mismo para que ninguna pantalla
 * muestre por descuido las palabras clave o las relaciones en la vista de usuario.
 */
export function EntroPor({ evaluacion, className }: { evaluacion: Evaluacion; className?: string }) {
  const { modo } = useApp();
  /* Una cuenta de cliente recibe el texto ya escrito por el servidor, sin los motivos. */
  const texto = (modo === "usuario" || !evaluacion.motivos.length) && evaluacion.textoUsuario ? evaluacion.textoUsuario : textoEntrada(evaluacion.motivos, modo);
  return <p className={cn("text-dato text-muted", className)}>{texto}</p>;
}

/** Enlace a la fuente principal de una nota (la de mayor despliegue), con cuántos medios más la cubren. Se abre en otra pestaña. */
export function EnlaceFuente({ nota, className }: { nota: NotaComun; className?: string }) {
  const fuente = [...nota.articulos].sort((x, y) => y.intensidad - x.intensidad)[0];
  if (!fuente) return null;
  const otros = new Set(nota.articulos.map((x) => x.medioId)).size - 1;
  return (
    <a href={fuente.url} target="_blank" rel="noreferrer" className={cn("inline-flex min-h-11 items-center gap-1 text-dato font-medium text-signal underline-offset-2 hover:underline md:min-h-0", className)}>
      Fuente: {medioPorId[fuente.medioId]?.nombre ?? fuente.medioId}
      {otros > 0 && ` y ${otros} más`}
      <ExternalLink size={12} strokeWidth={2} aria-hidden />
      <span className="sr-only">(se abre en otra pestaña)</span>
    </a>
  );
}
