/**
 * Lo que leen y escriben Calibrar, Ideas y Medios, contra la base LOCAL con el
 * seed (cambio escrituras-en-la-base). Corre con `npm run test:base` (necesita
 * `supabase start`). Cada prueba deja la base como estaba.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { medir } from "@/dominio/calibracion";
import type { Database } from "@/lib/db/database.types";
import { marcarNotaEnBase } from "@/servicios/calibracion";
import { crearRepositorioSupabase } from "./supabase";

const activa = process.env.PRUEBAS_BASE === "1";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";
const ADMIN = "00000000-0000-4000-8000-0000000ad001";
const ADMIN_2 = "00000000-0000-4000-8000-0000000ad002";

/** Las direcciones y llaves locales. `supabase status` tarda: se pregunta una sola vez por archivo. */
let entorno: string | undefined;
function conexion() {
  const env = (entorno ??= execSync("supabase status -o env", { cwd: join(__dirname, "../../.."), stdio: ["ignore", "pipe", "ignore"] }).toString());
  const valor = (k: string) => env.match(new RegExp(`^${k}="(.+)"$`, "m"))![1];
  return { url: valor("API_URL"), anon: valor("ANON_KEY"), servicio: valor("SERVICE_ROLE_KEY") };
}
const servidor = () => {
  const { url, servicio } = conexion();
  return createClient<Database>(url, servicio, { auth: { persistSession: false } });
};
/** Las contraseñas de prueba viven solo en supabase/seed.sql. */
function clave(correo: string) {
  const seed = readFileSync(join(__dirname, "../../../supabase/seed.sql"), "utf8");
  return seed.match(new RegExp(`${correo.replace(/\./g, "\\.")}\\s+(\\S+)`))![1];
}
async function entrar(correo: string) {
  const { url, anon } = conexion();
  const db = createClient<Database>(url, anon, { auth: { persistSession: false } });
  const { error } = await db.auth.signInWithPassword({ email: correo, password: clave(correo) });
  if (error) throw error;
  return db;
}
type Sesion = Awaited<ReturnType<typeof entrar>>;

describe.skipIf(!activa)("escrituras en la base (base local con seed)", () => {
  let admin: Sesion;
  let admin2: Sesion;
  let clienteA: Sesion;
  let inicio: string;

  beforeAll(async () => {
    if (!activa) return;
    [admin, admin2, clienteA] = await Promise.all([entrar("admin@trafiker.test"), entrar("admin-2@trafiker.test"), entrar("cliente-a@trafiker.test")]);
    inicio = new Date().toISOString();
  });

  /* Deja la calibración como en el seed: sin marcas y con la administradora como responsable. */
  afterEach(async () => {
    if (!activa) return;
    const s = servidor();
    await s.from("calibration_marks").delete().in("radar_id", [RADAR_A, RADAR_B]);
    await s.from("radar_calibration").update({ responsable_id: ADMIN }).in("radar_id", [RADAR_A, RADAR_B]);
  });
  afterAll(async () => {
    if (!activa) return;
    await servidor().from("audit_log").delete().gte("created_at", inicio);
  });

  /* ───────── Calibrar ───────── */

  it("a un cliente no le llega nada de la calibración", async () => {
    const repo = crearRepositorioSupabase(clienteA);
    expect(await repo.calibracion({ radarId: RADAR_A, rol: "cliente" })).toBeNull();
    expect(await repo.administradoras(RADAR_A)).toEqual([]);
  });

  it("la administradora recibe las notas de la semana, la responsable y las marcas del radar activo", async () => {
    const datos = (await crearRepositorioSupabase(admin).calibracion({ radarId: RADAR_A, rol: "admin" }))!;
    expect(datos.radarId).toBe(RADAR_A);
    expect(datos.notas).toHaveLength(40);
    expect(datos.marcas).toEqual({});
    expect(datos.responsable).toEqual({ id: ADMIN, nombre: "Administradora de prueba" });
    expect(datos.puedoMarcar).toBe(true);
    expect(datos.esEjemplo).toBe(true);

    const otra = (await crearRepositorioSupabase(admin2).calibracion({ radarId: RADAR_A, rol: "admin" }))!;
    expect(otra.responsable?.id).toBe(ADMIN);
    expect(otra.puedoMarcar).toBe(false);
    expect((await crearRepositorioSupabase(admin2).administradoras(RADAR_A)).map((a) => a.id).sort()).toEqual([ADMIN, ADMIN_2].sort());
  });

  it("«Entraron», calculado en la pantalla, es lo que el servidor seleccionó para el radar", async () => {
    const repo = crearRepositorioSupabase(admin);
    for (const radarId of [RADAR_A, RADAR_B]) {
      const datos = (await repo.calibracion({ radarId, rol: "admin" }))!;
      const radar = (await repo.radares()).find((r) => r.id === radarId)!;
      const enPantalla = medir(datos.notas, radar, {}).dentro.map((e) => e.nota.id).sort();
      const { data } = await servidor().from("radar_story_matches").select("stories!inner(slug)").eq("radar_id", radarId);
      expect(enPantalla).toEqual(data!.map((m) => m.stories.slug).sort());
    }
  });

  it("la responsable marca, cambia y quita una marca; otra administradora no puede", async () => {
    expect(await marcarNotaEnBase(admin, RADAR_A, "cupo-endeudamiento-bogota", "importa")).toMatchObject({ ok: true, marca: { marca: "importa", por: "Administradora de prueba" } });
    expect(await marcarNotaEnBase(admin, RADAR_A, "cupo-endeudamiento-bogota", "no")).toMatchObject({ ok: true, marca: { marca: "no" } });
    expect(await marcarNotaEnBase(admin2, RADAR_A, "cupo-endeudamiento-bogota", "importa")).toMatchObject({ ok: false, motivo: "sin-permiso" });
    expect(await marcarNotaEnBase(clienteA, RADAR_A, "cupo-endeudamiento-bogota", "importa")).toMatchObject({ ok: false, motivo: "sin-permiso" });

    const vista = (await crearRepositorioSupabase(admin2).calibracion({ radarId: RADAR_A, rol: "admin" }))!;
    expect(vista.marcas!["cupo-endeudamiento-bogota"]).toMatchObject({ marca: "no", por: "Administradora de prueba" });
    /* La marca es del radar de Bogotá: en el de Antioquia no aparece. */
    expect((await crearRepositorioSupabase(admin).calibracion({ radarId: RADAR_B, rol: "admin" }))!.marcas).toEqual({});

    expect(await marcarNotaEnBase(admin, RADAR_A, "cupo-endeudamiento-bogota", null)).toMatchObject({ ok: true, marca: null });
    expect((await crearRepositorioSupabase(admin).calibracion({ radarId: RADAR_A, rol: "admin" }))!.marcas).toEqual({});
  });

  it("si cambia la responsable, las marcas se quedan con el radar", async () => {
    await marcarNotaEnBase(admin, RADAR_A, "cupo-endeudamiento-bogota", "importa");
    await servidor().from("radar_calibration").update({ responsable_id: ADMIN_2 }).eq("radar_id", RADAR_A);

    const nueva = (await crearRepositorioSupabase(admin2).calibracion({ radarId: RADAR_A, rol: "admin" }))!;
    expect(nueva.puedoMarcar).toBe(true);
    expect(nueva.marcas!["cupo-endeudamiento-bogota"]).toMatchObject({ marca: "importa", por: "Administradora de prueba" });

    expect(await marcarNotaEnBase(admin2, RADAR_A, "cupo-endeudamiento-bogota", "no")).toMatchObject({ ok: true, marca: { marca: "no", por: "Administradora 2 de prueba" } });
    expect(await marcarNotaEnBase(admin, RADAR_A, "cupo-endeudamiento-bogota", "importa")).toMatchObject({ ok: false, motivo: "sin-permiso" });
  });
});
