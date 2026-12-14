# Design

## Context

- **Cómo se guarda hoy.** `Estado.tsx` tiene tres funciones: `guardarRadar` (la usa el asistente), `actualizarRadar` (la usan Configurar vista y Calibrar) y `eliminarRadar` (Configurar vista). Con `mocks`, escriben la lista completa de radares en `localStorage`. Con `supabase`, solo muestran «Todavía no se guarda en la base».
- **Configurar vista guarda en cada clic** (`onCambio` de `EditorVista`, `EditorDiscurso`, `EditorRelaciones`…). En `localStorage` eso no cuesta nada; en la base sería una escritura y un recálculo por cada clic.
- **Un radar ocupa 10 tablas:** `radars` (datos, `nombre_cliente`, `ediciones`, `logo_path`, `archived_at`), `radar_aliases`, `radar_actors` y `radar_actor_relations`, `radar_topics`, `radar_territories`, `radar_media`, `radar_sections`, y las privadas `radar_keywords` y `radar_strategy`. La lectura ya existe: `leerRadares` en `web/src/datos/supabase.ts` arma el `Radar` de la pantalla desde esas tablas.
- **Ya existen y están probados:** las reglas RLS (solo una admin de la agencia escribe en un radar), el registro de cambios (`audit_log`, con un trigger por tabla que guarda quién y qué) y el recálculo del criterio (`recalcularRadar` + `reemplazar_entradas_radar`).
- **Catálogos:** el asistente ofrece 30 temas (`web/src/app/onboarding/opciones.ts`) y la tabla `topics` tiene 14. Los medios del asistente salen de `web/src/mocks/medios.ts`, que hoy coinciden con los 12 de `media`.

## Goals / Non-Goals

**Goals:**
- Guardar un radar completo **de una sola vez**: o se guarda todo, o nada.
- Que la base siga siendo quien decide los permisos, también al escribir.
- Que el registro de cambios muestre **solo lo que cambió** («quitó “metro”»), no «borró todo y lo volvió a escribir».
- Una sola forma de usar las pantallas con las dos fuentes de datos.

**Non-Goals:**
- Guardar mientras se escribe (autoguardado) o editar entre varias personas en tiempo real.
- Mover a la base los radares que hoy están en el `localStorage` de alguien.

## Decisions

### D1. Una función de la base guarda el radar completo

`public.guardar_radar(p_radar jsonb, p_version timestamptz)` recibe el radar entero y lo guarda en una transacción: crea o actualiza la fila de `radars` y ajusta las 9 tablas hijas. Devuelve el `id` y la versión nueva (`updated_at`).

- **Corre con los permisos de quien la llama** (`security invoker`). Así las reglas RLS que ya existen deciden: una cuenta de cliente no puede, una admin de otra agencia tampoco. Y el registro de cambios guarda la cuenta real (`auth.uid()`).
- **Solo cambia lo que cambió.** Para cada tabla hija: borra las filas que ya no están, agrega las nuevas y actualiza las que cambiaron (por ejemplo, la relación de un actor). Las palabras clave, los otros nombres y los actores se comparan por su forma normalizada (sin tildes ni mayúsculas), que ya existe como columna.
- **Siempre toca `radars.updated_at`**, aunque solo cambie una tabla hija: es la versión del radar completo (D3).

*Alternativas descartadas:*
- Varias escrituras desde el servidor, una por tabla: si una falla, el radar queda a medias.
- Una función `security definer` (con permisos de dueña): se saltaría las reglas RLS y habría que repetirlas a mano.
- Borrar todas las filas hijas y escribirlas de nuevo: más simple, pero el registro de cambios se llenaría de «borró» y «agregó» que no pasaron.

### D2. Acciones del servidor, y el recálculo después

En `web/src/servicios/radares.ts` (acciones de servidor, `"use server"`):

| Acción | Qué hace |
|---|---|
| `guardarRadar(radar, version)` | Revisa que la cuenta sea admin y valida el radar (D7). Llama a `guardar_radar` con la sesión de quien guarda, recalcula el criterio con `recalcularRadar` y refresca Hoy. |
| `archivarRadar(id)` y `restaurarRadar(id)` | Ponen o quitan `archived_at`, con la sesión de quien guarda. |
| `crearCliente(nombre)` | Crea el cliente en la agencia de la admin. |
| `subirLogo(radarId, archivo)` | D6. |

- **El recálculo usa la llave de servidor** (`service_role`), como ya lo hace `recalcularCriterio`: escribir `radar_story_matches` es solo del servidor. Corre después de guardar. Si el recálculo falla, el radar queda guardado, la pantalla avisa «Guardado, pero Hoy todavía no se actualizó» y el siguiente guardado lo vuelve a intentar.
- **Respuestas:** `{ ok: true, version }`, o un error con su motivo: `conflicto`, `sin-permiso`, `invalido` o `fallo`. La pantalla convierte cada motivo en un mensaje en español.
- `Estado.tsx` llama a estas acciones cuando `enBase`, en lugar de `sinGuardarEnBase()`. Después de guardar, `router.refresh()` vuelve a leer los radares del servidor.

### D3. Dos administradoras: versión del radar

La pantalla recuerda el `updated_at` del radar que abrió y lo manda al guardar. Si en la base ya es otro, `guardar_radar` no guarda y responde `conflicto`. La pantalla muestra «Otra persona guardó este radar mientras lo editabas» y ofrece «Cargar la versión guardada». No hay mezcla automática: es raro que dos personas editen el mismo radar a la vez, y mezclar a ciegas podría juntar una postura con palabras clave que no van.

Calibrar y su «Deshacer» usan la misma regla. Si Deshacer choca con un cambio ajeno, avisa y no deshace.

### D4. Configurar vista edita un borrador

`VistaAdmin` copia el radar activo a un **borrador** (estado local). Los editores cambian el borrador; «Guardar cambios» lo manda a `actualizarRadar`, y «Descartar» vuelve a copiar el radar guardado.

- Mientras el borrador sea distinto del radar guardado:
  - aparece «Cambios sin guardar»;
  - el navegador avisa al cerrar la pestaña (`beforeunload`);
  - el selector de radares y los enlaces del menú preguntan antes de salir.
- **Igual con `mocks`**, que guarda en `localStorage`: así hay una sola forma de usar la pantalla.
- **Calibrar no usa borrador:** «Aplicar» guarda en el acto y ofrece «Deshacer», como hoy.

### D5. Cliente del radar y archivo

- **Elegir o crear el cliente.** El paso «Acceso y vista» suma un selector con los clientes de la agencia (la admin ya los lee por RLS) y la opción «Cliente nuevo». El cliente nuevo se crea al terminar el asistente, justo antes del radar. Si guardar el radar falla, el cliente nuevo queda creado sin radar y aparece en el selector la próxima vez, así que no se pierde ni se duplica. «Nombre del cliente» (lo que muestra el saludo, `nombre_cliente`) arranca igual al nombre del cliente, pero se puede cambiar.
- **Con `mocks`** no hay clientes: el paso queda como hoy.
- **Archivar** pone `archived_at = now()`, y restaurar lo vuelve a vacío. Las reglas actuales ya esconden de los clientes los radares archivados. La lectura de la admin suma `archivado` al `Radar`, y el selector muestra solo los activos. «Configurar vista» muestra la lista «Radares archivados» con el botón «Restaurar».
- **Las marcas de calibración no se tocan al archivar.**
- **Si se archiva el radar activo**, la cookie `trafiker-radar` pasa al primer radar activo que quede.
- **Con `mocks`**, el `Radar` de `localStorage` suma `archivado: true`. El radar de ejemplo no se puede archivar, como hoy no se puede eliminar.

### D6. El logo en Storage

- **Carpeta privada `logos`**, creada por migración (sirve igual en local y en remoto): 150 KB como máximo y solo PNG, JPG o WebP. La base rechaza lo demás, además de la revisión que ya hace la pantalla.
- **Dónde se guarda:** `logos/<radar_id>/logo.<ext>`, y `radars.logo_path` apunta ahí.
- **Reglas sobre `storage.objects`:**
  - subir, cambiar o borrar: `private.is_admin_of_radar(<radar_id de la ruta>)`;
  - leer: `private.has_radar_access(<radar_id de la ruta>)`.

  Así, el cliente B no puede bajar el logo del radar de A aunque tenga la dirección.
- **Mostrarlo:** al leer los radares, el servidor pide una **dirección firmada** que vence en 1 hora (con la sesión de quien mira) y la pone en `vista.logo`. La pantalla no cambia: ya recibe una dirección de imagen.
- **Subirlo:** el editor ya convierte el archivo en una imagen incrustada (`data:`). Al guardar, `guardarRadar` sube esa imagen a Storage con la sesión de la admin y guarda solo la ruta, nunca la imagen dentro de la fila.
- **Con `mocks`**, el logo sigue dentro de `localStorage`, como hoy.

### D7. Del radar de la pantalla a la base, y validación

Una función pura en `web/src/dominio/radarGuardado.ts` convierte el `Radar` en lo que recibe `guardar_radar`, y otra lo revisa con `zod` antes de enviarlo (postura ≤ 500, temas del catálogo, medios conocidos…). Es lo contrario de `leerRadares`. Una prueba de Vitest comprueba el viaje de ida y vuelta: guardar y leer devuelve el mismo radar.

| En la pantalla | En la base |
|---|---|
| `otrosNombres` | `radar_aliases` |
| `actores` + `relaciones` | `radar_actors` + `radar_actor_relations` (sin fila = solo seguimiento) |
| `temas` (nombres) | `radar_topics`, buscando el tema por nombre (D8) |
| `territorioIds` («Todo el territorio nacional» = los 33) | `radar_territories` |
| `lecturas` («medio:canal») y `mediosPropios` | `radar_media` (con `media_id`, o con nombre y enlace propios) |
| `claves` | `radar_keywords` 🔒 |
| `tono`, `postura` | `radar_strategy` 🔒 |
| `briefs` («Brief mañana, …») | `radars.ediciones` |
| `vista` (orden, apagadas, cliente) | `radar_sections` + `radars.nombre_cliente` |

Con la base, el asistente recibe del servidor la lista de medios de `media` en vez de la de los mocks, para no ofrecer un medio que la base no conoce.

### D8. Los temas que faltan

Una migración agrega a `topics` los 16 temas del asistente que faltan, con su grupo (agenda pública, cultura y entretenimiento, academia). Una prueba de Vitest compara `gruposTemas` con `topics`, como ya se hace con el catálogo de la vista, y falla si las listas se separan. Guardar un tema que no está en `topics` es un error, nunca crea uno nuevo a escondidas.

## Risks / Trade-offs

- **[Recalcular al guardar puede tardar con datos reales]** → Hoy son 40 notas y tarda menos de un segundo. Cuando llegue la recolección, el recálculo puede limitarse a los últimos días. La pantalla muestra «Guardando…» mientras tanto.
- **[El botón «Guardar cambios» cambia cómo se usa la pantalla, también en Vercel]** → Avisos de cambios sin guardar antes de salir, y lo anotamos en el PR para Alejandro.
- **[Un cliente nuevo queda sin radar si falla el guardado]** → Aparece en el selector y se reutiliza. Archivar clientes queda para otro cambio.
- **[La dirección firmada del logo vence en 1 hora]** → Se vuelve a pedir cada vez que se leen los radares (al cargar o refrescar la página). Una pestaña abierta más de una hora puede perder el logo hasta refrescar.
- **[Comparar por forma normalizada]** → «Bogotá» y «bogota» cuentan como la misma palabra clave. Es lo que ya hace el criterio, así que no cambia qué notas entran.

## Migration Plan

1. Migraciones nuevas en local: temas, `guardar_radar` y la carpeta `logos` con sus reglas. `supabase db reset` y `supabase test db` deben pasar.
2. Tipos regenerados.
3. Con `mocks`, los radares guardados en `localStorage` siguen funcionando: el campo nuevo `archivado` falta y cuenta como «no archivado».
4. **Remoto:** nada se sube en este cambio. Cuando se suba el esquema (con OK y `--dry-run`), estas migraciones van con las demás.
5. **Cómo volver atrás:** en local, `supabase db reset` en `main`. Las migraciones solo agregan (una función, una carpeta, reglas y filas de temas), así que no hay datos que convertir.

## Ajustes al implementar

### Grupo 1

- **Los temas ahora vienen de una migración** (`…_temas.sql`), no del seed. Antes, los 14 temas de `topics` los creaba solo `seeds/ejemplo.sql`, así que una base sin datos de ejemplo (como la remota) quedaba sin temas. La migración crea los 30 del asistente con su grupo, y `generar-seed.ts` ya no los crea: los busca por su slug (`slugTema`, en `web/src/dominio/temas.ts`). Si un tema de los mocks no está en el catálogo, el generador falla en vez de dejar una nota sin tema.

### Grupo 2

- **El id del radar nuevo se genera antes de insertarlo.** Un `insert … returning id` pide *ver* la fila nueva, y la regla de lectura (`has_radar_access`) todavía no la ve dentro de ese mismo paso: la base rechazaba el radar de la administradora. Con el id generado primero, el insert no necesita leer nada.
- **Primero el permiso, después el radar.** Para una cuenta sin permiso, un radar ajeno y uno que no existe responden igual (`42501`), como pide la spec de permisos.
- **Errores con código propio:** `TRC01` (conflicto de versión) y `TRV01` (tema, medio o territorio que no está en el catálogo, o un radar que cambia de cliente). Las acciones del servidor (grupo 4) los convierten en mensajes.
- **Archivar es un `update` de `archived_at`** con la sesión de la administradora: no hizo falta otra función. Como toca `updated_at`, quien estaba editando ese radar recibe `conflicto` al guardar.
- **Borrar con `not exists`, no con `not in`:** si la lista trae un valor vacío, `not in` deja de borrar sin avisar.

### Grupo 3

- **`private.radar_de_ruta(ruta)`** saca el id del radar de la primera carpeta de la ruta, y devuelve vacío si no es un id válido. Así una ruta rara (`cualquier-cosa/logo.png`) no rompe la regla con un error: simplemente no da permiso.
- **Los límites los aplica Storage** (150 KB, PNG, JPG o WebP), además de la revisión que ya hace la pantalla.

### Grupo 4

- **La lógica y las acciones van separadas.** `servicios/radares.ts` guarda, archiva y crea clientes con las conexiones que recibe (así se prueba contra la base local con cada cuenta); las acciones del servidor (`guardarRadar`, `archivarRadar`, `restaurarRadar`, `crearCliente`) están en `servicios/acciones.ts`, revisan que la cuenta sea administradora y les pasan la sesión.
- **Archivar sin permiso no da error en la base: no cambia ninguna fila.** Las reglas filtran sin avisar, así que si el `update` no devuelve filas, la acción responde «sin permiso».
- **El logo:** una imagen nueva (incrustada) se sube a `logos/<radar>/logo.<ext>` y borra la de otra extensión; si la vista ya no tiene logo, se borra el archivo; si llega el enlace firmado del logo que ya estaba, no se toca. El enlace firmado dura una hora y se pone después de `normalizarVista`.
- **Los temas se leen en el orden del catálogo.** La base no guarda un orden para los temas de un radar, y sin esto salían en un orden distinto en cada lectura.
- **El cliente de la agencia se crea con el id generado antes**, por la misma razón que el radar (grupo 2). Un nombre repetido en la misma agencia responde «Ya existe un cliente llamado…».

### Grupo 5

- **Con la base, lo recién guardado se ve en el acto.** `Estado.tsx` recuerda el radar guardado (con su versión nueva) y lo muestra hasta que el servidor devuelve la lista nueva. Así «Cambios sin guardar» no parpadea mientras se vuelve a leer.
- **La pregunta antes de salir es una sola, en `Estado.tsx`.** «Configurar vista» avisa si tiene cambios sin guardar. El selector de radares, cualquier enlace interno (escuchado antes que los enlaces de Next) y cerrar la pestaña preguntan con el diálogo del navegador.
- **Con la base, los radares de ejemplo del seed sí se pueden archivar** (la spec archiva el de Antioquia). Con mocks, el radar de ejemplo es el de la app y sigue sin poder archivarse.
- **Los radares se leen en un orden fijo** (`created_at` y después `id`). Los dos radares del seed tienen la misma fecha de creación, y después de guardar uno la base los devolvía en otro orden: la administradora abría en Antioquia en vez de Bogotá.
- **Calibrar:** «Deshacer» solo aparece si la sugerencia quedó guardada. Si hay conflicto al deshacer, avisa y no deshace.
- **El cliente del asistente** se elige en «Acceso y vista»; sin cliente no se puede seguir a «Recepción», y el último paso lo vuelve a revisar.
- **6.1 adelantada:** los escenarios de pantalla del cambio se escribieron con este grupo, para verificar las pantallas con las dos fuentes.

### Grupo 6

- **Hoy con mocks no cambió:** la captura de `probar:hoy` con mocks en esta rama es idéntica a la de antes del cambio, a 1280 y 360 px.
- **`test:base` corre sus archivos uno detrás de otro.** Comparten la base local y algunos la cambian un momento; en paralelo, un archivo veía los cambios de otro (por ejemplo, el registro de cambios de un actor agregado por la prueba del criterio).
- **Las pruebas contra la base preguntan `supabase status` una sola vez por archivo.** Cada llamada tarda casi 2 segundos, y las pruebas que la repetían pasaban el límite de 5 segundos.
