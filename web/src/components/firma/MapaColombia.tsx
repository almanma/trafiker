"use client";

import { cn } from "@/lib/cn";
import { departamentos } from "@/dominio/territorios";

/**
 * Cartograma de hexágonos de Colombia: un hexágono por departamento,
 * acomodado para insinuar la silueta del país. Simplificación propia,
 * no un mapa exacto. El tamaño sale de las posiciones (ver dominio/territorios.ts).
 */
const T = 48; // ancho del hexágono (≥ 44 px táctil)
const H = T * 1.1547;
const M = 4; // margen

const centros = departamentos.map((d) => ({
  ...d,
  cx: M + T / 2 + d.c * T + (d.r % 2 ? T / 2 : 0),
  cy: M + H / 2 + d.r * H * 0.75,
}));
const ANCHO = Math.max(...centros.map((d) => d.cx)) + T / 2 + M;
const ALTO = Math.max(...centros.map((d) => d.cy)) + H / 2 + M;

const puntos = (cx: number, cy: number) =>
  [0, 60, 120, 180, 240, 300]
    .map((a) => {
      const r = ((a - 90) * Math.PI) / 180;
      return `${(cx + (H / 2 - 1.5) * Math.cos(r)).toFixed(1)},${(cy + (H / 2 - 1.5) * Math.sin(r)).toFixed(1)}`;
    })
    .join(" ");

export function MapaColombia({ seleccion, onElegir }: { seleccion: string[]; onElegir: (id: string) => void }) {
  return (
    <div className="relative mx-auto w-full max-w-[380px]" style={{ aspectRatio: `${ANCHO} / ${ALTO}` }}>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="absolute inset-0 h-full w-full" aria-hidden>
        {centros.map((d) => (
          <polygon
            key={d.id}
            points={puntos(d.cx, d.cy)}
            className={cn(seleccion.includes(d.id) ? "fill-signal stroke-signal" : "fill-surface-2 stroke-border-strong", "transition-colors duration-150")}
            strokeWidth="1"
          />
        ))}
      </svg>
      <ul className="absolute inset-0" aria-label="Departamentos">
        {centros.map((d) => {
          const on = seleccion.includes(d.id);
          return (
            <li
              key={d.id}
              className="absolute"
              style={{ left: `${((d.cx - T / 2) / ANCHO) * 100}%`, top: `${((d.cy - T / 2) / ALTO) * 100}%`, width: `${(T / ANCHO) * 100}%`, height: `${(T / ALTO) * 100}%` }}
            >
              <button
                type="button"
                aria-pressed={on}
                title={d.nombre}
                aria-label={d.nombre}
                onClick={() => onElegir(d.id)}
                className={cn("grid h-full w-full place-items-center rounded-punto text-dato font-medium", on ? "text-sobre-senal" : "text-muted hover:text-text")}
              >
                {d.abr}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
