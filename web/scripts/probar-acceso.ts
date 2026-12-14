/**
 * Escenarios de acceso de la spec `cuentas-y-permisos`, con las cuentas de
 * prueba de supabase/seed.sql: entrar, contraseña equivocada, sin sesión,
 * cliente en /calibrar, salir y «Atrás», modo del cliente y de la administradora.
 *
 * Uso (base local arrancada con `supabase start`):
 *   DATA_SOURCE=supabase npm run dev        # en una terminal
 *   npm run probar:acceso                   # en otra
 * Otra dirección: BASE=http://localhost:3002 npm run probar:acceso
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:3000";
const seed = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../supabase/seed.sql"), "utf8");
const clave = (correo: string) => seed.match(new RegExp(`${correo.replace(/\./g, "\\.")}\\s+(\\S+)`))![1];
/** Textos que solo existen en los datos del seed: si llegan sin sesión, hay fuga. */
const DEL_SEED = /Andrea|Concejo de Bogotá|Radar de ejemplo/;

let fallas = 0;
const revisar = (cond: boolean, que: string) => {
  console.log(`${cond ? "✓" : "✗"} ${que}`);
  if (!cond) fallas++;
};
const ruta = (p: Page) => new URL(p.url()).pathname;

async function nueva(b: Browser) {
  const c = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  return { c, p: await c.newPage() };
}
async function entrar(p: Page, correo: string, pw: string) {
  await p.goto(`${BASE}/login`);
  await p.fill('input[name="correo"]', correo);
  await p.fill('input[name="clave"]', pw);
  await p.click('button[type="submit"]');
}
async function modoAdminEnNavegador(p: Page) {
  await p.evaluate(() => localStorage.setItem("trafiker-vista-v1", JSON.stringify({ modo: "admin" })));
  await p.reload();
  await p.waitForLoadState("networkidle");
}

async function main() {
  const b = await chromium.launch();

  /* Entrar por dirección sin sesión */
  {
    const { c, p } = await nueva(b);
    const respuestas: string[] = [];
    /* El código JavaScript de la app se excluye: trae los mocks de ejemplo, no datos de la base. */
    p.on("response", async (r) => {
      if (r.url().includes("/_next/static/")) return;
      respuestas.push(await r.text().catch(() => ""));
    });
    await p.goto(`${BASE}/hoy`);
    await p.waitForLoadState("networkidle");
    revisar(ruta(p) === "/login", "sin sesión, /hoy lleva a /login");
    revisar(!DEL_SEED.test(respuestas.join("\n")), "y no recibe notas, radares ni nombres de clientes");
    await c.close();
  }

  /* Contraseña equivocada o correo que no existe: el mismo mensaje */
  for (const [correo, pw, que] of [
    ["admin@trafiker.test", "equivocada-123", "contraseña equivocada"],
    ["nadie@trafiker.test", "lo-que-sea-123", "correo que no existe"],
  ]) {
    const { c, p } = await nueva(b);
    await entrar(p, correo, pw);
    await p.getByText("Correo o contraseña incorrectos").waitFor({ timeout: 15000 });
    revisar(ruta(p) === "/login", `${que}: sigue en /login con «Correo o contraseña incorrectos»`);
    await c.close();
  }

  /* Cliente A */
  {
    const { c, p } = await nueva(b);
    await entrar(p, "cliente-a@trafiker.test", clave("cliente-a@trafiker.test"));
    await p.waitForURL(`${BASE}/hoy`, { timeout: 20000 });
    await p.waitForLoadState("networkidle");
    const texto = await p.locator("body").innerText();
    revisar(/aquí está tu radar/.test(texto), "entrada correcta: el cliente A ve Hoy con su radar");
    revisar(!/Ver como usuario|Volver a administrador|Vista de usuario/.test(texto), "el cliente no ve el botón de modo ni la franja de administrador");
    await modoAdminEnNavegador(p);
    revisar(!/Calibrar criterio|Configurar vista/.test(await p.locator("body").innerText()), "aunque su navegador diga «modo admin», no ve el menú de administración");

    const r = await p.goto(`${BASE}/calibrar`);
    await p.waitForLoadState("networkidle");
    revisar(r!.status() === 403, `el cliente escribe /calibrar: responde 403 (respondió ${r!.status()})`);
    revisar(/Esta pantalla es solo para administradores/.test(await p.locator("main").innerText()), "y ve «Esta pantalla es solo para administradores»");
    revisar(!/aplaza otra vez el cupo|Marcas/i.test(await r!.text()), "sin recibir notas, marcas ni cifras de calibración");

    await p.goto(`${BASE}/hoy`);
    await p.waitForLoadState("networkidle");
    await p.getByRole("button", { name: "Salir" }).click();
    await p.waitForURL(`${BASE}/login`, { timeout: 15000 });
    revisar(true, "«Salir» lleva a /login");
    await p.goBack();
    await p.waitForLoadState("networkidle");
    revisar(ruta(p) === "/login" && !/aquí está tu radar/.test(await p.locator("body").innerText()), `con «Atrás» no vuelve a ver la pantalla con datos (está en ${ruta(p)})`);
    await c.close();
  }

  /* Administradora */
  {
    const { c, p } = await nueva(b);
    await entrar(p, "admin@trafiker.test", clave("admin@trafiker.test"));
    await p.waitForURL(`${BASE}/hoy`, { timeout: 20000 });
    await p.waitForLoadState("networkidle");
    await modoAdminEnNavegador(p);
    revisar(/Calibrar criterio/.test(await p.locator("body").innerText()), "la administradora ve el menú de administración");
    const r = await p.goto(`${BASE}/calibrar`);
    revisar(r!.status() === 200, "y puede abrir /calibrar");
    await p.goto(`${BASE}/hoy`);
    await p.waitForLoadState("networkidle");
    await p.getByRole("button", { name: /Ver como usuario/ }).first().click();
    await p.getByText("Volver a administrador").waitFor({ timeout: 10000 });
    revisar(true, "«Ver como usuario» muestra la vista del cliente y deja volver al modo administrador");
    await c.close();
  }

  await b.close();
  console.log(fallas ? `\n${fallas} escenario(s) fallaron` : "\nTodos los escenarios pasan");
  process.exit(fallas ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
