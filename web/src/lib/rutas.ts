/**
 * Pantallas de administración y herramientas. Con DATA_SOURCE=supabase, el
 * proxy las niega desde el servidor a las cuentas de cliente; en la interfaz,
 * el Shell las esconde en modo usuario. Una prueba revisa que coincidan con el menú.
 */
export const RUTAS_ADMIN = ["/configurar", "/admin", "/calibrar", "/guia", "/showcase", "/onboarding"] as const;

export const esRutaAdmin = (ruta: string) => RUTAS_ADMIN.some((r) => ruta === r || ruta.startsWith(`${r}/`));

/** Adónde lleva el proxy a un cliente que pide una pantalla de administración. */
export const RUTA_SOLO_ADMIN = "/solo-administradores";
