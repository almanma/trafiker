"use client";

import { MotionConfig } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { campanas } from "@/mocks/campanas";
import { ideas as ideasIniciales } from "@/mocks/ideas";
import { brief, noticiaPorId } from "@/mocks/noticias";
import type { ColumnaIdea, Idea } from "@/mocks/tipos";
import type { MedioPropio } from "@/app/onboarding/PasoMedios";
import { esRelacion, territorioDesdeTexto, type Relacion } from "@/dominio/criterio";
import { esValorMarca, type Marca, type Marcas, type ValorMarca } from "@/dominio/calibracion";
import { normalizarVista, ordenHoyInicial, ordenInicial, visibleParaUsuario, vistaInicial, type IdElemento, type VistaRadar } from "./catalogo";

type Tema = "dark" | "light";

/** admin = ve y configura todo; usuario = ve lo que el admin dejó visible en el radar activo. */
export type Modo = "admin" | "usuario";
export type { BloqueHoy } from "./catalogo";

/* El MODO vive en localStorage (solo este navegador; nada se envía) y se lee con
   useSyncExternalStore, igual que el tema. La vista de usuario ya no es global:
   cada radar tiene la suya (ver Radar.vista). */
const CLAVE_VISTA = "trafiker-vista-v1";
const oyentes = new Set<() => void>();
function suscribir(cb: () => void) {
  oyentes.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    oyentes.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
const avisar = () => oyentes.forEach((f) => f());
function leer(clave: string) {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}
const leerModoGuardado = () => leer(CLAVE_VISTA);
/** Cambia solo el modo y conserva lo demás de la clave v1, por si se vuelve a la versión anterior. */
function guardarModo(modo: Modo) {
  try {
    const previo = JSON.parse(localStorage.getItem(CLAVE_VISTA) ?? "{}");
    localStorage.setItem(CLAVE_VISTA, JSON.stringify({ ...(previo && typeof previo === "object" ? previo : {}), modo }));
  } catch {}
  avisar();
}
function interpretarModo(raw: string | null): Modo {
  try {
    return JSON.parse(raw ?? "{}")?.modo === "usuario" ? "usuario" : "admin";
  } catch {
    return "admin";
  }
}

/* ───────── Radares: cada cliente o campaña tiene el suyo ─────────
   RECOMENDACIÓN DE ARQUITECTURA (pendiente, ver CLAUDE.md «Arquitectura objetivo»):
   montar una base común con un RADAR GENERAL que recolecte y clasifique cada nota
   una sola vez; cada Radar de esta lista debería ser solo un FILTRO sobre esa base
   (territorio, temas, actores, medios, palabras clave) más su propio brief y su vista.
   No recolectar por radar. Hoy esto es un prototipo en localStorage; el paso real
   necesita servidor, usuarios y separación estricta entre clientes. */
export interface Radar {
  id: string;
  nombre: string;
  /** Persona o marca de la que trata el radar: el centro del mapa de actores. */
  protagonista?: string;
  /** Apodo, nombre corto o cuenta del protagonista. Cuentan como nivel «Directa». */
  otrosNombres: string[];
  creado: string;
  /** Texto para mostrar, p. ej. «Bogotá D. C.». */
  territorio: string;
  /** Códigos de departamento (ver `departamentos`). Vacío = «sin dato». */
  territorioIds: string[];
  objetivo: string;
  tamano: string;
  roles: string;
  temas: string[];
  actores: string[];
  /** Solo para administradores. Relación de cada actor con el protagonista; sin entrada = «solo seguimiento». */
  relaciones: Record<string, Relacion>;
  /** Medios elegidos con su canal: «medio:canal», p. ej. «noticias-uno:youtube». */
  lecturas: string[];
  /** Medios que el administrador agregó a mano, con su enlace. */
  mediosPropios: MedioPropio[];
  /** Solo para administradores: nunca se muestran en la vista de usuario. */
  claves: string[];
  tono: string;
  postura: string;
  briefs: string;
  /** Qué ve el usuario de este radar: secciones, funciones, orden e identidad. */
  vista: VistaRadar;
  /** Radar de muestra que trae el prototipo. */
  ejemplo?: boolean;
}
export const radarEjemplo: Radar = {
  id: "ejemplo",
  nombre: "Radar de ejemplo · Bogotá",
  protagonista: "Andrea (ejemplo)",
  /* Para que el nivel «Directa» se vea en la demo: las notas de ejemplo dicen «Andrea». */
  otrosNombres: ["Andrea"],
  creado: "2026-11-24",
  territorio: "Bogotá D. C.",
  territorioIds: ["bogota"],
  objetivo: "Campaña electoral",
  tamano: "Local: Bogotá, toda la ciudad",
  roles: "Asesor político",
  temas: ["Seguridad", "Movilidad", "Salud"],
  /* Actores que sí aparecen en las noticias de ejemplo, para que el mapa tenga datos. */
  actores: ["Concejo de Bogotá", "Ministerio de Hacienda", "Gobernación del Cauca", "Ministerio de Salud", "Registraduría Nacional", "Banco de la República"],
  relaciones: { "Concejo de Bogotá": "entidad" },
  lecturas: ["el-tiempo:prensa", "la-silla-vacia:prensa", "noticias-uno:youtube"],
  mediosPropios: [],
  claves: ["seguridad", "Bogotá", "comercio"],
  tono: "Firme",
  postura: "Gestión con resultados medibles; tono firme y sin ataques personales.",
  briefs: "Brief mañana",
  vista: vistaInicial(brief.cliente),
  ejemplo: true,
};

/* Formato v2: { radares, activo }, con el radar de ejemplo incluido (así su vista
   también se puede editar). La clave v1 NO se toca: si se vuelve a la versión
   anterior, esa versión la sigue leyendo (ver design.md, decisión 4). */
const CLAVE_RADARES = "trafiker-radares-v2";
const CLAVE_RADARES_V1 = "trafiker-radares-v1";

const texto = (x: unknown) => (typeof x === "string" ? x : "");
const lista = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);

/** Solo relaciones válidas de actores que siguen en el radar; lo demás es «solo seguimiento». */
function normalizarRelaciones(x: unknown, actores: string[]): Record<string, Relacion> {
  if (!x || typeof x !== "object") return {};
  return Object.fromEntries(Object.entries(x).filter(([a, rel]) => actores.includes(a) && esRelacion(rel) && rel !== "seguimiento")) as Record<string, Relacion>;
}

/** Completa un radar guardado: lo que falte queda vacío («sin dato»), nunca inventado. */
function normalizarRadar(r: Partial<Radar>, vistaVieja?: Partial<VistaRadar>): Radar {
  const protagonista = texto(r.protagonista);
  return {
    id: texto(r.id),
    nombre: texto(r.nombre),
    protagonista,
    otrosNombres: lista(r.otrosNombres),
    creado: texto(r.creado),
    territorio: texto(r.territorio),
    /* Radares de antes de este cambio: el territorio se convierte desde su texto, o queda «sin dato». */
    territorioIds: Array.isArray(r.territorioIds) ? lista(r.territorioIds) : territorioDesdeTexto(texto(r.territorio)),
    objetivo: texto(r.objetivo),
    tamano: texto(r.tamano),
    roles: texto(r.roles),
    temas: lista(r.temas),
    actores: lista(r.actores),
    relaciones: normalizarRelaciones(r.relaciones, lista(r.actores)),
    lecturas: lista(r.lecturas),
    mediosPropios: Array.isArray(r.mediosPropios) ? r.mediosPropios.filter((m) => m && typeof m.nombre === "string") : [],
    claves: lista(r.claves),
    tono: texto(r.tono),
    postura: texto(r.postura),
    briefs: texto(r.briefs),
    vista: normalizarVista(r.vista ?? vistaVieja, protagonista),
    ejemplo: r.ejemplo === true || undefined,
  };
}

/**
 * Convierte el formato v1 al v2, sin escribir nada. Cada radar viejo recibe la
 * vista global que el administrador había configurado (clave trafiker-vista-v1);
 * si no había, la vista de partida.
 */
function convertirDesdeV1(rawV1: string | null, rawVista: string | null): string | null {
  if (!rawV1) return null;
  try {
    const g = JSON.parse(rawV1);
    const vieja = JSON.parse(rawVista ?? "{}")?.vista;
    const vistaVieja: Partial<VistaRadar> | undefined =
      vieja && typeof vieja === "object"
        ? {
            cliente: texto(vieja.cliente),
            apagadas: [
              ...ordenInicial.filter((s) => s !== "/hoy" && !lista(vieja.pestanas).includes(s)),
              ...ordenHoyInicial.filter((b) => vieja.bloquesHoy?.[b] === false).map((b) => `hoy:${b}` as const),
            ],
          }
        : undefined;
    const viejos: Partial<Radar>[] = Array.isArray(g?.radares) ? g.radares.filter((r: Partial<Radar>) => r && r.id && r.nombre && !r.ejemplo) : [];
    const ejemplo = { ...radarEjemplo, vista: vistaVieja ? normalizarVista(vistaVieja, brief.cliente) : radarEjemplo.vista };
    return JSON.stringify({ radares: [ejemplo, ...viejos.map((r) => normalizarRadar(r, vistaVieja))], activo: g?.activo });
  } catch {
    return null;
  }
}

/** Lo guardado en v2; si todavía no existe, lo convertido desde v1 (sin escribirlo). */
const leerRadaresGuardados = () => leer(CLAVE_RADARES) ?? convertirDesdeV1(leer(CLAVE_RADARES_V1), leer(CLAVE_VISTA));

/** Guarda la lista. Devuelve false si el navegador no tiene espacio (p. ej. por los logos). */
function guardarRadares(radares: Radar[], activo: string): boolean {
  try {
    localStorage.setItem(CLAVE_RADARES, JSON.stringify({ radares, activo }));
    return true;
  } catch {
    toast.error("No se pudo guardar", { description: "El navegador se quedó sin espacio. Prueba con un logo más liviano o elimina un radar." });
    return false;
  } finally {
    avisar();
  }
}

/* El radar de ejemplo guardado antes de este cambio recibe los datos de la demo
   que le falten (otros nombres y relaciones). Los radares de la usuaria no: los suyos quedan vacíos. */
const camposDemo: Partial<Radar> = { otrosNombres: radarEjemplo.otrosNombres, relaciones: radarEjemplo.relaciones };

function interpretarRadares(raw: string | null): { radares: Radar[]; activo: string } {
  try {
    const g = raw ? JSON.parse(raw) : null;
    const guardados: Radar[] = Array.isArray(g?.radares) ? g.radares.filter((r: Radar) => r && r.id && r.nombre).map((r: Radar) => normalizarRadar(r.ejemplo ? { ...camposDemo, ...r } : r)) : [];
    const ejemplo = guardados.find((r) => r.ejemplo) ?? radarEjemplo;
    const radares = [ejemplo, ...guardados.filter((r) => !r.ejemplo)];
    const activo = radares.some((r) => r.id === g?.activo) ? g.activo : radares[radares.length - 1].id;
    return { radares, activo };
  } catch {
    return { radares: [radarEjemplo], activo: radarEjemplo.id };
  }
}

/* ───────── Marcas de calibración ─────────
   Aparte de los radares (Design de calibracion-criterio, decisión 1): el radar es
   el filtro; las marcas son el juicio de una persona sobre notas concretas. Son
   parte PRIVADA de su radar: solo se exponen las del radar activo. */
const CLAVE_CALIBRACION = "trafiker-calibracion-v1";
/** Mientras no haya usuarios (cambio 5), toda marca la hace «administración». */
const QUIEN_MARCA = "administración";
const sinMarcas: Marcas = {};
const leerCalibracion = () => leer(CLAVE_CALIBRACION);

/** { radarId: { notaId: Marca } }, descartando lo que no tenga la forma esperada. */
function interpretarCalibracion(raw: string | null): Record<string, Marcas> {
  try {
    const g = raw ? JSON.parse(raw) : null;
    if (!g || typeof g !== "object") return {};
    const todas: Record<string, Marcas> = {};
    for (const [radarId, marcas] of Object.entries(g)) {
      if (!marcas || typeof marcas !== "object") continue;
      const validas: Marcas = {};
      for (const [notaId, m] of Object.entries(marcas as Record<string, Partial<Marca>>)) {
        if (m && esValorMarca(m.marca)) validas[notaId] = { marca: m.marca, por: typeof m.por === "string" ? m.por : QUIEN_MARCA, fecha: typeof m.fecha === "string" ? m.fecha : "" };
      }
      todas[radarId] = validas;
    }
    return todas;
  } catch {
    return {};
  }
}

function guardarCalibracion(todas: Record<string, Marcas>) {
  try {
    localStorage.setItem(CLAVE_CALIBRACION, JSON.stringify(todas));
  } catch {
    toast.error("No se pudo guardar la marca", { description: "El navegador se quedó sin espacio." });
  } finally {
    avisar();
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
  /** ¿Se ve esta sección o función en el modo actual y en el radar activo? Admin: todo. */
  puedeUsar: (id: IdElemento) => boolean;
  /** true si el elemento está apagado para el usuario del radar activo (para marcarlo al admin). */
  ocultoParaUsuario: (id: IdElemento) => boolean;
  radares: Radar[];
  radarActivo: Radar;
  setRadarActivo: (id: string) => void;
  /** Guarda un radar nuevo y lo deja activo. false si no hubo espacio. */
  guardarRadar: (r: Radar) => boolean;
  /** Cambia campos de un radar existente. false si no hubo espacio. */
  actualizarRadar: (id: string, cambios: Partial<Radar>) => boolean;
  eliminarRadar: (id: string) => void;
  /** Marcas de calibración del radar activo (nunca las de otro radar). */
  marcas: Marcas;
  /** Marca una nota en el radar activo; null borra la marca. */
  marcar: (notaId: string, valor: ValorMarca | null) => void;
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
  const modo = interpretarModo(useSyncExternalStore(suscribir, leerModoGuardado, () => null));
  const setModo = useCallback((m: Modo) => guardarModo(m), []);
  const crudoRadares = useSyncExternalStore(suscribir, leerRadaresGuardados, () => null);
  const { radares, activo } = useMemo(() => interpretarRadares(crudoRadares), [crudoRadares]);
  const radarActivo = radares.find((r) => r.id === activo) ?? radares[0];
  /* La primera vez con esta versión, deja escrito en v2 lo convertido desde v1 (una sola vez). */
  useEffect(() => {
    if (leer(CLAVE_RADARES) === null && leer(CLAVE_RADARES_V1) !== null) {
      const { radares: r, activo: a } = interpretarRadares(leerRadaresGuardados());
      guardarRadares(r, a);
    }
  }, []);
  const setRadarActivo = useCallback((id: string) => void guardarRadares(radares, id), [radares]);
  const guardarRadar = useCallback((r: Radar) => guardarRadares([...radares, r], r.id), [radares]);
  const actualizarRadar = useCallback(
    (id: string, cambios: Partial<Radar>) => guardarRadares(radares.map((r) => (r.id === id ? { ...r, ...cambios, id: r.id, ejemplo: r.ejemplo } : r)), activo),
    [radares, activo],
  );
  const crudoCalibracion = useSyncExternalStore(suscribir, leerCalibracion, () => null);
  const calibracion = useMemo(() => interpretarCalibracion(crudoCalibracion), [crudoCalibracion]);
  const marcas = calibracion[radarActivo.id] ?? sinMarcas;
  const marcar = useCallback(
    (notaId: string, valor: ValorMarca | null) => {
      const delRadar = { ...(calibracion[radarActivo.id] ?? {}) };
      if (valor) delRadar[notaId] = { marca: valor, por: QUIEN_MARCA, fecha: new Date().toISOString() };
      else delete delRadar[notaId];
      guardarCalibracion({ ...calibracion, [radarActivo.id]: delRadar });
    },
    [calibracion, radarActivo.id],
  );
  const eliminarRadar = useCallback(
    (id: string) => {
      const borrado = radares.some((r) => r.id === id && !r.ejemplo);
      if (!guardarRadares(radares.filter((r) => r.id !== id || r.ejemplo), activo === id ? radarEjemplo.id : activo) || !borrado) return;
      /* Sus marcas se van con él; las de los demás radares quedan intactas. */
      const todas = interpretarCalibracion(leerCalibracion());
      if (id in todas) {
        delete todas[id];
        guardarCalibracion(todas);
      }
    },
    [radares, activo],
  );
  const ocultoParaUsuario = useCallback((id: IdElemento) => !visibleParaUsuario(radarActivo.vista, id), [radarActivo.vista]);
  const puedeUsar = useCallback((id: IdElemento) => modo === "admin" || !ocultoParaUsuario(id), [modo, ocultoParaUsuario]);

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
      puedeUsar,
      ocultoParaUsuario,
      radares,
      radarActivo,
      setRadarActivo,
      guardarRadar,
      actualizarRadar,
      eliminarRadar,
      marcas,
      marcar,
    }),
    [campanaId, tema, alternarTema, noticiaAbierta, ideas, moverIdea, convertirEnIdea, paletaAbierta, ayudaAbierta, modo, setModo, puedeUsar, ocultoParaUsuario, radares, radarActivo, setRadarActivo, guardarRadar, actualizarRadar, eliminarRadar, marcas, marcar],
  );

  return (
    <Ctx.Provider value={valor}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </Ctx.Provider>
  );
}
