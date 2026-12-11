import type { NotaComun } from "@/dominio/criterio";
import { a, brief, notasDeHoy } from "./noticias";

/*
 * 14 días de notas FICTICIAS para la pestaña Semana, del 2026-11-11 al
 * 2026-11-24. Sin personas reales: solo instituciones que ya están en los datos
 * de ejemplo y «Andrea», la protagonista inventada del radar de ejemplo. Los
 * enlaces son de ejemplo (urlEjemplo). Escritas a mano para que las cifras sean
 * estables y fáciles de comprobar. Las 10 notas de Hoy cierran la semana actual.
 */

export const semanas = {
  actual: { desde: "2026-11-18", hasta: brief.fecha },
  anterior: { desde: "2026-11-11", hasta: "2026-11-17" },
};

type Fila = {
  id: string;
  fecha: string;
  tema: string;
  territorioId: string;
  titular: string;
  resumen: string;
  actores: string[];
  /** medio, titular, hora, despliegue (1 = mención, 3 = principal) */
  articulos: [string, string, string, 1 | 2 | 3][];
};

const filas: Fila[] = [
  /* ───────── Semana actual: 18 al 23 de noviembre (el 24 son las notas de Hoy) ───────── */
  {
    id: "s-andrea-carriles",
    fecha: "2026-11-23",
    tema: "Movilidad",
    territorioId: "bogota",
    titular: "Andrea propone carriles exclusivos para buses en la avenida Boyacá",
    resumen: "La propuesta busca reducir los tiempos de viaje en el occidente de la ciudad. Gremios de transporte piden conocer el costo.",
    actores: [],
    articulos: [
      ["el-tiempo", "Carriles exclusivos en la Boyacá: la propuesta de Andrea", "08:10", 2],
      ["caracol", "Andrea plantea carril solo bus en la avenida Boyacá", "09:30", 1],
      ["la-silla-vacia", "Qué tan viable es el carril exclusivo en la Boyacá", "11:00", 2],
    ],
  },
  {
    id: "s-metro-avance",
    fecha: "2026-11-22",
    tema: "Movilidad",
    territorioId: "bogota",
    titular: "La Empresa Metro de Bogotá presenta el avance de obra de la primera línea",
    resumen: "El informe trimestral reporta el avance de los viaductos y de las estaciones del sur.",
    actores: ["Empresa Metro de Bogotá"],
    articulos: [
      ["el-tiempo", "Así va la obra de la primera línea del metro", "07:00", 3],
      ["el-espectador", "Metro: el informe de avance, en cifras", "08:40", 2],
      ["semana", "El metro avanza, pero preocupan los plazos", "10:15", 2],
      ["caracol", "Empresa Metro presenta informe de obra", "12:20", 1],
    ],
  },
  {
    id: "s-andrea-cupo",
    fecha: "2026-11-21",
    tema: "Movilidad",
    territorioId: "bogota",
    titular: "Andrea pide al Concejo de Bogotá votar pronto el cupo para la segunda línea del metro",
    resumen: "Antes de la plenaria, la candidata pidió no aplazar más la decisión. La bancada de oposición pide ver las cuentas completas.",
    actores: ["Concejo de Bogotá"],
    articulos: [
      ["noticias-uno", "Andrea presiona al Concejo por el cupo del metro", "18:30", 2],
      ["el-tiempo", "Cupo del metro: Andrea pide votar esta semana", "19:00", 2],
      ["la-silla-vacia", "La apuesta de Andrea con el cupo del metro", "20:10", 3],
      ["cambio", "El cupo del metro entra en la campaña", "21:00", 1],
      ["el-espectador", "Andrea y el Concejo, frente al cupo del metro", "21:40", 2],
    ],
  },
  {
    id: "s-andrea-transmilenio",
    fecha: "2026-11-20",
    tema: "Seguridad",
    territorioId: "bogota",
    titular: "Hurtos en TransMilenio: Andrea plantea más vigilancia en las estaciones",
    resumen: "La propuesta incluye cámaras y personal de apoyo en las estaciones con más denuncias.",
    actores: [],
    articulos: [
      ["el-tiempo", "Andrea propone más vigilancia en estaciones de TransMilenio", "07:45", 2],
      ["semana", "Seguridad en TransMilenio, tema de campaña", "09:10", 2],
      ["rcn", "Propuesta de seguridad para TransMilenio", "12:00", 1],
    ],
  },
  {
    id: "s-concejo-seguridad",
    fecha: "2026-11-20",
    tema: "Seguridad",
    territorioId: "bogota",
    titular: "El Concejo de Bogotá debate el plan de seguridad para las localidades",
    resumen: "Concejales de varias bancadas pidieron metas por localidad y un informe mensual.",
    actores: ["Concejo de Bogotá"],
    articulos: [
      ["el-espectador", "Plan de seguridad por localidades llega al Concejo", "15:20", 2],
      ["caracol", "Concejo debate seguridad en las localidades", "16:00", 1],
      ["el-tiempo", "Lo que pidió el Concejo sobre seguridad", "18:30", 2],
      ["noticias-uno", "Seguridad en Bogotá: el debate en el Concejo", "19:15", 1],
    ],
  },
  {
    id: "s-pagos-hospitales",
    fecha: "2026-11-19",
    tema: "Salud",
    territorioId: "nacional",
    titular: "El Ministerio de Salud reporta pagos pendientes a hospitales públicos",
    resumen: "El informe detalla las deudas por departamento y anuncia un giro extraordinario.",
    actores: ["Ministerio de Salud"],
    articulos: [
      ["el-tiempo", "Hospitales públicos esperan pagos pendientes", "06:30", 2],
      ["la-republica", "Las deudas con los hospitales, por departamento", "07:10", 2],
      ["el-espectador", "Giro extraordinario para hospitales: lo que se sabe", "09:00", 1],
    ],
  },
  {
    id: "s-urgencias-bogota",
    fecha: "2026-11-19",
    tema: "Salud",
    territorioId: "bogota",
    titular: "La red distrital de hospitales amplía los horarios de urgencias",
    resumen: "La medida aplica en cuatro hospitales del sur y del occidente de la ciudad.",
    actores: [],
    articulos: [
      ["caracol", "Más horas de urgencias en hospitales del Distrito", "10:00", 1],
      ["el-tiempo", "Red distrital amplía horarios de urgencias", "11:20", 1],
    ],
  },
  {
    id: "s-andrea-avenida-68",
    fecha: "2026-11-18",
    tema: "Movilidad",
    territorioId: "bogota",
    titular: "Andrea recorre las obras de la avenida 68 y pide un cronograma público",
    resumen: "La candidata pidió publicar fechas de entrega por tramo y un reporte semanal de avance.",
    actores: [],
    articulos: [
      ["el-tiempo", "Andrea pide cronograma público para la avenida 68", "08:00", 1],
      ["semana", "Avenida 68: la obra que llegó a la campaña", "10:40", 2],
    ],
  },
  {
    id: "s-semaforos",
    fecha: "2026-11-18",
    tema: "Movilidad",
    territorioId: "bogota",
    titular: "El Concejo de Bogotá cita debate por las fallas de los semáforos",
    resumen: "El debate de control revisará el contrato de mantenimiento y los cruces con más fallas.",
    actores: ["Concejo de Bogotá"],
    articulos: [
      ["el-espectador", "Semáforos apagados: el Concejo cita debate", "13:00", 2],
      ["caracol", "Debate de control por los semáforos de Bogotá", "14:10", 1],
    ],
  },
  {
    id: "s-informe-inflacion",
    fecha: "2026-11-18",
    tema: "Economía",
    territorioId: "nacional",
    titular: "El Banco de la República publica su informe de inflación",
    resumen: "El informe mantiene la proyección de inflación para el cierre del año.",
    actores: ["Banco de la República"],
    articulos: [
      ["la-republica", "Lo que dice el informe de inflación", "12:00", 3],
      ["el-tiempo", "Emisor mantiene su proyección de inflación", "13:30", 1],
    ],
  },
  {
    id: "s-vias-antioquia",
    fecha: "2026-11-22",
    tema: "Seguridad",
    territorioId: "antioquia",
    titular: "La Gobernación de Antioquia refuerza la seguridad en las vías del oriente",
    resumen: "El plan incluye patrullajes en los corredores con más reportes de bloqueos.",
    actores: ["Gobernación de Antioquia"],
    articulos: [
      ["el-colombiano", "Más patrullajes en las vías del oriente antioqueño", "07:20", 3],
      ["caracol", "Antioquia refuerza seguridad en carreteras", "09:00", 1],
    ],
  },
  {
    id: "s-mio-rutas",
    fecha: "2026-11-21",
    tema: "Movilidad",
    territorioId: "valle",
    titular: "El Concejo de Cali pide un plan de choque para las rutas del MIO",
    resumen: "Los concejales piden recuperar las rutas suspendidas antes de fin de año.",
    actores: ["Concejo de Cali"],
    articulos: [["el-pais-cali", "Plan de choque para el MIO: lo que pide el Concejo", "08:30", 3]],
  },
  {
    id: "s-inscripcion-cedulas",
    fecha: "2026-11-23",
    tema: "Elecciones",
    territorioId: "nacional",
    titular: "La Registraduría anuncia una jornada nacional de inscripción de cédulas",
    resumen: "La jornada se hará en todas las registradurías del país durante un fin de semana.",
    actores: ["Registraduría Nacional"],
    articulos: [
      ["el-tiempo", "Jornada de inscripción de cédulas: fechas y lugares", "09:00", 1],
      ["la-silla-vacia", "Inscripción de cédulas: qué cambia para 2027", "10:30", 2],
    ],
  },

  /* ───────── Semana anterior: 11 al 17 de noviembre ───────── */
  {
    id: "s-andrea-movilidad",
    fecha: "2026-11-17",
    tema: "Movilidad",
    territorioId: "bogota",
    titular: "Andrea presenta su propuesta de movilidad para Bogotá",
    resumen: "La propuesta combina obras de transporte público con medidas para bicicletas y peatones.",
    actores: [],
    articulos: [
      ["el-tiempo", "La propuesta de movilidad de Andrea, punto por punto", "09:00", 2],
      ["la-silla-vacia", "Movilidad: qué propone Andrea y qué falta", "11:30", 2],
    ],
  },
  {
    id: "s-metro-predios",
    fecha: "2026-11-16",
    tema: "Movilidad",
    territorioId: "bogota",
    titular: "La Empresa Metro de Bogotá completa la compra de predios del primer tramo",
    resumen: "La entidad informó que ya tiene todos los predios necesarios para el tramo sur.",
    actores: ["Empresa Metro de Bogotá"],
    articulos: [
      ["el-tiempo", "Metro completa la compra de predios del tramo sur", "08:15", 2],
      ["caracol", "Listos los predios del primer tramo del metro", "10:00", 1],
    ],
  },
  {
    id: "s-control-seguridad",
    fecha: "2026-11-15",
    tema: "Seguridad",
    territorioId: "bogota",
    titular: "El Concejo de Bogotá aprueba un debate de control sobre seguridad",
    resumen: "El debate revisará el uso de los recursos de seguridad en lo corrido del año.",
    actores: ["Concejo de Bogotá"],
    articulos: [
      ["el-espectador", "Concejo aprueba debate de control sobre seguridad", "16:00", 2],
      ["noticias-uno", "Seguridad en Bogotá irá a debate de control", "18:20", 1],
    ],
  },
  {
    id: "s-cauca-consejo",
    fecha: "2026-11-15",
    tema: "Seguridad",
    territorioId: "cauca",
    titular: "La Gobernación del Cauca instala un puesto de mando unificado",
    resumen: "El puesto de mando coordinará la respuesta en los municipios del norte del departamento.",
    actores: ["Gobernación del Cauca"],
    articulos: [
      ["el-pais-cali", "Cauca instala puesto de mando unificado", "07:30", 2],
      ["el-tiempo", "Puesto de mando unificado en el Cauca", "09:10", 1],
    ],
  },
  {
    id: "s-comision-salud",
    fecha: "2026-11-14",
    tema: "Salud",
    territorioId: "nacional",
    titular: "La Comisión Séptima del Senado retoma la discusión de la reforma a la salud",
    resumen: "La comisión fijó un cronograma de audiencias antes de votar el articulado.",
    actores: ["Comisión Séptima del Senado"],
    articulos: [
      ["el-tiempo", "Reforma a la salud vuelve a la Comisión Séptima", "15:00", 2],
      ["la-silla-vacia", "El cronograma de la reforma a la salud", "16:30", 2],
      ["rcn", "Senado retoma la reforma a la salud", "17:10", 1],
    ],
  },
  {
    id: "s-vacunacion",
    fecha: "2026-11-14",
    tema: "Salud",
    territorioId: "nacional",
    titular: "El Ministerio de Salud lanza una jornada nacional de vacunación",
    resumen: "La jornada se concentra en niños menores de cinco años y adultos mayores.",
    actores: ["Ministerio de Salud"],
    articulos: [["caracol", "Jornada nacional de vacunación: lo que debe saber", "08:00", 1]],
  },
  {
    id: "s-hospital-sur",
    fecha: "2026-11-13",
    tema: "Salud",
    territorioId: "bogota",
    titular: "Avanza la construcción de un hospital en el sur de Bogotá",
    resumen: "La obra va en un 60 % y su entrega está prevista para el segundo semestre de 2027.",
    actores: [],
    articulos: [["el-tiempo", "Hospital del sur de Bogotá va en 60 %", "07:40", 2]],
  },
  {
    id: "s-marco-fiscal",
    fecha: "2026-11-13",
    tema: "Economía",
    territorioId: "nacional",
    titular: "El Ministerio de Hacienda presenta ajustes al marco fiscal de mediano plazo",
    resumen: "Los ajustes revisan las metas de déficit para los próximos dos años.",
    actores: ["Ministerio de Hacienda"],
    articulos: [
      ["la-republica", "Hacienda ajusta el marco fiscal", "06:30", 3],
      ["el-tiempo", "Marco fiscal: las nuevas metas de déficit", "08:00", 2],
      ["semana", "El marco fiscal, bajo la lupa", "10:20", 1],
    ],
  },
  {
    id: "s-balance-seguridad",
    fecha: "2026-11-13",
    tema: "Seguridad",
    territorioId: "bogota",
    titular: "El balance de seguridad de Bogotá muestra una baja en homicidios",
    resumen: "El informe mensual compara las cifras con el mismo periodo del año anterior.",
    actores: [],
    articulos: [
      ["el-tiempo", "Bajan los homicidios en Bogotá, según el balance mensual", "11:00", 2],
      ["caracol", "Balance de seguridad: menos homicidios en la ciudad", "12:30", 1],
    ],
  },
  {
    id: "s-andrea-comerciantes",
    fecha: "2026-11-12",
    tema: "Seguridad",
    territorioId: "bogota",
    titular: "Andrea se reúne con comerciantes del centro para hablar de seguridad",
    resumen: "Los comerciantes pidieron más presencia en las noches y mejor iluminación.",
    actores: [],
    articulos: [
      ["el-tiempo", "Comerciantes del centro le piden seguridad a Andrea", "18:00", 1],
      ["noticias-uno", "Andrea escucha a comerciantes del centro", "19:30", 1],
    ],
  },
  {
    id: "s-segunda-linea-recursos",
    fecha: "2026-11-12",
    tema: "Movilidad",
    territorioId: "bogota",
    titular: "La Secretaría de Hacienda distrital revisa los recursos para la segunda línea del metro",
    resumen: "El análisis define el monto del cupo de endeudamiento que irá al Concejo.",
    actores: ["Secretaría de Hacienda distrital"],
    articulos: [
      ["la-republica", "Las cuentas de la segunda línea del metro", "07:00", 2],
      ["el-tiempo", "Hacienda distrital alista el cupo para el metro", "09:15", 1],
    ],
  },
  {
    id: "s-registraduria-puestos",
    fecha: "2026-11-11",
    tema: "Elecciones",
    territorioId: "nacional",
    titular: "La Registraduría publica la lista de nuevos puestos de votación",
    resumen: "La lista incluye puestos en zonas rurales que antes no tenían uno cercano.",
    actores: ["Registraduría Nacional"],
    articulos: [["el-espectador", "Nuevos puestos de votación: consulte la lista", "10:00", 1]],
  },
  {
    id: "s-tarifas-revision",
    fecha: "2026-11-11",
    tema: "Servicios públicos",
    territorioId: "atlantico",
    titular: "La Superintendencia de Servicios Públicos revisa los cobros de energía en el Caribe",
    resumen: "La revisión responde a quejas de usuarios por facturas más altas.",
    actores: ["Superintendencia de Servicios Públicos"],
    articulos: [
      ["el-heraldo", "Superservicios revisa cobros de energía en el Caribe", "08:00", 3],
      ["caracol", "Revisión a las tarifas de energía en la Costa", "10:30", 1],
    ],
  },
  {
    id: "s-peajes-propuesta",
    fecha: "2026-11-16",
    tema: "Infraestructura",
    territorioId: "antioquia",
    titular: "La Gobernación de Antioquia presenta su propuesta de tarifas de peajes",
    resumen: "La propuesta se discutirá con la ANI y con los transportadores.",
    actores: ["Gobernación de Antioquia"],
    articulos: [["el-colombiano", "Esta es la propuesta de tarifas de peajes", "07:00", 3]],
  },
  {
    id: "s-tasas-encuesta",
    fecha: "2026-11-17",
    tema: "Economía",
    territorioId: "nacional",
    titular: "El Banco de la República publica la encuesta mensual de expectativas",
    resumen: "Los analistas consultados esperan tasas estables hasta comienzos de 2027.",
    actores: ["Banco de la República"],
    articulos: [["la-republica", "Encuesta de expectativas: tasas estables", "06:00", 2]],
  },
  {
    id: "s-mio-flota",
    fecha: "2026-11-11",
    tema: "Movilidad",
    territorioId: "valle",
    titular: "El MIO de Cali reporta buses fuera de servicio",
    resumen: "El sistema reportó la cifra de buses detenidos por falta de repuestos.",
    actores: [],
    articulos: [["el-pais-cali", "Los buses del MIO que no salen a la calle", "07:00", 3]],
  },
  {
    id: "s-hospitales-cali",
    fecha: "2026-11-16",
    tema: "Salud",
    territorioId: "valle",
    titular: "Hospitales de Cali reportan alta ocupación en urgencias",
    resumen: "La Secretaría de Salud del municipio pidió usar las líneas de orientación antes de ir a urgencias.",
    actores: [],
    articulos: [["el-pais-cali", "Urgencias llenas en Cali", "09:00", 2]],
  },
];

const notasPropias: NotaComun[] = filas.map((f) => ({
  id: f.id,
  titular: f.titular,
  resumen: f.resumen,
  tema: f.tema,
  territorioId: f.territorioId,
  fecha: f.fecha,
  actores: f.actores.map((nombre) => ({ nombre })),
  articulos: f.articulos.map(([medio, titular, hora, intensidad]) => a(medio, titular, hora, "neutral", intensidad)),
}));

/** Todas las notas de los 14 días: las de Hoy (24 de noviembre) y las escritas aquí. */
export const notasSemana: NotaComun[] = [...notasDeHoy, ...notasPropias];
