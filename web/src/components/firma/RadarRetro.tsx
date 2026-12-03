/**
 * Elemento firma: radar retrofuturista junto a la fecha de /hoy.
 * Liviano a propósito: sin JavaScript (se arma en el servidor), pocos nodos SVG
 * y solo animaciones CSS de giro y opacidad. Decorativo: no representa datos.
 */

const F = "79,193,198"; // fósforo = tokens.color.oscuro.signal (#4FC1C6)
const VUELTA = 4; // segundos por vuelta

/** Ecos: ángulo (0 = arriba, sentido horario) y posición en el SVG. */
const ECOS = [
  { a: 40, x: 66, y: 31 },
  { a: 150, x: 64, y: 75 },
  { a: 280, x: 26, y: 46 },
];

/* Marcas del bisel cada 30°, precalculadas en un solo path. */
const BISEL = Array.from({ length: 12 }, (_, i) => {
  const r = (i * 30 * Math.PI) / 180;
  const p = (d: number) => `${(50 + d * Math.sin(r)).toFixed(1)} ${(50 - d * Math.cos(r)).toFixed(1)}`;
  return `M${p(44)}L${p(48)}`;
}).join("");

/* La animación vive aquí y no en globals.css: el componente es autosuficiente. */
const CSS = `
.rr-barrido{animation:rr-giro ${VUELTA}s linear infinite}
.rr-eco{opacity:0;animation:rr-eco ${VUELTA}s ease-out infinite backwards}
@keyframes rr-giro{to{transform:rotate(360deg)}}
@keyframes rr-eco{0%,10%{opacity:1}to{opacity:0}}
@media (prefers-reduced-motion:reduce){.rr-barrido{animation:none}.rr-eco{animation:none;opacity:.75}}
`;

export function RadarRetro({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`relative aspect-square shrink-0 overflow-hidden rounded-full ${className}`}
      style={{
        background: `repeating-linear-gradient(0deg,rgba(0,0,0,.25) 0 1px,transparent 1px 3px),radial-gradient(circle at 50% 42%,#10292B,#081416 62%,#030809)`,
        boxShadow: `inset 0 0 18px rgba(${F},.25),0 0 0 3px #1A1E24,0 0 0 4px rgba(${F},.25)`,
      }}
    >
      <style>{CSS}</style>
      <div
        className="rr-barrido absolute inset-0"
        style={{
          background: `conic-gradient(transparent 250deg,rgba(${F},.12) 310deg,rgba(${F},.6) 359deg,rgba(${F},.95) 360deg)`,
        }}
      />
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" fill="none" stroke={`rgba(${F},.4)`} strokeWidth=".6">
        <path d={BISEL} stroke={`rgba(${F},.85)`} />
        <circle cx="50" cy="50" r="44" />
        <circle cx="50" cy="50" r="22" />
        <path d="M50 6V94M6 50H94" />
        {ECOS.map((e) => (
          <circle
            key={e.a}
            className="rr-eco"
            cx={e.x}
            cy={e.y}
            r="1.8"
            fill={`rgb(${F})`}
            stroke="none"
            style={{ animationDelay: `${(e.a / 360) * VUELTA}s` }}
          />
        ))}
      </svg>
    </div>
  );
}
