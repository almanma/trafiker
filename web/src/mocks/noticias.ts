import { urlEjemplo } from "./medios";
import type { NotaComun } from "@/dominio/criterio";
import type { Articulo, Noticia, Tono } from "./tipos";

/* Noticias FICTICIAS y genéricas (sin personas reales). Solo para la UI. */

/** Artículo ficticio con enlace de ejemplo. Lo usan también las notas de la semana. */
export function a(medioId: string, titular: string, hora: string, tono: Tono, intensidad: 1 | 2 | 3): Articulo {
  const slug = titular
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 48);
  return { medioId, titular, hora, tono, intensidad, url: urlEjemplo(medioId, slug) };
}

export const noticias: Noticia[] = [
  {
    id: "cupo-endeudamiento-bogota",
    titular: "El Concejo de Bogotá aplaza otra vez el cupo de endeudamiento para la segunda línea del metro",
    resumen:
      "La plenaria no alcanzó quórum y el debate pasa al jueves. La Secretaría de Hacienda distrital advierte que el cronograma de licitación depende de esa aprobación.",
    resumenIA:
      "El Concejo no votó el cupo por falta de quórum. Hacienda distrital dice que la licitación depende del cupo; concejales de oposición piden más información sobre el costo total. Nueva sesión: jueves.",
    confianzaIA: 82,
    tema: "Movilidad",
    territorio: "Bogotá",
    territorioId: "bogota",
    alcance: "regional",
    tendencia: "sube",
    delta: 64,
    articulos: [
      a("noticias-uno", "Concejo frena cupo del metro: oposición exige ver las cuentas completas", "22:14", "contra", 2),
      a("la-silla-vacia", "Lo que hay detrás del quórum que no llegó en el Concejo", "23:02", "neutral", 3),
      a("semana", "Concejo deja en vilo la segunda línea del metro y crece la presión al Distrito", "21:40", "contra", 3),
      a("el-tiempo", "Sin quórum, el cupo de endeudamiento del metro vuelve a esperar", "21:55", "neutral", 3),
      a("el-espectador", "Cupo del metro: la plenaria se cae y el debate pasa al jueves", "22:30", "neutral", 2),
      a("cambio", "Concejales que no llegaron: así quedó la votación del metro", "23:40", "contra", 2),
      a("caracol", "Aplazan debate del cupo de endeudamiento para la segunda línea", "21:48", "neutral", 2),
      a("la-republica", "Retraso en cupo del metro podría mover el calendario de licitación", "05:10", "neutral", 2),
      a("el-colombiano", "Bogotá vuelve a aplazar decisión clave sobre su metro", "22:50", "neutral", 1),
    ],
    lineaDeTiempo: [
      { hora: "18:00", texto: "Inicia la plenaria con el cupo como primer punto." },
      { hora: "20:35", texto: "Se verifica el quórum: faltan cuatro concejales." },
      { hora: "21:10", texto: "La presidencia levanta la sesión y cita para el jueves." },
      { hora: "21:40", texto: "Primeras notas en medios nacionales." },
      { hora: "04:30", texto: "La Secretaría de Hacienda distrital publica un comunicado." },
    ],
    actores: [
      { nombre: "Concejo de Bogotá", rol: "Institución", menciones: 21 },
      { nombre: "Secretaría de Hacienda distrital", rol: "Gobierno local", menciones: 9 },
      { nombre: "Bancada de oposición en el Concejo", rol: "Oposición", menciones: 7 },
      { nombre: "Empresa Metro de Bogotá", rol: "Entidad", menciones: 5 },
    ],
    datosClave: [
      { dato: "Faltaron cuatro concejales para el quórum decisorio.", fuente: "El Tiempo", url: urlEjemplo("el-tiempo", "quorum-metro") },
      { dato: "El debate se reprograma para el jueves.", fuente: "Caracol", url: urlEjemplo("caracol", "aplazan-cupo") },
      { dato: "Hacienda distrital vincula la licitación a la aprobación del cupo.", fuente: "La República", url: urlEjemplo("la-republica", "cupo-licitacion") },
    ],
    tresMiradas: {
      izquierda: { medioId: "noticias-uno", titular: "Concejo frena cupo del metro: oposición exige ver las cuentas completas", resaltar: ["frena", "exige", "cuentas completas"] },
      centro: { medioId: "la-silla-vacia", titular: "Lo que hay detrás del quórum que no llegó en el Concejo", resaltar: ["detrás", "no llegó"] },
      derecha: { medioId: "semana", titular: "Concejo deja en vilo la segunda línea del metro y crece la presión al Distrito", resaltar: ["en vilo", "presión al Distrito"] },
    },
  },
  {
    id: "recorte-presupuestal",
    titular: "Hacienda anuncia un recorte al presupuesto de inversión y abre la discusión sobre la regla fiscal",
    resumen:
      "El Ministerio de Hacienda presentó un decreto de aplazamiento de gasto. Gremios lo ven necesario; congresistas de varias bancadas piden saber qué programas se afectan.",
    resumenIA:
      "Hacienda presentó un decreto que aplaza gasto de inversión. Los medios coinciden en el anuncio; difieren en si es prudencia fiscal o un golpe a programas sociales. Falta el detalle por sector.",
    confianzaIA: 74,
    tema: "Economía",
    territorio: "Nacional",
    territorioId: "nacional",
    alcance: "nacional",
    tendencia: "sube",
    delta: 41,
    articulos: [
      a("noticias-uno", "Recorte de Hacienda golpearía programas sociales en regiones", "19:20", "contra", 3),
      a("la-silla-vacia", "El recorte, explicado: qué se aplaza y qué no", "20:05", "neutral", 2),
      a("semana", "Hacienda reconoce el hueco fiscal y pasa la tijera", "18:50", "contra", 3),
      a("el-colombiano", "Antioquia pregunta por sus proyectos tras el recorte nacional", "20:40", "neutral", 2),
      a("el-tiempo", "Gobierno aplaza gasto de inversión para cumplir la regla fiscal", "18:45", "neutral", 3),
      a("el-espectador", "Recorte presupuestal: lo que se sabe y lo que falta", "19:30", "neutral", 2),
      a("caracol", "Ministerio de Hacienda anuncia aplazamiento de gasto", "18:40", "neutral", 2),
      a("la-republica", "Mercados reciben con cautela el aplazamiento de gasto", "05:02", "favor", 3),
      a("el-heraldo", "Costa Caribe teme por obras viales tras el recorte", "21:15", "contra", 1),
    ],
    lineaDeTiempo: [
      { hora: "17:30", texto: "Rueda de prensa del Ministerio de Hacienda." },
      { hora: "18:40", texto: "Se publica el borrador del decreto." },
      { hora: "20:00", texto: "Gremios emiten comunicados." },
      { hora: "05:02", texto: "Primeras lecturas de analistas de mercado." },
    ],
    actores: [
      { nombre: "Ministerio de Hacienda", rol: "Gobierno nacional", menciones: 34 },
      { nombre: "Comisiones económicas del Congreso", rol: "Legislativo", menciones: 11 },
      { nombre: "Gremios empresariales", rol: "Sector privado", menciones: 8 },
    ],
    datosClave: [
      { dato: "El aplazamiento se hace por decreto, sin pasar por el Congreso.", fuente: "El Tiempo", url: urlEjemplo("el-tiempo", "aplazamiento-decreto") },
      { dato: "El detalle por sector se publicará en los próximos días.", fuente: "La Silla Vacía", url: urlEjemplo("la-silla-vacia", "recorte-explicado") },
    ],
    tresMiradas: {
      izquierda: { medioId: "noticias-uno", titular: "Recorte de Hacienda golpearía programas sociales en regiones", resaltar: ["golpearía", "programas sociales"] },
      centro: { medioId: "la-silla-vacia", titular: "El recorte, explicado: qué se aplaza y qué no", resaltar: ["explicado", "aplaza"] },
      derecha: { medioId: "semana", titular: "Hacienda reconoce el hueco fiscal y pasa la tijera", resaltar: ["hueco fiscal", "tijera"] },
    },
  },
  {
    id: "reforma-salud-comision",
    titular: "La comisión del Senado vuelve a aplazar la votación de la reforma a la salud",
    resumen: "Sin acuerdo sobre el articulado de las EPS, la mesa directiva levantó la sesión. El Gobierno insiste en que hay votos.",
    resumenIA: "La votación se aplazó por desacuerdo en el capítulo de EPS. Gobierno y oposición se atribuyen mutuamente el retraso.",
    confianzaIA: 79,
    tema: "Salud",
    territorio: "Nacional",
    territorioId: "nacional",
    alcance: "nacional",
    tendencia: "estable",
    delta: 3,
    articulos: [
      a("noticias-uno", "Oposición dilata otra vez la reforma a la salud", "17:05", "favor", 2),
      a("la-silla-vacia", "Los votos que faltan para la reforma a la salud", "18:30", "neutral", 3),
      a("semana", "Reforma a la salud se hunde en el pantano de la comisión", "16:55", "contra", 2),
      a("el-tiempo", "Aplazada la votación de la reforma a la salud", "16:50", "neutral", 2),
      a("el-espectador", "Reforma a la salud: qué artículos traban la votación", "17:40", "neutral", 2),
      a("caracol", "Comisión del Senado levanta sesión sin votar reforma", "16:45", "neutral", 1),
      a("rcn", "Reforma a la salud no avanza en el Senado", "16:58", "contra", 1),
    ],
    lineaDeTiempo: [
      { hora: "14:00", texto: "Instalación de la comisión." },
      { hora: "16:40", texto: "Se levanta la sesión sin votar." },
    ],
    actores: [
      { nombre: "Comisión Séptima del Senado", rol: "Legislativo", menciones: 15 },
      { nombre: "Ministerio de Salud", rol: "Gobierno nacional", menciones: 10 },
    ],
    datosClave: [{ dato: "Es el tercer aplazamiento de la votación.", fuente: "El Espectador", url: urlEjemplo("el-espectador", "reforma-salud-articulos") }],
  },
  {
    id: "seguridad-cauca",
    titular: "La Gobernación del Cauca pide refuerzo de la fuerza pública tras ataques en zona rural",
    resumen: "El consejo de seguridad departamental solicitó más tropas. Organizaciones sociales piden también presencia civil del Estado.",
    resumenIA: "Tras ataques en zona rural, la Gobernación pidió refuerzos. Hay consenso sobre los hechos; difiere el énfasis entre respuesta militar y presencia social.",
    confianzaIA: 68,
    tema: "Seguridad",
    territorio: "Cauca",
    territorioId: "cauca",
    alcance: "regional",
    tendencia: "sube",
    delta: 28,
    articulos: [
      a("noticias-uno", "Comunidades del Cauca piden algo más que tropas", "12:30", "neutral", 2),
      a("semana", "El Cauca, otra vez bajo fuego", "11:45", "contra", 3),
      a("el-tiempo", "Gobernación del Cauca convoca consejo de seguridad", "11:20", "neutral", 2),
      a("el-espectador", "Lo que se sabe de los ataques en el norte del Cauca", "12:05", "neutral", 3),
      a("el-pais-cali", "Cauca pide refuerzos; Cali, en alerta por desplazados", "13:10", "neutral", 3),
      a("caracol", "Refuerzan seguridad en zona rural del Cauca", "12:50", "neutral", 2),
    ],
    lineaDeTiempo: [
      { hora: "06:10", texto: "Primeros reportes de ataques." },
      { hora: "11:00", texto: "Consejo de seguridad departamental." },
    ],
    actores: [
      { nombre: "Gobernación del Cauca", rol: "Gobierno departamental", menciones: 12 },
      { nombre: "Ministerio de Defensa", rol: "Gobierno nacional", menciones: 8 },
      { nombre: "Organizaciones sociales del Cauca", rol: "Sociedad civil", menciones: 5 },
    ],
    datosClave: [{ dato: "El consejo de seguridad se convocó a las 11:00.", fuente: "El Tiempo", url: urlEjemplo("el-tiempo", "consejo-seguridad-cauca") }],
  },
  {
    id: "peajes-antioquia",
    titular: "Antioquia discute el aumento de peajes en las vías de salida del Valle de Aburrá",
    resumen: "La Gobernación de Antioquia y la ANI revisan tarifas; transportadores anuncian reuniones.",
    resumenIA: "Gobernación y ANI revisan tarifas de peajes. Transportadores anuncian reuniones; no hay decisión.",
    confianzaIA: 71,
    tema: "Infraestructura",
    territorio: "Antioquia",
    territorioId: "antioquia",
    alcance: "regional",
    tendencia: "sube",
    delta: 19,
    articulos: [
      a("el-colombiano", "Peajes del Valle de Aburrá: lo que cambiaría en enero", "06:20", "neutral", 3),
      a("semana", "Transportadores de Antioquia advierten por peajes", "08:10", "contra", 1),
      a("el-tiempo", "Revisan tarifas de peajes en Antioquia", "09:00", "neutral", 1),
      a("caracol", "Gobernación y ANI revisan peajes en Antioquia", "07:40", "neutral", 2),
    ],
    lineaDeTiempo: [{ hora: "06:20", texto: "El Colombiano publica las tarifas propuestas." }],
    actores: [
      { nombre: "Gobernación de Antioquia", rol: "Gobierno departamental", menciones: 6 },
      { nombre: "Agencia Nacional de Infraestructura", rol: "Entidad", menciones: 4 },
    ],
    datosClave: [{ dato: "Las tarifas revisadas regirían desde enero.", fuente: "El Colombiano", url: urlEjemplo("el-colombiano", "peajes-enero") }],
  },
  {
    id: "mocion-censura",
    titular: "Un senador de la oposición radica moción de censura contra un ministro",
    resumen: "La moción reúne las firmas necesarias y será debatida la próxima semana.",
    resumenIA: "Se radicó la moción con las firmas requeridas. Debate previsto para la próxima semana.",
    confianzaIA: 77,
    tema: "Congreso",
    territorio: "Nacional",
    territorioId: "nacional",
    alcance: "nacional",
    tendencia: "estable",
    delta: -2,
    articulos: [
      a("noticias-uno", "Oposición busca tumbar a otro ministro", "15:10", "favor", 1),
      a("semana", "Moción de censura: el ministro, contra las cuerdas", "14:30", "contra", 3),
      a("el-tiempo", "Radican moción de censura en el Senado", "14:20", "neutral", 2),
      a("cambio", "Las firmas detrás de la moción de censura", "16:00", "neutral", 2),
      a("rcn", "Moción de censura llega al Senado", "14:25", "contra", 1),
    ],
    lineaDeTiempo: [{ hora: "14:00", texto: "Radicación en la Secretaría del Senado." }],
    actores: [{ nombre: "Bancada de oposición en el Senado", rol: "Oposición", menciones: 9 }],
    datosClave: [{ dato: "El debate se haría la próxima semana.", fuente: "El Tiempo", url: urlEjemplo("el-tiempo", "mocion-censura") }],
  },
  {
    id: "tarifas-energia-caribe",
    titular: "Usuarios de la Costa Caribe protestan por nuevas tarifas de energía",
    resumen: "Gremios y veedurías piden a la Superintendencia revisar los cobros.",
    resumenIA: "Protestas por tarifas en el Caribe; se pide revisión a la Superintendencia de Servicios Públicos.",
    confianzaIA: 70,
    tema: "Servicios públicos",
    territorio: "Atlántico",
    territorioId: "atlantico",
    alcance: "regional",
    tendencia: "sube",
    delta: 33,
    articulos: [
      a("el-heraldo", "Barranquilla sale a la calle por la tarifa de energía", "19:30", "contra", 3),
      a("noticias-uno", "El Caribe paga la luz más cara del país", "20:10", "contra", 2),
      a("el-espectador", "¿Por qué sube la tarifa de energía en el Caribe?", "21:00", "neutral", 2),
      a("caracol", "Protestas por tarifas de energía en Barranquilla", "19:50", "neutral", 1),
    ],
    lineaDeTiempo: [{ hora: "18:00", texto: "Concentración en Barranquilla." }],
    actores: [{ nombre: "Superintendencia de Servicios Públicos", rol: "Entidad", menciones: 6 }],
    datosClave: [{ dato: "Las veedurías radicaron una solicitud de revisión.", fuente: "El Heraldo", url: urlEjemplo("el-heraldo", "tarifa-energia") }],
  },
  {
    id: "censo-electoral",
    titular: "La Registraduría abre consulta pública sobre la depuración del censo electoral",
    resumen: "La entidad recibirá comentarios durante 30 días antes de las elecciones locales de 2027.",
    resumenIA: "Consulta pública de 30 días sobre depuración del censo electoral; cobertura breve y descriptiva.",
    confianzaIA: 86,
    tema: "Elecciones",
    territorio: "Nacional",
    territorioId: "nacional",
    alcance: "nacional",
    tendencia: "baja",
    delta: -12,
    articulos: [
      a("la-silla-vacia", "Qué cambia con la depuración del censo electoral", "10:00", "neutral", 2),
      a("el-tiempo", "Registraduría abre consulta sobre el censo electoral", "09:20", "neutral", 1),
      a("el-espectador", "Censo electoral: así puede opinar", "09:45", "neutral", 1),
    ],
    lineaDeTiempo: [{ hora: "09:00", texto: "Publicación de la resolución." }],
    actores: [{ nombre: "Registraduría Nacional", rol: "Entidad", menciones: 5 }],
    datosClave: [{ dato: "La consulta dura 30 días.", fuente: "El Tiempo", url: urlEjemplo("el-tiempo", "censo-electoral") }],
  },
  {
    id: "mio-cali",
    titular: "El Concejo de Cali cita a debate de control por la flota del MIO",
    resumen: "Concejales piden explicaciones por buses fuera de servicio y rutas suspendidas.",
    resumenIA: "Debate de control sobre la flota del MIO. Cobertura concentrada en medios regionales.",
    confianzaIA: 73,
    tema: "Movilidad",
    territorio: "Valle del Cauca",
    territorioId: "valle",
    alcance: "regional",
    tendencia: "estable",
    delta: 4,
    articulos: [
      a("el-pais-cali", "Debate al MIO: los números de la flota detenida", "07:15", "contra", 3),
      a("caracol", "Concejo de Cali cita debate sobre el MIO", "08:30", "neutral", 1),
    ],
    lineaDeTiempo: [{ hora: "07:15", texto: "El País Cali publica cifras de la flota." }],
    actores: [{ nombre: "Concejo de Cali", rol: "Institución", menciones: 4 }],
    datosClave: [{ dato: "El debate de control está citado para la próxima semana.", fuente: "El País Cali", url: urlEjemplo("el-pais-cali", "debate-mio") }],
  },
  {
    id: "tasas-banco-republica",
    titular: "Analistas esperan que el Banco de la República mantenga las tasas en diciembre",
    resumen: "Una encuesta a analistas anticipa estabilidad; el mercado mira la inflación de noviembre.",
    resumenIA: "Expectativa mayoritaria de tasas estables; la cobertura es técnica y sin polarización.",
    confianzaIA: 81,
    tema: "Economía",
    territorio: "Nacional",
    territorioId: "nacional",
    alcance: "nacional",
    tendencia: "baja",
    delta: -8,
    articulos: [
      a("la-republica", "Analistas ven tasas quietas hasta enero", "06:00", "neutral", 3),
      a("el-tiempo", "¿Bajan o no las tasas? Lo que esperan los analistas", "07:10", "neutral", 1),
      a("semana", "El Emisor, ante una decisión difícil", "08:00", "neutral", 1),
    ],
    lineaDeTiempo: [{ hora: "06:00", texto: "Publicación de la encuesta a analistas." }],
    actores: [{ nombre: "Banco de la República", rol: "Banco central", menciones: 7 }],
    datosClave: [{ dato: "La junta se reúne en diciembre.", fuente: "La República", url: urlEjemplo("la-republica", "tasas-quietas") }],
  },
];

export const noticiaPorId = Object.fromEntries(noticias.map((n) => [n.id, n])) as Record<string, Noticia>;

export const brief = {
  fecha: "2026-11-24",
  actualizado: "04:52",
  /** Qué edición es y qué ventana de tiempo cubre. */
  /** Nombre del cliente para el saludo (ejemplo). */
  cliente: "Andrea",
  edicion: "Brief mañana",
  horario: "5 a. m. – 11 a. m.",
  enTreintaSegundos: [
    "El metro de Bogotá se queda otra noche sin cupo de endeudamiento, y la oposición en el Concejo pide ver las cuentas.",
    "El recorte de Hacienda divide a la prensa entre la prudencia fiscal y el golpe a las regiones.",
    "El Cauca y el Caribe suben en la agenda: seguridad rural y tarifas de energía.",
  ],
};

/** Las notas de hoy con la forma de nota común del criterio (todas con la fecha del brief). */
export const notasDeHoy: (Noticia & NotaComun)[] = noticias.map((n) => ({ ...n, fecha: brief.fecha }));
