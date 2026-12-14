import type { Metadata } from "next";
import { Suspense } from "react";
import { EstadoVacio, SinDatosDePantalla } from "@/components/firma/Estados";
import { EstadoServidor } from "@/components/firma/EstadoServidor";
import { SkeletonMatriz } from "@/components/firma/Skeletons";
import { pedidoDePantalla } from "@/datos/pedido";
import { VistaMatriz } from "./VistaMatriz";

export const metadata: Metadata = { title: "Matriz" };

export default async function PaginaMatriz({ searchParams }: PageProps<"/matriz">) {
  /* En el servidor: con la base, solo los hechos del radar activo, y nada si la sección está apagada para un cliente. */
  const { repo, opciones } = await pedidoDePantalla();
  const datos = await repo.matriz(opciones);
  if (!datos) return <SinDatosDePantalla hayRadar={Boolean(opciones.radarId)} />;
  return (
    <Suspense fallback={<SkeletonMatriz />}>
      <EstadoServidor busqueda={searchParams} esqueleto={<SkeletonMatriz />} vacio={<EstadoVacio titulo="Todavía no hay hechos para comparar." texto="Cuando al menos dos medios cubran el mismo hecho, aparecerá una fila aquí." />}>
        <VistaMatriz datos={datos} />
      </EstadoServidor>
    </Suspense>
  );
}
