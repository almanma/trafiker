/**
 * Cálculo del criterio en el servidor contra la base LOCAL con el seed.
 * Corre con `npm run test:base` (necesita `supabase start`). Deja la base como estaba.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/database.types";
import { recalcularRadar } from "./criterio";

const activa = process.env.PRUEBAS_BASE === "1";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";
const ACTOR = "Concejo de Bogotá";

/** Las direcciones y llaves locales. `supabase status` tarda: se pregunta una sola vez por archivo. */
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
const entradasGuardadas = async (radar: string) => {
  const { data } = await admin().from("radar_story_matches").select("story_id, nivel, stories(slug)").eq("radar_id", radar);
  return new Map((data ?? []).map((m) => [m.stories!.slug, m.nivel]));
};

describe.skipIf(!activa)("criterio en el servidor (base local con seed)", () => {
  const inicio = new Date().toISOString();
  afterAll(async () => {
    if (!activa) return;
    await admin().from("radar_actors").delete().eq("radar_id", RADAR_B).eq("nombre", ACTOR);
    await recalcularRadar(admin(), RADAR_B);
    /* Sin rastro en el registro de cambios: la base queda como el seed. */
    await admin().from("audit_log").delete().eq("tabla", "radar_actors").gte("created_at", inicio);
  });

  it("recalcular da lo mismo que el seed (mismo criterio, mismas notas)", async () => {
    const antes = await entradasGuardadas(RADAR_A);
    const calculadas = await recalcularRadar(admin(), RADAR_A);
    expect(new Map(calculadas.map((e) => [e.notaId, e.nivel]))).toEqual(antes);
    expect(await entradasGuardadas(RADAR_A)).toEqual(antes);
  });

  it("agregar un actor al radar y recalcular cambia lo que entra", async () => {
    const antes = await entradasGuardadas(RADAR_B);
    const { error } = await admin().from("radar_actors").insert({ radar_id: RADAR_B, nombre: ACTOR });
    expect(error).toBeNull();
    await recalcularRadar(admin(), RADAR_B);
    const despues = await entradasGuardadas(RADAR_B);
    expect(despues.size).toBeGreaterThan(antes.size);
    const { data: motivos } = await admin()
      .from("radar_match_reasons")
      .select("texto, radar_story_matches!inner(radar_id)")
      .eq("tipo", "actor")
      .eq("radar_story_matches.radar_id", RADAR_B)
      .eq("texto", ACTOR);
    expect(motivos!.length).toBeGreaterThan(0);
  });

  it("el «Entró por…» guardado para el cliente no trae palabras clave", async () => {
    const { data: claves } = await admin().from("radar_keywords").select("radar_id, palabra");
    const { data } = await admin().from("radar_story_matches").select("radar_id, entro_por_usuario, radar_match_reasons(tipo)");
    for (const m of data ?? []) {
      const soloClave = m.radar_match_reasons.every((r) => r.tipo === "clave");
      if (soloClave) expect(m.entro_por_usuario).toBe("Coincide con una palabra clave del radar");
      for (const k of (claves ?? []).filter((c) => c.radar_id === m.radar_id && c.palabra === "comercio")) expect(m.entro_por_usuario).not.toContain(k.palabra);
    }
  });

  it("una cuenta de cliente no puede escribir resultados del criterio", async () => {
    const { url, anon } = conexion();
    const db = createClient<Database>(url, anon, { auth: { persistSession: false } });
    const seed = readFileSync(join(__dirname, "../../../supabase/seed.sql"), "utf8");
    await db.auth.signInWithPassword({ email: "cliente-a@trafiker.test", password: seed.match(/cliente-a@trafiker\.test\s+(\S+)/)![1] });
    const { error } = await db.rpc("reemplazar_entradas_radar", { p_radar: RADAR_A, p_version: "x", p_entradas: [] });
    expect(error).not.toBeNull();
    expect((await entradasGuardadas(RADAR_A)).size).toBeGreaterThan(0);
  });
});
