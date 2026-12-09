# Tasks

Todavía no hay pruebas automáticas en `web/`. Cada tarea se verifica en el navegador (`npm run dev` dentro de `web/`) y con `npm run lint`. La lógica del criterio se verifica además con una prueba Playwright de los escenarios, como en el cambio 1.

## 1. Datos del radar

- [x] 1.1 Ampliar `Radar` en `Estado.tsx` con `relaciones`, `otrosNombres` y `territorioIds`. Completarlos al leer, en `normalizarRadar`: actores en «solo seguimiento», otros nombres vacíos y territorio convertido desde el texto, o «sin dato» si no se reconoce (Design, decisión 4). Verificar con un radar viejo cargado a mano: «Antioquia, Cauca» da dos códigos y un texto raro da «sin dato».
- [x] 1.2 Darle datos al radar de ejemplo para la demo: otro nombre «Andrea», Concejo de Bogotá como «entidad o cargo» y el código `bogota`. Verificar con `npm run lint`.
- [x] 1.3 Agregar `tendencias:semana` como vista de Tendencias en `catalogo.ts`. Verificar que aparece en «Configurar vista» encendida, también en un radar ya creado.

## 2. El criterio

- [x] 2.1 Crear `web/src/lib/criterio.ts` con el tipo `NotaComun`, la normalización de texto y la búsqueda de frases completas (Design, decisión 2). Verificar con casos a mano: «bogota» coincide con «Bogotá» y «metro» no coincide con «metrópoli».
- [x] 2.2 Implementar `evaluar(nota, radar)`: si la nota entra, el nivel más alto y sus motivos; las notas nacionales valen para todo territorio. Verificar los escenarios de nivel del spec `criterio-seleccion`.
- [x] 2.3 Implementar `ordenar` (nivel, medios distintos, despliegue, hora) y `textoMotivo(motivo, modo)`, que en modo usuario oculta las palabras clave y las relaciones. Verificar los escenarios de orden y de «Entró por…».
- [x] 2.4 Agregar el código de territorio a las 10 notas de `mocks/noticias.ts`. Verificar que cada una tiene un código válido o `nacional`.

## 3. Hoy

- [x] 3.1 Reemplazar `porRelevancia` por el criterio en `VistaHoy.tsx`: hechos clave y otros hechos solo con las notas del radar activo, en su orden, y el cuadro «X de N» sobre esas notas. Verificar que al cambiar de radar cambian los hechos.
- [x] 3.2 Mostrar el nivel y «Entró por…» en `TarjetaNoticia.tsx` y en la lista de otros hechos. Verificar en modo administrador (palabra clave visible) y en modo usuario (oculta).
- [x] 3.3 Mensaje «Ninguna nota de hoy coincide con este radar», con la sugerencia solo para el administrador. Verificar con un radar sin coincidencias.

## 4. Asistente y Configurar vista

- [x] 4.1 Paso 1 del asistente: campo «Otros nombres del protagonista», con la ayuda de evitar nombres compartidos, y guardar `territorioIds` con los códigos elegidos en el mapa. Verificar creando un radar.
- [x] 4.2 Paso «Actores»: elegir la relación de cada actor, con «solo seguimiento» por defecto, y guardarla en `relaciones`. Verificar marcando un rival.
- [x] 4.3 «Configurar vista»: editar otros nombres y relaciones del radar activo, y mostrar el territorio como «sin dato» si no tiene códigos. Verificar que al marcar el Concejo de Bogotá como «entidad o cargo» sus notas suben a «Cercana».
- [x] 4.4 Verificar en la vista de usuario que ninguna pantalla muestra las relaciones ni las palabras clave.

## 5. Pestaña Semana

- [x] 5.1 Crear `web/src/mocks/semana.ts` con unas 40 notas ficticias del 2026-11-11 al 2026-11-24 (Design, decisión 5). Verificar que no hay personas reales y que todos los enlaces son de ejemplo.
- [x] 5.2 Agregar la pestaña «Semana» en `VistaTendencias.tsx`: tabla de temas × niveles con la diferencia frente a la semana anterior, marca «Datos de ejemplo» y fechas de cada semana. Verificar que un tema sin notas aparece con ceros.
- [x] 5.3 Listar debajo las 5 notas de mayor incidencia de la semana, con fecha, nivel, «Entró por…» y enlace a la fuente. Verificar que agregar una palabra clave cambia la tabla y la lista.
- [x] 5.4 Verificar que apagar «Semana» en un radar la quita de la vista de usuario.

## 6. Cierre

- [x] 6.1 Recorrer todos los escenarios de las specs del cambio en el navegador, en modo administrador y en modo usuario, en escritorio y a 360 px.
- [x] 6.2 Correr `npm run lint` y `npx tsx scripts/autochequeo.ts` dentro de `web/`, y que no haya problemas nuevos frente a los que ya existían.
- [x] 6.3 Correr `npx next build` dentro de `web/` y que pase.

## Workflow follow-up

- Antes de unir el PR #8, cambiar la base del PR de este cambio a `main`.
- Antes de pedir el merge, archivar con `/openspec-archive-change` en esta misma rama.
