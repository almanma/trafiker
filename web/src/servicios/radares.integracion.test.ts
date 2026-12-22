/**
 * Guardar, archivar y restaurar radares y crear clientes, contra la base LOCAL
 * con el seed (cambio guardar-radares, grupo 4). Corre con `npm run test:base`
 * (necesita `supabase start`). Deja la base como estaba: mismas notas en cada radar.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Radar } from "@/components/shell/Estado";
import { crearRepositorioSupabase } from "@/datos/supabase";
import type { Database } from "@/lib/db/database.types";
import { recalcularRadar } from "./criterio";
import { archivarRadarEnBase, crearClienteEnBase, guardarRadarEnBase } from "./radares";

const activa = process.env.PRUEBAS_BASE === "1";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";
const CLIENTE_B = "00000000-0000-4000-8000-00000000c00b";
const ACTOR = "Concejo de Bogotá";
const CLIENTE_NUEVO = "Cliente de prueba (radares)";
/** Un PNG de 1 × 1 píxel. */
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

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
const radares = async (db: Awaited<ReturnType<typeof entrar>>) => crearRepositorioSupabase(db).radares();
const radar = async (db: Awaited<ReturnType<typeof entrar>>, id: string) => (await radares(db)).find((r) => r.id === id)!;
const notas = async (id: string) => (await servidor().from("radar_story_matches").select("story_id").eq("radar_id", id)).data!.length;
/** Lo que se compara al releer: todo menos la versión, que cambia en cada guardado. */
const sinVersion = (r: Radar) => ({ ...r, version: undefined });

describe.skipIf(!activa)("guardar radares en la base (base local con seed)", () => {
  let admin: Awaited<ReturnType<typeof entrar>>;
  let inicio: string;
  const creados: string[] = [];

  beforeAll(async () => {
    if (!activa) return;
    admin = await entrar("admin@trafiker.test");
    inicio = new Date().toISOString();
  });

  afterAll(async () => {
    if (!activa) return;
    const s = servidor();
    if (creados.length) await s.from("radars").delete().in("id", creados);
    await s.from("clients").delete().eq("nombre", CLIENTE_NUEVO);
    await s.from("radar_actors").delete().eq("radar_id", RADAR_B).eq("nombre", ACTOR);
    await s.from("radars").update({ archived_at: null, logo_path: null }).in("id", [RADAR_A, RADAR_B]);
    await s.storage.from("logos").remove([`${RADAR_A}/logo.png`]);
    await recalcularRadar(s, RADAR_A);
    await recalcularRadar(s, RADAR_B);
    await s.from("audit_log").delete().gte("created_at", inicio);
  });

  it("guardar un radar sin cambios no cambia nada: lo que se lee es lo que se guarda", async () => {
    const antes = await radar(admin, RADAR_A);
    const r = await guardarRadarEnBase(admin, servidor(), antes, { version: antes.version });
    expect(r).toMatchObject({ ok: true, id: RADAR_A, recalculado: true });
    expect(sinVersion(await radar(admin, RADAR_A))).toEqual(sinVersion(antes));
    /* Ni una fila del registro de cambios: ninguna tabla cambió de verdad. */
    const { data: registro } = await servidor().from("audit_log").select("tabla").gte("created_at", inicio);
    expect(registro).toEqual([]);
    expect(await notas(RADAR_A)).toBe(31);
  });

  it("agregar un actor al radar B lo guarda y Hoy cambia; quitarlo lo deja como estaba", async () => {
    const antes = await radar(admin, RADAR_B);
    expect(await notas(RADAR_B)).toBe(6);
    const r = await guardarRadarEnBase(admin, servidor(), { ...antes, actores: [...antes.actores, ACTOR] }, { version: antes.version });
    expect(r.ok && r.recalculado).toBe(true);
    const despues = await radar(admin, RADAR_B);
    expect(despues.actores).toContain(ACTOR);
    expect(await notas(RADAR_B)).toBeGreaterThan(6);

    const r2 = await guardarRadarEnBase(admin, servidor(), antes, { version: despues.version });
    expect(r2.ok).toBe(true);
    expect((await radar(admin, RADAR_B)).actores).not.toContain(ACTOR);
    expect(await notas(RADAR_B)).toBe(6);
  });

  it("la responsable de calibrar se elige al guardar, solo entre las administradoras de la agencia", async () => {
    const ADMIN_2 = "00000000-0000-4000-8000-0000000ad002";
    const CLIENTE_A_CUENTA = "00000000-0000-4000-8000-0000000c1a01";
    const antes = await radar(admin, RADAR_B);
    expect(antes.responsableCalibracion).toBe("00000000-0000-4000-8000-0000000ad001");
    const malo = await guardarRadarEnBase(admin, servidor(), { ...antes, responsableCalibracion: CLIENTE_A_CUENTA }, { version: antes.version });
    expect(malo).toMatchObject({ ok: false, motivo: "invalido" });
    const bueno = await guardarRadarEnBase(admin, servidor(), { ...antes, responsableCalibracion: ADMIN_2 }, { version: antes.version });
    expect(bueno.ok).toBe(true);
    const despues = await radar(admin, RADAR_B);
    expect(despues.responsableCalibracion).toBe(ADMIN_2);
    /* A una cuenta de cliente no le llega quién calibra su radar. */
    const clienteB = await entrar("cliente-b@trafiker.test");
    expect((await radar(clienteB, RADAR_B)).responsableCalibracion).toBeUndefined();
    await guardarRadarEnBase(admin, servidor(), { ...despues, responsableCalibracion: antes.responsableCalibracion }, { version: despues.version });
  });

  it("con una versión vieja responde «conflicto» y no cambia nada", async () => {
    const antes = await radar(admin, RADAR_B);
    const vieja = "2026-01-01T00:00:00+00:00";
    const r = await guardarRadarEnBase(admin, servidor(), { ...antes, actores: [...antes.actores, ACTOR] }, { version: vieja });
    expect(r).toMatchObject({ ok: false, motivo: "conflicto" });
    expect((await radar(admin, RADAR_B)).actores).not.toContain(ACTOR);
  });

  it("un dato fuera del catálogo responde «invalido» antes de llegar a la base", async () => {
    const antes = await radar(admin, RADAR_B);
    const r = await guardarRadarEnBase(admin, servidor(), { ...antes, temas: ["Astronomía"] }, { version: antes.version });
    expect(r).toMatchObject({ ok: false, motivo: "invalido" });
    expect(!r.ok && r.mensaje).toMatch(/Astronomía/);
  });

  it("una cuenta de cliente no puede guardar, archivar ni crear clientes", async () => {
    const clienteA = await entrar("cliente-a@trafiker.test");
    const suyo = await radar(clienteA, RADAR_A);
    expect(await guardarRadarEnBase(clienteA, servidor(), suyo, { version: suyo.version })).toMatchObject({ ok: false, motivo: "sin-permiso" });
    expect(await archivarRadarEnBase(clienteA, RADAR_A, true)).toMatchObject({ ok: false, motivo: "sin-permiso" });
    expect(await crearClienteEnBase(clienteA, CLIENTE_NUEVO)).toMatchObject({ ok: false, motivo: "sin-permiso" });
    expect((await radar(admin, RADAR_A)).archivado).toBeUndefined();
  });

  it("archivar esconde el radar a su cliente; restaurarlo lo devuelve", async () => {
    const clienteB = await entrar("cliente-b@trafiker.test");
    expect((await archivarRadarEnBase(admin, RADAR_B, true)).ok).toBe(true);
    expect(await radares(clienteB)).toEqual([]);
    expect((await radar(admin, RADAR_B)).archivado).toBe(true);
    expect(await notas(RADAR_B)).toBe(6);

    expect((await archivarRadarEnBase(admin, RADAR_B, false)).ok).toBe(true);
    expect((await radares(clienteB)).map((r) => r.id)).toEqual([RADAR_B]);
    expect((await radar(admin, RADAR_B)).archivado).toBeUndefined();
  });

  it("crear un cliente y un radar nuevo para él", async () => {
    const c = await crearClienteEnBase(admin, `  ${CLIENTE_NUEVO} `);
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    expect(await crearClienteEnBase(admin, CLIENTE_NUEVO)).toMatchObject({ ok: false, motivo: "invalido" });
    expect((await crearRepositorioSupabase(admin).clientes()).map((x) => x.nombre)).toContain(CLIENTE_NUEVO);

    const base = await radar(admin, RADAR_B);
    const nuevo: Radar = { ...base, id: `r-${Date.now()}`, nombre: "Radar nuevo de prueba", ejemplo: undefined, version: undefined, clienteId: undefined };
    const r = await guardarRadarEnBase(admin, servidor(), nuevo, { clienteId: c.id });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    creados.push(r.id);
    const leido = await radar(admin, r.id);
    expect(leido).toMatchObject({ nombre: "Radar nuevo de prueba", clienteId: c.id, actores: base.actores, temas: base.temas });
    // Un radar nuevo es real: con el mismo criterio que el de Antioquia, no toma
    // ninguna nota de ejemplo (recoleccion-real, «Cada radar toma solo notas de su tipo»).
    expect(await notas(r.id)).toBe(0);
    // Quien lo crea queda como responsable de calibrarlo (escrituras-en-la-base, D1).
    const { data: k } = await servidor().from("radar_calibration").select("responsable_id").eq("radar_id", r.id).single();
    const { data: yo } = await admin.auth.getUser();
    expect(k?.responsable_id).toBe(yo.user?.id);
  });

  it("el logo se sube a la carpeta privada, se lee con un enlace firmado y se puede quitar", async () => {
    const antes = await radar(admin, RADAR_A);
    const r = await guardarRadarEnBase(admin, servidor(), { ...antes, vista: { ...antes.vista, logo: PNG } }, { version: antes.version });
    expect(r.ok).toBe(true);
    const conLogo = await radar(admin, RADAR_A);
    expect(conLogo.version).toBe(r.ok && r.version);
    expect(conLogo.vista.logo).toMatch(/\/storage\/v1\/object\/sign\/logos\//);
    expect((await fetch(conLogo.vista.logo!)).status).toBe(200);
    /* El cliente A también lo ve; el B no ve el radar. */
    expect((await radar(await entrar("cliente-a@trafiker.test"), RADAR_A)).vista.logo).toMatch(/sign\/logos\//);

    /* Guardar sin tocar el logo (llega el enlace firmado) no lo cambia. */
    const r2 = await guardarRadarEnBase(admin, servidor(), conLogo, { version: conLogo.version });
    expect(r2.ok).toBe(true);
    expect((await servidor().from("radars").select("logo_path").eq("id", RADAR_A).single()).data!.logo_path).toBe(`${RADAR_A}/logo.png`);

    const sinLogo = await radar(admin, RADAR_A);
    const r3 = await guardarRadarEnBase(admin, servidor(), { ...sinLogo, vista: { ...sinLogo.vista, logo: undefined } }, { version: sinLogo.version });
    expect(r3.ok).toBe(true);
    expect((await radar(admin, RADAR_A)).vista.logo).toBeUndefined();
    expect((await servidor().storage.from("logos").list(RADAR_A)).data).toEqual([]);
  }, 30_000);

  it("una cuenta de cliente no recibe clientes de la agencia ni radares de otros", async () => {
    const clienteA = await entrar("cliente-a@trafiker.test");
    expect(await crearRepositorioSupabase(clienteA).clientes()).toEqual([]);
    expect((await radares(clienteA)).map((r) => r.id)).toEqual([RADAR_A]);
    expect((await radares(clienteA)).every((r) => r.clienteId !== CLIENTE_B)).toBe(true);
  });
});
