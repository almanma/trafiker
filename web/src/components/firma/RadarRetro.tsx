/**
 * Elemento firma: radar retrofuturista junto a la fecha de /hoy.
 * Liviano a propósito: sin JavaScript (se arma en el servidor), pocos nodos SVG
 * y solo animaciones CSS de giro, desplazamiento y opacidad. Decorativo: no
 * representa datos. Adentro cruza una «tormenta» estilo radar meteorológico
 * (paleta retrofuturista: petróleo, mostaza y rojo naranja) con relámpagos.
 */

const F = "79,193,198"; // fósforo = tokens.color.oscuro.signal (#4FC1C6)
const VUELTA = 4; // segundos por vuelta

/** Celda de tormenta: manchas superpuestas por intensidad (de afuera hacia el núcleo). */
const CAPAS = [
  { color: "#1fa89a", opacidad: 0.38, manchas: [[0, 0, 17, 11], [-11, 5, 10, 8], [12, -4, 11, 8], [3, 9, 9, 6]] },
  { color: "#c28c0a", opacidad: 0.6, manchas: [[1, 0, 10, 6.5], [-6, 3, 6, 4.5], [7, -2, 6, 4]] },
  { color: "#e8461c", opacidad: 0.85, manchas: [[2, 0, 4.5, 3], [-2, 2, 3, 2]] },
] as const;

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
.rr-tormenta{animation:rr-cruce 22s linear infinite}
.rr-tormenta.rr-2{animation-delay:-11s;animation-duration:29s}
.rr-celda{transform-box:fill-box;transform-origin:center;animation:rr-late 3s ease-in-out infinite alternate}
.rr-rayo{opacity:0;animation:rr-rayo 5.5s steps(1) infinite}
@keyframes rr-giro{to{transform:rotate(360deg)}}
@keyframes rr-cruce{0%{transform:translate(-38px,22px);opacity:0}12%,85%{opacity:1}to{transform:translate(40px,-18px);opacity:0}}
@keyframes rr-late{to{transform:scale(1.12) rotate(6deg)}}
@keyframes rr-rayo{0%,61%,64%,100%{opacity:0}62%,65%{opacity:.9}}
@keyframes rr-eco{0%,10%{opacity:1}to{opacity:0}}
@media (prefers-reduced-motion:reduce){.rr-barrido,.rr-tormenta,.rr-celda,.rr-rayo{animation:none}.rr-eco{animation:none;opacity:.75}}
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
      {/* Tormenta: va debajo del barrido y de la rejilla */}
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" stroke="none">
        <defs>
          <filter id="rr-nube" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
        </defs>
        {[{ x: 50, y: 50, k: 1, c: "" }, { x: 34, y: 64, k: 0.6, c: " rr-2" }].map((t) => (
          <g key={t.c} className={`rr-tormenta${t.c}`}>
            <g transform={`translate(${t.x} ${t.y}) scale(${t.k})`}>
              <g className="rr-celda" filter="url(#rr-nube)">
                {CAPAS.map((capa) =>
                  capa.manchas.map(([x, y, rx, ry], i) => <ellipse key={capa.color + i} cx={x} cy={y} rx={rx} ry={ry} fill={capa.color} opacity={capa.opacidad} />),
                )}
              </g>
            </g>
            {!t.c && <path className="rr-rayo" d={`M${t.x + 1} ${t.y - 9}l-4 7h3l-3 7 7-9h-3l3-5z`} fill="#efebe1" />}
          </g>
        ))}
      </svg>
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
