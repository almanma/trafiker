import type { Metadata } from "next";
import { VistaCalibrar } from "./VistaCalibrar";

export const metadata: Metadata = { title: "Calibrar criterio" };

export default function PaginaCalibrar() {
  return <VistaCalibrar />;
}
