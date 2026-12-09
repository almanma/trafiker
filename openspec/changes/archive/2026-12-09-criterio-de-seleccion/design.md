# Design

## Context

- Hoy, «Hechos clave» ordena las 10 notas de ejemplo por medios distintos y despliegue, igual para todos los radares (`porRelevancia` y `hechosClave` en `VistaHoy.tsx`).
- Cada `Noticia` trae `tema`, `territorio` (un texto como «Bogotá» o «Nacional»), `actores` (nombre, rol y menciones) y `articulos` (medio, titular, hora, intensidad de 1 a 3 y enlace).
- Cada `Radar` (cambio 1) guarda:
  - `territorio` como texto para mostrar, por ejemplo «Bogotá D. C.», sin códigos;
  - `actores` como lista de nombres;
  - `claves` y `temas`.
- El asistente ya maneja los códigos de departamento (el `id` de `departamentos` en `mocks/campanas.ts`), pero no los guarda en el radar.

## Goals / Non-Goals

**Goals:**
- Un criterio que sea una función pura: notas + radar → notas que entran, con su nivel y su motivo. Sin interfaz adentro, para reusarlo en Hoy, en Semana y, después, en el servidor del radar general.
- Que la pestaña Semana calcule todo con ese mismo criterio.

**Non-Goals:**
- Calibración, redes sociales y notas reales: ver proposal.md.
- Buscar sinónimos o variantes («alcaldía» contra «alcalde»). Solo palabras completas: es lo que promete el asistente, y la calibración dirá después si hace falta más.

## Decisions

### 1. El criterio vive en `web/src/lib/criterio.ts` y trabaja sobre una «nota común»

Se define el tipo `NotaComun`: id, titular, resumen, tema, código de territorio («nacional» o el código de un departamento), actores, artículos y fecha. Es lo que el radar general calculará **una vez por nota**. Tanto `Noticia` (Hoy) como las notas de la semana cumplen esa forma.

`evaluar(nota, radar)` devuelve `null` si la nota no entra. Si entra, devuelve `{ nivel, motivos[] }`, y cada motivo dice su tipo (nombre, actor, tema, palabra clave), el texto que coincidió y la relación del actor si aplica. `ordenar(lista)` aplica el orden del spec.

- **Por qué:** la parte privada del cliente se aplica como filtro y nunca se guarda en la nota. Así lo pide la arquitectura objetivo.
- **Alternativa descartada:** calcular el nivel dentro de `VistaHoy.tsx`. La pestaña Semana tendría que repetir la lógica, y el servidor no podría reusarla.

### 2. Cómo se compara el texto

1. Se pasa todo a minúsculas.
2. Se quitan las tildes (normalización NFD, quitando las marcas diacríticas).
3. Cualquier carácter que no sea letra ni número se cambia por un espacio.
4. Se busca la frase con espacios a los lados: « metro » dentro de « el metro de bogota ».

Una frase de varias palabras («Concejo de Bogotá») coincide si aparece completa y seguida. Los actores también coinciden si figuran en `nota.actores` por nombre, con la misma normalización.

- **Por qué:** sin expresiones regulares armadas con el texto del usuario, una palabra clave con símbolos raros no puede romper la búsqueda.

### 3. Relaciones como mapa aparte, no como cambio de `actores`

El radar suma `relaciones: Record<nombreActor, Relacion>`. `actores` sigue siendo una lista de nombres. Un actor sin entrada en el mapa es «solo seguimiento».

- **Por qué:** no hay que reescribir todo lo que ya lee `actores`, como el mapa de actores y la lista de radares. Además, los radares viejos quedan bien sin convertir nada: todos sus actores son «solo seguimiento».
- **Alternativa descartada:** cambiar `actores` a objetos `{ nombre, relacion }`. Rompe a todos los que leen la lista.

### 4. Territorio con códigos y conversión de los radares viejos

El radar suma `territorioIds: string[]`:
- lista vacía = «sin dato»;
- todos los departamentos = nacional.

Al leer un radar sin `territorioIds`, se convierte su texto: «Todo el territorio nacional» pasa a todos los códigos, y cada nombre separado por comas que coincida (normalizado) con un departamento pasa a su código. Si alguna parte no coincide, el resultado es «sin dato», para no dejar un territorio a medias. La conversión ocurre al leer, en el mismo `normalizarRadar` del cambio 1, sin clave nueva de almacenamiento.

Las notas de ejemplo suman el código de su territorio: «Bogotá» → `bogota`, «Valle del Cauca» → `valle`, «Nacional» → `nacional`.

### 5. Notas de la semana: ficticias, deterministas y con la misma forma

`web/src/mocks/semana.ts` exporta unas 40 notas `NotaComun` repartidas del 2026-11-11 al 2026-11-24. La fecha del brief de ejemplo es el 2026-11-24, que cierra la semana actual. Las 10 notas de hoy entran en la semana actual con esa fecha. Las demás se escriben a mano:
- son genéricas y sin personas reales, como las de hoy;
- usan los mismos medios y enlaces de ejemplo (`urlEjemplo`);
- usan actores institucionales que ya existen en los datos;
- algunas dicen «Andrea» para poder probar el nivel «Directa» en el radar de ejemplo.

- **Por qué escritas y no generadas al azar:** las cifras tienen que ser estables entre recargas y fáciles de comprobar a mano.

### 6. Hoy reemplaza `porRelevancia` por el criterio

`hechosClave` se mantiene (hasta 6 notas, máximo 2 por tema), pero recibe las notas ya filtradas y ordenadas por el criterio. «Otros hechos» muestra el resto de las que entraron. El cuadro de cifras «Hechos clave X de N» cuenta sobre las notas del radar. Las notas que no entran no se muestran: verlas es tarea de la calibración, en el cambio siguiente.

### 7. «Entró por…» respeta la privacidad desde la función

`textoMotivo(motivo, modo)` arma el texto:
- **en modo usuario**, una palabra clave se muestra como «una palabra clave del radar» y un actor sin su relación;
- **en modo administrador**, todo se muestra completo.

- **Por qué:** decidirlo en un solo lugar evita que una pantalla nueva muestre las palabras clave por descuido.

### 8. Semana es una función del catálogo

Se agrega `tendencias:semana` como vista (`vista: true`) de Tendencias en `catalogo.ts`. Como `apagadas` guarda solo lo apagado, los radares ya creados la ven encendida sin convertir nada.

## Risks / Trade-offs

- [Los otros nombres genéricos traen notas de otras personas] → Ayuda visible en el campo, y «Entró por…» muestra qué nombre coincidió. La calibración (cambio siguiente) lo mide.
- [Solo palabras completas deja fuera variantes como «metro» frente a «metros»] → Es el comportamiento prometido. El administrador puede agregar la variante como otra palabra clave.
- [Con datos de ejemplo, un radar real nuevo puede quedar casi vacío en Hoy] → Hoy lo dice con un mensaje claro, en lugar de llenar con notas de otros radares.
- [Las cifras de Semana parecen reales] → Marca «Datos de ejemplo» visible y fechas de cada semana en la pestaña.
- [PR apilado sobre el #8] → Antes de unir el #8, cambiar la base de este PR a `main`.

## Migration Plan

No hay clave nueva de almacenamiento. Los campos nuevos (`relaciones`, `otrosNombres`, `territorioIds`) se completan al leer cada radar en `normalizarRadar`. Volver atrás es revertir el código: la versión anterior ignora los campos que no conoce.
