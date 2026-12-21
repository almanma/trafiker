/**
 * Clasificar las notas pendientes contra la base LOCAL con el seed, con el clasificador de prueba (sin IA).
 * Corre con `npm run test:base` (necesita `supabase start`). Deja la base como estaba.
 * Solo corre si la base no tiene notas reales pendientes: así nunca clasifica noticias de verdad con el clasificador de prueba.
 */
import { execSync } from "node:child_process";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/db/database.types";
import { ErrorDeIA } from "@/recoleccion/clasificador";
import { crearClasificadorDePrueba } from "@/recoleccion/clasificador-prueba";
import { clasificarPendientes, hechosCreadosHoy } from "./clasificacion";

const activa = process.env.PRUEBAS_BASE === "1";
const PREFIJO = "https://prueba-clasificacion.example/";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const PALABRA_PRIVADA = "palabraprivadadelradar";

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

const HORA = 60 * 60 * 1000;
async function notaReal(slugMedio: string, ruta: string, titular: string, haceHoras: number, extracto: string | null = null) {
  const db = admin();
  const { data: medio } = await db.from("media").select("id").eq("slug", slugMedio).single();
  const { data, error } = await db
    .from("articles")
    .insert({ media_id: medio!.id, url: PREFIJO + ruta, url_hash: "", titular, extracto, publicado_at: new Date(Date.now() - haceHoras * HORA).toISOString() })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}
const hechoDe = async (articulo: string) => {
  const { data } = await admin().from("story_articles").select("story_id, stories(es_ejemplo, titular, fecha)").eq("article_id", articulo).maybeSingle();
  return data;
};
const pendientes = async () => {
  const { data } = await admin().from("articulos_pendientes").select("url");
  return (data ?? []).map((p) => p.url!);
};

describe.skipIf(!activa)("clasificar las notas pendientes (base local con seed)", () => {
  const inicio = new Date().toISOString();

  beforeAll(async () => {
    const ajenas = (await pendientes()).filter((u) => !u.startsWith(PREFIJO));
    if (ajenas.length) throw new Error(`La base tiene ${ajenas.length} notas reales pendientes: estas pruebas solo corren sobre la base del seed.`);
    await admin().from("radar_keywords").insert({ radar_id: RADAR_A, palabra: PALABRA_PRIVADA });
  });

  afterAll(async () => {
    if (!activa) return;
    const db = admin();
    await db.from("stories").delete().eq("es_ejemplo", false).gte("created_at", inicio);
    await db.from("articles").delete().like("url", `${PREFIJO}%`);
    await db.from("ai_runs").delete().gte("inicio", inicio);
    await db.from("radar_keywords").delete().eq("palabra", PALABRA_PRIVADA);
    await db.from("audit_log").delete().gte("created_at", inicio);
  });

  it("las notas se agrupan en hechos reales, y una nota del día siguiente se suma al hecho de ayer", async () => {
    const a = await notaReal("el-tiempo", "a", "El Concejo aplaza el cupo de endeudamiento", 26, "El cupo es de 2,3 billones.");
    const b = await notaReal("caracol", "b", "El Concejo aplaza el cupo otra vez", 25);
    const clasificador = crearClasificadorDePrueba();
    const primera = await clasificarPendientes(admin(), clasificador);
    expect(primera).toMatchObject({ hechosCreados: 1, notasClasificadas: 2, notasPendientes: 0, errores: [] });
    const hechoA = await hechoDe(a);
    expect(hechoA!.stories).toMatchObject({ es_ejemplo: false, titular: "El Concejo aplaza el cupo de endeudamiento" });
    expect((await hechoDe(b))!.story_id).toBe(hechoA!.story_id);

    const c = await notaReal("el-espectador", "c", "El Concejo aplaza el cupo hasta enero", 1);
    const segunda = await clasificarPendientes(admin(), clasificador);
    expect(segunda).toMatchObject({ hechosCreados: 0, hechosActualizados: 1, notasClasificadas: 1 });
    expect((await hechoDe(c))!.story_id).toBe(hechoA!.story_id);
  });

  it("al llegar al tope quedan notas pendientes y la corrida siguiente las toma", async () => {
    await notaReal("semana", "d", "Paro camionero en la vía al Llano", 3);
    await notaReal("rcn", "e", "Nueva reforma a la salud radicada", 2);
    await notaReal("cambio", "f", "Debate de control al ministro", 1);
    const hoy = await hechosCreadosHoy(admin());
    const conTope = await clasificarPendientes(admin(), crearClasificadorDePrueba(), { tope: hoy + 1 });
    expect(conTope).toMatchObject({ hechosCreados: 1, topeAlcanzado: true, notasPendientes: 2 });

    const despues = await clasificarPendientes(admin(), crearClasificadorDePrueba());
    expect(despues).toMatchObject({ hechosCreados: 2, topeAlcanzado: false, notasPendientes: 0 });
  });

  it("si la IA falla, las notas quedan pendientes sin hechos a medias y el error queda registrado", async () => {
    await notaReal("rcn", "g", "Nota que la IA no alcanza a clasificar", 1);
    const fallida = crearClasificadorDePrueba(() => {
      throw new ErrorDeIA("la IA rechazó el lote", { entrada: 900, salida: 10, cacheLectura: 0, cacheEscritura: 0 });
    });
    const antes = await hechosCreadosHoy(admin());
    const resumen = await clasificarPendientes(admin(), { ...fallida, modelo: "claude-haiku-5-5" });
    expect(resumen.hechosCreados).toBe(0);
    expect(resumen.notasPendientes).toBe(1);
    expect(resumen.errores[0]).toMatch(/la IA rechazó el lote/);
    expect(await hechosCreadosHoy(admin())).toBe(antes);
    const { data: corrida } = await admin().from("ai_runs").select("modelo, tokens_entrada, costo_usd, error, notas_pendientes").eq("id", resumen.corrida!).single();
    expect(corrida).toMatchObject({ modelo: "claude-haiku-5-5", tokens_entrada: 900, notas_pendientes: 1 });
    expect(Number(corrida!.costo_usd)).toBeGreaterThan(0);
    expect(corrida!.error).toMatch(/rechazó/);

    // La corrida siguiente, con la IA bien, la clasifica.
    expect((await clasificarPendientes(admin(), crearClasificadorDePrueba())).notasPendientes).toBe(0);
  });

  it("lo que se envía al clasificador no trae nada de radares ni de clientes", async () => {
    await notaReal("el-tiempo", "h", "Nota para revisar lo que se envía", 1, "Extracto sin palabras privadas.");
    const clasificador = crearClasificadorDePrueba();
    await clasificarPendientes(admin(), clasificador);
    const entrada = clasificador.entradas[0];
    expect(Object.keys(entrada).sort()).toEqual(["hechos", "notas", "temas", "territorios"]);
    expect(Object.keys(entrada.notas[0]).sort()).toEqual(["extracto", "fecha", "id", "medio", "titular"]);
    expect(Object.keys(entrada.hechos[0]).sort()).toEqual(["id", "tema", "titular"]);
    const texto = JSON.stringify(entrada);
    expect(texto).not.toContain(PALABRA_PRIVADA);
    expect(texto).not.toMatch(/radar|cliente|00000000-0000-4000/i);
  });

  it("sin IA conectada no se clasifica nada y las notas quedan pendientes", async () => {
    await notaReal("caracol", "i", "Nota sin IA", 1);
    const resumen = await clasificarPendientes(admin(), null);
    expect(resumen).toMatchObject({ modelo: null, corrida: null, hechosCreados: 0, notasPendientes: 1 });
    await clasificarPendientes(admin(), crearClasificadorDePrueba());
  });
});
