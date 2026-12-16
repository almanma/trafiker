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
import { convertirEnIdeaEnBase, moverIdeaEnBase } from "@/servicios/ideas";
import { agregarMedioEnBase, validarLineaEnBase } from "@/servicios/medios";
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

  /* ───────── Ideas ───────── */

  describe("Ideas", () => {
    let clienteB: Sesion;
    beforeAll(async () => {
      if (activa) clienteB = await entrar("cliente-b@trafiker.test");
    });
    /** Prende o apaga un elemento de la vista de un radar, como lo haría «Configurar vista». */
    const ver = (radar: string, elemento: string, visible: boolean) => servidor().from("radar_sections").update({ visible }).eq("radar_id", radar).eq("element_id", elemento);
    /* Deja las ideas y la vista como en el seed. */
    afterEach(async () => {
      if (!activa) return;
      const s = servidor();
      await s.from("content_ideas").delete().gte("created_at", inicio);
      await ver(RADAR_A, "/ideas", true);
      await ver(RADAR_A, "ideas:convertir", true);
      await ver(RADAR_B, "/ideas", false);
    });

    it("cada radar recibe solo sus ideas; con «Ideas» apagada, el cliente no recibe nada", async () => {
      const deA = await crearRepositorioSupabase(clienteA).ideas({ rol: "cliente" });
      expect(deA?.radarId).toBe(RADAR_A);
      expect(deA?.ideas).toHaveLength(6);
      /* El radar de Antioquia tiene «Ideas» apagada: al cliente B no le llega nada. */
      expect(await crearRepositorioSupabase(clienteB).ideas({ rol: "cliente" })).toBeNull();
      /* Prendida, recibe su tablero vacío: ninguna idea del radar de Bogotá. */
      await ver(RADAR_B, "/ideas", true);
      expect(await crearRepositorioSupabase(clienteB).ideas({ rol: "cliente" })).toMatchObject({ radarId: RADAR_B, ideas: [] });
      /* Y si pide el radar de Bogotá, no recibe nada. */
      expect(await crearRepositorioSupabase(clienteB).ideas({ rol: "cliente", radarId: RADAR_A })).toBeNull();
      await ver(RADAR_A, "/ideas", false);
      expect(await crearRepositorioSupabase(clienteA).ideas({ rol: "cliente" })).toBeNull();
      /* La administradora sigue viendo el tablero. */
      expect((await crearRepositorioSupabase(admin).ideas({ rol: "admin", radarId: RADAR_A }))?.ideas).toHaveLength(6);
    });

    it("el cliente mueve una idea y queda guardado para todo el equipo", async () => {
      const idea = (await crearRepositorioSupabase(clienteA).ideas({ rol: "cliente" }))!.ideas!.find((i) => i.columna === "sugerida")!;
      expect(await moverIdeaEnBase(clienteA, idea.id, "produccion")).toMatchObject({ ok: true, idea: { id: idea.id, columna: "produccion" } });
      const vista = (await crearRepositorioSupabase(admin2).ideas({ rol: "admin", radarId: RADAR_A }))!.ideas!.find((i) => i.id === idea.id);
      expect(vista?.columna).toBe("produccion");
      /* El cliente B no puede moverla. */
      expect(await moverIdeaEnBase(clienteB, idea.id, "publicada")).toMatchObject({ ok: false, motivo: "sin-permiso" });
      expect(await moverIdeaEnBase(clienteA, idea.id, "sugerida")).toMatchObject({ ok: true });
    });

    it("el cliente crea una idea desde una noticia del radar solo con «Convertir en idea» prendida", async () => {
      const creada = await convertirEnIdeaEnBase(clienteA, RADAR_A, "cupo-endeudamiento-bogota");
      expect(creada).toMatchObject({ ok: true, idea: { columna: "sugerida", noticiaId: "cupo-endeudamiento-bogota", formato: "hilo", angulo: "Por definir" } });
      if (!creada.ok) return;
      /* La idea toma el titular y el primer dato clave de la noticia, con su fuente y su enlace. */
      const { data: nota } = await servidor().from("stories").select("id, titular").eq("slug", "cupo-endeudamiento-bogota").single();
      const { data: dato } = await servidor().from("story_facts").select("dato, fuente, url").eq("story_id", nota!.id).order("orden").limit(1).single();
      expect(creada.idea.titulo).toBe(nota!.titular);
      expect(creada.idea.dato).toEqual({ texto: dato!.dato, fuente: dato!.fuente, url: dato!.url });
      /* La nueva sale primero en el tablero. */
      expect((await crearRepositorioSupabase(clienteA).ideas({ rol: "cliente" }))!.ideas![0].id).toBe(creada.idea.id);

      await ver(RADAR_A, "ideas:convertir", false);
      expect(await convertirEnIdeaEnBase(clienteA, RADAR_A, "cupo-endeudamiento-bogota")).toMatchObject({ ok: false, motivo: "sin-permiso" });
      /* Escribiendo directo a la tabla tampoco. */
      const directo = await clienteA.from("content_ideas").insert({ radar_id: RADAR_A, titulo: "Inventada", formato: "hilo" });
      expect(directo.error).not.toBeNull();
    });

    it("una noticia que no entró al radar se rechaza y no se crea nada", async () => {
      expect(await convertirEnIdeaEnBase(clienteA, RADAR_A, "peajes-antioquia")).toMatchObject({ ok: false, motivo: "invalido" });
      expect(await convertirEnIdeaEnBase(admin, RADAR_A, "peajes-antioquia")).toMatchObject({ ok: false, motivo: "invalido" });
      await ver(RADAR_B, "/ideas", true);
      expect(await convertirEnIdeaEnBase(clienteB, RADAR_B, "cupo-endeudamiento-bogota")).toMatchObject({ ok: false, motivo: "invalido" });
      const { count } = await servidor().from("content_ideas").select("id", { count: "exact", head: true }).gte("created_at", inicio);
      expect(count).toBe(0);
    });
  });

  /* ───────── Medios ───────── */

  describe("Medios", () => {
    type FilaMedio = Database["public"]["Tables"]["media"]["Row"];
    let antes: FilaMedio[] = [];
    beforeAll(async () => {
      if (activa) antes = (await servidor().from("media").select("*")).data ?? [];
    });
    /* Deja el catálogo como en el seed: sin los medios nuevos y con las líneas de antes. */
    afterEach(async () => {
      if (!activa) return;
      const s = servidor();
      await s.from("media").delete().gte("created_at", inicio);
      for (const m of antes) {
        await s.from("media").update({ linea: m.linea, linea_es_ejemplo: m.linea_es_ejemplo, linea_validada_por: m.linea_validada_por, linea_validada_at: m.linea_validada_at }).eq("id", m.id);
      }
    });
    const VANGUARDIA = { nombre: "Vanguardia (prueba)", tipo: "RSS" as const, feed: "https://prueba.trafiker.local/vanguardia.xml", region: "Santander" };

    it("una administradora agrega un medio: entra al catálogo «a validar» y sin repetidos", async () => {
      const r = await agregarMedioEnBase(admin, VANGUARDIA);
      expect(r).toMatchObject({ ok: true, medio: { nombre: VANGUARDIA.nombre, tipo: "RSS", region: "Santander", linea: "a-validar", lineaEjemplo: false, feed: VANGUARDIA.feed } });
      expect((await crearRepositorioSupabase(admin2).estadoMedios({ rol: "admin" }))?.some((m) => m.nombre === VANGUARDIA.nombre)).toBe(true);
      expect((await crearRepositorioSupabase(clienteA).medios()).some((m) => m.nombre === VANGUARDIA.nombre)).toBe(true);
      /* No entra a ningún radar. */
      const { count } = await servidor().from("radar_media").select("radar_id", { count: "exact", head: true }).eq("media_id", (await servidor().from("media").select("id").eq("nombre", VANGUARDIA.nombre).single()).data!.id);
      expect(count).toBe(0);

      const repetido = { ok: false, motivo: "repetido", mensaje: "Ya hay un medio con ese nombre o ese feed" };
      expect(await agregarMedioEnBase(admin2, { ...VANGUARDIA, nombre: " vanguardia (PRUEBA) ", feed: "" })).toEqual(repetido);
      const feedElTiempo = (await servidor().from("media").select("feed").eq("slug", "el-tiempo").single()).data!.feed!;
      expect(await agregarMedioEnBase(admin, { ...VANGUARDIA, nombre: "Otro nombre (prueba)", feed: feedElTiempo })).toEqual(repetido);
      expect((await servidor().from("media").select("id")).data).toHaveLength(antes.length + 1);
    });

    it("un cliente no puede agregar medios ni validar líneas", async () => {
      expect(await agregarMedioEnBase(clienteA, VANGUARDIA)).toMatchObject({ ok: false, motivo: "sin-permiso" });
      expect(await validarLineaEnBase(clienteA, "el-tiempo", "derecha")).toMatchObject({ ok: false, motivo: "sin-permiso" });
      const directo = await clienteA.from("media").insert({ slug: "inventado", nombre: "Inventado", fuente_tipo: "rss" });
      expect(directo.error).not.toBeNull();
      expect((await servidor().from("media").select("linea").eq("slug", "el-tiempo").single()).data!.linea).toBe(antes.find((m) => m.slug === "el-tiempo")!.linea);
    });

    it("validar una línea guarda quién y cuándo; una línea de ejemplo deja de serlo", async () => {
      const r = await validarLineaEnBase(admin2, "el-tiempo", "centro");
      expect(r).toMatchObject({ ok: true, linea: "centro", validada: { por: "Administradora 2 de prueba" } });
      const fila = (await servidor().from("media").select("linea, linea_validada_por, linea_es_ejemplo").eq("slug", "el-tiempo").single()).data!;
      expect(fila).toEqual({ linea: "centro", linea_validada_por: ADMIN_2, linea_es_ejemplo: false });
      const vista = (await crearRepositorioSupabase(admin).estadoMedios({ rol: "admin" }))!.find((m) => m.id === "el-tiempo")!;
      expect(vista.lineaValidada).toMatchObject({ por: "Administradora 2 de prueba" });

      /* Confirmar la misma línea de ejemplo también la valida. */
      const ejemplo = antes.find((m) => m.linea_es_ejemplo)!;
      const lineaUi = ejemplo.linea === "a_validar" ? "a-validar" : ejemplo.linea;
      expect(await validarLineaEnBase(admin, ejemplo.slug, lineaUi)).toMatchObject({ ok: true, validada: { por: "Administradora de prueba" } });
      expect((await servidor().from("media").select("linea_es_ejemplo, linea_validada_por").eq("id", ejemplo.id).single()).data).toEqual({ linea_es_ejemplo: false, linea_validada_por: ADMIN });
      /* A un cliente no le llega quién validó. */
      expect(JSON.stringify(await crearRepositorioSupabase(clienteA).medios())).not.toContain("Administradora");
    });
  });
});
