# Proposal

## Why

Con la base de datos, Trafiker ya muestra cada radar con sus permisos, pero todavía no deja **crear ni cambiar** un radar: con `DATA_SOURCE=supabase`, el asistente y «Configurar vista» muestran «Todavía no se guarda en la base». Así la agencia no puede dar de alta a un cliente nuevo ni ajustar el criterio de uno existente, y el escenario «el resultado se actualiza al cambiar el radar» quedó a medias. Hace falta guardar los radares en la base, para todo el equipo, antes de conectar las demás pantallas y la recolección real.

## What Changes

- **Crear un radar en la base** desde el asistente «Configurar campaña / radar». En el paso «Acceso y vista», la administradora elige **a qué cliente pertenece**: uno que ya existe o uno nuevo, que se crea con el nombre que escriba. El radar queda guardado para todo el equipo, no solo en un navegador.
- **Editar un radar en la base** desde «Configurar vista»: datos, vista, otros nombres, palabras clave, tono, postura y relación de cada actor. Los cambios se guardan con un botón **«Guardar cambios»** (con «Descartar»), y la pantalla avisa si hay cambios sin guardar al salir. Hoy cada clic se guarda en el acto: **BREAKING** de comportamiento, también con los datos de ejemplo.
- **Aplicar una sugerencia de «Calibrar criterio»** guarda en la base en el acto, como hoy, y «Deshacer» también.
- **Al guardar, el criterio se recalcula** en el servidor y Hoy muestra las notas del radar cambiado.
- **Dos administradoras a la vez:** si otra persona guardó el radar mientras lo editabas, la app avisa y no pisa su cambio.
- **«Eliminar» pasa a ser «Archivar»**: el cliente deja de ver el radar, y la administradora lo ve en una lista de archivados y lo puede **restaurar** con sus marcas de calibración. **BREAKING**: ya no se borra un radar desde la app, tampoco con los datos de ejemplo.
- **El logo del cliente** se guarda en un archivo privado (Supabase Storage), de máximo 150 KB, que solo cambian los administradores y solo ven quienes tienen acceso a ese radar.
- **Todos los temas del asistente existen en la base**: hoy el asistente ofrece 30 y la base tiene 14.
- En modo `mocks` todo sigue guardándose en el navegador, con la misma pantalla: botón «Guardar cambios» y «Archivar».

**Fuera de alcance:**
- crear las **cuentas de acceso** de un cliente (invitar personas, contraseñas): un cliente nuevo queda sin cuentas hasta otro cambio;
- borrar un radar o un cliente de verdad, y archivar clientes;
- guardar el correo o el teléfono del paso «Recepción»;
- pasar a la base los radares que hoy viven en el navegador de alguien;
- conectar a la base las demás pantallas (Matriz, Tendencias, Verificación, Ideas, Medios, Calibrar como lectura, el detalle de una nota y la paleta ⌘K);
- historial de versiones de un radar: el registro de cambios ya guarda quién cambió qué.

## Capabilities

### New Capabilities

_(ninguna: todo cabe en capacidades que ya existen)_

### Modified Capabilities

- `configuracion-radar`: el radar pertenece a un cliente que se elige o se crea en el asistente; los radares se guardan en la base para todo el equipo; los cambios de «Configurar vista» se guardan con un botón; aviso cuando dos administradoras editan el mismo radar; «Eliminar» se reemplaza por «Archivar» y «Restaurar», que conservan las marcas; el radar guarda temas de cualquier grupo del asistente.
- `vista-radar`: «Identidad del cliente» suma que el logo de un radar no llega a quien no tiene acceso a ese radar.

## Impact

- **Base de datos:** migraciones nuevas en `supabase/migrations/` para la función que guarda un radar de una sola vez (con los permisos de quien guarda y el control de versión), archivar y restaurar, la carpeta privada de logos con sus reglas y los temas que faltan. Pruebas pgTAP nuevas en `supabase/tests/` y tipos regenerados en `web/src/lib/db/database.types.ts`.
- **Servidor (`web/src/servicios/`):** acciones para guardar, archivar y restaurar un radar, crear un cliente y subir el logo, que llaman al recálculo que ya existe (`recalcularRadar`).
- **Dominio y datos:** conversión entre el radar de la pantalla y lo que guarda la base (`web/src/dominio/`), lectura de clientes y del logo en `web/src/datos/supabase.ts`.
- **Pantallas y archivos que cambian:** `web/src/components/shell/Estado.tsx` (guardar, archivar y restaurar con las dos fuentes), `web/src/app/(app)/admin/VistaAdmin.tsx` (botón «Guardar cambios», archivados), `web/src/app/onboarding/Asistente.tsx` (elegir o crear cliente), `web/src/app/(app)/calibrar/VistaCalibrar.tsx` (aplicar y deshacer en la base), `web/src/components/shell/EditorVista.tsx` (logo) y `web/src/app/onboarding/opciones.ts` (catálogo de temas).
- **Pruebas de pantalla:** escenarios nuevos en `web/scripts/probar-escenarios.ts`.
- **Cómo encaja con el radar general:** un radar sigue siendo solo un **filtro** sobre la base común. Guardarlo cambia el filtro y su resultado (`radar_story_matches`), nunca las notas ni los hechos comunes. La parte privada (palabras clave, tono, postura y relaciones) se sigue guardando en sus tablas aparte, que solo leen los administradores.
