# Proposal

## Why

Con la base de datos, todas las pantallas de Trafiker ya **leen** de la base, pero tres pantallas que **escriben** todavía guardan en el navegador o en la memoria de la página:

- Las marcas de «Calibrar criterio» viven en el navegador de quien marca. Nadie más del equipo las ve, y se pierden al cambiar de computador.
- Las ideas se pierden al recargar la página.
- Un medio agregado o una línea editorial validada duran solo esa sesión.

Hace falta que esas acciones queden guardadas para todo el equipo antes de que llegue la recolección real con IA, el cambio siguiente. Así, el primer día con noticias reales las marcas, las ideas y las líneas editoriales ya se conservan, y calibrar sirve para medir el criterio con el tiempo.

## What Changes

- **Calibrar guarda en la base, con una responsable por radar.**
  - Cada radar tiene **una responsable de calibrar**, elegida entre las administradoras de la agencia en «Configurar vista». Si nadie la elige, es quien creó el radar.
  - Solo la responsable puede marcar notas y aplicar sugerencias. Las demás administradoras ven las marcas y las cifras sin poder cambiarlas, y la base rechaza cualquier marca de otra persona.
  - Las marcas son **del radar**, una por nota, y cada una guarda quién la puso y cuándo. Si cambia la responsable, las marcas se quedan con el radar.
  - Las notas de la semana, las que entraron y las que quedaron fuera, se leen de la base y llegan solo a las administradoras.
  - **BREAKING** de comportamiento: hoy cualquier administradora marca en su navegador. Con la base, solo marca la responsable del radar.
- **Ideas guarda en la base.**
  - El tablero lee las ideas del radar activo.
  - Mover una idea de columna queda guardado. El cliente también puede moverlas, como hoy.
  - «Convertir en idea» crea la idea en la base a partir de la noticia: su titular y su dato clave con la fuente y el enlace. No inventa ningún dato.
  - La puede crear una administradora, o una cuenta de cliente si su radar tiene prendidas «Ideas» y «Convertir en idea». Hoy la base solo deja crear ideas a una administradora, aunque «Configurar vista» deja prenderle esa función al cliente.
  - **En los radares nuevos, «Convertir en idea» viene apagada:** la administradora decide cuándo dársela a cada cliente. Los radares que ya existen no cambian.
- **Medios guarda en la base.**
  - Una administradora puede **agregar un medio** al catálogo común. Entra con su línea editorial «a validar».
  - Se rechaza un medio con el mismo nombre o el mismo feed que otro ya existente.
  - Una administradora puede **validar la línea editorial** de un medio. Queda guardado quién la puso y cuándo, y la línea deja de ser «de ejemplo».
- **Con los datos de ejemplo** (`DATA_SOURCE=mocks`), las tres pantallas siguen funcionando como hoy, en el navegador.

**Cómo encaja con el radar general:**
- Los medios se agregan una sola vez al catálogo común que leerá la recolección, no a un radar. Cada radar elige después sus medios en el paso «Medios» del asistente «Configurar campaña / radar».
- Las marcas y las ideas son estrategia de un radar: nunca salen de él ni las ve otro cliente.

**Fuera de alcance:**
- La recolección real de notas con IA. Va en el cambio siguiente, y con ella las 4 líneas editoriales de ejemplo volverán a «a validar».
- Que la IA escriba el gancho, el ángulo y el guion de las ideas.
- Editar o borrar una idea, y borrar o desactivar un medio.
- Comparar las marcas de varias personas en un mismo radar.
- Que la línea editorial sea distinta para cada agencia: hoy el catálogo es común y hay una sola agencia.
- Llevar los datos al Supabase remoto o a producción.

## Capabilities

### New Capabilities

_(ninguna: todo cabe en capacidades que ya existen)_

### Modified Capabilities

- `calibracion-criterio`: las marcas se guardan en la base y son del radar. Cada radar tiene una responsable de calibrar: solo ella marca y aplica sugerencias, y las demás administradoras ven sin cambiar. Las notas de la semana salen de la base.
- `configuracion-radar`: el radar guarda quién es su responsable de calibrar, que se elige en «Configurar vista».
- `base-comun-de-notas`: una administradora puede agregar un medio al catálogo común y validar su línea editorial desde la pantalla; las ideas se guardan en la base y un cliente puede crearlas solo si su radar tiene prendida esa función.
- `vista-radar`: «Convertir en idea» prendida para un cliente funciona de verdad, no solo muestra el botón, y en los radares nuevos viene apagada.

## Impact

- **Base de datos (migraciones nuevas):**
  - responsable de calibrar en `radars`;
  - una marca por nota y radar en `calibration_marks`, que solo escribe la responsable;
  - permiso para que un cliente cree ideas con «Convertir en idea» prendida;
  - una función del servidor para que una administradora agregue un medio;
  - la auditoría de `calibration_marks` y `media`;
  - pruebas de la base (pgTAP) para cada regla.
- **Pantallas y componentes:**
  - `web/src/app/(app)/calibrar/` (`page.tsx` y `VistaCalibrar.tsx`);
  - `web/src/app/(app)/ideas/` (`page.tsx` y `VistaIdeas.tsx`);
  - `web/src/app/(app)/fuentes/VistaFuentes.tsx`;
  - el editor de «Configurar vista», para elegir la responsable;
  - `web/src/components/firma/DetalleNoticia.tsx` (botón «Convertir en idea»);
  - `web/src/components/shell/Estado.tsx` (marcas e ideas).
- **Datos y servicios:**
  - `web/src/datos/` (`tipos.ts`, `supabase.ts` y `mocks.ts`: semana de calibración, marcas, ideas y responsable);
  - `web/src/servicios/acciones.ts` y nuevas acciones del servidor;
  - `web/src/dominio/calibracion.ts`;
  - el tipo `Radar`, que suma la responsable.
- **Pruebas:**
  - `test:base` con los casos nuevos;
  - `probar:escenarios` con los escenarios de las specs;
  - `supabase test db`.
- **Documentación:** `CONTRIBUTING.md`.
- **Sin dependencias nuevas.**
