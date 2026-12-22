/**
 * D3 y D7. Clasifica las notas pendientes por lotes: las agrupa en hechos con el clasificador, revisa lo que
 * propone (D5), respeta el tope diario de hechos nuevos y guarda cada lote de una sola vez.
 * Deja el uso de tokens y el costo estimado en `ai_runs`.
 * Necesita el cliente de administrador (service role).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fechaColombia, recortarAlCupo, validarLote, type NotaDelLote } from "@/dominio/clasificacion";
import type { Database, Json } from "@/lib/db/database.types";
import { ErrorDeIA, sumarUso, usoVacio, type Clasificador, type EntradaClasificador, type HechoParaIA, type UsoIA } from "@/recoleccion/clasificador";
import { costoEstimado } from "@/recoleccion/precios";

type Db = SupabaseClient<Database>;

export const TOPE_DIARIO = 200;
export const TAMANO_LOTE = 40;
const HECHOS_RECIENTES_MAX = 150;
const DIAS_RECIENTES = 2;

export interface ResumenClasificacion {
  modelo: string | null;
  corrida: string | null;
  notasClasificadas: number;
  hechosCreados: number;
  hechosActualizados: number;
  notasPendientes: number;
  topeAlcanzado: boolean;
  uso: UsoIA;
  costoUsd: number;
  errores: string[];
}

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

/** El comienzo del día de Colombia (UTC−5) de un instante, en ISO. */
function inicioDelDia(ahora: Date): string {
  return `${fechaColombia(ahora)}T05:00:00.000Z`;
}

async function contarPendientes(db: Db): Promise<number> {
  const { count, error } = await db.from("articulos_pendientes").select("id", { count: "exact", head: true });
  if (error) throw new Error(`No se pudieron contar las notas pendientes: ${error.message}`);
  return count ?? 0;
}

export async function hechosCreadosHoy(db: Db, ahora = new Date()): Promise<number> {
  const { count, error } = await db.from("stories").select("id", { count: "exact", head: true }).eq("es_ejemplo", false).gte("created_at", inicioDelDia(ahora));
  if (error) throw new Error(`No se pudieron contar los hechos de hoy: ${error.message}`);
  return count ?? 0;
}

async function leerCatalogos(db: Db) {
  const [temas, territorios] = await Promise.all([db.from("topics").select("id, nombre"), db.from("territories").select("id, nombre")]);
  if (temas.error || territorios.error) throw new Error(`No se pudieron leer los catálogos: ${(temas.error ?? territorios.error)!.message}`);
  return { temas: temas.data, territorios: territorios.data };
}

/**
 * Clasifica las notas pendientes. Con `clasificador = null` (sin IA conectada) no clasifica nada y
 * solo cuenta las pendientes. Un lote que falla deja sus notas pendientes y la corrida sigue.
 */
export async function clasificarPendientes(
  db: Db,
  clasificador: Clasificador | null,
  { tope = TOPE_DIARIO, tamanoLote = TAMANO_LOTE, ahora = new Date() }: { tope?: number; tamanoLote?: number; ahora?: Date } = {},
): Promise<ResumenClasificacion> {
  const resumen: ResumenClasificacion = {
    modelo: clasificador?.modelo ?? null,
    corrida: null,
    notasClasificadas: 0,
    hechosCreados: 0,
    hechosActualizados: 0,
    notasPendientes: 0,
    topeAlcanzado: false,
    uso: usoVacio(),
    costoUsd: 0,
    errores: [],
  };
  if (!clasificador) {
    resumen.notasPendientes = await contarPendientes(db);
    return resumen;
  }

  const { data: corrida, error: errorCorrida } = await db.from("ai_runs").insert({ modelo: clasificador.modelo }).select("id").single();
  if (errorCorrida || !corrida) throw new Error(`No se pudo registrar la corrida: ${errorCorrida?.message}`);
  resumen.corrida = corrida.id;

  try {
    const { temas, territorios } = await leerCatalogos(db);
    const nombreTema = new Map(temas.map((t) => [t.id, t.nombre]));
    const catalogoTemas = Object.fromEntries(temas.map((t) => [t.nombre, t.id]));
    const catalogoTerritorios = Object.fromEntries(territorios.flatMap((t) => [[t.nombre, t.id], [t.id, t.id]]));

    const { data: pendientes, error: errorPendientes } = await db
      .from("articulos_pendientes")
      .select("id, medio, url, titular, extracto, publicado_at")
      .order("publicado_at", { ascending: true });
    if (errorPendientes) throw new Error(`No se pudieron leer las notas pendientes: ${errorPendientes.message}`);

    const desde = fechaColombia(new Date(ahora.getTime() - DIAS_RECIENTES * 24 * 60 * 60 * 1000));
    const { data: recientes, error: errorRecientes } = await db
      .from("stories")
      .select("id, titular, topic_id")
      .eq("es_ejemplo", false)
      .gte("fecha", desde)
      .order("created_at", { ascending: false })
      .limit(HECHOS_RECIENTES_MAX);
    if (errorRecientes) throw new Error(`No se pudieron leer los hechos recientes: ${errorRecientes.message}`);
    const hechos = (recientes ?? []).map((h) => ({ id: h.id, titular: h.titular, tema: h.topic_id ? (nombreTema.get(h.topic_id) ?? null) : null }));

    let creadosHoy = await hechosCreadosHoy(db, ahora);
    const actualizados = new Set<string>();
    let fallosSeguidos = 0;

    for (let i = 0; i < (pendientes ?? []).length; i += tamanoLote) {
      const cupo = tope - creadosHoy;
      if (cupo <= 0) {
        resumen.topeAlcanzado = true;
        break;
      }
      const notas: NotaDelLote[] = pendientes!.slice(i, i + tamanoLote).map((p, k) => ({
        id: `n${k + 1}`,
        articulo: p.id!,
        medio: p.medio!,
        url: p.url!,
        titular: p.titular!,
        extracto: p.extracto,
        publicado: p.publicado_at!,
      }));
      const enviados: HechoParaIA[] = hechos.slice(0, HECHOS_RECIENTES_MAX).map((h, k) => ({ id: `h${k + 1}`, titular: h.titular, tema: h.tema }));
      // D6: solo notas, hechos recientes y catálogos comunes. Nada de radares ni de clientes.
      const entrada: EntradaClasificador = {
        notas: notas.map((n) => ({ id: n.id, medio: n.medio, titular: n.titular, extracto: n.extracto, fecha: fechaColombia(n.publicado) })),
        hechos: enviados,
        temas: temas.map((t) => t.nombre),
        territorios: territorios.map((t) => t.nombre),
      };

      let propuesta;
      try {
        const r = await clasificador.clasificar(entrada);
        resumen.uso = sumarUso(resumen.uso, r.uso);
        propuesta = r.propuesta;
        fallosSeguidos = 0;
      } catch (e) {
        if (e instanceof ErrorDeIA && e.uso) resumen.uso = sumarUso(resumen.uso, e.uso);
        resumen.errores.push(`Lote de ${notas.length} notas sin clasificar: ${mensaje(e)}`);
        // Si la IA falla dos veces seguidas (sin conexión, por ejemplo), no se insiste con los demás lotes.
        if (++fallosSeguidos >= 2) break;
        continue;
      }

      const validado = validarLote(propuesta, {
        notas,
        hechos: Object.fromEntries(enviados.map((h, k) => [h.id, hechos[k].id])),
        temas: catalogoTemas,
        territorios: catalogoTerritorios,
      });
      const { lote, fuera } = recortarAlCupo(validado, cupo);
      if (fuera.length) resumen.topeAlcanzado = true;

      const { data: guardado, error: errorGuardar } = await db.rpc("guardar_lote_clasificado", {
        // Los tipos de la base piden JSON genérico; el lote es JSON plano (textos, números y listas).
        p_lote: JSON.parse(JSON.stringify({ nuevos: lote.nuevos, existentes: lote.existentes, notas: lote.notas })) as Json,
      });
      if (errorGuardar) {
        resumen.errores.push(`Lote de ${notas.length} notas sin guardar: ${errorGuardar.message}`);
        continue;
      }
      const g = guardado as { creados: number; hechos: Record<string, string> };
      creadosHoy += g.creados;
      resumen.hechosCreados += g.creados;
      resumen.notasClasificadas += lote.notas.length;
      for (const x of lote.notas) if (x.hecho) actualizados.add(x.hecho);
      // Los hechos recién creados pueden recibir notas de los lotes siguientes.
      for (const h of lote.nuevos) {
        const id = g.hechos[h.clave];
        if (id) hechos.unshift({ id, titular: h.titular, tema: h.topic_id ? (nombreTema.get(h.topic_id) ?? null) : null });
      }
      if (resumen.topeAlcanzado) break;
    }
    resumen.hechosActualizados = actualizados.size;
  } catch (e) {
    resumen.errores.push(mensaje(e));
  } finally {
    resumen.notasPendientes = await contarPendientes(db).catch(() => resumen.notasPendientes);
    resumen.costoUsd = costoEstimado(clasificador.modelo, resumen.uso);
    await db
      .from("ai_runs")
      .update({
        fin: new Date().toISOString(),
        tokens_entrada: resumen.uso.entrada,
        tokens_salida: resumen.uso.salida,
        tokens_cache_lectura: resumen.uso.cacheLectura,
        tokens_cache_escritura: resumen.uso.cacheEscritura,
        costo_usd: Number(resumen.costoUsd.toFixed(4)),
        hechos_creados: resumen.hechosCreados,
        hechos_actualizados: resumen.hechosActualizados,
        notas_pendientes: resumen.notasPendientes,
        error: resumen.errores.length ? resumen.errores.join(" · ").slice(0, 2000) : null,
      })
      .eq("id", corrida.id);
  }
  return resumen;
}
