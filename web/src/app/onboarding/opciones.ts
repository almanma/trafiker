/** Opciones de las preguntas de "Configurar campaña / radar". */

/** Paso 1: para qué se usa el radar. */
export const objetivos = [
  "Campaña electoral",
  "Gestión de gobierno",
  "Reputación de una persona o marca",
  "Cubrimiento periodístico",
  "Investigación o academia",
  "Inteligencia de mercado",
  "Asuntos públicos y regulación",
];

/** Paso 1.2: rol del actor. */
export const profesiones = [
  "Político o candidato",
  "Asesor político",
  "Periodista",
  "Investigador",
  "Académico",
  "Abogado",
  "Consultor",
  "Comunicador",
  "Analista",
  "Funcionario público",
  "Activista u ONG",
  "Estudiante",
];
export const actividades = [
  "Marketing y publicidad",
  "Comunicaciones y relaciones públicas",
  "Comercio exterior",
  "Medios de comunicación",
  "Consultoría",
  "Servicios financieros",
  "Tecnología",
  "Energía y minería",
  "Construcción e infraestructura",
  "Salud",
  "Educación",
  "Agroindustria",
  "Transporte y logística",
  "Gremio o asociación",
  "ONG o fundación",
  "Partido o movimiento político",
  "Entidad pública",
];

/**
 * Paso 2: canal por el que se sigue un medio. Sin TV: un radar no se conecta
 * a la televisión; sí a prensa (web), radio, YouTube, difusiones y redes.
 */
export type Formato = "prensa" | "radio" | "youtube" | "telegram" | "whatsapp" | "redes";
export const nombreFormato: Record<Formato, string> = {
  prensa: "Prensa",
  radio: "Radio",
  youtube: "YouTube",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  redes: "Redes sociales",
};

/** Medios de la lista que además emiten en radio. */
const conRadio = new Set(["caracol", "rcn"]);
/**
 * Canales que se ofrecen para cada medio. Marcar uno es decir «lo sigo por ahí»;
 * cada canal marcado es una lectura aparte: «Noticias Uno (prensa)», «Noticias Uno (YouTube)».
 */
export const formatosDe = (id: string): Formato[] => ["prensa", ...(conRadio.has(id) ? (["radio"] as const) : []), "youtube", "telegram", "whatsapp", "redes"];

export type Alcance = "local" | "regional" | "nacional" | "internacional";
export const nombreAlcance: Record<Alcance, string> = { local: "Local", regional: "Regional", nacional: "Nacional", internacional: "Internacional" };

/** Paso 3: temas de interés (mínimo 3). */
export const MIN_TEMAS = 3;
export const gruposTemas: { grupo: string; temas: string[] }[] = [
  {
    grupo: "Agenda pública",
    temas: [
      "Seguridad", "Movilidad", "Salud", "Educación", "Economía", "Empleo", "Impuestos", "Corrupción", "Servicios públicos",
      "Medio ambiente", "Vivienda", "Justicia", "Elecciones", "Congreso", "Paz y conflicto", "Infraestructura", "Comercio exterior", "Tecnología",
    ],
  },
  { grupo: "Cultura general y entretenimiento", temas: ["Cultura", "Pop", "Farándula", "Chismes", "Deportes", "Música", "Cine y series", "Virales en redes"] },
  { grupo: "Academia", temas: ["Academia", "Ciencia", "Universidades", "Investigación"] },
];

/** Paso 4: la postura admite máximo ¼ de página. */
export const MAX_POSTURA = 500;

/** Paso 4: tono buscado. */
export const tonos = ["Firme", "Conciliador", "Técnico", "Cercano", "Crítico", "Institucional"];

/** Paso 5: briefs del día. */
export type IdBrief = "manana" | "tarde" | "noche";
export const briefs: { id: IdBrief; nombre: string; horario: string }[] = [
  { id: "manana", nombre: "Brief mañana", horario: "5:00 a. m. – 11:30 a. m." },
  { id: "tarde", nombre: "Brief tarde", horario: "11:31 a. m. – 4:30 p. m." },
  { id: "noche", nombre: "Brief noche", horario: "4:31 p. m. – 3:00 a. m." },
];
