import type { Metadata } from "next";
import { Suspense } from "react";
import { EstadoVacio, SinDatosDePantalla } from "@/components/firma/Estados";
import { EstadoServidor } from "@/components/firma/EstadoServidor";
import { SkeletonTabla } from "@/components/firma/Skeletons";
import { pedidoDePantalla } from "@/datos/pedido";
import { VistaFuentes } from "./VistaFuentes";

export const metadata: Metadata = { title: "Medios" };

export default async function PaginaFuentes({ searchParams }: PageProps<"/fuentes">) {
  /* El estado de la lectura de cada medio solo viaja aquí: a un cliente, si su radar tiene «Medios» prendida. */
  const { repo, opciones } = await pedidoDePantalla();
  const medios = await repo.estadoMedios(opciones);
  if (!medios) return <SinDatosDePantalla hayRadar={Boolean(opciones.radarId)} />;
  return (
    <Suspense fallback={<SkeletonTabla />}>
      <EstadoServidor busqueda={searchParams} esqueleto={<SkeletonTabla />} vacio={<EstadoVacio titulo="Aún no hay fuentes." texto="Agrega tu primer medio con su feed RSS o una consulta de Google News." />}>
        {/* La clave vuelve a armar la lista con lo que trae el servidor después de agregar un medio. */}
        <VistaFuentes key={medios.map((m) => `${m.id}.${m.linea}`).join()} medios={medios} />
      </EstadoServidor>
    </Suspense>
  );
}
