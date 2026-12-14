# Proposal

## Why

Trafiker ya muestra bien el radar, pero todo vive en el navegador de quien lo abre: los datos son de ejemplo, los radares se guardan en ese computador y el modo administrador se cambia con un botón. Por eso todavía no se le puede dar acceso a un cliente real. Vería lo de otros clientes, podría ver las palabras clave y la postura del suyo, y nada de lo que se configure queda guardado para el equipo. Antes de que llegue la recolección real hace falta una **base de datos con usuarios y permisos**, para que cada cliente vea solo lo suyo y la agencia trabaje sobre datos compartidos.

## What Changes

- **Base de datos Supabase**, primero en la base local y en el proyecto remoto `Atraffiker` solo con OK. Guarda:
  - **quién es quién:** la agencia, sus clientes, los usuarios y el rol de cada uno (administrador de la agencia o cuenta de cliente);
  - **los radares:** protagonista, otros nombres, territorios, temas, actores, medios por canal, vista (secciones y orden) y logo. Aparte, en tablas que solo ven los administradores: palabras clave, tono, postura y relación de cada actor;
  - **la base común del radar general:** medios, notas, hechos (notas agrupadas), cobertura de cada medio, verificaciones y series de tendencias. Cada nota se guarda **una sola vez** y cada radar es un filtro sobre esa base;
  - **la salida de cada radar:** qué hechos entraron y con qué nivel, el brief del día, las ideas de contenido y las marcas de calibración;
  - **un registro de cambios** de la configuración que hacen los administradores.
- **Permisos dentro de la base (RLS).** RLS es una regla que la base revisa en cada consulta: "esta persona solo ve estas filas". Una cuenta de cliente solo lee sus radares y las secciones encendidas, y **nunca** recibe palabras clave, postura, relaciones de actores ni marcas. Hoy eso solo se esconde en pantalla; con este cambio queda garantizado por la base.
- **Login real** con correo y contraseña en la pantalla `/login` que ya existe, y rutas de administración cerradas para las cuentas de cliente. El segundo factor (`/login/2fa`) sigue siendo de muestra.
- **Capa de datos intercambiable.** Las pantallas piden los datos a un "repositorio" que puede leer de los mocks de hoy o de Supabase, según una variable (`DATA_SOURCE=mocks|supabase`). Así el equipo sigue diseñando sin base de datos.
- **`/hoy` conectada de punta a punta** a Supabase. El criterio de selección corre en el servidor y la pantalla recibe solo lo que la cuenta puede ver. Las demás pantallas siguen con mocks y quedan en la lista de pendientes.
- **Datos de ejemplo (`seed.sql`)** que reproducen lo que muestran hoy los mocks, marcados como ejemplo, para que `/hoy` se vea igual al cambiar de fuente.
- **Pruebas:** de la lógica del criterio y de la calibración (Vitest), de los permisos de la base (pgTAP) y de `/hoy` leyendo de Supabase (Playwright).
- **Guía para el equipo:** cómo crear migraciones sin pisarse, qué lleva una tabla nueva y qué variables usa cada ambiente.

**Fuera de alcance:**
- conectar a la base las demás pantallas (Matriz, Tendencias, Verificación, Ideas, Medios, Calibrar, Configurar): quedan con mocks;
- el pipeline de recolección y de análisis con IA: aquí solo se dejan listas las tablas donde va a escribir;
- pasar a la base los radares guardados hoy en el navegador: el radar de ejemplo va en el seed y los demás se recrean a mano;
- guardar correo o teléfono para enviar el brief, y el envío por WhatsApp;
- segundo factor real, recuperación de contraseña e invitaciones por correo;
- Google Trends real, "actores y términos en ascenso" calculados, particionar tablas y búsqueda por vectores;
- subir datos reales al proyecto remoto: primero hay que decidir la región (ver `analisis.md`, P10).

## Capabilities

### New Capabilities

- `cuentas-y-permisos`: login, roles (administrador de la agencia o cuenta de cliente), qué radares y qué secciones ve cada cuenta, y la garantía de que la parte privada de un radar nunca sale hacia una cuenta de cliente.
- `base-comun-de-notas`: cómo se guarda la base común del radar general. Cada nota se guarda una vez, sin duplicados por URL, con enlace a su fuente, sin texto completo, y la parte privada de los radares queda fuera de la nota.

### Modified Capabilities

- `criterio-seleccion`: «Hoy muestra solo las notas del radar» y «Entró por…» pasan a calcularse en el servidor. La cuenta de cliente recibe el «Entró por…» ya escrito en su versión de usuario, sin el texto de las palabras clave.
- `vista-radar`: «Lo apagado no se puede alcanzar» se refuerza. En `/hoy`, los datos de un bloque o una sección apagada ni siquiera llegan al navegador de una cuenta de cliente.

## Impact

- **Base de datos (nuevo):** `supabase/migrations/` (tenencia, radar, fuentes, análisis, salida, permisos), `supabase/seed.sql` y `supabase/tests/` (pgTAP). `supabase/config.jsonc` ya existe.
- **Código nuevo en `web/src`:** `dominio/` (tipos y reglas puras: aquí se mueven `lib/criterio.ts` y `lib/calibracion.ts`), `datos/` (repositorios de mocks y de Supabase), `servicios/` (casos de uso, como armar el brief del día), `lib/supabase/` (clientes de navegador, servidor y admin), `lib/db/database.types.ts` (tipos generados) y `proxy.ts` (cierra las rutas de administración).
- **Pantallas y archivos que cambian:** `web/src/app/(app)/hoy/page.tsx` y `VistaHoy.tsx` (reciben los datos por props), `web/src/app/login/Acceso.tsx` (login real), `web/src/components/shell/Estado.tsx` y `Shell.tsx` (el modo sale del rol cuando `DATA_SOURCE=supabase`), `web/src/mocks/campanas.ts` (el catálogo de departamentos pasa a `dominio/`).
- **Dependencias nuevas:** `@supabase/supabase-js`, `@supabase/ssr`, `zod` y `vitest`.
- **Configuración:** `.env.example` en la raíz y en `web/` (solo nombres de variables), `web/.gitignore` (permitir `.env.example`), `openspec/config.yaml` (apunta a esta rama), `CONTRIBUTING.md` y la skill `trafiker-flujo-git`.
- **Cómo encaja con el radar general:** esta es la base común que pide `CLAUDE.md`. Medios, notas y hechos se guardan una sola vez para todos. Cada radar guarda solo su filtro (la parte privada, en tablas aparte) y el resultado de aplicarlo. Las tendencias que ve cualquiera son agregadas y nunca muestran la estrategia de un cliente.
