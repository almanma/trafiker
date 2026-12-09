"use client";

import { useApp } from "@/components/shell/Estado";
import { Insignia } from "@/components/ui/Insignia";
import { cn } from "@/lib/cn";
import { nombreNivel, textoEntrada, type Evaluacion, type Nivel } from "@/lib/criterio";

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
  return <p className={cn("text-dato text-muted", className)}>{textoEntrada(evaluacion.motivos, modo)}</p>;
}
