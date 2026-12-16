/**
 * Cada radar toma solo notas de su tipo (cambio recoleccion-real, grupo 1):
 * un radar real, solo notas reales; uno de ejemplo, solo las de ejemplo.
 * Contra la base LOCAL con el seed. Corre con `npm run test:base` (necesita
 * `supabase start`). Por un rato vuelve real el radar B y agrega una nota real;
 * al final deja la base como estaba.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { crearRepositorioSupabase } from "@/datos/supabase";
import type { Database } from "@/lib/db/database.types";
import { recalcularRadar } from "./criterio";

const activa = process.env.PRUEBAS_BASE === "1";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";
const MODELO = "recorte-presupuestal"; // hecho de ejemplo que entra al radar B
const REAL = "prueba-nota-real";
const URL_REAL = "https://www.eltiempo.com/politica/prueba-nota-real-trafiker";

let entorno: string | undefined;
function conexion() {
  const env = (entorno ??= execSync("supabase status -o env", { cwd: join(__dirname, "../../.."), stdio: ["ignore", "pipe", "ignore"] }).toString());
  const valor = (k: string) => env.match(new RegExp(`^${k}="(.+)"$`, "m"))![1];
  return { url: valor("API_URL"), anon: valor("ANON_KEY"), servicio: valor("SERVICE_ROLE_KEY") };
}
const admin = () => {
  const { url, servicio } = conexion();
  return createClient<Database>(url, servicio, { auth: { persistSession: false } });
};
/** Las contraseñas de prueba viven solo en supabase/seed.sql. */
function clave(correo: string) {
  const seed = readFileSync(join(__dirname, "../../../supabase/seed.sql"), "utf8");
  return seed.match(new RegExp(`${correo.replace(/\./g, "\\.")}\\s+(\\S+)`))![1];
}
async function repoDe(correo: string) {
  const { url, anon } = conexion();
  const db = createClient<Database>(url, anon, { auth: { persistSession: false } });
  const { error } = await db.auth.signInWithPassword({ email: correo, password: clave(correo) });
  if (error) throw error;
  return crearRepositorioSupabase(db);
}
const entradas = async (radar: string) => {
  const { data, error } = await admin().from("radar_story_matches").select("stories(slug)").eq("radar_id", radar);
  if (error) throw error;
  return new Set(data.map((m) => m.stories!.slug));
};
async function ok<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await p;
  if (error || data === null) throw new Error(error?.message ?? "sin datos");
  return data as NonNullable<T>;
}

describe.skipIf(!activa)("cada radar toma solo notas de su tipo (base local con seed)", () => {
  const inicio = new Date().toISOString();
  let entradasA: Set<string>;

  beforeAll(async () => {
    const db = admin();
    entradasA = await entradas(RADAR_A);
    const { data: modelo, error } = await db.from("stories").select("titular, resumen, fecha, topic_id, territory_id, alcance").eq("slug", MODELO).single();
    if (error) throw new Error(error.message);
    const medio = await ok(db.from("media").select("id").eq("slug", "el-tiempo").single());
    /* Una nota real igual a una de ejemplo que entra al radar B: misma fecha, tema y territorio. */
    const hecho = await ok(db.from("stories").insert({ ...modelo, slug: REAL, es_ejemplo: false }).select("id").single());
    const nota = await ok(
      db.from("articles").insert({ media_id: medio.id, url: URL_REAL, url_hash: "", titular: modelo.titular, publicado_at: `${modelo.fecha}T07:00:00-05:00`, canal: "prensa" }).select("id").single(),
    );
    await ok(db.from("story_articles").insert({ story_id: hecho.id, article_id: nota.id, intensidad: 2 }).select("story_id"));
    await ok(db.from("radars").update({ es_ejemplo: false }).eq("id", RADAR_B).select("id"));
  });

  afterAll(async () => {
    if (!activa) return;
    const db = admin();
    await db.from("radars").update({ es_ejemplo: true }).eq("id", RADAR_B);
    await db.from("stories").delete().eq("slug", REAL);
    await db.from("articles").delete().eq("url", URL_REAL);
    await recalcularRadar(db, RADAR_B);
    /* Sin rastro en el registro de cambios: la base queda como el seed. */
    await db.from("audit_log").delete().eq("tabla", "radars").gte("created_at", inicio);
  });

  it("un radar real solo recibe notas reales, aunque las de ejemplo coincidan", async () => {
    await recalcularRadar(admin(), RADAR_B);
    expect(await entradas(RADAR_B)).toEqual(new Set([REAL]));
  });

  it("un radar de ejemplo no recibe la nota real y sigue con sus mismas entradas", async () => {
    await recalcularRadar(admin(), RADAR_A);
    expect(await entradas(RADAR_A)).toEqual(entradasA);
  });

  it("Calibrar, en un radar real, solo trae notas reales", async () => {
    const repo = await repoDe("admin@trafiker.test");
    const datos = await repo.calibracion({ radarId: RADAR_B, rol: "admin" });
    expect(datos?.notas.map((n) => n.id)).toEqual([REAL]);
    expect(datos?.esEjemplo).toBe(false);
  });

  it("Tendencias, en un radar real sin series reales, no trae las de ejemplo", async () => {
    const repo = await repoDe("admin@trafiker.test");
    const datos = await repo.tendencias({ radarId: RADAR_B, rol: "admin" });
    expect(datos?.temas).toEqual([]);
    expect(datos?.trends).toEqual([]);
    const ejemplo = await repo.tendencias({ radarId: RADAR_A, rol: "admin" });
    expect(ejemplo?.temas.length).toBeGreaterThan(0);
  });
});
