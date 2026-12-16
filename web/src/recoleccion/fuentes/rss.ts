import { XMLParser } from "fast-xml-parser";
import { limpiarTexto, notasValidas, recortarExtracto } from "./comun";
import type { NotaLeida } from "./tipos";

const lector = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  cdataPropName: false,
  processEntities: true,
  htmlEntities: true,
  trimValues: true,
});

/** Un nodo del XML leído: sus hijos y atributos tienen nombres y valores que no se conocen de antemano. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- el XML de un feed no tiene forma fija; cada campo se revisa al leerlo
type Nodo = Record<string, any>;

const lista = <T>(v: T | T[] | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

/** El enlace de un `<item>` RSS o de un `<entry>` Atom. */
function enlace(valor: unknown): string | undefined {
  for (const l of lista(valor as unknown)) {
    if (typeof l === "string") return l;
    if (l && typeof l === "object") {
      const o = l as Record<string, string>;
      if ((o["@_rel"] ?? "alternate") === "alternate" && o["@_href"]) return o["@_href"];
      if (o["#text"]) return o["#text"];
    }
  }
  return undefined;
}

export interface ItemRss {
  titular: string;
  url?: string;
  descripcion: string;
  fuente?: string;
  publicado?: Date;
}

/** Lee un feed RSS 2.0 o Atom y devuelve sus notas, sin limpiar todavía. */
export function leerItems(xml: string): ItemRss[] {
  const doc = lector.parse(xml) as Nodo;
  if (doc.rss?.channel) {
    return lista(doc.rss.channel.item).map((i: Nodo) => ({
      titular: limpiarTexto(i.title),
      url: enlace(i.link) ?? (i.guid?.["@_isPermaLink"] !== "false" ? limpiarTexto(i.guid) || undefined : undefined),
      descripcion: limpiarTexto(i.description ?? i["content:encoded"]),
      fuente: i.source ? limpiarTexto(i.source) : undefined,
      publicado: i.pubDate ? new Date(String(i.pubDate)) : i["dc:date"] ? new Date(String(i["dc:date"])) : undefined,
    }));
  }
  if (doc.feed) {
    return lista(doc.feed.entry).map((e: Nodo) => ({
      titular: limpiarTexto(e.title),
      url: enlace(e.link),
      descripcion: limpiarTexto(e.summary ?? e.content),
      publicado: e.published || e.updated ? new Date(String(e.published ?? e.updated)) : undefined,
    }));
  }
  throw new Error("el feed no es RSS ni Atom");
}

/** Notas de un feed RSS o Atom de un medio. */
export function notasDeRss(xml: string): NotaLeida[] {
  return notasValidas(
    leerItems(xml).map((i) => ({ url: i.url, titular: i.titular, extracto: recortarExtracto(i.descripcion), publicado: i.publicado })),
  );
}
