# Tasks

## 1. Cada radar con su tipo de notas y la prioridad de sus medios

- [ ] 1.1 Filtrar por tipo de nota (D8): `leerNotasComunes()` recibe `esEjemplo` y `recalcularRadar()` lo toma del radar. Verificar con una prueba de `test:base` que un radar real no recibe notas de ejemplo aunque coincidan, y que el radar de ejemplo de Bogotá sigue con sus mismas entradas.
- [ ] 1.2 La semana de Calibrar y Tendencias según el tipo del radar (D8). En un radar real, Tendencias dice «Aún no hay datos de tendencias para este radar». Verificar con `test:base`: un radar real ve una semana vacía en Calibrar y ninguna serie de ejemplo en Tendencias.
- [ ] 1.3 Prioridad de los medios del radar en `ordenar()` y la función `enTusMedios()` (D11), con pruebas de Vitest para los escenarios de «Orden de las notas», «Prioridad de los medios del radar» y «En tus medios».
- [ ] 1.4 Pasar los medios del radar al orden, con la base (`web/src/datos/supabase.ts`) y con mocks (`web/src/datos/mocks.ts`), y mostrar «En tus medios: …» en la tarjeta de Hoy y en la ficha de la noticia. Verificar en el navegador a 1280 y 360 px, con las dos fuentes, que el radar de Bogotá muestra la marca y el mismo orden.
- [ ] 1.5 Actualizar las expectativas de orden de `probar:hoy` y `probar:escenarios`, y sumar un escenario: «En tus medios» se ve igual con las dos fuentes. Verificar que `probar:hoy`, `probar:escenarios` y `probar:pantallas` pasan con las dos fuentes.

## 2. La base de datos

- [ ] 2.1 Migración `recoleccion` (D3, D7, D10): la tabla `ai_runs` con RLS (solo la leen administradoras), la vista `articulos_pendientes`, `guardar_lote_clasificado()` y `retirar_lineas_de_ejemplo()`, solo para el service role. Correr `supabase db reset` y regenerar los tipos.
- [ ] 2.2 Pruebas pgTAP de la migración. Verificar que:
  - un cliente no lee `ai_runs`;
  - un lote con un error no deja nada guardado;
  - `guardar_lote_clasificado()` crea hechos reales (`es_ejemplo = false`) y suma notas a un hecho existente;
  - `retirar_lineas_de_ejemplo()` deja «a validar» las 4 líneas de ejemplo, no toca una línea validada y queda en la auditoría.

  Correr `supabase test db`.

## 3. Recolectar

- [ ] 3.1 Pedir OK a Majo e instalar `fast-xml-parser` y `@anthropic-ai/sdk` en `web/`. Verificar que `npm test` y el lint siguen pasando.
- [ ] 3.2 Lectores RSS, Google News y GDELT (D2), con pruebas de Vitest sobre archivos de ejemplo guardados en el repo, sin red. Verificar:
  - el HTML se limpia y el extracto se recorta a 500;
  - se quita « - Semana» del titular de Google News;
  - se descarta una nota sin URL;
  - la cola de GDELT espera 5 s entre peticiones, con un reloj de prueba.
- [ ] 3.3 Guardar las notas leídas y el registro por medio en `ingestion_runs` (D3), en `web/src/servicios/recoleccion.ts`. Verificar con `test:base`:
  - dos corridas con las mismas notas no duplican nada;
  - un enlace con `?utm_source` cuenta como el mismo;
  - un medio que falla queda «con error» y no frena a los demás;
  - un medio inactivo no se lee.

## 4. Clasificar

- [ ] 4.1 La interfaz del clasificador y el clasificador de prueba (D4), y `validarLote()` en el dominio (D5), con pruebas de Vitest para cada regla:
  - tema fuera del catálogo;
  - territorio fuera del catálogo;
  - actor que no aparece en el texto;
  - dato que no aparece tal cual;
  - dato válido con su medio y su enlace;
  - id de hecho desconocido;
  - el resumen sale del extracto.
- [ ] 4.2 Clasificar las notas pendientes por lotes, con el tope diario y el registro en `ai_runs` (D3, D7), usando el clasificador de prueba. Verificar con `test:base`:
  - las notas se agrupan en hechos reales, y una nota del día siguiente se suma al hecho de ayer;
  - al llegar al tope quedan notas pendientes y la corrida siguiente las toma;
  - un lote que falla no deja hechos a medias;
  - lo que se envía al clasificador no trae nada de radares ni clientes (D6).
- [ ] 4.3 El clasificador con Claude Haiku 5.5 (D4), siguiendo la documentación del SDK: salida estructurada con zod, esfuerzo bajo, caché del prompt fijo y manejo de `refusal` y `max_tokens`. Verificar con una prueba de Vitest que, con una respuesta simulada del SDK, arma bien el resultado y el uso de tokens, y que un rechazo deja el lote pendiente.
- [ ] 4.4 Revisar las credenciales antes de clasificar (D12). Sin credenciales, recolecta, guarda y explica cómo conectar la IA. Verificar corriendo el script sin credenciales: no falla y el resumen da el paso a seguir.

## 5. El comando

- [ ] 5.1 `web/scripts/recolectar.ts` y `npm run recolectar` (D1, D9, D10): avisa si la base no responde, corre todo, recalcula los radares reales, retira las líneas de ejemplo en la primera corrida buena y muestra el resumen. Verificar con el clasificador de prueba (`RECOLECTAR_CLASIFICADOR=prueba`) contra la base local: un radar real recibe notas, los radares de ejemplo no cambian y el resumen trae todas las cifras.
- [ ] 5.2 Documentar en `README.md` y `CONTRIBUTING.md` cómo conectar la IA (`ant auth login` o `ANTHROPIC_API_KEY` en `web/.env.local`), cómo correr la recolección, cómo ver el costo en `ai_runs` y cómo volver a la base de ejemplo. Sumar `ANTHROPIC_API_KEY=` a `web/.env.example`.

## 6. Verificación final

- [ ] 6.1 Con la base del seed, antes de traer noticias reales, correr:
  - `supabase test db`, `npm test`, `npm run test:base` y el lint;
  - `probar:acceso` con la base;
  - `probar:hoy`, `probar:escenarios` y `probar:pantallas` con las dos fuentes;
  - `openspec validate --all`.

  Todo debe pasar.
- [ ] 6.2 Correr `npx next build` dentro de `web/` y que pase.

## 7. La primera corrida real

Va al final para que ninguna prueba borre las noticias reales que trae.

- [ ] 7.1 Con el OK de Majo y su IA conectada, hacer la primera corrida real. Revisar:
  - el resumen;
  - el costo en `ai_runs`;
  - 10 hechos al azar contra sus notas: que nada esté inventado y que cada dato tenga su enlace;
  - Hoy en un radar real, en el navegador.

  Anotar en este diseño lo que se aprenda: hechos por día, campos vacíos y costo.

## Workflow follow-up

- Archivar el cambio con `/openspec-archive-change` en la misma rama y el mismo PR, antes de pedir el merge.
- Actualizar la descripción del PR y sacarlo de borrador para que Alejandro lo revise.
