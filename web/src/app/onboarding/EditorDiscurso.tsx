"use client";

import { X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { Boton, Chip } from "@/components/ui/Boton";
import { Entrada, claseCampo } from "@/components/ui/Campo";
import { cn } from "@/lib/cn";
import { MAX_POSTURA, tonos } from "./opciones";

export type Discurso = { tono: string; claves: string[]; postura: string };

/**
 * Tono, palabras clave y postura de un radar. Lo usan el paso «Discurso» del
 * asistente y «Configurar vista». Solo administradores: nunca se muestra en la
 * vista de usuario. Con `sinDato`, lo vacío se rotula «sin dato».
 */
export function EditorDiscurso({ valor, onCambio, sinDato = false }: { valor: Discurso; onCambio: (d: Discurso) => void; sinDato?: boolean }) {
  const id = useId();
  const [nuevaClave, setNuevaClave] = useState("");
  const { tono, claves, postura } = valor;
  const agregarClave = () => {
    const c = nuevaClave.trim();
    if (c && !claves.includes(c)) onCambio({ ...valor, claves: [...claves, c] });
    setNuevaClave("");
  };
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-chico font-medium">
          Tono {sinDato && !tono && <span className="font-normal text-muted">· sin dato</span>}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Tono">
          {tonos.map((t) => (
            <Chip key={t} role="radio" aria-checked={tono === t} activo={tono === t} onClick={() => onCambio({ ...valor, tono: t })}>
              {t}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-clave`} className="text-chico font-medium">
          Palabras clave
        </label>
        <div className="mt-1.5 flex gap-2">
          <Entrada
            id={`${id}-clave`}
            value={nuevaClave}
            onChange={(e) => setNuevaClave(e.target.value)}
            onKeyDown={(e: KeyboardEvent) => e.key === "Enter" && (e.preventDefault(), agregarClave())}
            placeholder="Escribe y pulsa Enter"
          />
          <Boton onClick={agregarClave} className="md:min-h-10">
            Agregar
          </Boton>
        </div>
        {claves.length ? (
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {claves.map((c) => (
              <li key={c}>
                <Chip activo onClick={() => onCambio({ ...valor, claves: claves.filter((x) => x !== c) })} aria-label={`Quitar ${c}`}>
                  {c}
                  <X size={14} strokeWidth={2} aria-hidden />
                </Chip>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-dato text-muted">{sinDato ? "Sin dato." : "Sin palabras clave todavía."}</p>
        )}
      </div>
      <label className="flex flex-col gap-1.5 text-chico font-medium">
        <span className="flex items-baseline justify-between gap-3">
          Postura
          <span className="text-dato font-normal text-muted">Máximo ¼ de página</span>
        </span>
        <textarea
          value={postura}
          onChange={(e) => onCambio({ ...valor, postura: e.target.value.slice(0, MAX_POSTURA) })}
          maxLength={MAX_POSTURA}
          rows={5}
          placeholder={sinDato ? "Sin dato" : undefined}
          className={cn(claseCampo, "h-auto py-2.5 font-normal")}
        />
        <span className={cn("self-end text-dato font-normal tabular", postura.length >= MAX_POSTURA ? "text-falso" : "text-muted")}>
          {postura.length}/{MAX_POSTURA}
        </span>
      </label>
    </div>
  );
}
