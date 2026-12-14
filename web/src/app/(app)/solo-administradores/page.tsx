import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Solo para administradores" };

/** Lo que recibe una cuenta de cliente que pide una pantalla de administración (proxy.ts). Sin datos. */
export default function SoloAdministradores() {
  return (
    <div role="status" className="mx-auto flex max-w-lectura flex-col items-center gap-3 py-16 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-pildora bg-surface-2 text-muted">
        <Lock size={20} strokeWidth={1.75} aria-hidden />
      </span>
      <h1 className="text-tarjeta">Esta pantalla es solo para administradores</h1>
      <p className="text-cuerpo text-muted">Si necesitas algo de aquí, pídeselo a la agencia.</p>
      <Link href="/hoy" className="inline-flex min-h-11 items-center rounded-control px-3 text-chico font-medium text-signal hover:bg-surface-2 md:min-h-9">
        Ir a Hoy
      </Link>
    </div>
  );
}
