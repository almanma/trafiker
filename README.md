# Trafiker

Radar diario de noticias y tendencias políticas en Colombia, con IA. Proyecto privado de uso interno.

Cada madrugada recolecta notas de medios colombianos, las agrupa por hecho, detecta temas que suben, marca datos dudosos cruzando con fact-checkers (siempre con enlace a la fuente) y genera un resumen en Markdown con ideas de contenido para el día.

## Cómo correrlo

> En construcción: los scripts llegan en los próximos pasos.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # y completa las claves en .env
python scripts/recolectar.py   # → data/AAAA-MM-DD.json
python scripts/reportar.py     # → reportes/AAAA-MM-DD.md
```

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

### Pruebas

```bash
cd web
npm test                     # pruebas de la web
npm run test:base            # repositorio y criterio contra la base local (necesita supabase start)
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
