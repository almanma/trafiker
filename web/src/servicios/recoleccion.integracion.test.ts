/**
 * Guardar las notas leídas contra la base LOCAL con el seed, con un lector de prueba (sin red).
 * Corre con `npm run test:base` (necesita `supabase start`). Deja la base como estaba.
 */
import { execSync } from "node:child_process";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/database.types";
import type { Lector, MedioALeer, NotaLeida } from "@/recoleccion/fuentes";
import { mediosActivos, recolectarNotas } from "./recoleccion";

const activa = process.env.PRUEBAS_BASE === "1";
const PREFIJO = "https://prueba-recoleccion.example/";

let entorno: string | undefined;
function conexion() {
  const env = (entorno ??= execSync("supabase status -o env", { cwd: join(__dirname, "../../.."), stdio: ["ignore", "pipe", "ignore"] }).toString());
  const valor = (k: string) => env.match(new RegExp(`^${k}="(.+)"$`, "m"))![1];
  return { url: valor("API_URL"), servicio: valor("SERVICE_ROLE_KEY") };
}
const admin = () => {
  const { url, servicio } = conexion();
  return createClient<Database>(url, servicio, { auth: { persistSession: false } });
};

const nota = (ruta: string, titular = `Nota de prueba ${ruta}`): NotaLeida => ({
  url: PREFIJO + ruta,
  titular,
  extracto: "Extracto de prueba.",
  publicado: new Date(),
});

/** Un lector de prueba: devuelve las notas que se le den para cada medio, o falla si se le pide. */
function lectorDePrueba(porMedio: Record<string, NotaLeida[] | Error>): Lector & { leidos: string[] } {
  const leidos: string[] = [];
  return {
    leidos,
    async leer(medio) {
      leidos.push(medio.slug);
      const r = porMedio[medio.slug] ?? [];
      if (r instanceof Error) throw r;
      return r;
    },
  };
}

describe.skipIf(!activa)("guardar las notas leídas (base local con seed)", () => {
  const inicio = new Date().toISOString();
  let medios: MedioALeer[] = [];
  const medio = (slug: string) => medios.find((m) => m.slug === slug)!;

  beforeAll(async () => {
    medios = await mediosActivos(admin());
  });

  afterAll(async () => {
    if (!activa) return;
    const db = admin();
    await db.from("articles").delete().like("url", `${PREFIJO}%`);
    await db.from("ingestion_runs").delete().gte("inicio", inicio);
    await db.from("media").update({ activo: true }).eq("slug", "rcn");
    await db.from("audit_log").delete().gte("created_at", inicio);
  });

  it("los medios activos del catálogo son los 12 del seed, cada uno una vez", () => {
    expect(medios).toHaveLength(12);
    expect(new Set(medios.map((m) => m.slug)).size).toBe(12);
  });

  it("dos corridas con las mismas notas no duplican nada", async () => {
    const lector = lectorDePrueba({ "el-tiempo": [nota("uno"), nota("dos")] });
    const [primera] = await recolectarNotas(admin(), lector, [medio("el-tiempo")]);
    const [segunda] = await recolectarNotas(admin(), lector, [medio("el-tiempo")]);
    expect([primera.notasLeidas, primera.notasNuevas]).toEqual([2, 2]);
    expect([segunda.notasLeidas, segunda.notasNuevas]).toEqual([2, 0]);
    const { count } = await admin().from("articles").select("id", { count: "exact", head: true }).like("url", `${PREFIJO}%`);
    expect(count).toBe(2);
  });

  it("un enlace con ?utm_source cuenta como el mismo", async () => {
    const lector = lectorDePrueba({ caracol: [nota("tres?utm_source=rss&utm_medium=feed"), nota("tres")] });
    const [lectura] = await recolectarNotas(admin(), lector, [medio("caracol")]);
    expect(lectura.notasNuevas).toBe(1);
    const { data } = await admin().from("articles").select("url").like("url", `${PREFIJO}tres%`);
    expect(data).toEqual([{ url: `${PREFIJO}tres` }]);
  });

  it("un medio que falla queda «con error» y no frena a los demás", async () => {
    const lector = lectorDePrueba({ "la-republica": new Error("respondió 503 Service Unavailable"), "el-tiempo": [nota("cuatro")] });
    const resultado = await recolectarNotas(admin(), lector, [medio("la-republica"), medio("el-tiempo")]);
    expect(resultado.find((r) => r.medio === "la-republica")!.error).toBe("respondió 503 Service Unavailable");
    expect(resultado.find((r) => r.medio === "el-tiempo")!.notasNuevas).toBe(1);

    const { data } = await admin()
      .from("ingestion_runs")
      .select("estado, error, fin, media!inner(slug)")
      .eq("media.slug", "la-republica")
      .gte("inicio", inicio);
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({ estado: "error", error: "respondió 503 Service Unavailable" });
    expect(data![0].fin).not.toBeNull();
  });

  it("Medios muestra la última lectura de cada medio leído", async () => {
    const { data } = await admin().from("media_health").select("slug, ultimo_estado, ultima_lectura").in("slug", ["el-tiempo", "la-republica"]).order("slug");
    expect(data!.map((m) => [m.slug, m.ultimo_estado])).toEqual([["el-tiempo", "ok"], ["la-republica", "error"]]);
    expect(data!.every((m) => m.ultima_lectura! >= inicio)).toBe(true);
  });

  it("un medio inactivo no se lee", async () => {
    await admin().from("media").update({ activo: false }).eq("slug", "rcn");
    const lector = lectorDePrueba({});
    const resultado = await recolectarNotas(admin(), lector);
    expect(lector.leidos).not.toContain("rcn");
    expect(lector.leidos).toHaveLength(11);
    expect(resultado.every((r) => !r.error)).toBe(true);
  });
});
