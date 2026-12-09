# Design

## Context

- El criterio (cambio 2) es una función pura en `web/src/lib/criterio.ts`: `seleccionar(notas, radar)` devuelve las notas que entran, ordenadas, cada una con `{ nivel, motivos }`. Una función pura es la que siempre da el mismo resultado con los mismos datos y no cambia nada afuera. Por eso se puede **simular** un ajuste sin tocar el radar.
- Las notas de ejemplo de 14 días son `notasSemana` (40 notas, `web/src/mocks/semana.ts`). Cada una trae `id`, `tema`, `territorioId`, `actores` y `articulos` con su enlace. Con el radar de ejemplo entran 31 y quedan fuera 9.
- Los radares se guardan en el navegador (clave `trafiker-radares-v2`) y se leen con `useSyncExternalStore` en `web/src/components/shell/Estado.tsx`. `actualizarRadar(id, cambios)` los edita y `eliminarRadar(id)` los borra.
- Las pantallas del grupo `administracion` de `web/src/components/shell/Navegacion.tsx` quedan bloqueadas en la vista de usuario por `Contenido` en `Shell.tsx`. Al sumarse a ese grupo, una pantalla queda protegida sin código nuevo.

## Goals / Non-Goals

**Goals:**
- Que las cifras, las listas y las sugerencias salgan de funciones puras en `web/src/lib/calibracion.ts`, que reciben notas, radar y marcas. Se podrán reusar en el servidor del radar general.
- Que «Probar» sea la misma medición aplicada a un radar modificado en memoria.

**Non-Goals:**
- Cambiar `criterio.ts`: la calibración lo usa tal como está.
- Estadística con intervalos de confianza. Con 40 notas de ejemplo, «X de N» y el aviso de pocas marcas alcanzan.

## Decisions

### 1. Las marcas se guardan aparte del radar

Clave nueva en el navegador: `trafiker-calibracion-v1`, con esta forma:

```
{ [radarId]: { [notaId]: { marca: "importa" | "no" | "saltar", por: "administración", fecha: "2026-12-09T10:00:00Z" } } }
```

`Estado.tsx` la lee con `useSyncExternalStore`, igual que los radares. Expone las `marcas` del radar activo y `marcar(notaId, marca | null)`, donde `null` borra la marca. `eliminarRadar` borra también la entrada de ese radar.

- **Por qué aparte:** el radar describe el filtro y las marcas son el juicio de una persona sobre notas concretas. Tenerlas separadas permite:
  - después, en el servidor, darles su propia tabla con permisos;
  - guardar quién marcó, que el cambio 3 necesita para medir el acuerdo entre dos personas;
  - que crezcan sin agrandar cada radar.
- **«Saltar» se guarda:** así se ve que ya se miró la nota. Igual no cuenta en las cifras.
- **Alternativa descartada:** un campo `marcas` dentro de `Radar`. Mezcla configuración con juicios y obliga a cambiar la conversión de radares viejos.

### 2. Qué calcula `calibracion.ts`

- `medir(notas, radar, marcas)` devuelve:
  - **precisión:** `{ si, total }` entre las notas marcadas que entraron;
  - **exhaustividad:** `{ si, total }` entre las notas marcadas «importa»;
  - **precisión por nivel**;
  - la lista de notas que **se colaron** y la de las que **se perdieron**.

  Una cifra con `total = 0` se muestra como «sin dato».
- `aplicarAjuste(radar, ajuste)` devuelve un radar **nuevo** con el ajuste, sin modificar el original. Hay tres ajustes:
  - quitar una palabra clave;
  - poner la relación de un actor;
  - agregar un actor.
- `sugerir(notas, radar, marcas)` devuelve las sugerencias. Cada una lleva su ajuste, `antes = medir(...)`, `despues = medir(notas, aplicarAjuste(radar, ajuste), marcas)` y las notas que entran o salen.

### 3. Reglas de las sugerencias

Se pide al menos 2 notas en cada regla, porque una sola nota es una anécdota.

| Sugerencia | Se ofrece cuando… |
|---|---|
| Quitar palabra clave | quitarla saca del radar al menos 2 notas marcadas «no importa» y más «no importa» que «importa» |
| Darle relación a un actor | el actor es «solo seguimiento» y es motivo de al menos 2 notas marcadas «importa» que hoy están en «De agenda» o «Contexto» (subirían a «Cercana») |
| Agregar un actor | al menos 2 notas perdidas nombran, en sus `actores`, a la misma persona o entidad que no está en el radar |
| Aviso de territorio | una nota perdida es de un tema del radar, pero de un territorio que no es del radar ni nacional |
| Aviso de nivel | un nivel tiene al menos 5 notas marcadas y menos de 50 % de precisión |

- **Orden:** primero las que más mejoran la precisión o la exhaustividad, después los avisos.
- **Relación de un actor:** la sugerencia no sabe si el actor es rival, aliado o entidad. Por eso «Aplicar» abre el mismo selector de relación de «Configurar vista». Dar una relación no cambia qué notas entran, solo su nivel, así que en «Probar» se ve el cambio en la precisión por nivel.
- **Actor nuevo:** el nombre sale tal cual de `nota.actores`, que es un dato de la parte común. Nunca se inventa.

### 4. Probar, aplicar y deshacer

- **«Probar»** abre, dentro de la tarjeta de la sugerencia, las cifras de antes y de después y la lista de notas que entran o salen. No escribe nada.
- **«Aplicar»** guarda primero una copia de `claves`, `actores` y `relaciones` del radar, y después llama a `actualizarRadar`.
- **«Deshacer»** vuelve a poner esa copia. Sigue disponible hasta el siguiente «Aplicar» o hasta salir de la pantalla. La copia vive en el estado de la pantalla, no en el navegador.

Las marcas no se tocan en ningún caso: dicen si una nota importa, y eso no depende del criterio.

### 5. Pantalla

- **Ruta:** `/calibrar`, en el grupo `administracion` con el nombre «Calibrar criterio». La tarjeta «Criterio de selección» de «Configurar vista» lleva un enlace a la pantalla.
- **En escritorio**, dos columnas:
  - a la izquierda, las notas en pestañas «Entraron (31)» y «Quedaron fuera (9)», con el filtro «Solo sin marcar»;
  - a la derecha, fijas, las cifras con la precisión por nivel, las sugerencias, y las listas «Se colaron» y «Se perdieron».
- **En celular** van en una sola columna, con las cifras primero.
- **Cada nota** muestra su titular, fecha, tema, territorio, el enlace a su fuente principal (se abre en otra pestaña) y, si entró, su nivel y su «Entró por…» en modo administrador. Debajo van tres botones, «Importa», «No importa» y «Saltar», que funcionan como un grupo con `aria-pressed` y miden al menos 44 px de alto en celular.
- La marca «Datos de ejemplo» se ve arriba.

## Risks / Trade-offs

- **[Ver «Entró por…» puede inclinar a quien marca a darle la razón al criterio]** → En el prototipo se acepta: una sola persona calibra su propio radar. Cuando marquen dos personas (cambio 3), conviene un modo «a ciegas» que mezcle los dos grupos y oculte el nivel y el motivo.
- **[Con 40 notas ficticias las cifras dicen poco]** → El aviso de pocas marcas y la marca «Datos de ejemplo». La pantalla sirve para probar el flujo; las cifras valdrán con notas reales.
- **[«Aplicar» cambia lo que ve el cliente en Hoy]** → Solo la administradora puede aplicar, ve antes el efecto y puede deshacer.
- **[Una nota de ejemplo cambia de id y su marca queda suelta]** → Las marcas de ids que ya no existen se ignoran en las cifras. Los ids de `semana.ts` son fijos.
- **[Las sugerencias incluyen palabras clave y relaciones]** → La pantalla es solo para administradores y nunca muestra datos de otro radar.

## Migration Plan

- No hay que convertir nada: la clave `trafiker-calibracion-v1` es nueva y al principio está vacía.
- Si se vuelve a la versión anterior, esa versión simplemente no lee la clave, y los radares quedan iguales.
