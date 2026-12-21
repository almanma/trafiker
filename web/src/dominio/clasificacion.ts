/**
 * D5. La veracidad la revisa el código, no la IA. `validarLote()` recibe lo que propuso la IA y arma
 * solo lo que se puede guardar:
 * - tema y territorio, solo si están en los catálogos; si no, vacíos;
 * - actores, solo si aparecen escritos en una nota del hecho;
 * - datos clave, solo si aparecen tal cual en una nota del hecho, con el medio y el enlace de esa nota;
 * - el titular y el resumen de un hecho nuevo son el titular y el extracto de su primera nota.
 * La IA no escribe ningún texto que llegue a la base.
 */
import type { PropuestaIA, Tono } from "@/recoleccion/clasificador";

/** Una nota pendiente, con todo lo que la base necesita. `id` es el temporal que vio la IA (n1…). */
export interface NotaDelLote {
  id: string;
  articulo: string;
  medio: string;
  url: string;
  titular: string;
  extracto: string | null;
  publicado: string;
}

export interface ContextoLote {
  notas: NotaDelLote[];
  /** Hechos enviados a la IA: id temporal (h1…) → id en la base. */
  hechos: Record<string, string>;
  /** Nombre del tema → id. */
  temas: Record<string, string>;
  /** Nombre o id del territorio → id. */
  territorios: Record<string, string>;
}

type ActorGuardable = { nombre: string; menciones: number };
type DatoGuardable = { dato: string; fuente: string; url: string };

export interface HechoNuevo {
  clave: string;
  slug: string;
  titular: string;
  resumen: string | null;
  fecha: string;
  topic_id: string | null;
  territory_id: string | null;
  actores: ActorGuardable[];
  datos: DatoGuardable[];
}

export interface LoteValidado {
  nuevos: HechoNuevo[];
  existentes: Array<{ hecho: string; actores: ActorGuardable[]; datos: DatoGuardable[] }>;
  notas: Array<{ articulo: string; clave?: string; hecho?: string; tono: Tono | null }>;
  /** Lo que la IA propuso y no pasó la revisión, para el registro. */
  descartes: { temas: number; territorios: number; actores: number; datos: number };
}

/** Sin tildes, sin mayúsculas y con los espacios juntos: así se compara lo que dijo la IA con las notas. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[“”«»"]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** La fecha de Colombia (UTC−5, sin horario de verano) de un instante. */
export function fechaColombia(instante: string | Date): string {
  const t = new Date(instante).getTime() - 5 * 60 * 60 * 1000;
  return new Date(t).toISOString().slice(0, 10);
}

export function slugHecho(titular: string, articulo: string): string {
  const base = normalizar(titular)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return `${base || "hecho"}-${articulo.replace(/-/g, "").slice(0, 8)}`;
}

const textoDe = (n: NotaDelLote) => normalizar(`${n.titular} ${n.extracto ?? ""}`);
const contiene = (texto: string, parte: string) => {
  const p = normalizar(parte);
  if (p.length < 2) return false;
  // Palabras completas: «Petro» no se encuentra dentro de «Petrolera».
  const escapado = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapado}($|[^\\p{L}\\p{N}])`, "u").test(texto);
};

function buscarEnCatalogo(valor: string | null, catalogo: Record<string, string>): string | null | undefined {
  if (valor == null || !valor.trim()) return null;
  const buscado = normalizar(valor);
  for (const [nombre, id] of Object.entries(catalogo)) if (normalizar(nombre) === buscado) return id;
  return undefined; // propuesto, pero fuera del catálogo
}

export function validarLote(propuesta: PropuestaIA, ctx: ContextoLote): LoteValidado {
  const descartes = { temas: 0, territorios: 0, actores: 0, datos: 0 };
  const notaPorId = new Map(ctx.notas.map((n) => [n.id, n]));
  const propuestaPorRef = new Map<string, PropuestaIA["hechos"][number]>();
  for (const h of propuesta.hechos) if (!propuestaPorRef.has(h.ref)) propuestaPorRef.set(h.ref, h);

  /* 1. Cada nota, a un solo grupo. Un grupo es un hecho enviado o uno nuevo. */
  const grupos = new Map<string, { notas: NotaDelLote[]; tonos: Map<string, Tono | null> }>();
  const asignadas = new Set<string>();
  const asignar = (ref: string, nota: NotaDelLote, tono: Tono | null) => {
    if (asignadas.has(nota.id)) return;
    asignadas.add(nota.id);
    const g = grupos.get(ref) ?? { notas: [] as NotaDelLote[], tonos: new Map<string, Tono | null>() };
    g.notas.push(nota);
    g.tonos.set(nota.id, tono);
    grupos.set(ref, g);
  };
  for (const p of propuesta.notas) {
    const nota = notaPorId.get(p.nota);
    if (!nota || !p.hecho?.trim()) continue;
    const tono = p.tono === "favor" || p.tono === "neutral" || p.tono === "contra" ? p.tono : null;
    asignar(p.hecho.trim(), nota, tono);
  }
  // Una nota que la IA no ubicó queda como su propio hecho, sin tema ni territorio: nunca se pierde.
  for (const nota of ctx.notas) if (!asignadas.has(nota.id)) asignar(`suelta-${nota.id}`, nota, null);

  /* 2. Revisar lo que la IA dijo de cada grupo contra el texto de sus notas. */
  const revisar = (ref: string, notas: NotaDelLote[]) => {
    const prop = propuestaPorRef.get(ref);
    const textos = notas.map((n) => ({ nota: n, texto: textoDe(n) }));
    const actores = new Map<string, ActorGuardable>();
    for (const nombre of prop?.actores ?? []) {
      const limpio = nombre?.trim();
      if (!limpio) continue;
      const menciones = textos.filter((t) => contiene(t.texto, limpio)).length;
      if (menciones === 0) {
        descartes.actores++;
        continue;
      }
      const clave = normalizar(limpio);
      if (!actores.has(clave)) actores.set(clave, { nombre: limpio, menciones });
    }
    const datos: DatoGuardable[] = [];
    for (const dato of prop?.datos ?? []) {
      const limpio = dato?.trim();
      if (!limpio) continue;
      const fuente = textos.find((t) => t.texto.includes(normalizar(limpio)) && normalizar(limpio).length >= 8);
      if (!fuente) {
        descartes.datos++;
        continue;
      }
      if (!datos.some((d) => normalizar(d.dato) === normalizar(limpio))) datos.push({ dato: limpio, fuente: fuente.nota.medio, url: fuente.nota.url });
    }
    return { prop, actores: [...actores.values()], datos };
  };

  const lote: LoteValidado = { nuevos: [], existentes: [], notas: [], descartes };
  let n = 0;
  for (const [ref, grupo] of grupos) {
    const notas = [...grupo.notas].sort((a, b) => a.publicado.localeCompare(b.publicado));
    const { prop, actores, datos } = revisar(ref, notas);
    const existente = ctx.hechos[ref];
    if (existente) {
      if (actores.length || datos.length) lote.existentes.push({ hecho: existente, actores, datos });
      for (const nota of notas) lote.notas.push({ articulo: nota.articulo, hecho: existente, tono: grupo.tonos.get(nota.id) ?? null });
      continue;
    }
    // Un hecho nuevo, aunque la IA lo haya nombrado con un id de hecho que no se le envió.
    const tema = buscarEnCatalogo(prop?.tema ?? null, ctx.temas);
    const territorio = buscarEnCatalogo(prop?.territorio ?? null, ctx.territorios);
    if (tema === undefined) descartes.temas++;
    if (territorio === undefined) descartes.territorios++;
    const primera = notas[0];
    const conExtracto = notas.find((x) => x.extracto);
    const clave = `nuevo-${++n}`;
    lote.nuevos.push({
      clave,
      slug: slugHecho(primera.titular, primera.articulo),
      titular: primera.titular,
      resumen: conExtracto?.extracto ?? null,
      fecha: fechaColombia(primera.publicado),
      topic_id: tema ?? null,
      territory_id: territorio ?? null,
      actores,
      datos,
    });
    for (const nota of notas) lote.notas.push({ articulo: nota.articulo, clave, tono: grupo.tonos.get(nota.id) ?? null });
  }
  return lote;
}

/**
 * Deja en el lote solo los primeros `cupo` hechos nuevos (para el tope diario).
 * Las notas de los hechos que no caben se devuelven: quedan pendientes.
 */
export function recortarAlCupo(lote: LoteValidado, cupo: number): { lote: LoteValidado; fuera: string[] } {
  if (lote.nuevos.length <= cupo) return { lote, fuera: [] };
  const quedan = new Set(lote.nuevos.slice(0, Math.max(0, cupo)).map((h) => h.clave));
  const fuera = lote.notas.filter((x) => x.clave && !quedan.has(x.clave)).map((x) => x.articulo);
  return {
    lote: { ...lote, nuevos: lote.nuevos.filter((h) => quedan.has(h.clave)), notas: lote.notas.filter((x) => !x.clave || quedan.has(x.clave)) },
    fuera,
  };
}
