# Design

> **Estado:** Fase 1 (modelo de datos). La sección «Seguridad» se completa en la Fase 2. Este documento todavía no tiene código.

## Context

- El punto de partida está en `analisis.md`. Hoy todo sale de `web/src/mocks/` y de `localStorage`. Los tipos están repartidos entre `mocks/tipos.ts`, `lib/criterio.ts`, `lib/calibracion.ts`, `components/shell/Estado.tsx` (`Radar`) y `components/shell/catalogo.ts` (`VistaRadar`).
- Las decisiones P1 a P12 de `analisis.md` (sección 6.5) ya están tomadas, y este diseño las aplica.
- La base es **Postgres** dentro de Supabase. Cinco palabras que se usan abajo:
  - **uuid:** un identificador largo al azar, imposible de adivinar o repetir.
  - **enum:** una lista cerrada de valores, como `directa | cercana | agenda | contexto`.
  - **índice:** un "índice de libro" que hace rápidas las búsquedas por esa columna.
  - **trigger:** una regla que la base ejecuta sola al insertar o cambiar una fila.
  - **vista SQL:** una consulta guardada que se lee como si fuera una tabla.

## Goals / Non-Goals

**Goals:**
- Que cada tabla salga de algo que la app ya usa (tipo, mock, `localStorage` o pantalla), sin inventar datos nuevos.
- Que lo privado de un radar viva en **tablas propias**, para que los permisos (Fase 2) sean simples y difíciles de romper.
- Que `seed.sql` pueda reproducir los mocks de hoy sin perder nada de lo que muestra `/hoy`.
- Que crezca sin reescribir: varias agencias, más canales, más ediciones del brief y más días de notas.

**Non-Goals:**
- Diseñar el pipeline de recolección y análisis. Aquí solo se define **dónde** escribe.
- Optimizar para millones de notas: particiones y vectores quedan documentados para después (Fase 5).
- Mover a la base los catálogos del asistente (objetivos, profesiones, tonos del discurso). Siguen en `onboarding/opciones.ts` (P6).

## Decisions

### D1. Base común global y parte privada aparte

Medios, notas y hechos son **de todos** (el "radar general"). Cada radar guarda su filtro y su resultado.

Lo privado va en **tablas separadas** y no en columnas de la misma tabla:
- `radar_strategy`: tono y postura;
- `radar_keywords`: palabras clave;
- `radar_actor_relations`: relación de cada actor con el protagonista;
- `radar_match_reasons`: los motivos completos del «Entró por…»;
- `calibration_marks`: las marcas de calibración.

- **Por qué:** RLS decide por **fila**, no por columna. Una tabla entera "solo admin" es una regla de una línea, y no se puede filtrar por error al hacer `select *`.
- **Alternativa descartada:** columnas privadas dentro de `radars` con permisos por columna. Postgres da permisos de columna por *rol de base*, y el admin y el cliente usan el mismo rol (`authenticated`). No sirve.

### D2. Identificadores

- **uuid** en todas las tablas (regla del encargo).
- **`slug` único** en `media` y `stories` (`"el-tiempo"`, `"cupo-endeudamiento-bogota"`). Las URL (`/noticia/[id]`), el seed y las pruebas los usan, y así `seed.sql` queda legible.
- **Excepción 1, catálogos fijos con código legible:** `territories.id` (`"bogota"`, `"nacional"`) y `view_elements.id` (`"/hoy"`, `"hoy:cifras"`). El código y la spec ya usan esos códigos, y un uuid solo agregaría traducciones.
- **Excepción 2:** `audit_log.id` es un número que crece solo (`bigint identity`). Ahí lo que importa es el orden y el volumen.

### D3. El resultado del criterio se guarda; los motivos privados, aparte

`radar_story_matches` guarda, por radar y hecho:
- el **nivel**;
- el **«Entró por…» ya escrito en versión de usuario** (`entro_por_usuario`, calculado con `textoEntrada(motivos, "usuario")`).

Los motivos completos, con el texto de las palabras clave, van a `radar_match_reasons`, que solo ven los admins.

- **Por qué:** la cuenta de cliente lee una fila ya lista y nunca recibe la palabra clave, ni siquiera "escondida". El criterio (`criterio.ts`) corre en el servidor: en el pipeline después de cada recolección y en una acción del servidor cuando un admin cambia el radar.
- **Riesgo:** si el radar cambia y no se recalcula, el resultado queda viejo. **Mitigación:** cada fila guarda `evaluated_at` y `criterio_version`. Guardar cambios del radar dispara el recálculo de ese radar.
- **Alternativa descartada:** calcular en cada visita. No deja nada viejo, pero obliga a leer las palabras clave en cada página y no deja historia para Semana ni para la calibración.

### D4. Tono: frente al hecho en la base común; frente al protagonista en el radar (P4)

- `story_articles.tono` (`favor | neutral | contra`) es el tono **de la cobertura frente al hecho**. Es igual para todos y lo usa la Matriz.
- `radar_story_matches.tono_protagonista` (opcional) es el tono **frente al protagonista del radar**. Es del radar, porque depende de quién es el protagonista. Lo llena el análisis cuando exista. En el seed queda vacío.

### D5. Temas como catálogo; actores como texto normalizado (P3)

- `topics` es un catálogo: nombre, slug y grupo (de `gruposTemas`). Los radares y los hechos apuntan a él.
- Los actores siguen como **texto**, con una columna `nombre_normalizado` (minúsculas, sin tildes, igual que `normalizar()` de `criterio.ts`) para comparar e indexar. Un catálogo de actores llegará cuando la recolección real muestre cuántos hay y cómo se repiten.

### D6. La vista del radar, con su catálogo

- `view_elements` copia el catálogo de `catalogo.ts`: secciones, funciones y bloques de Hoy, con su sección madre.
- `radar_sections` guarda, por radar y elemento, si está **visible** y su **orden**. Así cubre el orden del menú, el orden de los bloques de Hoy y lo apagado.
- El nombre del cliente va en `radars.nombre_cliente`. El logo va en **Supabase Storage** (bucket privado `logos`) y `radars.logo_path` guarda su ruta, en lugar del base64 actual.
- **Por qué un catálogo en tabla:** con una llave foránea, la base rechaza un elemento que no existe (por ejemplo, `"/matrix"` mal escrito). Si `catalogo.ts` suma una función, se agrega una fila con una migración.

### D7. Fechas y horas

- Todo momento se guarda con fecha, hora y zona (`timestamptz`). `articles.publicado_at` reemplaza la "hora" suelta de hoy.
- La **fecha del brief** y la de un hecho (`stories.fecha`, `briefs.fecha`) son fechas de **Colombia** (`America/Bogota`). Así "el brief del 24" no cambia según la zona del servidor.

### D8. Qué se calcula y qué se guarda

| Dato | Decisión | Por qué |
|---|---|---|
| Salud, última lectura y notas de hoy de un medio | **Vista** `media_health` sobre `ingestion_runs` y `articles` | Se calcula sola y no se desactualiza. |
| Tabla de Semana (tema × nivel, esta semana vs. la anterior) | **Vista** `radar_weekly_counts` sobre `radar_story_matches` | La spec `revision-semanal` exige que las cifras salgan del criterio y no se escriban a mano. **Reemplaza la tabla `weekly_reviews` del encargo.** |
| Series de tendencias (por hora y por día) | **Tabla** `trend_points`, que llena el pipeline | Recalcularlas en cada visita sobre todas las notas sería lento cuando haya meses de datos. |
| `tendencia` y `delta` de un hecho, resumen IA, confianza | **Columnas** de `stories` | Son salida del análisis y no se pueden recalcular desde la base. |

### D9. Enums y catálogos

- **Enums** (listas estables que el código usa en su lógica): rol de membresía, línea editorial, tono, nivel, veredicto, columna y formato de idea, relación de actor, valor de marca, canal de lectura, tipo de fuente, alcance, edición y estado del brief, canal y estado de envío, estado de lectura, tendencia y estado del radar.
- **Catálogos en tabla** (pueden crecer o necesitan nombre y orden): `territories`, `topics`, `view_elements`.
- Agregar un valor a un enum es fácil, pero **quitarlo no**. Si una lista empieza a cambiar seguido, pasa a catálogo.

### D10. Convenciones para todas las tablas

- `created_at` y `updated_at` en toda tabla que se edita. Un trigger (`private.set_updated_at()`) pone `updated_at` al cambiar la fila.
- `created_by` (usuario que creó la fila, por defecto `auth.uid()`) en lo que crea una persona: clientes, radares, ideas y marcas.
- **Borrado lógico** con `archived_at` en `clients` y `radars`. "Archivar" no borra; la fila se oculta. Las tablas hijas del radar se borran en cascada solo si el radar se borra de verdad.
- Textos con límite donde la spec lo pide (postura ≤ 500) o donde protege la licencia (extracto de nota ≤ 500, P8).
- Nombres de tablas en inglés y columnas de negocio en español (`titular`, `postura`, `nivel`), igual que en el código.

### D11. Tenencia: agencia, clientes, usuarios y membresías (P1, P2)

- `organizations` existe desde ya, aunque hoy haya una sola agencia. Todo cliente pertenece a una.
- `memberships` une un usuario con **una** organización (rol `admin`) **o** con **un** cliente (rol `cliente`). Una restricción `check` impide mezclar las dos.
- Una persona puede tener varias membresías. Por ejemplo, un asesor que ve dos clientes.
- **El rol nunca se lee del navegador.** Sale de `memberships`, y una cuenta no puede crear ni cambiar su propia membresía (lo prueba la Fase 2).

### D12. Verificaciones comunes, ideas por radar (P5)

- `claims` y `fact_checks` cuelgan del **hecho** y son iguales para todos: un dato falso es falso para cualquiera.
- `content_ideas` cuelga del **radar**, porque son estrategia. Hoy `Idea` no tiene radar; aquí se agrega.

### D13. Envíos sin datos de contacto (P9)

`deliveries` registra cada intento de envío de un brief (canal, estado, error). **No guarda** correo ni teléfono. Eso llega con otra propuesta, junto con el permiso de la persona.

## Modelo de datos

### Diagrama entidad-relación

Se lee así: `||--o{` = "uno a muchos"; `||--o|` = "uno a uno (opcional)". Solo van las columnas clave; el detalle está en las fichas.

```mermaid
erDiagram
  organizations ||--o{ clients : tiene
  organizations ||--o{ memberships : "admins de"
  clients ||--o{ memberships : "cuentas de"
  profiles ||--o{ memberships : tiene
  clients ||--o{ radars : tiene

  radars ||--o| radar_strategy : "privado: tono y postura"
  radars ||--o{ radar_keywords : "privado"
  radars ||--o{ radar_aliases : "otros nombres"
  radars ||--o{ radar_actors : sigue
  radar_actors ||--o| radar_actor_relations : "privado: relación"
  radars ||--o{ radar_topics : ""
  topics ||--o{ radar_topics : ""
  radars ||--o{ radar_territories : ""
  territories ||--o{ radar_territories : ""
  radars ||--o{ radar_media : lee
  media ||--o{ radar_media : ""
  radars ||--o{ radar_sections : "vista"
  view_elements ||--o{ radar_sections : ""

  media ||--o{ ingestion_runs : ""
  media ||--o{ articles : publica
  ingestion_runs ||--o{ articles : trajo

  topics ||--o{ stories : ""
  territories ||--o{ stories : ""
  stories ||--o{ story_articles : "cobertura"
  articles ||--o| story_articles : ""
  stories ||--o{ story_actors : ""
  stories ||--o{ story_timeline : ""
  stories ||--o{ story_facts : ""
  stories ||--o{ story_perspectives : "tres miradas"
  articles ||--o{ story_perspectives : ""
  stories ||--o{ claims : ""
  claims ||--o{ fact_checks : ""
  topics ||--o{ trend_points : ""

  radars ||--o{ radar_story_matches : "entró"
  stories ||--o{ radar_story_matches : ""
  radar_story_matches ||--o{ radar_match_reasons : "privado: motivos"
  radars ||--o{ calibration_marks : "privado"
  stories ||--o{ calibration_marks : ""
  profiles ||--o{ calibration_marks : marcó

  radars ||--o{ briefs : ""
  briefs ||--o{ deliveries : ""
  radars ||--o{ content_ideas : ""
  stories ||--o{ content_ideas : ""
  organizations ||--o{ audit_log : ""

  radars {
    uuid id PK
    uuid client_id FK
    text nombre
    text protagonista
    radar_estado estado
    timestamptz archived_at
  }
  stories {
    uuid id PK
    text slug UK
    uuid topic_id FK
    text territory_id FK
    date fecha
  }
  articles {
    uuid id PK
    uuid media_id FK
    text url UK
    text url_hash UK
    timestamptz publicado_at
  }
  radar_story_matches {
    uuid id PK
    uuid radar_id FK
    uuid story_id FK
    nivel nivel
    text entro_por_usuario
  }
```

### Fichas por tabla

**Quién lee y escribe** (detalle y pruebas en la Fase 2):
- **A** = administrador de la agencia dueña del dato;
- **C** = cuenta de cliente, solo para sus radares;
- **P** = pipeline o servidor con la service role (la llave del servidor que se salta RLS; nunca va al navegador);
- **—** = nadie.

#### Tenencia y acceso (migración `0001_tenencia`)

| Tabla | Para qué · viene de | Columnas clave | Únicos e índices | Lee | Escribe |
|---|---|---|---|---|---|
| `organizations` | La agencia (P1). Nuevo. | `nombre`, `slug` | `slug` único | A | P (seed) |
| `clients` | Cada candidato o figura. Reemplaza `Campana` (muerta). | `organization_id`, `nombre`, `tipo` (texto: candidato, magistrado…), `archived_at`, `created_by` | (`organization_id`, `nombre`) único; índice parcial por `organization_id` donde `archived_at is null` | A · C (el suyo) | A |
| `profiles` | Datos visibles de cada usuario, 1:1 con `auth.users`. Nuevo. | `id` = `auth.users.id`, `nombre` | PK | A (de su agencia) · cada uno el propio | Trigger al crear el usuario · cada uno su `nombre` |
| `memberships` | Usuario ↔ agencia (rol `admin`) o usuario ↔ cliente (rol `cliente`). Reemplaza el "modo" de `localStorage`. | `user_id`, `organization_id` **o** `client_id`, `rol` (enum `membership_role`), `created_by` | `check`: exactamente uno de los dos, y debe coincidir con el rol. (`user_id`, `organization_id`) y (`user_id`, `client_id`) únicos. Índices por `user_id` y `client_id`. | A · C (las propias) | A (nunca la propia) |

#### Catálogos (migración `0001_tenencia`)

| Tabla | Para qué · viene de | Columnas clave | Lee | Escribe |
|---|---|---|---|---|
| `territories` | 33 departamentos + `nacional`. Viene de `departamentos` (`mocks/campanas.ts`). | `id` texto (`"bogota"`), `nombre`, `abreviatura`, `tipo` (`departamento` / `nacional`) | Todos los usuarios con sesión | Migración |
| `topics` | Temas. Viene de `gruposTemas` (`onboarding/opciones.ts`), `temasSensibles` y los temas de `mocks/tendencias.ts`. | `slug` único, `nombre` único, `grupo` | Todos los usuarios con sesión | A |
| `view_elements` | Secciones, funciones y bloques de Hoy. Viene de `catalogo.ts`. | `id` texto (`"/hoy"`, `"hoy:cifras"`), `tipo` (`seccion` / `funcion` / `bloque_hoy`), `seccion_id`, `es_vista` | Todos los usuarios con sesión | Migración |

La posición de cada departamento en el mapa de hexágonos (`c`, `r`) **se queda en el código**: es dibujo, no dato.

#### Radar (migración `0002_radar`)

| Tabla | Para qué · viene de `Radar` | Columnas clave | Únicos e índices | Lee | Escribe |
|---|---|---|---|---|---|
| `radars` | El radar. | `client_id`, `nombre`, `protagonista`, `objetivo`, `tamano`, `roles` (texto del asistente), `ediciones` (lista de `brief_edicion`), `nombre_cliente`, `logo_path`, `estado` (`activo` / `pausado`), `es_ejemplo`, `archived_at`, `created_by` | (`client_id`, `nombre`) único; índice por `client_id` donde `archived_at is null` | A · C | A |
| `radar_strategy` 🔒 | Tono y postura. | `radar_id` (PK), `tono`, `postura` (`check` ≤ 500) | PK | **A** | A |
| `radar_keywords` 🔒 | Palabras clave (`claves`). | `radar_id`, `palabra`, `normalizada` | (`radar_id`, `normalizada`) único | **A** | A |
| `radar_aliases` | Otros nombres del protagonista (`otrosNombres`). | `radar_id`, `alias`, `normalizado` | (`radar_id`, `normalizado`) único | A · C | A |
| `radar_actors` | Actores que sigue el radar (`actores`). | `radar_id`, `nombre`, `nombre_normalizado` | (`radar_id`, `nombre_normalizado`) único | A · C | A |
| `radar_actor_relations` 🔒 | Rival, aliado o entidad (`relaciones`). Sin fila = «solo seguimiento». | `radar_actor_id` (PK), `relacion` (enum `actor_relacion`, sin `seguimiento`) | PK | **A** | A |
| `radar_topics` | Temas del radar (`temas`). | `radar_id`, `topic_id` | PK compuesta | A · C | A |
| `radar_territories` | Territorios del radar (`territorioIds`). Sin filas = «sin dato». | `radar_id`, `territory_id` | PK compuesta | A · C | A |
| `radar_media` | Medios con su canal (`lecturas`) y medios propios (`mediosPropios`). | `radar_id`, `media_id` (vacío si es propio), `canal` (enum `lectura_canal`), `nombre_propio`, `url_propia`, `alcance_propio` | `check`: o tiene `media_id` o tiene nombre y URL propios. (`radar_id`, `media_id`, `canal`) único. | A · C | A |
| `radar_sections` | Vista: visible y orden (`VistaRadar.apagadas`, `orden`, `ordenHoy`). | `radar_id`, `element_id`, `visible`, `orden` | PK compuesta | A · C | A |

🔒 = tabla privada: solo administradores.

El texto de territorio que se muestra hoy («Bogotá D. C.») ya no se guarda: sale de `territories.nombre`.

#### Fuentes y recolección (migración `0003_fuentes`)

| Tabla | Para qué · viene de | Columnas clave | Únicos e índices | Lee | Escribe |
|---|---|---|---|---|---|
| `media` | Catálogo común de medios (`Medio`). | `slug`, `nombre`, `inicial`, `fuente_tipo` (`rss` / `google_news` / `gdelt`), `feed`, `region`, `alcance`, `linea` (por defecto `a_validar`), `linea_es_ejemplo`, `linea_validada_por`, `linea_validada_at`, `activo` | `slug` único | Todos los usuarios con sesión | A (línea editorial) · P (alta de medios) |
| `ingestion_runs` | Cada lectura de un medio (nuevo; de aquí sale la salud). | `media_id`, `inicio`, `fin`, `estado` (`corriendo` / `ok` / `error`), `notas_leidas`, `notas_nuevas`, `error` | Índice (`media_id`, `inicio` desc) | A | P |
| `articles` | Cada nota publicada por un medio (`Articulo` sin tono ni intensidad). | `media_id`, `url`, `url_hash` (sha-256 de la URL, generado), `titular`, `extracto` (`check` ≤ 500), `publicado_at`, `canal` (`prensa` / `redes`), `ingestion_run_id` | `url_hash` único (P8: sin duplicados). Índices (`media_id`, `publicado_at` desc) y (`publicado_at` desc) | A · C (solo si su hecho entró a un radar suyo) | P |
| `media_health` (vista) | Salud, última lectura y notas de hoy de cada medio. | — | — | Igual que `media` | — |

#### Análisis (migración `0004_analisis`)

| Tabla | Para qué · viene de | Columnas clave | Únicos e índices | Lee | Escribe |
|---|---|---|---|---|---|
| `stories` | Hecho: notas agrupadas (`Noticia`, `NotaComun`). | `slug`, `titular`, `resumen`, `resumen_ia`, `confianza_ia` (0–100), `topic_id`, `territory_id`, `alcance`, `fecha` (Colombia), `canal`, `tendencia`, `delta` | `slug` único. Índices (`fecha` desc), (`territory_id`, `fecha`), (`topic_id`, `fecha`) | A · C (si entró a un radar suyo) | P |
| `story_articles` | Cobertura de cada medio dentro del hecho (`Noticia.articulos`). | `story_id`, `article_id`, `tono`, `intensidad` (1–3) | PK (`story_id`, `article_id`); `article_id` único (una nota pertenece a un solo hecho) | Igual que `stories` | P |
| `story_actors` | Actores que nombra el hecho (`Noticia.actores`). | `story_id`, `nombre`, `nombre_normalizado`, `rol`, `menciones` | PK (`story_id`, `nombre_normalizado`); índice por `nombre_normalizado` | Igual que `stories` | P |
| `story_timeline` | Línea de tiempo (`lineaDeTiempo`). | `story_id`, `ocurrido_at`, `texto`, `orden` | Índice (`story_id`, `orden`) | Igual que `stories` | P |
| `story_facts` | Datos clave **con su fuente** (`datosClave`). | `story_id`, `dato`, `fuente`, `url` (obligatoria), `orden` | Índice (`story_id`, `orden`) | Igual que `stories` | P |
| `story_perspectives` | Mismo hecho, tres miradas (`tresMiradas`). | `story_id`, `linea` (`izquierda` / `centro` / `derecha`), `article_id`, `resaltar` (lista de palabras) | PK (`story_id`, `linea`) | Igual que `stories` | P |
| `radar_story_matches` | Qué hechos entraron a cada radar (resultado de `evaluar`). | `radar_id`, `story_id`, `nivel`, `entro_por_usuario`, `tono_protagonista` (opcional), `evaluated_at`, `criterio_version` | (`radar_id`, `story_id`) único; índice (`radar_id`, `nivel`) | A · C | P (y el servidor al recalcular) |
| `radar_match_reasons` 🔒 | Motivos completos (`Motivo`): nombre, actor con relación, tema, palabra clave. | `match_id`, `tipo`, `texto`, `relacion`, `nacional`, `orden` | Índice por `match_id` | **A** | P |
| `claims` | Afirmación por verificar (`Verificacion.dato` y `dicho`). | `story_id`, `texto`, `quien`, `media_id`, `dicho_url` (obligatoria), `dicho_at`, `article_id` (opcional) | Índice por `story_id` | A · C (si el hecho es suyo) | P |
| `fact_checks` | Contraste y veredicto (`Verificacion.contraste`, `veredicto`, `confianza`). | `claim_id`, `veredicto`, `confianza`, `fuente`, `fuente_tipo` (`oficial` / `fact_checker`), `dice`, `url` (obligatoria), `checked_at` | Índice (`claim_id`, `checked_at` desc) | Igual que `claims` | P |
| `trend_points` | Series por tema (`SerieTema.h24`, `d7`, `d30`, `interesTrends`). | `topic_id`, `fuente` (`medios` / `google_trends`), `granularidad` (`hora` / `dia`), `momento`, `valor` | PK (`topic_id`, `fuente`, `granularidad`, `momento`) | A · C (son agregados) | P |
| `radar_weekly_counts` (vista) | Tabla de Semana: hechos por tema y nivel en cada semana. | — | — | Igual que `radar_story_matches` | — |

#### Salida y calibración (migración `0005_salida`)

| Tabla | Para qué · viene de | Columnas clave | Únicos e índices | Lee | Escribe |
|---|---|---|---|---|---|
| `briefs` | Brief por radar, fecha y edición (objeto `brief` de `mocks/noticias.ts`). | `radar_id`, `fecha`, `edicion` (`manana` / `tarde` / `noche`), `estado` (`borrador` / `listo` / `enviado` / `error`), `resumen` (las 3 frases), `ventana_desde`, `ventana_hasta` | (`radar_id`, `fecha`, `edicion`) único | A · C (solo `listo` o `enviado`) | P |
| `deliveries` | Cada intento de envío (P9: sin contacto). | `brief_id`, `canal` (`correo` / `whatsapp`), `estado` (`pendiente` / `enviado` / `fallido`), `intento_at`, `error` | Índice por `brief_id` | A | P |
| `content_ideas` | Ideas de contenido del radar (`Idea` + radar, P5). | `radar_id`, `story_id`, `columna`, `titulo`, `gancho`, `angulo`, `tono` (texto de la pieza), `formato`, `duracion`, `dato_texto`, `dato_fuente`, `dato_url`, `confianza`, `guion` (lista), `created_by` | Índice (`radar_id`, `columna`) | A · C (si Ideas está encendida) | A · P |
| `calibration_marks` 🔒 | Marcas de calibración (`Marca`). | `radar_id`, `story_id`, `valor` (`importa` / `no` / `saltar`), `marked_by`, `marked_at` | (`radar_id`, `story_id`, `marked_by`) único: una marca por persona, listo para medir el acuerdo entre dos (cambio 3). Índice por `radar_id`. | **A** | A |

#### Auditoría (migración `0005_salida`)

| Tabla | Para qué | Columnas clave | Lee | Escribe |
|---|---|---|---|---|
| `audit_log` 🔒 | Quién cambió qué en la configuración (radares y sus tablas, clientes, membresías). Nuevo. | `id` (número), `organization_id`, `actor_id`, `tabla`, `registro_id`, `accion` (`insert` / `update` / `delete`), `antes`, `despues` (jsonb), `created_at` | **A** | Triggers (nadie a mano) |

Los permisos (RLS, funciones `private.is_admin()` y `private.has_radar_access()`) van en `0006_rls` y se diseñan en la Fase 2. **Toda tabla nace con RLS activado desde su propia migración**, sin reglas todavía. Sin reglas, nadie lee nada hasta `0006`: el error queda del lado seguro.

### Mapeo de los tipos actuales a tablas

| Tipo actual | Pasa a | Se conserva | Se separa o calcula | Cambia de nombre | Por qué |
|---|---|---|---|---|---|
| `Medio` | `media` + vista `media_health` | nombre, inicial, region, alcance, linea, feed | `salud`, `ultimaLectura` y `notasHoy` se calculan | `id` → `slug`; `tipo` → `fuente_tipo`; `lineaEjemplo` → `linea_es_ejemplo` | "Tipo" chocaba con "canal" (sección 0 del análisis). La salud se calcula para que no mienta. |
| `Articulo` | `articles` + `story_articles` | titular, url | `tono` e `intensidad` van a `story_articles` | `medioId` → `media_id`; `hora` → `publicado_at` (fecha completa) | El tono y el despliegue son de la cobertura dentro del hecho, no de la nota sola (D4). |
| `Mirada` | `story_perspectives` | resaltar | `medioId` y `titular` salen de la nota enlazada | — | El titular ya está en `articles`, así que no se copia. |
| `Noticia` | `stories` + `story_articles`, `story_actors`, `story_timeline`, `story_facts`, `story_perspectives` | titular, resumen, alcance, tendencia, delta | listas → tablas hijas | `id` → `slug`; `tema` → `topic_id`; `territorioId` → `territory_id`; `resumenIA` → `resumen_ia`; `confianzaIA` → `confianza_ia` | Es un **hecho**, no una nota (análisis 6.1). `territorio` (texto) se quita: sale del catálogo. |
| `NotaComun` (criterio) | Se arma desde `stories` + `story_actors` + `story_articles` + `articles` | todo | — | — | El criterio sigue recibiendo la misma forma; el repositorio la arma. |
| `Verificacion` | `claims` + `fact_checks` | dato, veredicto, confianza | `dicho` → columnas de `claims`; `contraste` → `fact_checks` | `noticiaId` → `story_id` | Una afirmación puede tener varios contrastes con el tiempo. |
| `Idea` | `content_ideas` | todo | `dato` → 3 columnas | `noticiaId` → `story_id` | **Se agrega `radar_id`** (P5). `tono` sigue como texto: es el tono de la pieza, no el enum `Tono`. |
| `SerieTema` | `trend_points` | valores | `h24`, `d7` y `d30` pasan a una fila por momento; `delta` y `tendencia` se calculan | — | Una lista fija de 24 o 30 números no sirve para más días. |
| `interesTrends` | `trend_points` con `fuente = google_trends` | — | — | — | Hoy es inventado y marcado como ejemplo. En el seed queda vacío o marcado. |
| `enAscenso` | Nada por ahora | — | Se calculará desde `story_actors` | — | Fuera de alcance. |
| `Campana` | Nada | — | — | — | Sin uso. Su papel lo cumplen `clients` y `radars`. |
| `Radar` | `radars` + 9 tablas `radar_*` | nombre, protagonista, objetivo, tamano, roles | lo privado va a 🔒 (D1); las listas van a tablas | `creado` → `created_at`; `briefs` (texto) → `ediciones` (lista); `ejemplo` → `es_ejemplo`; `lecturas` + `mediosPropios` → `radar_media` | Permisos por fila (D1) e integridad con llaves foráneas. |
| `VistaRadar` | `radar_sections` + `radars.nombre_cliente` + `radars.logo_path` | — | el logo pasa de base64 a Storage | `cliente` → `nombre_cliente`; `apagadas` → `visible = false` | D6. |
| `Marca` | `calibration_marks` | valor, fecha | — | `marca` → `valor`; `por` → `marked_by` (usuario real) | Ya no dice "administración": dice quién. |
| `Evaluacion` / `Motivo` | `radar_story_matches` + `radar_match_reasons` 🔒 | nivel, motivos | el texto de usuario se guarda ya escrito | — | D3. |
| `brief` (objeto) | `briefs` | fecha, resumen (`enTreintaSegundos`) | `horario` sale de la edición; `actualizado` → `updated_at`; `cliente` → `radars.nombre_cliente` | `edicion` → enum | Un brief por radar, fecha y edición. |
| `departamentos` | `territories` | id, nombre, abr | la posición en el mapa se queda en el código | `abr` → `abreviatura` | D6 y D2. |
| `Modo` (`localStorage`) | `memberships.rol` | — | — | `admin` / `usuario` → `admin` / `cliente` | Deja de ser una preferencia y pasa a ser un permiso. |

### Ajustes al implementar (grupo 3)

Lo que cambió frente a las fichas de arriba al escribir las migraciones:

- **Nombres de archivo:** las migraciones usan el formato de Supabase (`AAAAMMDDHHMMSS_tenencia.sql` … `_salida.sql`) en lugar de `0001_` … `0005_`. El orden y los temas son los mismos.
- **`private.normalizar()`:** normaliza igual que `normalizar()` de `criterio.ts` (minúsculas, sin tildes, solo letras y números). Las columnas `normalizada`, `normalizado` y `nombre_normalizado` se calculan solas con ella, así que la base garantiza que no se repitan.
- **`private.limpiar_url()`:** un trigger limpia la URL de cada nota antes de guardarla (quita el `#…` y los parámetros de seguimiento) y calcula `url_hash`. Así, la misma nota con `?utm_source=` choca con la que ya existe.
- **`public.fecha_colombia()`:** da la fecha de Colombia de un momento (D7).
- **`view_elements`** suma `nombre`, `ayuda` y `orden`, copiados de `catalogo.ts`.
- **`stories.es_ejemplo` y `trend_points.es_ejemplo`:** marcan los datos de ejemplo, para que la pantalla diga «Datos de ejemplo».
- **`media`:** un `check` impide una línea editorial distinta de «a validar» si no es de ejemplo o si no la validó una persona.
- **`radar_media.media_id`:** la llave hacia `media` se agrega en la migración de fuentes, porque `media` se crea después.
- **`alcance`** es una sola lista (`local`, `regional`, `nacional`, `internacional`) para medios, medios propios y hechos.

### Ajustes al implementar (grupo 5)

- **El seed son dos archivos.** `supabase/seed.sql` (a mano: agencia, clientes y 3 cuentas de prueba) y `supabase/seeds/ejemplo.sql` (generado por `web/scripts/generar-seed.ts` desde los mocks). Así los mocks y la base no se separan, y las contraseñas de prueba viven en un solo lugar.
- **Tres cuentas, no dos:** administradora, cliente A y cliente B, para poder probar que A y B no se cruzan.
- **El segundo cliente tiene su radar** («Radar de ejemplo · Antioquia», con Ideas apagada), para probar el aislamiento y la vista con datos reales.
- **`radar_story_matches` ya viene calculado** con `dominio/criterio.ts` y `criterio_version = 'seed-1'`. El grupo 8 lo recalcula en el servidor.
- **El radar de ejemplo pasó de `Estado.tsx` a `web/src/mocks/radar.ts`**, para que el generador lo lea sin cargar la interfaz. La app usa el mismo objeto.
- **`media_health.notas_hoy` da 0 con el seed:** cuenta las notas de hoy y las de ejemplo son del 24 de noviembre de 2026. Las cifras de la web («notasHoy») eran inventadas.

### Ajustes al implementar (grupo 6)

- **El repositorio usa las formas que la interfaz ya conoce** (`Noticia`, `Medio`, `Verificacion`, `SerieTema`), en `web/src/datos/tipos.ts`. Así `VistaHoy.tsx` no cambia al cambiar la fuente.
- **Con Supabase, `notas` trae solo los hechos que entraron al radar, con `entradas`** (nivel y «Entró por…» de usuario ya escritos). Con mocks, `entradas` es `null` y la pantalla calcula el criterio como antes.
- **El delta de un tema se calcula:** último día frente al anterior, y «sube» o «baja» desde ±10 %. Con los mocks da la misma lectura en los 8 temas; las cifras pueden variar unos puntos.
- **Una afirmación sin contraste no se muestra** en Verificaciones: la forma actual siempre lleva un contraste.
- **La marca «Datos de ejemplo»** en Hoy sale de `esEjemplo` (radar o hechos marcados como ejemplo).
- **El repositorio recibe el cliente de Supabase** (no lo crea), para poder probarlo con las cuentas de prueba (`npm run test:base`).

### Ajustes al implementar (grupo 7)

- **La sesión se lee detrás de `<Suspense>`** (`app/layout.tsx`, `ConCuenta`) y después de `await connection()`, porque el proyecto usa `cacheComponents`: leer cookies o la hora fuera de Suspense rompe el prerender. Con mocks no se lee nada y todo se prerenderiza como antes.
- **`proxy.ts` decide antes de mostrar:** sin sesión, a `/login`; cliente en una pantalla de administración, el aviso «solo para administradores» con código 403 (`/solo-administradores`). Las pantallas de administración están en `lib/rutas.ts` y una prueba las compara con el menú. Incluye `/onboarding` (el asistente).
- **«Salir» hace una carga completa de `/login`** (sin dejar la pantalla en el historial) y el servidor pide `no-store`: así «Atrás» vuelve a pasar por el proxy y no muestra datos guardados en el navegador.
- **El rol sale de `memberships`:** una cuenta de cliente siempre está en modo usuario, aunque su navegador guarde «admin».
- **Pendiente para el grupo 8:** el código JavaScript de la app todavía incluye los mocks (el radar de ejemplo con sus palabras clave), porque `ProveedorApp` los importa. No son datos de la base, pero con `DATA_SOURCE=supabase` no deberían llegar al navegador.
- **Resuelto en el grupo 8:** ver abajo.

### Ajustes al implementar (grupo 8)

- **El criterio se calcula en el servidor** (`web/src/servicios/criterio.ts`) con la misma función del dominio (`calcularEntradas`, `VERSION_CRITERIO = "1"`). El resultado se guarda de una sola vez con la función `reemplazar_entradas_radar` (migración `criterio_servidor`): borra las entradas del radar y escribe las nuevas, con sus motivos. Solo el servidor (`service_role`) puede llamarla.
- **Recálculo:** la acción `recalcularCriterio(radarId)` existe y solo la usa una admin que ve ese radar. Todavía **no hay pantalla que guarde un radar en la base**: con `DATA_SOURCE=supabase`, crear, cambiar o borrar un radar muestra el aviso «Todavía no se guarda en la base» y no cambia nada. Guardar radares en la base queda para un cambio posterior; ese cambio llamará al recálculo.
- **Los radares llegan desde el servidor:** con `DATA_SOURCE=supabase`, `ProveedorApp` recibe los radares de la cuenta y ya no usa el radar de ejemplo. El código de la app que baja al navegador no trae sus palabras clave (lo revisa `probar:hoy`). El radar elegido se guarda en la cookie `trafiker-radar` para que el servidor sepa cuál mostrar.
- **Hoy recibe solo lo que puede ver:** con cuenta de cliente, el servidor quita los bloques apagados antes de enviar (otros hechos, resumen, medios, verificaciones, cifras) y nunca manda motivos ni palabras clave. El «Entró por…» de usuario ya viene escrito desde la base.
- **Sello de verificación:** si la sección Verificación está apagada para quien mira, Hoy ya no muestra el sello («Falso», «Verificado»…) en las tarjetas. Es un cambio visible también con mocks en modo usuario; el resto de Hoy es igual a `main` (comparado a 1280 y 360 px).
- **Pendiente:** el detalle de una nota y las demás pantallas siguen leyendo los mocks. Se conectan en cambios posteriores.


### Ajustes al implementar (grupo 9)

- **Cada escenario de las cuatro specs tiene su prueba:** pgTAP (`supabase/tests/`, incluye `escenarios_base_comun.test.sql` para URL limpia, enlace obligatorio, extracto corto, hechos con varias coberturas, tono separado, fecha de Colombia y tendencias sin radar), `npm run test:base`, `probar:acceso`, `probar:hoy` y `probar:escenarios` (pantallas, con las dos fuentes).
- **«Se ve qué otro nombre coincidió»:** las notas del día del seed no entran por «Andrea», así que Hoy no lo muestra hoy. Se prueba en Calibrar (que lee los mocks), en la base (el motivo guardado) y en las pruebas del dominio.
- **«Abrir la fuente desde Hoy»:** la tarjeta abre el detalle de la nota, y sus enlaces son las fuentes guardadas. El detalle todavía lee los mocks; con el seed los enlaces son los mismos.
- **«El resultado se actualiza al cambiar el radar»:** el recálculo en el servidor está probado (agregar un actor cambia lo que entra), pero la app todavía no guarda radares en la base (ver grupo 8).
- **Pendiente para otro cambio:** con `DATA_SOURCE=supabase`, la paleta (⌘K) sigue ofreciendo las notas de ejemplo del código en «Noticias de hoy», sin importar el radar. No son datos de la base, pero al conectar datos reales la paleta debe leer las notas del radar activo.

## Seguridad

Los permisos viven **dentro de la base**, con RLS. RLS es una regla por tabla que la base revisa en cada consulta: «esta persona solo ve, o solo cambia, estas filas». Así, aunque alguien pida los datos sin pasar por las pantallas, la base no le entrega lo que no le corresponde (spec `cuentas-y-permisos`).

### Quién es quién

- **Sin sesión (`anon`):** no ve ni cambia nada. Ninguna regla menciona a `anon`.
- **Con sesión (`authenticated`):** lo que ve sale de sus filas en `memberships`.
  - **Administradora:** pertenece a una agencia. Ve y configura todo lo de esa agencia, y nada de otras agencias.
  - **Cuenta de cliente:** pertenece a uno o más clientes. Ve solo los radares no archivados de esos clientes y lo que entró a ellos. Nunca ve lo privado.
- **Servidor (`service_role`):** la recolección, el análisis y las acciones del servidor. Se salta RLS y nunca llega al navegador.

### Funciones de apoyo

Viven en el esquema `private`, que la API no expone. Son `security definer`: leen `memberships` sin chocar con las reglas de esa misma tabla. Todas usan `auth.uid()`, nunca un dato que mande el navegador.

| Función | Devuelve verdadero si quien consulta… |
|---|---|
| `private.is_admin_of_org(org)` | es administradora de esa agencia |
| `private.is_admin_of_client(cliente)` | es administradora de la agencia de ese cliente |
| `private.is_admin_of_radar(radar)` | es administradora de la agencia dueña del radar |
| `private.is_any_admin()` | es administradora de alguna agencia |
| `private.has_client_access(cliente)` | es administradora de su agencia o pertenece a ese cliente |
| `private.has_radar_access(radar)` | es administradora del radar, o pertenece a su cliente y el radar no está archivado |
| `private.can_see_story(hecho)` | es administradora de alguna agencia, o el hecho entró a un radar al que tiene acceso |
| `private.section_visible(radar, elemento)` | ese elemento de la vista está prendido en el radar (sin fila = prendido) |

### Regla por tabla

**L** = leer · **E** = crear, cambiar o borrar · 🔒 = solo administradoras · «—» = nadie con sesión (solo el servidor).

| Tabla | L | E |
|---|---|---|
| `organizations` | admin de esa agencia | — |
| `clients` | `has_client_access` | admin de la agencia (crear y cambiar; no borrar: se archiva) |
| `profiles` | el propio, o admin de una agencia donde esa persona tiene pertenencia | el propio (solo `nombre`) |
| `memberships` | las propias, o admin de la agencia | admin de la agencia, **nunca sobre su propia fila** |
| `territories`, `view_elements` | cualquiera con sesión | — (migraciones) |
| `topics` | cualquiera con sesión | cualquier admin |
| `radars` | `has_radar_access` | admin del radar (incluye borrar) |
| `radar_aliases`, `radar_actors`, `radar_topics`, `radar_territories`, `radar_media`, `radar_sections` | `has_radar_access` | admin del radar |
| 🔒 `radar_strategy`, `radar_keywords`, `radar_actor_relations` | admin del radar | admin del radar |
| `media` | cualquiera con sesión | admin: solo la línea editorial y quién la validó (permiso por columna) |
| `media_health` (vista) | cualquiera con sesión: solo estado, última lectura y conteo de hoy | — |
| `ingestion_runs` | cualquier admin | — |
| `articles` | admin, o si su hecho cumple `can_see_story` | — |
| `stories`, `story_articles`, `story_actors`, `story_timeline`, `story_facts`, `story_perspectives` | `can_see_story` | — |
| `claims`, `fact_checks` | `can_see_story` del hecho | — |
| `trend_points` | cualquiera con sesión (son agregados) | — |
| `radar_story_matches` | `has_radar_access` | — |
| 🔒 `radar_match_reasons` | admin del radar | — |
| `radar_weekly_counts` (vista) | lo mismo que `radar_story_matches` | — |
| `briefs` | admin del radar; cliente solo si está `listo` o `enviado` | — |
| `deliveries` | admin del radar | — |
| `content_ideas` | admin del radar; cliente si «Ideas» está prendida en su radar | admin del radar; el cliente **solo puede mover la idea de columna** |
| 🔒 `calibration_marks` | admin del radar | admin del radar; `marked_by` tiene que ser ella misma |
| 🔒 `audit_log` | admin de la agencia | — (lo escriben triggers) |

### Decisiones

- **`media_health` se lee como dueña (`security_invoker = false`).** Así, una cuenta de cliente ve el estado de los medios de su bloque «Medios» sin leer `ingestion_runs` ni todas las notas. Solo expone el estado, la hora de la última lectura y el conteo de hoy: nada de ningún radar.
- **Ideas: el cliente puede moverlas de columna,** como hoy en la vista de usuario. Un trigger rechaza cualquier otro cambio que venga de una cuenta que no es admin.
- **El rol nunca se cambia desde la cuenta propia:** la regla de escritura de `memberships` exige `user_id <> auth.uid()`. Además, solo una admin de la misma agencia puede crear pertenencias, así que nadie se suma solo a una agencia ni a un cliente.
- **`audit_log`:** lo llenan triggers `security definer` en `clients`, `memberships`, `radars` y las tablas `radar_*`. Guardan quién (`auth.uid()`), cuándo, qué tabla y fila, y el antes y el después.
- **Los temas son de todas las agencias:** cualquier admin puede agregarlos. Si un día hay varias agencias que no deben compartirlos, `topics` suma `organization_id`.
- **Archivar no es borrar:** un cliente no ve radares archivados. La admin sí los ve, para poder restaurarlos.

### Pruebas (pgTAP)

Cada regla tiene su prueba en `supabase/tests/`, con tres cuentas de prueba: una administradora, una cuenta del cliente A y una del cliente B. Lo mínimo que se prueba:

- `anon` no ve nada.
- A no ve nada de B: radares, hechos, briefs ni ideas.
- Ningún cliente recibe nada de las tablas 🔒, aunque las pida directo.
- Nadie se cambia su propio rol.
- Un cliente no escribe en la base común.
- Un cliente solo mueve ideas.
- Cada cambio de configuración deja su fila en `audit_log`.

## Risks / Trade-offs

- **[36 tablas y 2 vistas es mucho para un equipo que aprende]** → Se agrupan en 6 migraciones con un tema cada una, y cada ficha dice de dónde viene. Las tablas hijas de `stories` y de `radars` son simples (pocas columnas, sin lógica).
- **[El resultado del criterio puede quedar viejo]** (D3) → `evaluated_at`, `criterio_version` y recálculo al guardar el radar.
- **[Actores como texto: el mismo actor escrito distinto cuenta como dos]** → `nombre_normalizado`, igual que hoy. El catálogo de actores llega con datos reales.
- **[`view_elements` duplica `catalogo.ts`]** → Una prueba compara las dos listas y falla si se separan.
- **[Mientras solo `/hoy` lea de la base, los radares del asistente siguen en `localStorage`]** → Con `DATA_SOURCE=supabase`, `/hoy` usa los radares de la base de la cuenta con sesión, y el asistente queda solo para admins en modo mocks. Queda escrito en los pendientes.
- **[Proyecto remoto en EE. UU. (P10)]** → Nada real sube hasta decidirlo. `db push` se hace solo con tu OK y primero con `--dry-run`.

## Migration Plan

1. Base local: migraciones `0001_tenencia` → `0006_rls`, en orden, cada una con su tema.
2. `seed.sql` con los datos de los mocks, marcado como ejemplo: 1 agencia, 1 cliente, el radar «Andrea (ejemplo)», 2 cuentas de prueba (admin y cliente) y un segundo cliente para probar el aislamiento.
3. `supabase db reset` debe correr limpio, y `supabase test db` pasa las pruebas de permisos.
4. Tipos generados a `web/src/lib/db/database.types.ts`.
5. Remoto: solo con tu OK, primero `supabase db push --dry-run` y después `db push`.
6. **Cómo volver atrás:** en local, `supabase db reset` en una rama anterior. En remoto, cada migración nueva es una migración que deshace, nunca se edita una ya aplicada. Hasta subir datos reales, también se puede reiniciar el proyecto remoto.

## Open Questions

- **P11** (lenguaje del pipeline) no cambia el esquema. Se decide cuando se escriba el recolector.
- Nombres finales de los buckets de Storage y su tamaño máximo (hoy el logo tiene un límite de 150 KB por spec). Se fijan en la Fase 3 sin cambiar el modelo.
