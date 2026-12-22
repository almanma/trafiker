# Trafiker

Radar diario de noticias y tendencias políticas en Colombia, con IA. Proyecto privado de uso interno.

Cada madrugada recolecta notas de medios colombianos, las agrupa por hecho, detecta temas que suben, marca datos dudosos cruzando con fact-checkers (siempre con enlace a la fuente) y genera un resumen en Markdown con ideas de contenido para el día.

## Cómo correrlo

Hoy todo corre en tu computador: la web, la base de datos local y la recolección de noticias reales.

1. Arranca la web con la base local (ver «La web con la base local», más abajo).
2. Trae las noticias reales con `npm run recolectar` (ver «Noticias reales»).

El reporte diario en Markdown y las ideas del día llegan en un cambio posterior.

## La web y la base de datos local

La web (`web/`) puede leer de dos fuentes, según `DATA_SOURCE`:

- `mocks` (por defecto): los datos de ejemplo del código. No necesita base de datos ni cuenta. Es lo que usa Vercel.
- `supabase`: una base de datos local, con cuentas, permisos y los mismos datos de ejemplo.

### Solo la web, con datos de ejemplo

```bash
cd web
npm install
npm run dev                  # http://localhost:3000
```

### La web con la base local

Necesitas [Docker Desktop](https://www.docker.com/products/docker-desktop/) abierto y la [CLI de Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started).

1. Arranca la base (desde la raíz del repo). La primera vez descarga varias imágenes y tarda unos minutos:
   ```bash
   supabase start
   ```
2. Crea las tablas y carga los datos de ejemplo. Borra lo que haya en la base local y la deja como en el repo:
   ```bash
   supabase db reset
   ```
   Corre las migraciones de `supabase/migrations/`, después `supabase/seed.sql` (la agencia, dos clientes y cuatro cuentas de prueba) y `supabase/seeds/ejemplo.sql` (las notas, hechos y radares de ejemplo).
3. Crea `web/.env.local` con las llaves de la base local, sin copiarlas a mano:
   ```bash
   supabase status -o env | sed -n 's/^API_URL=/NEXT_PUBLIC_SUPABASE_URL=/p; s/^ANON_KEY=/NEXT_PUBLIC_SUPABASE_ANON_KEY=/p; s/^SERVICE_ROLE_KEY=/SUPABASE_SERVICE_ROLE_KEY=/p' > web/.env.local
   echo "DATA_SOURCE=supabase" >> web/.env.local
   ```
   Si `supabase` se queda esperando después de terminar, ciérralo con Ctrl + C. Las llaves no se pegan en el chat ni se suben a git.
4. Arranca la web y entra con una de las cuentas de prueba. Los correos y las contraseñas están al principio de `supabase/seed.sql`:
   ```bash
   cd web && npm run dev
   ```
   - `admin@trafiker.test`: administradora, ve los dos radares y todo lo privado. Es la responsable de calibrar los dos radares.
   - `admin-2@trafiker.test`: segunda administradora. Ve lo mismo, pero en «Calibrar criterio» solo mira, porque no es la responsable.
   - `cliente-a@trafiker.test`: cliente del radar de Bogotá.
   - `cliente-b@trafiker.test`: cliente del radar de Antioquia.

Para volver a los datos de ejemplo del código, cambia `DATA_SOURCE=mocks` en `web/.env.local` y reinicia `npm run dev`. Para apagar la base: `supabase stop`.

### Noticias reales

`npm run recolectar` lee los medios activos del catálogo (RSS, Google News y GDELT), guarda las notas nuevas en la base local, las agrupa en hechos con IA (Claude Haiku 5.5) y recalcula los radares reales. Los radares de ejemplo no cambian: cada radar ve solo su tipo de notas.

1. **Conecta la IA, una sola vez.** Elige una de estas dos formas:
   - Inicia sesión en la consola de Anthropic con `ant auth login` (es una cuenta distinta de claude.ai y no hace falta crear una clave). La herramienta `ant` se instala aparte.
   - O crea una clave en la consola de Anthropic y agrégala a `web/.env.local` como `ANTHROPIC_API_KEY=…`. Nunca la pegues en el chat ni la subas a git.

   Si Claude Code te avisa que su propio inicio de sesión (`/login`) está por vencer, haz `/login` antes de seguir.
2. **Corre la recolección**, con Docker y la base local prendidos:
   ```bash
   cd web && npm run recolectar
   ```
   Al final muestra un resumen: medios leídos, notas nuevas, hechos creados, medios con error y costo estimado de la IA. Sin la IA conectada, recolecta y guarda igual, y el resumen dice cómo conectarla.
3. **Crea un radar real** en «Configurar campaña / radar». Los radares nuevos son reales y toman solo notas reales.

Reglas de la recolección:
- Cada medio se lee una vez por corrida, aunque lo sigan varios radares. GDELT se consulta con 5 segundos entre petición y petición.
- Una nota no entra dos veces. Como máximo se crean 200 hechos nuevos por día; lo que falte queda para la próxima corrida.
- La IA solo agrupa y clasifica. El titular y el resumen de cada hecho salen de sus notas, y el código descarta cualquier actor o dato que no esté escrito en ellas.
- Con la primera recolección real, las líneas editoriales de ejemplo vuelven a «a validar». Las que validaste no se tocan.
- Los RSS de El Tiempo y de Google News son solo para uso personal no comercial: únicamente en este piloto interno.

`supabase db reset` vuelve a la base de ejemplo y **borra las noticias reales** y todo lo que hayas cambiado en la base local. Los detalles (costo, pruebas, cómo revisarlo sin red) están en `CONTRIBUTING.md`, en «Recolección real».

### Pruebas

```bash
cd web
npm test                     # pruebas de la web
npm run test:base            # repositorio, criterio y recolección contra la base local (necesita supabase start)
cd .. && supabase test db    # permisos y reglas de la base (pgTAP)
```

Las pruebas de pantalla con la app corriendo (`probar:acceso`, `probar:hoy`, `probar:escenarios`) están en `CONTRIBUTING.md`.

## Estructura

```
trafiker/
├── CLAUDE.md        reglas del proyecto (memoria para Claude)
├── config/          fuentes (medios.yaml), temas y verificación
├── openspec/        especificaciones: cómo funciona Trafiker y cambios en curso
├── supabase/        base de datos: migraciones, datos de ejemplo (seed) y pruebas de permisos
├── web/             la app web (Next.js)
├── scripts/         recolección y reporte
├── data/            notas crudas por día (ignorado en git)
└── reportes/        resúmenes diarios (ignorado en git)
```
