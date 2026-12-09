# Proposal

## Why

Hoy todos los radares ven las mismas noticias en el mismo orden. Un cliente de Antioquia recibe el metro de Bogotá como hecho clave, y nada dice por qué una nota le importa a su candidato. Sin un criterio de selección por radar, el brief no sirve para decidir. Tampoco se puede revisar cómo cambia la conversación de una semana a otra.

## What Changes

- **Filtro por radar.** Una nota entra al radar si coincide con al menos una de estas cosas: el protagonista o sus otros nombres, un actor de su entorno, un actor a seguir, una palabra clave, o un tema del radar en su territorio. Las notas nacionales cuentan para todos los territorios.
- **Cuatro niveles de incidencia en el candidato:**
  1. **Directa:** nombra al protagonista o a uno de sus otros nombres.
  2. **Cercana:** nombra a alguien de su entorno (rival, aliado o partido, entidad o cargo).
  3. **De agenda:** trata un tema del radar en su territorio.
  4. **Contexto:** entra solo por una palabra clave o por un actor a seguir.
- **Orden.** Primero el nivel. Dentro de cada nivel, en prensa: medios distintos que la cubren, luego despliegue, luego hora. Prensa y redes se ordenan por separado y nunca se suman en un mismo índice. Hoy solo hay prensa.
- **«Entró por…»** en cada nota: qué coincidió. El administrador ve el detalle exacto, por ejemplo la palabra clave «metro». La vista de usuario ve el motivo sin las palabras clave, que siguen siendo solo para administradores.
- **El radar guarda tres datos nuevos:**
  - la **relación** de cada actor con el protagonista: rival, aliado o partido, entidad o cargo, o solo seguimiento (la opción por defecto);
  - los **otros nombres del protagonista**: apodo, nombre corto o cuenta;
  - los **códigos de departamento** del territorio, para poder compararlo con el de cada nota.

  Se piden en el asistente y se editan en «Configurar vista».
- **Hoy usa el criterio.** «Hechos clave» y «Otros hechos» muestran solo las notas del radar activo, con su nivel. Si ninguna nota coincide, Hoy lo dice en lugar de mostrar las de otro radar.
- **Pestaña «Semana» en Tendencias.** Compara la semana actual con la anterior: notas por tema y por nivel, y las notas de mayor incidencia, con su enlace. Usa 14 días de **notas ficticias**, marcadas como «Datos de ejemplo», que pasan por el mismo criterio. Las cifras se calculan, no se escriben a mano. Es una función nueva del catálogo, así que se puede encender o apagar por radar.
- **Los radares ya creados se conservan.** Sus actores pasan a «solo seguimiento». Su territorio se convierte en códigos cuando el nombre coincide con un departamento; si no, queda «sin dato».
- **Fuera de alcance:**
  - la **calibración** (marcar notas como relevantes y medir precisión y exhaustividad), que va en el cambio siguiente;
  - redes sociales y notas reales: no hay recolector todavía;
  - aplicar el criterio en Matriz, Verificación e Ideas, que siguen mostrando todas las notas de ejemplo;
  - el libro de códigos (valencia, encuadre y voces), que es el cambio 3.

## Capabilities

### New Capabilities

- `criterio-seleccion`: qué notas entran a un radar, con qué nivel de incidencia, en qué orden y cómo se explica el motivo («Entró por…»).
- `revision-semanal`: la comparación semana contra semana de las notas de un radar, por tema y por nivel.

### Modified Capabilities

- `configuracion-radar`: el radar guarda además la relación de cada actor, los otros nombres del protagonista y los códigos de territorio, y el administrador puede editarlos.
- `vista-radar`: el catálogo de funciones suma «Semana» dentro de Tendencias.

## Impact

- **Lógica nueva, sin interfaz:** el criterio, en `web/src/lib/criterio.ts`. Es una función que recibe notas y un radar y devuelve las que entran, con su nivel y su motivo. Se puede reusar después en el servidor del radar general.
- **Datos de ejemplo:**
  - código de territorio en `web/src/mocks/noticias.ts`;
  - archivo nuevo `web/src/mocks/semana.ts`, con 14 días de notas ficticias, sin personas reales y con enlaces de ejemplo.
- **Pantallas:**
  - «Hoy»: `web/src/app/(app)/hoy/VistaHoy.tsx`;
  - tarjeta de noticia: `web/src/components/firma/TarjetaNoticia.tsx`;
  - «Tendencias», con la pestaña nueva: `web/src/app/(app)/tendencias/VistaTendencias.tsx`;
  - asistente: `web/src/app/onboarding/Asistente.tsx` y `web/src/app/onboarding/PasoActores.tsx`;
  - «Configurar vista»: `web/src/app/(app)/admin/VistaAdmin.tsx`.
- **Datos del radar:** `web/src/components/shell/Estado.tsx` (tipo `Radar` y conversión de radares ya creados) y `web/src/components/shell/catalogo.ts` (función «Semana»).
- **Radar general:** el criterio separa las dos partes que pide la arquitectura objetivo:
  - la **parte común** de cada nota (texto, actores, tema, territorio, medios y despliegue), que el radar general calculará una sola vez;
  - la **parte privada** de cada cliente (protagonista, entorno, palabras clave y territorio), que se aplica como filtro y nunca se mezcla con la de otro radar.
- **Rama:** sale de `majo/feat-configuracion-por-radar` (PR #8), porque usa los datos que ese cambio guarda. Antes de unir el #8, la base del PR de este cambio se pasa a `main`.
- **Dependencias nuevas:** ninguna.
