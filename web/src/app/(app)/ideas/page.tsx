import type { Metadata } from "next";
import { Suspense } from "react";
import { EstadoVacio, SinDatosDePantalla } from "@/components/firma/Estados";
import { EstadoServidor } from "@/components/firma/EstadoServidor";
import { SkeletonKanban } from "@/components/firma/Skeletons";
import { pedidoDePantalla } from "@/datos/pedido";
import { VistaIdeas } from "./VistaIdeas";

export const metadata: Metadata = { title: "Ideas" };

export default async function PaginaIdeas({ searchParams }: PageProps<"/ideas">) {
  /* En el servidor: con la base, solo las ideas del radar activo, y nada si «Ideas» está apagada para un cliente. */
  const { repo, opciones } = await pedidoDePantalla();
  const datos = await repo.ideas(opciones);
  if (!datos) return <SinDatosDePantalla hayRadar={Boolean(opciones.radarId)} />;
  /* La clave vuelve a armar el tablero con lo que trae el servidor: al cambiar de radar o al crear una idea. */
  const clave = datos.ideas ? `${datos.radarId}:${datos.ideas.map((i) => `${i.id}.${i.columna}`).join()}` : "mocks";
  return (
    <Suspense fallback={<SkeletonKanban />}>
      <EstadoServidor busqueda={searchParams} esqueleto={<SkeletonKanban />} vacio={<EstadoVacio titulo="Todavía no hay ideas." texto="Abre una noticia y pulsa «Convertir en idea», o espera al brief de las 05:00." />}>
        <VistaIdeas key={clave} datos={datos} />
      </EstadoServidor>
    </Suspense>
  );
}
