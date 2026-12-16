import type { Metadata } from "next";
import { EstadoVacio, SinDatosDePantalla } from "@/components/firma/Estados";
import { pedidoDePantalla } from "@/datos/pedido";
import { VistaCalibrar } from "./VistaCalibrar";

export const metadata: Metadata = { title: "Calibrar criterio" };

export default async function PaginaCalibrar() {
  /* En el servidor: con la base, las notas de la semana, las marcas del radar activo y quién lo calibra; solo a una administradora. */
  const { repo, opciones } = await pedidoDePantalla();
  const datos = await repo.calibracion(opciones);
  if (!datos) {
    return opciones.rol === "admin" ? (
      <SinDatosDePantalla hayRadar={Boolean(opciones.radarId)} />
    ) : (
      <EstadoVacio titulo="Esta pantalla es solo para administradores." texto="Pídele a la agencia lo que necesites ver." />
    );
  }
  /* La clave reinicia las marcas en pantalla al cambiar de radar: las de un radar nunca se muestran en otro. */
  return <VistaCalibrar key={datos.radarId ?? "ejemplo"} datos={datos} />;
}
