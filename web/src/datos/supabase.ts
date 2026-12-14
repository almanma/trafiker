import type { SupabaseClient } from "@supabase/supabase-js";
import { briefs as edicionesBrief, gruposTemas } from "@/app/onboarding/opciones";
import type { Radar } from "@/components/shell/Estado";
import { normalizarVista, visibleParaUsuario, type BloqueHoy, type IdElemento, type IdSeccion } from "@/components/shell/catalogo";
import { ordenar, TERRITORIO_NACIONAL, type Motivo, type NotaEvaluada, type Relacion } from "@/dominio/criterio";
import { hechosClave } from "@/dominio/hoy";
import { departamentos } from "@/dominio/territorios";
import type { Database } from "@/lib/db/database.types";
import type { Articulo, Linea, Medio, Mirada, SerieTema, Tendencia, Verificacion } from "@/mocks/tipos";
import type { BriefDelDia, DatosHoy, Entrada, NotaHoy, Repositorio, RolLectura } from "./tipos";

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

/* ───────── Tendencias ───────── */

/**
 * Cambio del último día frente al anterior, en %, y su lectura. Umbral: ±10 %.
 * (Los mocks traían el delta escrito a mano; aquí se calcula.)
 */
export function resumirSerie(dias: number[]): { delta: number; tendencia: Tendencia } {
  const hoy = dias.at(-1) ?? 0;
  const ayer = dias.at(-2) ?? 0;
  const delta = ayer > 0 ? Math.round(((hoy - ayer) / ayer) * 100) : hoy > 0 ? 100 : 0;
  return { delta, tendencia: delta >= 10 ? "sube" : delta <= -10 ? "baja" : "estable" };
}

/* ───────── Traducir de la base a las formas de la interfaz ───────── */

const linea = (l: Fila<"media">["linea"]): Linea => (l === "a_validar" ? "a-validar" : l);
const tipoMedio = { rss: "RSS", google_news: "Google News", gdelt: "GDELT" } as const;
const veredicto = (v: Fila<"fact_checks">["veredicto"]): Verificacion["veredicto"] => v.replace("_", "-") as Verificacion["veredicto"];

function aMedio(m: Fila<"media">, salud: Database["public"]["Views"]["media_health"]["Row"] | undefined): Medio {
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
    async hoy(opciones = {}) {
      /* Radar: el pedido o el primero que la cuenta puede ver. */
      let consultaRadar = db.from("radars").select("id, nombre, nombre_cliente, es_ejemplo").order("es_ejemplo", { ascending: false }).order("created_at").order("id").limit(1);
      if (opciones.radarId) consultaRadar = consultaRadar.eq("id", opciones.radarId);
      const radar = datos(await consultaRadar, "el radar")[0];
      if (!radar) return null;

      /* Brief más reciente; sin brief, el día de la última nota que entró. */
      const briefFila = datos(
        await db.from("briefs").select("fecha, edicion, resumen, updated_at, ventana_desde, ventana_hasta").eq("radar_id", radar.id).order("fecha", { ascending: false }).order("updated_at", { ascending: false }).limit(1),
        "el brief",
      )[0];

      const matches = datos(await db.from("radar_story_matches").select("story_id, nivel, entro_por_usuario").eq("radar_id", radar.id), "lo que entró al radar");
      const idsTodos = matches.map((m) => m.story_id);
      let fecha = briefFila?.fecha;
      if (!fecha) {
        const ultima = idsTodos.length ? datos(await db.from("stories").select("fecha").in("id", idsTodos).order("fecha", { ascending: false }).limit(1), "la última nota")[0] : undefined;
        fecha = ultima?.fecha ?? fechaBogota(new Date().toISOString());
      }

      const stories = idsTodos.length ? datos(await db.from("stories").select("*").in("id", idsTodos).eq("fecha", fecha), "los hechos") : [];
      const ids = stories.map((s) => s.id);

      const [enlaces, actores, linea_tiempo, hechosDatos, miradas, topicos, territorios, mediosFilas, salud, afirmaciones] = await Promise.all([
        db.from("story_articles").select("story_id, article_id, tono, intensidad").in("story_id", ids),
        db.from("story_actors").select("story_id, nombre, rol, menciones").in("story_id", ids).order("menciones", { ascending: false }),
        db.from("story_timeline").select("story_id, ocurrido_at, texto, orden").in("story_id", ids).order("orden"),
        db.from("story_facts").select("story_id, dato, fuente, url, orden").in("story_id", ids).order("orden"),
        db.from("story_perspectives").select("story_id, linea, article_id, resaltar").in("story_id", ids),
        db.from("topics").select("id, nombre"),
        db.from("territories").select("id, nombre"),
        db.from("media").select("*").order("nombre"),
        db.from("media_health").select("*"),
        db.from("claims").select("id, story_id, texto, quien, media_id, dicho_url, dicho_at").in("story_id", ids),
      ]);
      const filasEnlaces = datos(enlaces, "las notas de cada hecho");
      const idsArticulos = [...new Set(filasEnlaces.map((e) => e.article_id))];
      const articulos = idsArticulos.length ? datos(await db.from("articles").select("id, media_id, url, titular, publicado_at").in("id", idsArticulos), "las notas") : [];
      const claims = datos(afirmaciones, "las afirmaciones");
      const checks = claims.length ? datos(await db.from("fact_checks").select("*").in("claim_id", claims.map((c) => c.id)).order("checked_at", { ascending: false }), "las verificaciones") : [];

      const medios = datos(mediosFilas, "los medios");
      const saludPorMedio = new Map(datos(salud, "el estado de los medios").map((s) => [s.media_id, s]));
      const slugMedio = new Map(medios.map((m) => [m.id, m.slug]));
      const articuloPorId = new Map(articulos.map((a) => [a.id, a]));
      const tema = new Map(datos(topicos, "los temas").map((t) => [t.id, t.nombre]));
      const territorio = new Map(datos(territorios, "los territorios").map((t) => [t.id, t.nombre]));

      const aArticulo = (e: (typeof filasEnlaces)[number]): Articulo | null => {
        const a = articuloPorId.get(e.article_id);
        if (!a) return null;
        return { medioId: slugMedio.get(a.media_id) ?? "", titular: a.titular, hora: horaBogota(a.publicado_at), url: a.url, tono: e.tono ?? "neutral", intensidad: (e.intensidad ?? 1) as 1 | 2 | 3 };
      };

      const notas: NotaHoy[] = stories.map((s) => {
        const propias = filasEnlaces.filter((e) => e.story_id === s.id);
        const articulosNota = propias.map(aArticulo).filter((a): a is Articulo => a !== null);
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
      const motivosPorHecho = await leerMotivos(db, radar.id, opciones.rol);
      const deHoy = matches.filter((m) => slugHecho.has(m.story_id));
      const notaPorSlug = new Map(notas.map((n) => [n.id, n]));
      /* Mismo orden que el criterio de la app: nivel, canal, cobertura y hora. */
      const ordenadas: NotaEvaluada<NotaHoy>[] = ordenar(
        deHoy.map((m) => ({ nota: notaPorSlug.get(slugHecho.get(m.story_id)!)!, evaluacion: { nivel: m.nivel, motivos: motivosPorHecho.get(m.story_id) ?? [], textoUsuario: m.entro_por_usuario } })),
      );
      let entradas: Entrada[] = ordenadas.map(({ nota, evaluacion }) => ({
        notaId: nota.id,
        nivel: evaluacion.nivel,
        entroPor: evaluacion.textoUsuario!,
        ...(opciones.rol === "admin" ? { motivos: evaluacion.motivos } : {}),
      }));
      let notasOrdenadas = ordenadas.map((x) => x.nota);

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

      const temas = await leerTemas(db, fecha, tema);

      const edicion = edicionesBrief.find((e) => e.id === (briefFila?.edicion ?? "manana"))!;
      const brief: BriefDelDia = {
        fecha,
        actualizado: briefFila ? horaBogota(briefFila.updated_at) : "—",
        cliente: radar.nombre_cliente ?? "",
        edicion: edicion.nombre,
        horario: briefFila?.ventana_desde && briefFila.ventana_hasta ? `${horaLarga(briefFila.ventana_desde)} – ${horaLarga(briefFila.ventana_hasta)}` : edicion.horario,
        enTreintaSegundos: briefFila?.resumen ?? [],
      };

      const ejemplo = radar.es_ejemplo || stories.some((s) => s.es_ejemplo);
      let resultado: DatosHoy = { brief, notas: notasOrdenadas, entradas, medios: medios.map((m) => aMedio(m, saludPorMedio.get(m.id))), verificaciones, temas, esEjemplo: ejemplo };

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

    async radares() {
      return leerRadares(db);
    },
    async medios() {
      return datos(await db.from("media").select("*").order("nombre"), "los medios").map((m) => aMedio(m, undefined));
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
  const [alias, actores, temas, claves, estrategia, territorios, lecturas, secciones] = await Promise.all([
    db.from("radar_aliases").select("radar_id, alias").in("radar_id", ids),
    db.from("radar_actors").select("radar_id, nombre, radar_actor_relations(relacion)").in("radar_id", ids),
    db.from("radar_topics").select("radar_id, topics(nombre)").in("radar_id", ids),
    db.from("radar_keywords").select("radar_id, palabra").in("radar_id", ids),
    db.from("radar_strategy").select("radar_id, tono, postura").in("radar_id", ids),
    db.from("radar_territories").select("radar_id, territory_id").in("radar_id", ids),
    db.from("radar_media").select("radar_id, canal, nombre_propio, url_propia, alcance_propio, media(slug)").in("radar_id", ids),
    db.from("radar_sections").select("radar_id, element_id, visible, orden").in("radar_id", ids).order("orden"),
  ]);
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

/** Series de notas por tema (fuente «medios»): 24 horas y 30 días que terminan el día del brief. */
async function leerTemas(db: Cliente, fecha: string, nombreTema: Map<string, string>): Promise<SerieTema[]> {
  const desde = sumarDias(fecha, -29);
  const filas = datos(
    await db.from("trend_points").select("topic_id, granularidad, momento, valor").eq("fuente", "medios").gte("momento", `${sumarDias(desde, -1)}T00:00:00-05:00`).lt("momento", `${sumarDias(fecha, 1)}T00:00:00-05:00`).order("momento"),
    "las tendencias",
  );
  const porTema = new Map<string, typeof filas>();
  for (const f of filas) porTema.set(f.topic_id, [...(porTema.get(f.topic_id) ?? []), f]);

  const dias = Array.from({ length: 30 }, (_, k) => sumarDias(desde, k));
  return [...porTema.entries()].map(([id, puntos]) => {
    const diarios = new Map(puntos.filter((p) => p.granularidad === "dia").map((p) => [fechaBogota(p.momento), Number(p.valor)]));
    const d30 = dias.map((d) => diarios.get(d) ?? 0);
    const h24 = puntos
      .filter((p) => p.granularidad === "hora")
      .slice(-24)
      .map((p) => Number(p.valor));
    return { tema: nombreTema.get(id) ?? "", h24, d7: d30.slice(-7), d30, ...resumirSerie(d30) };
  });
}
