import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { EstadoServidor } from "@/components/firma/EstadoServidor";
import { DetalleNoticia } from "@/components/firma/DetalleNoticia";
import { SkeletonDetalle } from "@/components/firma/Skeletons";
import { pedidoDePantalla } from "@/datos/pedido";
import { notasDeHoy } from "@/mocks/noticias";

/**
 * Con mocks, las fichas de ejemplo se arman al compilar. Con la base, la página
 * lee la sesión y se arma en cada pedido: estos códigos solo sirven para que Next
 * valide la página al compilar (con Cache Components no acepta una lista vacía).
 */
export function generateStaticParams() {
  return notasDeHoy.map((n) => ({ id: n.id }));
}

/** Una sola lectura por pedido (la usan el título y la página). */
const leerNoticia = cache(async (id: string) => {
  const { repo, opciones } = await pedidoDePantalla();
  return repo.noticia(id, opciones);
});

export async function generateMetadata({ params }: PageProps<"/noticia/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: (await leerNoticia(id))?.titular ?? "Noticia" };
}

export default async function PaginaNoticia({ params, searchParams }: PageProps<"/noticia/[id]">) {
  const { id } = await params;
  /* Con la base: si la cuenta no puede ver la nota o no entró al radar activo, responde igual que si no existiera. */
  const n = await leerNoticia(id);
  if (!n) notFound();
  return (
    <div className="-mx-4 md:-mx-8">
      <nav aria-label="Migas" className="px-4 pb-4 text-chico text-muted md:px-8">
        <Link href="/hoy" className="inline-flex min-h-11 items-center md:min-h-0 underline decoration-border-strong underline-offset-4 hover:text-text">
          Hoy
        </Link>
        <span aria-hidden className="px-2">/</span>
        <span>{n.tema}</span>
      </nav>
      <Suspense fallback={<SkeletonDetalle />}>
        <EstadoServidor busqueda={searchParams} esqueleto={<SkeletonDetalle />}>
          <DetalleNoticia noticia={n} />
        </EstadoServidor>
      </Suspense>
    </div>
  );
}
