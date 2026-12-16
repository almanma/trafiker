"use client";

import { MotionConfig } from "framer-motion";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { campanas } from "@/mocks/campanas";
import { ideas as ideasIniciales } from "@/mocks/ideas";
import { brief, noticiaPorId } from "@/mocks/noticias";
import type { ColumnaIdea, Idea } from "@/mocks/tipos";
import type { ClienteAgencia, IndiceNotas, MedioIdentidad, NotaIndice } from "@/datos/tipos";
import { notasDelRadar } from "@/dominio/seleccion";
import { buscadorDeMedios } from "@/dominio/medios";
import { archivarRadar as archivarEnServidor, convertirEnIdea as convertirEnServidor, crearCliente, guardarRadar as guardarEnServidor, restaurarRadar as restaurarEnServidor } from "@/servicios/acciones";
import { ordenarIdeas } from "@/dominio/ideas";
import type { MotivoFallo } from "@/servicios/radares";
import type { MedioPropio } from "@/app/onboarding/PasoMedios";
import { esRelacion, territorioDesdeTexto, type Relacion } from "@/dominio/criterio";
import { esValorMarca, QUIEN_MARCA_EJEMPLO, type Marca, type Marcas, type ValorMarca } from "@/dominio/calibracion";
import { COOKIE_RADAR } from "@/lib/radarActivo";
import type { Cuenta } from "@/lib/cuenta";
import { normalizarVista, ordenHoyInicial, ordenInicial, visibleParaUsuario, type IdElemento, type VistaRadar } from "./catalogo";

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
  /** Archivado: no sale en el selector; se puede restaurar. Solo lo ve una administradora. */
  archivado?: boolean;
  /** Con base de datos: cliente al que pertenece el radar. */
  clienteId?: string;
  /** Con base de datos: versión leída (`updated_at`), para no pisar lo que guardó otra persona. */
  version?: string;
  /** Con base de datos, solo para administradoras: quién calibra el radar (id de su cuenta). null = nadie. */
  responsableCalibracion?: string | null;
}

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
    /* El radar de ejemplo nunca queda archivado. */
    archivado: (r.archivado === true && r.ejemplo !== true) || undefined,
  };
}

/**
 * Convierte el formato v1 al v2, sin escribir nada. Cada radar viejo recibe la
 * vista global que el administrador había configurado (clave trafiker-vista-v1);
 * si no había, la vista de partida.
 */
function convertirDesdeV1(rawV1: string | null, rawVista: string | null, radarEjemplo: Radar): string | null {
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
const leerRadaresGuardados = (radarEjemplo: Radar) => leer(CLAVE_RADARES) ?? convertirDesdeV1(leer(CLAVE_RADARES_V1), leer(CLAVE_VISTA), radarEjemplo);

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
function interpretarRadares(raw: string | null, radarEjemplo: Radar): { radares: Radar[]; activo: string } {
  const camposDemo: Partial<Radar> = { otrosNombres: radarEjemplo.otrosNombres, relaciones: radarEjemplo.relaciones };
  try {
    const g = raw ? JSON.parse(raw) : null;
    const guardados: Radar[] = Array.isArray(g?.radares) ? g.radares.filter((r: Radar) => r && r.id && r.nombre).map((r: Radar) => normalizarRadar(r.ejemplo ? { ...camposDemo, ...r } : r)) : [];
    const ejemplo = guardados.find((r) => r.ejemplo) ?? radarEjemplo;
    const radares = [ejemplo, ...guardados.filter((r) => !r.ejemplo)];
    /* El activo nunca es un radar archivado: si lo era, pasa al último radar activo. */
    const activos = radares.filter((r) => !r.archivado);
    const activo = activos.some((r) => r.id === g?.activo) ? g.activo : activos[activos.length - 1].id;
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
/** Con mocks (sin cuentas), toda marca la hace «administración». Con la base, las marcas no pasan por aquí. */
const QUIEN_MARCA = QUIEN_MARCA_EJEMPLO;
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
  /** Con mocks: las ideas del radar activo, en la memoria de la página. Con la base, Ideas las lee del servidor. */
  ideas: Idea[];
  /** Con mocks: mueve una idea en la memoria de la página. */
  moverIdea: (id: string, columna: ColumnaIdea) => void;
  /** Crea una idea desde una noticia del radar activo: con la base, la guarda la base (D3). */
  convertirEnIdea: (noticiaId: string) => void;
  paletaAbierta: boolean;
  setPaletaAbierta: (v: boolean) => void;
  ayudaAbierta: boolean;
  setAyudaAbierta: (v: boolean) => void;
  modo: Modo;
  setModo: (m: Modo) => void;
  /** Cuenta con sesión (DATA_SOURCE=supabase). null con mocks: no hay cuentas. */
  cuenta: Cuenta | null;
  /** ¿Se ve esta sección o función en el modo actual y en el radar activo? Admin: todo. */
  puedeUsar: (id: IdElemento) => boolean;
  /** true si el elemento está apagado para el usuario del radar activo (para marcarlo al admin). */
  ocultoParaUsuario: (id: IdElemento) => boolean;
  /** Radares activos (los del selector). */
  radares: Radar[];
  /** Radares archivados: no salen en el selector; se pueden restaurar. */
  radaresArchivados: Radar[];
  radarActivo: Radar;
  setRadarActivo: (id: string) => void;
  /** true con DATA_SOURCE=supabase: los radares se guardan en la base para todo el equipo. */
  enBase: boolean;
  /** Con la base: clientes de la agencia, para el asistente. Con mocks, ninguno. */
  clientes: ClienteAgencia[];
  /** Medios (solo su identidad): los de la base o, con mocks, los de ejemplo. Ver `useMedios`. */
  medios: Medios;
  /** Con mocks: notas del día del radar activo, para la paleta. Con la base, la paleta las pide al abrirse. */
  notasDelDia: NotaIndice[];
  /**
   * Guarda un radar nuevo y lo deja activo. Con la base, `cliente` dice de quién es:
   * uno que ya existe (`id`) o uno nuevo (`nuevo`, su nombre). false si no se guardó.
   */
  guardarRadar: (r: Radar, cliente?: { id?: string; nuevo?: string }) => Promise<boolean>;
  /**
   * Guarda cambios de un radar existente. Si `cambios.version` viene, es la versión
   * que se abrió (para no pisar lo que guardó otra persona). `alCargarGuardada`:
   * qué hacer si hay conflicto y se elige «Cargar la versión guardada».
   */
  actualizarRadar: (id: string, cambios: Partial<Radar>, opciones?: { alCargarGuardada?: () => void }) => Promise<ResultadoGuardar>;
  /** Archiva un radar (no el de ejemplo). Conserva todo, también sus marcas. */
  archivarRadar: (id: string) => Promise<boolean>;
  restaurarRadar: (id: string) => Promise<boolean>;
  /** «Configurar vista» avisa aquí si tiene cambios sin guardar (para preguntar antes de salir). */
  marcarSinGuardar: (hay: boolean) => void;
  /** Si hay cambios sin guardar, pregunta antes de salir. true = se puede seguir. */
  confirmarSalida: () => boolean;
  /** Marcas de calibración del radar activo (nunca las de otro radar). */
  marcas: Marcas;
  /** Marca una nota en el radar activo; null borra la marca. */
  marcar: (notaId: string, valor: ValorMarca | null) => void;
}

export interface Medios {
  lista: MedioIdentidad[];
  /** El medio de un código. Si no está, su código y la línea «a validar». */
  medio: (id: string) => MedioIdentidad;
}

const Ctx = createContext<EstadoApp | null>(null);

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp fuera de ProveedorApp");
  return c;
}

const sinMedios: MedioIdentidad[] = [];
const sinIndice: IndiceNotas = { listo: true, notas: [] };

/** Los medios que llegan del servidor, para cualquier componente. */
export function useMedios() {
  return useApp().medios;
}

function suscribirTema(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
const leerTema = (): Tema => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");

export type ResultadoGuardar = { ok: true } | { ok: false; motivo: MotivoFallo };

/** Si la conexión falla, la acción del servidor lanza un error: se trata como «fallo». */
async function llamar<T>(accion: () => Promise<T>): Promise<T | { ok: false; motivo: "fallo"; mensaje: string }> {
  try {
    return await accion();
  } catch {
    return { ok: false, motivo: "fallo", mensaje: "No hubo respuesta del servidor. Revisa la conexión e inténtalo otra vez." };
  }
}

/** Avisa por qué no se guardó. Lo que se estaba editando sigue en pantalla. */
function avisarFallo(r: { motivo: MotivoFallo; mensaje: string }, alCargarGuardada?: () => void) {
  if (r.motivo === "conflicto") {
    toast.error("Otra persona guardó este radar mientras lo editabas", {
      description: "Tus cambios no se guardaron para no pisar los suyos.",
      duration: 20_000,
      action: alCargarGuardada ? { label: "Cargar la versión guardada", onClick: alCargarGuardada } : undefined,
    });
    return;
  }
  toast.error("No se pudo guardar", { description: r.mensaje });
}

/** Cambios guardados en la base que la pantalla muestra mientras el servidor vuelve a leer. */
type CambioLocal = { radar: Radar; desde?: string };

/**
 * `radarEjemplo`: el radar de muestra (mocks) o, con la base, uno vacío de respaldo.
 * Llega desde el servidor para que el código del navegador no traiga sus palabras clave.
 * `radaresServidor`: con DATA_SOURCE=supabase, los radares de la cuenta (null con mocks).
 * `activoInicial`: el radar activo guardado en la cookie, si sigue siendo de la cuenta.
 */
export function ProveedorApp({
  children,
  cuenta = null,
  radarEjemplo,
  radaresServidor = null,
  activoInicial,
  clientesServidor = [],
  mediosServidor = sinMedios,
  indiceServidor = sinIndice,
}: {
  children: ReactNode;
  cuenta?: Cuenta | null;
  radarEjemplo: Radar;
  radaresServidor?: Radar[] | null;
  activoInicial?: string;
  clientesServidor?: ClienteAgencia[];
  mediosServidor?: MedioIdentidad[];
  /** Con mocks: índice de las notas del día para la paleta (ver `IndiceNotas`). */
  indiceServidor?: IndiceNotas;
}) {
  const router = useRouter();
  const [campanaId, setCampanaId] = useState(campanas[0].id);
  const tema = useSyncExternalStore(suscribirTema, leerTema, () => "light" as Tema);
  const [noticiaAbierta, abrirNoticia] = useState<string | null>(null);
  /* Con mocks, las ideas de ejemplo son del radar de ejemplo de Bogotá, como en la base (D8). */
  const [ideasLocales, setIdeas] = useState<(Idea & { radarId: string })[]>(() => ideasIniciales.map((i) => ({ ...i, radarId: radarEjemplo.id })));
  const [paletaAbierta, setPaletaAbierta] = useState(false);
  const [ayudaAbierta, setAyudaAbierta] = useState(false);
  /* Una cuenta de cliente siempre ve la vista de usuario: el rol sale de la base, no del navegador. */
  const esCliente = cuenta?.rol === "cliente";
  const modoGuardado = interpretarModo(useSyncExternalStore(suscribir, leerModoGuardado, () => null));
  const modo: Modo = esCliente ? "usuario" : modoGuardado;
  const setModo = useCallback((m: Modo) => void (esCliente || guardarModo(m)), [esCliente]);
  /* Con la base, los radares vienen del servidor; con mocks, del navegador (localStorage). */
  const enBase = radaresServidor !== null;
  const leerGuardados = useCallback(() => leerRadaresGuardados(radarEjemplo), [radarEjemplo]);
  const crudoRadares = useSyncExternalStore(suscribir, leerGuardados, () => null);
  const locales = useMemo(() => interpretarRadares(crudoRadares, radarEjemplo), [crudoRadares, radarEjemplo]);
  const [activoBase, setActivoBase] = useState(() => radaresServidor?.find((r) => r.id === activoInicial && !r.archivado)?.id ?? radaresServidor?.find((r) => !r.archivado)?.id ?? radarEjemplo.id);
  /* Con la base: lo recién guardado se muestra en el acto, hasta que el servidor
     devuelve la lista nueva (cuando su versión ya no es la de antes de guardar). */
  const [cambiosLocales, setCambiosLocales] = useState<Record<string, CambioLocal>>({});
  const todos = useMemo(() => {
    if (!enBase) return locales.radares;
    const delServidor = radaresServidor.map((r) => {
      const c = cambiosLocales[r.id];
      return c && c.desde === r.version ? c.radar : r;
    });
    const nuevos = Object.values(cambiosLocales).filter((c) => c.desde === undefined && !radaresServidor.some((r) => r.id === c.radar.id));
    return [...delServidor, ...nuevos.map((c) => c.radar)];
  }, [enBase, radaresServidor, cambiosLocales, locales.radares]);
  const radaresArchivados = useMemo(() => todos.filter((r) => r.archivado), [todos]);
  const radares = useMemo(() => {
    const activos = todos.filter((r) => !r.archivado);
    return activos.length ? activos : [radarEjemplo];
  }, [todos, radarEjemplo]);
  const activo = enBase ? activoBase : locales.activo;
  const radarActivo = radares.find((r) => r.id === activo) ?? radares[0];
  const recordar = useCallback((radar: Radar) => {
    const desde = radaresServidor?.find((r) => r.id === radar.id)?.version;
    setCambiosLocales((c) => ({ ...c, [radar.id]: { radar, desde } }));
  }, [radaresServidor]);
  /* Con sesión real: si el navegador muestra la pantalla desde su caché de «Atrás»
     (p. ej. después de Salir), se vuelve a pedir al servidor, que decide. */
  useEffect(() => {
    if (!cuenta) return;
    const alVolver = (e: PageTransitionEvent) => e.persisted && location.reload();
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, [cuenta]);
  /* La primera vez con esta versión, deja escrito en v2 lo convertido desde v1 (una sola vez). */
  useEffect(() => {
    if (enBase) return;
    if (leer(CLAVE_RADARES) === null && leer(CLAVE_RADARES_V1) !== null) {
      const { radares: r, activo: a } = interpretarRadares(leerRadaresGuardados(radarEjemplo), radarEjemplo);
      guardarRadares(r, a);
    }
  }, [enBase, radarEjemplo]);
  /* Cambios sin guardar en «Configurar vista»: antes de cambiar de radar, seguir un
     enlace del menú o cerrar la pestaña, se pregunta. */
  const sinGuardar = useRef(false);
  const marcarSinGuardar = useCallback((hay: boolean) => void (sinGuardar.current = hay), []);
  const confirmarSalida = useCallback(() => {
    if (!sinGuardar.current) return true;
    const salir = window.confirm("Hay cambios sin guardar en este radar. ¿Salir sin guardarlos?");
    if (salir) sinGuardar.current = false;
    return salir;
  }, []);
  useEffect(() => {
    const alCerrar = (e: BeforeUnloadEvent) => {
      if (sinGuardar.current) e.preventDefault();
    };
    /* En captura, antes que los enlaces de Next: si la persona dice que no, el clic no llega. */
    const alClic = (e: MouseEvent) => {
      if (!sinGuardar.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.origin !== location.origin || a.pathname === location.pathname) return;
      if (confirmarSalida()) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("beforeunload", alCerrar);
    document.addEventListener("click", alClic, true);
    return () => {
      window.removeEventListener("beforeunload", alCerrar);
      document.removeEventListener("click", alClic, true);
    };
  }, [confirmarSalida]);
  /** Con la base: el servidor arma Hoy con el radar de la cookie. */
  const activarEnBase = useCallback((id: string | null) => {
    document.cookie = id ? `${COOKIE_RADAR}=${encodeURIComponent(id)}; path=/; samesite=lax; max-age=31536000` : `${COOKIE_RADAR}=; path=/; max-age=0`;
    setActivoBase(id ?? radarEjemplo.id);
  }, [radarEjemplo.id]);
  const setRadarActivo = useCallback(
    (id: string) => {
      if (id !== activo && !confirmarSalida()) return;
      if (!enBase) return void guardarRadares(todos, id);
      activarEnBase(id);
      router.refresh();
    },
    [enBase, todos, activo, router, activarEnBase, confirmarSalida],
  );
  const guardarRadar = useCallback(
    async (r: Radar, cliente: { id?: string; nuevo?: string } = {}) => {
      if (!enBase) return guardarRadares([...todos, r], r.id);
      let clienteId = cliente.id;
      if (!clienteId && cliente.nuevo) {
        const c = await llamar(() => crearCliente(cliente.nuevo!));
        if (!c.ok) return avisarFallo(c), false;
        clienteId = c.id;
      }
      const res = await llamar(() => guardarEnServidor(r, { clienteId }));
      if (!res.ok) return avisarFallo(res), false;
      if (!res.recalculado) toast.warning("Guardado, pero Hoy todavía no se actualizó", { description: "Se vuelve a intentar la próxima vez que guardes el radar." });
      setCambiosLocales((c) => ({ ...c, [res.id]: { radar: { ...r, id: res.id, clienteId, version: res.version } } }));
      activarEnBase(res.id);
      router.refresh();
      return true;
    },
    [enBase, todos, router, activarEnBase],
  );
  const actualizarRadar = useCallback(
    async (id: string, cambios: Partial<Radar>, opciones: { alCargarGuardada?: () => void } = {}): Promise<ResultadoGuardar> => {
      const actual = todos.find((r) => r.id === id);
      if (!actual) return { ok: false, motivo: "invalido" };
      const nuevo: Radar = { ...actual, ...cambios, id: actual.id, ejemplo: actual.ejemplo, archivado: actual.archivado, clienteId: actual.clienteId };
      if (!enBase) return guardarRadares(todos.map((r) => (r.id === id ? nuevo : r)), activo) ? { ok: true } : { ok: false, motivo: "fallo" };
      const res = await llamar(() => guardarEnServidor(nuevo, { version: cambios.version ?? actual.version }));
      if (!res.ok) {
        avisarFallo(res, () => {
          opciones.alCargarGuardada?.();
          router.refresh();
        });
        return { ok: false, motivo: res.motivo };
      }
      if (!res.recalculado) toast.warning("Guardado, pero Hoy todavía no se actualizó", { description: "Se vuelve a intentar la próxima vez que guardes el radar." });
      recordar({ ...nuevo, version: res.version });
      router.refresh();
      return { ok: true };
    },
    [enBase, todos, activo, router, recordar],
  );
  const cambiarArchivo = useCallback(
    async (id: string, archivar: boolean) => {
      const radar = todos.find((r) => r.id === id);
      /* Con mocks, el radar de ejemplo es el de la app: no se archiva. */
      if (!radar || (radar.ejemplo && !enBase)) return false;
      /* Si se archiva el activo, pasa al primer radar activo que quede (o a ninguno). */
      const siguiente = archivar && id === activo ? (todos.find((r) => !r.archivado && r.id !== id)?.id ?? null) : activo;
      if (!enBase) return guardarRadares(todos.map((r) => (r.id === id ? { ...r, archivado: archivar || undefined } : r)), siguiente ?? radarEjemplo.id);
      const res = await llamar(() => (archivar ? archivarEnServidor(id) : restaurarEnServidor(id)));
      if (!res.ok) return avisarFallo(res), false;
      recordar({ ...radar, archivado: archivar || undefined, version: res.version });
      if (siguiente !== activo) activarEnBase(siguiente);
      router.refresh();
      return true;
    },
    [enBase, todos, activo, radarEjemplo.id, router, recordar, activarEnBase],
  );
  const archivarRadar = useCallback((id: string) => cambiarArchivo(id, true), [cambiarArchivo]);
  const restaurarRadar = useCallback((id: string) => cambiarArchivo(id, false), [cambiarArchivo]);
  const notasDelDia = useMemo<NotaIndice[]>(
    () => (indiceServidor.listo ? indiceServidor.notas : notasDelRadar(indiceServidor.notas, null, radarActivo).map(({ nota }) => ({ id: nota.id, titular: nota.titular, tema: nota.tema }))),
    [indiceServidor, radarActivo],
  );
  const medios = useMemo<Medios>(() => ({ lista: mediosServidor, medio: buscadorDeMedios(mediosServidor) }), [mediosServidor]);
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
  const ocultoParaUsuario = useCallback((id: IdElemento) => !visibleParaUsuario(radarActivo.vista, id), [radarActivo.vista]);
  const puedeUsar = useCallback((id: IdElemento) => modo === "admin" || !ocultoParaUsuario(id), [modo, ocultoParaUsuario]);

  const alternarTema = useCallback(() => {
    const nuevo = leerTema() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nuevo);
    try {
      localStorage.setItem("trafiker-tema-v2", nuevo);
    } catch {}
  }, []);

  const ideas = useMemo(() => ordenarIdeas(ideasLocales.filter((i) => i.radarId === radarActivo.id)), [ideasLocales, radarActivo.id]);

  const moverIdea = useCallback((id: string, columna: ColumnaIdea) => {
    setIdeas((lista) => lista.map((i) => (i.id === id ? { ...i, columna } : i)));
  }, []);

  const convertirEnIdea = useCallback((noticiaId: string) => {
    if (enBase) {
      void convertirEnServidor(radarActivo.id, noticiaId).then(
        (r) => {
          if (!r.ok) return void toast.error("No se pudo crear la idea", { description: r.mensaje });
          toast.success("Idea creada en Sugerida", { description: r.idea.titulo });
          router.refresh();
        },
        () => toast.error("No se pudo crear la idea", { description: "Revisa la conexión y vuelve a intentarlo." }),
      );
      return;
    }
    const n = noticiaPorId[noticiaId];
    if (!n) return;
    const nueva: Idea & { radarId: string } = {
      radarId: radarActivo.id,
      creada: new Date().toISOString(),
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
  }, [enBase, radarActivo.id, router]);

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
      cuenta,
      puedeUsar,
      ocultoParaUsuario,
      radares,
      radaresArchivados,
      radarActivo,
      setRadarActivo,
      enBase,
      clientes: clientesServidor,
      medios,
      notasDelDia,
      guardarRadar,
      actualizarRadar,
      archivarRadar,
      restaurarRadar,
      marcarSinGuardar,
      confirmarSalida,
      marcas,
      marcar,
    }),
    [campanaId, tema, alternarTema, noticiaAbierta, ideas, moverIdea, convertirEnIdea, paletaAbierta, ayudaAbierta, modo, setModo, cuenta, puedeUsar, ocultoParaUsuario, radares, radaresArchivados, radarActivo, setRadarActivo, enBase, clientesServidor, medios, notasDelDia, guardarRadar, actualizarRadar, archivarRadar, restaurarRadar, marcarSinGuardar, confirmarSalida, marcas, marcar],
  );

  return (
    <Ctx.Provider value={valor}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </Ctx.Provider>
  );
}
