/**
 * Lo que leen Matriz, Verificación, Tendencias, Medios y la ficha de una nota,
 * contra la base LOCAL con el seed (cambio pantallas-en-la-base, grupo 1). Corre
 * con `npm run test:base` (necesita `supabase start`). Cada prueba prende o apaga
 * lo que necesita en la vista del radar A y al final la deja como estaba.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { IdElemento } from "@/components/shell/catalogo";
import type { Database } from "@/lib/db/database.types";
import { crearRepositorioSupabase } from "./supabase";

const activa = process.env.PRUEBAS_BASE === "1";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";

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
  return crearRepositorioSupabase(db);
}

/** Códigos de los hechos que entraron a un radar entre dos fechas, leídos sin reglas (llave de servicio). */
async function entraron(radarId: string, desde: string, hasta = desde) {
  const { data, error } = await servidor().from("radar_story_matches").select("stories!inner(slug, fecha)").eq("radar_id", radarId).gte("stories.fecha", desde).lte("stories.fecha", hasta);
  if (error) throw error;
  return new Set(data.map((m) => m.stories.slug));
}

/* La vista del radar A, para dejarla como estaba. */
type FilaVista = Database["public"]["Tables"]["radar_sections"]["Row"];
let vistaOriginal: FilaVista[] = [];
async function leerVista() {
  const { data, error } = await servidor().from("radar_sections").select("*").eq("radar_id", RADAR_A);
  if (error) throw error;
  return data;
}
async function restaurarVista() {
  const db = servidor();
  const { error } = await db.from("radar_sections").delete().eq("radar_id", RADAR_A);
  if (error) throw error;
  if (vistaOriginal.length) {
    const { error: e } = await db.from("radar_sections").insert(vistaOriginal);
    if (e) throw e;
  }
}
/** Prende o apaga elementos de la vista del radar A. */
async function vistaA(cambios: Partial<Record<IdElemento, boolean>>) {
  const actual = await leerVista();
  const filas = Object.entries(cambios).map(([element_id, visible]) => ({ radar_id: RADAR_A, element_id, visible: visible!, orden: actual.find((f) => f.element_id === element_id)?.orden ?? 0 }));
  const { error } = await servidor().from("radar_sections").upsert(filas, { onConflict: "radar_id,element_id" });
  if (error) throw error;
}

describe.skipIf(!activa)("lectura de las pantallas (base local con seed)", () => {
  let admin: Awaited<ReturnType<typeof entrar>>;
  let clienteA: Awaited<ReturnType<typeof entrar>>;
  let clienteB: Awaited<ReturnType<typeof entrar>>;
  let inicio: string;

  beforeAll(async () => {
    inicio = new Date().toISOString();
    vistaOriginal = await leerVista();
    [admin, clienteA, clienteB] = await Promise.all([entrar("admin@trafiker.test"), entrar("cliente-a@trafiker.test"), entrar("cliente-b@trafiker.test")]);
  });
  afterEach(restaurarVista);
  afterAll(async () => {
    await restaurarVista();
    /* Los cambios de vista de esta prueba no son de nadie: no quedan en la auditoría. */
    const { error } = await servidor().from("audit_log").delete().eq("tabla", "radar_sections").gte("created_at", inicio);
    if (error) throw error;
  });

  it("la administradora recibe en la Matriz los hechos del radar activo, y no los de otro radar", async () => {
    const a = (await admin.matriz({ radarId: RADAR_A, rol: "admin" }))!;
    const b = (await admin.matriz({ radarId: RADAR_B, rol: "admin" }))!;
    const idsA = new Set(a.notas.map((n) => n.id));
    const idsB = new Set(b.notas.map((n) => n.id));
    expect(idsA).toEqual(await entraron(RADAR_A, a.fecha));
    expect(idsB).toEqual(await entraron(RADAR_B, b.fecha));
    expect([...idsA].some((id) => !idsB.has(id)), "el radar A tiene hechos que B no").toBe(true);
    expect(a.entradas!.map((e) => e.notaId)).toEqual(a.notas.map((n) => n.id));
    for (const n of a.notas) for (const art of n.articulos) expect(art.url, n.id).toMatch(/^https?:\/\//);
  });

  it("Verificación y la ficha también siguen al radar activo", async () => {
    const v = (await admin.verificaciones({ radarId: RADAR_A, rol: "admin" }))!;
    const ids = await entraron(RADAR_A, v.fecha);
    expect(v.verificaciones.length).toBeGreaterThan(0);
    for (const x of v.verificaciones) {
      expect(ids.has(x.noticiaId), x.id).toBe(true);
      expect(x.dicho.url).toMatch(/^https?:\/\//);
      expect(x.contraste.url).toMatch(/^https?:\/\//);
    }
    const deB = await entraron(RADAR_B, "2000-01-01", "2100-01-01");
    const soloA = [...ids].find((id) => !deB.has(id))!;
    const ficha = (await admin.noticia(soloA, { radarId: RADAR_A, rol: "admin" }))!;
    expect(ficha.id).toBe(soloA);
    expect(ficha.articulos.length).toBeGreaterThan(0);
    /* La administradora tampoco la ve desde un radar al que no entró. */
    expect(await admin.noticia(soloA, { radarId: RADAR_B, rol: "admin" })).toBeNull();
  });

  it("Tendencias: series de la base común, y Semana y el Mapa con los hechos del radar", async () => {
    const t = (await admin.tendencias({ radarId: RADAR_A, rol: "admin" }))!;
    expect(t.temas.length).toBeGreaterThan(0);
    expect(t.trends.length).toBeGreaterThan(0);
    for (const s of [...t.temas, ...t.trends]) {
      expect(s.d30, s.tema).toHaveLength(30);
      expect(s.d7, s.tema).toEqual(s.d30.slice(-7));
    }
    expect(t.etiquetas.h24).toHaveLength(24);
    expect(t.etiquetas.d30).toHaveLength(30);
    expect(t.enAscenso).toBeNull();
    const semana = t.semana!;
    expect(semana.semanas).toEqual({ actual: { desde: "2026-11-18", hasta: "2026-11-24" }, anterior: { desde: "2026-11-11", hasta: "2026-11-17" } });
    expect(new Set(semana.notas.map((n) => n.id))).toEqual(await entraron(RADAR_A, "2026-11-11", "2026-11-24"));
    expect(new Set(t.mapa!.notas.map((n) => n.id))).toEqual(await entraron(RADAR_A, "2026-11-24"));
    /* Siempre el mismo orden, para que la pantalla no salte entre lecturas. */
    const otra = (await admin.tendencias({ radarId: RADAR_A, rol: "admin" }))!;
    expect(otra.temas.map((s) => s.tema)).toEqual(t.temas.map((s) => s.tema));
  });

  it("el cliente A no recibe hechos que no entraron a su radar", async () => {
    await vistaA({ "/matriz": true, "/verificacion": true, "/tendencias": true, "tendencias:semana": true, "tendencias:mapa": true });
    const m = (await clienteA.matriz({ radarId: RADAR_A, rol: "cliente" }))!;
    expect(new Set(m.notas.map((n) => n.id))).toEqual(await entraron(RADAR_A, m.fecha));
    expect(m.entradas!.every((e) => e.motivos === undefined)).toBe(true);
    const v = (await clienteA.verificaciones({ radarId: RADAR_A, rol: "cliente" }))!;
    const delDia = await entraron(RADAR_A, v.fecha);
    expect(v.verificaciones.every((x) => delDia.has(x.noticiaId))).toBe(true);
    const t = (await clienteA.tendencias({ radarId: RADAR_A, rol: "cliente" }))!;
    expect(new Set(t.semana!.notas.map((n) => n.id))).toEqual(await entraron(RADAR_A, "2026-11-11", "2026-11-24"));
    expect(new Set(t.mapa!.notas.map((n) => n.id))).toEqual(delDia);
  });

  it("con «Google Trends» apagada, el cliente A no recibe sus series; la administradora sí", async () => {
    await vistaA({ "/tendencias": true, "tendencias:trends": false, "tendencias:medios": true });
    const t = (await clienteA.tendencias({ radarId: RADAR_A, rol: "cliente" }))!;
    expect(t.trends).toEqual([]);
    expect(t.temas.length).toBeGreaterThan(0);
    expect((await admin.tendencias({ radarId: RADAR_A, rol: "admin" }))!.trends.length).toBeGreaterThan(0);
  });

  it("cada función apagada de Tendencias llega vacía al cliente", async () => {
    await vistaA({ "/tendencias": true, "tendencias:medios": false, "tendencias:semana": false, "tendencias:mapa": false });
    const t = (await clienteA.tendencias({ radarId: RADAR_A, rol: "cliente" }))!;
    expect(t.temas).toEqual([]);
    expect(t.semana).toBeNull();
    expect(t.mapa).toBeNull();
  });

  it("una sección apagada no le da ningún dato al cliente", async () => {
    await vistaA({ "/matriz": false, "/verificacion": false, "/tendencias": false });
    expect(await clienteA.matriz({ radarId: RADAR_A, rol: "cliente" })).toBeNull();
    expect(await clienteA.verificaciones({ radarId: RADAR_A, rol: "cliente" })).toBeNull();
    expect(await clienteA.tendencias({ radarId: RADAR_A, rol: "cliente" })).toBeNull();
    /* La administradora ve todo. */
    expect(await admin.verificaciones({ radarId: RADAR_A, rol: "admin" })).not.toBeNull();
  });

  it("sin «Mismo hecho, tres miradas», las miradas escritas no viajan; con ellas, sí", async () => {
    await vistaA({ "/matriz": true, "matriz:matriz": false, "matriz:miradas": true });
    const m = (await clienteA.matriz({ radarId: RADAR_A, rol: "cliente" }))!;
    expect(m.notas.some((n) => n.tresMiradas)).toBe(true);
    await vistaA({ "/matriz": true, "matriz:matriz": true, "matriz:miradas": false });
    const sinMiradas = (await clienteA.matriz({ radarId: RADAR_A, rol: "cliente" }))!;
    expect(sinMiradas.notas.every((n) => n.tresMiradas === undefined)).toBe(true);
  });

  it("el cliente B pide un hecho del radar de A y recibe «no existe»", async () => {
    const deB = await entraron(RADAR_B, "2000-01-01", "2100-01-01");
    const soloA = [...(await entraron(RADAR_A, "2000-01-01", "2100-01-01"))].find((id) => !deB.has(id))!;
    expect(soloA).toBeTruthy();
    expect(await clienteB.noticia(soloA, { rol: "cliente" })).toBeNull();
    expect(await clienteB.noticia(soloA, { radarId: RADAR_A, rol: "cliente" })).toBeNull();
    expect(await clienteB.noticia("no-existe", { rol: "cliente" })).toBeNull();
    /* Con su propio radar, una nota que sí entró llega completa. */
    const suya = [...deB][0];
    expect((await clienteB.noticia(suya, { radarId: RADAR_B, rol: "cliente" }))?.id).toBe(suya);
  });

  it("el índice de la paleta trae lo mismo que la cuenta ve en Hoy, y nada de otro radar", async () => {
    await vistaA({ "hoy:otros": false });
    const hoyA = (await clienteA.hoy({ radarId: RADAR_A, rol: "cliente" }))!;
    const indiceA = await clienteA.indice({ radarId: RADAR_A, rol: "cliente" });
    expect(indiceA.listo).toBe(true);
    expect(indiceA.notas.map((n) => n.id)).toEqual(hoyA.notas.map((n) => n.id));
    expect(Object.keys(indiceA.notas[0]).sort()).toEqual(["id", "tema", "titular"]);
    /* B pide el radar de A: recibe el suyo, nunca las notas de A que no entraron a B. */
    const deB = await entraron(RADAR_B, "2000-01-01", "2100-01-01");
    const indiceB = await clienteB.indice({ radarId: RADAR_A, rol: "cliente" });
    expect(indiceB.notas.every((n) => deB.has(n.id))).toBe(true);
  });

  it("el radar que toca leer: el pedido si la cuenta lo ve; si no, el primero que ve", async () => {
    expect(await admin.radarVigente(RADAR_B)).toBe(RADAR_B);
    expect(await admin.radarVigente("00000000-0000-4000-8000-000000000000")).toBe(RADAR_A);
    expect(await admin.radarVigente()).toBe(RADAR_A);
    /* B pide el radar de A: le toca el suyo. */
    expect(await clienteB.radarVigente(RADAR_A)).toBe(RADAR_B);
  });

  it("los medios llegan a toda cuenta sin su estado; el estado, solo con «Medios» prendida", async () => {
    const identidad = ["alcance", "id", "inicial", "linea", "lineaEjemplo", "nombre", "region", "tipo"];
    const medios = await clienteA.medios();
    expect(medios.length).toBeGreaterThan(0);
    for (const m of medios) expect(Object.keys(m).sort(), m.id).toEqual(identidad);

    await vistaA({ "/fuentes": false });
    expect(await clienteA.estadoMedios({ radarId: RADAR_A, rol: "cliente" })).toBeNull();
    await vistaA({ "/fuentes": true });
    expect((await clienteA.estadoMedios({ radarId: RADAR_A, rol: "cliente" }))!.every((m) => m.salud === "ok" || m.salud === "error")).toBe(true);
    expect((await admin.estadoMedios({ rol: "admin" }))!.length).toBe(medios.length);
  });
});
