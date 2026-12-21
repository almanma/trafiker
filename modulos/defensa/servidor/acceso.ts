// ESQUELETO. Quién puede hacer qué (S11). La base (RLS) decide; esto evita llegar hasta ella sin permiso.

export type Rol = "sin_sesion" | "cliente" | "admin";
export type Permiso = "entrar" | "ver_radares" | "ver_estrategia" | "ideas" | "configurar" | "medios" | "calibrar" | "dar_acceso" | "ver_seguridad";

/** El alcance (solo sus radares, solo su agencia, solo la responsable) lo revisa la base. */
export const PERMISOS: Record<Permiso, readonly Rol[]> = {
  entrar: ["sin_sesion", "cliente", "admin"],
  ver_radares: ["cliente", "admin"],
  ver_estrategia: ["admin"],
  ideas: ["cliente", "admin"],
  configurar: ["admin"],
  medios: ["admin"],
  calibrar: ["admin"],
  dar_acceso: ["admin"],
  ver_seguridad: ["admin"],
};

/** El rol sale de la sesión, nunca de un dato que mande el navegador. Un rechazo queda como «sin_permiso». */
export async function exigir(_permiso: Permiso): Promise<void> {
  throw new Error("Esqueleto: sin implementar");
}

export type ClaseRuta = "publica" | "usuario" | "admin" | "no_existe";

/** Una ruta que nadie clasificó es de administradora. Las de depuración no existen en producción. */
export function clasificarRuta(_ruta: string, _produccion: boolean): ClaseRuta {
  throw new Error("Esqueleto: sin implementar");
}
