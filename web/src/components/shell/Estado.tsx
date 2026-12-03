"use client";

import { MotionConfig } from "framer-motion";
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { campanas } from "@/mocks/campanas";
import { ideas as ideasIniciales } from "@/mocks/ideas";
import { brief, noticiaPorId } from "@/mocks/noticias";
import type { ColumnaIdea, Idea } from "@/mocks/tipos";

type Tema = "dark" | "light";

/** admin = ve y configura todo; usuario = ve lo que el admin dejó visible. */
export type Modo = "admin" | "usuario";
export type BloqueHoy = "cifras" | "resumen" | "hechos" | "otros" | "fuentes";
export interface VistaUsuario {
  cliente: string;
  /** hrefs de las pestañas que ve el usuario (Hoy siempre). */
  pestanas: string[];
  bloquesHoy: Record<BloqueHoy, boolean>;
}
export const vistaUsuarioInicial: VistaUsuario = {
  cliente: brief.cliente,
  pestanas: ["/hoy", "/tendencias", "/ideas"],
  bloquesHoy: { cifras: true, resumen: true, hechos: true, otros: false, fuentes: false },
};
const CLAVE_VISTA = "trafiker-vista-v1";

/* Modo y vista viven en localStorage (solo este navegador; nada se envía).
   Se leen con useSyncExternalStore, igual que el tema. */
const oyentesVista = new Set<() => void>();
function suscribirVista(cb: () => void) {
  oyentesVista.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    oyentesVista.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function leerVistaGuardada() {
  try {
    return localStorage.getItem(CLAVE_VISTA);
  } catch {
    return null;
  }
}
function guardarVista(modo: Modo, vista: VistaUsuario) {
  try {
    localStorage.setItem(CLAVE_VISTA, JSON.stringify({ modo, vista }));
  } catch {}
  oyentesVista.forEach((f) => f());
}
function interpretarVista(raw: string | null): { modo: Modo; vista: VistaUsuario } {
  try {
    const g = raw ? JSON.parse(raw) : null;
    const vista = g?.vista ? { ...vistaUsuarioInicial, ...g.vista, bloquesHoy: { ...vistaUsuarioInicial.bloquesHoy, ...g.vista.bloquesHoy } } : vistaUsuarioInicial;
    return { modo: g?.modo === "usuario" ? "usuario" : "admin", vista };
  } catch {
    return { modo: "admin", vista: vistaUsuarioInicial };
  }
}

interface EstadoApp {
  campanaId: string;
  setCampanaId: (id: string) => void;
  tema: Tema;
  alternarTema: () => void;
  noticiaAbierta: string | null;
  abrirNoticia: (id: string | null) => void;
  ideas: Idea[];
  moverIdea: (id: string, columna: ColumnaIdea) => void;
  convertirEnIdea: (noticiaId: string) => void;
  paletaAbierta: boolean;
  setPaletaAbierta: (v: boolean) => void;
  ayudaAbierta: boolean;
  setAyudaAbierta: (v: boolean) => void;
  modo: Modo;
  setModo: (m: Modo) => void;
  vistaUsuario: VistaUsuario;
  setVistaUsuario: (v: VistaUsuario) => void;
  /** ¿Se ve esta pestaña en el modo actual? */
  puedeVer: (href: string) => boolean;
}

const Ctx = createContext<EstadoApp | null>(null);

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp fuera de ProveedorApp");
  return c;
}

function suscribirTema(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
const leerTema = (): Tema => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");

export function ProveedorApp({ children }: { children: ReactNode }) {
  const [campanaId, setCampanaId] = useState(campanas[0].id);
  const tema = useSyncExternalStore(suscribirTema, leerTema, () => "light" as Tema);
  const [noticiaAbierta, abrirNoticia] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<Idea[]>(ideasIniciales);
  const [paletaAbierta, setPaletaAbierta] = useState(false);
  const [ayudaAbierta, setAyudaAbierta] = useState(false);
  const crudo = useSyncExternalStore(suscribirVista, leerVistaGuardada, () => null);
  const { modo, vista: vistaUsuario } = useMemo(() => interpretarVista(crudo), [crudo]);
  const setModo = useCallback((m: Modo) => guardarVista(m, vistaUsuario), [vistaUsuario]);
  const setVistaUsuario = useCallback((v: VistaUsuario) => guardarVista(modo, v), [modo]);
  const puedeVer = useCallback((href: string) => modo === "admin" || href === "/hoy" || vistaUsuario.pestanas.includes(href), [modo, vistaUsuario]);

  const alternarTema = useCallback(() => {
    const nuevo = leerTema() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nuevo);
    try {
      localStorage.setItem("trafiker-tema-v2", nuevo);
    } catch {}
  }, []);

  const moverIdea = useCallback((id: string, columna: ColumnaIdea) => {
    setIdeas((lista) => lista.map((i) => (i.id === id ? { ...i, columna } : i)));
  }, []);

  const convertirEnIdea = useCallback((noticiaId: string) => {
    const n = noticiaPorId[noticiaId];
    if (!n) return;
    const nueva: Idea = {
      id: `i-${noticiaId}-${Date.now()}`,
      columna: "sugerida",
      titulo: n.titular,
      gancho: n.datosClave[0]?.dato ?? n.resumen,
      angulo: "Por definir",
      tono: "Por definir",
      formato: "hilo",
      dato: { texto: n.datosClave[0]?.dato ?? "", fuente: n.datosClave[0]?.fuente ?? "", url: n.datosClave[0]?.url ?? "" },
      confianza: n.confianzaIA,
      noticiaId,
      guion: [],
    };
    setIdeas((l) => [nueva, ...l]);
    toast.success("Idea creada en Sugerida", { description: "Solo en esta sesión. Nada se envía." });
  }, []);

  const valor = useMemo(
    () => ({
      campanaId,
      setCampanaId,
      tema,
      alternarTema,
      noticiaAbierta,
      abrirNoticia,
      ideas,
      moverIdea,
      convertirEnIdea,
      paletaAbierta,
      setPaletaAbierta,
      ayudaAbierta,
      setAyudaAbierta,
      modo,
      setModo,
      vistaUsuario,
      setVistaUsuario,
      puedeVer,
    }),
    [campanaId, tema, alternarTema, noticiaAbierta, ideas, moverIdea, convertirEnIdea, paletaAbierta, ayudaAbierta, modo, setModo, vistaUsuario, setVistaUsuario, puedeVer],
  );

  return (
    <Ctx.Provider value={valor}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </Ctx.Provider>
  );
}
