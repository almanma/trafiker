import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LARGO_EXTRACTO } from "./comun";
import { ColaGdelt, notasDeGdelt, urlGdelt, type Reloj } from "./gdelt";
import { notasDeGoogleNews, quitarMedio, urlGoogleNews } from "./googleNews";
import { crearLector } from "./index";
import { notasDeRss } from "./rss";

const ejemplo = (archivo: string) => readFileSync(join(__dirname, "ejemplos", archivo), "utf8");

describe("Lector RSS", () => {
  const notas = notasDeRss(ejemplo("rss.xml"));

  it("limpia el HTML y las entidades del titular y del extracto", () => {
    expect(notas[0].titular).toBe("Nota de prueba & «comillas»");
    expect(notas[0].extracto).toMatch(/^Primer párrafo con HTML\. Párrafo de prueba número 1/);
    expect(notas[0].extracto).not.toMatch(/<|&nbsp;/);
  });

  it("recorta el extracto a 500 caracteres", () => {
    expect(notas[0].extracto!.length).toBeLessThanOrEqual(LARGO_EXTRACTO);
    expect(notas[0].extracto!.endsWith("…")).toBe(true);
    expect(notas[1].extracto).toBe("Extracto corto.");
  });

  it("descarta las notas sin enlace, sin titular o sin fecha", () => {
    expect(notas.map((n) => n.url)).toEqual([
      "https://medio.example/politica/nota-uno?utm_source=rss&utm_medium=feed",
      "https://medio.example/politica/nota-dos",
    ]);
  });

  it("lee la fecha con su zona horaria", () => {
    expect(notas[0].publicado.toISOString()).toBe("2026-12-16T13:30:00.000Z");
    expect(notas[1].publicado.toISOString()).toBe("2026-12-16T15:00:00.000Z");
  });

  it("también lee feeds Atom", () => {
    expect(notasDeRss(ejemplo("atom.xml"))).toEqual([
      { url: "https://medio.example/atom/nota", titular: "Nota Atom de prueba", extracto: "Resumen Atom.", publicado: new Date("2026-12-16T14:15:00Z") },
    ]);
  });

  it("un archivo que no es un feed es un error", () => {
    expect(() => notasDeRss("<html><body>hola</body></html>")).toThrow(/ni Atom/);
  });
});

describe("Lector de Google News", () => {
  const notas = notasDeGoogleNews(ejemplo("google-news.xml"), "Semana");

  it("quita « - Semana» del titular", () => {
    expect(notas.map((n) => n.titular)).toEqual(["Titular de la nota", "Otro titular - con guion en el medio"]);
  });

  it("guarda el enlace de Google News, que lleva a la nota del medio", () => {
    expect(notas[0].url).toBe("https://news.google.com/rss/articles/CBMiPRUEBA1?oc=5");
  });

  it("sin extracto cuando la descripción solo repite el titular", () => {
    expect(notas.every((n) => n.extracto === null)).toBe(true);
  });

  it("solo quita el nombre del medio, no otro texto después de un guion", () => {
    expect(quitarMedio("Debate - Concejo", "Semana")).toBe("Debate - Concejo");
    expect(quitarMedio("Debate - El Colombiano", "El colombiano")).toBe("Debate");
  });

  it("busca en español de Colombia", () => {
    expect(urlGoogleNews("site:semana.com when:1d")).toBe(
      "https://news.google.com/rss/search?q=site%3Asemana.com%20when%3A1d&hl=es-419&gl=CO&ceid=CO:es-419",
    );
  });
});

describe("Lector de GDELT", () => {
  it("lee las notas, sin extracto, y descarta las que no traen enlace", () => {
    const notas = notasDeGdelt(ejemplo("gdelt.json"));
    expect(notas.map((n) => [n.titular, n.publicado.toISOString(), n.extracto])).toEqual([
      ["Nota GDELT de prueba", "2026-12-16T15:30:00.000Z", null],
      ["Otra nota GDELT de prueba", "2026-12-16T12:00:00.000Z", null],
    ]);
  });

  it("una respuesta que no es JSON es un error con el texto de GDELT", () => {
    expect(() => notasDeGdelt("Please limit requests to one every 5 seconds")).toThrow(/limit requests/);
  });

  it("consulta solo las últimas 24 horas", () => {
    expect(urlGdelt("domain:elheraldo.co sourcecountry:CO")).toContain("timespan=1d");
  });
});

/** Un reloj de prueba: `dormir` adelanta el tiempo sin esperar de verdad. */
function relojDePrueba(): Reloj & { esperas: number[] } {
  let ahora = 1_000_000;
  const esperas: number[] = [];
  return {
    esperas,
    ahora: () => ahora,
    dormir: async (ms) => {
      esperas.push(ms);
      ahora += ms;
    },
  };
}

describe("Cola de GDELT", () => {
  it("espera 5 s entre una petición y la siguiente", async () => {
    const reloj = relojDePrueba();
    const cola = new ColaGdelt(reloj);
    const inicios: number[] = [];
    const finales: number[] = [];
    const tarea = async () => {
      inicios.push(reloj.ahora());
      await reloj.dormir(1_200); // la petición tarda 1,2 s
      finales.push(reloj.ahora());
    };
    await Promise.all([cola.ejecutar(tarea), cola.ejecutar(tarea), cola.ejecutar(tarea)]);
    expect(inicios[1] - finales[0]).toBeGreaterThanOrEqual(5_000);
    expect(inicios[2] - finales[1]).toBeGreaterThanOrEqual(5_000);
  });

  it("una petición que falla también cuenta para la espera, y la cola sigue", async () => {
    const reloj = relojDePrueba();
    const cola = new ColaGdelt(reloj);
    await expect(cola.ejecutar(async () => { throw new Error("caída"); })).rejects.toThrow("caída");
    const antes = reloj.ahora();
    let inicio = 0;
    await cola.ejecutar(async () => { inicio = reloj.ahora(); });
    expect(inicio - antes).toBeGreaterThanOrEqual(5_000);
  });

  it("dos medios de GDELT se leen con al menos 5 s entre petición y petición", async () => {
    const reloj = relojDePrueba();
    const pedidos: number[] = [];
    const lector = crearLector({
      colaGdelt: new ColaGdelt(reloj),
      descargar: async () => {
        pedidos.push(reloj.ahora());
        return ejemplo("gdelt.json");
      },
    });
    const medio = (slug: string) => ({ id: slug, slug, nombre: slug, fuente_tipo: "gdelt" as const, feed: `domain:${slug}` });
    await Promise.all([lector.leer(medio("el-heraldo")), lector.leer(medio("el-pais-cali"))]);
    expect(pedidos[1] - pedidos[0]).toBeGreaterThanOrEqual(5_000);
  });
});

describe("Cada fuente se lee según su tipo", () => {
  it("RSS desde su feed, Google News desde su búsqueda y GDELT desde su consulta", async () => {
    const pedidas: string[] = [];
    const lector = crearLector({
      colaGdelt: new ColaGdelt(relojDePrueba()),
      descargar: async (url) => {
        pedidas.push(url);
        return url.includes("gdelt") ? ejemplo("gdelt.json") : url.includes("news.google") ? ejemplo("google-news.xml") : ejemplo("rss.xml");
      },
    });
    await lector.leer({ id: "1", slug: "a", nombre: "A", fuente_tipo: "rss", feed: "https://medio.example/rss" });
    await lector.leer({ id: "2", slug: "semana", nombre: "Semana", fuente_tipo: "google_news", feed: "site:semana.com when:1d" });
    await lector.leer({ id: "3", slug: "c", nombre: "C", fuente_tipo: "gdelt", feed: "domain:medio.example" });
    expect(pedidas[0]).toBe("https://medio.example/rss");
    expect(pedidas[1]).toMatch(/^https:\/\/news\.google\.com\/rss\/search\?q=site%3Asemana\.com/);
    expect(pedidas[2]).toMatch(/^https:\/\/api\.gdeltproject\.org\/api\/v2\/doc\/doc\?query=domain%3Amedio\.example/);
  });
});
