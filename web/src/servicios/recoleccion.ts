/**
 * Recolección real: lee cada medio activo del catálogo común una sola vez, guarda las notas nuevas
 * en `articles` y deja una fila por medio en `ingestion_runs`.
 * Necesita el cliente de administrador (service role): corre en el computador del equipo, nunca en el navegador.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/database.types";
import type { Clasificador } from "@/recoleccion/clasificador";
import type { Lector, MedioALeer, NotaLeida } from "@/recoleccion/fuentes";
import { clasificarPendientes, type ResumenClasificacion } from "./clasificacion";
import { recalcularRadar } from "./criterio";

type Db = SupabaseClient<Database>;

export interface LecturaDeMedio {
  medio: string;
  nombre: string;
  notasLeidas: number;
  notasNuevas: number;
  error?: string;
}

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/** Los medios activos del catálogo común, cada uno una sola vez. */
export async function mediosActivos(db: Db): Promise<MedioALeer[]> {
  const { data, error } = await db.from("media").select("id, slug, nombre, fuente_tipo, feed").eq("activo", true).not("feed", "is", null).order("slug");
  if (error) throw new Error(`No se pudieron leer los medios: ${error.message}`);
  return (data ?? []).filter((m) => m.feed!.trim()).map((m) => ({ ...m, feed: m.feed! }));
}

/**
 * Guarda las notas de un medio. La base limpia el enlace (sin `utm_…`) y calcula su huella:
 * una nota que ya existe no se repite y cuenta como leída, no como nueva.
 */
export async function guardarNotas(db: Db, medioId: string, lecturaId: string, notas: NotaLeida[]): Promise<number> {
  if (notas.length === 0) return 0;
  const { data, error } = await db
    .from("articles")
    .upsert(
      notas.map((n) => ({
        media_id: medioId,
        url: n.url,
        url_hash: "", // la calcula la base
        titular: n.titular.slice(0, 500),
        extracto: n.extracto,
        publicado_at: n.publicado.toISOString(),
        canal: "prensa" as const,
        ingestion_run_id: lecturaId,
      })),
      { onConflict: "url_hash", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw new Error(`No se pudieron guardar las notas: ${error.message}`);
  return data?.length ?? 0;
}

/** Lee un medio y deja su fila en `ingestion_runs`. Un error se registra y no se lanza. */
async function leerUnMedio(db: Db, lector: Lector, medio: MedioALeer): Promise<LecturaDeMedio> {
  const { data: lectura, error } = await db.from("ingestion_runs").insert({ media_id: medio.id, estado: "corriendo" }).select("id").single();
  if (error || !lectura) throw new Error(`No se pudo registrar la lectura de ${medio.nombre}: ${error?.message}`);
  const resultado: LecturaDeMedio = { medio: medio.slug, nombre: medio.nombre, notasLeidas: 0, notasNuevas: 0 };
  try {
    const notas = await lector.leer(medio);
    resultado.notasLeidas = notas.length;
    resultado.notasNuevas = await guardarNotas(db, medio.id, lectura.id, notas);
  } catch (e) {
    resultado.error = mensaje(e);
  }
  const { error: errorFin } = await db
    .from("ingestion_runs")
    .update({
      fin: new Date().toISOString(),
      estado: resultado.error ? "error" : "ok",
      notas_leidas: resultado.notasLeidas,
      notas_nuevas: resultado.notasNuevas,
      error: resultado.error ?? null,
    })
    .eq("id", lectura.id);
  if (errorFin) throw new Error(`No se pudo cerrar la lectura de ${medio.nombre}: ${errorFin.message}`);
  return resultado;
}

/**
 * Lee todos los medios activos. Van a la vez, salvo los de GDELT, que hacen fila en su cola.
 * Un medio que falla queda «con error» y no frena a los demás.
 */
export async function recolectarNotas(db: Db, lector: Lector, medios?: MedioALeer[]): Promise<LecturaDeMedio[]> {
  const lista = medios ?? (await mediosActivos(db));
  return Promise.all(lista.map((m) => leerUnMedio(db, lector, m)));
}

/* ───────── La corrida completa (D1, D9, D10) ───────── */

export interface ResumenRecoleccion {
  inicio: string;
  fin: string;
  lecturas: LecturaDeMedio[];
  lineasRetiradas: number;
  clasificacion: ResumenClasificacion;
  radares: Array<{ nombre: string; notas: number; error?: string }>;
}

/** Revisa que la base local responda antes de leer medios o gastar tokens. */
export async function revisarBase(db: Db): Promise<void> {
  try {
    const { error } = await db.from("media").select("id", { count: "exact", head: true });
    if (error) throw new Error(error.message);
  } catch (e) {
    throw new Error(`La base local no responde (${mensaje(e)}). Abre Docker Desktop y corre \`supabase start\` en la raíz del repo.`);
  }
}

/**
 * Lee los medios, retira las líneas de ejemplo si al menos un medio se leyó bien, clasifica las notas
 * pendientes (si hay clasificador) y recalcula los radares reales. Los radares de ejemplo no se tocan.
 * Con notas de prueba (`retirarLineas: false`) las líneas de ejemplo no se retiran: no fue una recolección real.
 */
export async function correrRecoleccion(
  db: Db,
  { lector, clasificador, retirarLineas = true }: { lector: Lector; clasificador: Clasificador | null; retirarLineas?: boolean },
): Promise<ResumenRecoleccion> {
  const inicio = new Date().toISOString();
  await revisarBase(db);
  const lecturas = await recolectarNotas(db, lector);

  let lineasRetiradas = 0;
  if (retirarLineas && lecturas.some((l) => !l.error)) {
    const { data, error } = await db.rpc("retirar_lineas_de_ejemplo");
    if (error) throw new Error(`No se pudieron retirar las líneas de ejemplo: ${error.message}`);
    lineasRetiradas = data ?? 0;
  }

  const clasificacion = await clasificarPendientes(db, clasificador);
  if (clasificacion.corrida) {
    await db
      .from("ai_runs")
      .update({ notas_nuevas: lecturas.reduce((s, l) => s + l.notasNuevas, 0), lineas_retiradas: lineasRetiradas })
      .eq("id", clasificacion.corrida);
  }

  const { data: reales, error: errorRadares } = await db.from("radars").select("id, nombre").eq("es_ejemplo", false).is("archived_at", null).order("nombre");
  if (errorRadares) throw new Error(`No se pudieron leer los radares: ${errorRadares.message}`);
  const radares: ResumenRecoleccion["radares"] = [];
  for (const r of reales ?? []) {
    try {
      radares.push({ nombre: r.nombre, notas: (await recalcularRadar(db, r.id)).length });
    } catch (e) {
      radares.push({ nombre: r.nombre, notas: 0, error: mensaje(e) });
    }
  }
  return { inicio, fin: new Date().toISOString(), lecturas, lineasRetiradas, clasificacion, radares };
}

const entero = (n: number) => n.toLocaleString("es-CO");

/** El resumen que muestra el comando al terminar. */
export function textoDelResumen(r: ResumenRecoleccion, { comoConectar }: { comoConectar?: string } = {}): string {
  const ok = r.lecturas.filter((l) => !l.error);
  const conError = r.lecturas.filter((l) => l.error);
  const c = r.clasificacion;
  const lineas = [
    `Recolección terminada · ${new Date(r.fin).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" })}`,
    `Medios leídos: ${ok.length} de ${r.lecturas.length}`,
    `Notas leídas: ${entero(r.lecturas.reduce((s, l) => s + l.notasLeidas, 0))} · Notas nuevas: ${entero(r.lecturas.reduce((s, l) => s + l.notasNuevas, 0))}`,
    conError.length ? `Medios con error: ${conError.map((l) => `${l.nombre} (${l.error})`).join("; ")}` : "Medios con error: ninguno",
  ];
  if (c.modelo) {
    lineas.push(
      `Clasificación con ${c.modelo}: ${entero(c.hechosCreados)} hechos creados, ${entero(c.hechosActualizados)} hechos actualizados, ${entero(c.notasClasificadas)} notas clasificadas`,
      `Costo estimado de la IA: USD ${c.costoUsd.toLocaleString("es-CO", { minimumFractionDigits: 4, maximumFractionDigits: 4 })} (${entero(c.uso.entrada + c.uso.cacheLectura + c.uso.cacheEscritura)} tokens de entrada, ${entero(c.uso.salida)} de salida)`,
    );
    if (c.topeAlcanzado) lineas.push(`Tope diario alcanzado: ${entero(c.notasPendientes)} notas quedan para la próxima corrida`);
    else lineas.push(`Notas pendientes de clasificar: ${entero(c.notasPendientes)}`);
    for (const e of c.errores) lineas.push(`Error de la clasificación: ${e}`);
  } else {
    lineas.push(`Clasificación: no se hizo. ${entero(c.notasPendientes)} notas quedan guardadas para clasificar.`);
    if (comoConectar) lineas.push(comoConectar);
  }
  if (r.lineasRetiradas) lineas.push(`Líneas editoriales de ejemplo retiradas: ${r.lineasRetiradas} (ahora «a validar»)`);
  lineas.push(
    r.radares.length
      ? `Radares reales recalculados: ${r.radares.map((x) => (x.error ? `${x.nombre} (error: ${x.error})` : `${x.nombre} (${entero(x.notas)} notas)`)).join("; ")}`
      : "Radares reales recalculados: ninguno (todavía no hay radares reales)",
  );
  return lineas.join("\n");
}
