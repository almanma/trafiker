/**
 * Matriz, Verificación, Tendencias y Medios con la base de datos frente a los
 * mocks (cambio pantallas-en-la-base, tarea 4.1). Hermano de `probar:hoy`.
 *
 * Se corre dos veces, una con cada fuente, contra la app ya arrancada:
 *   DATA_SOURCE=mocks npm run dev      →  FUENTE=mocks npm run probar:pantallas
 *   DATA_SOURCE=supabase npm run dev   →  FUENTE=supabase npm run probar:pantallas
 * Cada corrida guarda lo que ve en capturas/pantallas-<fuente>.json, como
 * administradora y en la vista de usuario (con supabase, la cuenta del cliente A),
 * a 1280 y 360 px; cuando están las dos, las compara. Con supabase, además revisa
 * que al cliente A no le llegue nada de lo que su radar tiene apagado. Para
 * Google Trends lo apaga un momento y deja la base como estaba.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { notasDeHoy } from "../src/mocks/noticias";
import { verificaciones } from "../src/mocks/verificaciones";

const BASE = process.env.BASE ?? "http://localhost:3000";
const FUENTE = process.env.FUENTE === "supabase" ? "supabase" : "mocks";
const aqui = dirname(fileURLToPath(import.meta.url));
const seed = readFileSync(join(aqui, "../../supabase/seed.sql"), "utf8");
const clave = (correo: string) => seed.match(new RegExp(`${correo.replace(/\./g, "\\.")}\\s+(\\S+)`))![1];
const salida = join(aqui, "../capturas");
const RADAR_A = "00000000-0000-4000-8000-00000000d00a";

/** Consulta la base local como su dueña (solo para preparar y dejarla como estaba). */
function sql(q: string): string[] {
  return execFileSync("docker", ["exec", "-i", "supabase_db_trafiker", "psql", "-U", "postgres", "-qAt", "-c", q], { encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
}

let fallas = 0;
const revisar = (cond: boolean, que: string) => {
  console.log(`${cond ? "✓" : "✗"} ${que}`);
  if (!cond) fallas++;
};

type Respuesta = { url: string; estatico: boolean; texto: string };

async function contexto(b: Browser, ancho: number, modo: "admin" | "usuario") {
  const c = await b.newContext({ viewport: { width: ancho, height: 900 }, reducedMotion: "reduce" });
  await c.addInitScript((m) => localStorage.setItem("trafiker-vista-v1", JSON.stringify({ modo: m })), modo);
  const p = await c.newPage();
  const respuestas: Respuesta[] = [];
  p.on("response", async (r) => {
    const texto = await r.text().catch(() => "");
    respuestas.push({ url: r.url(), estatico: r.url().includes("/_next/static/"), texto });
  });
  return { c, p, respuestas };
}

async function entrar(p: Page, correo: string) {
  await p.goto(`${BASE}/login`);
  await p.fill('input[name="correo"]', correo);
  await p.fill('input[name="clave"]', clave(correo));
  await p.click('button[type="submit"]');
  await p.waitForURL(`${BASE}/hoy`, { timeout: 30000 });
}

/** Abre una pantalla y devuelve las respuestas de datos (sin el código de la app) que llegaron al abrirla. */
async function ir(p: Page, respuestas: Respuesta[], ruta: string) {
  const desde = respuestas.length;
  await p.goto(`${BASE}${ruta}`);
  await p.waitForLoadState("networkidle");
  await p.waitForTimeout(500);
  return respuestas
    .slice(desde)
    .filter((r) => !r.estatico)
    .map((r) => r.texto)
    .join("\n");
}

/* Después de entrar, Next guarda la pantalla de /login oculta: siempre el <main> visible. */
const principal = (p: Page) => p.locator("main:visible").first();
const texto = async (p: Page) => (await principal(p).innerText()).replace(/\s+/g, " ");
const apagada = async (p: Page) => /no está habilitada para este radar/.test(await texto(p));
const limpio = (xs: string[]) => xs.map((x) => x.replace(/\s+/g, " ").trim());

/** Lo que importa comparar de cada pantalla. Una pantalla apagada solo dice que lo está. */
async function leerPantallas(p: Page, respuestas: Respuesta[], vista: "admin" | "usuario") {
  const r: Record<string, unknown> = {};

  await ir(p, respuestas, "/matriz");
  if (await apagada(p)) r.matriz = "apagada";
  else {
    const miradas = limpio(await principal(p).locator("article h2").allInnerTexts());
    const pestana = p.getByRole("tab", { name: /^Matriz/ });
    let filas: string[] | null = null;
    if (await pestana.count()) {
      await pestana.click();
      const grid = p.locator('[aria-label^="Cobertura por hecho"]');
      await grid.waitFor({ timeout: 15000 });
      filas = limpio(await grid.locator("button.line-clamp-2").allInnerTexts());
    }
    r.matriz = { miradas, filas };
  }

  await ir(p, respuestas, "/verificacion");
  r.verificacion = (await apagada(p))
    ? "apagada"
    : {
        datos: limpio(await principal(p).locator("article h3").allInnerTexts()),
        veredictos: limpio([await p.getByRole("group", { name: "Filtrar por veredicto" }).innerText()])[0],
      };

  await ir(p, respuestas, "/tendencias");
  if (await apagada(p)) r.tendencias = "apagada";
  else {
    const pestanas = limpio(await p.getByRole("tab").allInnerTexts());
    const ranking = limpio(await p.locator('ol[aria-labelledby="ranking"] li').allInnerTexts());
    let semana: string | null = null;
    if (pestanas.includes("Semana")) {
      await p.getByRole("tab", { name: /^Semana/ }).click();
      await p.locator("#titulo-semana").waitFor({ timeout: 15000 });
      const todo = await texto(p);
      semana = todo.slice(todo.indexOf("Esta semana contra la anterior"));
    }
    r.tendencias = { pestanas, ranking, semana };
  }

  await ir(p, respuestas, "/fuentes");
  r.medios = (await apagada(p))
    ? "apagada"
    : limpio(await principal(p).locator("table tbody tr").evaluateAll((trs) => trs.map((tr) => tr.querySelector("td,th")?.textContent ?? "")));

  /* Ideas: cada tarjeta con su columna y todo lo que muestra (gancho, formato, dato, confianza). */
  await ir(p, respuestas, "/ideas");
  r.ideas = (await apagada(p))
    ? "apagada"
    : await principal(p)
        .locator('[role="listitem"][aria-describedby="instrucciones-kanban"]')
        .evaluateAll((l) => l.map((e) => `${e.getAttribute("aria-label")} | ${(e as HTMLElement).innerText.replace(/\s+/g, " ").trim()}`));

  /* Calibrar es solo para administradoras: los dos grupos de notas, con su nivel y su «Entró por…». */
  if (vista === "admin") {
    await ir(p, respuestas, "/calibrar");
    const entraron = p.locator('ul[aria-label="Notas que entraron"] > li');
    await entraron.first().waitFor({ timeout: 15000 });
    const dentro = limpio(await entraron.allInnerTexts());
    await p.getByRole("tab", { name: /^Quedaron fuera/ }).click();
    const quedaron = p.locator('ul[aria-label="Notas que quedaron fuera"] > li');
    await quedaron.first().waitFor({ timeout: 15000 });
    r.calibrar = { dentro, fuera: limpio(await quedaron.allInnerTexts()) };
  }

  return r;
}

/** Con supabase: lo que el radar A tiene apagado no llega al navegador del cliente A. */
async function revisarApagado(p: Page, respuestas: Respuesta[], ancho: number) {
  const titulares = notasDeHoy.map((n) => n.titular);
  const matriz = await ir(p, respuestas, "/matriz");
  revisar(!titulares.some((t) => matriz.includes(t)) && !/"resaltar"/.test(matriz), `${ancho}px · cliente A: Matriz apagada, no recibe ningún hecho`);
  const verif = await ir(p, respuestas, "/verificacion");
  revisar(!/"veredicto"/.test(verif) && !verificaciones.some((v) => verif.includes(v.dato)), `${ancho}px · cliente A: Verificación apagada, no recibe ningún dato verificado`);
  revisar(/no está habilitada para este radar/.test(await texto(p)), `${ancho}px · cliente A: en /verificacion ve «Esta sección no está habilitada para este radar»`);
  const medios = await ir(p, respuestas, "/fuentes");
  revisar(!/ultimaLectura|notasHoy/.test(medios), `${ancho}px · cliente A: Medios apagada, no recibe el estado de los medios`);
}

/** Con supabase: «Google Trends» apagada en el radar A no viaja al cliente A. Deja la vista como estaba. */
async function revisarTrendsApagado(b: Browser) {
  const inicio = sql("select now()")[0];
  const antes = sql(`select visible::int || '|' || orden from public.radar_sections where radar_id = '${RADAR_A}' and element_id = 'tendencias:trends'`)[0];
  try {
    sql(`insert into public.radar_sections (radar_id, element_id, visible, orden) values ('${RADAR_A}', 'tendencias:trends', false, 1) on conflict (radar_id, element_id) do update set visible = false`);
    const { c, p, respuestas } = await contexto(b, 1280, "usuario");
    await entrar(p, "cliente-a@trafiker.test");
    const datos = await ir(p, respuestas, "/tendencias");
    const pestanas = limpio(await p.getByRole("tab").allInnerTexts());
    revisar(!pestanas.includes("Google Trends") && pestanas.includes("Medios"), `cliente A con «Google Trends» apagada: ve Tendencias sin esa pestaña (${pestanas.join(", ")})`);
    /* En el HTML los datos van con las comillas escapadas (\"trends\"). */
    revisar(/trends\\?":\[\]/.test(datos) && !/trends\\?":\[\{/.test(datos), "cliente A con «Google Trends» apagada: no recibe sus series");
    await c.close();
  } finally {
    if (antes) {
      const [visible, orden] = antes.split("|");
      sql(`update public.radar_sections set visible = ${visible === "1"}, orden = ${orden} where radar_id = '${RADAR_A}' and element_id = 'tendencias:trends'`);
    } else sql(`delete from public.radar_sections where radar_id = '${RADAR_A}' and element_id = 'tendencias:trends'`);
    sql(`delete from public.audit_log where tabla = 'radar_sections' and created_at >= '${inicio}'`);
  }
}

async function main() {
  mkdirSync(salida, { recursive: true });
  const b = await chromium.launch();
  const capturas: Record<string, Awaited<ReturnType<typeof leerPantallas>>> = {};

  for (const ancho of [1280, 360]) {
    for (const vista of ["admin", "usuario"] as const) {
      const { c, p, respuestas } = await contexto(b, ancho, vista);
      if (FUENTE === "supabase") await entrar(p, vista === "admin" ? "admin@trafiker.test" : "cliente-a@trafiker.test");
      capturas[`${vista} ${ancho}px`] = await leerPantallas(p, respuestas, vista);
      if (FUENTE === "supabase" && vista === "usuario") await revisarApagado(p, respuestas, ancho);
      await c.close();
    }
  }
  if (FUENTE === "supabase") await revisarTrendsApagado(b);
  await b.close();

  writeFileSync(join(salida, `pantallas-${FUENTE}.json`), JSON.stringify(capturas, null, 2));
  console.log(`Guardado capturas/pantallas-${FUENTE}.json`);

  const otra = join(salida, `pantallas-${FUENTE === "mocks" ? "supabase" : "mocks"}.json`);
  if (existsSync(otra)) {
    const mocks = JSON.parse(readFileSync(join(salida, "pantallas-mocks.json"), "utf8"));
    const base = JSON.parse(readFileSync(join(salida, "pantallas-supabase.json"), "utf8"));
    for (const k of Object.keys(mocks))
      for (const pantalla of Object.keys(mocks[k])) {
        const iguales = JSON.stringify(mocks[k][pantalla]) === JSON.stringify(base[k]?.[pantalla]);
        const resumen = mocks[k][pantalla] === "apagada" ? "apagada" : "con datos";
        revisar(iguales, `${k} · ${pantalla}: igual con las dos fuentes (${resumen})`);
        if (!iguales) console.log(`    mocks: ${JSON.stringify(mocks[k][pantalla]).slice(0, 300)}\n    base:  ${JSON.stringify(base[k]?.[pantalla]).slice(0, 300)}`);
      }
  }
  console.log(fallas ? `\n${fallas} revisión(es) fallaron` : "\nTodo coincide");
  process.exit(fallas ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
