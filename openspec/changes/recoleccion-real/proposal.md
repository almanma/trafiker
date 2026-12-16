# Proposal

## Why

Hoy Trafiker solo tiene **notas de ejemplo**: 40 hechos inventados del 11 al 24 de noviembre. Un radar nuevo, como el de una campaña real, casi no recibe notas, y lo que se marca en Calibrar no mide nada verdadero.

Las pantallas, la base y el criterio ya están listos para noticias reales. Falta lo que las trae: **recoger cada día las notas de los medios del catálogo, agruparlas en hechos y clasificarlas con IA**, una sola vez para todos los radares. Este cambio lo hace en el computador de Majo, contra su base local, como primer paso antes de tenerlo en línea.

## What Changes

- **Recolectar notas reales con un comando, `npm run recolectar`.**
  - Lee los medios activos del catálogo común: 5 por RSS, 5 por Google News y 2 por GDELT, más los que se agreguen en Medios.
  - Respeta el límite de GDELT: como máximo 1 petición cada 5 segundos.
  - Guarda de cada nota solo su titular, un extracto de hasta 500 caracteres y su enlace. Una nota que ya entró no se repite: la base la reconoce por su enlace limpio.
  - Deja un registro por medio en cada corrida: cuántas notas leyó, cuántas eran nuevas y si hubo error. Con eso, la pantalla Medios muestra el estado de lectura real.
- **Agrupar y clasificar con IA (Claude Haiku 5.5).**
  - Junta las notas nuevas con los hechos de los últimos 2 días, o crea hechos nuevos.
  - A cada hecho le pone tema y territorio, siempre elegidos de los catálogos que ya existen, y saca sus actores. A cada nota le pone su tono frente al hecho.
  - **Veracidad:** la IA solo trabaja con el titular y el extracto que publicó el medio. Si no está segura del tema o del territorio, el campo queda vacío. Un actor o un dato clave que no aparezca tal cual en esos textos se descarta. Cada dato clave lleva el enlace de la nota de donde salió.
  - Tope de **200 hechos nuevos por día**. Si se llega al tope, la corrida lo dice y las notas que faltan quedan guardadas para la siguiente.
  - Cada corrida registra el modelo, los tokens usados y el costo estimado, para conocer el gasto real.
  - La clasificación vive en un módulo aparte, con una entrada y una salida claras, para poder probar otro modelo más adelante (por ejemplo Gemini) sin tocar lo demás.
- **Recalcular los radares reales** al final de cada corrida, con el criterio que ya existe.
- **Cada radar ve solo su tipo de notas.** Los radares reales solo toman notas reales, y los de ejemplo, solo las de ejemplo. Ninguna pantalla de un radar real muestra datos de ejemplo. Donde todavía no hay datos reales, por ejemplo las series de Tendencias, la pantalla lo dice.
- **Las 4 líneas editoriales de ejemplo** (Semana, El Colombiano, La Silla Vacía y Noticias Uno) vuelven a «a validar» con la primera recolección real que termine bien.
- **Los medios que sigue cada radar dan prioridad, sin filtrar.**
  - Las notas que entran son las mismas que hoy.
  - Dentro de cada nivel, primero van las que cubrió al menos uno de los medios del radar, por cualquier canal (prensa, YouTube…).
  - Esas notas llevan la marca «En tus medios: …» en Hoy y en la ficha de la noticia, con las dos fuentes de datos.
- **Conectar la IA es un paso de Majo.** El script usa la sesión de `ant auth login` o una clave `ANTHROPIC_API_KEY` que ella pone en `web/.env.local`. Nunca va en el chat ni en git; `web/.env.example` solo lleva el nombre.
- **Dependencias nuevas:** el SDK oficial de Anthropic (`@anthropic-ai/sdk`) y un lector de XML para los RSS (`fast-xml-parser`). Se instalan con el OK de Majo, al aplicar.
- **BREAKING** de comportamiento: el orden de Hoy cambia un poco en los radares que siguen medios, también en el radar de ejemplo de Bogotá.

**Fuera de este cambio:**
- La verificación de datos con fact-checkers.
- Google Trends y las series de tendencias reales.
- Que la recolección corra sola cada madrugada.
- Probar Gemini u otro modelo.
- Recolectar los medios propios de un radar que no están en el catálogo. Para recolectar uno, primero se agrega al catálogo en Medios, con su feed.
- Tener la recolección en línea (Vercel y el Supabase remoto). Antes hay que decidir la región de la base y la protección del sitio.
- Leer el texto completo de las notas: solo titular y extracto.

**Cómo encaja con el radar general:** la recolección y la clasificación corren **una sola vez para todos los radares**, sobre el catálogo común. Cada radar sigue siendo un filtro sobre esa base común, con su propio criterio y sus medios. El costo de la IA se paga una vez por nota, no una vez por radar. Nada de un radar (palabras clave, postura, relaciones de actores) entra en lo que se le envía a la IA.

## Capabilities

### New Capabilities
- `recoleccion-de-notas`: cómo se traen las notas de los medios del catálogo, sin repetirlas, respetando los límites de cada fuente, con su registro por medio y por corrida.
- `clasificacion-de-hechos`: cómo se agrupan las notas en hechos y se clasifican con IA (tema, territorio, actores, tono, datos clave), con las reglas de veracidad, el tope diario y el registro del costo.

### Modified Capabilities
- `criterio-seleccion`: cada radar toma solo notas de su tipo (reales o de ejemplo); el orden de las notas da prioridad a las que cubren los medios del radar; marca «En tus medios».
- `base-comun-de-notas`: las líneas editoriales de ejemplo vuelven a «a validar» con la primera recolección real.

## Impact

- **Script nuevo:** `web/scripts/recolectar.ts` y el comando `npm run recolectar` en `web/package.json`.
- **Código nuevo:** la recolección y la clasificación en `web/src/recoleccion/` (fuentes RSS, Google News y GDELT; el clasificador con Claude), y el servicio que guarda y recalcula en `web/src/servicios/recoleccion.ts`.
- **Código que cambia:**
  - `web/src/servicios/criterio.ts`: leer solo notas del tipo del radar y recalcular los radares reales.
  - `web/src/dominio/criterio.ts`: el orden con prioridad para los medios del radar.
  - `web/src/datos/supabase.ts` y `web/src/datos/mocks.ts`: el orden y la marca «En tus medios», y la semana de Calibrar y Tendencias según el tipo del radar.
  - Las tarjetas de Hoy y la ficha de la noticia (`web/src/components/firma/TarjetaNoticia.tsx`, `web/src/components/firma/DetalleNoticia.tsx`): la marca «En tus medios».
- **Base de datos:** una migración nueva con el registro de cada corrida de IA (modelo, tokens, costo estimado), visible solo para administradoras, y lo que haga falta para leer las notas sin clasificar.
- **Configuración:** `web/.env.example` suma `ANTHROPIC_API_KEY`, sin valor.
- **Documentación:** `README.md` y `CONTRIBUTING.md` explican cómo conectar la IA y correr la recolección.
- **Pruebas:** la clasificación se prueba con un clasificador de prueba que no gasta tokens. La primera corrida real, que cuesta unos centavos de dólar, se hace con el OK de Majo.
- **Costo estimado:** unos USD 2 al mes con ~150 hechos al día. Se confirma con el registro de la primera semana.
