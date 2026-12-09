# Tasks

Todavía no hay pruebas automáticas en `web/`. Cada tarea se verifica a mano en el navegador (`npm run dev` dentro de `web/`) y con `npm run lint`.

## 1. Datos del radar y conversión

- [ ] 1.1 Crear el catálogo único de secciones y funciones, cada función con su sección madre (Design, decisión 2), y verificar que contiene todo lo que lista la spec `vista-radar`.
- [ ] 1.2 Ampliar el tipo `Radar` en `Estado.tsx` con la vista (secciones, funciones, orden, nombre de cliente y logo), las palabras clave, el tono, la postura, las lecturas de medios y los medios propios. Definir la vista de partida: Hoy, Tendencias e Ideas encendidas; bloques cifras, resumen y hechos; nombre de cliente igual al protagonista. Verificar con `npm run lint`.
- [ ] 1.3 Guardar los radares en `trafiker-radares-v2` y convertir los de `v1` la primera vez: cada radar recibe la vista de `trafiker-vista-v1` si existe, los campos nuevos quedan vacíos y `v1` no se toca. Verificar en el navegador con un radar viejo cargado a mano en `v1`: aparece con su vista y con «sin dato», y `v1` sigue igual.
- [ ] 1.4 Quitar la `vistaUsuario` global y que el modo siga en `trafiker-vista-v1`. Verificar que «Ver como usuario» y «Volver a administrador» siguen funcionando.

## 2. Una sola regla para ver o no ver

- [ ] 2.1 Crear `puedeUsar(id)` con las reglas de la spec: el administrador ve todo, Hoy siempre se ve, una sección apagada apaga sus funciones y una sección sin funciones no se ve. Reemplazar `puedeVer` por `puedeUsar`. Verificar que el menú lateral y la barra del celular cambian al apagar una sección.
- [ ] 2.2 Aplicar `puedeUsar` en la paleta (`Paleta.tsx`), los atajos G + letra y la ayuda de atajos (`Shell.tsx`). Verificar en la vista de usuario que una sección apagada no sale en ⌘K y que su atajo no hace nada.
- [ ] 2.3 Mostrar el aviso «Esta sección no está habilitada para este radar», con enlace a Hoy, en el marco común de la app. Verificar escribiendo `/tendencias` con Tendencias apagada.
- [ ] 2.4 Mostrar la marca «Oculto para el usuario» en el menú del modo administrador. Verificar con Ideas apagada.

## 3. Funciones dentro de las secciones

- [ ] 3.1 Hoy: mostrar los bloques según su estado y su orden en el radar, y las cifras y enlaces solo si su sección se ve (`VistaHoy.tsx`). Verificar poniendo «hechos» antes que «cifras».
- [ ] 3.2 Matriz y Tendencias: mostrar solo las pestañas internas encendidas y abrir en la primera disponible (`VistaMatriz.tsx`, `VistaTendencias.tsx`). Verificar apagando «Google Trends».
- [ ] 3.3 Detalle de noticia: mostrar «Convertir en idea» solo si Ideas y esa función se ven (`DetalleNoticia.tsx`). Verificar con Ideas apagada.

## 4. Identidad del cliente

- [ ] 4.1 Mostrar el nombre de cliente del radar activo en el saludo de Hoy, en la franja «Vista de usuario» y como respaldo del mapa de actores (`VistaHoy.tsx`, `Shell.tsx`, `MapaActores.tsx`). Verificar cambiando de radar.
- [ ] 4.2 Subir el logo: PNG, JPG o WebP de hasta 150 KB, con aviso claro si no cumple o si el navegador no tiene espacio. Mostrarlo en el encabezado, con texto alternativo. Verificar con un PNG chico, uno de 300 KB y un SVG.

## 5. Configurar vista, radar por radar

- [ ] 5.1 Rehacer `VistaAdmin.tsx` para editar la vista del radar elegido, dejando claro de qué radar es: interruptores de secciones y funciones, botones subir y bajar, nombre de cliente, logo y la línea «Ocultar no es proteger». Verificar que cambiar «Bogotá» no cambia el radar de ejemplo.
- [ ] 5.2 En la misma pantalla, mostrar y editar las palabras clave, el tono y la postura del radar (máximo 500 caracteres), con «sin dato» si están vacíos. Verificar agregando la palabra clave «metro».
- [ ] 5.3 Verificar en la vista de usuario que ninguna pantalla muestra las palabras clave, el tono ni la postura.

## 6. Asistente de creación

- [ ] 6.1 Guardar en `guardarRadar` las palabras clave, el tono, la postura, las lecturas de medios y los medios propios, sin el correo ni el teléfono (`Asistente.tsx`). Verificar creando un radar y abriéndolo en «Configurar vista».
- [ ] 6.2 Agregar el paso «Acceso y vista» antes de «Recepción», con la vista de partida y los mismos controles de la tarea 5.1, reutilizados. Actualizar el contador «Paso X de 6» y el resumen final. Verificar creando un radar con Verificación apagada y el nombre de cliente «Equipo Andrea».

## 7. Cierre

- [ ] 7.1 Recorrer todos los escenarios de `specs/vista-radar/spec.md` y `specs/configuracion-radar/spec.md` en el navegador, en modo administrador y en modo usuario, en escritorio y a 360 px.
- [ ] 7.2 Correr `npm run lint` y `npx tsx scripts/autochequeo.ts` dentro de `web/`, y que no haya problemas nuevos.
- [ ] 7.3 Correr `npx next build` dentro de `web/` y que pase.

## Workflow follow-up

- Cuando se una el PR #7 (OpenSpec), rebasar esta rama sobre `origin/main`.
- Antes de pedir el merge, archivar con `/openspec-archive-change` en esta misma rama.
