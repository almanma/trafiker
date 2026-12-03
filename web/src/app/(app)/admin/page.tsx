import type { Metadata } from "next";
import { VistaAdmin } from "./VistaAdmin";

export const metadata: Metadata = { title: "Vista de usuario" };

export default function PaginaAdmin() {
  return <VistaAdmin />;
}
