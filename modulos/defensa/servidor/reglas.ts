// ESQUELETO. Límites iniciales SIN MEDIR: se ajustan en modo «observar» (S7).
import type { Regla, TipoEvento } from "./tipos";

export const REGLAS: Record<TipoEvento, Regla> = {
  login_fallido: { gravedad: "media", limite: 5, ventanaSegundos: 900, frenoSegundos: 900 },
  // Muchos orígenes contra una cuenta: solo se anota, para no dejar por fuera a su dueña (S4).
  cuenta_bajo_ataque: { gravedad: "alta", limite: 20, ventanaSegundos: 3600, frenoSegundos: 0 },
  abuso_accion: { gravedad: "media", limite: 30, ventanaSegundos: 60, frenoSegundos: 300 },
  sin_permiso: { gravedad: "alta", limite: 5, ventanaSegundos: 600, frenoSegundos: 0 },
  // Estas dos se rechazan siempre; la regla solo sirve para el registro.
  firma_invalida: { gravedad: "alta", limite: 0, ventanaSegundos: 600, frenoSegundos: 0 },
  enlace_interno: { gravedad: "alta", limite: 0, ventanaSegundos: 600, frenoSegundos: 0 },
  entrada_invalida: { gravedad: "baja", limite: 20, ventanaSegundos: 600, frenoSegundos: 0 },
  ruta_prohibida: { gravedad: "media", limite: 5, ventanaSegundos: 600, frenoSegundos: 0 },
  saturacion: { gravedad: "alta", limite: 0, ventanaSegundos: 60, frenoSegundos: 0 },
};
