/**
 * Escenarios de pantalla de las specs `criterio-seleccion`, `vista-radar` y
 * `cuentas-y-permisos` que no cubren `probar:acceso` ni `probar:hoy`:
 * «Entró por…» en cada modo, enlace a la fuente, paleta y atajos sin lo
 * apagado, «Configurar vista» con lo privado, cambiar de radar, radar sin
 * coincidencias y selector de radares del cliente.
 *
 * Uso (base local arrancada; la app en el puerto de BASE):
 *   DATA_SOURCE=mocks npm run dev      →  FUENTE=mocks npm run probar:escenarios
 *   DATA_SOURCE=supabase npm run dev   →  FUENTE=supabase npm run probar:escenarios
 * Con supabase crea un radar vacío de prueba en la base local y lo borra al final.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:3000";
const FUENTE = process.env.FUENTE === "supabase" ? "supabase" : "mocks";
const seed = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../supabase/seed.sql"), "utf8");
const clave = (correo: string) => seed.match(new RegExp(`${correo.replace(/\./g, "\\.")}\\s+(\\S+)`))![1];

const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";
const RADAR_VACIO = "00000000-0000-4000-8000-00000000d0ff";

/** Consulta la base local como su dueña (solo para preparar y comparar, nunca desde la app). */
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
const ruta = (p: Page) => new URL(p.url()).pathname;

async function nueva(b: Browser, modo?: "admin" | "usuario") {
  const c = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  if (modo) await c.addInitScript((m) => localStorage.setItem("trafiker-vista-v1", JSON.stringify({ modo: m })), modo);
  return { c, p: await c.newPage() };
}
async function entrar(p: Page, correo: string) {
  await p.goto(`${BASE}/login`);
  await p.fill('input[name="correo"]', correo);
  await p.fill('input[name="clave"]', clave(correo));
  await p.click('button[type="submit"]');
  await p.waitForURL(/\/hoy/);
  await p.waitForLoadState("networkidle");
}
async function abrirHoy(p: Page) {
  await p.goto(`${BASE}/hoy`);
  await p.waitForLoadState("networkidle");
  await p.waitForTimeout(800);
}
/* Después de entrar, Next guarda la pantalla de /login oculta: siempre el <main> visible. */
const principal = (p: Page) => p.locator("main:visible").first();
const textoHoy = (p: Page) => principal(p).innerText();
const hechosClave = (p: Page) => p.locator("#seccion-hechos h3").allInnerTexts();

async function itemsPaleta(p: Page) {
  await p.keyboard.press("Control+k");
  await p.waitForSelector("[cmdk-item]");
  const items = await p.locator("[cmdk-item]").evaluateAll((els) => els.map((e) => e.getAttribute("data-value") ?? ""));
  await p.keyboard.press("Escape");
  return items.filter((v) => /^ir /i.test(v)).map((v) => v.replace(/^ir /i, "").toLowerCase());
}
async function atajo(p: Page, tecla: string) {
  await principal(p).click({ position: { x: 5, y: 5 } });
  await p.keyboard.press("g");
  await p.keyboard.press(tecla);
  await p.waitForTimeout(1200);
  await p.waitForLoadState("networkidle");
  return ruta(p);
}

/** «Entró por…», enlaces de fuente, paleta y atajos: igual con las dos fuentes. */
async function escenariosComunes(b: Browser, prep: (p: Page) => Promise<void>, quien: string) {
  /* Enlaces de fuente guardados: notas, datos clave, afirmaciones y contrastes. */
  const urls = new Set(sql("select url from public.articles union select url from public.story_facts union select dicho_url from public.claims union select url from public.fact_checks"));
  const notas = new Set(sql("select url from public.articles"));

  /* Administrador */
  {
    const { c, p } = await nueva(b, "admin");
    await prep(p);
    await abrirHoy(p);
    const t = await textoHoy(p);
    revisar(/Entró por: .*palabra clave «(seguridad|Bogotá|comercio)»/.test(t), `${quien} admin: la tarjeta dice «Entró por: palabra clave «…»»`);
    /* Abrir la fuente: la tarjeta abre el detalle, y sus enlaces van a las notas originales. */
    await p.locator("#seccion-hechos h3").first().click();
    await p.getByRole("dialog").waitFor();
    const enlaces = await p.getByRole("dialog").locator('a[target="_blank"]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
    const ajenos = enlaces.filter((u) => !urls.has(u));
    revisar(enlaces.some((u) => notas.has(u)), `${quien}: el detalle trae enlaces a las notas originales de los medios`);
    revisar(enlaces.length > 0 && !ajenos.length, `${quien}: desde Hoy, cada enlace del detalle es una fuente guardada en la base (${enlaces.length} enlaces)${ajenos.length ? `; no están en la base: ${ajenos.join(", ")}` : ""}`);
    await p.keyboard.press("Escape");
    /* Las notas de hoy no entran por otro nombre; el detalle de cada motivo se ve en Calibrar. */
    await p.goto(`${BASE}/calibrar`);
    await p.waitForLoadState("networkidle");
    revisar(/el nombre «Andrea»/.test(await textoHoy(p)), `${quien} admin: en Calibrar se ve que coincidió el otro nombre «Andrea»`);
    revisar((await itemsPaleta(p)).includes("verificación"), `${quien} admin: la paleta sí ofrece Verificación (el admin ve todo)`);
    await p.goto(`${BASE}/admin`);
    await p.waitForLoadState("networkidle");
    const config = await principal(p).evaluate((m) => (m as HTMLElement).innerText + " " + [...m.querySelectorAll("input, textarea, select")].map((i) => (i as HTMLInputElement).value).join(" "));
    revisar(/comercio/.test(config), `${quien} admin: «Configurar vista» muestra las palabras clave`);
    revisar(/Gestión con resultados medibles/.test(config), `${quien} admin: y la postura`);
    revisar(/\bentidad\b/.test(config), `${quien} admin: y la relación de cada actor`);
    await c.close();
  }

  /* Vista de usuario */
  {
    const { c, p } = await nueva(b, "usuario");
    await prep(p);
    await abrirHoy(p);
    const t = await textoHoy(p);
    revisar(!/palabra clave «/.test(t) && !/comercio/.test(t), `${quien} usuario: ninguna tarjeta trae el texto de una palabra clave`);
    revisar(/coincide con una palabra clave del radar/i.test(t), `${quien} usuario: dice «coincide con una palabra clave del radar»`);
    const paleta = await itemsPaleta(p);
    revisar(!paleta.includes("verificación") && !paleta.includes("matriz"), `${quien} usuario: la paleta no ofrece Verificación ni Matriz (apagadas)`);
    revisar((await atajo(p, "m")) === "/hoy", `${quien} usuario: G y luego M no cambia la pantalla`);
    revisar((await atajo(p, "t")) === "/tendencias", `${quien} usuario: G y luego T sí lleva a Tendencias (prendida)`);
    await c.close();
  }
}

async function main() {
  const b = await chromium.launch();
  console.log(`Fuente: ${FUENTE} · ${BASE}\n`);

  if (FUENTE === "mocks") {
    await escenariosComunes(b, async () => {}, "mocks");
  } else {
    /* La administradora y su «Ver como usuario» */
    await escenariosComunes(b, (p) => entrar(p, "admin@trafiker.test"), "supabase");
    revisar(
      sql(`select count(*) from public.radar_match_reasons r join public.radar_story_matches m on m.id = r.match_id where m.radar_id = '${RADAR_A}' and r.tipo = 'nombre' and r.texto = 'Andrea'`)[0] !== "0",
      "supabase: la base guarda el motivo «el nombre Andrea» en el radar de Bogotá",
    );

    /* Cambiar de radar cambia los hechos */
    {
      const { c, p } = await nueva(b);
      await entrar(p, "admin@trafiker.test");
      await c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
      await abrirHoy(p);
      const deA = await hechosClave(p);
      await p.getByRole("button", { name: "Radar" }).click();
      await p.getByText("Radar de ejemplo · Antioquia", { exact: true }).click();
      await p.waitForLoadState("networkidle");
      await p.waitForTimeout(1500);
      const deB = await hechosClave(p);
      const titulosB = new Set(sql(`select s.titular from public.radar_story_matches m join public.stories s on s.id = m.story_id where m.radar_id = '${RADAR_B}'`));
      revisar(deB.length > 0 && deB.join() !== deA.join(), `cambiar de radar cambia los hechos clave (${deA.length} → ${deB.length})`);
      revisar(deB.every((t) => titulosB.has(t)), "y todos son notas que entran al radar de Antioquia");
      await c.close();
    }

    /* Radar sin coincidencias: un radar de prueba sin notas, del cliente A */
    sql(`delete from public.radars where id = '${RADAR_VACIO}'`);
    sql(`insert into public.radars (id, client_id, nombre) values ('${RADAR_VACIO}', '00000000-0000-4000-8000-00000000c00a', 'Radar vacío (prueba)')`);
    try {
      for (const [correo, admin] of [["admin@trafiker.test", true], ["cliente-a@trafiker.test", false]] as const) {
        const { c, p } = await nueva(b);
        await entrar(p, correo);
        await c.addCookies([{ name: "trafiker-radar", value: RADAR_VACIO, url: BASE }]);
        await abrirHoy(p);
        const t = await textoHoy(p);
        revisar(/Ninguna nota de hoy coincide con este radar/.test(t), `${admin ? "admin" : "cliente A"}: un radar sin coincidencias dice «Ninguna nota de hoy coincide con este radar»`);
        revisar(/Revisa sus palabras clave, actores y temas/.test(t) === admin, `${admin ? "admin: con" : "cliente A: sin"} la sugerencia de revisar palabras clave, actores y temas`);
        revisar((await hechosClave(p)).length === 0, `${admin ? "admin" : "cliente A"}: y no muestra notas de otros radares`);
        await c.close();
      }
    } finally {
      sql(`delete from public.radars where id = '${RADAR_VACIO}'`);
      sql(`delete from public.audit_log where registro_id = '${RADAR_VACIO}'`);
    }

    /* El cliente A: su selector, su paleta y sus atajos */
    {
      const { c, p } = await nueva(b);
      await entrar(p, "cliente-a@trafiker.test");
      await p.getByRole("button", { name: "Radar" }).click();
      const lista = await p.locator("[data-radix-popper-content-wrapper]").innerText();
      revisar(/Radar de ejemplo · Bogotá/.test(lista) && !/Antioquia/.test(lista), "cliente A: el selector muestra solo los radares del cliente A");
      await p.keyboard.press("Escape");
      const paleta = await itemsPaleta(p);
      revisar(!paleta.includes("verificación") && !paleta.includes("matriz"), "cliente A: la paleta no ofrece Verificación ni Matriz");
      revisar((await atajo(p, "v")) === "/hoy", "cliente A: G y luego V no cambia la pantalla");
      await c.close();
    }
  }

  await b.close();
  console.log(fallas ? `\n${fallas} escenario(s) fallaron` : "\nTodos los escenarios pasan");
  process.exit(fallas ? 1 : 0);
}

main();
