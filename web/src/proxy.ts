import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { esRutaAdmin, RUTA_SOLO_ADMIN } from "@/lib/rutas";

/**
 * Con DATA_SOURCE=supabase, antes de mostrar cualquier pantalla:
 * - sin sesión, todo lleva a /login (sin enviar ningún dato);
 * - con sesión, /login lleva a /hoy;
 * - una cuenta de cliente no puede abrir pantallas de administración: recibe
 *   el aviso «solo para administradores» (403) en vez de la pantalla.
 * Además renueva la sesión (cookies) y pide al navegador no guardar copias.
 * Con DATA_SOURCE=mocks no hace nada.
 */
export async function proxy(request: NextRequest) {
  if ((process.env.DATA_SOURCE?.trim() || "mocks") !== "supabase") return NextResponse.next();

  let respuesta = NextResponse.next({ request });
  const db = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
      },
    },
  });

  /* getUser valida la sesión con Supabase (no se fía solo de la cookie). */
  const {
    data: { user },
  } = await db.auth.getUser();
  const ruta = request.nextUrl.pathname;
  const esLogin = ruta === "/login" || ruta.startsWith("/login/");

  const llevarA = (destino: string) => {
    const r = NextResponse.redirect(new URL(destino, request.url));
    for (const c of respuesta.cookies.getAll()) r.cookies.set(c);
    return sinCopias(r);
  };

  if (!user) return esLogin ? sinCopias(respuesta) : llevarA("/login");
  if (esLogin) return llevarA("/hoy");

  if (esRutaAdmin(ruta)) {
    const { data } = await db.from("memberships").select("rol").eq("user_id", user.id);
    if (!data?.some((m) => m.rol === "admin")) {
      const r = NextResponse.rewrite(new URL(RUTA_SOLO_ADMIN, request.url), { status: 403 });
      for (const c of respuesta.cookies.getAll()) r.cookies.set(c);
      return sinCopias(r);
    }
  }
  return sinCopias(respuesta);
}

/** Que el navegador no guarde la pantalla: tras «Salir», «Atrás» no la muestra. */
function sinCopias(r: NextResponse) {
  r.headers.set("Cache-Control", "private, no-store, max-age=0");
  return r;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?|txt)$).*)"],
};
