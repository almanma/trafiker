import type { SupabaseClient } from "@supabase/supabase-js";
import { briefs as edicionesBrief, gruposTemas } from "@/app/onboarding/opciones";
import type { Radar } from "@/components/shell/Estado";
import { normalizarVista, visibleParaUsuario, type BloqueHoy, type IdElemento, type IdSeccion } from "@/components/shell/catalogo";
import { ordenar, TERRITORIO_NACIONAL, type Motivo, type NotaEvaluada, type Relacion } from "@/dominio/criterio";
import { hechosClave, ordenarArticulos } from "@/dominio/hoy";
import { ordenarMedios } from "@/dominio/medios";
import { resumirSerie } from "@/dominio/temas";
import { departamentos } from "@/dominio/territorios";
import type { Database } from "@/lib/db/database.types";
import type { Articulo, Linea, Medio, Mirada, SerieTema, Verificacion } from "@/mocks/tipos";
import { leerNotasComunes } from "@/servicios/criterio";
import { aIdea, COLUMNAS_IDEA } from "@/servicios/ideas";
import { ordenarIdeas } from "@/dominio/ideas";
import { ordenarSemana, type Marcas } from "@/dominio/calibracion";
import type { Administradora, BriefDelDia, DatosHoy, Entrada, NotaHoy, Repositorio, RolLectura } from "./tipos";

type Cliente = SupabaseClient<Database>;
type Fila<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];

/* ───────── Fechas y horas: siempre en hora de Colombia ───────── */

const ZONA = "America/Bogota";
const partesBogota = (iso: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
};
/** «22:14» */
export const horaBogota = (iso: string) => partesBogota(iso).hora;
/** «2026-11-24» */
export const fechaBogota = (iso: string) => partesBogota(iso).fecha;

/** «5 a. m.», «4:30 p. m.» */
function horaLarga(iso: string) {
  const [h, m] = horaBogota(iso).split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "a. m." : "p. m."}`;
}

function sumarDias(fecha: string, dias: number) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/* ───────── Traducir de la base a las formas de la interfaz ───────── */

const linea = (l: Fila<"media">["linea"]): Linea => (l === "a_validar" ? "a-validar" : l);
const tipoMedio = { rss: "RSS", google_news: "Google News", gdelt: "GDELT" } as const;
const veredicto = (v: Fila<"fact_checks">["veredicto"]): Verificacion["veredicto"] => v.replace("_", "-") as Verificacion["veredicto"];

export function aMedio(m: Fila<"media">, salud: Database["public"]["Views"]["media_health"]["Row"] | undefined): Medio {
  return {
    id: m.slug,
    nombre: m.nombre,
    inicial: m.inicial ?? m.nombre.slice(0, 2).toUpperCase(),
    tipo: tipoMedio[m.fuente_tipo],
    region: m.region ?? "",
    alcance: m.alcance === "nacional" || m.alcance === "internacional" ? "nacional" : "regional",
    linea: linea(m.linea),
    lineaEjemplo: m.linea_es_ejemplo,
    feed: m.feed ?? "",
    salud: salud?.ultimo_estado === "error" ? "error" : "ok",
    ultimaLectura: salud?.ultima_lectura ? horaBogota(salud.ultima_lectura) : "—",
    notasHoy: salud?.notas_hoy ?? 0,
  };
}

/* ───────── Repositorio ───────── */

/** Lanza el error de Supabase con un mensaje que dice qué consulta falló. */
function datos<T>(r: { data: T | null; error: { message: string } | null }, que: string): T {
  if (r.error) throw new Error(`No se pudo leer ${que}: ${r.error.message}`);
  return r.data as T;
}

/**
 * Lee de Supabase con el cliente que reciba. Con el cliente de servidor
 * (sesión de la persona), la base aplica sus reglas: un cliente solo recibe
 * lo de sus radares y nunca las palabras clave ni los motivos completos.
 */
export function crearRepositorioSupabase(db: Cliente): Repositorio {
  return {
    async radarVigente(radarId) {
      return (radarId ? await elegirRadar(db, radarId) : null)?.id ?? (await elegirRadar(db))?.id ?? null;
    },

    async hoy(opciones = {}) {
      const dia = await radarDelDia(db, opciones.radarId);
      if (!dia) return null;
      const { radar, briefFila, fecha } = dia;

      const catalogos = await leerCatalogos(db);
      const hechos = await leerHechos(db, radar.id, { desde: fecha, hasta: fecha }, opciones.rol, catalogos);
      let { notas: notasOrdenadas, entradas } = hechos;
      const { verificaciones } = hechos;

      const temas = await leerTemas(db, fecha, catalogos.tema, radar.es_ejemplo);

      const edicion = edicionesBrief.find((e) => e.id === (briefFila?.edicion ?? "manana"))!;
      const brief: BriefDelDia = {
        fecha,
        actualizado: briefFila ? horaBogota(briefFila.updated_at) : "—",
        cliente: radar.nombre_cliente ?? "",
        edicion: edicion.nombre,
        horario: briefFila?.ventana_desde && briefFila.ventana_hasta ? `${horaLarga(briefFila.ventana_desde)} – ${horaLarga(briefFila.ventana_hasta)}` : edicion.horario,
        enTreintaSegundos: briefFila?.resumen ?? [],
      };

      const ejemplo = radar.es_ejemplo || hechos.esEjemplo;
      let resultado: DatosHoy = { brief, notas: notasOrdenadas, entradas, medios: catalogos.medios.map((m) => aMedio(m, catalogos.salud.get(m.id))), verificaciones, temas, esEjemplo: ejemplo };

      /* Una cuenta de cliente no recibe lo que su radar tiene apagado: ni oculto ni vacío en pantalla. */
      if (opciones.rol !== "admin") {
        const visible = await leerVisibles(db, radar.id);
        const { clave, resto } = hechosClave(notasOrdenadas);
        const quedan = new Set([...(visible("hoy:hechos") ? clave : []), ...(visible("hoy:otros") ? resto : [])].map((n) => n.id));
        notasOrdenadas = notasOrdenadas.filter((n) => quedan.has(n.id));
        entradas = entradas.filter((e) => quedan.has(e.notaId));
        resultado = {
          ...resultado,
          notas: notasOrdenadas,
          entradas,
          brief: visible("hoy:resumen") ? brief : { ...brief, enTreintaSegundos: [] },
          medios: visible("hoy:fuentes") ? resultado.medios : [],
          verificaciones: visible("/verificacion") ? verificaciones.filter((v) => quedan.has(v.noticiaId)) : [],
          temas: visible("hoy:cifras") && visible("/tendencias") ? temas : [],
        };
      }
      return resultado;
    },

    async matriz(opciones = {}) {
      const dia = await radarDelDia(db, opciones.radarId);
      if (!dia) return null;
      const visible = await visiblesPara(db, dia.radar.id, opciones.rol);
      if (!visible("/matriz")) return null;
      const hechos = await leerHechos(db, dia.radar.id, { desde: dia.fecha, hasta: dia.fecha }, opciones.rol, await leerCatalogos(db));
      let notas = hechos.notas;
      /*
       * Sin «Mismo hecho, tres miradas» no viajan las miradas escritas (con sus palabras resaltadas).
       * «Matriz» no tiene datos propios: cada nota con su medio, tono e intensidad ya la ve la cuenta en
       * la ficha de Hoy. Recortarlas cambiaría las cifras de las miradas frente a «Ver como usuario».
       */
      if (!visible("matriz:miradas")) notas = notas.map((n) => ({ ...n, tresMiradas: undefined }));
      return { fecha: dia.fecha, notas, entradas: hechos.entradas, esEjemplo: dia.radar.es_ejemplo || hechos.esEjemplo };
    },

    async verificaciones(opciones = {}) {
      const dia = await radarDelDia(db, opciones.radarId);
      if (!dia) return null;
      if (!(await visiblesPara(db, dia.radar.id, opciones.rol))("/verificacion")) return null;
      const hechos = await leerHechos(db, dia.radar.id, { desde: dia.fecha, hasta: dia.fecha }, opciones.rol, await leerCatalogos(db));
      return { fecha: dia.fecha, notas: hechos.notas, entradas: hechos.entradas, verificaciones: hechos.verificaciones, esEjemplo: dia.radar.es_ejemplo || hechos.esEjemplo };
    },

    async tendencias(opciones = {}) {
      const dia = await radarDelDia(db, opciones.radarId);
      if (!dia) return null;
      const { radar, fecha } = dia;
      const visible = await visiblesPara(db, radar.id, opciones.rol);
      if (!visible("/tendencias")) return null;
      const catalogos = await leerCatalogos(db);
      const [medios, trends, hechosDia, hechosSemana] = await Promise.all([
        visible("tendencias:medios") ? leerSeries(db, fecha, catalogos.tema, "medios", radar.es_ejemplo) : null,
        visible("tendencias:trends") ? leerSeries(db, fecha, catalogos.tema, "google_trends", radar.es_ejemplo) : null,
        visible("tendencias:mapa") ? leerHechos(db, radar.id, { desde: fecha, hasta: fecha }, opciones.rol, catalogos) : null,
        visible("tendencias:semana") ? leerHechos(db, radar.id, { desde: sumarDias(fecha, -13), hasta: fecha }, opciones.rol, catalogos) : null,
      ]);
      const delRadar = (h: Awaited<ReturnType<typeof leerHechos>>) => ({ fecha, notas: h.notas, entradas: h.entradas, esEjemplo: radar.es_ejemplo || h.esEjemplo });
      const dias30 = Array.from({ length: 30 }, (_, k) => sumarDias(fecha, k - 29)).map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`);
      return {
        etiquetas: { h24: medios?.horas ?? trends?.horas ?? horasDelDia, d7: dias30.slice(-7), d30: dias30 },
        temas: medios?.series ?? [],
        trends: (trends?.series ?? []).map(({ tema, h24, d7, d30 }) => ({ tema, h24, d7, d30 })),
        /* Todavía no se calcula con la base: la pantalla dice «sin dato», nunca inventa cifras. */
        enAscenso: null,
        mapa: hechosDia && delRadar(hechosDia),
        semana: hechosSemana && {
          ...delRadar(hechosSemana),
          semanas: { actual: { desde: sumarDias(fecha, -6), hasta: fecha }, anterior: { desde: sumarDias(fecha, -13), hasta: sumarDias(fecha, -7) } },
        },
        esEjemplo: radar.es_ejemplo || Boolean(hechosDia?.esEjemplo || hechosSemana?.esEjemplo),
      };
    },

    async indice(opciones = {}) {
      /* Lo mismo que ve la cuenta en Hoy: a un cliente no le llegan las notas de un bloque apagado. */
      const hoy = (await this.hoy(opciones)) ?? (opciones.radarId ? await this.hoy({ rol: opciones.rol }) : null);
      return { listo: true, notas: (hoy?.notas ?? []).map(({ id, titular, tema }) => ({ id, titular, tema })) };
    },

    async noticia(id, opciones = {}) {
      const radar = await elegirRadar(db, opciones.radarId);
      if (!radar) return null;
      /* Solo si entró al radar: la ficha de una nota ajena responde igual que una que no existe. */
      const hechos = await leerHechos(db, radar.id, { slug: id }, opciones.rol, await leerCatalogos(db));
      return hechos.notas[0] ?? null;
    },

    async radares() {
      return leerRadares(db);
    },
    async medios() {
      const filas = datos(await db.from("media").select("slug, nombre, inicial, fuente_tipo, region, alcance, linea, linea_es_ejemplo"), "los medios");
      return ordenarMedios(filas).map((m) => ({
        id: m.slug,
        nombre: m.nombre,
        inicial: m.inicial ?? m.nombre.slice(0, 2).toUpperCase(),
        tipo: tipoMedio[m.fuente_tipo],
        region: m.region ?? "",
        alcance: m.alcance === "nacional" || m.alcance === "internacional" ? ("nacional" as const) : ("regional" as const),
        linea: linea(m.linea),
        lineaEjemplo: m.linea_es_ejemplo,
      }));
    },
    async estadoMedios(opciones = {}) {
      /* El estado de la lectura solo va a la página Medios: a un cliente, si su radar la tiene prendida. */
      if (opciones.rol !== "admin") {
        const radar = await elegirRadar(db, opciones.radarId);
        if (!radar || !(await leerVisibles(db, radar.id))("/fuentes")) return null;
      }
      const { medios, salud } = await leerCatalogos(db);
      const lista = medios.map((m) => aMedio(m, salud.get(m.id)));
      if (opciones.rol !== "admin") return lista;
      /* A una administradora: quién validó cada línea y cuándo. */
      const nombres = await nombresDePerfiles(db, medios.map((m) => m.linea_validada_por));
      return lista.map((x, i) => {
        const m = medios[i];
        return m.linea_validada_por && m.linea_validada_at && !m.linea_es_ejemplo ? { ...x, lineaValidada: { por: nombres.get(m.linea_validada_por) ?? "Alguien del equipo", fecha: m.linea_validada_at } } : x;
      });
    },
    async calibracion(opciones = {}) {
      /* «Calibrar criterio» es solo para administradoras: a un cliente no le llega nada, ni las notas. */
      if (opciones.rol !== "admin") return null;
      const radar = await elegirRadar(db, opciones.radarId);
      if (!radar) return null;
      /* La semana: los 14 días que terminan en el último día con notas en la base común. */
      /* Un radar real solo ve notas reales, y uno de ejemplo, solo las de ejemplo. */
      const ultima = datos(await db.from("stories").select("fecha").eq("es_ejemplo", radar.es_ejemplo).order("fecha", { ascending: false }).limit(1), "la última nota")[0]?.fecha;
      const desde = sumarDias(ultima ?? fechaBogota(new Date().toISOString()), -13);
      const [{ notas, idPorSlug }, filasMarcas, fila, admins, reales, { data: yo }] = await Promise.all([
        leerNotasComunes(db, { desde, esEjemplo: radar.es_ejemplo }),
        db.from("calibration_marks").select("story_id, valor, marked_by, marked_at").eq("radar_id", radar.id),
        db.from("radar_calibration").select("responsable_id").eq("radar_id", radar.id).maybeSingle(),
        leerAdministradoras(db, radar.id),
        db.from("stories").select("id", { count: "exact", head: true }).gte("fecha", desde).eq("es_ejemplo", false),
        db.auth.getUser(),
      ]);
      const slugPorId = new Map([...idPorSlug].map(([slug, id]) => [id, slug]));
      const nombre = new Map(admins.map((a) => [a.id, a.nombre]));
      const marcas: Marcas = {};
      for (const m of datos(filasMarcas, "las marcas")) {
        const slug = slugPorId.get(m.story_id);
        if (slug) marcas[slug] = { marca: m.valor, por: nombre.get(m.marked_by) ?? "otra persona", fecha: m.marked_at };
      }
      /* Si la responsable dejó de ser administradora de la agencia, el radar queda sin responsable. */
      const responsable = admins.find((a) => a.id === datos(fila, "la responsable")?.responsable_id) ?? null;
      if (reales.error) throw new Error(`No se pudo leer si las notas son de ejemplo: ${reales.error.message}`);
      return {
        radarId: radar.id,
        notas: ordenarSemana(notas),
        marcas,
        responsable,
        puedoMarcar: !!responsable && responsable.id === yo.user?.id,
        esEjemplo: notas.length > 0 && reales.count === 0,
      };
    },
    async administradoras(radarId) {
      /* A un cliente no le llega ninguna: solo una administradora de la agencia ve la lista. */
      const [admins, { data: yo }] = await Promise.all([leerAdministradoras(db, radarId), db.auth.getUser()]);
      return admins.some((a) => a.id === yo.user?.id) ? admins : [];
    },
    async ideas(opciones = {}) {
      const radar = await elegirRadar(db, opciones.radarId);
      if (!radar) return null;
      /* A un cliente con «Ideas» apagada no le llega nada; las reglas de la base tampoco se las dejan leer. */
      if (opciones.rol !== "admin" && !(await leerVisibles(db, radar.id))("/ideas")) return null;
      const filas = datos(await db.from("content_ideas").select(COLUMNAS_IDEA).eq("radar_id", radar.id), "las ideas");
      return { radarId: radar.id, ideas: ordenarIdeas(filas.map(aIdea)), esEjemplo: radar.es_ejemplo };
    },
    async clientes() {
      /* Las reglas solo le dejan ver a una administradora los clientes de su agencia; a un cliente, ninguno. */
      const { data: { user } } = await db.auth.getUser();
      if (!user) return [];
      const agencias = datos(await db.from("memberships").select("organization_id").eq("user_id", user.id).eq("rol", "admin").not("organization_id", "is", null), "la agencia");
      if (!agencias.length) return [];
      const ids = agencias.map((a) => a.organization_id!);
      return datos(await db.from("clients").select("id, nombre").in("organization_id", ids).order("nombre"), "los clientes");
    },
  };
}

/** Administradoras de la agencia del radar, por nombre. Las reglas solo dejan ver las de la propia agencia. */
async function leerAdministradoras(db: Cliente, radarId: string): Promise<Administradora[]> {
  const radar = await db.from("radars").select("client_id").eq("id", radarId).maybeSingle();
  if (radar.error) throw new Error(`No se pudo leer el radar: ${radar.error.message}`);
  if (!radar.data) return [];
  const cliente = await db.from("clients").select("organization_id").eq("id", radar.data.client_id).maybeSingle();
  if (cliente.error) throw new Error(`No se pudo leer la agencia del radar: ${cliente.error.message}`);
  const org = cliente.data?.organization_id;
  if (!org) return [];
  const filas = datos(await db.from("memberships").select("user_id, profiles(nombre)").eq("organization_id", org).eq("rol", "admin"), "las administradoras");
  return filas
    .map((m) => ({ id: m.user_id, nombre: m.profiles?.nombre ?? "Sin nombre" }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/* ───────── Lectura común: el radar, los catálogos y los hechos que entraron ───────── */

/** El nombre de cada perfil que la cuenta puede ver. */
export async function nombresDePerfiles(db: Cliente, ids: (string | null)[]) {
  const unicos = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (!unicos.length) return new Map<string, string>();
  const filas = datos(await db.from("profiles").select("id, nombre").in("id", unicos), "los perfiles");
  return new Map(filas.map((f) => [f.id, f.nombre ?? ""]));
}

/** El radar pedido, o el primero que la cuenta puede ver. null si no ve ninguno. */
async function elegirRadar(db: Cliente, radarId?: string) {
  let consulta = db.from("radars").select("id, nombre, nombre_cliente, es_ejemplo").order("es_ejemplo", { ascending: false }).order("created_at").order("id").limit(1);
  if (radarId) consulta = consulta.eq("id", radarId);
  return datos(await consulta, "el radar")[0] ?? null;
}

/** El radar y su día: el del brief más reciente o, sin brief, el de la última nota que entró. */
async function radarDelDia(db: Cliente, radarId?: string) {
  const radar = await elegirRadar(db, radarId);
  if (!radar) return null;
  const briefFila = datos(
    await db.from("briefs").select("fecha, edicion, resumen, updated_at, ventana_desde, ventana_hasta").eq("radar_id", radar.id).order("fecha", { ascending: false }).order("updated_at", { ascending: false }).limit(1),
    "el brief",
  )[0];
  return { radar, briefFila, fecha: briefFila?.fecha ?? (await ultimoDia(db, radar.id)) };
}

/** Qué ve la cuenta: una administradora, todo; un cliente, lo que su radar tiene prendido. */
async function visiblesPara(db: Cliente, radarId: string, rol: RolLectura | undefined): Promise<(id: IdElemento) => boolean> {
  return rol === "admin" ? () => true : leerVisibles(db, radarId);
}

/** Día de la última nota que entró al radar (o hoy, si no entró ninguna). */
async function ultimoDia(db: Cliente, radarId: string): Promise<string> {
  const ultima = datos(
    await db.from("radar_story_matches").select("stories!inner(fecha)").eq("radar_id", radarId),
    "la última nota",
  )
    .map((m) => m.stories.fecha)
    .sort()
    .at(-1);
  return ultima ?? fechaBogota(new Date().toISOString());
}

/** Medios, su estado, temas y territorios: lo que se usa para traducir cualquier hecho. */
async function leerCatalogos(db: Cliente) {
  const [mediosFilas, salud, topicos, territorios] = await Promise.all([
    db.from("media").select("*").order("nombre"),
    db.from("media_health").select("*"),
    db.from("topics").select("id, nombre"),
    db.from("territories").select("id, nombre"),
  ]);
  const medios = ordenarMedios(datos(mediosFilas, "los medios"));
  return {
    medios,
    salud: new Map(datos(salud, "el estado de los medios").map((s) => [s.media_id, s])),
    slugMedio: new Map(medios.map((m) => [m.id, m.slug])),
    tema: new Map(datos(topicos, "los temas").map((t) => [t.id, t.nombre])),
    territorio: new Map(datos(territorios, "los territorios").map((t) => [t.id, t.nombre])),
  };
}
type Catalogos = Awaited<ReturnType<typeof leerCatalogos>>;

/**
 * Los hechos que entraron al radar entre dos fechas (de Colombia), o uno por su código, en el orden del
 * criterio, con sus entradas («Entró por…») y las verificaciones de esos hechos.
 * Los motivos completos solo van para una administradora.
 */
async function leerHechos(db: Cliente, radarId: string, filtro: { desde: string; hasta: string } | { slug: string }, rol: RolLectura | undefined, catalogos: Catalogos) {
  const matches = datos(await db.from("radar_story_matches").select("story_id, nivel, entro_por_usuario").eq("radar_id", radarId), "lo que entró al radar");
  const idsTodos = matches.map((m) => m.story_id);
  let consulta = db.from("stories").select("*").in("id", idsTodos);
  consulta = "slug" in filtro ? consulta.eq("slug", filtro.slug) : consulta.gte("fecha", filtro.desde).lte("fecha", filtro.hasta);
  const stories = idsTodos.length ? datos(await consulta, "los hechos") : [];
  const ids = stories.map((s) => s.id);
  const { slugMedio, tema, territorio } = catalogos;

  const [enlaces, actores, linea_tiempo, hechosDatos, miradas, afirmaciones, lecturas] = await Promise.all([
    db.from("story_articles").select("story_id, article_id, tono, intensidad").in("story_id", ids),
    db.from("story_actors").select("story_id, nombre, rol, menciones").in("story_id", ids).order("menciones", { ascending: false }),
    db.from("story_timeline").select("story_id, ocurrido_at, texto, orden").in("story_id", ids).order("orden"),
    db.from("story_facts").select("story_id, dato, fuente, url, orden").in("story_id", ids).order("orden"),
    db.from("story_perspectives").select("story_id, linea, article_id, resaltar").in("story_id", ids),
    db.from("claims").select("id, story_id, texto, quien, media_id, dicho_url, dicho_at").in("story_id", ids),
    /* Los medios del catálogo que sigue el radar: dan prioridad dentro de cada nivel. */
    db.from("radar_media").select("media(slug)").eq("radar_id", radarId).not("media_id", "is", null),
  ]);
  const mediosRadar = new Set(datos(lecturas, "los medios del radar").flatMap((l) => (l.media ? [l.media.slug] : [])));
  const filasEnlaces = datos(enlaces, "las notas de cada hecho");
  const idsArticulos = [...new Set(filasEnlaces.map((e) => e.article_id))];
  const articulos = idsArticulos.length ? datos(await db.from("articles").select("id, media_id, url, titular, publicado_at").in("id", idsArticulos), "las notas") : [];
  const claims = datos(afirmaciones, "las afirmaciones");
  const checks = claims.length ? datos(await db.from("fact_checks").select("*").in("claim_id", claims.map((c) => c.id)).order("checked_at", { ascending: false }), "las verificaciones") : [];
  const articuloPorId = new Map(articulos.map((a) => [a.id, a]));

  const aArticulo = (e: (typeof filasEnlaces)[number]): Articulo | null => {
    const a = articuloPorId.get(e.article_id);
    if (!a) return null;
    return { medioId: slugMedio.get(a.media_id) ?? "", titular: a.titular, hora: horaBogota(a.publicado_at), url: a.url, tono: e.tono ?? "neutral", intensidad: (e.intensidad ?? 1) as 1 | 2 | 3 };
  };

  const notas: NotaHoy[] = stories.map((s) => {
    const propias = filasEnlaces.filter((e) => e.story_id === s.id);
    const publicado = new Map<Articulo, string>();
    for (const e of propias) {
      const a = aArticulo(e);
      if (a) publicado.set(a, new Date(articuloPorId.get(e.article_id)!.publicado_at).toISOString());
    }
    const articulosNota = ordenarArticulos([...publicado.keys()], (a) => publicado.get(a)!);
    const mirada = (l: "izquierda" | "centro" | "derecha"): Mirada | undefined => {
      const m = datos(miradas, "las tres miradas").find((x) => x.story_id === s.id && x.linea === l);
      const a = m && articuloPorId.get(m.article_id);
      return m && a ? { medioId: slugMedio.get(a.media_id) ?? "", titular: a.titular, resaltar: m.resaltar ?? [] } : undefined;
    };
    const [izquierda, centro, derecha] = [mirada("izquierda"), mirada("centro"), mirada("derecha")];
    return {
      id: s.slug,
      titular: s.titular,
      resumen: s.resumen ?? "",
      resumenIA: s.resumen_ia ?? "",
      confianzaIA: s.confianza_ia ?? 0,
      tema: (s.topic_id && tema.get(s.topic_id)) || "",
      territorio: (s.territory_id && territorio.get(s.territory_id)) || "",
      territorioId: s.territory_id ?? "nacional",
      alcance: s.alcance === "nacional" || s.alcance === "internacional" ? "nacional" : "regional",
      tendencia: s.tendencia ?? "estable",
      delta: s.delta ?? 0,
      fecha: s.fecha,
      canal: s.canal,
      articulos: articulosNota,
      lineaDeTiempo: datos(linea_tiempo, "la línea de tiempo")
        .filter((l) => l.story_id === s.id)
        .map((l) => ({ hora: l.ocurrido_at ? horaBogota(l.ocurrido_at) : "", texto: l.texto })),
      actores: datos(actores, "los actores")
        .filter((a) => a.story_id === s.id)
        .map((a) => ({ nombre: a.nombre, rol: a.rol ?? "", menciones: a.menciones })),
      datosClave: datos(hechosDatos, "los datos clave")
        .filter((d) => d.story_id === s.id)
        .map((d) => ({ dato: d.dato, fuente: d.fuente, url: d.url })),
      tresMiradas: izquierda && centro && derecha ? { izquierda, centro, derecha } : undefined,
    };
  });

  const slugHecho = new Map(stories.map((s) => [s.id, s.slug]));
  /* Motivos completos: la base solo se los da a una administradora (a un cliente, ninguno). */
  const motivosPorHecho = await leerMotivos(db, radarId, rol);
  const delRango = matches.filter((m) => slugHecho.has(m.story_id));
  const notaPorSlug = new Map(notas.map((n) => [n.id, n]));
  /* Mismo orden que el criterio de la app: nivel, medios del radar, canal, cobertura y hora. */
  const ordenadas: NotaEvaluada<NotaHoy>[] = ordenar(
    delRango.map((m) => ({ nota: notaPorSlug.get(slugHecho.get(m.story_id)!)!, evaluacion: { nivel: m.nivel, motivos: motivosPorHecho.get(m.story_id) ?? [], textoUsuario: m.entro_por_usuario } })),
    mediosRadar,
  );
  const entradas: Entrada[] = ordenadas.map(({ nota, evaluacion }) => ({
    notaId: nota.id,
    nivel: evaluacion.nivel,
    entroPor: evaluacion.textoUsuario!,
    ...(rol === "admin" ? { motivos: evaluacion.motivos } : {}),
  }));

  /* Una verificación por afirmación: el contraste más reciente. Sin contraste, no se muestra. */
  const verificaciones: Verificacion[] = claims.flatMap((c) => {
    const f = checks.find((x) => x.claim_id === c.id);
    if (!f) return [];
    return [
      {
        id: c.id,
        dato: c.texto,
        noticiaId: slugHecho.get(c.story_id) ?? "",
        dicho: { medioId: (c.media_id && slugMedio.get(c.media_id)) || "", hora: c.dicho_at ? horaBogota(c.dicho_at) : "", url: c.dicho_url, quien: c.quien ?? "" },
        contraste: { fuente: f.fuente, tipo: f.fuente_tipo === "oficial" ? "oficial" : "fact-checker", dice: f.dice ?? "", url: f.url },
        veredicto: veredicto(f.veredicto),
        confianza: f.confianza ?? 0,
      },
    ];
  });

  return { notas: ordenadas.map((x) => x.nota), entradas, verificaciones, esEjemplo: stories.some((s) => s.es_ejemplo) };
}

/** Motivos completos de cada hecho del radar. A una cuenta de cliente la base no le da ninguno. */
async function leerMotivos(db: Cliente, radarId: string, rol?: RolLectura): Promise<Map<string, Motivo[]>> {
  const porHecho = new Map<string, Motivo[]>();
  if (rol !== "admin") return porHecho;
  const filas = datos(
    await db.from("radar_match_reasons").select("tipo, texto, relacion, nacional, orden, radar_story_matches!inner(radar_id, story_id)").eq("radar_story_matches.radar_id", radarId).order("orden"),
    "los motivos",
  );
  for (const f of filas) {
    const id = f.radar_story_matches.story_id;
    const m: Motivo =
      f.tipo === "actor"
        ? { tipo: "actor", texto: f.texto, relacion: (f.relacion ?? "seguimiento") as Relacion }
        : f.tipo === "tema"
          ? { tipo: "tema", texto: f.texto, nacional: f.nacional ?? false }
          : { tipo: f.tipo, texto: f.texto };
    porHecho.set(id, [...(porHecho.get(id) ?? []), m]);
  }
  return porHecho;
}

/** ¿Se ve este elemento para el cliente? Las mismas reglas que la interfaz (`visibleParaUsuario`). */
async function leerVisibles(db: Cliente, radarId: string) {
  const filas = datos(await db.from("radar_sections").select("element_id, visible").eq("radar_id", radarId), "la vista del radar");
  const vista = normalizarVista({ apagadas: filas.filter((f) => !f.visible).map((f) => f.element_id as IdElemento) });
  return (id: IdElemento) => visibleParaUsuario(vista, id);
}

const nombreEdicion = (e: string) => edicionesBrief.find((b) => b.id === e)?.nombre ?? e;

/** Los radares que la cuenta puede ver, en la forma de la interfaz. Lo privado llega vacío a un cliente. */
async function leerRadares(db: Cliente): Promise<Radar[]> {
  const filas = datos(
    await db.from("radars").select("id, client_id, nombre, protagonista, objetivo, tamano, roles, ediciones, nombre_cliente, logo_path, es_ejemplo, archived_at, created_at, updated_at").order("es_ejemplo", { ascending: false }).order("created_at").order("id"),
    "los radares",
  );
  if (!filas.length) return [];
  const ids = filas.map((r) => r.id);
  const [alias, actores, temas, claves, estrategia, territorios, lecturas, secciones, calibracion] = await Promise.all([
    db.from("radar_aliases").select("radar_id, alias").in("radar_id", ids),
    db.from("radar_actors").select("radar_id, nombre, radar_actor_relations(relacion)").in("radar_id", ids),
    db.from("radar_topics").select("radar_id, topics(nombre)").in("radar_id", ids),
    db.from("radar_keywords").select("radar_id, palabra").in("radar_id", ids),
    db.from("radar_strategy").select("radar_id, tono, postura").in("radar_id", ids),
    db.from("radar_territories").select("radar_id, territory_id").in("radar_id", ids),
    db.from("radar_media").select("radar_id, canal, nombre_propio, url_propia, alcance_propio, media(slug)").in("radar_id", ids),
    db.from("radar_sections").select("radar_id, element_id, visible, orden").in("radar_id", ids).order("orden"),
    /* 🔒 Solo una administradora la lee: a un cliente le llega vacía. */
    db.from("radar_calibration").select("radar_id, responsable_id").in("radar_id", ids),
  ]);
  const responsables = new Map(datos(calibracion, "quién calibra cada radar").map((k) => [k.radar_id, k.responsable_id]));
  const de = <T extends { radar_id: string }>(lista: T[], id: string) => lista.filter((x) => x.radar_id === id);
  const fActores = datos(actores, "los actores");
  const fSecciones = datos(secciones, "la vista");
  const logos = await enlacesDeLogos(db, filas.flatMap((r) => (r.logo_path ? [r.logo_path] : [])));
  const radares = filas.map((r) => {
    const terr = de(datos(territorios, "los territorios"), r.id).map((t) => t.territory_id);
    const todos = terr.length >= departamentos.length;
    const relaciones: Record<string, Relacion> = {};
    for (const a of de(fActores, r.id)) {
      const rel = a.radar_actor_relations as { relacion: Relacion } | { relacion: Relacion }[] | null;
      const x = Array.isArray(rel) ? rel[0] : rel;
      if (x) relaciones[a.nombre] = x.relacion;
    }
    const sec = de(fSecciones, r.id);
    const est = de(datos(estrategia, "la estrategia"), r.id)[0];
    const lect = de(datos(lecturas, "los medios del radar"), r.id);
    return {
      id: r.id,
      nombre: r.nombre,
      protagonista: r.protagonista ?? undefined,
      otrosNombres: de(datos(alias, "los otros nombres"), r.id).map((a) => a.alias),
      creado: r.created_at.slice(0, 10),
      territorio: todos ? TERRITORIO_NACIONAL : terr.map((t) => departamentos.find((d) => d.id === t)?.nombre ?? t).join(", "),
      territorioIds: terr,
      objetivo: r.objetivo ?? "",
      tamano: r.tamano ?? "",
      roles: r.roles ?? "",
      temas: de(datos(temas, "los temas"), r.id)
        .flatMap((t) => (t.topics ? [t.topics.nombre] : []))
        .sort((a, b) => ordenTema(a) - ordenTema(b)),
      actores: de(fActores, r.id).map((a) => a.nombre),
      relaciones,
      lecturas: lect.filter((l) => l.media).map((l) => `${l.media!.slug}:${l.canal}`),
      mediosPropios: lect
        .filter((l) => !l.media && l.nombre_propio)
        .map((l) => ({ nombre: l.nombre_propio!, url: l.url_propia ?? "", formato: l.canal, alcance: l.alcance_propio ?? "nacional" }) as Radar["mediosPropios"][number]),
      claves: de(datos(claves, "las palabras clave"), r.id).map((c) => c.palabra),
      tono: est?.tono ?? "",
      postura: est?.postura ?? "",
      briefs: (r.ediciones ?? []).map(nombreEdicion).join(", "),
      vista: normalizarVista(
        {
          cliente: r.nombre_cliente ?? "",
          orden: sec.filter((x) => x.element_id.startsWith("/")).map((x) => x.element_id as IdSeccion),
          ordenHoy: sec.filter((x) => x.element_id.startsWith("hoy:")).map((x) => x.element_id.slice(4) as BloqueHoy),
          apagadas: sec.filter((x) => !x.visible).map((x) => x.element_id as IdElemento),
        },
        r.protagonista ?? "",
      ),
      ejemplo: r.es_ejemplo || undefined,
      archivado: r.archived_at ? true : undefined,
      clienteId: r.client_id,
      version: r.updated_at,
      ...(responsables.has(r.id) ? { responsableCalibracion: responsables.get(r.id) ?? null } : {}),
    } satisfies Radar;
  });
  /* El logo va después de `normalizarVista`, que solo acepta imágenes incrustadas: aquí es un enlace firmado. */
  return radares.map((r, i) => {
    const enlace = filas[i].logo_path && logos.get(filas[i].logo_path!);
    return enlace ? { ...r, vista: { ...r.vista, logo: enlace } } : r;
  });
}

/** La base no guarda el orden de los temas: se muestran en el orden del catálogo. */
const posicionTema = new Map(gruposTemas.flatMap((g) => g.temas).map((t, i) => [t, i]));
const ordenTema = (t: string) => posicionTema.get(t) ?? posicionTema.size;

/** Una hora: lo que dura la página abierta sin recargar. */
const VIGENCIA_LOGO = 60 * 60;

/** Enlaces firmados de los logos (la carpeta es privada). Si uno falla, el radar sigue sin logo. */
async function enlacesDeLogos(db: Cliente, rutas: string[]): Promise<Map<string, string>> {
  if (!rutas.length) return new Map();
  const { data } = await db.storage.from("logos").createSignedUrls(rutas, VIGENCIA_LOGO);
  return new Map((data ?? []).flatMap((x) => (x.path && x.signedUrl && !x.error ? [[x.path, x.signedUrl] as [string, string]] : [])));
}

/** Rótulos de 24 horas cuando la base no trae puntos por hora: de 5 a. m. a 4 a. m., como el brief de la mañana. */
const horasDelDia = Array.from({ length: 24 }, (_, i) => `${String((5 + i) % 24).padStart(2, "0")}:00`);

/** Series de notas por tema (fuente «medios»): 24 horas y 30 días que terminan el día del brief. */
async function leerTemas(db: Cliente, fecha: string, nombreTema: Map<string, string>, esEjemplo: boolean): Promise<SerieTema[]> {
  return (await leerSeries(db, fecha, nombreTema, "medios", esEjemplo)).series;
}

/**
 * Series por tema de una fuente de la base común («medios»: notas publicadas;
 * «google_trends»: interés de búsqueda), 24 horas y 30 días que terminan el día
 * del brief, con los rótulos de las 24 horas.
 */
/** Las series de un tema. Un radar real solo lee series reales; uno de ejemplo, solo las de ejemplo. */
async function leerSeries(
  db: Cliente,
  fecha: string,
  nombreTema: Map<string, string>,
  fuente: Database["public"]["Enums"]["trend_fuente"],
  esEjemplo: boolean,
): Promise<{ series: SerieTema[]; horas: string[] }> {
  const desde = sumarDias(fecha, -29);
  const filas = datos(
    await db.from("trend_points").select("topic_id, granularidad, momento, valor").eq("fuente", fuente).eq("es_ejemplo", esEjemplo).gte("momento", `${sumarDias(desde, -1)}T00:00:00-05:00`).lt("momento", `${sumarDias(fecha, 1)}T00:00:00-05:00`).order("momento"),
    "las tendencias",
  );
  const porTema = new Map<string, typeof filas>();
  for (const f of filas) porTema.set(f.topic_id, [...(porTema.get(f.topic_id) ?? []), f]);

  const dias = Array.from({ length: 30 }, (_, k) => sumarDias(desde, k));
  const series = [...porTema.entries()]
    .map(([id, puntos]) => {
      const diarios = new Map(puntos.filter((p) => p.granularidad === "dia").map((p) => [fechaBogota(p.momento), Number(p.valor)]));
      const d30 = dias.map((d) => diarios.get(d) ?? 0);
      const h24 = puntos
        .filter((p) => p.granularidad === "hora")
        .slice(-24)
        .map((p) => Number(p.valor));
      return { tema: nombreTema.get(id) ?? "", h24, d7: d30.slice(-7), d30, ...resumirSerie(d30) };
    })
    /* La base no guarda un orden: el del catálogo, para que no cambie entre lecturas. */
    .sort((a, b) => ordenTema(a.tema) - ordenTema(b.tema) || a.tema.localeCompare(b.tema));
  const momentosHora = [...new Set(filas.filter((f) => f.granularidad === "hora").map((f) => new Date(f.momento).toISOString()))].sort().slice(-24);
  return { series, horas: momentosHora.length === 24 ? momentosHora.map(horaBogota) : horasDelDia };
}
