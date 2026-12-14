import type { Metadata } from "next";
import { Suspense } from "react";
import { EstadoVacio } from "@/components/firma/Estados";
import { EstadoServidor } from "@/components/firma/EstadoServidor";
import { SkeletonBrief } from "@/components/firma/Skeletons";
import { cookies } from "next/headers";
import { repositorio } from "@/datos";
import { obtenerCuenta } from "@/lib/cuenta";
import { fuenteDatos } from "@/lib/entorno";
import { COOKIE_RADAR } from "@/lib/radarActivo";
import { VistaHoy } from "./VistaHoy";

export const metadata: Metadata = { title: "Hoy" };

export default async function PaginaHoy({ searchParams }: PageProps<"/hoy">) {
  /* Los datos se piden en el servidor: con Supabase, la base solo entrega lo que la cuenta puede ver. */
  const repo = await repositorio();
  const cuenta = await obtenerCuenta();
  /* Con la base: el radar activo de la cookie (si ya no es de la cuenta, el primero que puede ver). */
  const radarId = fuenteDatos() === "supabase" ? (await cookies()).get(COOKIE_RADAR)?.value : undefined;
  const datos = (await repo.hoy({ radarId, rol: cuenta?.rol })) ?? (radarId ? await repo.hoy({ rol: cuenta?.rol }) : null);
  if (!datos) return <EstadoVacio titulo="Todavía no tienes un radar." texto="Cuando la agencia configure tu radar, aquí vas a ver el brief del día." />;
  return (
    <Suspense fallback={<SkeletonBrief />}>
      <EstadoServidor busqueda={searchParams}
        esqueleto={<SkeletonBrief />}
        vacio={<EstadoVacio titulo="Nada nuevo desde las 04:52." texto="Esta madrugada ningún medio publicó algo nuevo sobre tu territorio. El brief de ayer sigue vigente." />}
      >
        <VistaHoy datos={datos} />
      </EstadoServidor>
    </Suspense>
  );
}
