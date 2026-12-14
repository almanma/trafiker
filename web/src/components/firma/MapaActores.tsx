"use client";

import { ChevronDown, Newspaper } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/shell/Estado";
import { cn } from "@/lib/cn";
import type { Noticia } from "@/mocks/tipos";

/**
 * Mapa de actores del radar activo, estilo «explosión neuronal».
 * - Núcleo: el PROTAGONISTA del radar (punto fijo).
 * - Ramas: sus ACTORES CLAVE (paso 2.1 de la configuración), una por color.
 * - Cada rama se abre en los TEMAS donde aparece el actor y termina en sus
 *   HECHOS y en los actores que aparecen con él.
 * - Arcos entre ramas: dos actores clave se relacionan si los cubren los mismos
 *   medios o comparten tema (no hace falta un hecho en común).
 * Todo sale de las noticias; nada se inventa. Un actor sin menciones hoy queda
 * con su rama punteada, unida al núcleo: ningún nodo queda suelto.
 *
 * El mapa va limpio (sin rótulos); la ficha, la convención de colores y los
 * hechos van en el panel de la derecha. Paleta retrofuturista (naranja, rojo
 * naranja, petróleo, mostaza) sobre azul marino en modo oscuro y sobre crema en
 * modo claro. Liviano: filamentos en UN path por color.
 * RECOMENDACIÓN: con datos reales, debe salir de la base común del radar general.
 */

/* Paletas retrofuturistas, validadas con validate_palette.js (CVD, contraste,
   luminosidad): la oscura sobre #0b1e2e y la clara sobre #efebe1.
   eco = ecosistema (actores de las noticias que no son actores clave), sobrio. */
type Paleta = { serie: string[]; gris: string; eco: string; fondo: string; halo: string; tinta: string; brillo: boolean; globo: string; globoTexto: string; globoSub: string };
const PALETAS: Record<"light" | "dark", Paleta> = {
  dark: {
    serie: ["#dd7700", "#2f8fb8", "#e8461c", "#1fa89a", "#c28c0a", "#c86a8f"],
    gris: "#7d8794",
    eco: "#8a9bab",
    fondo: "#0b1e2e",
    halo: "#16324a",
    tinta: "#efebe1",
    brillo: true,
    globo: "#0b1e2ef2",
    globoTexto: "#efebe1",
    globoSub: "#a9b8c4",
  },
  light: {
    serie: ["#c96a00", "#1a63a3", "#c8350f", "#008872", "#9a7400", "#a0436a"],
    gris: "#857f73",
    eco: "#6d7c89",
    fondo: "#efebe1",
    halo: "#f8f5ee",
    tinta: "#0b1e2e",
    brillo: false,
    globo: "#0b1e2ef2",
    globoTexto: "#efebe1",
    globoSub: "#a9b8c4",
  },
};
const MAX_RAMAS = 6;
const MAX_ARCOS = 9;

type Hoja = { id: string; tipo: "hecho" | "coactor"; nombre: string; noticias: string[] };
type Tema = { id: string; nombre: string; hojas: Hoja[]; noticias: string[] };
type Rama = { id: string; nombre: string; color: string; temas: Tema[]; noticias: string[]; medios: Set<string>; otros?: string[]; ecosistema?: boolean };
type Arco = { a: string; b: string; medios: number; tema?: string };

const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const coincide = (a: string, n: string) => {
  const x = norm(a);
  return x === n || x.includes(n) || n.includes(x);
};

/** Ramas del radar y arcos entre ramas. */
function construir(actores: string[], p: Paleta, noticias: Noticia[]) {
  const ramas: Rama[] = [];
  const visibles = actores.slice(0, actores.length > MAX_RAMAS ? MAX_RAMAS - 1 : MAX_RAMAS);
  visibles.forEach((nombre, i) => {
    const n = norm(nombre);
    const suyas = noticias.filter((x) => x.actores.some((a) => coincide(a.nombre, n)));
    const porTema = new Map<string, Noticia[]>();
    suyas.forEach((x) => porTema.set(x.tema, [...(porTema.get(x.tema) ?? []), x]));
    const temas: Tema[] = [...porTema].map(([tema, lista]) => {
      const coactores = new Map<string, string[]>();
      lista.forEach((x) => x.actores.filter((a) => !coincide(a.nombre, n)).forEach((a) => coactores.set(a.nombre, [...(coactores.get(a.nombre) ?? []), x.id])));
      return {
        id: `${i}:${tema}`,
        nombre: tema,
        noticias: lista.map((x) => x.id),
        hojas: [
          ...lista.map((x) => ({ id: `${i}:h:${x.id}`, tipo: "hecho" as const, nombre: x.titular, noticias: [x.id] })),
          ...[...coactores].map(([c, ids]) => ({ id: `${i}:c:${c}`, tipo: "coactor" as const, nombre: c, noticias: ids })),
        ],
      };
    });
    const medios = new Set(suyas.flatMap((x) => x.articulos.map((a) => a.medioId)));
    ramas.push({ id: `r${i}`, nombre, color: p.serie[i], temas, noticias: suyas.map((x) => x.id), medios });
  });
  if (actores.length > MAX_RAMAS) {
    const resto = actores.slice(MAX_RAMAS - 1);
    ramas.push({ id: "otros", nombre: `Otros actores clave (${resto.length})`, color: p.gris, temas: [], noticias: [], medios: new Set(), otros: resto });
  }
  /*
   * Mapa base del radar: todos los actores de las noticias que NO son actores
   * clave, agrupados por tema. Los actores clave del paso 2.1 se integran sobre
   * esta base y se unen a ella por los temas y medios que comparten.
   */
  const claves = actores.map(norm);
  const esClave = (nombre: string) => claves.some((n) => coincide(nombre, n));
  const ecoPorTema = new Map<string, Map<string, string[]>>();
  for (const x of noticias)
    for (const a of x.actores)
      if (!esClave(a.nombre)) {
        const m = ecoPorTema.get(x.tema) ?? new Map<string, string[]>();
        m.set(a.nombre, [...(m.get(a.nombre) ?? []), x.id]);
        ecoPorTema.set(x.tema, m);
      }
  if (ecoPorTema.size) {
    const temas: Tema[] = [...ecoPorTema].map(([tema, m]) => ({
      id: `eco:${tema}`,
      nombre: tema,
      noticias: [...new Set([...m.values()].flat())],
      hojas: [...m].map(([c, ids]) => ({ id: `eco:c:${tema}:${c}`, tipo: "coactor" as const, nombre: c, noticias: ids })),
    }));
    const ids = new Set(temas.flatMap((t) => t.noticias));
    const nActores = new Set(temas.flatMap((t) => t.hojas.map((h) => h.nombre))).size;
    ramas.push({
      id: "eco",
      nombre: `Ecosistema del radar (${nActores} actores)`,
      color: p.eco,
      temas,
      noticias: [...ids],
      medios: new Set(noticias.filter((x) => ids.has(x.id)).flatMap((x) => x.articulos.map((a) => a.medioId))),
      ecosistema: true,
    });
  }

  // Arcos entre ramas: mismo tema primero, luego más medios en común
  const entreClaves: Arco[] = [];
  const conEco: Arco[] = [];
  for (let i = 0; i < ramas.length; i++)
    for (let j = i + 1; j < ramas.length; j++) {
      const A = ramas[i];
      const B = ramas[j];
      const medios = [...A.medios].filter((m) => B.medios.has(m)).length;
      const tema = A.temas.find((t) => B.temas.some((u) => u.nombre === t.nombre))?.nombre;
      if (medios > 0 || tema) (A.ecosistema || B.ecosistema ? conEco : entreClaves).push({ a: A.id, b: B.id, medios, tema });
    }
  const orden = (x: Arco, y: Arco) => Number(!!y.tema) - Number(!!x.tema) || y.medios - x.medios;
  /* Todas las uniones con el ecosistema (así cada actor clave queda unido al mapa base) + las más fuertes entre claves. */
  return { ramas, arcos: [...entreClaves.sort(orden).slice(0, MAX_ARCOS), ...conEco.sort(orden)] };
}

/** Pseudoazar determinista. */
const ruido = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};

type Punto = { x: number; y: number; ang: number; r: number };
type Trazo = { d: string; color: string; rama: string; ancho: number; tenue?: boolean };
type NodoV = { id: string; x: number; y: number; r: number; color: string; rama: string; tipo: "rama" | "tema" | "hecho" | "coactor"; nombre: string; noticias: string[]; tenue?: boolean };

/** Curva tipo «trayectoria»: sale del padre y se curva con un leve giro. */
function curva(p: Punto, q: Punto, giro: number) {
  const ang = (p.ang + q.ang) / 2 + giro;
  const rad = (p.r + q.r) / 2;
  const cx = p.x + (q.x - p.x) / 2 + Math.cos(ang) * rad * 0.12;
  const cy = p.y + (q.y - p.y) / 2 + Math.sin(ang) * rad * 0.12;
  return `M${p.x.toFixed(1)},${p.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${q.x.toFixed(1)},${q.y.toFixed(1)}`;
}

/** Geometría completa para un tamaño dado. */
function geometria(ramas: Rama[], ancho: number, alto: number) {
  const cx = ancho / 2;
  const cy = alto / 2;
  const R = Math.min(ancho / 2 - 16, alto / 2 - 16);
  const ry = 0.92;
  const en = (ang: number, r: number): Punto => ({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r * ry, ang, r });
  const centro: Punto = { x: cx, y: cy, ang: 0, r: 0 };
  const trazos: Trazo[] = [];
  const nodos: NodoV[] = [];
  const polvo = new Map<string, string>();
  const puntos = new Map<string, string>();
  const sumar = (m: Map<string, string>, c: string, d: string) => m.set(c, (m.get(c) ?? "") + d);
  let semilla = 0;

  /* Cada actor clave ocupa un sector; el ecosistema, que trae más actores, el doble. */
  const pesos = ramas.map((r) => (r.ecosistema ? 2 : 1));
  const W = Math.max(pesos.reduce((x, y) => x + y, 0), 1);
  let acumulado = 0;
  ramas.forEach((rama, i) => {
    const sector = (pesos[i] / W) * Math.PI * 2;
    const a = -Math.PI / 2 + ((acumulado + pesos[i] / 2) / W) * Math.PI * 2;
    acumulado += pesos[i];
    const p1 = en(a, R * 0.4);
    const vacia = rama.temas.length === 0;
    trazos.push({ d: curva(centro, p1, 0.9), color: rama.color, rama: rama.id, ancho: 2.2, tenue: vacia });
    nodos.push({ id: rama.id, x: p1.x, y: p1.y, r: 6, color: rama.color, rama: rama.id, tipo: "rama", nombre: rama.nombre, noticias: rama.noticias, tenue: vacia });

    for (let k = 0; k < 16; k++) {
      const q = en(a + (ruido(++semilla) - 0.5) * sector * 0.8, R * (0.15 + ruido(++semilla) * 0.3));
      sumar(polvo, rama.color, curva(centro, q, 1.2 + ruido(++semilla)));
    }
    for (let k = 0; k < 6; k++) {
      const q = en(a + (ruido(++semilla) - 0.5) * sector * 1.2, R * (0.7 + ruido(++semilla) * 0.32));
      sumar(polvo, rama.color, curva(centro, q, (ruido(++semilla) > 0.5 ? 1 : -1) * (2 + ruido(++semilla) * 2.5)));
      sumar(puntos, rama.color, `M${q.x.toFixed(1)} ${q.y.toFixed(1)}h0`);
    }

    const T = rama.temas.length;
    rama.temas.forEach((tema, j) => {
      const at = a + (T === 1 ? 0 : (j / (T - 1) - 0.5) * sector * 0.7);
      const p2 = en(at, R * 0.62);
      trazos.push({ d: curva(p1, p2, 0.5), color: rama.color, rama: rama.id, ancho: 1.6 });
      nodos.push({ id: tema.id, x: p2.x, y: p2.y, r: 4.5, color: rama.color, rama: rama.id, tipo: "tema", nombre: tema.nombre, noticias: tema.noticias });
      const H = tema.hojas.length;
      const abanico = (sector * 0.8) / Math.max(T, 1);
      tema.hojas.forEach((h, k) => {
        const ah = at + (H === 1 ? 0 : (k / (H - 1) - 0.5) * abanico);
        const p3 = en(ah, R * (h.tipo === "hecho" ? 0.9 : 0.8));
        trazos.push({ d: curva(p2, p3, 0.35), color: rama.color, rama: rama.id, ancho: h.tipo === "hecho" ? 1.2 : 0.9 });
        nodos.push({ id: h.id, x: p3.x, y: p3.y, r: h.tipo === "hecho" ? 4 : 2.8, color: rama.color, rama: rama.id, tipo: h.tipo, nombre: h.nombre, noticias: h.noticias });
        const n = 6 + Math.floor(ruido(++semilla) * 7);
        for (let z = 0; z < n; z++) {
          const q = en(ah + (ruido(++semilla) - 0.5) * 0.5, Math.min(R * (0.94 + ruido(++semilla) * 0.14), R + 12));
          sumar(polvo, rama.color, curva(p3, q, 0.6));
          sumar(puntos, rama.color, `M${q.x.toFixed(1)} ${q.y.toFixed(1)}h0`);
          if (ruido(++semilla) > 0.45) {
            const w = en(q.ang + (ruido(++semilla) - 0.5) * 0.25, Math.min(q.r + R * 0.06, R + 16));
            sumar(polvo, rama.color, curva(q, w, 0.4));
            sumar(puntos, rama.color, `M${w.x.toFixed(1)} ${w.y.toFixed(1)}h0`);
          }
        }
      });
    });
  });
  return { centro, nodos, trazos, polvo, puntos, R };
}

/** `notas`: las del día que entraron al radar activo (ver `notasDelRadar`). */
export function MapaActores({ notas, alto = 380, titulo = "Mapa de actores", className }: { notas: Noticia[]; alto?: number; titulo?: string; className?: string }) {
  const NOTICIA = useMemo(() => new Map(notas.map((n) => [n.id, n])), [notas]);
  const { abrirNoticia, radarActivo, tema } = useApp();
  const p = PALETAS[tema];
  const ref = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, "");
  const [ancho, setAncho] = useState(0);
  const [foco, setFoco] = useState<string | null>(null);
  /* Foco que viene de la lista: ilumina la rama pero sin globo sobre el mapa. */
  const [focoLista, setFocoLista] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const protagonista = radarActivo.protagonista?.trim() || radarActivo.vista.cliente.trim() || radarActivo.nombre;
  const { ramas, arcos } = useMemo(() => construir(radarActivo.actores, p, notas), [radarActivo.actores, p, notas]);
  const geo = useMemo(() => (ancho ? geometria(ramas, ancho, alto) : null), [ramas, ancho, alto]);
  /* Solo actores clave (sin el ecosistema ni el grupo «otros»). */
  const conMenciones = ramas.filter((r) => !r.ecosistema && !r.otros && r.temas.length).length;
  const hechosTotal = new Set(ramas.flatMap((r) => r.noticias)).size;
  const porRama = new Map(ramas.map((r) => [r.id, r]));

  const nodoFoco = geo && foco ? geo.nodos.find((n) => n.id === foco) ?? null : null;
  const nodoSel = geo && sel ? geo.nodos.find((n) => n.id === sel) ?? null : null;
  const resalta = nodoFoco?.rama ?? focoLista ?? nodoSel?.rama ?? null;
  /* Ramas relacionadas con la resaltada (por los arcos). */
  const vecinas = new Set(resalta ? arcos.filter((x) => x.a === resalta || x.b === resalta).flatMap((x) => [x.a, x.b]) : []);
  const visible = (rama: string) => !resalta || rama === resalta || vecinas.has(rama);
  const ramaAbierta = nodoSel?.rama ?? null;
  const elegir = (n: NodoV) => {
    if (n.tipo === "hecho") abrirNoticia(n.noticias[0]);
    setSel((s) => (s === n.id ? null : n.id));
  };
  const elegirRama = (id: string) => setSel((s) => (s === id ? null : id));

  return (
    <div className={cn("@container", className)}>
      {/* Encabezado: título y ficha del radar en una línea compacta */}
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
        <h2 className="text-tarjeta">{titulo}</h2>
        <dl className="flex flex-wrap gap-x-3 gap-y-0.5 text-dato">
          {(
            [
              ["Radar", radarActivo.nombre],
              ["Protagonista", protagonista],
              ["Objetivo", radarActivo.objetivo],
              ["Territorio", radarActivo.territorio],
              ["Actores", `${radarActivo.actores.length} · ${conMenciones} con menc.`],
              ["Hechos", String(hechosTotal)],
              ["Relaciones", String(arcos.length)],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex max-w-full gap-1">
              <dt className="text-muted">{k}</dt>
              <dd className="max-w-56 truncate text-text">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="grid gap-3 @min-[30rem]:grid-cols-[minmax(0,1fr)_13rem]">
        {/* El mapa, solo y limpio */}
        <div
          ref={ref}
          className="relative overflow-hidden rounded-control"
          style={{ height: alto, background: `radial-gradient(circle at 50% 50%, ${p.halo} 0%, ${p.fondo} 70%)` }}
          onPointerLeave={() => setFoco(null)}
          onKeyDown={(e) => e.key === "Escape" && setSel(null)}
        >
          {geo && (
            <svg width={ancho} height={alto} role="img" aria-label={`Mapa de actores del radar ${radarActivo.nombre}: ${protagonista} al centro y sus ${ramas.length} actores clave. La ficha, la convención y los hechos están en el panel de al lado.`}>
              <defs>
                <filter id={uid} x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="1.3" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                {arcos.map((x) => {
                  const A = geo.nodos.find((n) => n.id === x.a)!;
                  const B = geo.nodos.find((n) => n.id === x.b)!;
                  return (
                    <linearGradient key={`g-${x.a}-${x.b}`} id={`${uid}-${x.a}-${x.b}`} gradientUnits="userSpaceOnUse" x1={A.x} y1={A.y} x2={B.x} y2={B.y}>
                      <stop offset="0%" stopColor={porRama.get(x.a)!.color} />
                      <stop offset="100%" stopColor={porRama.get(x.b)!.color} />
                    </linearGradient>
                  );
                })}
              </defs>

              {/* Filamentos decorativos (un path por color) */}
              {[...geo.polvo].map(([c, d]) => {
                const r = ramas.find((x) => x.color === c);
                const on = !r || visible(r.id);
                return <path key={`p-${c}`} d={d} fill="none" stroke={c} strokeWidth={0.6} opacity={resalta ? (on ? 0.42 : 0.05) : 0.22} className="transition-opacity duration-200" />;
              })}
              {[...geo.puntos].map(([c, d]) => {
                const r = ramas.find((x) => x.color === c);
                const on = !r || visible(r.id);
                return <path key={`d-${c}`} d={d} stroke={c} strokeWidth={2.4} strokeLinecap="round" opacity={resalta ? (on ? 0.75 : 0.06) : 0.42} className="transition-opacity duration-200" />;
              })}

              <g filter={p.brillo ? `url(#${uid})` : undefined}>
                {/* Arcos entre ramas: color degradado de una a otra, curvados por fuera */}
                {arcos.map((x) => {
                  const A = geo.nodos.find((n) => n.id === x.a)!;
                  const B = geo.nodos.find((n) => n.id === x.b)!;
                  const mx = (A.x + B.x) / 2;
                  const my = (A.y + B.y) / 2;
                  const dx = mx - geo.centro.x;
                  const dy = my - geo.centro.y;
                  const k = 0.55 / Math.max(Math.hypot(dx, dy) / geo.R, 0.25);
                  const on = !resalta || x.a === resalta || x.b === resalta;
                  return (
                    <path
                      key={`a-${x.a}-${x.b}`}
                      d={`M${A.x},${A.y} Q${mx + dx * k},${my + dy * k} ${B.x},${B.y}`}
                      fill="none"
                      stroke={`url(#${uid}-${x.a}-${x.b})`}
                      strokeWidth={x.tema ? 1.8 : 1.1}
                      strokeDasharray={x.tema ? undefined : "1 3"}
                      strokeLinecap="round"
                      opacity={on ? (resalta ? 0.9 : 0.55) : 0.05}
                      className="transition-opacity duration-150"
                    />
                  );
                })}
                {geo.trazos.map((t, i) => (
                  <path
                    key={i}
                    d={t.d}
                    fill="none"
                    stroke={t.color}
                    strokeWidth={t.ancho}
                    strokeLinecap="round"
                    strokeDasharray={t.tenue ? "3 4" : undefined}
                    opacity={resalta ? (t.rama === resalta ? 0.95 : vecinas.has(t.rama) ? 0.4 : 0.08) : t.tenue ? 0.4 : 0.72}
                    className="transition-opacity duration-150"
                  />
                ))}
                {geo.nodos.map((n) => (
                  <circle
                    key={n.id}
                    cx={n.x}
                    cy={n.y}
                    r={n.r + (sel === n.id || foco === n.id ? 2 : 0)}
                    fill={n.tenue ? p.fondo : n.color}
                    stroke={sel === n.id ? p.tinta : n.color}
                    strokeWidth={n.tenue || sel === n.id ? 1.5 : 0}
                    opacity={resalta ? (n.rama === resalta ? 1 : vecinas.has(n.rama) ? 0.45 : 0.12) : 0.88}
                    className="cursor-pointer transition-opacity duration-150"
                    onPointerEnter={() => setFoco(n.id)}
                    onClick={() => elegir(n)}
                  />
                ))}
              </g>

              {/* Núcleo: punto fijo del protagonista */}
              <circle cx={geo.centro.x} cy={geo.centro.y} r={7} fill={p.tinta} />
              <circle cx={geo.centro.x} cy={geo.centro.y} r={11} fill="none" stroke={p.tinta} strokeOpacity={0.35} />
              <text x={geo.centro.x} y={geo.centro.y + 27} textAnchor="middle" fill={p.tinta} style={{ fontSize: 13, fontWeight: 600, paintOrder: "stroke", stroke: p.fondo, strokeWidth: 4 }}>
                {protagonista}
              </text>
            </svg>
          )}

          {/* Nombre flotante solo al pasar el cursor */}
          {nodoFoco && (
            <div
              className="pointer-events-none absolute z-10 max-w-56 rounded-control border border-white/15 px-2.5 py-1.5 text-dato shadow-e3"
              style={{ background: p.globo, color: p.globoTexto, left: Math.min(Math.max(nodoFoco.x + 12, 4), ancho - 228), top: Math.min(Math.max(nodoFoco.y - 14, 4), alto - 54) }}
            >
              <p className="line-clamp-2 font-semibold">{nodoFoco.nombre}</p>
              <p style={{ color: p.globoSub }}>
                {nodoFoco.tipo === "rama" ? (nodoFoco.tenue ? "Actor clave · sin menciones hoy" : "Actor clave") : nodoFoco.tipo === "tema" ? "Tema" : nodoFoco.tipo === "hecho" ? "Hecho · clic para abrir" : "Aparece con este actor"}
              </p>
            </div>
          )}
        </div>

        {/* Panel derecho: convención de actores clave; al tocar uno se despliegan sus hechos */}
        <aside className="flex min-h-0 flex-col rounded-control border border-border bg-surface-2/60 p-2 @min-[30rem]:max-h-[var(--alto)]" style={{ ["--alto" as string]: `${alto}px` }} aria-label="Actores clave y sus hechos">
          <p className="px-1.5 pb-1 pt-0.5 text-dato font-medium text-muted">Actores clave</p>
          <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
            {ramas.map((r) => {
              const abierta = ramaAbierta === r.id;
              /* Si se eligió un tema o hecho dentro de la rama, solo esos hechos; si no, todos los del actor. */
              const ids = abierta && nodoSel && nodoSel.id !== r.id ? nodoSel.noticias : r.noticias;
              return (
                <li key={r.id}>
                  {r.ecosistema && <p className="mt-1 border-t border-border px-1.5 pb-0.5 pt-2 text-dato font-medium text-muted">Mapa base</p>}
                  <button
                    type="button"
                    onClick={() => elegirRama(r.id)}
                    onPointerEnter={() => setFocoLista(r.id)}
                    onPointerLeave={() => setFocoLista(null)}
                    aria-expanded={abierta}
                    className={cn("flex w-full items-center gap-2 rounded-control px-1.5 py-1.5 text-left text-dato hover:bg-surface", abierta && "bg-surface")}
                  >
                    <span className={cn("h-2.5 w-2.5 shrink-0 rounded-punto", !r.temas.length && "border-2 bg-transparent")} style={r.temas.length ? { background: r.color } : { borderColor: r.color }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-medium text-text">{r.nombre}</span>
                    <span className="tabular text-muted">{r.noticias.length}</span>
                    <ChevronDown size={13} strokeWidth={2} aria-hidden className={cn("shrink-0 text-muted transition-transform", abierta && "rotate-180")} />
                  </button>
                  {abierta && (
                    <div className="mb-1 ml-3 border-l-2 pl-2" style={{ borderColor: r.color }}>
                      {nodoSel && nodoSel.id !== r.id && <p className="py-1 text-dato text-muted">{nodoSel.tipo === "tema" ? `Tema: ${nodoSel.nombre}` : nodoSel.tipo === "coactor" ? `Con ${nodoSel.nombre}` : "Hecho elegido"}</p>}
                      {r.otros && <p className="py-1 text-dato text-muted">{r.otros.join(", ")}</p>}
                      {ids.length === 0 ? (
                        <p className="py-1 text-dato text-muted">Sin menciones en las noticias de hoy.</p>
                      ) : (
                        <ul className="flex flex-col gap-1 py-1">
                          {ids.map((id) => {
                            const h = NOTICIA.get(id);
                            if (!h) return null;
                            return (
                              <li key={id}>
                                <button type="button" onClick={() => abrirNoticia(id)} className="w-full rounded-control border border-border bg-surface px-2 py-1.5 text-left transition-colors hover:border-signal">
                                  <span className="line-clamp-2 text-dato font-medium text-text">{h.titular}</span>
                                  <span className="flex items-center gap-1 text-dato text-muted">
                                    <Newspaper size={10} strokeWidth={1.75} aria-hidden /> {h.tema} · {new Set(h.articulos.map((a) => a.medioId)).size} medios
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-1 px-1.5 text-dato leading-4 text-muted">Borde = sin menciones hoy · arco = mismos medios o tema</p>
        </aside>
      </div>

      {/* sr-only va en un contenedor: en un <table> no limita el ancho y desbordaba la página */}
      <div className="sr-only">
      <table>
        <caption>Actores clave del radar {radarActivo.nombre} y sus hechos</caption>
        <thead>
          <tr>
            <th scope="col">Actor clave</th>
            <th scope="col">Temas</th>
            <th scope="col">Relacionado con</th>
            <th scope="col">Hechos</th>
          </tr>
        </thead>
        <tbody>
          {ramas.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.nombre}</th>
              <td>{r.temas.map((t) => t.nombre).join(", ") || "Sin menciones hoy"}</td>
              <td>
                {arcos
                  .filter((x) => x.a === r.id || x.b === r.id)
                  .map((x) => porRama.get(x.a === r.id ? x.b : x.a)!.nombre)
                  .join(", ") || "—"}
              </td>
              <td>{r.noticias.map((id) => NOTICIA.get(id)?.titular).join(" · ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
