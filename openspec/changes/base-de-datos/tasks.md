# Tasks

Todo corre primero en la **base local** (Supabase en Docker). Nada sube al proyecto remoto dentro de estas tareas. Antes de instalar dependencias o de arrancar Docker, hay que pedir el OK de Majo, como dice `CLAUDE.md`.

## 1. Preparación

- [x] 1.1 Traer a esta rama la configuración de Supabase que está en `majo/feat-supabase-db` (`supabase/config.jsonc`, `supabase/.gitignore` y el ajuste de `web/.gitignore` para permitir `.env.example`). Verificar con `git status` que `supabase/` ya no aparece sin seguimiento, salvo `supabase/.temp`.
- [x] 1.2 Revisar con `gh pr list` y `gh pr diff --name-only` que ningún PR abierto de Alejandro toque `VistaHoy.tsx`, `Estado.tsx`, `Shell.tsx` o `web/src/lib/`, y avisarle que este cambio los va a tocar. Verificar que el aviso quedó como comentario en el PR de este cambio.
- [x] 1.3 Con OK de Majo, instalar en `web/` `@supabase/supabase-js`, `@supabase/ssr` y `zod`, y como dependencia de desarrollo `vitest` (versión 4: la 5 pide tipos de Node 22 y el proyecto usa los de Node 20). Verificar que `npm run lint` y `npx next build` siguen pasando.
- [x] 1.4 Crear `.env.example` en la raíz y en `web/`, solo con nombres de variables (en `web/`: `DATA_SOURCE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`; en la raíz, para la recolección: `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`), y explicar cada una en `CONTRIBUTING.md`: qué es, en qué ambiente se usa y cuál nunca va al navegador. Verificar que ningún `.env.example` tiene valores.
- [x] 1.5 Con OK de Majo, arrancar la base local con `supabase start`. Verificar que Supabase Studio abre en `http://127.0.0.1:54323`.

## 2. Red de seguridad para la lógica del criterio

- [x] 2.1 Mover `web/src/lib/criterio.ts` y `web/src/lib/calibracion.ts` a `web/src/dominio/`, junto con el catálogo de departamentos que hoy está en `mocks/campanas.ts`, sin cambiar su comportamiento. Verificar que `npx next build` pasa y que Hoy, Tendencias y Calibrar se ven igual que antes.
- [x] 2.2 Escribir pruebas con Vitest del criterio: coincidencia por nombre, otros nombres, actor, tema y palabra clave; notas nacionales; nivel; orden; y el texto de «Entró por…» en las versiones de administrador y de usuario. Verificar que `npx vitest run` pasa y que la versión de usuario nunca contiene la palabra clave.
- [x] 2.3 Escribir pruebas con Vitest de la calibración: medir, sugerir y aplicar un ajuste, incluido el caso «8 de 10» de la spec y el caso sin marcas. Verificar que `npx vitest run` pasa.

## 3. Modelo de datos

- [x] 3.1 Crear la migración de tenencia y catálogos: `organizations`, `clients`, `profiles`, `memberships` (con el `check` que impide mezclar agencia y cliente), `territories`, `topics` y `view_elements`, todas con RLS activado y sin reglas todavía. Verificar con `supabase db reset` que corre limpio.
- [x] 3.2 Crear la migración del radar: `radars` y sus tablas `radar_*`, con las privadas (`radar_strategy`, `radar_keywords` y `radar_actor_relations`) separadas, como dice D1. Verificar con `supabase db reset` y comprobar que la postura de más de 500 caracteres se rechaza.
- [x] 3.3 Crear la migración de fuentes: `media` (línea editorial `a_validar` por defecto), `ingestion_runs`, `articles` (URL limpia única, extracto de máximo 500 caracteres y sin columna de texto completo) y la vista `media_health`. Verificar con `supabase db reset` que una URL repetida con `?utm_source=` no crea otra nota y que un artículo sin URL se rechaza.
- [x] 3.4 Crear la migración de análisis: `stories` y sus tablas hijas, `radar_story_matches`, `radar_match_reasons`, `claims`, `fact_checks`, `trend_points` y la vista `radar_weekly_counts`, con las fechas de hechos en hora de Colombia. Verificar con `supabase db reset` y con una consulta que una nota de las 11:30 p. m. hora de Bogotá cae en su día.
- [x] 3.5 Crear la migración de salida y auditoría: `briefs`, `deliveries` (sin correo ni teléfono), `content_ideas` (con radar), `calibration_marks` y `audit_log`, más el trigger `set_updated_at`. Verificar con `supabase db reset`.
- [x] 3.6 Generar los tipos de la base en `web/src/lib/db/database.types.ts` con `supabase gen types typescript --local`. Agregar una prueba que compare `view_elements` con `catalogo.ts` y falle si se separan. Verificar que `npx vitest run` y `npx next build` pasan.
- [x] 3.7 Escribir en `CONTRIBUTING.md` cómo se crea una migración sin pisarse (una por tema, nunca editar una ya aplicada, `supabase migration new`) y qué lleva toda tabla nueva (RLS activado, `created_at` y `updated_at`). Verificar siguiendo la guía para crear y borrar una migración de prueba.

## 4. Permisos dentro de la base

- [x] 4.1 Completar la sección «Seguridad» de `design.md`: las funciones `private.is_admin()` y `private.has_radar_access()` y una regla de lectura y escritura por tabla, a partir de las columnas «Lee» y «Escribe». Verificar que `openspec validate base-de-datos --strict` sigue pasando y que Majo lo revisó.
- [x] 4.2 Crear la migración de permisos (RLS) con esas funciones y reglas. Verificar con `supabase db reset`.
- [x] 4.3 Agregar los triggers que escriben en `audit_log` cada cambio de configuración de radares, clientes y pertenencias, con quién, cuándo y qué cambió. Verificar con una prueba pgTAP que quitar la palabra clave «metro» deja una fila con la cuenta y la fecha.
- [x] 4.4 Escribir las pruebas pgTAP de la spec `cuentas-y-permisos`: un cliente no ve radares, ideas ni briefs de otro cliente; no recibe palabras clave, postura, relaciones, motivos completos, marcas ni el registro de cambios aunque los pida directamente; no puede cambiar su propio rol; y un asesor de dos clientes ve los dos. Verificar que `supabase test db` pasa.
- [x] 4.5 Escribir las pruebas pgTAP de la spec `base-comun-de-notas`: un cliente no puede escribir medios, notas, hechos, verificaciones ni tendencias, y dos radares leen la misma verificación. Verificar que `supabase test db` pasa.

## 5. Datos de ejemplo

- [ ] 5.1 Escribir `supabase/seed.sql` con los datos de los mocks marcados como ejemplo: 1 agencia, 2 clientes, el radar «Andrea (ejemplo)», los medios, hechos, verificaciones, ideas y tendencias, y 3 cuentas de prueba (administradora, cliente A y cliente B). Las contraseñas de prueba se generan y se anotan en `supabase/seed.sql`, nunca en el chat. Verificar con `supabase db reset` que carga sin errores y que la cantidad de hechos, medios y verificaciones coincide con los mocks.
- [ ] 5.2 Verificar en el seed que todo medio queda con su línea editorial como está en los mocks (o «a validar»), que todo artículo y todo dato clave tiene URL y que ningún extracto pasa de 500 caracteres, con una consulta en `supabase/tests/`.

## 6. Capa de datos intercambiable

- [ ] 6.1 Crear en `web/src/datos/` el repositorio de Hoy con dos versiones: una que lee los mocks de hoy y otra que lee de Supabase. Se escoge con `DATA_SOURCE=mocks|supabase`, y `mocks` es el valor por defecto. Verificar que con `DATA_SOURCE=mocks` la app se ve igual que en `main`.
- [ ] 6.2 Crear en `web/src/lib/supabase/` los clientes de navegador, de servidor y de administrador. El de administrador usa la service role y solo se puede importar desde el servidor. Verificar que `npx next build` falla si un componente del navegador lo importa, y que pasa si no.

## 7. Login y sesión

- [ ] 7.1 Conectar `/login` (`Acceso.tsx`) al login con correo y contraseña de Supabase cuando `DATA_SOURCE=supabase`, con el mensaje único «Correo o contraseña incorrectos», y agregar «Salir». Con `DATA_SOURCE=mocks` el login sigue de muestra. Verificar con Playwright los escenarios «Entrada correcta», «Contraseña equivocada» y «Salir».
- [ ] 7.2 Crear `web/src/proxy.ts` para que, sin sesión, toda pantalla lleve a `/login`, y para que las pantallas de administración y herramientas se nieguen a las cuentas de cliente desde el servidor. Verificar con Playwright «Entrar por dirección sin sesión» y «El cliente escribe la dirección de calibrar», revisando que la respuesta no trae datos.
- [ ] 7.3 Hacer que `Estado.tsx` y `Shell.tsx` tomen el modo del rol de la cuenta cuando `DATA_SOURCE=supabase`: el cliente no ve el botón de modo y la administradora conserva «Ver como usuario». Verificar con Playwright con las cuentas de prueba.

## 8. Hoy conectada a la base

- [ ] 8.1 Calcular en el servidor el criterio de cada radar y guardar el resultado en `radar_story_matches`, con el «Entró por…» de usuario ya escrito y los motivos completos en `radar_match_reasons`. Recalcular al guardar cambios del radar. Verificar con Vitest y con una consulta que agregar un actor cambia el resultado.
- [ ] 8.2 Pasar `web/src/app/(app)/hoy/page.tsx` a leer del repositorio en el servidor y entregar a `VistaHoy.tsx` solo las notas que entran, sin los bloques apagados. Verificar con Playwright que, con la cuenta de cliente, las respuestas de red no contienen la palabra clave ni los datos de un bloque apagado.
- [ ] 8.3 Verificar con Playwright, a 1280 px y a 360 px, que Hoy con `DATA_SOURCE=supabase` y el seed muestra los mismos hechos, en el mismo orden y nivel, y la marca «Datos de ejemplo», que con `DATA_SOURCE=mocks`.

## 9. Cierre

- [ ] 9.1 Recorrer todos los escenarios de las cuatro specs del cambio con las dos fuentes de datos y las tres cuentas de prueba. Verificar que `npx vitest run`, `supabase test db`, `npm run lint`, `npx next build` y `openspec validate --all` pasan.
- [ ] 9.2 Actualizar la skill `trafiker-flujo-git` y el `README.md` con cómo arrancar la base local, cargar el seed y cambiar `DATA_SOURCE`. Verificar siguiendo los pasos desde una copia limpia del repo.

## Workflow follow-up

- Subir el esquema al proyecto remoto `Atraffiker` solo con OK de Majo: primero `supabase db push --dry-run` y después `db push`, sin datos reales hasta decidir la región (P10).
- Proteger `trafiker.vercel.app` antes de conectar el proyecto remoto con datos reales (P12).
- Archivar el cambio con `/openspec-archive-change` antes de pedir el merge.
- Pendientes para otros cambios: conectar Matriz, Tendencias, Verificación, Ideas, Medios, Calibrar y Configurar a la base; recolección real; segundo factor; envío del brief.
