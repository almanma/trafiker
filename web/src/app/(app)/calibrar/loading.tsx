import { SkeletonLista } from "@/components/firma/Skeletons";

/** Pantalla de carga de la ruta: la lista de notas de la semana. */
export default function Cargando() {
  return <SkeletonLista filas={6} />;
}
