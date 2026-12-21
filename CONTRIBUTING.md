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
| `ANTHROPIC_API_KEY` | `web/` | Clave de la consola de Anthropic, para clasificar las noticias con IA en `npm run recolectar`. No hace falta si iniciaste sesión con `ant auth login`. | **Nunca** |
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

- **`supabase/seed.sql`**, escrito a mano: la agencia, los dos clientes de ejemplo y cuatro **cuentas de prueba**: dos administradoras, el cliente A y el cliente B. La primera administradora es la responsable de calibrar los dos radares de ejemplo; la segunda sirve para probar lo que ve otra administradora del equipo. Los correos y las contraseñas están al comienzo del archivo. Solo existen en tu base local: no sirven en el proyecto remoto y no se suben allá.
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

Las pruebas del repositorio de Supabase (`web/src/datos/`) y de los servicios del servidor (`web/src/servicios/`: el criterio, guardar radares, los logos, las marcas de Calibrar, las ideas, los medios y la recolección) entran con las cuentas de prueba a la base local. No corren con `npm test`; se corren aparte, con la base arrancada:
```bash
cd web && npm run test:base
```
Los archivos de estas pruebas corren uno detrás de otro (`--no-file-parallelism`): comparten la misma base y algunos la cambian un momento (agregan un actor, archivan un radar) antes de dejarla como estaba.

### De dónde lee la web
Las pantallas no leen los mocks ni la base directamente: piden los datos a un **repositorio** (`web/src/datos/`). `DATA_SOURCE` en `web/.env.local` decide cuál:

- `mocks` (o vacío): los datos de ejemplo de siempre. Es lo que usa Vercel.
- `supabase`: la base, consultando como la cuenta con sesión. La base solo entrega lo que sus reglas le permiten ver.

Hoy, Matriz, Verificación, Tendencias, Medios, Ideas, Calibrar, la ficha de una nota (`/noticia/[id]`), el panel lateral de la noticia y la paleta ⌘K leen todas del repositorio y muestran **solo las notas que entraron al radar activo**. La regla para elegir esas notas es una sola (`notasDelRadar`, en `web/src/dominio/seleccion.ts`). Con la base, además, el servidor decide qué viaja:

- Una sección o función apagada para un cliente no llega a su navegador. Por ejemplo, con «Google Trends» apagada, sus series no se envían.
- La ficha de una nota que no entró a su radar responde «no existe».
- Cada página resuelve primero qué radar leer y después pide sus datos. Así, nunca muestra los datos de otro radar del mismo cliente.

Una pantalla nueva sigue el mismo patrón: en su `page.tsx` (servidor), `pedidoDePantalla()` (`web/src/datos/pedido.ts`) da el repositorio y las opciones de lectura (radar y rol). Con eso se pide el método de la pantalla. Si devuelve `null` (sección apagada o sin radar), se muestra `SinDatosDePantalla`. La vista (cliente) recibe los datos por props.

Para probar la app con la base local y login de verdad, pon `DATA_SOURCE=supabase` en `web/.env.local` (o arranca con `DATA_SOURCE=supabase npm run dev`) y entra con una de las cuentas de prueba de `supabase/seed.sql`. Con sesión, el modo administrador o usuario sale del rol de la cuenta. Sin sesión, toda pantalla lleva a `/login`. Los escenarios de acceso se prueban con:
```bash
npm run probar:acceso    # con la app corriendo en modo supabase (BASE=http://localhost:3002 para otro puerto)
```

Para comparar Hoy entre las dos fuentes (mismos hechos, orden y nivel, a 1280 y 360 px), corre la app primero con mocks y después con supabase, y en cada caso:
```bash
FUENTE=mocks npm run probar:hoy      # guarda capturas/hoy-mocks.json
FUENTE=supabase npm run probar:hoy   # guarda capturas/hoy-supabase.json, revisa qué baja al navegador y compara
```

Los demás escenarios de pantalla de las specs («Entró por…» en cada modo, enlaces de fuente, paleta y atajos sin lo apagado, «Configurar vista», cambiar de radar, radar sin coincidencias, selector del cliente, guardar, archivar y crear radares, y lo que guardan Calibrar, Ideas y Medios):
```bash
FUENTE=mocks npm run probar:escenarios      # con la app en modo mocks
FUENTE=supabase npm run probar:escenarios   # con la app en modo supabase; crea radares, ideas, marcas y medios de prueba y los borra al final
```

Para comparar Matriz, Verificación, Tendencias, Medios, Ideas y Calibrar entre las dos fuentes (como administrador y como usuario, a 1280 y 360 px), igual que con Hoy. Con supabase revisa también que lo apagado no viaje: entra como cliente A, y apaga un momento «Google Trends» y la deja como estaba.
```bash
FUENTE=mocks npm run probar:pantallas      # guarda capturas/pantallas-mocks.json
FUENTE=supabase npm run probar:pantallas   # guarda capturas/pantallas-supabase.json, revisa lo apagado y compara
```

### Guardar radares
Con `DATA_SOURCE=supabase`, crear, cambiar, archivar y restaurar un radar se guarda en la base, para todo el equipo. Con `mocks`, se guarda en el `localStorage` del navegador, como antes. Las pantallas funcionan igual con las dos fuentes.

- **«Configurar vista» edita un borrador.** Nada se guarda hasta pulsar «Guardar cambios». Mientras tanto se ve «Cambios sin guardar» y el botón «Descartar». Si intentas cambiar de radar, ir a otra pantalla o cerrar la pestaña, la app pregunta antes.
- **Calibrar no usa borrador:** «Aplicar» y «Deshacer» se guardan en el acto.
- **Al guardar se recalcula Hoy** del radar (las notas que entran). Si el recálculo falla, el radar queda guardado y la app avisa «Guardado, pero Hoy todavía no se actualizó».
- **Dos administradoras a la vez:** cada radar tiene una versión (`updated_at`). Si otra persona guardó después de que abriste el radar, tu guardado no pisa el suyo: aparece «Otra persona guardó este radar mientras lo editabas» con «Cargar la versión guardada».
- **Archivar en vez de borrar.** «Archivar» esconde el radar del selector y de sus clientes, sin borrar nada (tampoco las marcas de calibración). Se recupera en «Radares archivados» → «Restaurar». La app no borra radares. Con `mocks`, el radar de ejemplo de la app no se archiva.
- **Cada radar es de un cliente.** Con la base, el paso «Acceso y vista» del asistente pide elegir un cliente de la agencia o crear uno nuevo. Con `mocks` no hay clientes.

Por dentro:

- **La base guarda el radar completo de una vez** con la función `public.guardar_radar(p_radar, p_version)` (migración `…_guardar_radar.sql`). Corre con los permisos de quien llama, así que las reglas RLS deciden. Solo cambia las filas que cambiaron, para que el registro de cambios diga lo que pasó de verdad. Responde `TRC01` si la versión no coincide (conflicto) y `TRV01` si un tema, medio o territorio no está en el catálogo.
- **Antes de enviarlo,** `web/src/dominio/radarGuardado.ts` convierte el radar de la pantalla al formato de la base y lo revisa con `zod`.
- **Las acciones del servidor** (`guardarRadar`, `archivarRadar`, `restaurarRadar`, `crearCliente`) están en `web/src/servicios/acciones.ts`, y su lógica en `web/src/servicios/radares.ts`. Responden `conflicto`, `sin-permiso`, `invalido` o `fallo`, y la pantalla convierte cada motivo en un aviso.
- **Los temas del asistente vienen de una migración** (`…_temas.sql`): los 30, con su grupo. Si agregas un tema en `web/src/app/onboarding/opciones.ts`, agrégalo también con una migración; `npm test` revisa que coincidan.

### Calibrar, Ideas y Medios
Con `DATA_SOURCE=supabase`, estas tres pantallas guardan en la base, para todo el equipo. Con `mocks`, siguen como antes: las marcas en el `localStorage` del navegador, y las ideas y los medios agregados solo en la memoria de la página («Solo en esta sesión»).

| Pantalla | Qué guarda (con la base) | Quién puede |
|---|---|---|
| Calibrar criterio | Una marca por nota y por radar, con quién la puso y cuándo (`calibration_marks`) | Solo la **responsable de calibrar** del radar |
| Ideas | Mover una idea de columna; crear una con «Convertir en idea» (`content_ideas`) | Una administradora del radar, o un cliente si su radar tiene prendidas «Ideas» y «Convertir en idea» (el cliente solo crea y mueve) |
| Medios | Agregar un medio al catálogo común y validar su línea editorial (`media`) | Solo una administradora de la agencia |

- **La responsable de calibrar.** Cada radar tiene una, guardada en `radar_calibration`, una tabla que un cliente no puede leer. Al crear un radar es quien lo creó. Se cambia en «Configurar vista» → «Responsable de calibrar» y se guarda con «Guardar cambios». Las demás administradoras ven las marcas y las cifras, pero no marcan ni aplican ajustes. Si cambia la responsable, las marcas se quedan con el radar.
- **Cambia en el acto y vuelve atrás si falla.** Marcar, mover una idea y validar una línea se ven en el momento y después se guardan. Si la base no responde, la pantalla vuelve a como estaba y avisa. Agregar un medio, en cambio, espera la respuesta antes de cerrar el diálogo, porque puede ser un repetido («Ya hay un medio con ese nombre o ese feed»).
- **La base arma lo que no debe inventarse.** «Convertir en idea» usa `public.convertir_en_idea(radar, nota)`, que toma el titular y el primer dato clave de la noticia con su fuente: el navegador solo dice qué noticia. Agregar un medio usa `public.agregar_medio(...)`, que deja la línea «a validar». Al validar una línea, un trigger guarda quién y cuándo, y una línea de ejemplo deja de serlo.
- **«Convertir en idea» viene apagada en los radares nuevos.** La administradora la prende en «Configurar vista» cuando quiera dársela a un cliente. Los radares de ejemplo la tienen prendida.
- **Por dentro:** las acciones del servidor (`marcarNota`, `moverIdea`, `convertirEnIdea`, `agregarMedio`, `validarLinea`) están en `web/src/servicios/acciones.ts`, y su lógica en `web/src/servicios/calibracion.ts`, `ideas.ts` y `medios.ts`. Las pruebas contra la base están en `web/src/datos/escrituras.integracion.test.ts` y en `supabase/tests/escrituras.test.sql`.

Para probarlas a mano con la base, entra con `admin@trafiker.test` (responsable de los dos radares de ejemplo) y con `admin-2@trafiker.test` (otra administradora) en dos navegadores: lo que marque, mueva o valide una aparece en la otra al recargar.

### Recolección real
`npm run recolectar` (en `web/`) trae las noticias reales a la base **local**. Lo arma `web/scripts/recolectar.ts`, que llama a `correrRecoleccion()` de `web/src/servicios/recoleccion.ts`. Usa la llave de servidor de `web/.env.local` y nunca corre en el navegador ni en Vercel.

Una corrida tiene cuatro pasos:
1. **Leer** cada medio activo del catálogo según su tipo (`web/src/recoleccion/fuentes/`): RSS, Google News o GDELT. Las notas nuevas entran a `articles` (la base reconoce un enlace repetido, aunque traiga `?utm_source`) y cada medio deja su fila en `ingestion_runs`, que es lo que muestra la pantalla Medios. Un medio que falla no frena a los demás.
2. **Retirar las líneas de ejemplo**, la primera vez que al menos un medio se lee bien (`retirar_lineas_de_ejemplo()`). Queda en el registro de cambios.
3. **Clasificar** las notas pendientes (`web/src/servicios/clasificacion.ts`) en lotes de 40, con el clasificador de `web/src/recoleccion/clasificador-claude.ts`. A la IA solo se le envían las notas (medio, titular, extracto, fecha), los hechos de los últimos 2 días y los catálogos de temas y territorios: nada de radares ni de clientes. Lo que responde lo revisa `validarLote()` (`web/src/dominio/clasificacion.ts`) antes de guardarlo con `guardar_lote_clasificado()`, todo o nada.
4. **Recalcular** los radares reales, con el mismo criterio de siempre.

**El costo de cada corrida** queda en `ai_runs` (modelo, tokens, costo estimado en USD, hechos creados y actualizados, notas pendientes). Solo lo leen las administradoras. Para verlo en la base local:
```bash
docker exec -i supabase_db_trafiker psql -U postgres -c "select inicio, modelo, tokens_entrada, tokens_salida, costo_usd, hechos_creados, notas_pendientes, error from ai_runs order by inicio desc limit 10"
```
Es una estimación con los precios de `web/src/recoleccion/precios.ts`: la factura real la da Anthropic.

**Revisarlo sin red ni IA.** Dos variables cambian las piezas por unas de prueba:
```bash
RECOLECTAR_FUENTES=prueba RECOLECTAR_CLASIFICADOR=prueba npm run recolectar
```
- `RECOLECTAR_FUENTES=prueba`: dos notas inventadas por medio, con enlaces en `prueba-recolectar.example`, en vez de leer los medios. Así no retira las líneas de ejemplo.
- `RECOLECTAR_CLASIFICADOR=prueba`: un clasificador sin IA que no gasta tokens.

Esas notas sí quedan en la base: bórralas con `supabase db reset` o a mano (`delete from articles where url like 'https://prueba-recolectar.example/%'`, y los hechos reales que crearon).

**Pruebas.** Los lectores y la revisión de veracidad tienen pruebas de Vitest sin red (`npm test`), con feeds inventados en `web/src/recoleccion/fuentes/ejemplos/`. Guardar, clasificar y la corrida completa se prueban contra la base con `npm run test:base`, con un lector y un clasificador de prueba. Esas pruebas se niegan a correr si la base ya tiene notas reales pendientes, para no clasificar noticias de verdad con el clasificador de prueba.

**Volver a la base de ejemplo:** `supabase db reset`. Borra las noticias reales, los hechos, el registro de costos y todo lo que hayas cambiado en la base local.

### Logos
Los logos de los clientes van en la **carpeta privada `logos`** de Supabase Storage (migración `…_logos.sql`): como máximo 150 KB, y solo PNG, JPG o WebP.

- Cada logo queda en `logos/<id del radar>/logo.<ext>`, y `radars.logo_path` apunta ahí. Nunca se guarda la imagen dentro de la fila.
- Solo una administradora de la agencia del radar sube, cambia o borra su logo. Lo ven quienes ven el radar: el cliente B no puede bajar el logo del radar de A aunque tenga la dirección.
- La app muestra el logo con una **dirección firmada** que vence en una hora. Se pide de nuevo cada vez que se leen los radares (al cargar o refrescar la página).
- Con `mocks`, el logo sigue dentro del `localStorage`.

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
