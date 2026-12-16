import type { Descargar, NotaLeida } from "./tipos";

export const LARGO_EXTRACTO = 500;
const TIEMPO_LIMITE_MS = 20_000;
/** Nombre genérico del cliente: no lleva datos de la usuaria ni del proyecto. */
const AGENTE = "Mozilla/5.0 (compatible; lector-rss/1.0)";

const ENTIDADES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", Uuml: "Ü",
  laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", ndash: "–", mdash: "—", hellip: "…", iexcl: "¡", iquest: "¿",
};

function decodificar(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (todo, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : todo;
    }
    return ENTIDADES[e] ?? todo;
  });
}

/** Quita etiquetas HTML y entidades, y junta los espacios. */
export function limpiarTexto(valor: unknown): string {
  if (valor == null) return "";
  const texto = typeof valor === "object" ? String((valor as Record<string, unknown>)["#text"] ?? "") : String(valor);
  return decodificar(
    texto
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|tr|td|blockquote|figure|figcaption)\b[^>]*>/gi, " ")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** Recorta el extracto a 500 caracteres, en un espacio y con «…» al final. */
export function recortarExtracto(texto: string): string | null {
  if (!texto) return null;
  if (texto.length <= LARGO_EXTRACTO) return texto;
  const corte = texto.slice(0, LARGO_EXTRACTO - 1);
  const espacio = corte.lastIndexOf(" ");
  return (espacio > LARGO_EXTRACTO * 0.6 ? corte.slice(0, espacio) : corte).trimEnd() + "…";
}

/**
 * Deja solo las notas que se pueden guardar: con enlace web, titular y fecha.
 * Una nota sin fecha se descarta en vez de inventarle una.
 */
export function notasValidas(notas: Array<Partial<NotaLeida>>): NotaLeida[] {
  const vistas = new Set<string>();
  const salida: NotaLeida[] = [];
  for (const n of notas) {
    const url = n.url?.trim();
    const titular = n.titular?.trim();
    if (!url || !/^https?:\/\/[^/]+/i.test(url) || !titular) continue;
    if (!(n.publicado instanceof Date) || Number.isNaN(n.publicado.getTime())) continue;
    if (vistas.has(url)) continue;
    vistas.add(url);
    salida.push({ url, titular, extracto: n.extracto ?? null, publicado: n.publicado });
  }
  return salida;
}

/** Descarga con tiempo límite de 20 s. Un estado distinto de 2xx es un error. */
export const descargarDeInternet: Descargar = async (url) => {
  const respuesta = await fetch(url, {
    headers: { "User-Agent": AGENTE, Accept: "application/rss+xml, application/xml, application/json, text/xml;q=0.9, */*;q=0.8" },
    signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
    redirect: "follow",
  });
  if (!respuesta.ok) throw new Error(`respondió ${respuesta.status} ${respuesta.statusText}`.trim());
  return respuesta.text();
};
