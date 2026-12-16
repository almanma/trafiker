/**
 * Escenarios de pantalla de las specs `criterio-seleccion`, `vista-radar` y
 * `cuentas-y-permisos` que no cubren `probar:acceso` ni `probar:hoy`:
 * «Entró por…» en cada modo, enlace a la fuente, paleta y atajos sin lo
 * apagado, «Configurar vista» con lo privado, cambiar de radar, radar sin
 * coincidencias y selector de radares del cliente. Y los de `guardar-radares`:
 * borrador con «Guardar cambios» y «Descartar», aviso antes de salir, conflicto
 * entre dos administradoras, archivar y restaurar, logo, asistente con cliente,
 * Hoy después de guardar y Calibrar guardado. Y los de `pantallas-en-la-base`:
 * la Matriz sigue al radar, «Ver como usuario» igual al cliente, ficha ajena y
 * Semana después de guardar (lo apagado que no viaja lo revisa `probar:pantallas`).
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
import { sugerir } from "@/dominio/calibracion";
import { radarEjemplo } from "@/mocks/radar";
import { notasSemana } from "@/mocks/semana";

const BASE = process.env.BASE ?? "http://localhost:3000";
const FUENTE = process.env.FUENTE === "supabase" ? "supabase" : "mocks";
const seed = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../supabase/seed.sql"), "utf8");
const clave = (correo: string) => seed.match(new RegExp(`${correo.replace(/\./g, "\\.")}\\s+(\\S+)`))![1];

const RADAR_A = "00000000-0000-4000-8000-00000000d00a";
const RADAR_B = "00000000-0000-4000-8000-00000000d00b";
const RADAR_VACIO = "00000000-0000-4000-8000-00000000d0ff";
const ADMIN = "00000000-0000-4000-8000-0000000ad001";
const ADMIN_2 = "00000000-0000-4000-8000-0000000ad002";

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
/** Titulares que ofrece la paleta en «Noticias de hoy». */
async function notasPaleta(p: Page) {
  await p.keyboard.press("Control+k");
  await p.waitForSelector("[cmdk-item]");
  const grupo = p.locator("[cmdk-group]").filter({ has: p.locator("[cmdk-group-heading]", { hasText: "Noticias de hoy" }) });
  /* Con la base, las notas llegan un instante después de abrir la paleta. */
  await grupo.locator("[cmdk-item]").first().waitFor({ timeout: 15000 }).catch(() => {});
  const titulares = await grupo.locator("[cmdk-item]").allInnerTexts();
  await p.keyboard.press("Escape");
  return titulares.map((t) => t.trim());
}
/** Hechos de la Matriz (pestaña «Matriz»): el titular de cada fila. */
async function filasMatriz(p: Page) {
  await p.goto(`${BASE}/matriz`);
  await p.waitForLoadState("networkidle");
  await p.getByRole("tab", { name: /^Matriz/ }).click();
  const grid = p.locator('[aria-label^="Cobertura por hecho"]');
  await grid.waitFor({ timeout: 15000 });
  return (await grid.locator("button.line-clamp-2").allInnerTexts()).map((t) => t.trim());
}
/** Total de notas de la semana actual en la pestaña Semana de Tendencias. */
async function totalSemana(p: Page) {
  await p.goto(`${BASE}/tendencias`);
  await p.waitForLoadState("networkidle");
  await p.getByRole("tab", { name: /^Semana/ }).click();
  await p.locator("#titulo-semana").waitFor({ timeout: 15000 });
  const totales = await p.locator('table[aria-labelledby="titulo-semana"] tbody tr td:last-child span.font-semibold.tabular').allInnerTexts();
  return totales.reduce((s, t) => s + Number(t), 0);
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
    /* «En tus medios»: solo nombra medios que sigue el radar de Bogotá (El Tiempo, La Silla Vacía y Noticias Uno, por YouTube). */
    const mios = [...t.matchAll(/En tus medios: ([^\n]+)/g)].flatMap((m) => m[1].split(", "));
    const delRadar = new Set(["El Tiempo", "La Silla Vacía", "Noticias Uno"]);
    revisar(mios.length > 0 && mios.every((m) => delRadar.has(m)), `${quien} admin: Hoy marca «En tus medios» solo con medios del radar (${[...new Set(mios)].join(", ")})`);
    /* Abrir la fuente: la tarjeta abre el detalle, y sus enlaces van a las notas originales. */
    await p.locator("#seccion-hechos h3").first().click();
    await p.getByRole("dialog").waitFor();
    /* Con la base, el panel muestra su esqueleto hasta que llega la nota. */
    await p.getByRole("dialog").locator('a[target="_blank"]').first().waitFor({ timeout: 20000 });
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
    /* La paleta busca en las notas del radar activo (Bogotá): no ofrece las de Cali. */
    const enPaleta = await notasPaleta(p);
    revisar(enPaleta.some((t) => t.startsWith("El Concejo de Bogotá aplaza")), `${quien} admin: la paleta ofrece las notas del radar de Bogotá (${enPaleta.length})`);
    revisar(!enPaleta.some((t) => /Cali/.test(t)), `${quien} admin: la paleta del radar de Bogotá no ofrece notas de Cali`);
    /* La Matriz sigue al radar activo (Bogotá): sus hechos, ninguno de Cali. */
    const matriz = await filasMatriz(p);
    revisar(matriz.some((t) => t.startsWith("El Concejo de Bogotá aplaza")) && !matriz.some((t) => /Cali/.test(t)), `${quien} admin: la Matriz del radar de Bogotá muestra sus hechos y ninguno de Cali (${matriz.length})`);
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

/* ───────── pantallas-en-la-base (solo con la base: cuentas y radares del servidor) ───────── */

const titularesDelDia = (radar: string) => sql(`select s.titular from public.radar_story_matches m join public.stories s on s.id = m.story_id where m.radar_id = '${radar}' and s.fecha = '2026-11-24'`).sort();

async function escenariosPantallas(b: Browser) {
  /* Cambiar de radar cambia la Matriz */
  {
    const { c, p } = await nueva(b, "admin");
    await entrar(p, "admin@trafiker.test");
    await c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
    const bogota = await filasMatriz(p);
    await p.getByRole("button", { name: "Radar", exact: true }).click();
    await p.locator("[data-radix-popper-content-wrapper]").getByText("Radar de ejemplo · Antioquia").click();
    await p.waitForLoadState("networkidle");
    const antioquia = await filasMatriz(p);
    revisar(JSON.stringify([...bogota].sort()) === JSON.stringify(titularesDelDia(RADAR_A)), `supabase: la Matriz de Bogotá trae justo los hechos que entraron a ese radar (${bogota.length})`);
    revisar(JSON.stringify([...antioquia].sort()) === JSON.stringify(titularesDelDia(RADAR_B)), `supabase: al cambiar a Antioquia, la Matriz trae los hechos de ese radar (${antioquia.length})`);
    await c.close();
  }

  /* «Ver como usuario» es lo que ve el cliente: con la Matriz prendida un momento en el radar de Bogotá */
  const inicio = sql("select now()")[0];
  try {
    sql(`update public.radar_sections set visible = true where radar_id = '${RADAR_A}' and element_id = '/matriz'`);
    const comoUsuario = await nueva(b, "usuario");
    await entrar(comoUsuario.p, "admin@trafiker.test");
    await comoUsuario.c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
    const vistaAdmin = await filasMatriz(comoUsuario.p);
    await comoUsuario.c.close();
    const cliente = await nueva(b);
    await entrar(cliente.p, "cliente-a@trafiker.test");
    const vistaCliente = await filasMatriz(cliente.p);
    await cliente.c.close();
    revisar(vistaCliente.length > 0 && JSON.stringify(vistaAdmin) === JSON.stringify(vistaCliente), `supabase: «Ver como usuario» en la Matriz de Bogotá muestra lo mismo que la cuenta del cliente A (${vistaCliente.length} hechos)`);
  } finally {
    sql(`update public.radar_sections set visible = false where radar_id = '${RADAR_A}' and element_id = '/matriz'`);
    sql(`delete from public.audit_log where tabla = 'radar_sections' and created_at >= '${inicio}'`);
  }

  /* Ficha de una nota ajena: el cliente B, por su dirección, una nota que solo entró al radar de Bogotá */
  {
    const { c, p } = await nueva(b);
    await entrar(p, "cliente-b@trafiker.test");
    const recibido: string[] = [];
    p.on("response", async (r) => recibido.push(await r.text().catch(() => "")));
    await p.goto(`${BASE}/noticia/cupo-endeudamiento-bogota`);
    await p.waitForLoadState("networkidle");
    const titular = "aplaza otra vez el cupo de endeudamiento";
    revisar(/Esta página no está en el radar/.test(await textoHoy(p)), "supabase: el cliente B abre una nota del radar de Bogotá y ve el aviso de que no existe");
    revisar(!recibido.some((t) => t.includes(titular)), "supabase: y su navegador no recibe ningún dato de esa nota");
    await c.close();
  }
}

/* ───────── escrituras-en-la-base: Calibrar ───────── */

/** La primera nota de «Entraron» en Calibrar: su titular. */
async function abrirCalibrar(p: Page) {
  await p.goto(`${BASE}/calibrar`);
  await p.waitForLoadState("networkidle");
  await p.locator('ul[aria-label="Notas que entraron"] > li').first().waitFor({ timeout: 15000 });
}
const primeraNota = (p: Page) => p.locator('ul[aria-label="Notas que entraron"] > li').first();

async function escenariosCalibrar(b: Browser) {
  const inicio = sql("select now()")[0];
  const conRadarA = async (correo: string) => {
    const x = await nueva(b, "admin");
    await entrar(x.p, correo);
    await x.c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
    return x;
  };
  try {
    /* La responsable marca; la otra administradora ve la marca y solo mira */
    const majo = await conRadarA("admin@trafiker.test");
    await abrirCalibrar(majo.p);
    const titular = (await primeraNota(majo.p).locator("p.text-cuerpo").innerText()).trim();
    await primeraNota(majo.p).getByRole("button", { name: "Importa", exact: true }).click();
    await primeraNota(majo.p).getByText(/^Marcó Administradora de prueba/).waitFor({ timeout: 15000 });
    revisar(sql(`select count(*) from public.calibration_marks where radar_id = '${RADAR_A}' and valor = 'importa' and marked_by = '${ADMIN}'`)[0] === "1", "supabase: la responsable marca «Importa» y la marca queda en la base, a su nombre");

    const otra = await conRadarA("admin-2@trafiker.test");
    await abrirCalibrar(otra.p);
    const texto = await principal(otra.p).innerText();
    revisar(texto.includes("Calibra este radar: Administradora de prueba."), "supabase: la otra administradora ve «Calibra este radar: Administradora de prueba.»");
    const suya = otra.p.locator('ul[aria-label="Notas que entraron"] > li', { hasText: titular }).first();
    revisar((await suya.innerText()).includes("Marcada «Importa»") && (await suya.innerText()).includes("Marcó Administradora de prueba"), "supabase: y ve la nota marcada «Importa», con quién la marcó");
    revisar((await otra.p.getByRole("group", { name: /¿Importa/ }).count()) === 0 && (await otra.p.getByRole("button", { name: "Aplicar" }).count()) === 0, "supabase: sin botones para marcar ni «Aplicar»");

    /* Cambia la responsable en «Configurar vista»: las marcas se quedan */
    await abrirAdmin(majo.p);
    await majo.p.getByLabel("Responsable de calibrar").selectOption({ label: "Administradora 2 de prueba" });
    await guardarCambios(majo.p);
    revisar(sql(`select responsable_id from public.radar_calibration where radar_id = '${RADAR_A}'`)[0] === ADMIN_2, "supabase: elegir otra responsable en «Configurar vista» y guardar la deja en la base");
    await abrirCalibrar(otra.p);
    const ahora = await principal(otra.p).innerText();
    const heredada = otra.p.locator('ul[aria-label="Notas que entraron"] > li', { hasText: titular }).first();
    revisar(!ahora.includes("Calibra este radar:") && (await otra.p.getByRole("group", { name: /¿Importa/ }).count()) > 0, "supabase: la nueva responsable ya puede marcar");
    revisar((await heredada.innerText()).includes("Marcó Administradora de prueba"), "supabase: y ve la marca de la responsable anterior, con su nombre");
    await heredada.getByRole("button", { name: "No importa", exact: true }).click();
    await heredada.getByText(/^Marcó Administradora 2 de prueba/).waitFor({ timeout: 15000 });
    revisar(sql(`select valor || '|' || marked_by from public.calibration_marks where radar_id = '${RADAR_A}'`).join() === `no|${ADMIN_2}`, "supabase: cambiar una marca heredada la deja a nombre de la nueva responsable, sin duplicarla");
    await majo.c.close();
    await otra.c.close();

    /* Un cliente no recibe nada de la calibración */
    const { c, p } = await nueva(b);
    await entrar(p, "cliente-a@trafiker.test");
    const recibido: string[] = [];
    p.on("response", async (r) => recibido.push(await r.text().catch(() => "")));
    await p.goto(`${BASE}/calibrar`);
    await p.waitForLoadState("networkidle");
    const fuera = sql(`select s.titular from public.stories s where not exists (select 1 from public.radar_story_matches m where m.story_id = s.id and m.radar_id = '${RADAR_A}') limit 1`)[0];
    revisar(!recibido.some((t) => t.includes(fuera) || t.includes("Marcó ") || t.includes("responsable_id")), "supabase: el cliente A entra a Calibrar y su navegador no recibe notas, marcas ni responsable");
    await c.close();
  } finally {
    sql(`delete from public.calibration_marks where radar_id in ('${RADAR_A}', '${RADAR_B}')`);
    sql(`update public.radar_calibration set responsable_id = '${ADMIN}' where radar_id in ('${RADAR_A}', '${RADAR_B}')`);
    sql(`delete from public.audit_log where created_at >= '${inicio}'`);
  }
}

/* ───────── escrituras-en-la-base: Ideas ───────── */

async function abrirIdeas(p: Page) {
  await p.goto(`${BASE}/ideas`);
  await p.waitForLoadState("networkidle");
  await principal(p).locator("h1").first().waitFor({ timeout: 15000 });
}
/** Las tarjetas del tablero: «título. formato. En columna.». */
const tarjetasIdeas = (p: Page) => principal(p).locator('[role="listitem"][aria-describedby="instrucciones-kanban"]').evaluateAll((l) => l.map((e) => e.getAttribute("aria-label") ?? ""));
const columnaDe = async (p: Page, titulo: string) => (await tarjetasIdeas(p)).find((t) => t.startsWith(`${titulo}.`))?.match(/En ([^.]+)\.$/)?.[1] ?? null;
/** Espera a que la base diga lo esperado (las escrituras van después de cambiar la pantalla). */
async function esperarBase(q: string, valor: string) {
  for (let i = 0; i < 30 && sql(q)[0] !== valor; i++) await new Promise((r) => setTimeout(r, 300));
  return sql(q)[0] === valor;
}
const IDEA_METRO = "Las cuentas del metro, en 20 segundos";

async function escenariosIdeas(b: Browser) {
  const inicio = sql("select now()")[0];
  const columnas = sql(`select id || '|' || columna from public.content_ideas where radar_id = '${RADAR_A}'`);
  const clienteA = sql("select id from auth.users where email = 'cliente-a@trafiker.test'")[0];
  const conRadar = async (correo: string, radar: string) => {
    const x = await nueva(b, "admin");
    await entrar(x.p, correo);
    await x.c.addCookies([{ name: "trafiker-radar", value: radar, url: BASE }]);
    return x;
  };
  try {
    /* Mover una idea queda guardado para todo el equipo */
    const majo = await conRadar("admin@trafiker.test", RADAR_A);
    await abrirIdeas(majo.p);
    await principal(majo.p).locator(`[role="listitem"][aria-label^="${IDEA_METRO}."]`).focus();
    await majo.p.keyboard.press("ArrowRight");
    revisar(await esperarBase(`select columna from public.content_ideas where radar_id = '${RADAR_A}' and titulo = '${IDEA_METRO}'`, "produccion"), "supabase: la administradora mueve una idea a «En producción» con el teclado y queda en la base");
    const otra = await conRadar("admin-2@trafiker.test", RADAR_A);
    await abrirIdeas(otra.p);
    revisar((await columnaDe(otra.p, IDEA_METRO)) === "En producción", "supabase: otra persona del equipo abre Ideas y la ve en «En producción»");
    await majo.c.close();
    await otra.c.close();

    /* El cliente A crea una idea con la función prendida */
    {
      const { c, p } = await nueva(b);
      await entrar(p, "cliente-a@trafiker.test");
      await p.goto(`${BASE}/noticia/cupo-endeudamiento-bogota`);
      await p.waitForLoadState("networkidle");
      const titular = sql("select titular from public.stories where slug = 'cupo-endeudamiento-bogota'")[0];
      await principal(p).getByRole("button", { name: "Convertir en idea" }).click();
      await p.getByText("Idea creada en Sugerida").first().waitFor({ timeout: 15000 });
      revisar(sql(`select count(*) from public.content_ideas where radar_id = '${RADAR_A}' and created_by = '${clienteA}' and titulo = '${titular.replace(/'/g, "''")}' and dato_url like 'http%'`)[0] === "1", "supabase: el cliente A convierte una noticia en idea, con su titular y el enlace de su dato");
      await abrirIdeas(p);
      const primera = (await tarjetasIdeas(p))[0] ?? "";
      revisar(primera.startsWith(`${titular}.`) && primera.endsWith("En Sugerida."), "supabase: y la ve primera en «Sugerida»");

      /* La tecla E en Hoy también crea una idea */
      const delCliente = `select count(*) from public.content_ideas where created_by = '${clienteA}'`;
      await abrirHoy(p);
      await p.keyboard.press("j");
      await p.keyboard.press("e");
      revisar(await esperarBase(delCliente, "2"), "supabase: en Hoy, la tecla E sobre una noticia también crea una idea");

      /* Con la función apagada, no hay botón ni tecla E, y no se crea nada */
      sql(`update public.radar_sections set visible = false where radar_id = '${RADAR_A}' and element_id = 'ideas:convertir'`);
      await p.goto(`${BASE}/noticia/cupo-endeudamiento-bogota`);
      await p.waitForLoadState("networkidle");
      revisar((await principal(p).getByRole("button", { name: "Convertir en idea" }).count()) === 0, "supabase: con «Convertir en idea» apagada, el cliente no ve el botón");
      await abrirHoy(p);
      await p.keyboard.press("j");
      await p.keyboard.press("e");
      await p.waitForTimeout(1500);
      revisar(sql(delCliente)[0] === "2", "supabase: y la tecla E no crea ninguna idea");

      /* Una noticia que no entró a su radar: aviso y sin botón */
      sql(`update public.radar_sections set visible = true where radar_id = '${RADAR_A}' and element_id = 'ideas:convertir'`);
      await p.goto(`${BASE}/noticia/peajes-antioquia`);
      await p.waitForLoadState("networkidle");
      revisar(/Esta página no está en el radar/.test(await textoHoy(p)) && (await principal(p).getByRole("button", { name: "Convertir en idea" }).count()) === 0, "supabase: una noticia de otro radar no se puede convertir en idea");
      await c.close();
    }

    /* Las ideas no se cruzan entre radares */
    {
      const titulosA = sql(`select titulo from public.content_ideas where radar_id = '${RADAR_A}'`);
      const majo = await conRadar("admin@trafiker.test", RADAR_B);
      await abrirIdeas(majo.p);
      const enB = await tarjetasIdeas(majo.p);
      revisar(!enB.some((t) => titulosA.some((x) => t.startsWith(`${x}.`))), `supabase: en el radar de Antioquia, Ideas no muestra ninguna idea del de Bogotá (${enB.length} ideas)`);
      await majo.c.close();
      const { c, p } = await nueva(b);
      await entrar(p, "cliente-b@trafiker.test");
      const recibido: string[] = [];
      p.on("response", async (r) => recibido.push(await r.text().catch(() => "")));
      await p.goto(`${BASE}/ideas`);
      await p.waitForLoadState("networkidle");
      revisar(/Esta sección no está habilitada para este radar/.test(await textoHoy(p)) && !recibido.some((t) => titulosA.some((x) => t.includes(x))), "supabase: el cliente B, con Ideas apagada, ve el aviso y no recibe ninguna idea");
      await c.close();
    }
  } finally {
    for (const f of columnas) {
      const [id, col] = f.split("|");
      sql(`update public.content_ideas set columna = '${col}' where id = '${id}'`);
    }
    sql(`delete from public.content_ideas where created_at >= '${inicio}'`);
    sql(`update public.radar_sections set visible = true where radar_id = '${RADAR_A}' and element_id = 'ideas:convertir'`);
    sql(`delete from public.audit_log where created_at >= '${inicio}'`);
  }
}

/** Con mocks: las ideas de ejemplo son del radar de Bogotá; convertir y mover quedan en la memoria de la página. */
async function escenariosIdeasMocks(b: Browser) {
  const { c, p } = await nueva(b, "admin");
  await p.goto(`${BASE}/noticia/cupo-endeudamiento-bogota`);
  await p.waitForLoadState("networkidle");
  await principal(p).getByRole("button", { name: "Convertir en idea" }).click();
  await p.getByText("Idea creada en Sugerida").first().waitFor({ timeout: 15000 });
  await p.getByRole("link", { name: "Ideas", exact: true }).first().click();
  await p.waitForURL(/\/ideas/);
  await principal(p).locator('[role="listitem"][aria-describedby="instrucciones-kanban"]').first().waitFor();
  const tarjetas = await tarjetasIdeas(p);
  const titular = (await import("../src/mocks/noticias")).noticiaPorId["cupo-endeudamiento-bogota"].titular;
  revisar(tarjetas.length === 7 && tarjetas[0].startsWith(`${titular}.`), `mocks: «Convertir en idea» suma la idea primera en «Sugerida» (${tarjetas.length} ideas)`);
  await principal(p).locator(`[role="listitem"][aria-label^="${IDEA_METRO}."]`).focus();
  await p.keyboard.press("ArrowRight");
  revisar((await columnaDe(p, IDEA_METRO)) === "En producción", "mocks: mover una idea con el teclado la cambia de columna");
  await c.close();
}

/* ───────── escrituras-en-la-base: Medios ───────── */

const VANGUARDIA = "Vanguardia (prueba)";
async function abrirMedios(p: Page) {
  await p.goto(`${BASE}/fuentes`);
  await p.waitForLoadState("networkidle");
  await principal(p).locator("table tbody tr").first().waitFor({ timeout: 15000 });
}
const filaMedio = (p: Page, nombre: string) => principal(p).locator("table tbody tr", { hasText: nombre }).first();
async function agregarMedioEnPantalla(p: Page, nombre: string, feed: string) {
  await principal(p).getByRole("button", { name: "Agregar medio" }).click();
  const d = p.getByRole("dialog");
  await d.getByLabel("Nombre del medio").fill(nombre);
  await d.getByLabel("URL del feed o consulta").fill(feed);
  await d.getByLabel("Región").fill("Santander");
  await d.getByRole("button", { name: "Agregar medio" }).click();
}
/** Recorre el asistente hasta el paso «Medios» (¿Cómo te informas?). */
async function asistenteHastaMedios(p: Page) {
  await p.goto(`${BASE}/configurar`);
  await p.waitForLoadState("networkidle");
  const siguiente = () => p.getByRole("button", { name: "Siguiente" }).click();
  await p.locator("#nombre-radar").fill("Radar medios (prueba)");
  await p.locator("#protagonista").fill("Protagonista de prueba");
  await siguiente();
  await siguiente();
  await p.getByRole("button", { name: "Político o candidato" }).click();
  await siguiente(); // → «Medios», el cuarto paso
  await p.getByText("¿Cómo te informas?").waitFor();
}

async function escenariosMedios(b: Browser) {
  const inicio = sql("select now()")[0];
  const lineas = sql("select id || '|' || linea || '|' || linea_es_ejemplo || '|' || coalesce(linea_validada_por::text, '') || '|' || coalesce(linea_validada_at::text, '') from public.media");
  const { c, p } = await nueva(b, "admin");
  try {
    await entrar(p, "admin@trafiker.test");
    await abrirMedios(p);
    /* Agregar un medio: sigue ahí al recargar y entra «a validar» */
    await agregarMedioEnPantalla(p, VANGUARDIA, "https://prueba.trafiker.local/vanguardia.xml");
    await p.getByText("Medio agregado").first().waitFor({ timeout: 15000 });
    revisar(sql(`select linea from public.media where nombre = '${VANGUARDIA}'`)[0] === "a_validar", "supabase: la administradora agrega «Vanguardia (prueba)» y entra al catálogo con línea «a validar»");
    await abrirMedios(p);
    revisar((await filaMedio(p, VANGUARDIA).count()) === 1 && (await filaMedio(p, VANGUARDIA).innerText()).includes("prueba.trafiker.local/vanguardia.xml"), "supabase: y sigue en la lista al recargar Medios");

    /* Un medio repetido se rechaza y el diálogo sigue abierto */
    const total = sql("select count(*) from public.media")[0];
    const feedElTiempo = sql("select feed from public.media where slug = 'el-tiempo'")[0];
    await agregarMedioEnPantalla(p, "Otro medio (prueba)", feedElTiempo);
    await p.getByText("Ya hay un medio con ese nombre o ese feed").first().waitFor({ timeout: 15000 });
    revisar(sql("select count(*) from public.media")[0] === total && (await p.getByRole("dialog").count()) === 1, "supabase: un medio con el feed de El Tiempo muestra «Ya hay un medio con ese nombre o ese feed» y el catálogo queda igual");
    await p.keyboard.press("Escape");

    /* Validar una línea de ejemplo */
    const [slugEj, nombreEj, lineaEj] = sql("select slug || '|' || nombre || '|' || linea from public.media where linea_es_ejemplo order by nombre limit 1")[0].split("|");
    const otra = lineaEj === "centro" ? "derecha" : "centro";
    await abrirMedios(p);
    revisar((await filaMedio(p, nombreEj).innerText()).includes("ejemplo"), `supabase: la línea de ${nombreEj} se muestra «de ejemplo» antes de validarla`);
    await filaMedio(p, nombreEj).getByLabel(`Línea editorial de ${nombreEj}`).selectOption(otra);
    revisar(await esperarBase(`select linea || '|' || linea_es_ejemplo || '|' || linea_validada_por from public.media where slug = '${slugEj}'`, `${otra}|false|${ADMIN}`), `supabase: validar la línea de ${nombreEj} la guarda a nombre de la administradora y deja de ser de ejemplo`);
    await abrirMedios(p);
    const fila = await filaMedio(p, nombreEj).innerText();
    revisar(fila.includes("Validó Administradora de prueba") && !/\bejemplo\b/.test(fila), "supabase: al recargar muestra «Validó Administradora de prueba» y ya no dice «ejemplo»");

    /* El medio nuevo se puede elegir en el asistente */
    await asistenteHastaMedios(p);
    revisar((await p.getByRole("group", { name: `Formatos de ${VANGUARDIA}` }).count()) === 1, "supabase: «Vanguardia (prueba)» aparece en el paso «Medios» del asistente");
    await c.close();

    /* El cliente no ve los controles para cambiar el catálogo */
    sql(`update public.radar_sections set visible = true where radar_id = '${RADAR_A}' and element_id = '/fuentes'`);
    const x = await nueva(b);
    await entrar(x.p, "cliente-a@trafiker.test");
    await abrirMedios(x.p);
    revisar((await principal(x.p).getByRole("button", { name: "Agregar medio" }).count()) === 0 && (await principal(x.p).locator("select").count()) === 0, "supabase: el cliente A, con Medios prendida, ve la lista sin «Agregar medio» ni selectores de línea");
    await x.c.close();
  } finally {
    sql(`update public.radar_sections set visible = false where radar_id = '${RADAR_A}' and element_id = '/fuentes'`);
    sql(`delete from public.media where created_at >= '${inicio}'`);
    for (const f of lineas) {
      const [id, linea, ej, por, at] = f.split("|");
      sql(`update public.media set linea = '${linea}', linea_es_ejemplo = ${ej}, linea_validada_por = ${por ? `'${por}'` : "null"}, linea_validada_at = ${at ? `'${at}'` : "null"} where id = '${id}'`);
    }
    sql(`delete from public.audit_log where created_at >= '${inicio}'`);
  }
}

/** Con mocks: agregar y validar quedan en esta sesión; «Ver como usuario» no ve los controles. */
async function escenariosMediosMocks(b: Browser) {
  const { c, p } = await nueva(b, "admin");
  await abrirMedios(p);
  await agregarMedioEnPantalla(p, VANGUARDIA, "https://prueba.trafiker.local/vanguardia.xml");
  await p.getByText("Medio agregado").first().waitFor({ timeout: 15000 });
  revisar((await filaMedio(p, VANGUARDIA).innerText()).includes("A validar"), "mocks: agregar un medio lo suma a la lista con su línea «a validar»");
  await c.close();
  const u = await nueva(b, "usuario");
  await u.p.goto(`${BASE}/fuentes`);
  await u.p.waitForLoadState("networkidle");
  revisar((await principal(u.p).getByRole("button", { name: "Agregar medio" }).count()) === 0 && (await principal(u.p).locator("select").count()) === 0, "mocks: «Ver como usuario» no muestra «Agregar medio» ni los selectores de línea");
  await u.c.close();
}

/* ───────── guardar-radares ───────── */

const CLIENTE_A = "00000000-0000-4000-8000-00000000c00a";
/** Un PNG de 1 × 1 píxel. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const estado = (p: Page) => p.getByRole("region", { name: "Guardar cambios" }).getByRole("status").innerText();
const tituloConfig = (p: Page) => p.locator("#titulo-config").innerText();
async function abrirAdmin(p: Page) {
  await p.goto(`${BASE}/admin`);
  await p.waitForLoadState("networkidle");
  await p.locator("#titulo-config").waitFor();
}
async function guardarCambios(p: Page) {
  await p.getByRole("button", { name: "Guardar cambios" }).click();
  await p.getByRole("region", { name: "Guardar cambios" }).getByText("Todo guardado").waitFor({ timeout: 20_000 }).catch(() => {});
  await p.waitForLoadState("networkidle");
}
async function agregarClave(p: Page, clave: string) {
  await p.getByLabel("Palabras clave").fill(clave);
  await p.getByLabel("Palabras clave").press("Enter");
}
/** Lo guardado del radar con mocks: el `localStorage` del navegador. */
async function radarLocal(p: Page, id: string) {
  return p.evaluate((id) => {
    const g = JSON.parse(localStorage.getItem("trafiker-radares-v2") ?? "null");
    return (g?.radares ?? []).find((r: { id: string }) => r.id === id) ?? null;
  }, id);
}
/** Marca «importa» todas las notas de la semana: así Calibrar sugiere agregar un actor. */
const marcasTodas = (radarId: string) => ({ [radarId]: Object.fromEntries(notasSemana.map((n) => [n.id, { marca: "importa" as const, por: "prueba", fecha: "" }])) });

async function escenariosGuardar(b: Browser, base: boolean) {
  const quien = base ? "supabase" : "mocks";
  const admin = async () => {
    const x = await nueva(b, "admin");
    if (base) await entrar(x.p, "admin@trafiker.test");
    return x;
  };
  const radarPrincipal = base ? RADAR_A : radarEjemplo.id;
  const matrizGuardada = async (p: Page) =>
    base ? sql(`select visible from public.radar_sections where radar_id = '${RADAR_A}' and element_id = '/matriz'`)[0] === "t" : !((await radarLocal(p, radarPrincipal))?.vista?.apagadas ?? ["/matriz"]).includes("/matriz");
  const clavesGuardadas = async (p: Page) => (base ? sql(`select palabra from public.radar_keywords where radar_id = '${RADAR_A}'`) : ((await radarLocal(p, radarPrincipal))?.claves ?? []));

  /* Cambios sin guardar, aviso antes de salir y «Descartar» */
  {
    const { c, p } = await admin();
    if (base) await c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
    await abrirAdmin(p);
    const matriz = p.getByRole("switch", { name: "Matriz", exact: true });
    const antes = await matriz.getAttribute("aria-checked");
    await matriz.click();
    revisar((await estado(p)) === "Cambios sin guardar", `${quien}: apagar o prender «Matriz» deja «Cambios sin guardar»`);
    revisar(!(await matrizGuardada(p)), `${quien}: y la vista de usuario guardada sigue con «Matriz» apagada`);
    let pregunta = "";
    p.once("dialog", (d) => ((pregunta = d.message()), d.dismiss()));
    await p.getByRole("link", { name: "Hoy" }).first().click();
    await p.waitForTimeout(800);
    revisar(/cambios sin guardar/i.test(pregunta) && ruta(p) === "/admin" && (await estado(p)) === "Cambios sin guardar", `${quien}: al ir a Hoy pregunta antes de salir, y si dice que no sigue con sus cambios`);
    if (base) {
      pregunta = "";
      p.once("dialog", (d) => ((pregunta = d.message()), d.dismiss()));
      await p.getByRole("button", { name: "Radar", exact: true }).click();
      await p.locator("[data-radix-popper-content-wrapper]").getByText("Radar de ejemplo · Antioquia", { exact: true }).click();
      await p.waitForTimeout(800);
      revisar(/cambios sin guardar/i.test(pregunta) && /Bogotá/.test(await tituloConfig(p)) && (await estado(p)) === "Cambios sin guardar", "supabase: al elegir otro radar pregunta, y si dice que no sigue en el mismo radar con sus cambios");
      await p.keyboard.press("Escape");
    }
    await p.getByRole("button", { name: "Descartar" }).click();
    revisar((await estado(p)) === "Todo guardado" && (await matriz.getAttribute("aria-checked")) === antes, `${quien}: «Descartar» vuelve al radar como estaba guardado`);
    await c.close();
  }

  /* «Guardar cambios»: queda guardado, y otra administradora lo ve */
  {
    const { c, p } = await admin();
    if (base) await c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
    await abrirAdmin(p);
    await agregarClave(p, "metro");
    await guardarCambios(p);
    revisar((await clavesGuardadas(p)).includes("metro"), `${quien}: «Guardar cambios» guarda la palabra clave «metro» con las que ya tenía`);
    await p.reload();
    await p.waitForLoadState("networkidle");
    revisar(await p.getByRole("button", { name: "Quitar metro" }).isVisible(), `${quien}: después de recargar, «metro» sigue en el radar`);
    if (base) {
      const otra = await admin();
      await otra.c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
      await abrirAdmin(otra.p);
      revisar(await otra.p.getByRole("button", { name: "Quitar metro" }).isVisible(), "supabase: otra sesión de administradora ve «metro» en el mismo radar");
      await otra.c.close();
    }
    await p.getByRole("button", { name: "Quitar metro" }).click();
    await guardarCambios(p);
    revisar(!(await clavesGuardadas(p)).includes("metro"), `${quien}: y quitarla y guardar la quita`);
    await c.close();
  }

  /* Calibrar: aplicar una sugerencia guarda en el acto; Deshacer también */
  {
    const { c, p } = await admin();
    if (base) await c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
    /* Con la base, las marcas son de la base (a nombre de la responsable); con mocks, del navegador. */
    if (base) sql(`insert into public.calibration_marks (radar_id, story_id, valor, marked_by) select '${RADAR_A}', s.id, 'importa', '${ADMIN}' from public.stories s on conflict do nothing`);
    else await c.addInitScript((m) => localStorage.setItem("trafiker-calibracion-v1", JSON.stringify(m)), marcasTodas(radarPrincipal));
    const radarCal = base ? null : radarEjemplo;
    const sugerida = radarCal ? sugerir(notasSemana, radarCal, marcasTodas(radarPrincipal)[radarPrincipal]).find((x) => x.tipo === "agregarActor") : null;
    const actor = sugerida && "actor" in sugerida ? sugerida.actor : "Gobernación de Antioquia";
    await p.goto(`${BASE}/calibrar`);
    await p.waitForLoadState("networkidle");
    const tarjeta = p.locator("li", { hasText: `Agregar a ${actor}` }).first();
    const hay = await tarjeta.count();
    revisar(hay > 0, `${quien}: Calibrar sugiere agregar a ${actor}`);
    if (hay) {
      await tarjeta.getByRole("button", { name: "Aplicar" }).click();
      await p.getByRole("button", { name: "Deshacer" }).waitFor({ timeout: 20_000 });
      const actores = async () => (base ? sql(`select nombre from public.radar_actors where radar_id = '${RADAR_A}'`) : ((await radarLocal(p, radarPrincipal))?.actores ?? []));
      revisar((await actores()).includes(actor), `${quien}: aplicar la sugerencia guarda a ${actor} en el radar sin otro botón`);
      const otra = await (async () => {
        if (!base) return { c, p: await c.newPage() };
        return admin();
      })();
      if (base) await otra.c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
      await abrirAdmin(otra.p);
      revisar((await principal(otra.p).innerText()).includes(actor), `${quien}: al abrir de nuevo «Configurar vista», ${actor} aparece en el radar`);
      if (base) await otra.c.close();
      else await otra.p.close();
      await p.getByRole("button", { name: "Deshacer" }).click();
      await p.getByRole("button", { name: "Deshacer" }).waitFor({ state: "detached", timeout: 20_000 });
      await p.waitForTimeout(500);
      revisar(!(await actores()).includes(actor), `${quien}: «Deshacer» lo quita y queda guardado`);
    }
    await c.close();
    if (base) sql(`delete from public.calibration_marks where radar_id = '${RADAR_A}'`);
  }

  /* Archivar y restaurar, con sus marcas */
  if (!base) {
    const { c, p } = await admin();
    await abrirAdmin(p);
    const copia = { ...radarEjemploGuardable(), id: "r-prueba-archivo", nombre: "Radar de prueba (archivo)" };
    await p.evaluate((r) => {
      const g = JSON.parse(localStorage.getItem("trafiker-radares-v2") ?? "null") ?? { radares: [], activo: r.id };
      localStorage.setItem("trafiker-radares-v2", JSON.stringify({ radares: [...g.radares, r], activo: r.id }));
      localStorage.setItem("trafiker-calibracion-v1", JSON.stringify({ [r.id]: { "nota-1": { marca: "importa", por: "prueba", fecha: "" } } }));
    }, copia);
    await abrirAdmin(p);
    await p.getByRole("button", { name: `Archivar ${copia.nombre}` }).click();
    await p.waitForTimeout(500);
    const archivados = p.locator("ul[aria-labelledby='titulo-archivados']");
    revisar((await archivados.innerText()).includes(copia.nombre), "mocks: el radar archivado sale en «Radares archivados»");
    revisar(!/Radar de prueba \(archivo\)/.test(await tituloConfig(p)), "mocks: archivar el radar activo pasa a otro radar");
    await p.getByRole("button", { name: "Radar", exact: true }).click();
    revisar(!(await p.locator("[data-radix-popper-content-wrapper]").innerText()).includes(copia.nombre), "mocks: y ya no sale en el selector");
    await p.keyboard.press("Escape");
    await archivados.getByRole("button", { name: "Restaurar" }).click();
    await p.waitForTimeout(500);
    const marcas = await p.evaluate(() => localStorage.getItem("trafiker-calibracion-v1") ?? "");
    revisar((await p.locator("#radares").innerText()).includes(copia.nombre) && marcas.includes("r-prueba-archivo"), "mocks: «Restaurar» lo devuelve, con sus marcas");
    await c.close();
  } else {
    const nota = sql("select id from public.stories order by slug limit 1")[0];
    sql(`insert into public.calibration_marks (radar_id, story_id, valor, marked_by) values ('${RADAR_B}', '${nota}', 'importa', (select id from auth.users where email = 'admin@trafiker.test'))`);
    const marcasB = () => sql(`select count(*) from public.calibration_marks where radar_id = '${RADAR_B}'`)[0];
    const conMarcas = marcasB();
    try {
      const { c, p } = await admin();
      await c.addCookies([{ name: "trafiker-radar", value: RADAR_B, url: BASE }]);
      await abrirAdmin(p);
      await p.getByRole("button", { name: "Archivar Radar de ejemplo · Antioquia" }).click();
      await p.locator("ul[aria-labelledby='titulo-archivados']").getByText("Radar de ejemplo · Antioquia").waitFor({ timeout: 20_000 });
      revisar(true, "supabase: el radar de Antioquia archivado sale en «Radares archivados»");
      await p.waitForTimeout(1000);
      revisar(/Bogotá/.test(await tituloConfig(p)), "supabase: archivar el radar activo pasa al otro radar de la agencia");
      revisar(sql(`select archived_at is not null from public.radars where id = '${RADAR_B}'`)[0] === "t" && marcasB() === conMarcas, "supabase: queda archivado en la base, con sus marcas");
      const cb = await nueva(b);
      await entrar(cb.p, "cliente-b@trafiker.test");
      revisar(!(await textoHoy(cb.p)).includes("Antioquia") || (await hechosClave(cb.p)).length === 0, "supabase: el cliente B ya no ve el radar archivado");
      await cb.c.close();
      await p.locator("ul[aria-labelledby='titulo-archivados']").getByRole("button", { name: "Restaurar" }).click();
      await p.locator("#radares").getByText("Radar de ejemplo · Antioquia").waitFor({ timeout: 20_000 });
      revisar(sql(`select archived_at is null from public.radars where id = '${RADAR_B}'`)[0] === "t" && marcasB() === conMarcas, "supabase: «Restaurar» lo devuelve con las mismas marcas");
      const cb2 = await nueva(b);
      await entrar(cb2.p, "cliente-b@trafiker.test");
      await cb2.p.getByRole("button", { name: "Radar", exact: true }).click();
      revisar((await cb2.p.locator("[data-radix-popper-content-wrapper]").innerText()).includes("Antioquia"), "supabase: y el cliente B lo vuelve a ver");
      await cb2.c.close();
      await c.close();
    } finally {
      sql(`update public.radars set archived_at = null where id = '${RADAR_B}'`);
      sql(`delete from public.calibration_marks where radar_id = '${RADAR_B}' and story_id = '${nota}'`);
    }
  }

  if (!base) {
    /* Con mocks, el asistente no pide cliente y guarda en el navegador. */
    const { c, p } = await admin();
    await crearConAsistente(p, { nombre: "Radar asistente (mocks)" });
    revisar(!(await p.getByText("Cliente de la agencia").count()), "mocks: el asistente no pide el cliente de la agencia");
    await terminarAsistente(p);
    const activo = (await p.evaluate(() => JSON.parse(localStorage.getItem("trafiker-radares-v2")!).activo)) as string;
    const nuevo = await radarLocal(p, activo);
    revisar(nuevo?.nombre === "Radar asistente (mocks)" && ["Justicia", "Deportes", "Investigación"].every((t) => nuevo.temas.includes(t)), "mocks: el radar nuevo queda activo y con temas de cualquier grupo (Justicia, Deportes, Investigación)");
    revisar(nuevo?.vista?.apagadas?.includes("ideas:convertir") && !nuevo.vista.apagadas.includes("/ideas"), "mocks: el radar nuevo viene con Ideas prendida y «Convertir en idea» apagada");
    const ejemplo = await radarLocal(p, "ejemplo");
    revisar(Array.isArray(ejemplo?.vista?.apagadas) && !ejemplo.vista.apagadas.includes("ideas:convertir"), "mocks: el radar de ejemplo de Bogotá sigue con «Convertir en idea» prendida");
    await c.close();
    return;
  }

  /* Conflicto: dos administradoras editan el mismo radar */
  {
    const a1 = await admin();
    const a2 = await admin();
    for (const x of [a1, a2]) {
      await x.c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
      await abrirAdmin(x.p);
    }
    const postura = sql(`select postura from public.radar_strategy where radar_id = '${RADAR_A}'`)[0];
    await agregarClave(a1.p, "metro");
    await guardarCambios(a1.p);
    await a2.p.getByLabel("Postura").fill("Postura de la segunda administradora.");
    await a2.p.getByRole("button", { name: "Guardar cambios" }).click();
    await a2.p.getByText("Otra persona guardó este radar mientras lo editabas").waitFor({ timeout: 20_000 }).catch(() => {});
    revisar(await a2.p.getByText("Otra persona guardó este radar mientras lo editabas").isVisible(), "supabase: la segunda ve «Otra persona guardó este radar mientras lo editabas»");
    revisar(sql(`select postura from public.radar_strategy where radar_id = '${RADAR_A}'`)[0] === postura && sql(`select palabra from public.radar_keywords where radar_id = '${RADAR_A}'`).includes("metro"), "supabase: su postura no se guarda y «metro» sigue en el radar");
    revisar((await estado(a2.p)) === "Cambios sin guardar", "supabase: y sus cambios siguen en pantalla");
    await a2.p.getByRole("button", { name: "Cargar la versión guardada" }).click();
    await a2.p.getByRole("button", { name: "Quitar metro" }).waitFor({ timeout: 20_000 });
    revisar((await estado(a2.p)) === "Todo guardado", "supabase: «Cargar la versión guardada» muestra el radar con «metro»");
    await a2.p.getByRole("button", { name: "Quitar metro" }).click();
    await guardarCambios(a2.p);
    revisar(!sql(`select palabra from public.radar_keywords where radar_id = '${RADAR_A}'`).includes("metro"), "supabase: y desde ahí puede seguir editando y guardar");
    await a1.c.close();
    await a2.c.close();
  }

  /* Hoy refleja el cambio: una palabra clave nueva en el radar de Antioquia */
  {
    const { c, p } = await admin();
    await c.addCookies([{ name: "trafiker-radar", value: RADAR_B, url: BASE }]);
    await abrirHoy(p);
    const antes = await hechosClave(p);
    const semanaAntes = await totalSemana(p);
    await abrirAdmin(p);
    await agregarClave(p, "Concejo de Bogotá");
    await guardarCambios(p);
    await abrirHoy(p);
    const despues = await hechosClave(p);
    revisar(despues.length > antes.length, `supabase: después de guardar, Hoy de Antioquia trae las notas del Concejo de Bogotá (${antes.length} → ${despues.length})`);
    const semanaDespues = await totalSemana(p);
    revisar(semanaDespues > semanaAntes, `supabase: y la pestaña Semana también cuenta las notas nuevas (${semanaAntes} → ${semanaDespues})`);
    await abrirAdmin(p);
    await p.getByRole("button", { name: "Quitar Concejo de Bogotá" }).click();
    await guardarCambios(p);
    revisar((await totalSemana(p)) === semanaAntes, `supabase: al quitarla, Semana vuelve a ${semanaAntes}`);
    revisar(sql(`select count(*) from public.radar_story_matches where radar_id = '${RADAR_B}'`)[0] === "6", "supabase: y quitarla devuelve el radar a sus 6 notas");
    await c.close();
  }

  /* El logo: lo ve el cliente A; el B no */
  {
    const { c, p } = await admin();
    await c.addCookies([{ name: "trafiker-radar", value: RADAR_A, url: BASE }]);
    await abrirAdmin(p);
    await p.locator('input[type="file"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
    await guardarCambios(p);
    revisar(sql(`select logo_path from public.radars where id = '${RADAR_A}'`)[0] === `${RADAR_A}/logo.png`, "supabase: el logo se guarda en la carpeta privada del radar");
    const logos = async (correo: string) => {
      const x = await nueva(b);
      await entrar(x.p, correo);
      const srcs = await x.p.locator("img").evaluateAll((is) => is.map((i) => (i as HTMLImageElement).src));
      const cargo = await x.p.locator('img[src*="/sign/logos/"]').evaluateAll((is) => is.some((i) => (i as HTMLImageElement).naturalWidth > 0));
      await x.c.close();
      return { suyos: srcs.filter((u) => u.includes(`/sign/logos/${RADAR_A}`)), cargo };
    };
    const a = await logos("cliente-a@trafiker.test");
    revisar(a.suyos.length > 0 && a.cargo, "supabase: el cliente A ve el logo de su radar");
    revisar((await logos("cliente-b@trafiker.test")).suyos.length === 0, "supabase: el cliente B no recibe el logo del radar de A");
    await p.getByRole("button", { name: "Quitar logo" }).click();
    await guardarCambios(p);
    revisar(sql(`select logo_path is null from public.radars where id = '${RADAR_A}'`)[0] === "t" && sql(`select count(*) from storage.objects where bucket_id = 'logos'`)[0] === "0", "supabase: «Quitar logo» y guardar lo borra");
    await c.close();
  }

  /* El asistente: un cliente que ya existe y uno nuevo */
  const NUEVO = "Campaña Caldas (prueba)";
  try {
    const { c, p } = await admin();
    await crearConAsistente(p, { nombre: "Radar asistente A (prueba)" });
    revisar(await p.getByRole("button", { name: "Siguiente" }).isDisabled(), "supabase: sin elegir cliente no se puede seguir");
    revisar(await p.getByText("Elige el cliente del radar o crea uno nuevo.").isVisible(), "supabase: y el asistente pide elegir o crear el cliente");
    await p.getByLabel("Cliente de la agencia").selectOption({ label: "Andrea (ejemplo)" });
    await terminarAsistente(p);
    const idA = sql(`select id from public.radars where nombre = 'Radar asistente A (prueba)' and client_id = '${CLIENTE_A}'`)[0];
    revisar(!!idA, "supabase: el radar nuevo queda guardado para el cliente «Andrea (ejemplo)»");
    revisar(
      ["Justicia", "Deportes", "Investigación"].every((t) => sql(`select t.nombre from public.radar_topics rt join public.topics t on t.id = rt.topic_id where rt.radar_id = '${idA}'`).includes(t)),
      "supabase: con temas de cualquier grupo (Justicia, Deportes, Investigación)",
    );
    revisar(
      sql(`select element_id || '=' || visible from public.radar_sections where radar_id = '${idA}' and element_id in ('/ideas', 'ideas:convertir') order by element_id`).join() === "/ideas=true,ideas:convertir=false" &&
        sql(`select visible from public.radar_sections where radar_id = '${RADAR_A}' and element_id = 'ideas:convertir'`)[0] === "t",
      "supabase: el radar nuevo viene con Ideas prendida y «Convertir en idea» apagada; el de Bogotá la sigue teniendo prendida",
    );
    for (const [correo, ve] of [["cliente-a@trafiker.test", true], ["cliente-b@trafiker.test", false]] as const) {
      const x = await nueva(b);
      await entrar(x.p, correo);
      await x.p.getByRole("button", { name: "Radar", exact: true }).click();
      const lista = await x.p.locator("[data-radix-popper-content-wrapper]").innerText();
      revisar(lista.includes("Radar asistente A (prueba)") === ve, `supabase: ${ve ? "el cliente A ve" : "el cliente B no ve"} el radar nuevo en su selector`);
      await x.c.close();
    }
    const otra = await admin();
    await otra.p.getByRole("button", { name: "Radar", exact: true }).click();
    revisar((await otra.p.locator("[data-radix-popper-content-wrapper]").innerText()).includes("Radar asistente A (prueba)"), "supabase: otra sesión de administradora ve el radar nuevo");
    await otra.c.close();

    await crearConAsistente(p, { nombre: "Radar asistente nuevo (prueba)" });
    await p.getByLabel("Cliente de la agencia").selectOption({ label: "Cliente nuevo…" });
    await p.getByLabel("Nombre del cliente nuevo").fill(NUEVO);
    await terminarAsistente(p);
    revisar(
      sql(`select count(*) from public.radars r join public.clients cl on cl.id = r.client_id where cl.nombre = '${NUEVO}' and r.nombre = 'Radar asistente nuevo (prueba)'`)[0] === "1" &&
        sql(`select count(*) from public.memberships m join public.clients cl on cl.id = m.client_id where cl.nombre = '${NUEVO}'`)[0] === "0",
      `supabase: «Cliente nuevo» crea «${NUEVO}» con ese radar, todavía sin cuentas`,
    );
    await c.close();
  } finally {
    sql("delete from public.radars where nombre like 'Radar asistente % (prueba)'");
    sql(`delete from public.clients where nombre = '${NUEVO}'`);
  }
}

/** Una copia del radar de ejemplo que sí se puede archivar (sin la marca de ejemplo). */
function radarEjemploGuardable() {
  return { ...radarEjemplo, ejemplo: undefined };
}

/** Recorre el asistente hasta «Acceso y vista», con temas de varios grupos. */
async function crearConAsistente(p: Page, { nombre }: { nombre: string }) {
  await p.goto(`${BASE}/configurar`);
  await p.waitForLoadState("networkidle");
  const siguiente = () => p.getByRole("button", { name: "Siguiente" }).click();
  await p.locator("#nombre-radar").fill(nombre);
  await p.locator("#protagonista").fill("Protagonista de prueba");
  await siguiente(); // 1 → 1.1
  await siguiente(); // 1.1 → 1.2
  await p.getByRole("button", { name: "Político o candidato" }).click();
  await siguiente(); // → 2
  await siguiente(); // → 2.1
  const agregar = p.getByRole("button", { name: /^Agregar / });
  for (let i = 0; i < 5; i++) await agregar.first().click();
  await siguiente(); // → 3
  for (const t of ["Justicia", "Deportes", "Investigación"]) await p.getByRole("button", { name: t, exact: true }).click();
  await siguiente(); // → 4
  await siguiente(); // → 5 Acceso y vista
  await p.getByText("¿Qué verá el cliente?").waitFor();
}
async function terminarAsistente(p: Page) {
  await p.getByRole("button", { name: "Siguiente" }).click(); // → 6 Recepción
  await p.getByLabel("Correo para el brief").fill("prueba@example.com");
  await p.getByRole("button", { name: "Guardar y terminar" }).click();
  await p.waitForURL(/\/admin/, { timeout: 30_000 });
  await p.waitForLoadState("networkidle");
}

async function main() {
  const b = await chromium.launch();
  console.log(`Fuente: ${FUENTE} · ${BASE}\n`);

  if (FUENTE === "mocks") {
    await escenariosComunes(b, async () => {}, "mocks");
    await escenariosIdeasMocks(b);
    await escenariosMediosMocks(b);
    await escenariosGuardar(b, false);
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
      await p.getByRole("button", { name: "Radar", exact: true }).click();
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
      await p.getByRole("button", { name: "Radar", exact: true }).click();
      const lista = await p.locator("[data-radix-popper-content-wrapper]").innerText();
      revisar(/Radar de ejemplo · Bogotá/.test(lista) && !/Antioquia/.test(lista), "cliente A: el selector muestra solo los radares del cliente A");
      await p.keyboard.press("Escape");
      const paleta = await itemsPaleta(p);
      revisar(!paleta.includes("verificación") && !paleta.includes("matriz"), "cliente A: la paleta no ofrece Verificación ni Matriz");
      /* La paleta ofrece lo mismo que ve en Hoy: «Otros hechos» está apagado y esas notas no llegan. */
      await abrirHoy(p);
      const enHoy = (await hechosClave(p)).map((t) => t.trim()).sort();
      const enPaleta = (await notasPaleta(p)).sort();
      revisar(enHoy.length > 0 && JSON.stringify(enPaleta) === JSON.stringify(enHoy), `cliente A: la paleta ofrece las mismas ${enHoy.length} notas que ve en Hoy (ofrece ${enPaleta.length})`);
      revisar((await atajo(p, "v")) === "/hoy", "cliente A: G y luego V no cambia la pantalla");
      await c.close();
    }

    await escenariosPantallas(b);
    await escenariosCalibrar(b);
    await escenariosIdeas(b);
    await escenariosMedios(b);

    const inicio = sql("select now()")[0];
    try {
      await escenariosGuardar(b, true);
    } finally {
      /* La base queda como estaba: mismas notas en cada radar y sin el registro de estas pruebas. */
      revisar(sql(`select count(*) from public.radar_story_matches where radar_id = '${RADAR_A}'`)[0] === "31" && sql(`select count(*) from public.radar_story_matches where radar_id = '${RADAR_B}'`)[0] === "6", "supabase: al final, los radares tienen sus mismas notas (31 y 6)");
      sql(`delete from public.audit_log where created_at >= '${inicio}'`);
    }
  }

  await b.close();
  console.log(fallas ? `\n${fallas} escenario(s) fallaron` : "\nTodos los escenarios pasan");
  process.exit(fallas ? 1 : 0);
}

main();
