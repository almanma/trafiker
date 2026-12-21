# Design

## Context

- La base ya tiene las tablas para notas reales:
  - `articles`: cada nota, con un trigger que limpia la URL y calcula su huella (`url_hash`, única);
  - `stories`: los hechos, con `es_ejemplo`;
  - `story_articles`, con el tono y el despliegue de cada nota;
  - `story_actors` y `story_facts`;
  - `ingestion_runs`, que ya alimenta la vista `media_health` de la pantalla Medios.
- Los catálogos comunes ya existen: `topics` (30 temas) y `territories` (34). Los 12 medios tienen su `fuente_tipo` (`rss`, `google_news` o `gdelt`) y su `feed`:
  - en RSS, la URL del feed;
  - en Google News, una búsqueda como `site:semana.com when:1d`;
  - en GDELT, una consulta como `domain:elheraldo.co sourcecountry:CO`.
- El criterio corre en TypeScript (`web/src/dominio/criterio.ts` y `web/src/servicios/criterio.ts`). `recalcularRadar` lee todas las notas de la base, sin mirar si son de ejemplo.
- Cada radar guarda sus medios en `radar_media` y en el tipo `Radar` como `lecturas: ["el-tiempo:prensa", …]`. Hoy el criterio no los usa.
- Los scripts de `web/scripts/` ya corren con `tsx`, y `zod` ya está instalado.

## Goals / Non-Goals

**Goals:**
- Un comando que recolecta, clasifica, guarda y recalcula, y que se puede volver a correr sin duplicar nada.
- Que lo que guarda la IA se pueda revisar contra el texto del medio: nada que no esté escrito ahí.
- Probar todo sin gastar tokens, con un clasificador de prueba.

**Non-Goals:**
- Correr solo, en un servidor o en Vercel.
- Calcular series reales de tendencias.
- Paralelizar la lectura de los medios. Con 12 medios no hace falta, y en serie es más fácil respetar GDELT.

## Decisions

### D1. Un script en TypeScript dentro de `web/`
`web/scripts/recolectar.ts` arma las piezas y llama a `correrRecoleccion()` de `web/src/servicios/recoleccion.ts`. Ese servicio se puede probar sin red y sin IA, porque recibe las fuentes y el clasificador como parámetros. Usa el cliente de administrador de Supabase (service role), el mismo de `recalcularRadar`, leído de `web/.env.local`.

*Alternativa descartada:* Python, como imaginaba el README. Habría que reescribir el criterio o llamarlo desde otro lenguaje, y mantener dos juegos de tipos.

### D2. Tres lectores, una misma salida
`web/src/recoleccion/fuentes/` tiene un lector por tipo de fuente. Los tres devuelven la misma forma: `{ url, titular, extracto, publicado }`.
- **RSS:** descarga el feed y lo lee con `fast-xml-parser`, una dependencia nueva, pequeña y sin dependencias propias. Escribir un lector de XML a mano falla con feeds reales: CDATA, entidades, Atom.
- **Google News:** la URL `https://news.google.com/rss/search?q=<búsqueda>&hl=es-419&gl=CO&ceid=CO:es-419`, que también es RSS. Al titular se le quita el « - Nombre del medio» final. El enlace es el de Google News, que lleva a la nota del medio, porque el feed no trae la URL original.
- **GDELT:** la API de documentos (`https://api.gdeltproject.org/api/v2/doc/doc?query=<consulta>&mode=artlist&format=json&timespan=1d`). Una cola espera al menos 5 s entre petición y petición.

Todos limpian el HTML y recortan el extracto a 500 caracteres antes de guardar. Una nota sin URL o sin titular se descarta. Cada petición tiene un tiempo límite (20 s) y un nombre de cliente genérico en el `User-Agent`, sin datos de la usuaria.

### D3. Guardar primero, clasificar después
La corrida tiene tres pasos:
1. Lee cada medio e inserta las notas nuevas en `articles`. Si la huella ya existe, la nota cuenta como leída y no como nueva. Cada medio deja su fila en `ingestion_runs`.
2. Busca las **notas pendientes**: notas reales sin hecho, de los últimos 3 días. Una vista `articulos_pendientes` las da sin cálculos en el código.
3. Clasifica las pendientes por lotes. Cada lote se guarda en una sola función de la base, `guardar_lote_clasificado(...)`, en una transacción: o se guarda todo el lote, o nada.

Así, si la IA falla o se llega al tope, las notas ya están guardadas y la corrida siguiente las retoma. También se cumple que no queden hechos a medias.

### D4. El clasificador: una interfaz y una implementación con Claude
`web/src/recoleccion/clasificador.ts` define la interfaz:

```
clasificar(lote: NotaPendiente[], hechosRecientes: HechoReciente[], catalogos) -> Promise<ResultadoLote>
```

`ResultadoLote` dice, por nota, a qué hecho va (uno existente por su id, o uno nuevo por una clave temporal). Para cada hecho nuevo trae el titular, el tema, el territorio, los actores y los datos clave. Por nota trae el tono. Además devuelve el uso: tokens de entrada y de salida.

`clasificador-claude.ts` lo implementa con el SDK oficial `@anthropic-ai/sdk`:
- Modelo `claude-haiku-5-5`, con esfuerzo `low`, porque clasificar no necesita razonar mucho y así gasta menos tokens.
- Salida estructurada validada con un esquema de `zod`. La respuesta llega en JSON con la forma exacta, sin tener que adivinarla de un texto.
- Al comienzo van un mensaje de sistema fijo y los catálogos, marcados para caché de prompts. Así esa parte se cobra más barato cuando se repite entre lotes.
- Lotes de hasta 40 notas, para que cada petición quede muy por debajo de los 100.000 tokens. Por encima de eso, Haiku cobra más por token.
- Si la respuesta termina por rechazo (`refusal`) o por falta de espacio (`max_tokens`), el lote queda pendiente y se registra el motivo. Haiku 5.5 no tiene un modelo de reemplazo automático.

`clasificador-prueba.ts` es un clasificador de prueba con respuestas fijas, para las pruebas y para `probar:*`. Más adelante, Gemini sería otro archivo con la misma interfaz.

*Alternativa descartada:* una petición por nota. Cuesta más tokens, porque repite los catálogos, y agrupa peor, porque la IA no ve las demás notas del lote.

### D5. La veracidad la revisa el código, no la IA
Después de cada respuesta, `validarLote()` (en `web/src/dominio/`, con pruebas) revisa todo antes de guardar:
- El tema debe estar en `topics` y el territorio en `territories`. Si no, el campo queda vacío.
- Cada actor debe aparecer en el titular o el extracto de alguna nota del hecho. La comparación se hace sin tildes ni mayúsculas.
- Cada dato clave debe aparecer tal cual, con la misma normalización, en una nota del hecho. Se guarda con el nombre de ese medio y la URL de esa nota.
- El resumen del hecho es el extracto de su primera nota, recortado. La IA no escribe resúmenes.
- Un id de hecho existente que no estaba en la lista enviada se trata como hecho nuevo.

Con esto, el prompt pide no inventar, pero aunque la IA invente, nada inventado llega a la base.

### D6. Qué se le envía a la IA
De cada nota: id temporal, nombre del medio, titular, extracto y fecha. De cada hecho reciente: id, titular y tema. Además, los nombres de los temas y los territorios. Nada de `radars`, `radar_*` ni de clientes. Una prueba revisa que la petición que arma el clasificador no tenga nada de esas tablas.

### D7. Tope diario y registro del costo
- Una tabla nueva, `ai_runs`, guarda por corrida: inicio, fin, modelo, tokens de entrada y salida (y de caché), costo estimado en USD, hechos creados, hechos actualizados, notas pendientes y el error si lo hubo.
  - RLS: solo la leen las administradoras; nadie la escribe desde la app.
- El costo estimado se calcula con una tabla de precios en `web/src/recoleccion/precios.ts`. Para Haiku 5.5: USD 0,10 por millón de tokens de entrada y USD 0,50 por millón de salida. Se dice «estimado» porque la factura real la da Anthropic.
- **Tope:** antes de cada lote se cuentan los hechos reales creados en el día de Colombia, sumando todas las corridas. Si un lote haría pasar de 200, se clasifica solo lo que cabe y el resto queda pendiente.

### D8. Cada radar con su tipo de notas
- `leerNotasComunes()` recibe `esEjemplo` y filtra `stories.es_ejemplo`.
- `recalcularRadar()` lo toma de `radars.es_ejemplo`.
- La semana de Calibrar (`web/src/datos/supabase.ts`) busca su última fecha y sus notas solo entre las del tipo del radar.
- Tendencias, en un radar real, no lee `trend_points` de ejemplo: muestra «Aún no hay datos de tendencias para este radar».

Con mocks, todo es de ejemplo y nada cambia.

### D9. Recalcular al final
Al terminar los lotes, se llama a `recalcularRadar()` para cada radar real y no archivado. Los radares de ejemplo no se tocan, porque sus notas no cambiaron.

### D10. Las líneas de ejemplo vuelven a «a validar»
La primera vez que una corrida termina con al menos un medio leído bien, una función de la base, `retirar_lineas_de_ejemplo()`, pone `linea = 'a_validar'` y `linea_es_ejemplo = false` en los medios con `linea_es_ejemplo = true`. Un medio que ya validó una administradora tiene `linea_es_ejemplo = false` y no se toca. El cambio queda en la auditoría. Las corridas siguientes ya no encuentran líneas de ejemplo, así que la función no hace nada.

### D11. Prioridad de los medios del radar
`ordenar()` recibe, opcionalmente, el conjunto de medios del radar: los `slug` de `lecturas`, por cualquier canal y sin los medios propios. Dentro de cada nivel y canal, las notas con al menos un artículo de esos medios van primero. Después sigue el orden de siempre.

La marca «En tus medios: …» se calcula en el servidor (con la base) o en `mocks.ts` (con mocks) con la misma función del dominio, `enTusMedios(nota, medios)`. Llega ya lista a la tarjeta y a la ficha. Los medios que sigue el radar no son secretos: el cliente los eligió en «¿Cómo te informas?».

### D12. Conectar la IA
El SDK busca las credenciales solo: primero `ANTHROPIC_API_KEY` y, si no está, la sesión de `ant auth login`. El script no lee ni muestra la clave. Antes de clasificar, revisa que haya credenciales. Si no las hay, recolecta y guarda igual, y el resumen explica cómo conectar la IA (D3). `web/.env.example` suma `ANTHROPIC_API_KEY=` sin valor.

## Risks / Trade-offs

- **[Google News da su propio enlace, no el del medio]** → La spec pide que el enlace lleve a la nota original, y el de Google News redirige a ella. Se acepta para el piloto, y queda anotado para buscar la URL original más adelante.
- **[Un feed cambia o se cae]** → Cada medio falla por separado, queda en `ingestion_runs` y se ve en Medios. La corrida sigue con los demás.
- **[La IA agrupa mal dos sucesos distintos, o separa uno]** → Se ve en la Matriz y en Calibrar. El agrupamiento vive en un solo lugar y el prompt se puede ajustar. No se arregla a mano en la base.
- **[Que se vacíen campos sin necesidad]** → Es preferible a inventar. Un hecho sin tema igual puede entrar por actores, palabras clave o territorio. Las pruebas miden cuántos campos quedan vacíos en la primera corrida.
- **[El costo crece con más medios]** → El tope diario y el registro en `ai_runs` lo acotan y lo hacen visible.
- **[Con base y datos reales, `probar:pantallas` ya no compara igual las dos fuentes]** → Esa comparación se hace siempre sobre la base recién cargada con el seed, que no tiene notas reales. Lo dice `CONTRIBUTING.md`.
- **[Las líneas de ejemplo vuelven a «a validar» y cambian lo que muestran los radares de ejemplo con la base]** → Es lo que se decidió. Con `supabase db reset` vuelven, y las pruebas corren sobre el seed.
- **[El orden de Hoy cambia en el radar de ejemplo de Bogotá]** → Se actualizan las expectativas de `probar:hoy` y de los escenarios, con las dos fuentes iguales.

## Migration Plan

1. Migración nueva, `recoleccion`: la tabla `ai_runs` con RLS, la vista `articulos_pendientes`, `guardar_lote_clasificado()` y `retirar_lineas_de_ejemplo()`, solo para el service role. Luego regenerar los tipos.
2. Sin datos que migrar: la recolección solo agrega notas reales.
3. **Para volver atrás:** basta con no correr el comando. Para borrar las notas reales de la base local, `supabase db reset`, que también borra todo lo demás que se haya creado a mano. Por eso se pregunta antes.

## Open Questions

- ¿Cuántos hechos al día traen de verdad los 12 medios? El tope de 200 se ajusta después de la primera semana, mirando `ai_runs`.

## Notas de implementación

### Grupo 1
- **«En tus medios» se calcula en el navegador, no en el servidor** (cambia D11). La tarjeta y la ficha usan `radarActivo.lecturas`, que llega igual con mocks y con la base: el cliente puede leer los medios de su radar. Así hay un solo cálculo (`enTusMedios`) para las dos fuentes. El orden, en cambio, sí sale del servidor con la base: `leerHechos` lee `radar_media` y se lo pasa a `ordenar()`.
- `RadarCriterio` suma `lecturas` (opcional). `leerRadarCriterio` las lee de `radar_media`, así que `recalcularRadar` también guarda las entradas en el orden nuevo.
- Hoy se rompía en un radar real: el indicador «Tendencias» esperaba al menos una serie. Ahora dice «Aún no hay datos de tendencias».
- `radares.integracion.test.ts` esperaba que un radar nuevo recibiera 6 notas de ejemplo. Ahora espera 0, porque un radar nuevo es real.
- `probar:hoy` y `probar:pantallas` no necesitaron cambios: las dos fuentes cambian de orden igual. El archivo de mocks que compara `probar:pantallas` hay que regenerarlo corriendo primero con mocks.
- **Pendiente para el grupo 4:** la ficha de la noticia muestra «Resumen neutral · Resumen por IA» con `resumenIA`. Para las notas reales, el resumen es el extracto del medio (D5), así que esa etiqueta tiene que cambiar.

### Grupo 2
- **`ai_runs` guarda también `lineas_retiradas`**: así la corrida que retiró las líneas de ejemplo queda registrada junto con su costo.
- **La auditoría de las líneas retiradas se escribe a mano** dentro de `retirar_lineas_de_ejemplo()`, porque la tabla `media` no tiene el trigger de auditoría. Cada fila dice el valor de antes y el motivo «primera recolección real».
- **Un lote es todo o nada**: `guardar_lote_clasificado()` corre en una sola transacción. Si una nota apunta a un hecho de ejemplo, se rechaza con el código `TRV02` y no queda ningún hecho a medias; las notas siguen pendientes para la corrida siguiente.
- **La migración se aplicó con `supabase migration up`, no con `db reset`**, para no borrar lo que Majo había probado en su base local. `supabase test db` pasa en todos los archivos menos `seed.test.sql`, que espera las líneas editoriales del seed y falla solo porque Majo validó dos líneas a mano (Cambio y El Espectador). Con una base recién reiniciada pasa.

### Grupo 3
- **`fast-xml-parser` 5.12 ya no viene sin dependencias** (corrige D2): trae seis paquetes pequeños propios. `npm audit` no encuentra problemas. También se instaló `@anthropic-ai/sdk` 1.22 para el grupo 4.
- **Una nota sin fecha se descarta**, como una sin enlace o sin titular: ponerle la hora de lectura sería inventar cuándo se publicó.
- **Google News sin extracto**: su descripción solo repite el titular y el nombre del medio. En ese caso la nota queda sin extracto, en vez de guardar el titular dos veces.
- **La espera de GDELT se cuenta desde el final de una petición** hasta el inicio de la siguiente: es más estricto que contar desde el inicio. Una petición que falla también cuenta.
- **Los medios se leen a la vez**, salvo los de GDELT, que hacen fila en su cola. Cada nota se guarda con canal «prensa».
- **Los lectores viven en `web/src/recoleccion/fuentes/`**, con archivos de ejemplo inventados en `ejemplos/`. Las pruebas no usan la red.

### Grupo 4
- **El titular de un hecho nuevo es el de su primera nota**, no uno escrito por la IA (amplía D5). Así ningún texto de la IA llega a la base: la IA solo agrupa y elige tema, territorio, actores, datos y tono, y todo eso se revisa.
- **Los hechos se envían con ids temporales** (h1, h2…), igual que las notas (n1…). La IA nunca ve ids de la base, y un id que no se le envió se trata como hecho nuevo.
- **Una nota que la IA no ubica queda como su propio hecho**, sin tema ni territorio. Así nunca se pierde una nota ni se queda pendiente para siempre.
- **Un actor se busca como palabra completa**: «Petro» no se encuentra dentro de «Petrolera». Un dato clave debe tener al menos 8 caracteres y aparecer tal cual.
- **El clasificador con Claude usa `messages.create` con el formato de zod y lee la respuesta él mismo**, en vez de `messages.parse`. Así, cuando la respuesta queda cortada o la IA la rechaza, igual se conoce el uso de tokens y queda en `ai_runs`.
- **Si la IA falla dos lotes seguidos, la corrida no insiste** con los demás (por ejemplo, sin conexión). Las notas quedan pendientes para la corrida siguiente.
- **`hechos_actualizados` cuenta hechos distintos**, no notas sumadas.
- **Costo estimado:** escribir en la caché se cuenta a 1,25 veces el precio de entrada y leerla a 0,1 veces.
- **La revisión de credenciales consulta la lista de modelos**, que no gasta tokens. En este computador hoy responde «falta conectar la IA». Correr el comando completo sin credenciales se verifica con el script, en la tarea 5.1.
- **La ficha de una nota real muestra «Extracto del medio · Tal como lo publicó, sin IA»** en lugar de «Resumen por IA, confianza 0 %». Las notas de ejemplo siguen igual.

### Grupo 5
- **`RECOLECTAR_FUENTES=prueba` además de `RECOLECTAR_CLASIFICADOR=prueba`** (amplía 5.1). Con solo el clasificador de prueba, revisar el comando habría traído noticias reales a la base antes de la verificación final, que se hace sobre el seed. Con notas inventadas el comando se revisa entero, sin red; en ese modo no retira las líneas de ejemplo, porque no fue una recolección real.
- **La corrida completa se prueba con `test:base`** (`correr-recoleccion.integracion.test.ts`): el radar de Antioquia pasa a ser real un momento, recibe la nota que trae su palabra clave «regla fiscal», el de Bogotá no cambia, las líneas de ejemplo se retiran y al final todo vuelve como estaba, líneas incluidas.
- **El comando se corrió tres veces con notas de prueba:** sin IA (el resumen explica cómo conectarla, con `ant auth login` primero), con el clasificador de prueba (13 hechos, costo 0) y con la base apagada (para antes de leer medios). Después se borró lo que dejaron.
- **Una `ANTHROPIC_API_KEY` vacía en `web/.env.local` se ignora**: si no, taparía la sesión de `ant auth login`.
- **El README ya no habla de scripts en Python**: «Cómo correrlo» apunta a la web con la base local y a `npm run recolectar`.

