"use client";

import { EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { Insignia } from "../ui/Insignia";
import type { IdElemento } from "./catalogo";
import { useApp } from "./Estado";

/**
 * Solo en modo administrador: marca lo que el usuario del radar activo NO ve.
 * `compacta` = solo el ojo tachado (para el menú); si no, la insignia con texto.
 */
export function MarcaOculto({ id, compacta = false, className }: { id: IdElemento; compacta?: boolean; className?: string }) {
  const { modo, ocultoParaUsuario } = useApp();
  if (modo !== "admin" || !ocultoParaUsuario(id)) return null;
  if (compacta)
    return (
      <span role="img" aria-label="Oculto para el usuario" title="Oculto para el usuario" className={cn("inline-grid place-items-center text-muted", className)}>
        <EyeOff size={13} strokeWidth={2} aria-hidden />
      </span>
    );
  return (
    <Insignia className={className}>
      <EyeOff size={12} strokeWidth={2} aria-hidden />
      Oculto para el usuario
    </Insignia>
  );
}
