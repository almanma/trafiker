# Tasks

Todavía no hay pruebas automáticas en `web/`. Cada tarea se verifica en el navegador (`npm run dev` dentro de `web/`) y con `npm run lint`. La lógica de `calibracion.ts` se verifica además con un guion de casos escrito a mano, como `criterio.ts` en el cambio 2, y la pantalla con una prueba Playwright de los escenarios.

## 1. Lógica de la calibración

- [ ] 1.1 Crear `web/src/lib/calibracion.ts` con los tipos `Marca` y `Marcas`, y `medir(notas, radar, marcas)`: precisión, exhaustividad, precisión por nivel, «se colaron» y «se perdieron», con `total = 0` para «sin dato» (Design, decisión 2). Verificar con el escenario «8 de 10 / 8 de 10» del spec y con cero marcas.
- [ ] 1.2 Implementar `aplicarAjuste(radar, ajuste)` para quitar una palabra clave, poner una relación y agregar un actor, sin modificar el radar original. Verificar que el radar de entrada queda igual y el nuevo trae el cambio.
- [ ] 1.3 Implementar `sugerir(notas, radar, marcas)` con las reglas de la tabla (Design, decisión 3): cada sugerencia con su antes, su después y las notas que entran o salen, ordenadas por mejora, y los avisos al final. Verificar los escenarios de sugerencias y avisos del spec `calibracion-criterio` con marcas armadas a mano sobre `notasSemana`.

## 2. Marcas guardadas

- [ ] 2.1 En `Estado.tsx`, leer la clave `trafiker-calibracion-v1` con `useSyncExternalStore` y exponer las `marcas` del radar activo y `marcar(notaId, marca | null)`, guardando quién marcó («administración») y la fecha (Design, decisión 1). Verificar que una marca sigue ahí al recargar y que no aparece en otro radar.
- [ ] 2.2 Hacer que `eliminarRadar` borre las marcas de ese radar y deje las de los demás. Verificar eliminando un radar con marcas cuando otro también las tiene.

## 3. Pantalla «Calibrar criterio»

- [ ] 3.1 Crear `web/src/app/(app)/calibrar/page.tsx` y sumar «Calibrar criterio» al grupo `administracion` de `Navegacion.tsx`, con un enlace desde la tarjeta «Criterio de selección» de `VistaAdmin.tsx`. Verificar que en modo usuario la dirección `/calibrar` muestra «Esta pantalla es solo para administradores» y que la paleta no la ofrece.
- [ ] 3.2 Crear `VistaCalibrar.tsx` con las pestañas «Entraron» y «Quedaron fuera» (con su cantidad), el filtro «Solo sin marcar» y la marca «Datos de ejemplo». Cada nota muestra su titular, fecha, tema, territorio, enlace a la fuente, nivel y «Entró por…», y los botones «Importa», «No importa» y «Saltar» con `aria-pressed`. Verificar marcando y desmarcando notas y abriendo una fuente.
- [ ] 3.3 Mostrar las cifras con «X de N», el porcentaje, «sin dato», la precisión por nivel y el aviso de pocas marcas. Debajo, las listas «Se colaron» y «Se perdieron». Verificar que las cifras cambian al marcar y al quitar una palabra clave en «Configurar vista».
- [ ] 3.4 Mostrar las sugerencias con «Probar» (cifras de antes y después y notas que cambian) y «Aplicar». Para una relación, «Aplicar» abre el selector de relación. Después de aplicar se ofrece «Deshacer» (Design, decisión 4). Los avisos van sin «Aplicar». Verificar que «Probar» no cambia el radar, que «Aplicar» sí lo cambia y que «Deshacer» lo deja como estaba, con las marcas intactas.
- [ ] 3.5 Ajustar la pantalla a dos columnas en escritorio y una en celular, con las cifras primero y botones de al menos 44 px de alto. Verificar a 1280 px y a 360 px que nada se desborda.

## 4. Cierre

- [ ] 4.1 Recorrer todos los escenarios de las specs del cambio en el navegador con una prueba Playwright, en modo administrador y en modo usuario, a 1280 px y a 360 px. Verificar también que ninguna pantalla de usuario muestra marcas, palabras clave ni relaciones.
- [ ] 4.2 Correr `npm run lint` y `npx next build` dentro de `web/` y verificar que pasan.

## Workflow follow-up

- Archivar el cambio con `/openspec-archive-change` antes de pedir el merge.
- Antes de unir el #9, pasar la base del PR de este cambio a `main`.
