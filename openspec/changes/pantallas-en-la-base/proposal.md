# Proposal

## Why

Con la base de datos, Trafiker muestra Hoy y guarda los radares, pero el resto de las pantallas sigue leyendo los datos de ejemplo del código: Matriz, Tendencias, Verificación, Medios, la ficha de una noticia y la paleta ⌘K. Así, con `DATA_SOURCE=supabase` la app mezcla dos fuentes según la pantalla. Además, Matriz, Verificación y la paleta muestran todas las notas del día, no las del radar, y una cuenta de cliente vería algo distinto de lo que ve la administradora en «Ver como usuario». Hace falta que todas las pantallas lean de la base, con el radar activo como filtro, antes de que llegue la recolección real: así las notas reales aparecerán en todas partes sin tocar las pantallas otra vez.

## What Changes

- **Matriz, Verificación, la paleta ⌘K, el Mapa de actores y la ficha de una noticia muestran solo las notas que entraron al radar activo**, como ya hace Hoy. Vale para las dos fuentes de datos y para todas las cuentas. **BREAKING** de comportamiento: con los datos de ejemplo, hoy estas pantallas muestran todas las notas del día; por ejemplo, la Matriz del radar de Bogotá deja de mostrar las notas de Cali.
- **Leen de la base** (con `DATA_SOURCE=supabase`):
  - **Tendencias**: «Señal de medios» y «Google Trends» con las series de la base común; «Semana» con las notas de los 14 días que el servidor ya seleccionó para el radar; «Mapa de actores» con los actores de las notas del radar.
  - **Verificación**: los datos verificados de las notas del radar, con su fuente y su contraste.
  - **Matriz**: qué medio contó cada hecho del radar y «Mismo hecho, tres miradas».
  - **Medios**: la lista de medios de la base y su estado (última lectura, errores). Agregar un medio y cambiar su línea editorial siguen solo en la sesión hasta el próximo cambio.
  - **La ficha de una noticia**, en su página y en el panel que se abre desde las tarjetas.
  - **La paleta ⌘K**: busca entre las notas del radar activo.
- **Los medios de la base llegan a todos los componentes** que muestran un medio (nombre, línea editorial, inicial), en vez de buscarlos en el código. Así un medio nuevo de la recolección se verá bien en cualquier pantalla.
- **Privacidad en el servidor, pantalla por pantalla:** a una cuenta de cliente no le llegan los datos de una sección o función apagada en su radar (por ejemplo, las series de Google Trends si «Google Trends» está apagada), ni notas que no entraron a sus radares. Hoy esto solo se cumple en Hoy.
- **Con los datos de ejemplo cargados en la base,** cada pantalla se ve igual con las dos fuentes, con la marca «Datos de ejemplo».

**Fuera de alcance** (van en el cambio siguiente, que escribe en la base):
- «Calibrar criterio»: leer las notas de la semana de la base y guardar las marcas por cuenta;
- Ideas: leerlas, moverlas y «Convertir en idea»;
- Medios: agregar un medio y cambiar su línea editorial;
- la «Guía de marca» y el «Showcase», que muestran ejemplos fijos;
- la recolección real de notas.

## Capabilities

### New Capabilities

_(ninguna: todo cabe en capacidades que ya existen)_

### Modified Capabilities

- `vista-radar`: las pantallas muestran solo las notas que entraron al radar activo, y lo apagado de cualquier sección, no solo de Hoy, no llega al navegador de un cliente.
- `base-comun-de-notas`: «Datos de ejemplo iguales en las dos fuentes» pasa de Hoy a todas las pantallas que leen de la base.
- `revision-semanal`: con la base, la pestaña Semana usa la selección que el servidor calculó con el criterio del radar, y la marca «Datos de ejemplo» depende de que las notas sean de ejemplo.

## Impact

- **Datos (`web/src/datos/`):** métodos nuevos del repositorio para cada pantalla (`tipos.ts`, `mocks.ts`, `supabase.ts`), con el mismo patrón de Hoy: con mocks devuelven todas las notas y la pantalla aplica el criterio; con la base devuelven solo lo que entró al radar y lo que la cuenta puede ver. Pruebas nuevas contra la base local (`npm run test:base`).
- **Servidor:** una acción para leer la ficha de una noticia desde el panel lateral (`web/src/servicios/`).
- **Pantallas que cambian:**
  - `web/src/app/(app)/matriz/` (`page.tsx`, `VistaMatriz.tsx`);
  - `web/src/app/(app)/tendencias/` (`page.tsx`, `VistaTendencias.tsx`, `PanelSemana.tsx`);
  - `web/src/app/(app)/verificacion/` (`page.tsx`, `VistaVerificacion.tsx`);
  - `web/src/app/(app)/fuentes/` (`page.tsx`, `VistaFuentes.tsx`);
  - `web/src/app/(app)/noticia/[id]/page.tsx`.
- **Componentes:**
  - `web/src/components/shell/` (`Shell.tsx`, `Paleta.tsx`, `Estado.tsx`);
  - `web/src/components/firma/` (`DetalleNoticia.tsx`, `Expediente.tsx`, `Incidencia.tsx`, `Noticias.tsx`, `TarjetaNoticia.tsx`, `MapaActores.tsx`, `BarraDeSesgo.tsx`);
  - `web/src/components/ui/ChipFuente.tsx`;
  - `web/src/app/layout.tsx`.
- **Pruebas de pantalla:** comparar Matriz, Verificación, Tendencias y Medios entre las dos fuentes (como `probar:hoy` con Hoy), y escenarios nuevos en `web/scripts/probar-escenarios.ts`.
- **Base de datos:** sin migraciones previstas. Las tablas y las reglas de lectura ya existen; si falta una regla, va con su prueba pgTAP.
- **Cómo encaja con el radar general:** cada pantalla queda como una vista de la base común filtrada por el radar activo. Las notas, los hechos, las verificaciones y las tendencias se guardan una sola vez para todos los radares; el radar solo decide cuáles se muestran. Las tendencias de temas siguen contando todas las notas de la base común, sin usar la estrategia de ningún radar.
