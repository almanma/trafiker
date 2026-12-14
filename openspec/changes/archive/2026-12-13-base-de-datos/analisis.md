# Análisis previo: base de datos de Trafiker (Fase 0)

> Fecha: 9 de diciembre de 2026 · Rama: `majo/feat-base-de-datos` (desde `main` en `3b1c005`, PR #10 ya unido).
> Este documento **solo describe lo que hay**. No cambia código ni propone tablas todavía (eso es la Fase 1).

**Cómo leerlo:** cada sección termina con lo que importa para la base de datos. Las preguntas abiertas están marcadas **[POR DEFINIR]** en la sección 6.

---

## 0. Diferencias entre el encargo y el repo (gana el repo)

| El encargo dice | El repo dice | Qué hacemos |
|---|---|---|
| `calibracion-criterio` es una propuesta abierta (PR #10). | El PR #10 **se unió a `main`** hoy y su spec ya está en `openspec/specs/calibracion-criterio/`. | La calibración entra al modelo como algo vigente, no opcional. |
| Hay 4 specs vigentes. | Hay **5**: las 4 del encargo más `calibracion-criterio`. | Se tienen en cuenta las 5. |
| `Campana` es uno de los tipos actuales. | `Campana` existe, pero **nadie la usa**: `campanaId` está en el estado y ninguna pantalla lo lee. El concepto real es `Radar` (en `Estado.tsx`). | `Campana` no pasa a la base de datos. |
| `media` tiene "tipo prensa o redes". | Son **dos conceptos distintos**: `Medio.tipo` es la *fuente técnica* (RSS, Google News, GDELT); el *canal* (prensa, radio, YouTube, Telegram, WhatsApp, redes) está en las lecturas del radar (`"medio:canal"`). | Se separan en la Fase 1. |
| `radar_sections`: sección encendida o apagada y orden. | La vista de un radar tiene **secciones, funciones dentro de cada sección, el orden del menú, el orden de los bloques de Hoy, el nombre del cliente y el logo**. | La tabla debe cubrir todo eso. |
| `supabase init` solo si no existe la carpeta. | La carpeta `supabase/` ya está creada (hoy, sin commit). Su `config.jsonc` es **idéntico** al de la rama local `majo/feat-supabase-db` (commit `bf844a1`, nunca subido). | No se vuelve a inicializar. La rama vieja queda reemplazada (ver 5.3). |
| `deliveries` por correo. | La spec `configuracion-radar` dice que el correo y el teléfono **todavía no se guardan**. | Hay que decidirlo (ver P9). |

---

## 1. Mapa del proyecto

### 1.1 Carpetas de `web/src`

| Carpeta | Archivos | Para qué sirve |
|---|---|---|
| `app/` | rutas | Pantallas de Next.js (App Router). `(app)/` es el grupo con el menú lateral; `login/` y `onboarding/` van sin menú. |
| `components/shell/` | 8 | El "marco" de la app: menú (`Shell.tsx`), estado global (`Estado.tsx`), catálogo de secciones (`catalogo.ts`), editor de vista, paleta ⌘K. |
| `components/firma/` | 22 | Piezas propias de Trafiker: tarjeta de noticia, matriz, mapa de actores, sellos de veredicto, esqueletos de carga, estados vacíos. |
| `components/ui/` | 10 | Piezas genéricas: botón, campo, diálogo, pestañas, tabla, tooltip. |
| `lib/` | 7 | Lógica: `criterio.ts`, `calibracion.ts` (puras), `fecha.ts`, `contraste.ts`, `cn.ts`, `movimiento.ts` (depende de React). |
| `mocks/` | 8 | Datos de ejemplo y `tipos.ts` (el modelo de datos de hoy). |
| `geo/` | 2 | `ciudades.ts` y `municipios.json` para el mapa. |
| `styles/` | 1 | `tokens.ts`: colores, tipografía, movimiento. |

En `web/scripts/` hay tres scripts de Playwright (`autochequeo.ts`, `capturas.ts`, `rutas.ts`). Revisan accesibilidad y diseño y sacan capturas. **No son pruebas de lógica.**

### 1.2 Rutas y pantallas

Todas las páginas `page.tsx` son de servidor, pero solo envuelven una "Vista" que es `"use client"`. Esa Vista importa los mocks directamente. **En la práctica, toda la app se arma en el navegador.**

| Ruta | Qué muestra | Lee de |
|---|---|---|
| `/` | Redirige a `/hoy`. | — |
| `/hoy` | El brief: cifras, resumen en 30 s, hechos clave del radar (nivel y «Entró por…»), otros hechos y estado de los medios. | `mocks/noticias` (`brief`, `notasDeHoy`), `mocks/medios`, `mocks/tendencias`, `mocks/verificaciones`, `lib/criterio.seleccionar`, `useApp()` (radar activo, modo, ideas). |
| `/matriz` | Mismo hecho en tres miradas y la matriz medio × hecho con tono. | `mocks/noticias`, `mocks/medios`. |
| `/noticia/[id]` | Detalle de una noticia (también se abre como panel). | `mocks/noticias` (`noticiaPorId`). Genera rutas estáticas con `generateStaticParams`. |
| `/tendencias` | Señal de medios (24 h / 7 d / 30 d), Google Trends, pestaña Semana y mapa de actores. | `mocks/tendencias`, `mocks/semana` + `lib/criterio` (Semana), `mocks/noticias` (mapa). |
| `/verificacion` | Datos verificados, con veredicto, evidencia y fuente. | `mocks/verificaciones`, `mocks/noticias`. |
| `/ideas` | Tablero de ideas de contenido (sugerida → producción → publicada / descartada). | `useApp().ideas`, que arranca de `mocks/ideas`. |
| `/fuentes` | Salud de cada medio (última lectura, notas de hoy). | `mocks/medios`. |
| `/admin` | «Vista de usuario»: lista de radares, editar la vista, palabras clave, actores. | `useApp()` (radares en el navegador). |
| `/calibrar` | Calibrar criterio: marcas, precisión, sugerencias. | `mocks/semana`, `lib/calibracion`, `useApp().marcas`. |
| `/configurar` y `/onboarding` | Asistente de 7 pasos para crear un radar. | `mocks/campanas` (`departamentos`), `mocks/medios`, `onboarding/opciones.ts`. |
| `/login`, `/login/2fa` | Acceso y código de seis dígitos. | Nada: **son de mentira**. Solo hacen `router.push`. |
| `/guia`, `/showcase` | Sistema de diseño y galería de capturas. | `mocks/medios`, `mocks/noticias`. |

Todas las páginas aceptan `?estado=vacio|carga|error|sin-conexion` gracias a `EstadoServidor`. Eso sirve para diseñar estados, pero **no viene de datos reales**.

### 1.3 Componentes compartidos y lógica repetida

- **`Shell.tsx` (574 líneas):** menú, barra móvil, atajos de teclado, cambio admin ↔ usuario, aviso de "sección no habilitada" y `nombreCliente()`. Esta última es lógica de negocio dentro de un componente de interfaz, y `VistaHoy` la importa desde ahí.
- **`Estado.tsx` (440 líneas):** un solo contexto de React guarda radares, marcas, ideas, modo, tema, noticia abierta y paleta. Además lee y escribe `localStorage` y migra del formato v1 al v2. Es el componente del que dependen casi todas las pantallas.
- **`catalogo.ts`:** catálogo único de secciones y funciones, más `visibleParaUsuario()`. Está bien centralizado.
- **Lógica repetida:**
  - Quitar tildes y normalizar texto está en 3 lugares: `lib/criterio.normalizar`, `MapaActores.norm` y el `slug` de `mocks/noticias.a()`.
  - Hay dos tipos `Formato` distintos: `"video" | "carrusel" | "hilo"` en `tipos.ts` y `"prensa" | "radio" | …` en `onboarding/opciones.ts`. También hay dos `nombreFormato`.
  - `MapaActores` saca los actores de `mocks/noticias` por su cuenta, en vez de pasar por el criterio del radar.

**Lo que importa para la base:** casi todas las pantallas leen datos directamente desde componentes de navegador. Para que una cuenta de cliente reciba **solo** lo suyo, los datos tienen que llegar desde el servidor ya filtrados.

---

## 2. Datos implícitos de hoy

### 2.1 Tipos de `mocks/tipos.ts`

| Tipo | Campos (obligatorio ✓ / opcional ○) | Enums | Relaciones implícitas |
|---|---|---|---|
| `Medio` | id ✓, nombre ✓, inicial ✓, tipo ✓, region ✓, alcance ✓, linea ✓, lineaEjemplo ✓, feed ✓, salud ✓, ultimaLectura ✓ (texto "HH:MM"), notasHoy ✓ | tipo: RSS/Google News/GDELT · alcance: nacional/regional · `Linea` · salud: ok/error | `id` es un slug (`"el-tiempo"`) que usan artículos, verificaciones y lecturas. |
| `Articulo` | medioId ✓, titular ✓, hora ✓ ("HH:MM", **sin fecha**), url ✓, tono ✓, intensidad ✓ (1–3) | `Tono` | → `Medio` por `medioId`. Vive dentro de `Noticia.articulos`: es la **cobertura de un medio sobre un hecho**. |
| `Mirada` | medioId ✓, titular ✓, resaltar ✓ | — | → `Medio`. Vive dentro de `Noticia.tresMiradas`. |
| `Noticia` | id ✓, titular ✓, resumen ✓, resumenIA ✓, confianzaIA ✓, tema ✓, territorio ✓, territorioId ✓, alcance ✓, tendencia ✓, delta ✓, articulos ✓, lineaDeTiempo ✓, actores ✓, datosClave ✓, tresMiradas ○ | `Tendencia` | `tema` es texto libre. `territorioId` es un código de departamento o `"nacional"`. `actores` es una lista de nombres con rol y menciones. En realidad es un **hecho** (varias notas agrupadas), no una nota. |
| `Verificacion` | id ✓, dato ✓, noticiaId ✓, dicho ✓ {medioId, hora, url, quien}, contraste ✓ {fuente, tipo, dice, url}, veredicto ✓, confianza ✓ | `Veredicto` · contraste.tipo: oficial/fact-checker | → `Noticia` por `noticiaId`, → `Medio` por `dicho.medioId`. |
| `Idea` | id ✓, columna ✓, titulo ✓, gancho ✓, angulo ✓, tono ✓ (**texto libre**, no `Tono`), formato ✓, duracion ○, dato ✓ {texto, fuente, url}, confianza ✓, noticiaId ✓, guion ✓ | `ColumnaIdea`, `Formato` | → `Noticia`. **No dice de qué radar es.** |
| `SerieTema` | tema ✓, h24 ✓ (24 valores), d7 ✓, d30 ✓, delta ✓, tendencia ✓ | `Tendencia` | Se puede **calcular** contando artículos por tema y fecha. |
| `Campana` | id, nombre, cargo | — | Sin uso (ver sección 0). |

Otros tipos que **no están** en `tipos.ts` y son igual de importantes:

| Tipo | Dónde | Qué es |
|---|---|---|
| `Radar` | `components/shell/Estado.tsx` | La configuración completa de un radar: 20 campos, entre ellos la parte privada (claves, postura, tono, relaciones). |
| `VistaRadar` | `components/shell/catalogo.ts` | cliente, logo (data URL), orden, ordenHoy, apagadas. |
| `NotaComun`, `RadarCriterio`, `Nivel`, `Motivo`, `Relacion` | `lib/criterio.ts` | La forma de los datos que usa el criterio. `NotaComun` agrega `fecha` (AAAA-MM-DD) y `canal` (prensa/redes). |
| `Marca`, `ValorMarca` | `lib/calibracion.ts` | Juicio de una persona sobre una nota en un radar: importa / no / saltar, quién y cuándo. |
| `MedioPropio`, `Formato` (canal), `Alcance`, `IdBrief` | `app/onboarding/` | Medio agregado a mano, canal de lectura, alcance y edición del brief. **`Estado.tsx` importa un tipo desde una pantalla**: la dependencia va al revés de lo esperado. |

### 2.2 Inventario de mocks

| Mock | Registros | Campos que la UI no usa (o casi) |
|---|---|---|
| `medios.ts` | 12 medios (reales; datos de lectura ficticios). 4 con línea "de ejemplo", 8 "a validar". | Todos se usan. `feed` e `inicial` solo en `/fuentes` y en las fichas. |
| `noticias.ts` | 10 hechos · 52 artículos · 2 con `tresMiradas` · 1 `brief` (fecha 2026-11-24, cliente "Andrea", 3 frases) | `resumenIA` y `tresMiradas` se usan en un solo lugar. `delta` y `tendencia` por noticia se muestran, pero **no tienen de dónde calcularse**. |
| `semana.ts` | 30 notas propias + las 10 de hoy = 40 notas en 14 días. Todas con tono "neutral". | `tono` (siempre neutral). |
| `verificaciones.ts` | 6 | `confianza` se muestra poco. |
| `ideas.ts` | 6 | Todos se usan. |
| `tendencias.ts` | 8 temas con series · `interesTrends` (derivado, **no es Google Trends real**) · `enAscenso` (5 actores, 5 términos) | `d30` se genera de forma determinista: es relleno de ejemplo. |
| `campanas.ts` | 2 campañas (sin uso) · 10 `temasSensibles` · **33 departamentos** (catálogo real, con posición en el mapa) | `cargo` y `campanas` no se usan. |

### 2.3 Datos fuera de los mocks que deberían ir a la base

| Dónde vive hoy | Qué es | ¿A la base? |
|---|---|---|
| `localStorage["trafiker-radares-v2"]` | Todos los radares, con su vista y el **logo en base64**. | **Sí.** El logo va a Supabase Storage. |
| `localStorage["trafiker-calibracion-v1"]` | Marcas de calibración por radar y nota. `por` siempre dice "administración". | **Sí**, con el usuario real que marcó. |
| `localStorage["trafiker-vista-v1"]` | El **modo admin/usuario**. | **No como dato: es un rol.** Sale de la membresía del usuario. |
| `localStorage["trafiker-radares-v1"]` | Formato viejo; se conserva por compatibilidad. | No. |
| `localStorage["trafiker-tema-v2"]`, `"trafiker-splash"` | Tema claro u oscuro y la pantalla de bienvenida. | No: son preferencias del navegador. |
| Estado de React: `ideas` | Mover una idea de columna o crearla desde una noticia **se pierde al recargar**. | **Sí.** |
| Fijos en el código: `brief.edicion`, `horario`, `actualizado` ("04:52") y el texto vacío de `/hoy` "Nada nuevo desde las 04:52." | Datos de la edición del brief. | **Sí** (brief por radar y fecha). |
| Fijos en el código: `opciones.ts` (objetivos, profesiones, actividades, grupos de temas, tonos, ediciones de brief, `MAX_POSTURA` = 500, `MIN_TEMAS` = 3) | Catálogos del asistente. | Pueden quedarse en el código por ahora. Ver P6. |
| `radarEjemplo` en `Estado.tsx` | El radar de demostración ("Andrea (ejemplo)"). | En `seed.sql`, marcado como ejemplo. |
| `Asistente.tsx`: correo, teléfono, WhatsApp | Datos de entrega. | Hoy no se guardan por spec. Ver P9. |

### 2.4 «Entidades escondidas» (la UI las trata como datos, pero no tienen tipo propio)

1. **Actor:** es un texto suelto en `Noticia.actores`, `Radar.actores`, `relaciones` y `enAscenso`. Se compara por nombre normalizado.
2. **Tema:** texto libre en noticias, radares y series. Hay dos listas distintas: `temasSensibles` y `gruposTemas`.
3. **Territorio:** el departamento (catálogo de 33 + "nacional"). `Radar` guarda los códigos y además un texto para mostrar.
4. **Lectura:** el par medio + canal (`"noticias-uno:youtube"`).
5. **Medio propio:** un medio que no está en el catálogo, con su enlace.
6. **Brief / edición:** mañana, tarde o noche, con su horario, sus 3 frases y la hora de actualización.
7. **Evento de la línea de tiempo** y **dato clave** de una noticia (los datos clave llevan fuente y enlace).
8. **Fuente de contraste:** DANE, fact-checkers. Es oficial o fact-checker.
9. **Usuario y rol:** hoy es solo el "modo".
10. **Motivo de entrada («Entró por…»):** se calcula y no se guarda. **Contiene el texto de las palabras clave.**
11. **Interés de búsqueda** (Google Trends) y **término en ascenso**.

---

## 3. Lógica de negocio

### 3.1 `web/src/lib`

| Archivo | ¿Pura? | Qué hace | Depende de |
|---|---|---|---|
| `criterio.ts` | **Sí** | `evaluar`, `seleccionar`, `ordenar`, `normalizar`, `contieneFrase`, `territorioDesdeTexto`, `textoMotivo`, `textoEntrada` (oculta claves y relaciones en modo usuario). | ⚠️ `mocks/campanas` (`departamentos`). |
| `calibracion.ts` | **Sí** | `medir` (precisión y exhaustividad), `aplicarAjuste`, `simular`, `sugerir`. | `criterio.ts`. |
| `fecha.ts` | Sí | Fechas en español (zona Colombia, a mano). | — |
| `contraste.ts` | Sí | Contraste de color WCAG. | — |
| `cn.ts` | Sí | Une clases CSS. | `clsx` |
| `movimiento.ts` | **No** | Hooks de animación. | React, `window` |

⚠️ **Dependencia circular:** `lib/criterio.ts` importa `mocks/campanas` y, a la vez, `mocks/noticias.ts` y `mocks/semana.ts` importan tipos de `lib/criterio.ts`. Hoy funciona porque son solo tipos, pero impide separar la lógica de los datos de ejemplo.

Buena noticia: `criterio.ts` y `calibracion.ts` ya están escritos como lógica pura que "recibe notas y radar y no cambia nada afuera". Se pueden llevar al servidor casi sin tocarlos.

### 3.2 Requisitos de `openspec/specs`

Estados: **Hecho** = funciona en el prototipo · **Parcial** = funciona en pantalla, pero no es una garantía real (se puede saltar desde el navegador) · **Falta**.

| Spec | Requisito | Estado | Archivo |
|---|---|---|---|
| criterio-seleccion | Una nota entra si coincide con el radar | Hecho | `lib/criterio.ts` |
| criterio-seleccion | Cómo se buscan nombres y palabras clave | Hecho | `lib/criterio.ts` |
| criterio-seleccion | Las notas nacionales valen para todo territorio | Hecho | `lib/criterio.ts` |
| criterio-seleccion | Nivel de incidencia | Hecho | `lib/criterio.ts` |
| criterio-seleccion | Orden de las notas | Hecho | `lib/criterio.ts` |
| criterio-seleccion | «Entró por…» en cada nota | **Parcial**: el texto se oculta, pero los motivos (con las claves) llegan al navegador. | `lib/criterio.ts`, `firma/Incidencia.tsx` |
| criterio-seleccion | Hoy muestra solo las notas del radar | Hecho | `hoy/VistaHoy.tsx` |
| configuracion-radar | El radar guarda todo lo que pide el asistente | Hecho (en `localStorage`) | `onboarding/Asistente.tsx`, `shell/Estado.tsx` |
| configuracion-radar | Palabras clave y postura solo para administradores | **Parcial**: se ocultan en pantalla, pero están en el navegador y cualquiera puede volver al modo admin. | `shell/Estado.tsx`, `shell/Shell.tsx` |
| configuracion-radar | Los radares ya creados se conservan | Hecho (migración v1 → v2) | `shell/Estado.tsx` |
| configuracion-radar | Editar los datos de un radar | Hecho | `admin/VistaAdmin.tsx`, `shell/EditorVista.tsx` |
| configuracion-radar | Relación de cada actor con el protagonista | Hecho | `onboarding/EditorEntorno.tsx` |
| configuracion-radar | Otros nombres del protagonista | Hecho | `onboarding/PasoActores.tsx` |
| configuracion-radar | Radares ya creados pasan al criterio | Hecho | `shell/Estado.tsx` |
| configuracion-radar | Eliminar un radar borra sus marcas de calibración | Hecho | `shell/Estado.tsx` |
| vista-radar | Cada radar tiene su propia vista | Hecho | `shell/catalogo.ts` |
| vista-radar | Catálogo de secciones y funciones | Hecho | `shell/catalogo.ts` |
| vista-radar | Una sección apagada apaga sus funciones | Hecho | `shell/catalogo.ts` |
| vista-radar | Lo apagado no se puede alcanzar | **Parcial**: no se alcanza por la interfaz, pero los datos de esa sección igual viajan en el JavaScript. | `shell/Shell.tsx`, `shell/Paleta.tsx` |
| vista-radar | Aviso al entrar por dirección a algo apagado | Hecho | `shell/Shell.tsx` |
| vista-radar | El administrador ve todo | Hecho | `shell/MarcaOculto.tsx` |
| vista-radar | Orden de secciones y de bloques de Hoy | Hecho | `shell/EditorVista.tsx` |
| vista-radar | Identidad del cliente | Hecho (logo en `localStorage`, máx. 150 KB) | `shell/EditorVista.tsx` |
| vista-radar | La vista se define al crear la campaña | Hecho | `onboarding/Asistente.tsx` |
| revision-semanal | Comparación semana contra semana | Hecho | `tendencias/PanelSemana.tsx` |
| revision-semanal | Las cifras salen del criterio | Hecho | `tendencias/PanelSemana.tsx` |
| revision-semanal | Notas de mayor incidencia de la semana | Hecho | `tendencias/PanelSemana.tsx` |
| revision-semanal | Datos de ejemplo marcados | Hecho | `mocks/semana.ts` |
| revision-semanal | Semana se puede apagar por radar | Hecho | `shell/catalogo.ts` |
| calibracion-criterio | Pantalla solo para administradores | **Parcial** (guardia solo en el navegador) | `calibrar/VistaCalibrar.tsx`, `shell/Shell.tsx` |
| calibracion-criterio | Notas que entraron y notas que quedaron fuera | Hecho | `calibrar/VistaCalibrar.tsx` |
| calibracion-criterio | Marcar si una nota importa | Hecho | `lib/calibracion.ts` |
| calibracion-criterio | Precisión y exhaustividad | Hecho | `lib/calibracion.ts` |
| calibracion-criterio | Precisión por nivel | Hecho | `lib/calibracion.ts` |
| calibracion-criterio | Aviso de pocas marcas | Hecho | `calibrar/VistaCalibrar.tsx` |
| calibracion-criterio | Notas que se colaron y que se perdieron | Hecho | `lib/calibracion.ts` |
| calibracion-criterio | Sugerencias de ajuste | Hecho | `lib/calibracion.ts` |
| calibracion-criterio | Avisos que no se aplican | Hecho | `lib/calibracion.ts` |
| calibracion-criterio | Probar un ajuste antes de aplicarlo | Hecho | `lib/calibracion.ts` |
| calibracion-criterio | Aplicar y deshacer | Hecho | `calibrar/VistaCalibrar.tsx` |
| calibracion-criterio | Las marcas no salen de su radar | **Parcial** (separadas por id de radar en el mismo navegador) | `shell/Estado.tsx` |

**Resumen:** 41 requisitos, 36 hechos y 5 parciales. **Los 5 parciales son todos de privacidad o permisos.** Justo eso es lo que la base de datos con RLS tiene que volver real.

---

## 4. Calidad del código

| Tema | Hallazgo |
|---|---|
| **TypeScript** | `strict: true`. `npx tsc --noEmit` pasa sin errores. **Cero `any`**, cero `@ts-ignore`. Hay 4 `eslint-disable` puntuales (imágenes en `showcase`, `Shell`, `EditorVista`). `npx eslint src` pasa limpio. |
| **Tipos duplicados o confusos** | Dos `Formato` y dos `nombreFormato` con significados distintos. `Idea.tono` y `Radar.tono` son texto libre, mientras `Tono` es un enum de otra cosa (tono del medio frente al hecho). `Campana` está muerta. Los tipos de dominio están repartidos entre `mocks/`, `lib/`, `shell/` y `onboarding/`. |
| **Acoplamiento** | 20 archivos importan `mocks/` directamente, incluidos 9 componentes de `firma/`, `Estado.tsx`, `Shell.tsx` y `Paleta.tsx`. 44 de 92 componentes son de navegador. |
| **Archivos de más de 300 líneas** | `Shell.tsx` (574), `MapaActores.tsx` (513), `VistaHoy.tsx` (501), `Asistente.tsx` (480), `VistaGuia.tsx` (463), `VistaTendencias.tsx` (453), `Estado.tsx` (440), `VistaCalibrar.tsx` (430), `VistaMatriz.tsx` (376), `Skeletons.tsx` (349). También dos mocks: `semana.ts` (425) y `noticias.ts` (328). |
| **Nombres** | En general, coherentes y en español. Excepciones: `campanas.ts` guarda departamentos; `fuentes` es la ruta de "Medios"; `admin` muestra "Vista de usuario". |
| **Pruebas** | **No hay pruebas de lógica**: no hay Vitest, Jest ni archivos `*.test.*`. Solo están los scripts de Playwright de diseño (`autochequeo.ts`). `criterio.ts` y `calibracion.ts` son puras y fáciles de probar, y hoy no tienen ninguna red de seguridad. |
| **Dependencias** | `next` 16.4.6, `react` 19.3.0, `tailwindcss` 4.3.3, `typescript` ^5, `playwright` ^1.65 (dev). **Faltan** `@supabase/supabase-js`, `@supabase/ssr`, `zod` y `vitest`. `@types/node` ^20 con Node 26 instalado (desfase menor). No hay `engines` en `package.json`. No sobra ningún paquete evidente. |
| **Seguridad** | ✅ No hay secretos en el código (búsqueda de patrones de claves sin resultados). ✅ No hay `.env` versionado. ✅ El `.gitignore` raíz ignora `.env` y `.env.*` (permite `.env.example`) y ahora también `supabase/.temp`. ⚠️ `web/.gitignore` ignora `.env*` **sin excepción**: un `web/.env.example` no se subiría (la rama vieja `majo/feat-supabase-db` ya lo había corregido). ⚠️ `.env.example` solo tiene `GOOGLE_FACTCHECK_API_KEY`. 🔴 **Login y 2FA son de mentira.** 🔴 No hay `proxy.ts` (antes `middleware`): `/admin`, `/calibrar` y `/configurar` no tienen protección real. 🔴 El modo admin se guarda en `localStorage` y hay un botón para volver a admin. 🔴 Según `CONTRIBUTING.md`, **la producción `trafiker.vercel.app` es pública** en el plan Hobby. |

---

## 5. Historia y flujo del equipo

### 5.1 Últimos PRs (todos unidos)

| PR | Autor | Qué cambió |
|---|---|---|
| #10 | almanma (Majo) | Calibración del criterio: `/calibrar`, `lib/calibracion.ts`, marcas en `localStorage`. **Unido hoy.** |
| #9 | almanma | Criterio de selección por radar: `lib/criterio.ts`, nivel y «Entró por…». |
| #8 | almanma | Configuración de vista por radar (`catalogo.ts`, `EditorVista`). |
| #7 | almanma | OpenSpec en el flujo de trabajo. |
| #6 | almanma | Previews de Vercel por rama. |
| #5 | Aletoro14 (Alejandro) | Rediseño de Hoy, Matriz, Tendencias y configuración del radar. |

### 5.2 Quién trabaja en qué

- **No hay PRs abiertos.** Las ramas remotas `alejo/feat-interfaz-visual` y `majo/chore-vercel-previews` ya están unidas por *squash* (revisado: su contenido es idéntico a #5 y #6). **No hay trabajo en curso que se pueda pisar.**
- En los últimos 30 días, Majo hizo la mayoría de los cambios en `web/src` y en `openspec/`. Alejandro trabajó en la interfaz visual (Hoy, Tendencias, mapa de actores).
- Las pantallas más tocadas, `VistaHoy`, `Estado.tsx` y `Shell.tsx`, son justo las que hay que tocar para conectar `/hoy`. **Conviene avisar a Alejandro antes de la Fase 4.**

### 5.3 Ramas y cambios de OpenSpec

- **Cambios abiertos:** ninguno. Los tres de diciembre (`criterio-de-seleccion`, `configuracion-por-radar`, `calibracion-criterio`) están archivados. `openspec validate --all` pasa (5/5).
- **Ramas locales viejas sobre Supabase:** `feat/supabase-db` (vacía, sin commits propios) y `majo/feat-supabase-db` (1 commit sin subir: `supabase init` + `!.env.example`). Se pueden borrar después, con tu OK. `majo/chore-supabase-cli` quedó vacía al pasar al trabajo de hoy.
- `openspec/config.yaml` dice "base de datos Supabase en preparación (rama `majo/feat-supabase-db`)". Hay que actualizarlo a esta rama.
- **Lo que la calibración exige del modelo:** las marcas son privadas del radar. Se borran con el radar. Guardan quién marcó y cuándo. Una nota se identifica por un id estable entre días (la calibración usa los 14 días de `semana.ts`).

---

## 6. Conclusiones

### 6.1 Lo que más condiciona el diseño de la base (en orden)

1. **Una recolección, muchos radares.** La "nota común" (hecho y coberturas) se guarda una sola vez. La parte privada del radar (protagonista, claves, relaciones, postura) se guarda aparte y **nunca se copia a la nota**. Así lo pide `CLAUDE.md`, y `criterio.ts` ya está escrito así.
2. **La privacidad es por radar y llega hasta el «Entró por…».** Las palabras clave, la postura, el tono, las relaciones y las marcas son de admin. El motivo "palabra clave «X»" también es secreto. Por eso, si se guarda el resultado del criterio, el texto de los motivos tiene que guardarse en un lugar que la cuenta de cliente **no pueda leer**, o el texto "versión usuario" se calcula en el servidor.
3. **"Noticia" es un hecho, no una nota.** `Noticia.articulos[]` es la cobertura de cada medio, con su tono e intensidad. Corresponde a `stories` + `story_articles` + `articles`.
4. **El catálogo de territorios es real y fijo:** 33 departamentos + "nacional". Un radar tiene varios territorios, o ninguno ("sin dato").
5. **La vista del radar es más que encendido/apagado:** secciones y funciones apagadas, orden del menú, orden de los bloques de Hoy, nombre del cliente y logo. El catálogo de secciones vive en el código, y la base solo debería guardar lo que se elige.
6. **Hoy los ids son slugs legibles** (`"el-tiempo"`, `"cupo-endeudamiento-bogota"`) que usan los mocks, las URL (`/noticia/[id]`) y las marcas. Si se pasa a uuid, conviene conservar el slug como columna única.
7. **Las fechas están incompletas:** los artículos solo tienen "HH:MM". Hacen falta fecha y hora completas, con zona horaria de Colombia, para ordenar, para la semana y para la ventana del brief (5 a. m.).
8. **Actores y temas son texto libre** comparado por nombre normalizado. Pasarlos a tablas de catálogo desde el día uno da más orden, pero hace más pesada la ingesta. Ver P3.
9. **El canal (prensa / redes) se ordena por separado** y es un concepto distinto del tipo de fuente (RSS / GDELT).
10. **Varias cosas se pueden calcular en vez de guardarse**: series de tendencias, `delta`, `notasHoy` y la salud del medio salen de `articles` e `ingestion_runs`.

### 6.2 Riesgos y deuda técnica

| # | Riesgo | Prioridad | Esfuerzo |
|---|---|---|---|
| R1 | Sin autenticación real (login de mentira, modo admin en `localStorage`) y con producción pública en Vercel Hobby. **Ningún dato real debe entrar antes de cerrar esto.** | Alto | M |
| R2 | Todos los datos viajan al navegador (Vistas `"use client"` que importan mocks). Con datos reales, una cuenta de cliente vería lo de otros. | Alto | L (pantalla por pantalla) |
| R3 | El criterio corre en el navegador con las palabras clave del radar. Para las cuentas de cliente tiene que correr en el servidor. | Alto | M |
| R4 | No hay pruebas de `criterio.ts` ni de `calibracion.ts`, y vamos a moverlos de lugar. | Medio | S |
| R5 | Dependencia circular `lib/criterio` ↔ `mocks/campanas` (el catálogo de departamentos vive en los mocks). | Medio | S |
| R6 | `Estado.tsx` mezcla datos (radares, marcas, ideas) con interfaz (tema, paleta). Cambiarlo afecta a casi todas las pantallas. | Medio | M |
| R7 | Tipos duplicados y confusos (`Formato` ×2, `tono` texto vs. enum, `Campana` muerta, tipo de dominio dentro de `onboarding/`). | Medio | S |
| R8 | Logo guardado como base64 dentro del radar. | Medio | S (Storage) |
| R9 | Horas sin fecha ni zona horaria. | Medio | S |
| R10 | `web/.gitignore` bloquea `web/.env.example`. | Bajo | S |
| R11 | Ramas locales viejas y `config.yaml` desactualizado. | Bajo | S |
| R12 | Archivos de más de 300 líneas (`Shell`, `VistaHoy`, `Estado`). | Bajo | M |

### 6.3 Qué refactorizar ANTES de conectar Supabase y qué puede esperar

**Antes (necesario para conectar `/hoy` sin romper nada):**
1. Pruebas de Vitest para `criterio.ts` y `calibracion.ts`, con los mocks de hoy como casos (R4). Son la red de seguridad para lo que sigue.
2. Sacar el catálogo de departamentos de `mocks/` a una carpeta de dominio y romper el ciclo (R5).
3. Reunir los tipos de dominio en un solo lugar y resolver los nombres duplicados (R7), sin cambiar el comportamiento.
4. En `/hoy`: que la página de servidor pida los datos a un repositorio y se los pase a `VistaHoy` como props, en lugar de que `VistaHoy` importe los mocks (R2, solo para esta pantalla).

**Puede esperar (queda en la lista de pendientes):** pasar el resto de pantallas a repositorios, dividir `Shell`, `Estado` y los archivos grandes (R6, R12), Google Trends real, WhatsApp, particionar tablas y búsqueda de texto.

### 6.4 Preguntas para el equipo

- **P1 [POR DEFINIR]** ¿Habrá una sola agencia (Atraffic) o varias agencias en la misma base? *Recomendación:* tabla `organizations` desde ya, aunque haya una sola fila. Cuesta poco y evita reescribir después.
- **P2 [POR DEFINIR]** ¿Una persona de un cliente puede ver varios clientes? ¿Habrá un rol intermedio en la agencia (analista que ve todo, pero no configura)? *Recomendación:* empezar con `admin` y `cliente`, con la columna `rol` lista para crecer.
- **P3 [POR DEFINIR]** ¿Actores y temas pasan a ser tablas (catálogo) o siguen como texto? *Recomendación:* temas como catálogo (son pocos y estables) y actores como texto normalizado por ahora.
- **P4 [POR DEFINIR]** El **tono** de una cobertura ("a favor / en contra"), ¿a favor de quién? Si es frente al protagonista, es **privado del radar** y no puede ir en la nota común. *Recomendación:* guardar en la nota común solo un tono neutral frente al hecho, y calcular el tono frente al protagonista por radar.
- **P5 [POR DEFINIR]** ¿Ideas de contenido y verificaciones son por radar o comunes? *Recomendación:* verificaciones comunes (un dato es falso para todos) e ideas privadas del radar (son estrategia).
- **P6 [POR DEFINIR]** ¿Los catálogos del asistente (objetivos, profesiones, tonos, grupos de temas) se editan desde la app? *Recomendación:* dejarlos en el código hasta que alguien pida editarlos.
- **P7 [POR DEFINIR]** ¿Qué pasa con los radares guardados hoy en `localStorage`? *Recomendación:* no migrarlos automáticamente. Es un prototipo y el radar de ejemplo va en el seed. Si hay alguno real, se recrea a mano.
- **P8 [POR DEFINIR]** ¿Cuánto tiempo se guardan las notas, y se guarda el texto completo o solo el extracto? Hay licencias de RSS "solo uso personal" y derechos de autor. *Recomendación:* titular, extracto corto y URL; nunca el texto completo.
- **P9 [POR DEFINIR]** ¿Se guardan ya el correo y el teléfono para enviar el brief? La spec dice que todavía no. *Recomendación:* tabla `deliveries` lista, pero sin datos de contacto hasta otra propuesta.
- **P10 [POR DEFINIR]** El proyecto remoto está en **us-west-2 (EE. UU.)**. La base guardará datos personales (usuarios, figuras públicas). ¿Les sirve esa región frente a la Ley 1581 de protección de datos y a la latencia desde Colombia? *Recomendación:* decidirlo antes de subir datos reales. Cambiar de región implica crear otro proyecto.
- **P11 [POR DEFINIR]** ¿En qué lenguaje se escribe el pipeline de recolección (Python, como dice el `README`, o TypeScript)? Cambia cómo usa la service role.
- **P12 [POR DEFINIR]** ¿Se protege `trafiker.vercel.app` (plan Pro o login real) antes de conectar el remoto?

### 6.5 Decisiones tomadas (9 de diciembre de 2026)

Majo aceptó las recomendaciones de P1 a P10. Para P11 y P12 no había recomendación escrita; se asumen estas, pendientes de confirmar:

- **P11:** el esquema no depende del lenguaje del pipeline. El pipeline escribe solo desde el servidor con la service role, sea Python o TypeScript.
- **P12:** sí. `trafiker.vercel.app` se protege (login real y rutas de admin cerradas) antes de conectar el proyecto remoto con datos reales.

---

## Resumen en 10 líneas

1. La app ya funciona bien en pantalla: TypeScript estricto, sin errores, y las specs están al día (41 requisitos, 36 hechos).
2. Todos los datos salen de archivos de ejemplo y se arman en el navegador. No hay servidor ni base de datos.
3. Los radares, las marcas y la vista se guardan en el navegador de cada persona.
4. Los 5 requisitos "a medias" son de privacidad: hoy se esconden en pantalla, pero el navegador los tiene igual.
5. El login es de mentira y el modo admin se cambia con un botón. Por eso no deben entrar datos reales todavía.
6. La lógica importante (`criterio.ts`, `calibracion.ts`) ya es pura y se puede mover al servidor casi sin cambios.
7. Falta una red de seguridad: no hay ninguna prueba automática de esa lógica.
8. El modelo real tiene más piezas de las que muestra `tipos.ts`: radar, vista, marcas, territorios, lecturas por canal y motivos.
9. No hay trabajo en curso de Alejandro que se pueda pisar. La calibración (#10) se unió hoy.
10. Antes de diseñar las tablas necesito tus respuestas a P1–P12, sobre todo P4 (tono), P5 (ideas y verificaciones) y P10 (región).
