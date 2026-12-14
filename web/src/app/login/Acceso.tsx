"use client";

import { useActionState } from "react";
import { claseCampo } from "@/components/ui/Campo";
import { Boton } from "@/components/ui/Boton";
import { entrar, type EstadoAcceso } from "./acciones";

/** `real`: true con DATA_SOURCE=supabase (correo y contraseña de verdad). */
export function Acceso({ real = false }: { real?: boolean }) {
  const [estado, accion, enviando] = useActionState<EstadoAcceso, FormData>(entrar, {});
  return (
    <>
      <h1 className="text-secundario titular md:text-hero">Buenos días.</h1>
      <p className="mt-3 text-cuerpo text-muted">Entra para ver el brief de hoy.</p>
      <form action={accion} className="mt-8 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-chico">
          Correo
          <input type="email" name="correo" autoComplete="username" required className={claseCampo} placeholder="tu@campaña.co" aria-invalid={!!estado.error} />
        </label>
        <label className="flex flex-col gap-1.5 text-chico">
          Contraseña
          <input type="password" name="clave" autoComplete="current-password" required className={claseCampo} aria-invalid={!!estado.error} />
        </label>
        {estado.error && (
          <p role="alert" className="text-chico font-medium text-falso">
            {estado.error}
          </p>
        )}
        <Boton variante="primario" type="submit" disabled={enviando} className="mt-2 h-[42px] w-full">
          {enviando ? "Entrando…" : "Entrar"}
        </Boton>
      </form>
      {!real && <p className="mt-6 text-dato text-muted">Acceso solo visual: cualquier dato funciona en este prototipo.</p>}
    </>
  );
}
