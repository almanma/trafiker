/**
 * Catálogo ÚNICO de lo que el administrador puede encender o apagar en cada
 * radar: secciones y, dentro de ellas, funciones. Todo lo que decide «¿se ve
 * esto?» (menú, paleta, atajos, enlaces, pestañas, botones, aviso por
 * dirección) pasa por `visibleParaUsuario`, para que ningún lugar decida
 * por su cuenta.
 */

export type IdSeccion = "/hoy" | "/matriz" | "/tendencias" | "/verificacion" | "/ideas" | "/fuentes";
export type BloqueHoy = "cifras" | "resumen" | "hechos" | "otros" | "fuentes";
export type IdFuncion =
  | `hoy:${BloqueHoy}`
  | "matriz:miradas"
  | "matriz:matriz"
  | "tendencias:medios"
  | "tendencias:trends"
  | "tendencias:semana"
  | "tendencias:mapa"
  | "ideas:convertir";
export type IdElemento = IdSeccion | IdFuncion;

export interface Funcion {
  id: IdFuncion;
  nombre: string;
  ayuda?: string;
  /**
   * true = es una vista de la sección (una pestaña o un bloque). Si una sección
   * tiene vistas y todas están apagadas, la sección no se muestra.
   * false = es un extra (un botón, un mapa dentro de una pestaña).
   */
  vista: boolean;
}

export interface Seccion {
  id: IdSeccion;
  nombre: string;
  funciones: Funcion[];
}

export const bloquesHoy: { id: BloqueHoy; nombre: string; ayuda: string }[] = [
  { id: "cifras", nombre: "Recuadros de cifras", ayuda: "Hechos clave, tendencias, ideas, medios, por verificar" },
  { id: "resumen", nombre: "Resumen ejecutivo", ayuda: "Los 3 puntos generados por IA" },
  { id: "hechos", nombre: "Hechos clave", ayuda: "6 noticias, 2 por tema" },
  { id: "otros", nombre: "Otros hechos", ayuda: "Lista compacta del resto" },
  { id: "fuentes", nombre: "Medios", ayuda: "Estado de cada medio" },
];

export const catalogo: Seccion[] = [
  {
    id: "/hoy",
    nombre: "Hoy",
    funciones: bloquesHoy.map((b) => ({ id: `hoy:${b.id}` as const, nombre: b.nombre, ayuda: b.ayuda, vista: true })),
  },
  {
    id: "/matriz",
    nombre: "Matriz",
    funciones: [
      { id: "matriz:miradas", nombre: "Mismo hecho, tres miradas", vista: true },
      { id: "matriz:matriz", nombre: "Matriz", ayuda: "Qué medio contó qué y con qué tono", vista: true },
    ],
  },
  {
    id: "/tendencias",
    nombre: "Tendencias",
    funciones: [
      { id: "tendencias:medios", nombre: "Señal de medios", ayuda: "Notas publicadas por tema", vista: true },
      { id: "tendencias:trends", nombre: "Google Trends", ayuda: "Interés de búsqueda", vista: true },
      { id: "tendencias:semana", nombre: "Semana", ayuda: "Esta semana contra la anterior, por tema y nivel", vista: true },
      { id: "tendencias:mapa", nombre: "Mapa de actores", ayuda: "Dentro de las pestañas de Tendencias", vista: false },
    ],
  },
  { id: "/verificacion", nombre: "Verificación", funciones: [] },
  {
    id: "/ideas",
    nombre: "Ideas",
    funciones: [{ id: "ideas:convertir", nombre: "Convertir en idea", ayuda: "Botón en el detalle de cada noticia y tecla E", vista: false }],
  },
  { id: "/fuentes", nombre: "Medios", funciones: [] },
];

const seccionPorId = Object.fromEntries(catalogo.map((s) => [s.id, s])) as Record<IdSeccion, Seccion>;
const madreDe = Object.fromEntries(catalogo.flatMap((s) => s.funciones.map((f) => [f.id, s.id]))) as Record<IdFuncion, IdSeccion>;
export const esSeccion = (id: IdElemento): id is IdSeccion => id in seccionPorId;

/** Lo que el administrador decide para la vista de usuario de UN radar. */
export interface VistaRadar {
  /** Nombre del cliente: saludo de Hoy y encabezado. */
  cliente: string;
  /** Logo del cliente como imagen incrustada (data URL). Opcional. */
  logo?: string;
  /** Orden de las secciones en el menú. Hoy siempre primera. */
  orden: IdSeccion[];
  /** Orden de los bloques de Hoy. */
  ordenHoy: BloqueHoy[];
  /** Secciones y funciones apagadas para el usuario. Lo que no está aquí, se ve. */
  apagadas: IdElemento[];
}

export const ordenInicial: IdSeccion[] = catalogo.map((s) => s.id);
export const ordenHoyInicial: BloqueHoy[] = bloquesHoy.map((b) => b.id);

/** Vista de partida: Hoy, Tendencias e Ideas; en Hoy, cifras, resumen y hechos. */
export function vistaInicial(cliente = ""): VistaRadar {
  /* «Convertir en idea» viene apagada: la administradora decide cuándo dársela a cada cliente. */
  return { cliente, orden: [...ordenInicial], ordenHoy: [...ordenHoyInicial], apagadas: ["/matriz", "/verificacion", "/fuentes", "hoy:otros", "hoy:fuentes", "ideas:convertir"] };
}

/** La vista con la que se crearon los radares de ejemplo, antes de que «Convertir en idea» viniera apagada: no cambia. */
export function vistaDeEjemplo(cliente = ""): VistaRadar {
  const v = vistaInicial(cliente);
  return { ...v, apagadas: v.apagadas.filter((x) => x !== "ideas:convertir") };
}

const LOGO_OK = /^data:image\/(png|jpeg|webp);base64,/;

/** Completa y limpia una vista guardada: nada inválido, nada faltante, Hoy primera. */
export function normalizarVista(v: Partial<VistaRadar> | undefined, cliente = ""): VistaRadar {
  const base = vistaInicial(cliente);
  if (!v) return base;
  const completar = <T,>(guardado: unknown, todos: T[]) => {
    const validos = Array.isArray(guardado) ? (guardado as T[]).filter((x, i, l) => todos.includes(x) && l.indexOf(x) === i) : [];
    return [...validos, ...todos.filter((x) => !validos.includes(x))];
  };
  const orden = completar(v.orden, ordenInicial).filter((s) => s !== "/hoy");
  const todos: IdElemento[] = [...ordenInicial, ...catalogo.flatMap((s) => s.funciones.map((f) => f.id))];
  return {
    cliente: typeof v.cliente === "string" ? v.cliente : base.cliente,
    logo: typeof v.logo === "string" && LOGO_OK.test(v.logo) ? v.logo : undefined,
    orden: ["/hoy", ...orden],
    ordenHoy: completar(v.ordenHoy, ordenHoyInicial),
    apagadas: Array.isArray(v.apagadas) ? v.apagadas.filter((x) => todos.includes(x) && x !== "/hoy") : base.apagadas,
  };
}

/**
 * ¿Ve el USUARIO este elemento en un radar con esta vista?
 * - Hoy siempre se ve.
 * - Una sección apagada apaga todas sus funciones.
 * - Una sección con vistas (pestañas o bloques) y todas apagadas no se ve; Hoy es la excepción.
 */
export function visibleParaUsuario(v: VistaRadar, id: IdElemento): boolean {
  if (esSeccion(id)) {
    if (id === "/hoy") return true;
    if (v.apagadas.includes(id)) return false;
    const vistas = seccionPorId[id].funciones.filter((f) => f.vista);
    return !vistas.length || vistas.some((f) => !v.apagadas.includes(f.id));
  }
  return visibleParaUsuario(v, madreDe[id]) && !v.apagadas.includes(id);
}

/** Sección a la que pertenece una dirección, si es una sección del radar. */
export function seccionDeRuta(pathname: string): IdSeccion | null {
  return ordenInicial.find((s) => pathname === s || pathname.startsWith(s + "/")) ?? null;
}
