"use client";

import { X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { Boton, Chip } from "@/components/ui/Boton";
import { Entrada, Selector } from "@/components/ui/Campo";
import { relacionesActor, type Relacion } from "@/dominio/criterio";

/**
 * Otros nombres del protagonista (apodo, nombre corto o cuenta). Una nota que
 * los nombre entra con nivel «Directa». Lo usan el paso 1 del asistente y
 * «Configurar vista».
 */
export function EditorOtrosNombres({ valor, onCambio, sinDato = false }: { valor: string[]; onCambio: (v: string[]) => void; sinDato?: boolean }) {
  const id = useId();
  const [nuevo, setNuevo] = useState("");
  const agregar = () => {
    const n = nuevo.trim();
    if (n && !valor.some((x) => x.toLowerCase() === n.toLowerCase())) onCambio([...valor, n]);
    setNuevo("");
  };
  return (
    <div>
      <label htmlFor={`${id}-nombre`} className="text-chico font-medium">
        Otros nombres del protagonista <span className="font-normal text-muted">(opcional)</span>
      </label>
      <p id={`${id}-ayuda`} className="text-dato text-muted">
        Apodo, nombre corto o cuenta. Evita nombres que compartan otras personas: traerían notas que no son de tu protagonista.
      </p>
      <div className="mt-1.5 flex gap-2">
        <Entrada
          id={`${id}-nombre`}
          aria-describedby={`${id}-ayuda`}
          value={nuevo}
          onChange={(e) => setNuevo(e.target.value)}
          onKeyDown={(e: KeyboardEvent) => e.key === "Enter" && (e.preventDefault(), agregar())}
          placeholder="Escribe y pulsa Enter"
        />
        <Boton onClick={agregar} className="md:min-h-10">
          Agregar
        </Boton>
      </div>
      {valor.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-2">
          {valor.map((n) => (
            <li key={n}>
              <Chip activo onClick={() => onCambio(valor.filter((x) => x !== n))} aria-label={`Quitar ${n}`}>
                {n}
                <X size={14} strokeWidth={2} aria-hidden />
              </Chip>
            </li>
          ))}
        </ul>
      ) : (
        sinDato && <p className="mt-2 text-dato text-muted">Sin dato.</p>
      )}
    </div>
  );
}

/**
 * Relación de cada actor con el protagonista. Solo administradores: nunca se
 * muestra en la vista de usuario. «Solo seguimiento» es la opción por defecto
 * y no se guarda (un actor sin entrada es de solo seguimiento).
 */
export function EditorRelaciones({ actores, relaciones, onCambio }: { actores: string[]; relaciones: Record<string, Relacion>; onCambio: (r: Record<string, Relacion>) => void }) {
  const cambiar = (actor: string, rel: Relacion) => {
    const resto = Object.fromEntries(Object.entries(relaciones).filter(([x]) => x !== actor));
    onCambio(rel === "seguimiento" ? resto : { ...resto, [actor]: rel });
  };
  if (!actores.length) return <p className="text-dato text-muted">Todavía no hay actores.</p>;
  return (
    <ul className="overflow-hidden rounded-control border border-border">
      {actores.map((a) => (
        <li key={a} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border px-3 py-2 last:border-b-0">
          <span className="min-w-0 flex-1 text-chico font-medium">{a}</span>
          <div className="w-full sm:w-52">
            <Selector compacto aria-label={`Relación de ${a} con el protagonista`} value={relaciones[a] ?? "seguimiento"} onChange={(e) => cambiar(a, e.target.value as Relacion)}>
              {relacionesActor.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </Selector>
          </div>
        </li>
      ))}
    </ul>
  );
}
