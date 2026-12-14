/**
 * Guardar, archivar y restaurar radares, y crear clientes, en la base
 * (cambio guardar-radares, D2). Reciben las conexiones de forma explícita
 * para poder probarlas contra la base local; las acciones del servidor
 * (`acciones.ts`) les pasan la sesión de quien guarda.
 *
 * - `db`: la sesión de la persona. Las reglas RLS deciden qué puede hacer y
 *   el registro de cambios guarda su cuenta.
 * - `admin`: la llave del servidor, solo para recalcular el criterio.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Radar } from "@/components/shell/Estado";
import { radarParaGuardar, validarRadar } from "@/dominio/radarGuardado";
import type { Database } from "@/lib/db/database.types";
import { recalcularRadar } from "./criterio";

type Cliente = SupabaseClient<Database>;

export type MotivoFallo = "conflicto" | "sin-permiso" | "invalido" | "fallo";
export type Fallo = { ok: false; motivo: MotivoFallo; mensaje: string };

const MENSAJES: Record<MotivoFallo, string> = {
  conflicto: "Otra persona guardó este radar mientras lo editabas.",
  "sin-permiso": "Solo una administradora de la agencia puede cambiar este radar.",
  invalido: "Hay datos que no se pueden guardar.",
  fallo: "No se pudo guardar. Revisa la conexión e inténtalo otra vez.",
};
const fallo = (motivo: MotivoFallo, mensaje = MENSAJES[motivo]): Fallo => ({ ok: false, motivo, mensaje });

/** Traduce un error de la base (ver la migración `…_guardar_radar.sql`). */
function falloDeLaBase(e: { code?: string; message: string }): Fallo {
  if (e.code === "TRC01") return fallo("conflicto");
  if (e.code === "42501") return fallo("sin-permiso");
  if (e.code === "TRV01") return fallo("invalido", `No se pudo guardar: ${e.message}.`);
  return fallo("fallo");
}

const LOGO_INCRUSTADO = /^data:image\/(png|jpeg|webp);base64,(.+)$/;
const EXTENSION: Record<string, string> = { png: "png", jpeg: "jpg", webp: "webp" };

/**
 * Sube el logo nuevo a la carpeta `logos/<radar>/` y apunta el radar a él.
 * Devuelve la versión nueva del radar.
 */
async function subirLogo(db: Cliente, radarId: string, logo: string): Promise<string | Fallo> {
  const [, tipo, base64] = LOGO_INCRUSTADO.exec(logo)!;
  const ruta = `${radarId}/logo.${EXTENSION[tipo]}`;
  const anteriores = (await db.storage.from("logos").list(radarId)).data ?? [];
  const sobran = anteriores.map((a) => `${radarId}/${a.name}`).filter((r) => r !== ruta);
  if (sobran.length) await db.storage.from("logos").remove(sobran);
  const { error } = await db.storage.from("logos").upload(ruta, Buffer.from(base64, "base64"), { contentType: `image/${tipo}`, upsert: true });
  if (error) return fallo("invalido", "El logo no se pudo guardar: debe pesar como máximo 150 KB y ser PNG, JPG o WebP.");
  const r = await db.from("radars").update({ logo_path: ruta }).eq("id", radarId).select("updated_at").single();
  return r.error ? falloDeLaBase(r.error) : r.data.updated_at;
}

/** Quita el logo del radar y su archivo. Devuelve la versión nueva. */
async function quitarLogo(db: Cliente, radarId: string): Promise<string | Fallo> {
  const anteriores = (await db.storage.from("logos").list(radarId)).data ?? [];
  if (anteriores.length) await db.storage.from("logos").remove(anteriores.map((a) => `${radarId}/${a.name}`));
  const r = await db.from("radars").update({ logo_path: null }).eq("id", radarId).select("updated_at").single();
  return r.error ? falloDeLaBase(r.error) : r.data.updated_at;
}

/**
 * Guarda el radar completo: lo revisa, lo guarda con `guardar_radar`, sube o
 * quita el logo y recalcula el criterio. `version` es la que se leyó al abrir
 * el radar (vacía si es nuevo); `clienteId`, solo al crear.
 */
export async function guardarRadarEnBase(
  db: Cliente,
  admin: Cliente,
  radar: Radar,
  opciones: { version?: string; clienteId?: string },
): Promise<{ ok: true; id: string; version: string; recalculado: boolean } | Fallo> {
  const revisado = validarRadar(radarParaGuardar(radar, opciones.clienteId));
  if (!revisado.ok) return fallo("invalido", revisado.errores.join(" "));

  const { data, error } = await db.rpc("guardar_radar", { p_radar: revisado.radar, p_version: opciones.version });
  if (error) return falloDeLaBase(error);
  const guardado = data as { id: string; version: string };
  let version = guardado.version;

  /* El logo: una imagen nueva se sube; si no hay logo, se quita; una dirección (el logo que ya estaba) no cambia nada. */
  const logo = radar.vista?.logo;
  const tenia = (await db.from("radars").select("logo_path").eq("id", guardado.id).single()).data?.logo_path;
  if (logo && LOGO_INCRUSTADO.test(logo)) {
    const v = await subirLogo(db, guardado.id, logo);
    if (typeof v !== "string") return v;
    version = v;
  } else if (!logo && tenia) {
    const v = await quitarLogo(db, guardado.id);
    if (typeof v !== "string") return v;
    version = v;
  }

  /* El resultado del criterio lo escribe solo el servidor. Si falla, el radar ya quedó guardado. */
  let recalculado = true;
  try {
    await recalcularRadar(admin, guardado.id);
  } catch {
    recalculado = false;
  }
  return { ok: true, id: guardado.id, version, recalculado };
}

/** Archiva (`archivado = true`) o restaura un radar, con la sesión de quien lo pide. */
export async function archivarRadarEnBase(db: Cliente, radarId: string, archivado: boolean): Promise<{ ok: true; version: string } | Fallo> {
  const { data, error } = await db
    .from("radars")
    .update({ archived_at: archivado ? new Date().toISOString() : null })
    .eq("id", radarId)
    .select("updated_at");
  if (error) return falloDeLaBase(error);
  /* Las reglas filtran sin avisar: si no cambió ninguna fila, no tenía permiso. */
  if (!data.length) return fallo("sin-permiso");
  return { ok: true, version: data[0].updated_at };
}

/** Crea un cliente en la agencia de la administradora. */
export async function crearClienteEnBase(db: Cliente, nombre: string): Promise<{ ok: true; id: string } | Fallo> {
  const limpio = nombre.trim();
  if (!limpio) return fallo("invalido", "Escribe el nombre del cliente.");
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return fallo("sin-permiso");
  const { data: agencias } = await db.from("memberships").select("organization_id").eq("user_id", user.id).eq("rol", "admin").not("organization_id", "is", null);
  const agencia = agencias?.[0]?.organization_id;
  if (!agencia) return fallo("sin-permiso");
  /* El id se genera aquí: un `insert … returning` pediría ver la fila nueva antes de que la regla de lectura la vea. */
  const id = crypto.randomUUID();
  const { error } = await db.from("clients").insert({ id, organization_id: agencia, nombre: limpio });
  if (error) return error.code === "23505" ? fallo("invalido", `Ya existe un cliente llamado «${limpio}».`) : falloDeLaBase(error);
  return { ok: true, id };
}
