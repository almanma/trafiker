/**
 * Permisos de la carpeta privada `logos` (Supabase Storage) contra la base
 * LOCAL con el seed cargado. Corre con `npm run test:base`.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";

const activa = process.env.PRUEBAS_BASE === "1";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RUTA = `${RADAR_A}/logo.png`;
/** Un PNG de 1 × 1 píxel. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

/** Las direcciones y llaves locales. `supabase status` tarda: se pregunta una sola vez por archivo. */
let entorno: string | undefined;
function conexion() {
  const env = (entorno ??= execSync("supabase status -o env", { cwd: join(__dirname, "../../.."), stdio: ["ignore", "pipe", "ignore"] }).toString());
  const valor = (k: string) => env.match(new RegExp(`^${k}="(.+)"$`, "m"))![1];
  return { url: valor("API_URL"), anon: valor("ANON_KEY") };
}
/** Las contraseñas de prueba viven solo en supabase/seed.sql. */
function clave(correo: string) {
  const seed = readFileSync(join(__dirname, "../../../supabase/seed.sql"), "utf8");
  return seed.match(new RegExp(`${correo.replace(/\./g, "\\.")}\\s+(\\S+)`))![1];
}
async function entrar(correo?: string) {
  const { url, anon } = conexion();
  const db = createClient(url, anon, { auth: { persistSession: false } });
  if (correo) {
    const { error } = await db.auth.signInWithPassword({ email: correo, password: clave(correo) });
    if (error) throw error;
  }
  return db.storage.from("logos");
}

describe.skipIf(!activa)("carpeta privada de logos", () => {
  afterAll(async () => {
    await (await entrar("admin@trafiker.test")).remove([RUTA]);
  });

  it("la administradora sube el logo del radar de Bogotá", async () => {
    const { error } = await (await entrar("admin@trafiker.test")).upload(RUTA, PNG, { contentType: "image/png", upsert: true });
    expect(error).toBeNull();
  });

  it("el cliente A lo baja", async () => {
    const { data, error } = await (await entrar("cliente-a@trafiker.test")).download(RUTA);
    expect(error).toBeNull();
    expect(Buffer.from(await data!.arrayBuffer()).equals(PNG)).toBe(true);
  });

  it("el cliente B no lo baja, ni con la ruta exacta ni con una dirección firmada", async () => {
    const logos = await entrar("cliente-b@trafiker.test");
    expect((await logos.download(RUTA)).data).toBeNull();
    expect((await logos.createSignedUrl(RUTA, 60)).data).toBeNull();
  });

  it("sin sesión no se baja", async () => {
    expect((await (await entrar()).download(RUTA)).data).toBeNull();
  });

  it("el cliente A no puede cambiar el logo de su radar, ni el B subir uno al radar de A", async () => {
    const a = await (await entrar("cliente-a@trafiker.test")).upload(RUTA, PNG, { contentType: "image/png", upsert: true });
    const b = await (await entrar("cliente-b@trafiker.test")).upload(`${RADAR_A}/otro.png`, PNG, { contentType: "image/png" });
    expect(a.error).not.toBeNull();
    expect(b.error).not.toBeNull();
  });

  it("un archivo de 200 KB o un PDF se rechazan", async () => {
    const logos = await entrar("admin@trafiker.test");
    const grande = await logos.upload(`${RADAR_A}/grande.png`, Buffer.alloc(200 * 1024, 1), { contentType: "image/png" });
    const pdf = await logos.upload(`${RADAR_A}/logo.pdf`, Buffer.from("%PDF-1.4"), { contentType: "application/pdf" });
    expect(grande.error).not.toBeNull();
    expect(pdf.error).not.toBeNull();
  });

  it("una ruta que no empieza por el id de un radar no da permiso", async () => {
    const { error } = await (await entrar("admin@trafiker.test")).upload("cualquier-cosa/logo.png", PNG, { contentType: "image/png" });
    expect(error).not.toBeNull();
  });
});
