// ESQUELETO. Al aplicar se usa en headers() de web/next.config.ts.
export const CABECERAS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];
// TODO al aplicar: CSP completa, primero en modo de reporte (Content-Security-Policy-Report-Only).
