# Tasks

## 1. La base de datos

- [x] 1.1 Escribir la migración `escrituras` con la responsable de calibrar (D1): la tabla `radar_calibration` con RLS solo para administradoras del radar y con el trigger de auditoría, `private.es_responsable(radar)`, y el relleno con `radars.created_by` para los radares que ya existen. Verificar con `supabase db reset` y una prueba pgTAP que una cuenta de cliente no lee la responsable y que el cambio queda en `audit_log`.
- [x] 1.2 En la misma migración, pasar `calibration_marks` a una marca por nota y radar, con sus políticas (D2): leer, cualquier administradora del radar; escribir, solo la responsable y a su nombre. Verificar con pgTAP que:
  - otra administradora no puede marcar;
  - un cliente no lee marcas;
  - si la responsable deja de ser administradora, nadie marca;
  - una marca cambiada queda a nombre de quien la cambió.
- [x] 1.3 Crear `convertir_en_idea(p_radar, p_story)` (D3). Verificar con pgTAP que:
  - la administradora crea la idea con el titular y el primer dato clave, con su fuente y enlace;
  - el cliente la crea solo con `/ideas` e `ideas:convertir` prendidas;
  - una nota que no entró al radar se rechaza;
  - un cliente sigue sin poder hacer `insert` directo ni cambiar el título.
- [x] 1.4 Crear `agregar_medio(...)`, la columna `created_by` en `media`, los índices únicos de nombre y feed, y el trigger que completa quién validó la línea y apaga `linea_es_ejemplo` (D4, D5). Verificar con pgTAP que:
  - la administradora agrega un medio «a validar»;
  - un repetido por nombre o por feed se rechaza;
  - un cliente no puede agregar ni cambiar la línea;
  - validar una línea guarda quién y cuándo, y deja de ser de ejemplo.
- [x] 1.5 Actualizar `guardar_radar` para guardar `responsable_calibracion` y crear la fila al crear un radar, rechazando a una cuenta que no sea administradora de la agencia (D1, D9). Verificar con pgTAP y con `npm run test:base` (`servicios/radares`) que un radar nuevo queda con quien lo creó y que elegir a un cliente se rechaza.
- [x] 1.6 Sumar al seed una segunda cuenta de administradora de prueba, con la contraseña solo en `supabase/seed.sql`, y poner a la administradora actual como responsable de los dos radares. Regenerar los tipos (`database.types.ts`) y documentar la cuenta nueva en `CONTRIBUTING.md` («Datos de ejemplo y cuentas de prueba»). Verificar con `supabase db reset` y `supabase test db`.

## 2. Calibrar en la base

- [x] 2.1 Sumar al repositorio `calibracion(opciones)` y `administradoras()` (D6), en `tipos.ts`, `mocks.ts` y `supabase.ts`. Las notas se arman con `leerNotasComunes`. Verificar con `npm run test:base` que:
  - una cuenta de cliente recibe `null`;
  - la administradora recibe las 40 notas, las marcas del radar activo y la responsable;
  - «Entraron», evaluado con `dominio/criterio`, coincide con `radar_story_matches` del radar.
- [x] 2.2 Crear la acción del servidor `marcarNota(radarId, storyId, valor)` (D2, D7). Verificar con `npm run test:base` que la responsable guarda y cambia una marca y que otra administradora recibe un error.
- [x] 2.3 Pasar `calibrar/page.tsx` a `pedidoDePantalla()` y `VistaCalibrar.tsx` a recibir notas, marcas y responsable por props. Con la base:
  - marca en el acto y vuelve atrás con «No se pudo guardar la marca» si falla;
  - muestra quién puso cada marca;
  - a quien no es responsable le muestra «Calibra este radar: …», sin botones para marcar ni «Aplicar»;
  - sin responsable, muestra el aviso de la spec.

  Con mocks, sigue igual que hoy. Verificar en el navegador con las dos fuentes, a 1280 y 360 px.
- [x] 2.4 Sumar el selector «Responsable de calibrar» en «Configurar vista» (D9), guardado con «Guardar cambios». Verificar en el navegador que cambiarlo y guardar se refleja en «Calibrar criterio» de la otra administradora.
- [x] 2.5 Sumar a `web/scripts/probar-escenarios.ts` los escenarios de las specs `calibracion-criterio` y `configuracion-radar`:
  - la marca se ve desde la otra administradora;
  - la otra administradora solo mira;
  - cambia la responsable y las marcas se quedan;
  - el cliente no recibe nada de la calibración.

  Verificar con `FUENTE=supabase` y `FUENTE=mocks npm run probar:escenarios`. En `probar:pantallas`, comparar los dos grupos de Calibrar entre las dos fuentes y verificar que coinciden.

## 3. Ideas en la base

- [x] 3.1 Sumar al repositorio `ideas(opciones)` (D6). Con mocks, las 6 ideas de ejemplo son del radar de Bogotá (D8). Verificar con `npm run test:base` que:
  - el cliente B no recibe ideas del radar de Bogotá;
  - con `/ideas` apagada, el cliente recibe `null`.
- [x] 3.2 Crear las acciones del servidor `moverIdea(id, columna)` y `convertirEnIdea(radarId, storyId)`, esta última con `convertir_en_idea` (D3, D7). Verificar con `npm run test:base` que:
  - el cliente mueve una idea;
  - el cliente crea una idea solo con la función prendida;
  - una nota ajena se rechaza.
- [x] 3.3 Pasar `ideas/page.tsx` a `pedidoDePantalla()`, y `VistaIdeas.tsx` y el botón «Convertir en idea» de `DetalleNoticia.tsx` a las acciones nuevas. Con la base, mueve en el acto y vuelve atrás con «No se pudo guardar» si falla. Con mocks, sigue en la memoria de la página. Verificar en el navegador, con las dos fuentes, mover y convertir como administradora y como cliente A con la función prendida.
- [x] 3.4 Sumar a `probar:escenarios` los escenarios de Ideas:
  - mover queda guardado;
  - el cliente crea una idea con la función prendida;
  - la función apagada se rechaza;
  - una noticia de otro radar se rechaza;
  - las ideas no se cruzan entre radares.

  Verificar con las dos fuentes. En `probar:pantallas`, comparar el tablero de Ideas entre las dos fuentes y verificar que coincide.
- [x] 3.5 Dejar «Convertir en idea» apagada en la vista de partida de un radar nuevo (`vistaInicial`), sin cambiar la vista de los radares que ya existen. Verificar con `npm test` (catálogo) y en el navegador que un radar creado sin tocar «Acceso y vista» queda con la función apagada, con las dos fuentes, y que el radar de Bogotá la sigue teniendo prendida.

## 4. Medios en la base

- [x] 4.1 Crear las acciones del servidor `agregarMedio(...)` y `validarLinea(medioId, linea)` (D4, D5). Verificar con `npm run test:base` que:
  - un repetido devuelve «Ya hay un medio con ese nombre o ese feed»;
  - la línea queda con quién la validó;
  - un cliente recibe un error.
- [x] 4.2 Pasar `VistaFuentes.tsx` a las acciones con la base:
  - el diálogo espera la respuesta antes de cerrarse;
  - después de agregar, `router.refresh()`;
  - la línea muestra quién la validó y cuándo, y «de ejemplo» hasta validarla.

  Con mocks, sigue «Solo en esta sesión». Verificar en el navegador que el medio nuevo aparece en Medios y en el paso «Medios» del asistente.
- [x] 4.3 Sumar a `probar:escenarios` los escenarios de Medios:
  - agregar un medio y que siga ahí al recargar;
  - un medio repetido se rechaza;
  - validar una línea de ejemplo;
  - el medio nuevo aparece en el asistente.

  Los escenarios dejan la base como estaba al terminar. Verificar con las dos fuentes.

## 5. Verificación final

- [ ] 5.1 Actualizar `CONTRIBUTING.md`: qué guarda cada pantalla y dónde, con cada fuente, y la responsable de calibrar. Verificar que los pasos se pueden seguir tal como están escritos.
- [ ] 5.2 Correr `probar:acceso`, `probar:hoy`, `probar:escenarios` y `probar:pantallas` con las dos fuentes (`probar:acceso` solo con la base). Verificar que todo pasa y que la base queda como el seed.
- [ ] 5.3 Correr `npm run lint`, `npm test`, `npm run test:base`, `supabase test db`, `openspec validate --all` y, al final, `npx next build` dentro de `web/`. Verificar que todo pasa.

## Workflow follow-up

- Archivar el cambio con `/openspec-archive-change` en la misma rama y el mismo PR, antes de pedir el merge.
- Después, explorar el cambio B: la recolección real con IA en el computador de Majo.
