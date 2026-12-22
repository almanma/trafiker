/**
 * La corrida completa contra la base LOCAL con el seed, con lector y clasificador de prueba (sin red ni IA).
 * Corre con `npm run test:base` (necesita `supabase start`). Deja la base como estaba, líneas editoriales incluidas.
 */
import { execSync } from "node:child_process";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/database.types";
import { crearClasificadorDePrueba } from "@/recoleccion/clasificador-prueba";
import { DOMINIO_PRUEBA, crearLectorDePrueba } from "@/recoleccion/fuentes/prueba";
import { correrRecoleccion, textoDelResumen } from "./recoleccion";

const activa = process.env.PRUEBAS_BASE === "1";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";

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
const entradas = async (radar: string) => {
  const { data } = await admin().from("radar_story_matches").select("story_id, nivel").eq("radar_id", radar).order("story_id");
  return data ?? [];
};

describe.skipIf(!activa)("la corrida completa (base local con seed)", () => {
  const inicio = new Date().toISOString();
  let lineasAntes: Array<{ slug: string; linea: Database["public"]["Enums"]["linea_editorial"]; linea_es_ejemplo: boolean }> = [];
  let entradasA: Awaited<ReturnType<typeof entradas>> = [];

  beforeAll(async () => {
    const { data: pendientes } = await admin().from("articulos_pendientes").select("url");
    if ((pendientes ?? []).some((p) => !p.url!.startsWith(DOMINIO_PRUEBA))) throw new Error("La base tiene notas reales pendientes: estas pruebas solo corren sobre la base del seed.");
    const { data } = await admin().from("media").select("slug, linea, linea_es_ejemplo");
    lineasAntes = data ?? [];
    entradasA = await entradas(RADAR_A);
    // El radar de Antioquia pasa a ser real para la prueba: su palabra clave «regla fiscal» está en las notas de prueba.
    await admin().from("radars").update({ es_ejemplo: false }).eq("id", RADAR_B);
  });

  afterAll(async () => {
    if (!activa) return;
    const db = admin();
    await db.from("radars").update({ es_ejemplo: true }).eq("id", RADAR_B);
    await db.from("stories").delete().eq("es_ejemplo", false).gte("created_at", inicio);
    await db.from("articles").delete().like("url", `${DOMINIO_PRUEBA}%`);
    await db.from("ingestion_runs").delete().gte("inicio", inicio);
    await db.from("ai_runs").delete().gte("inicio", inicio);
    for (const m of lineasAntes) await db.from("media").update({ linea: m.linea, linea_es_ejemplo: m.linea_es_ejemplo }).eq("slug", m.slug);
    // Volver a calcular el radar de Antioquia como de ejemplo deja sus entradas como antes.
    const { recalcularRadar } = await import("./criterio");
    await recalcularRadar(db, RADAR_B);
    await db.from("audit_log").delete().gte("created_at", inicio);
  });

  it("un radar real recibe notas, los de ejemplo no cambian y las líneas de ejemplo se retiran", async () => {
    const r = await correrRecoleccion(admin(), { lector: crearLectorDePrueba(), clasificador: crearClasificadorDePrueba() });
    expect(r.lecturas).toHaveLength(12);
    expect(r.lecturas.every((l) => l.notasNuevas === 2 && !l.error)).toBe(true);
    // Las 12 notas sobre la regla fiscal son un solo hecho; cada nota propia, otro.
    expect(r.clasificacion).toMatchObject({ hechosCreados: 13, notasClasificadas: 24, notasPendientes: 0 });

    const radarReal = r.radares.find((x) => x.nombre.includes("Antioquia"))!;
    expect(radarReal.notas).toBe(1);
    expect(await entradas(RADAR_A)).toEqual(entradasA);

    const ejemplo = lineasAntes.filter((m) => m.linea_es_ejemplo).length;
    expect(r.lineasRetiradas).toBe(ejemplo);
    const { data: despues } = await admin().from("media").select("slug, linea, linea_es_ejemplo").eq("linea_es_ejemplo", true);
    expect(despues).toEqual([]);

    const { data: corrida } = await admin().from("ai_runs").select("notas_nuevas, lineas_retiradas, hechos_creados").eq("id", r.clasificacion.corrida!).single();
    expect(corrida).toEqual({ notas_nuevas: 24, lineas_retiradas: ejemplo, hechos_creados: 13 });

    const texto = textoDelResumen(r);
    for (const parte of ["Medios leídos: 12 de 12", "Notas nuevas: 24", "13 hechos creados", "Costo estimado de la IA: USD 0,0000", "Notas pendientes de clasificar: 0", "Medios con error: ninguno", "(1 notas)"]) {
      expect(texto).toContain(parte);
    }
  });

  it("una segunda corrida no repite notas y ya no encuentra líneas de ejemplo", async () => {
    const r = await correrRecoleccion(admin(), { lector: crearLectorDePrueba(), clasificador: crearClasificadorDePrueba() });
    expect(r.lecturas.reduce((s, l) => s + l.notasNuevas, 0)).toBe(0);
    expect(r.lineasRetiradas).toBe(0);
    expect(r.clasificacion.hechosCreados).toBe(0);
  });

  it("sin IA, recolecta y guarda, y el resumen da el paso para conectarla", async () => {
    await admin().from("articles").delete().like("url", `${DOMINIO_PRUEBA}el-tiempo/%`);
    const r = await correrRecoleccion(admin(), { lector: crearLectorDePrueba(), clasificador: null, retirarLineas: false });
    expect(r.lecturas.find((l) => l.medio === "el-tiempo")!.notasNuevas).toBe(2);
    expect(r.clasificacion).toMatchObject({ modelo: null, notasPendientes: 2 });
    const texto = textoDelResumen(r, { comoConectar: "Paso para conectar la IA." });
    expect(texto).toContain("Clasificación: no se hizo. 2 notas quedan guardadas para clasificar.");
    expect(texto).toContain("Paso para conectar la IA.");
  });

  it("la base que no responde para la corrida antes de leer medios", async () => {
    const caida = createClient<Database>("http://127.0.0.1:9", "llave-de-prueba", { auth: { persistSession: false } });
    let leidos = 0;
    const lector = { leer: async () => (leidos++, []) };
    await expect(correrRecoleccion(caida, { lector, clasificador: null })).rejects.toThrow(/La base local no responde/);
    expect(leidos).toBe(0);
  }, 60_000);
});
