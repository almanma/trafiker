# Proposal

## Why

El criterio de selección ya decide qué notas entran a cada radar, pero nadie sabe si decide bien. Puede dejar entrar notas que no le importan al cliente (por ejemplo, por una palabra clave demasiado amplia) o perder notas que sí le importan. Antes de mostrar el brief a clientes reales, la consultora necesita medir qué tan bien elige el criterio. También necesita saber qué ajustar para mejorarlo, sin que nada cambie a sus espaldas.

## What Changes

- **Pantalla nueva «Calibrar criterio».** Es solo para administradores y está junto a «Configurar vista». Muestra las notas de la semana en dos grupos:
  - las que **entraron** al radar activo, con su nivel y su «Entró por…»;
  - las que **quedaron fuera**.

  Para medir cuántas notas se pierden hay que revisar también las de afuera.
- **Marcar cada nota.** En cada nota se elige **«Importa»**, **«No importa»** o **«Saltar»**. Las marcas valen para un solo radar y se guardan con quién marcó. Mientras no haya usuarios, quien marcó es «administración».
- **Medir.** Con las marcas, la pantalla calcula dos cifras:
  - **Precisión:** de las notas que entraron, cuántas importan. Se da en total y también por nivel.
  - **Exhaustividad:** de las notas que importan, cuántas entraron.

  Cada cifra se escribe como «22 de 31» junto al porcentaje. Si hay pocas marcas, la pantalla avisa que la cifra es débil. Debajo aparecen dos listas: las notas que **se colaron** (entraron, pero no importan) y las que **se perdieron** (importan, pero quedaron fuera).
- **Sugerir ajustes.** La pantalla propone cambios que se deducen de las marcas:
  - quitar una palabra clave que trae sobre todo notas que no importan;
  - darle una relación a un actor «solo seguimiento» que aparece en notas que importan;
  - agregar un actor que aparece en notas que se perdieron;
  - avisar cuando una nota perdida es de un tema del radar, pero de otro territorio;
  - avisar cuando un nivel tiene poca precisión.
- **Probar antes de aplicar.** Cada sugerencia muestra cómo quedarían las cifras con el cambio, calculadas con las mismas marcas, y qué notas entrarían o saldrían. Nada cambia hasta que la administradora toca **«Aplicar»**. Justo después puede **«Deshacer»**. Los avisos (territorio y nivel) no se aplican: solo informan.
- **Fuera de alcance:**
  - marcar el nivel correcto de cada nota, por ejemplo «esta debería ser Directa»;
  - tomar una muestra al azar entre miles de notas reales: llega con la recolección real;
  - apagar niveles o cambiar el criterio de forma automática;
  - medir el acuerdo entre dos personas que marcan (α de Krippendorff), que es parte del libro de códigos (cambio 3);
  - sugerir palabras clave nuevas: no se pueden deducir sin inventar;
  - redes sociales: hoy solo hay prensa.

## Capabilities

### New Capabilities

- `calibracion-criterio`: marcar notas como importantes o no para un radar, medir la precisión y la exhaustividad del criterio, y sugerir y aplicar ajustes con su efecto a la vista.

### Modified Capabilities

- `configuracion-radar`: el administrador también puede cambiar el radar aplicando una sugerencia de la calibración, que además puede agregar un actor. Al eliminar un radar se borran sus marcas.

## Impact

- **Lógica nueva, sin interfaz:** `web/src/lib/calibracion.ts`, con funciones que reciben las notas, el radar y las marcas:
  - cálculo de las cifras;
  - listas de notas que se colaron y que se perdieron;
  - sugerencias;
  - simulación de un ajuste.

  Usa `seleccionar` de `web/src/lib/criterio.ts` sin cambiarlo.
- **Pantallas:**
  - nueva: `web/src/app/(app)/calibrar/page.tsx` y `VistaCalibrar.tsx`;
  - menú de administración: `web/src/components/shell/Navegacion.tsx`, que suma «Calibrar criterio». Al estar en ese grupo, la vista de usuario la bloquea con el aviso que ya existe;
  - «Configurar vista», con un enlace desde la tarjeta «Criterio de selección»: `web/src/app/(app)/admin/VistaAdmin.tsx`.
- **Datos:**
  - las marcas se guardan en el navegador, en una clave propia, separadas por radar: `web/src/components/shell/Estado.tsx`;
  - al eliminar un radar, sus marcas se borran.
- **Notas:** las 40 notas ficticias de `web/src/mocks/semana.ts`, marcadas como «Datos de ejemplo». Las notas son de ejemplo, pero las marcas son de la administradora: las cifras salen de sus marcas, no se inventan.
- **Radar general:**
  - las notas son la **parte común**;
  - las marcas son **parte privada** de cada cliente, igual que sus palabras clave: muestran qué le importa y nunca se ven desde otro radar;
  - cuando exista el servidor, las marcas pasarán a la base de datos con los permisos de su radar.
- **Rama:** sale de `majo/feat-criterio-de-seleccion` (PR #9), porque usa el criterio. Antes de unir el #9, la base del PR de este cambio se pasa a `main`.
- **Dependencias nuevas:** ninguna.
