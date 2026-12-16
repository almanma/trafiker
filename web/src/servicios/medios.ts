import type { SupabaseClient } from "@supabase/supabase-js";
import { aMedio, nombresDePerfiles } from "@/datos/supabase";
import type { Database } from "@/lib/db/database.types";
import type { Linea, Medio } from "@/mocks/tipos";

type Cliente = SupabaseClient<Database>;
type Motivo = "sin-permiso" | "repetido" | "invalido" | "error";
type Fallo = { ok: false; motivo: Motivo; mensaje: string };

export type ResultadoMedio = { ok: true; medio: Medio } | Fallo;
export type ResultadoLinea = { ok: true; linea: Linea; validada: { por: string; fecha: string } } | Fallo;

export interface MedioNuevo {
  nombre: string;
  tipo: Medio["tipo"];
  feed: string;
  region: string;
}

const REPETIDO = "Ya hay un medio con ese nombre o ese feed";
const tipoEnBase = { RSS: "rss", "Google News": "google_news", GDELT: "gdelt" } as const;
const lineaEnBase = (l: Linea) => (l === "a-validar" ? "a_validar" : l);

const fallo = (e: { code?: string; message: string }, sinPermiso: string): Fallo =>
  e.code === "23505"
    ? { ok: false, motivo: "repetido", mensaje: REPETIDO }
    : e.code === "42501"
      ? { ok: false, motivo: "sin-permiso", mensaje: sinPermiso }
      : e.code === "TRV01"
        ? { ok: false, motivo: "invalido", mensaje: "Falta el nombre del medio." }
        : { ok: false, motivo: "error", mensaje: e.message };

/**
 * Agrega un medio al catálogo común con `agregar_medio` (D4): entra con su
 * línea «a validar» y no a un radar. La base rechaza a un cliente y a un medio
 * con el mismo nombre o el mismo feed que otro.
 */
export async function agregarMedioEnBase(db: Cliente, m: MedioNuevo): Promise<ResultadoMedio> {
  const tipo = tipoEnBase[m.tipo];
  if (!tipo) return { ok: false, motivo: "invalido", mensaje: "Ese tipo de fuente no existe." };
  const { data, error } = await db.rpc("agregar_medio", { p_nombre: m.nombre, p_tipo: tipo, p_feed: m.feed, p_region: m.region });
  if (error) return fallo(error, "Solo una administradora puede agregar medios.");
  return { ok: true, medio: aMedio(data as Database["public"]["Tables"]["media"]["Row"], undefined) };
}

/**
 * Valida la línea editorial de un medio (D5). La base guarda quién la puso y
 * cuándo, y deja de contarla como «de ejemplo». Solo una administradora puede.
 */
export async function validarLineaEnBase(db: Cliente, medioId: string, linea: Linea): Promise<ResultadoLinea> {
  const sinPermiso = "Solo una administradora puede validar la línea editorial.";
  const { data, error } = await db.from("media").update({ linea: lineaEnBase(linea) }).eq("slug", medioId).select("linea_validada_por, linea_validada_at").maybeSingle();
  if (error) return fallo(error, sinPermiso);
  if (!data?.linea_validada_por || !data.linea_validada_at) return { ok: false, motivo: "sin-permiso", mensaje: sinPermiso };
  const nombres = await nombresDePerfiles(db, [data.linea_validada_por]);
  return { ok: true, linea, validada: { por: nombres.get(data.linea_validada_por) ?? "Alguien del equipo", fecha: data.linea_validada_at } };
}
