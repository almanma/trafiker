# Cómo trabajamos en Trafiker

## Ramas
- `main` está **siempre estable**: nunca se hace push directo a `main`.
- Cada cambio va en su propia rama, con un prefijo:
  - `feat/...` para funcionalidad nueva (ej. `feat/recolector-rss`)
  - `fix/...` para corregir errores (ej. `fix/fechas-gdelt`)
  - `docs/...` para documentación (ej. `docs/readme-instalacion`)

```bash
git switch main && git pull          # parte de main actualizado
git switch -c feat/mi-cambio         # crea la rama
```

## Especificaciones (OpenSpec)
Todo cambio de lógica o funcionalidad se escribe antes de programarlo, con [OpenSpec](https://openspec.dev).

Instalación, una vez por computador (requiere Node 22.20 o más nuevo):
```bash
npm install -g @fission-ai/openspec@latest
openspec config set telemetry.enabled false   # el proyecto es privado
```
Las skills de Claude Code (`/openspec-*`) ya vienen en el repo, en `.agents/skills/` y `.claude/skills/`. Si faltan o se desactualizan: `openspec update`.

Ciclo de un cambio, en la misma rama y el mismo PR:

| Paso | En Claude Code | Qué pasa |
|---|---|---|
| 1. Explorar | `/openspec-explore` | Se piensa la idea, sin tocar código. |
| 2. Proponer | `/openspec-propose` | Crea `openspec/changes/<nombre>/`: `proposal.md`, `specs/`, `design.md` y `tasks.md`. Se sube como PR en borrador. |
| 3. Revisar | — | La autora (y la otra persona, si quiere) lee y ajusta la propuesta. |
| 4. Aplicar | `/openspec-apply-change` | Se programa y se marcan las casillas de `tasks.md`. |
| 5. Archivar | `/openspec-archive-change` | Los requisitos pasan a `openspec/specs/` y la carpeta se mueve a `openspec/changes/archive/`. Se hace antes del merge. |

Comandos útiles: `openspec list` (cambios en curso), `openspec show <nombre>`, `openspec validate --all`.

Se puede saltar OpenSpec en arreglos pequeños sin cambio de comportamiento: erratas, estilos o dependencias.

## Variables de entorno
Las claves nunca van en git ni en el chat. Cada carpeta tiene un `.env.example` con los **nombres** de las variables. Cópialo y pon los valores en la copia, que git ignora:
- `web/.env.example` → `web/.env.local` (la app web)
- `.env.example` → `.env` (la recolección y el análisis)

| Variable | Dónde | Qué es | ¿Llega al navegador? |
|---|---|---|---|
| `DATA_SOURCE` | `web/` | De dónde lee la app: `mocks` (datos de ejemplo, el valor por defecto) o `supabase`. | No |
| `NEXT_PUBLIC_SUPABASE_URL` | `web/` | Dirección de la base de datos. En local la da `supabase status`. | Sí: no es secreta |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `web/` | Llave pública. Solo deja hacer lo que permiten las reglas de la base (RLS). | Sí: no es secreta |
| `SUPABASE_SERVICE_ROLE_KEY` | `web/` y raíz | Llave del servidor. **Se salta las reglas de la base**: solo la usa código de servidor. | **Nunca** |
| `SUPABASE_URL` | raíz | Dirección de la base de datos, para la recolección y el análisis. | No |
| `GOOGLE_FACTCHECK_API_KEY` | raíz | Google Fact Check Tools, para buscar verificaciones. | No |

Ambientes:
- **Local:** valores de `supabase status`, después de `supabase start`.
- **Vercel (previews y producción):** mientras no se conecte el proyecto remoto, `DATA_SOURCE=mocks` y sin llaves de Supabase.

## Base de datos (Supabase)
La base corre primero en tu computador, dentro de Docker. Todo se hace desde la raíz del repo.

```bash
supabase start      # arranca la base local (Docker tiene que estar abierto)
supabase db reset   # borra la base local y la arma de nuevo con todas las migraciones y el seed
supabase status     # direcciones y llaves locales (van en web/.env.local, nunca en el chat)
supabase stop       # la apaga
```
Studio, el panel para mirar las tablas, queda en http://127.0.0.1:54323.

### Migraciones
Una **migración** es un archivo SQL en `supabase/migrations/` con un paso de la construcción de la base. Se aplican en orden, según la fecha y hora que lleva el nombre.

- **Una por tema.** Ejemplo: `20261211205135_radar.sql`. Se crea con `supabase migration new <tema>`, o a mano con el mismo formato (`AAAAMMDDHHMMSS_tema.sql`, hora UTC).
- **Nunca se edita una migración que ya está en `main`.** Para cambiar algo, se escribe una migración nueva que lo cambie. En las de tu rama, mientras el PR esté abierto, sí puedes editarlas.
- **Antes de abrir el PR,** corre `supabase db reset`: tiene que terminar sin errores.
- **Si los dos crean migraciones a la vez,** gana el orden de las fechas. Después de hacer rebase sobre `main`, vuelve a correr `supabase db reset`. Si tu migración depende de una de la otra persona y quedó antes en el orden, renómbrala con una hora más nueva.

### Qué lleva toda tabla nueva
- `alter table ... enable row level security;` en la misma migración. **RLS** son las reglas que la base revisa en cada consulta («esta persona solo ve estas filas»). Sin reglas, nadie fuera del servidor ve nada.
- `id uuid primary key default gen_random_uuid()`, salvo los catálogos con código legible.
- `created_at` y, si la tabla se edita, `updated_at` con el trigger `private.set_updated_at()`.
- Si guarda algo privado de un radar (palabras clave, postura, relaciones o marcas), va en **una tabla aparte**, nunca como columna de una tabla que lee el cliente.
- Si suma una sección o función de la vista, o un territorio, agrega su fila con una migración. `npm test` revisa que coincida con `catalogo.ts` y con `dominio/territorios.ts`.

### Datos de ejemplo y cuentas de prueba
`supabase db reset` carga, después de las migraciones, dos archivos:

- **`supabase/seed.sql`**, escrito a mano: la agencia, los dos clientes de ejemplo y tres **cuentas de prueba** (administradora, cliente A y cliente B). Los correos y las contraseñas están al comienzo del archivo. Solo existen en tu base local: no sirven en el proyecto remoto y no se suben allá.
- **`supabase/seeds/ejemplo.sql`**, **generado**: medios, hechos, verificaciones, ideas, tendencias y los dos radares, sacados de los mocks de la web. Qué hecho entra a cada radar se calcula con el mismo criterio de la app. No se edita a mano: si cambian los mocks, se regenera desde `web/`:
  ```bash
  npm run seed:generar
  ```
  y luego `supabase db reset`. Si cambian las cifras, se actualiza también `supabase/tests/seed.test.sql`.

Todo lo de ejemplo va marcado (`es_ejemplo`, `linea_es_ejemplo`). Nunca se mezclan datos reales con el seed.

### Pruebas de la base
```bash
supabase test db    # corre las pruebas pgTAP de supabase/tests/ (permisos, base común y sus escenarios, registro de cambios y seed)
```
Si tocas una regla de permisos, agrega o ajusta su prueba en el mismo PR.

Las pruebas del repositorio de Supabase (`web/src/datos/`) y del cálculo del criterio en el servidor (`web/src/servicios/`) entran con las cuentas de prueba a la base local. No corren con `npm test`; se corren aparte, con la base arrancada:
```bash
cd web && npm run test:base
```

### De dónde lee la web
Las pantallas no leen los mocks ni la base directamente: piden los datos a un **repositorio** (`web/src/datos/`). `DATA_SOURCE` en `web/.env.local` decide cuál:

- `mocks` (o vacío): los datos de ejemplo de siempre. Es lo que usa Vercel.
- `supabase`: la base, consultando como la cuenta con sesión. La base solo entrega lo que sus reglas le permiten ver.

Para probar la app con la base local y login de verdad, pon `DATA_SOURCE=supabase` en `web/.env.local` (o arranca con `DATA_SOURCE=supabase npm run dev`) y entra con una de las cuentas de prueba de `supabase/seed.sql`. Con sesión, el modo administrador o usuario sale del rol de la cuenta. Sin sesión, toda pantalla lleva a `/login`. Los escenarios de acceso se prueban con:
```bash
npm run probar:acceso    # con la app corriendo en modo supabase (BASE=http://localhost:3002 para otro puerto)
```

Para comparar Hoy entre las dos fuentes (mismos hechos, orden y nivel, a 1280 y 360 px), corre la app primero con mocks y después con supabase, y en cada caso:
```bash
FUENTE=mocks npm run probar:hoy      # guarda capturas/hoy-mocks.json
FUENTE=supabase npm run probar:hoy   # guarda capturas/hoy-supabase.json, revisa qué baja al navegador y compara
```

Los demás escenarios de pantalla de las specs («Entró por…» en cada modo, enlaces de fuente, paleta y atajos sin lo apagado, «Configurar vista», cambiar de radar, radar sin coincidencias y selector del cliente):
```bash
FUENTE=mocks npm run probar:escenarios      # con la app en modo mocks
FUENTE=supabase npm run probar:escenarios   # con la app en modo supabase; crea un radar vacío de prueba y lo borra al final
```

Con `DATA_SOURCE=supabase`, los radares todavía no se guardan en la base desde la app: crear o cambiar uno muestra un aviso y no cambia nada.

Los clientes de Supabase están en `web/src/lib/supabase/`. El de administrador (`admin.ts`) usa la service role y lleva `import "server-only"`: si un componente del navegador lo importa, `npx next build` falla.

### Tipos de TypeScript
Después de cambiar el esquema, regenera los tipos y haz commit del archivo:
```bash
supabase gen types typescript --local > web/src/lib/db/database.types.ts
```
Si el comando se queda esperando después de escribir el archivo, ciérralo con Ctrl + C.

## Commits (Conventional Commits)
Formato: `tipo: descripción corta en minúscula`

| Tipo | Cuándo | Ejemplo |
|---|---|---|
| `feat:` | algo nuevo | `feat: leer feeds de medios.yaml` |
| `fix:` | corrige un error | `fix: quitar duplicados por URL canónica` |
| `docs:` | solo documentación | `docs: explicar variables de .env` |
| `chore:` | mantenimiento | `chore: actualizar dependencias` |
| `refactor:` | reorganiza sin cambiar el resultado | `refactor: separar parser de GDELT` |

Un commit = un cambio con sentido propio.

## Pull Requests
```bash
git push -u origin feat/mi-cambio    # sube la rama
gh pr create --fill                  # abre el PR con el título/cuerpo del commit
gh pr view --web                     # revísalo en GitHub
gh pr merge --squash --delete-branch # al aprobarlo: une a main y borra la rama
git switch main && git pull          # trae main actualizado
```

Antes de pedir revisión: ningún `.env`, clave ni dato de `data/` o `reportes/` en el diff.

## Ver una rama sin bajarla (previews de Vercel)
Vercel publica cada rama que se sube a GitHub en su propio enlace. Así se revisa el trabajo de la otra persona en el navegador, sin `git switch` ni `npm run dev`.

- **En el PR:** el bot de Vercel deja un comentario con el enlace **Preview**, y en la página del PR aparece el botón *View deployment*. Cada push nuevo a la rama actualiza ese enlace.
- **Desde la terminal:** `gh pr view <número> --comments` muestra el comentario de Vercel con el enlace.
- **Enlace fijo de la rama:** `https://trafiker-git-<rama>-atraffic.vercel.app` siempre muestra el último push de esa rama (las `/` del nombre se vuelven `-`). Ej.: `alejo/feat-interfaz-visual` → `https://trafiker-git-alejo-feat-interfaz-visual-atraffic.vercel.app`.
- **`main` es producción:** al unir un PR, Vercel publica `main` en `https://trafiker.vercel.app`.
- **Quién los ve:** los previews piden iniciar sesión en Vercel con una cuenta del equipo `atraffic`. Ojo: en el plan gratis (Hobby) el enlace de producción `trafiker.vercel.app` **es público**.

Configuración en Vercel (equipo `atraffic`, proyecto `trafiker`): **Root Directory = `web`**, rama de producción `main`, conectado a GitHub. El resto está en `web/vercel.json`.

## Versiones (SemVer: `vMAYOR.MENOR.PARCHE`)
- **PARCHE** (`v0.1.1`): correcciones.
- **MENOR** (`v0.2.0`): funcionalidad nueva compatible.
- **MAYOR** (`v1.0.0`): cambios que rompen lo anterior. Mientras estemos en `0.x`, el proyecto es piloto.

Hitos previstos:
- `v0.1.0`: primer prototipo del reporte diario.

Publicar una versión (siempre desde `main` actualizado):
```bash
git switch main && git pull
git tag -a v0.1.0 -m "v0.1.0: primer prototipo del reporte diario"
git push origin v0.1.0
gh release create v0.1.0 --title "v0.1.0" --notes "Qué cambió: ..."
```
Las notas del release listan los cambios desde la versión anterior (`gh release create --generate-notes` las arma a partir de los PR).

## Protección de `main`
Regla: no hay push directo a `main`; todo entra por PR. Si el plan de GitHub lo permite, se refuerza en Settings > Branches.
