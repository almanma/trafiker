/**
 * Criterio de selección: decide qué notas entran a un radar, con qué nivel de
 * incidencia en su candidato y en qué orden. Es lógica pura, sin interfaz, para
 * reusarla en Hoy, en la pestaña Semana y, después, en el servidor del radar
 * general:
 * - la NOTA COMÚN (texto, tema, territorio, actores, medios) se calcula una vez;
 * - la parte PRIVADA de cada radar (protagonista, entorno, palabras clave,
 *   territorio) se aplica aquí como filtro y nunca se guarda en la nota.
 */

import { departamentos } from "./territorios";

/* ───────── Tipos ───────── */

/** Lo que el radar general sabe de una nota, igual para todos los radares. */
export interface NotaComun {
  id: string;
  titular: string;
  resumen: string;
  tema: string;
  /** «nacional» o el código de un departamento (ver `departamentos`). */
  territorioId: string;
  actores: { nombre: string }[];
  articulos: { medioId: string; titular: string; hora: string; intensidad: number; url: string }[];
  /** AAAA-MM-DD */
  fecha: string;
  /** Hoy todas son de prensa. Prensa y redes nunca se mezclan en un mismo orden. */
  canal?: "prensa" | "redes";
}

export type Relacion = "rival" | "aliado" | "entidad" | "seguimiento";
export const relacionesActor: { id: Relacion; nombre: string }[] = [
  { id: "seguimiento", nombre: "Solo seguimiento" },
  { id: "rival", nombre: "Rival" },
  { id: "aliado", nombre: "Aliado o partido" },
  { id: "entidad", nombre: "Entidad o cargo" },
];
export const nombreRelacion = (r: Relacion) => relacionesActor.find((x) => x.id === r)?.nombre ?? "Solo seguimiento";
export const esRelacion = (x: unknown): x is Relacion => relacionesActor.some((r) => r.id === x);

/** La parte privada de un radar que usa el criterio. `Radar` (Estado.tsx) la cumple. */
export interface RadarCriterio {
  protagonista?: string;
  otrosNombres: string[];
  actores: string[];
  /** Actor sin entrada = «solo seguimiento». */
  relaciones: Record<string, Relacion>;
  temas: string[];
  claves: string[];
  /** Vacío = territorio «sin dato». */
  territorioIds: string[];
  /**
   * Medios que sigue el radar, con su canal: «medio:canal», p. ej.
   * «noticias-uno:youtube». No cambian qué notas entran: solo su orden.
   */
  lecturas?: string[];
}

export type Nivel = "directa" | "cercana" | "agenda" | "contexto";
export const niveles: { id: Nivel; nombre: string }[] = [
  { id: "directa", nombre: "Directa" },
  { id: "cercana", nombre: "Cercana" },
  { id: "agenda", nombre: "De agenda" },
  { id: "contexto", nombre: "Contexto" },
];
export const nombreNivel = (n: Nivel) => niveles.find((x) => x.id === n)!.nombre;
const rangoNivel = (n: Nivel) => niveles.findIndex((x) => x.id === n);

export type Motivo =
  | { tipo: "nombre"; texto: string }
  | { tipo: "actor"; texto: string; relacion: Relacion }
  | { tipo: "tema"; texto: string; nacional: boolean }
  | { tipo: "clave"; texto: string };

export interface Evaluacion {
  nivel: Nivel;
  motivos: Motivo[];
  /**
   * «Entró por…» de usuario ya escrito por el servidor. Lo recibe una cuenta de
   * cliente en lugar de los motivos, que son solo para administradores.
   */
  textoUsuario?: string;
}

/** Versión de las reglas del criterio. Se guarda con cada resultado: si cambia, hay que recalcular. */
export const VERSION_CRITERIO = "1";

/* ───────── Comparar texto ───────── */

/** Minúsculas, sin tildes y con todo lo que no sea letra o número cambiado por espacio. */
export function normalizar(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * ¿Aparece la frase completa y seguida dentro del texto ya normalizado?
 * Se busca con espacios a los lados, sin expresiones regulares armadas con el
 * texto del usuario: una palabra clave con símbolos raros no rompe nada.
 */
export function contieneFrase(textoNormalizado: string, frase: string): boolean {
  const f = normalizar(frase);
  return f.length > 0 && ` ${textoNormalizado} `.includes(` ${f} `);
}

/* ───────── Territorio ───────── */

export const TERRITORIO_NACIONAL = "Todo el territorio nacional";
const todosLosCodigos = departamentos.map((d) => d.id);

/** Nombre para mostrar del territorio de una nota: «Nacional» o el del departamento. */
export const nombreTerritorio = (id: string) => (id === "nacional" ? "Nacional" : (departamentos.find((d) => d.id === id)?.nombre ?? id));

/**
 * Convierte el texto de territorio de un radar viejo en códigos. «Todo el
 * territorio nacional» da todos; cada nombre separado por comas debe coincidir
 * con un departamento. Si alguna parte no coincide, devuelve [] («sin dato»):
 * mejor sin territorio que uno a medias.
 */
export function territorioDesdeTexto(texto: string): string[] {
  const t = normalizar(texto);
  if (!t) return [];
  if (t === normalizar(TERRITORIO_NACIONAL)) return [...todosLosCodigos];
  const codigos: string[] = [];
  for (const parte of texto.split(",")) {
    const p = normalizar(parte);
    if (!p) continue;
    const dep = departamentos.find((d) => normalizar(d.nombre) === p);
    if (!dep) return [];
    if (!codigos.includes(dep.id)) codigos.push(dep.id);
  }
  return codigos;
}

/* ───────── Evaluar ───────── */

/** Todo el texto donde se buscan nombres y palabras clave: titular, resumen y titulares de cada medio. */
const textoDe = (n: NotaComun) => normalizar([n.titular, n.resumen, ...n.articulos.map((a) => a.titular)].join(" "));

/**
 * ¿Entra la nota al radar? null si no. Si entra, su nivel (el más alto que
 * alcance) y todos los motivos, del más fuerte al más débil.
 */
export function evaluar(nota: NotaComun, radar: RadarCriterio): Evaluacion | null {
  const texto = textoDe(nota);
  const actoresNota = new Set(nota.actores.map((a) => normalizar(a.nombre)));
  const motivos: Motivo[] = [];

  const nombres = [radar.protagonista ?? "", ...radar.otrosNombres].filter((x, i, l) => normalizar(x) && l.findIndex((y) => normalizar(y) === normalizar(x)) === i);
  for (const nombre of nombres) if (contieneFrase(texto, nombre)) motivos.push({ tipo: "nombre", texto: nombre });

  const actores: Motivo[] = [];
  for (const actor of radar.actores) {
    if (actoresNota.has(normalizar(actor)) || contieneFrase(texto, actor)) actores.push({ tipo: "actor", texto: actor, relacion: radar.relaciones[actor] ?? "seguimiento" });
  }
  /* Primero los del entorno (cercana), luego los de solo seguimiento. */
  motivos.push(...actores.filter((m) => m.tipo === "actor" && m.relacion !== "seguimiento"), ...actores.filter((m) => m.tipo === "actor" && m.relacion === "seguimiento"));

  /* Tema dentro del territorio. Una nota nacional vale para cualquier territorio;
     un radar «sin dato» no entra por tema. */
  const nacional = nota.territorioId === "nacional";
  const enTerritorio = radar.territorioIds.length > 0 && (nacional || radar.territorioIds.includes(nota.territorioId));
  const tema = radar.temas.find((t) => normalizar(t) === normalizar(nota.tema));
  if (tema && enTerritorio) motivos.push({ tipo: "tema", texto: tema, nacional });

  for (const clave of radar.claves) if (contieneFrase(texto, clave)) motivos.push({ tipo: "clave", texto: clave });

  if (!motivos.length) return null;
  const nivel: Nivel = motivos.some((m) => m.tipo === "nombre")
    ? "directa"
    : motivos.some((m) => m.tipo === "actor" && m.relacion !== "seguimiento")
      ? "cercana"
      : motivos.some((m) => m.tipo === "tema")
        ? "agenda"
        : "contexto";
  return { nivel, motivos };
}

/* ───────── Ordenar ───────── */

export type NotaEvaluada<T extends NotaComun = NotaComun> = { nota: T; evaluacion: Evaluacion };

export const mediosDistintos = (n: NotaComun) => new Set(n.articulos.map((a) => a.medioId)).size;
const despliegue = (n: NotaComun) => n.articulos.reduce((s, a) => s + a.intensidad, 0);
const momento = (n: NotaComun) => n.fecha + "T" + n.articulos.reduce((max, a) => (a.hora > max ? a.hora : max), "00:00");

/** Los medios que sigue el radar, por cualquier canal: «el-tiempo:prensa» → «el-tiempo». */
export function mediosDelRadar(lecturas: string[] = []): Set<string> {
  return new Set(lecturas.map((l) => l.split(":")[0]).filter(Boolean));
}

/** Los medios del radar que cubrieron la nota, sin repetir, en el orden de sus artículos. */
export function enTusMedios(nota: { articulos: { medioId: string }[] }, medios: Set<string>): string[] {
  return [...new Set(nota.articulos.map((a) => a.medioId))].filter((m) => medios.has(m));
}

/**
 * Pasa las notas por el criterio y devuelve solo las que entran, ordenadas:
 * nivel (Directa → Contexto); dentro del nivel, primero las que cubrió un medio
 * del radar; luego, en prensa, medios distintos, despliegue y hora (la más
 * reciente primero). Prensa y redes se ordenan por separado: nunca se comparan
 * con un mismo índice.
 */
export function seleccionar<T extends NotaComun>(notas: T[], radar: RadarCriterio): NotaEvaluada<T>[] {
  const dentro: NotaEvaluada<T>[] = [];
  for (const nota of notas) {
    const evaluacion = evaluar(nota, radar);
    if (evaluacion) dentro.push({ nota, evaluacion });
  }
  return ordenar(dentro, mediosDelRadar(radar.lecturas));
}

/** Ordena notas ya evaluadas. `medios`: los del radar (ver `mediosDelRadar`); sin ellos, el orden de siempre. */
export function ordenar<T extends NotaComun>(lista: NotaEvaluada<T>[], medios: Set<string> = new Set()): NotaEvaluada<T>[] {
  const canal = (n: NotaComun) => n.canal ?? "prensa";
  const deTusMedios = (n: NotaComun) => (enTusMedios(n, medios).length ? 0 : 1);
  return [...lista].sort((a, b) => {
    const porNivel = rangoNivel(a.evaluacion.nivel) - rangoNivel(b.evaluacion.nivel);
    if (porNivel) return porNivel;
    const porTusMedios = deTusMedios(a.nota) - deTusMedios(b.nota);
    if (porTusMedios) return porTusMedios;
    if (canal(a.nota) !== canal(b.nota)) return canal(a.nota) === "prensa" ? -1 : 1;
    if (canal(a.nota) === "prensa") {
      const porCobertura = mediosDistintos(b.nota) - mediosDistintos(a.nota) || despliegue(b.nota) - despliegue(a.nota);
      if (porCobertura) return porCobertura;
    }
    return momento(b.nota).localeCompare(momento(a.nota));
  });
}

/* ───────── «Entró por…» ───────── */

export type ModoMotivo = "admin" | "usuario";

/**
 * Texto de un motivo. En modo usuario nunca sale el texto de una palabra clave
 * ni la relación de un actor: las dos son información estratégica del radar.
 * Toda pantalla que muestre motivos debe pasar por aquí.
 */
export function textoMotivo(m: Motivo, modo: ModoMotivo): string {
  switch (m.tipo) {
    case "nombre":
      return `el nombre «${m.texto}»`;
    case "actor":
      return modo === "admin" && m.relacion !== "seguimiento" ? `${m.texto} (${nombreRelacion(m.relacion).toLowerCase()})` : m.texto;
    case "tema":
      return `el tema ${m.texto}${m.nacional ? " (nota nacional)" : " en su territorio"}`;
    case "clave":
      return modo === "admin" ? `palabra clave «${m.texto}»` : "una palabra clave del radar";
  }
}

/** Frase completa de «Entró por…» para una nota. En modo usuario, las palabras clave se resumen en una sola mención sin texto. */
export function textoEntrada(motivos: Motivo[], modo: ModoMotivo): string {
  if (modo === "admin") return `Entró por: ${motivos.map((m) => textoMotivo(m, modo)).join(" · ")}`;
  const otros = motivos.filter((m) => m.tipo !== "clave").map((m) => textoMotivo(m, modo));
  const conClave = motivos.some((m) => m.tipo === "clave");
  if (!otros.length) return "Coincide con una palabra clave del radar";
  return `Entró por: ${otros.join(" · ")}${conClave ? " · coincide con una palabra clave del radar" : ""}`;
}

/* ───────── Resultado para guardar ───────── */

export interface EntradaCalculada {
  notaId: string;
  nivel: Nivel;
  /** Texto para la vista de usuario: nunca trae palabras clave ni relaciones. */
  entroPorUsuario: string;
  motivos: Motivo[];
}

/**
 * Lo que el servidor guarda de cada radar: qué notas entran, en el orden del
 * criterio, con el texto de usuario ya escrito y los motivos completos aparte.
 */
export function calcularEntradas(notas: NotaComun[], radar: RadarCriterio): EntradaCalculada[] {
  return seleccionar(notas, radar).map(({ nota, evaluacion }) => ({
    notaId: nota.id,
    nivel: evaluacion.nivel,
    entroPorUsuario: textoEntrada(evaluacion.motivos, "usuario"),
    motivos: evaluacion.motivos,
  }));
}
