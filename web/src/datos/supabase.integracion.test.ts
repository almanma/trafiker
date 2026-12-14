/**
 * Prueba el repositorio de Supabase contra la base LOCAL con el seed cargado.
 * No corre con `npm test`: usa `npm run test:base` (necesita `supabase start`).
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { seleccionar } from "@/dominio/criterio";
import { hechosClave } from "@/dominio/hoy";
import type { Database } from "@/lib/db/database.types";
import { notasDeHoy } from "@/mocks/noticias";
import { radarEjemplo } from "@/mocks/radar";
import { repositorioMocks } from "./mocks";
import { crearRepositorioSupabase } from "./supabase";

const activa = process.env.PRUEBAS_BASE === "1";
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";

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
async function entrar(correo: string) {
  const { url, anon } = conexion();
  const db = createClient<Database>(url, anon, { auth: { persistSession: false } });
  const { error } = await db.auth.signInWithPassword({ email: correo, password: clave(correo) });
  if (error) throw error;
  return crearRepositorioSupabase(db);
}

describe.skipIf(!activa)("repositorio de Supabase (base local con seed)", () => {
  it("el radar A trae los mismos hechos de Hoy, en el mismo orden y nivel, que el criterio con los mocks", async () => {
    const datos = (await (await entrar("admin@trafiker.test")).hoy({ radarId: RADAR_A, rol: "admin" }))!;
    const esperado = seleccionar(notasDeHoy, radarEjemplo);
    expect(datos.brief.fecha).toBe("2026-11-24");
    expect(datos.brief.cliente).toBe("Andrea");
    expect(datos.brief.horario).toBe("5 a. m. – 11 a. m.");
    expect(datos.notas.map((n) => n.id)).toEqual(esperado.map((e) => e.nota.id));
    for (const e of esperado) expect(datos.entradas!.find((x) => x.notaId === e.nota.id)!.nivel, e.nota.id).toBe(e.evaluacion.nivel);
    expect(datos.esEjemplo).toBe(true);
  });

  it("cada hecho llega completo: notas con hora de Colombia, actores, datos clave y tres miradas", async () => {
    const datos = (await (await entrar("admin@trafiker.test")).hoy({ radarId: RADAR_A, rol: "admin" }))!;
    for (const n of datos.notas) {
      const mock = notasDeHoy.find((m) => m.id === n.id)!;
      expect(new Set(n.articulos.map((a) => `${a.medioId} ${a.hora} ${a.titular} ${a.tono} ${a.intensidad}`)), n.id).toEqual(new Set(mock.articulos.map((a) => `${a.medioId} ${a.hora} ${a.titular} ${a.tono} ${a.intensidad}`)));
      expect(n.datosClave).toEqual(mock.datosClave);
      expect(n.lineaDeTiempo).toEqual(mock.lineaDeTiempo);
      expect(n.tresMiradas).toEqual(mock.tresMiradas);
      expect(n.tema).toBe(mock.tema);
    }
  });

  it("los artículos de cada hecho salen en el mismo orden que con los mocks, en cada lectura", async () => {
    const repo = await entrar("admin@trafiker.test");
    const mocks = (await repositorioMocks.hoy())!;
    for (let vez = 0; vez < 3; vez++) {
      const datos = (await repo.hoy({ radarId: RADAR_A, rol: "admin" }))!;
      for (const n of datos.notas) expect(n.articulos.map((a) => a.url), n.id).toEqual(mocks.notas.find((m) => m.id === n.id)!.articulos.map((a) => a.url));
    }
  });

  it("los medios llegan con su estado, y la línea editorial no validada sigue «a validar»", async () => {
    const datos = (await (await entrar("admin@trafiker.test")).hoy({ radarId: RADAR_A, rol: "admin" }))!;
    expect(datos.medios).toHaveLength(12);
    expect(datos.medios.find((m) => m.id === "rcn")!.salud).toBe("error");
    expect(datos.medios.find((m) => m.id === "el-tiempo")!.linea).toBe("a-validar");
  });

  it("el «Entró por…» que recibe el cliente no trae palabras clave ni motivos", async () => {
    const datos = (await (await entrar("cliente-a@trafiker.test")).hoy({ rol: "cliente" }))!;
    for (const e of datos.entradas!) {
      expect(e.entroPor.toLowerCase()).not.toContain("comercio");
      expect(e.motivos).toBeUndefined();
    }
  });

  it("la administradora recibe los motivos completos", async () => {
    const datos = (await (await entrar("admin@trafiker.test")).hoy({ radarId: RADAR_A, rol: "admin" }))!;
    expect(datos.entradas!.every((e) => e.motivos && e.motivos.length > 0)).toBe(true);
  });

  it("el cliente A no recibe lo que su radar tiene apagado (Otros hechos, Medios, Verificación)", async () => {
    const datos = (await (await entrar("cliente-a@trafiker.test")).hoy({ rol: "cliente" }))!;
    const { clave } = hechosClave(seleccionar(notasDeHoy, radarEjemplo).map((e) => e.nota));
    expect(datos.notas.map((n) => n.id)).toEqual(clave.map((n) => n.id));
    expect(datos.medios).toEqual([]);
    expect(datos.verificaciones).toEqual([]);
    expect(datos.brief.enTreintaSegundos.length).toBeGreaterThan(0);
  });

  it("aunque se haga pasar por administradora, el cliente no recibe motivos (la base no se los da)", async () => {
    const datos = (await (await entrar("cliente-a@trafiker.test")).hoy({ rol: "admin" }))!;
    expect(datos.entradas!.every((e) => !e.motivos || e.motivos.length === 0)).toBe(true);
  });

  it("cliente B no puede pedir el radar de A", async () => {
    const repo = await entrar("cliente-b@trafiker.test");
    expect(await repo.hoy({ radarId: RADAR_A })).toBeNull();
    const propio = (await repo.hoy({ rol: "cliente" }))!;
    expect(propio.brief.cliente).not.toBe("Andrea");
  });

  it("los radares de un cliente llegan sin palabras clave, postura ni relaciones", async () => {
    const radares = await (await entrar("cliente-a@trafiker.test")).radares();
    expect(radares.map((r) => r.nombre)).toEqual([radarEjemplo.nombre]);
    const [r] = radares;
    expect(r.claves).toEqual([]);
    expect(r.postura).toBe("");
    expect(r.tono).toBe("");
    expect(r.relaciones).toEqual({});
    expect(r.actores).toEqual(radarEjemplo.actores);
    expect(r.vista.apagadas).toEqual(expect.arrayContaining(radarEjemplo.vista.apagadas));
  });

  it("la administradora recibe los radares de la agencia completos", async () => {
    const radares = await (await entrar("admin@trafiker.test")).radares();
    expect(radares).toHaveLength(2);
    const a = radares.find((r) => r.id === RADAR_A)!;
    expect(new Set(a.claves)).toEqual(new Set(radarEjemplo.claves));
    expect(a.postura).toBe(radarEjemplo.postura);
    expect(a.relaciones).toEqual(radarEjemplo.relaciones);
    expect(new Set(a.lecturas)).toEqual(new Set(radarEjemplo.lecturas));
    expect(a.territorioIds).toEqual(radarEjemplo.territorioIds);
  });

  it("la administradora puede abrir el radar de A", async () => {
    const datos = await (await entrar("admin@trafiker.test")).hoy({ radarId: RADAR_A, rol: "admin" });
    expect(datos?.brief.cliente).toBe("Andrea");
  });
});
