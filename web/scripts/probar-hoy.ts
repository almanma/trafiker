/**
 * Hoy con la base de datos frente a Hoy con los mocks (tareas 8.2 y 8.3 de base-de-datos).
 *
 * Se corre dos veces, una con cada fuente, contra la app ya arrancada:
 *   npm run dev                                   →  FUENTE=mocks npm run probar:hoy
 *   DATA_SOURCE=supabase npm run dev              →  FUENTE=supabase npm run probar:hoy
 * Cada corrida guarda lo que ve en capturas/hoy-<fuente>.json; cuando están las
 * dos, compara hechos clave y otros hechos (titular, orden y nivel) y la marca
 * «Datos de ejemplo», a 1280 y 360 px. Con supabase, además revisa que ninguna
 * respuesta de red traiga la palabra clave ni los datos de un bloque apagado.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { seleccionar } from "../src/dominio/criterio";
import { hechosClave } from "../src/dominio/hoy";
import { notasDeHoy } from "../src/mocks/noticias";
import { radarEjemplo } from "../src/mocks/radar";

const BASE = process.env.BASE ?? "http://localhost:3000";
const FUENTE = process.env.FUENTE === "supabase" ? "supabase" : "mocks";
const aqui = dirname(fileURLToPath(import.meta.url));
const seed = readFileSync(join(aqui, "../../supabase/seed.sql"), "utf8");
const clave = (correo: string) => seed.match(new RegExp(`${correo.replace(/\./g, "\\.")}\\s+(\\S+)`))![1];
const salida = join(aqui, "../capturas");

let fallas = 0;
const revisar = (cond: boolean, que: string) => {
  console.log(`${cond ? "✓" : "✗"} ${que}`);
  if (!cond) fallas++;
};

/** Lo que importa comparar de Hoy: cada hecho con su titular y su nivel, en orden. */
async function leerHoy(p: Page) {
  await p.waitForSelector("#seccion-hechos", { timeout: 20000 });
  const hechos = await p.locator("#seccion-hechos [data-noticia], #seccion-hechos h3").evaluateAll((els) => els.map((e) => e.textContent?.trim() ?? ""));
  const niveles = await p.locator("#seccion-hechos").getByTitle("Incidencia en el candidato").allTextContents();
  const otros = (await p.locator("#otros").count())
    ? await p.locator("#lista-otros li").evaluateAll((els) => els.map((li) => (li.querySelector("button")?.textContent ?? "") + " · " + (li.querySelector('[title="Incidencia en el candidato"]')?.textContent ?? "")))
    : null;
  // La marca sale dos veces (barra de arriba en escritorio, cabecera de Hoy en celular): basta con que se vea una.
  const ejemplo = await p
    .getByText("Datos de ejemplo")
    .evaluateAll((els) => els.some((e) => (e as HTMLElement).offsetParent !== null && e.getClientRects().length > 0))
    .catch(() => false);
  return { hechos: [...new Set(hechos)].filter(Boolean), niveles, otros, ejemplo };
}

async function contexto(b: Browser, ancho: number, modo: "admin" | "usuario") {
  const c = await b.newContext({ viewport: { width: ancho, height: 900 }, reducedMotion: "reduce" });
  await c.addInitScript((m) => localStorage.setItem("trafiker-vista-v1", JSON.stringify({ modo: m })), modo);
  return c;
}

async function entrar(p: Page, correo: string) {
  await p.goto(`${BASE}/login`);
  await p.fill('input[name="correo"]', correo);
  await p.fill('input[name="clave"]', clave(correo));
  await p.click('button[type="submit"]');
  await p.waitForURL(`${BASE}/hoy`, { timeout: 20000 });
}

async function main() {
  mkdirSync(salida, { recursive: true });
  const b = await chromium.launch();
  const capturas: Record<string, Awaited<ReturnType<typeof leerHoy>>> = {};

  for (const ancho of [1280, 360]) {
    for (const vista of ["admin", "usuario"] as const) {
      const c = await contexto(b, ancho, vista);
      const p = await c.newPage();
      const respuestas: { url: string; estatico: boolean; texto: string }[] = [];
      p.on("response", async (r) => {
        const texto = await r.text().catch(() => "");
        respuestas.push({ url: r.url(), estatico: r.url().includes("/_next/static/"), texto });
      });
      if (FUENTE === "supabase") await entrar(p, vista === "admin" ? "admin@trafiker.test" : "cliente-a@trafiker.test");
      else await p.goto(`${BASE}/hoy`);
      await p.waitForLoadState("networkidle");
      await p.waitForTimeout(800);
      capturas[`${vista} ${ancho}px`] = await leerHoy(p);

      if (FUENTE === "supabase" && vista === "usuario") {
        const todo = respuestas.map((r) => r.texto).join("\n");
        revisar(!/comercio/i.test(todo), `${ancho}px · cliente A: ninguna respuesta de red (ni el código de la app) trae la palabra clave «comercio»`);
        const datos = respuestas.filter((r) => !r.estatico).map((r) => r.texto).join("\n");
        revisar(!/ultimaLectura|notasHoy/.test(datos), `${ancho}px · cliente A: no recibe el estado de los medios (bloque «Medios» apagado)`);
        const { resto } = hechosClave(seleccionar(notasDeHoy, radarEjemplo).map((e) => e.nota));
        revisar(!resto.some((n) => datos.includes(n.titular)), `${ancho}px · cliente A: no recibe las notas de «Otros hechos» (bloque apagado)`);
        revisar(!/"veredicto"/.test(datos), `${ancho}px · cliente A: no recibe verificaciones (sección apagada)`);
      }
      await c.close();
    }
  }
  await b.close();

  writeFileSync(join(salida, `hoy-${FUENTE}.json`), JSON.stringify(capturas, null, 2));
  console.log(`Guardado capturas/hoy-${FUENTE}.json`);

  const otra = join(salida, `hoy-${FUENTE === "mocks" ? "supabase" : "mocks"}.json`);
  if (existsSync(otra)) {
    const mocks = JSON.parse(readFileSync(join(salida, "hoy-mocks.json"), "utf8"));
    const base = JSON.parse(readFileSync(join(salida, "hoy-supabase.json"), "utf8"));
    for (const k of Object.keys(mocks)) {
      revisar(JSON.stringify(mocks[k].hechos) === JSON.stringify(base[k].hechos) && JSON.stringify(mocks[k].niveles) === JSON.stringify(base[k].niveles), `${k}: mismos hechos clave, mismo orden y nivel (${mocks[k].hechos.length})`);
      revisar(JSON.stringify(mocks[k].otros) === JSON.stringify(base[k].otros), `${k}: mismos otros hechos (${mocks[k].otros?.length ?? "bloque apagado"})`);
      revisar(mocks[k].ejemplo === base[k].ejemplo, `${k}: la marca «Datos de ejemplo» ${base[k].ejemplo ? "aparece" : "no aparece"} igual`);
    }
  }
  console.log(fallas ? `\n${fallas} revisión(es) fallaron` : "\nTodo coincide");
  process.exit(fallas ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
