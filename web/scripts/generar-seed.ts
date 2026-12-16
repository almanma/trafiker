/**
 * Genera `supabase/seeds/ejemplo.sql` a partir de los datos de ejemplo de la web
 * (`src/mocks`), para que la base local arranque con lo mismo que hoy muestra la app.
 *
 *   npm run seed:generar     (desde web/)
 *
 * Todo lo que escribe va marcado como ejemplo (`es_ejemplo`, `linea_es_ejemplo`).
 * Las cuentas de prueba, la agencia y los clientes NO salen de aquí: están escritos
 * a mano en `supabase/seed.sql`, que se carga antes que este archivo.
 *
 * Qué entra a cada radar no se copia: se calcula con el mismo criterio de la app
 * (`dominio/criterio.ts`), igual que lo hará el servidor.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluar, textoEntrada, type Motivo, type NotaComun, type RadarCriterio } from "../src/dominio/criterio";
import { temasSensibles } from "../src/mocks/campanas";
import { ideas } from "../src/mocks/ideas";
import { medios } from "../src/mocks/medios";
import { brief, noticias } from "../src/mocks/noticias";
import { notasSemana } from "../src/mocks/semana";
import { interesTrends, temas } from "../src/mocks/tendencias";
import { verificaciones } from "../src/mocks/verificaciones";
import { catalogo, vistaDeEjemplo } from "../src/components/shell/catalogo";
import { radarEjemplo } from "../src/mocks/radar";
import { slugTema } from "../src/dominio/temas";
import { gruposTemas } from "../src/app/onboarding/opciones";

const destino = join(dirname(fileURLToPath(import.meta.url)), "../../supabase/seeds/ejemplo.sql");

/* ───────── Identificadores fijos ───────── */

/** UUID estable a partir de un texto: el mismo mock da siempre el mismo id. */
function uuid(...partes: string[]): string {
  const h = createHash("sha256").update(partes.join("|")).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Deben coincidir con `supabase/seed.sql`. */
const CLIENTE_A = "00000000-0000-4000-8000-00000000c00a";
const CLIENTE_B = "00000000-0000-4000-8000-00000000c00b";
const ADMIN = "00000000-0000-4000-8000-0000000ad001";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";
const CRITERIO_VERSION = "seed-1";

/* ───────── SQL ───────── */

const q = (v: string | number | boolean | null | undefined): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return `'${v.replace(/'/g, "''")}'`;
};
const arr = (xs: string[], tipo = "text") => `array[${xs.map(q).join(", ")}]::${tipo}[]`;

const salida: string[] = [];
/** Un valor que se escribe tal cual en el SQL, sin comillas (p. ej. una subconsulta). */
type Crudo = { sql: string };
const crudo = (sql: string): Crudo => ({ sql });
function insert(tabla: string, columnas: string[], filas: (string | number | boolean | null | undefined | Crudo)[][], crudas: number[] = []) {
  if (!filas.length) return;
  const valores = filas.map((f) => `  (${f.map((v, i) => (v !== null && typeof v === "object" ? v.sql : crudas.includes(i) ? String(v) : q(v))).join(", ")})`);
  salida.push(`insert into public.${tabla} (${columnas.join(", ")}) values\n${valores.join(",\n")};\n`);
}

/* ───────── Fechas: todo en hora de Colombia ───────── */

/** Momento con zona de Bogotá. */
const momento = (fecha: string, hora: string) => `${fecha} ${hora}:00-05`;
function diaAntes(fecha: string, dias = 1) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}
/**
 * Las notas de Hoy cubren desde la noche anterior hasta la edición de la mañana
 * (5 a. m. – 11 a. m.): una hora de la tarde o la noche es del día anterior.
 */
const fechaDeHora = (fecha: string, hora: string, esHoy: boolean) => (esHoy && hora >= "12:00" ? diaAntes(fecha) : fecha);

/* ───────── Medios ───────── */

const tipoFuente = { RSS: "rss", "Google News": "google_news", GDELT: "gdelt" } as const;
const medioId = (slug: string) => uuid("media", slug);

insert(
  "media",
  ["id", "slug", "nombre", "inicial", "fuente_tipo", "feed", "region", "alcance", "linea", "linea_es_ejemplo"],
  medios.map((m) => [medioId(m.id), m.id, m.nombre, m.inicial, tipoFuente[m.tipo], m.feed, m.region, m.alcance, m.linea === "a-validar" ? "a_validar" : m.linea, m.lineaEjemplo]),
);
/* La salud se calcula de la última lectura: una lectura de ejemplo por medio, a la hora del mock. */
insert(
  "ingestion_runs",
  ["media_id", "inicio", "fin", "estado", "notas_leidas", "notas_nuevas", "error"],
  medios.map((m) => [
    medioId(m.id),
    momento(brief.fecha, m.ultimaLectura),
    momento(brief.fecha, m.ultimaLectura),
    m.salud === "ok" ? "ok" : "error",
    m.notasHoy,
    m.notasHoy,
    m.salud === "ok" ? null : "Ejemplo: el feed no respondió",
  ]),
);

/* ───────── Temas ───────── */

/* El catálogo `topics` lo crea una migración con los temas del asistente:
   aquí solo se buscan por su slug. Un tema de los mocks que no esté en el
   catálogo es un error, para no dejar notas sin tema sin darse cuenta. */
const catalogoTemas = new Set(gruposTemas.flatMap((g) => g.temas));
const nombresTema = [...new Set([...temasSensibles, ...temas.map((t) => t.tema), ...notasSemana.map((n) => n.tema)])];
const fuera = nombresTema.filter((t) => !catalogoTemas.has(t));
if (fuera.length) throw new Error(`Temas de los mocks que no están en el catálogo del asistente: ${fuera.join(", ")}`);
const temaId = (nombre: string) => crudo(`(select id from public.topics where slug = ${q(slugTema(nombre))})`);

/* ───────── Notas y hechos ───────── */

const idsHoy = new Set(noticias.map((n) => n.id));
const hechoId = (slug: string) => uuid("story", slug);
const articuloPorUrl = new Map<string, string>();
const filasArticulos: (string | number | boolean | null)[][] = [];
const filasHechoArticulo: (string | number | boolean | null)[][] = [];

for (const nota of notasSemana) {
  const esHoy = idsHoy.has(nota.id);
  const vistos = new Set<string>();
  for (const art of nota.articulos) {
    let id = articuloPorUrl.get(art.url);
    if (!id) {
      id = uuid("article", art.url);
      articuloPorUrl.set(art.url, id);
      filasArticulos.push([id, medioId(art.medioId), art.url, art.titular, momento(fechaDeHora(nota.fecha, art.hora, esHoy), art.hora)]);
    }
    if (vistos.has(id)) continue;
    vistos.add(id);
    const completo = esHoy ? noticias.find((n) => n.id === nota.id)!.articulos.find((x) => x.url === art.url) : undefined;
    filasHechoArticulo.push([hechoId(nota.id), id, completo?.tono ?? "neutral", art.intensidad]);
  }
}

insert(
  "stories",
  ["id", "slug", "titular", "resumen", "resumen_ia", "confianza_ia", "topic_id", "territory_id", "alcance", "fecha", "canal", "tendencia", "delta", "es_ejemplo"],
  notasSemana.map((n) => {
    const c = noticias.find((x) => x.id === n.id);
    return [
      hechoId(n.id),
      n.id,
      n.titular,
      n.resumen,
      c?.resumenIA ?? null,
      c?.confianzaIA ?? null,
      temaId(n.tema),
      n.territorioId,
      c?.alcance ?? (n.territorioId === "nacional" ? "nacional" : "regional"),
      n.fecha,
      n.canal ?? "prensa",
      c?.tendencia ?? null,
      c?.delta ?? null,
      true,
    ];
  }),
);
insert("articles", ["id", "media_id", "url", "titular", "publicado_at"], filasArticulos);
insert("story_articles", ["story_id", "article_id", "tono", "intensidad"], filasHechoArticulo);

/* Actores: los de Hoy traen rol y menciones; los de la semana solo el nombre. */
insert(
  "story_actors",
  ["story_id", "nombre", "rol", "menciones"],
  notasSemana.flatMap((n) => {
    const c = noticias.find((x) => x.id === n.id);
    if (c) return c.actores.map((a) => [hechoId(n.id), a.nombre, a.rol, a.menciones]);
    return n.actores.map((a) => [hechoId(n.id), a.nombre, null, 1]);
  }),
);

insert(
  "story_timeline",
  ["story_id", "ocurrido_at", "texto", "orden"],
  noticias.flatMap((n) => n.lineaDeTiempo.map((l, i) => [hechoId(n.id), momento(fechaDeHora(brief.fecha, l.hora, true), l.hora), l.texto, i + 1])),
);

insert(
  "story_facts",
  ["story_id", "dato", "fuente", "url", "orden"],
  noticias.flatMap((n) => n.datosClave.map((d, i) => [hechoId(n.id), d.dato, d.fuente, d.url, i + 1])),
);

/* Tres miradas: apuntan a la nota del medio, no copian el titular. */
const filasMiradas: (string | number | boolean | null)[][] = [];
for (const n of noticias) {
  if (!n.tresMiradas) continue;
  for (const linea of ["izquierda", "centro", "derecha"] as const) {
    const m = n.tresMiradas[linea];
    const art = n.articulos.find((x) => x.medioId === m.medioId && x.titular === m.titular);
    if (!art) throw new Error(`La mirada ${linea} de ${n.id} no coincide con ninguna nota del hecho.`);
    filasMiradas.push([hechoId(n.id), linea, articuloPorUrl.get(art.url)!, arr(m.resaltar)]);
  }
}
insert("story_perspectives", ["story_id", "linea", "article_id", "resaltar"], filasMiradas, [3]);

/* ───────── Verificaciones (comunes a todos los radares) ───────── */

const veredicto = (v: string) => v.replace(/-/g, "_");
insert(
  "claims",
  ["id", "story_id", "texto", "quien", "media_id", "dicho_url", "dicho_at"],
  verificaciones.map((v) => [uuid("claim", v.id), hechoId(v.noticiaId), v.dato, v.dicho.quien, medioId(v.dicho.medioId), v.dicho.url, momento(fechaDeHora(brief.fecha, v.dicho.hora, true), v.dicho.hora)]),
);
insert(
  "fact_checks",
  ["claim_id", "veredicto", "confianza", "fuente", "fuente_tipo", "dice", "url"],
  verificaciones.map((v) => [uuid("claim", v.id), veredicto(v.veredicto), v.confianza, v.contraste.fuente, v.contraste.tipo === "oficial" ? "oficial" : "fact_checker", v.contraste.dice, v.contraste.url]),
);

/* ───────── Tendencias (todas de ejemplo) ───────── */

const filasTendencia: (string | number | boolean | null | Crudo)[][] = [];
function serie(tema: string, fuente: "medios" | "google_trends", h24: number[], d30: number[]) {
  /* h24: de las 05:00 del día anterior a las 04:00 del día del brief. */
  h24.forEach((v, k) => {
    const hora = (5 + k) % 24;
    const fecha = hora >= 5 ? diaAntes(brief.fecha) : brief.fecha;
    filasTendencia.push([temaId(tema), fuente, "hora", momento(fecha, `${String(hora).padStart(2, "0")}:00`), v, true]);
  });
  /* d30: los 30 días que terminan el día del brief (los 7 últimos son d7). */
  d30.forEach((v, k) => filasTendencia.push([temaId(tema), fuente, "dia", momento(diaAntes(brief.fecha, 29 - k), "00:00"), v, true]));
}
temas.forEach((t) => serie(t.tema, "medios", t.h24, t.d30));
interesTrends.forEach((t) => serie(t.tema, "google_trends", t.h24, t.d30));
insert("trend_points", ["topic_id", "fuente", "granularidad", "momento", "valor", "es_ejemplo"], filasTendencia);

/* ───────── Radares ───────── */

type RadarSeed = RadarCriterio & {
  id: string;
  cliente: string;
  nombre: string;
  objetivo: string;
  tamano: string;
  roles: string;
  nombreCliente: string;
  lecturas: string[];
  tono: string;
  postura: string;
  apagadas: string[];
};

const radarA: RadarSeed = {
  ...radarEjemplo,
  id: RADAR_A,
  cliente: CLIENTE_A,
  nombreCliente: radarEjemplo.vista.cliente,
  apagadas: radarEjemplo.vista.apagadas,
};

/* Segundo cliente, solo para probar que dos clientes no se cruzan. Ficticio. */
const radarB: RadarSeed = {
  id: RADAR_B,
  cliente: CLIENTE_B,
  nombre: "Radar de ejemplo · Antioquia",
  protagonista: "Candidatura de ejemplo",
  otrosNombres: [],
  objetivo: "Campaña electoral",
  tamano: "Regional: Antioquia",
  roles: "Equipo de comunicaciones",
  territorioIds: ["antioquia"],
  temas: ["Seguridad", "Servicios públicos", "Economía"],
  actores: ["Ministerio de Hacienda"],
  relaciones: { "Ministerio de Hacienda": "entidad" },
  claves: ["regla fiscal"],
  lecturas: ["el-colombiano:prensa", "semana:prensa"],
  tono: "Cercano",
  postura: "Ejemplo: priorizar seguridad rural y tarifas.",
  nombreCliente: "Equipo de ejemplo",
  apagadas: [...vistaDeEjemplo().apagadas, "/ideas"],
};

const radares = [radarA, radarB];

insert(
  "radars",
  ["id", "client_id", "nombre", "protagonista", "objetivo", "tamano", "roles", "ediciones", "nombre_cliente", "estado", "es_ejemplo", "created_by"],
  radares.map((r) => [r.id, r.cliente, r.nombre, r.protagonista ?? null, r.objetivo, r.tamano, r.roles, "array['manana']::public.brief_edicion[]", r.nombreCliente, "activo", true, ADMIN]),
  [7],
);
insert("radar_strategy", ["radar_id", "tono", "postura"], radares.map((r) => [r.id, r.tono, r.postura]));
insert("radar_keywords", ["radar_id", "palabra"], radares.flatMap((r) => r.claves.map((c) => [r.id, c])));
insert("radar_aliases", ["radar_id", "alias"], radares.flatMap((r) => r.otrosNombres.map((a) => [r.id, a])));
const actorId = (radar: string, nombre: string) => uuid("radar_actor", radar, nombre);
insert("radar_actors", ["id", "radar_id", "nombre"], radares.flatMap((r) => r.actores.map((a) => [actorId(r.id, a), r.id, a])));
insert(
  "radar_actor_relations",
  ["radar_actor_id", "relacion"],
  radares.flatMap((r) =>
    Object.entries(r.relaciones)
      .filter(([, rel]) => rel !== "seguimiento")
      .map(([a, rel]) => [actorId(r.id, a), rel]),
  ),
);
insert("radar_topics", ["radar_id", "topic_id"], radares.flatMap((r) => r.temas.map((t) => [r.id, temaId(t)])));
insert("radar_territories", ["radar_id", "territory_id"], radares.flatMap((r) => r.territorioIds.map((t) => [r.id, t])));
insert(
  "radar_media",
  ["radar_id", "media_id", "canal"],
  radares.flatMap((r) =>
    r.lecturas.map((l) => {
      const [medio, canal] = l.split(":");
      return [r.id, medioId(medio), canal];
    }),
  ),
);

/* Vista: una fila por elemento del catálogo, con su orden y si se ve. */
const vista = vistaDeEjemplo();
insert(
  "radar_sections",
  ["radar_id", "element_id", "visible", "orden"],
  radares.flatMap((r) => [
    ...vista.orden.map((id, i) => [r.id, id, !r.apagadas.includes(id), i + 1]),
    ...catalogo
      .filter((s) => s.id !== "/hoy")
      .flatMap((s) => s.funciones.map((f, i) => [r.id, f.id, !r.apagadas.includes(f.id), i + 1])),
    ...vista.ordenHoy.map((b, i) => [r.id, `hoy:${b}`, !r.apagadas.includes(`hoy:${b}`), i + 1]),
  ]),
);

/* Qué entró a cada radar, calculado con el criterio de la app. */
const filasMatch: (string | number | boolean | null)[][] = [];
const filasMotivo: (string | number | boolean | null)[][] = [];
const relacionMotivo = (m: Motivo) => (m.tipo === "actor" && m.relacion !== "seguimiento" ? m.relacion : null);
for (const r of radares) {
  for (const nota of notasSemana as NotaComun[]) {
    const ev = evaluar(nota, r);
    if (!ev) continue;
    const id = uuid("match", r.id, nota.id);
    filasMatch.push([id, r.id, hechoId(nota.id), ev.nivel, textoEntrada(ev.motivos, "usuario"), CRITERIO_VERSION]);
    ev.motivos.forEach((m, i) => filasMotivo.push([id, m.tipo, m.texto, relacionMotivo(m), m.tipo === "tema" ? m.nacional : null, i + 1]));
  }
}
insert("radar_story_matches", ["id", "radar_id", "story_id", "nivel", "entro_por_usuario", "criterio_version"], filasMatch);
insert("radar_match_reasons", ["match_id", "tipo", "texto", "relacion", "nacional", "orden"], filasMotivo);

/* ───────── Salida del radar A ───────── */

insert(
  "briefs",
  ["radar_id", "fecha", "edicion", "estado", "resumen", "ventana_desde", "ventana_hasta"],
  [[RADAR_A, brief.fecha, "manana", "listo", arr(brief.enTreintaSegundos), momento(brief.fecha, "05:00"), momento(brief.fecha, "11:00")]],
  [4],
);
insert(
  "content_ideas",
  ["radar_id", "story_id", "columna", "titulo", "gancho", "angulo", "tono", "formato", "duracion", "dato_texto", "dato_fuente", "dato_url", "confianza", "guion", "created_by"],
  ideas.map((i) => [RADAR_A, hechoId(i.noticiaId), i.columna, i.titulo, i.gancho, i.angulo, i.tono, i.formato, i.duracion ?? null, i.dato.texto, i.dato.fuente, i.dato.url, i.confianza, arr(i.guion), ADMIN]),
  [13],
);

/* ───────── Escribir ───────── */

const cabecera = `-- ════════════════════════════════════════════════════════════════════
-- Datos de ejemplo GENERADOS. No editar a mano: cambiar los mocks de web/src/mocks
-- y correr \`npm run seed:generar\` desde web/.
--
-- Todo es ficticio y va marcado como ejemplo. Se carga después de seed.sql
-- (agencia, clientes y cuentas de prueba).
--
-- Hechos: ${notasSemana.length} · notas: ${filasArticulos.length} · medios: ${medios.length} · verificaciones: ${verificaciones.length} · ideas: ${ideas.length}
-- Entradas a radares: ${filasMatch.length} (A: ${filasMatch.filter((f) => f[1] === RADAR_A).length}, B: ${filasMatch.filter((f) => f[1] === RADAR_B).length})
-- ════════════════════════════════════════════════════════════════════
`;
writeFileSync(destino, `${cabecera}\n${salida.join("\n")}`);
console.log(`Escrito ${destino}`);
console.log(cabecera.split("\n").slice(-4, -2).join("\n"));
