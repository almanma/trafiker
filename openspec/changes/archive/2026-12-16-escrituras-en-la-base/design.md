# Design

## Context

Ver `proposal.md` (Why). Lo que ya existe y condiciona el diseño:

- **La base ya tiene las tablas, pero sus reglas no calzan del todo con lo decidido.**
  - `calibration_marks` guarda una marca por persona (`unique (radar_id, story_id, marked_by)`) y deja marcar a cualquier administradora del radar.
  - `content_ideas` deja crear ideas solo a una administradora. Un cliente solo puede moverlas, y el trigger `solo_mover_idea` lo vigila.
  - `media` no deja agregar medios desde la app (`revoke insert`). A una administradora solo le deja cambiar `linea`, `linea_validada_por` y `linea_validada_at`.
  - Las tres tablas están vacías en lo que toca a este cambio: hay 0 marcas, las 6 ideas son de ejemplo y los 12 medios son del seed. Cambiarlas no pierde datos de nadie.
- **Cómo se escribe hoy.** Guardar un radar pasa por una acción del servidor (`servicios/acciones.ts`) que llama a una función de la base con la sesión de la persona (`guardar_radar`). La base decide los permisos. Este cambio sigue ese mismo camino.
- **Calibrar calcula en el navegador.** `dominio/calibracion.ts` (`medir`, `sugerir`) y `dominio/criterio.ts` evalúan el criterio sobre una lista de notas (`NotaComun[]`). Hoy esa lista es `notasSemana`, de los mocks: 40 notas en 14 días, las mismas 40 que tiene la base.
- **Quién ve qué.** Una administradora ve todas las notas de la base común (`can_see_story`) y los perfiles de las administradoras de su agencia. Las tablas privadas, como `radar_strategy`, solo las lee una administradora.

## Goals / Non-Goals

**Goals:**
- Que la base haga cumplir cada regla de las specs: quién marca, quién crea ideas y quién agrega medios. Esconder un botón no basta.
- Que una idea creada desde una noticia salga de los datos de la base y no de lo que mande el navegador.
- Que con mocks todo siga funcionando como hoy, y que con los datos de ejemplo cargados Calibrar se vea igual con las dos fuentes.

**Non-Goals:**
- Un tablero de auditoría de marcas o de medios: cada marca y cada línea ya guardan quién y cuándo.
- Guardar el historial de cada marca. Se guarda la última, con quién la puso.
- Pantallas para editar o borrar ideas o medios.

## Decisions

### D1. La responsable de calibrar vive en una tabla privada nueva
Se crea `radar_calibration (radar_id primary key, responsable_id, updated_at)`. Solo la lee y la cambia una administradora del radar, y lleva el trigger de auditoría.

*Por qué no una columna en `radars`:* las cuentas de cliente leen `radars`, y la spec dice que un cliente no ve quién es la responsable.

*Por qué no en `radar_strategy`:* `guardar_radar` borra esa fila cuando el radar no tiene tono ni postura, y con ella se perdería la responsable.

**Al crear un radar,** `guardar_radar` crea la fila con quien lo creó. Para los radares que ya existen, la migración usa `radars.created_by`.

**Quién puede marcar** lo decide una función, `private.es_responsable(radar)`: devuelve verdadero si la cuenta es la responsable **y además** sigue siendo administradora del radar. Así, si alguien deja la agencia, pierde el permiso sin que haya que borrar nada, y la pantalla muestra «no tiene responsable».

### D2. Las marcas son del radar: una por nota
- La regla de unicidad de `calibration_marks` pasa a `unique (radar_id, story_id)`. `marked_by` y `marked_at` guardan quién puso la marca actual y cuándo.
- **Leer** marcas: cualquier administradora del radar. Una cuenta de cliente no lee ninguna.
- **Escribir** marcas (crear, cambiar o borrar): solo si `es_responsable(radar_id)` y `marked_by` es la propia cuenta.
- «Saltar» se guarda como marca (`saltar` ya existe en el tipo de la base), para que «Solo sin marcar» la esconda igual que hoy. Las cifras la ignoran.

La escritura va por una acción del servidor, `marcarNota(radarId, storyId, valor)`, que hace un upsert sobre `(radar_id, story_id)`. Cambiar una marca heredada la deja a nombre de quien la cambió.

*Alternativa descartada:* dejar una marca por persona y filtrar por la responsable. Al cambiar de responsable, la nueva no tendría las marcas, y la decisión fue que se quedan con el radar.

**Auditoría:** no se suma `calibration_marks` al registro de cambios. Es un dato de trabajo que cambia muchas veces al día, no configuración, y cada marca ya dice quién y cuándo. Sí se audita el cambio de responsable, porque esa tabla lleva el trigger.

### D3. «Convertir en idea» va por una función de la base que arma la idea
Se crea `public.convertir_en_idea(p_radar uuid, p_story uuid)`, con `security definer`. Esa función:
1. Comprueba que la cuenta sea administradora del radar, **o** que tenga acceso al radar y que el radar tenga prendidas `/ideas` e `ideas:convertir`.
2. Comprueba que la nota entró a ese radar (`radar_story_matches`).
3. Arma la idea con los datos de la base:
   - `titulo` es el titular;
   - el gancho y el dato son el primer dato clave (`story_facts`), con su fuente y su enlace. Si no hay dato clave, el gancho es el resumen y no hay dato;
   - `formato` es `hilo`;
   - `angulo` y `tono` quedan «Por definir»;
   - `columna` es `sugerida` y `created_by` es la cuenta.
4. Devuelve la idea creada.

Lo mismo hace hoy `convertirEnIdea` con los mocks. A los clientes no se les da permiso de `insert` directo. La política «admin del radar» se queda como está.

*Por qué una función y no una política de `insert` para el cliente:* con una política, el cliente podría escribir cualquier título o dato directamente en la tabla. La spec pide que la idea tome los datos de la noticia sin inventar nada, y la función lo garantiza.

**Mover una idea** sigue usando la política y el trigger que ya existen, con la acción del servidor `moverIdea(id, columna)`.

### D4. Agregar un medio, también por una función de la base
Se crea `public.agregar_medio(p_nombre, p_tipo, p_feed, p_region)`, con `security definer`. Esa función:
- exige `private.is_any_admin()`;
- genera el `slug` a partir del nombre;
- deja `linea = 'a_validar'` y guarda `created_by`. La columna `created_by` en `media` es nueva.

La tabla suma dos índices únicos: uno sobre `lower(btrim(nombre))` y otro sobre `feed` (cuando hay feed). El seed actual los cumple. Un repetido devuelve el error `23505`, y la acción lo traduce a «Ya hay un medio con ese nombre o ese feed».

*Alternativa descartada:* devolverle a la administradora el permiso de `insert` directo. Podría dejar el `slug` o `linea_es_ejemplo` mal puestos.

### D5. Validar la línea editorial: un trigger completa quién y cuándo
Se mantiene el permiso de `update` sobre `linea`, ahora junto con `linea_es_ejemplo`. Un trigger `before update` en `media` hace lo siguiente cuando cambia `linea` y hay sesión:
- pone `linea_validada_por = auth.uid()` y `linea_validada_at = now()`;
- pone `linea_es_ejemplo = false`.

Así ni la pantalla ni una escritura directa pueden dejar una línea sin su autora. Elegir la misma línea que la de ejemplo también cuenta como validarla: el trigger se dispara aunque `linea` no cambie, siempre que la fila tenga `linea_es_ejemplo`.

La acción del servidor `validarLinea(medioId, linea)` hace el update.

### D6. Lecturas nuevas en el repositorio
Se suman cuatro métodos al `Repositorio`, con la misma forma en `mocks.ts` y en `supabase.ts`:
- **`calibracion(opciones)`** devuelve `{ notas: NotaComun[], marcas, responsable: { id, nombre } | null, puedoMarcar, esEjemplo }`, o `null` si la cuenta no es administradora.
  - Las notas son las de los 14 días que terminan en el último día con datos, de toda la base común. Se arman con `leerNotasComunes` (`servicios/criterio.ts`), la misma función que usa el criterio del servidor, para que «Entraron» coincida con lo que el servidor seleccionó.
- **`administradoras()`**: la lista de administradoras de la agencia, para elegir la responsable. Solo responde a una administradora.
- **`ideas(opciones)`**: las ideas del radar activo, o `null` si `/ideas` está apagada para un cliente.
- **`estadoMedios`** ya existe. Se le suma quién validó la línea y cuándo.

`calibrar/page.tsx` e `ideas/page.tsx` pasan a pedir sus datos en el servidor con `pedidoDePantalla()`, como las demás pantallas.

### D7. Cómo responde la pantalla a cada escritura
Las tres pantallas cambian la pantalla en el acto y después guardan con la acción del servidor:
- **Si falla,** vuelven a como estaba y muestran el aviso de la spec.
- **Si funciona,** la marca o la idea queda con lo que devolvió la base, por ejemplo quién marcó o el id de la idea.

Agregar un medio, en cambio, espera la respuesta antes de cerrar el diálogo, porque puede ser un repetido. Después refresca los datos del layout (`router.refresh()`), para que el medio nuevo aparezca también en el asistente.

### D8. Con mocks, todo igual que hoy
- Las marcas siguen en `localStorage`, a nombre de «administración», que con mocks es la responsable.
- Las ideas y los medios agregados siguen en la memoria de la página, con el aviso «Solo en esta sesión».
- Cambia una sola cosa: con mocks, **las 6 ideas de ejemplo son del radar de Bogotá**, como en la base. Antes se veían en cualquier radar, y eso contradice «Ideas de contenido de cada radar».

### D9. La responsable en «Configurar vista»
- El editor suma un selector «Responsable de calibrar», con la lista de `administradoras()`. Solo lo ve una administradora.
- El valor viaja en el JSON de `guardar_radar` como `responsable_calibracion`. La función lo guarda en `radar_calibration` solo si esa cuenta es administradora de la agencia del radar. Si no lo es, rechaza el guardado.
- Con mocks, el selector muestra «administración» y no se puede cambiar.

## Risks / Trade-offs

- **[Las cuentas del seed son una sola administradora]** → Hay que probar «otra administradora solo mira». El seed suma una segunda cuenta de administradora de prueba, con su contraseña solo en `seed.sql`, como las otras.
- **[«Entraron» calculado en el navegador podría no coincidir con lo que guardó el servidor]** → Las notas se arman con el mismo código que usa el criterio del servidor, y una prueba de `test:base` compara las dos listas.
- **[Una marca guardada pero no mostrada]** → Si la base guarda y la respuesta se pierde, la pantalla vuelve atrás aunque la marca quedó guardada. Al recargar se ve bien. Lo aceptamos: el upsert hace que repetir la marca no dañe nada.
- **[`can_see_story` deja a cualquier administradora leer toda la base común]** → Es lo que ya pasa hoy y lo que Calibrar necesita para mostrar «Quedaron fuera». Las marcas y la responsable, que sí son estrategia, quedan protegidas por radar.
- **[Medios repetidos con otro nombre]** → Los índices únicos atrapan el mismo nombre (sin mayúsculas ni espacios) y el mismo feed. Dos feeds distintos del mismo medio no los detecta. La administradora lo verá en la lista.

## Migration Plan

1. Una migración nueva, `escrituras`:
   - `radar_calibration` con su RLS y su auditoría;
   - el cambio de unicidad y de políticas de `calibration_marks`;
   - `convertir_en_idea`, `agregar_medio` y `created_by` en `media`;
   - los índices únicos y el trigger de la línea;
   - `guardar_radar` actualizado.

   No se edita ninguna migración que ya está en `main`.
2. El seed suma la segunda administradora y pone como responsable de los dos radares a la administradora actual.
3. `supabase db reset`, pruebas pgTAP nuevas y `supabase test db`. Después se regeneran los tipos (`database.types.ts`).
4. No hay datos reales que migrar. **Para volver atrás:** revertir el PR y correr `supabase db reset` en local. El proyecto remoto no se toca.

## Notas de implementación

### Grupo 1

- **La fila de la responsable la crea un trigger al crear el radar** (`responsable_inicial`), no `guardar_radar`. Así cubre cualquier camino: la pantalla, el seed (los radares de ejemplo entran por `seeds/ejemplo.sql`, que no usa `guardar_radar`) o el servidor. `guardar_radar` solo cambia la responsable cuando el JSON trae `responsable_calibracion`. La nueva `guardar_radar` de la migración se generó a partir de la anterior, sin copiarla a mano, con el bloque de la responsable agregado.
- **Que la responsable sea administradora de la agencia** se revisa con `private.es_admin_de_la_agencia(persona, radar)`, que sirve tanto para `es_responsable` como para validar la elección en `guardar_radar`.
- **Validar la línea con la misma línea de ejemplo:** el trigger `validar_linea` corre cuando el `update` nombra `linea`, aunque el valor no cambie. Si la fila era de ejemplo, la deja a nombre de quien la confirmó.
- **Seed:** la segunda cuenta es `admin-2@trafiker.test`. `README.md` y `CONTRIBUTING.md` la nombran; la contraseña está solo en `supabase/seed.sql`.
- **Pruebas:** `supabase/tests/escrituras.test.sql` (33 pruebas) usa las cuentas del seed. Se rompieron a propósito tres protecciones, una por vez (cualquier administradora marca, «Convertir en idea» sin revisar la función, sin el trigger de la línea), y en las tres falló.
- **El rechazo de una responsable que no es administradora** lo prueba pgTAP. Del lado de la app se prueba en el grupo 2 (tarea 2.4), cuando el radar de la pantalla lleve la responsable.

### Grupo 2

- **`leerNotasComunes` en una sola consulta.** Ahora trae tema, actores y artículos de cada nota con una consulta anidada y acepta un filtro `desde`. Calibrar pide las notas de los últimos 14 días contados desde la nota más reciente, no desde hoy: así el seed de noviembre sigue funcionando.
- **Mismo orden en las dos fuentes.** `ordenarSemana` ordena las notas por fecha (más reciente primero) y luego por id. Los artículos de cada nota se ordenan con `ordenarArticulos`. Sin esto, `probar:pantallas` encontraba las mismas notas en otro orden.
- **Un cliente no ve nada de Calibrar.** `calibracion()` devuelve `null` para un cliente, y la página muestra «Esta pantalla es solo para administradores.» sin pedir notas ni marcas.
- **«Nadie» en el selector.** El selector de responsable ofrece «Nadie», las administradoras de la agencia y, si la responsable guardada ya no es administradora, «Ya no es administradora». Con mocks queda fijo en «administración», como hoy.
- **El escenario «Aplicar» usa marcas de la base.** Con `FUENTE=supabase`, `probar:escenarios` inserta las marcas por SQL en el radar de Bogotá y las borra al final, en vez de marcarlas en el navegador.

### Grupo 3

- **Mismo orden del tablero en las dos fuentes.** `ordenarIdeas` pone primero la idea más nueva y, si se crearon a la vez (como las del seed) o no tienen fecha (las de mocks), ordena por título. Las ideas traen `creada`.
- **Con mocks, las ideas son del radar de ejemplo.** El estado compartido guarda cada idea con su radar, el de ejemplo que le pasa el layout. No se importa `mocks/radar` en el navegador: traería las palabras clave del radar de Bogotá al código que descarga el cliente, y `probar:hoy` lo detectó.
- **El tablero se vuelve a armar con lo del servidor.** La página le pone al tablero una clave hecha del radar y de las ideas con su columna. Al cambiar de radar o al crear una idea (`router.refresh()`), el tablero muestra lo que trae la base.
- **Pedir el radar de otro cliente no devuelve nada.** `ideas({ radarId })` con un radar que la cuenta no ve devuelve `null`, como las demás pantallas. Las páginas ya resuelven antes qué radar le toca a cada cuenta.
- **«Convertir en idea» apagada en los radares nuevos.** `vistaInicial` la apaga. Los radares de ejemplo, en mocks y en el seed, usan `vistaDeEjemplo`, que la deja prendida: el seed generado no cambia.

### Grupo 4

- **Solo una administradora ve los controles de Medios.** «Agregar medio» y el selector de línea se muestran solo en la vista de administradora. Un cliente, y «Ver como usuario», ven la línea como texto. Antes, con mocks, cualquiera podía cambiarla en su sesión; la spec dice que solo una administradora la cambia.
- **Quién validó, solo para administradoras.** `estadoMedios` suma `lineaValidada` (nombre y fecha) solo cuando pide una administradora. A un cliente no le llega ningún nombre del equipo.
- **Validar responde con lo que guardó la base.** `validarLinea` hace el update y lee `linea_validada_por` y `linea_validada_at`, que pone el trigger. Si la base no cambió la fila (un cliente, o un medio que no existe), responde «sin permiso».
- **La lista se vuelve a armar con lo del servidor.** Como en Ideas, la página le pone a la lista una clave hecha de los medios y sus líneas. Después de agregar un medio, `router.refresh()` trae la lista nueva y también los medios del layout, así el medio aparece en el asistente.
- **El paso «Medios» del asistente es el cuarto.** Va después de elegir el tipo de protagonista y antes de los actores. El escenario llega ahí directo.

### Grupo 5

- **Una prueba anterior dejaba rastro en el registro de cambios.** `criterio.integracion.test.ts` (del PR #12) agrega un momento el actor «Concejo de Bogotá» al radar de Antioquia y lo quita, pero dejaba sus filas en `audit_log`. Ahora las borra al terminar. Se borraron también los restos de corridas anteriores: la base local quedó con las 75 filas que carga el seed.
- **Calibrar es estática con mocks.** Compilando con `DATA_SOURCE=mocks` (como Vercel), `/calibrar` sale como página estática: con mocks no lee nada por persona. Con `DATA_SOURCE=supabase` se arma en cada pedido, como las demás pantallas.
