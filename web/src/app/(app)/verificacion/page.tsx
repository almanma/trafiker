import type { Metadata } from "next";
import { Suspense } from "react";
import { EstadoVacio, SinDatosDePantalla } from "@/components/firma/Estados";
import { EstadoServidor } from "@/components/firma/EstadoServidor";
import { SkeletonLista } from "@/components/firma/Skeletons";
import { pedidoDePantalla } from "@/datos/pedido";
import { VistaVerificacion } from "./VistaVerificacion";

export const metadata: Metadata = { title: "Verificación" };

export default async function PaginaVerificacion({ searchParams }: PageProps<"/verificacion">) {
  /* En el servidor: con la sección apagada, una cuenta de cliente no recibe ningún dato verificado. */
  const { repo, opciones } = await pedidoDePantalla();
  const datos = await repo.verificaciones(opciones);
  if (!datos) return <SinDatosDePantalla hayRadar={Boolean(opciones.radarId)} />;
  return (
    <Suspense fallback={<SkeletonLista />}>
      <EstadoServidor busqueda={searchParams} esqueleto={<SkeletonLista />} vacio={<EstadoVacio titulo="Sin datos dudosos por ahora." texto="Ningún dato de hoy necesita contraste. Si aparece uno, lo verás aquí con su fuente." />}>
        <VistaVerificacion datos={datos} />
      </EstadoServidor>
    </Suspense>
  );
}
