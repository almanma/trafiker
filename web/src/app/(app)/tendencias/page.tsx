import type { Metadata } from "next";
import { Suspense } from "react";
import { EstadoVacio, SinDatosDePantalla } from "@/components/firma/Estados";
import { EstadoServidor } from "@/components/firma/EstadoServidor";
import { SkeletonGrafico } from "@/components/firma/Skeletons";
import { pedidoDePantalla } from "@/datos/pedido";
import { VistaTendencias } from "./VistaTendencias";

export const metadata: Metadata = { title: "Tendencias" };

export default async function PaginaTendencias({ searchParams }: PageProps<"/tendencias">) {
  /* En el servidor: las series son de la base común; Semana y el Mapa, del radar activo. Lo apagado no viaja. */
  const { repo, opciones } = await pedidoDePantalla();
  const datos = await repo.tendencias(opciones);
  if (!datos) return <SinDatosDePantalla hayRadar={Boolean(opciones.radarId)} />;
  return (
    <Suspense fallback={<SkeletonGrafico />}>
      <EstadoServidor busqueda={searchParams} esqueleto={<SkeletonGrafico />} vacio={<EstadoVacio titulo="Aún no hay suficientes notas." texto="Las tendencias necesitan al menos 24 horas de lectura. Vuelve mañana a las 05:00." />}>
        <VistaTendencias datos={datos} />
      </EstadoServidor>
    </Suspense>
  );
}
