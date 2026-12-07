import type { Metadata } from "next";
import { Asistente } from "@/app/onboarding/Asistente";

export const metadata: Metadata = { title: "Configurar campaña / radar" };

/** El asistente dentro de la vista de administrador, con el menú lateral. */
export default function PaginaConfigurar() {
  return <Asistente incrustado />;
}
