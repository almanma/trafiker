# Tasks

## 1. Lectura en el repositorio

- [ ] 1.1 Separar en `web/src/datos/supabase.ts` la lectura de los hechos de un radar en una función común con rango de fechas, que use `hoy` (D2). Verificar que `npm run test:base` y `FUENTE=supabase npm run probar:hoy` siguen pasando igual.
- [ ] 1.2 Sumar a `web/src/datos/tipos.ts`, `mocks.ts` y `supabase.ts` los métodos `matriz`, `verificaciones`, `tendencias` (señal de medios, Google Trends, Semana y Mapa de actores) y `noticia`, con `{ radarId, rol }` y sin incluir las funciones apagadas para un cliente (D1, D3, D7). Verificar con `npm run test:base` que:
  - la administradora recibe los hechos del radar activo, y no los de otro radar;
  - el cliente A no recibe hechos que no entraron a su radar, ni las series de Google Trends si esa función está apagada;
  - el cliente B pide un hecho del radar de A y recibe «no existe».
- [ ] 1.3 Hacer que `medios()` devuelva solo la identidad de cada medio para toda cuenta, y sumar la lectura del estado de los medios para la página de Medios (D4). Verificar con `npm run test:base` que una cuenta de cliente con «Medios» apagada no recibe el estado.

## 2. Medios, panel y paleta para todas las pantallas

- [ ] 2.1 Pasar los medios del repositorio desde `web/src/app/layout.tsx` a `ProveedorApp` y ofrecer `useMedios()`. Cambiar `medioPorId` de los mocks por `useMedios()` en `ChipFuente`, `Expediente`, `Incidencia`, `Noticias`, `DetalleNoticia` y `BarraDeSesgo` (D4). Verificar que `npx tsc --noEmit` y `npm test` pasan, y que ningún archivo de `components/` importa `@/mocks/medios`.
- [ ] 2.2 Escribir la función única que decide qué notas mostrar (`entradas` de la base o el criterio con mocks), con su prueba de Vitest para las dos formas (D2).
- [ ] 2.3 Abrir el panel de la noticia con la acción `leerNoticia(id)` cuando hay base, y sacar el sello de verificación de `TarjetaNoticia` de los datos de la pantalla (D5). Verificar en el navegador, con las dos fuentes, que tocar una tarjeta de Hoy abre su ficha con los enlaces a las notas de cada medio.
- [ ] 2.4 Pasar a la paleta el índice de las notas del día del radar activo (D6). Verificar con `probar:escenarios`, con las dos fuentes, que la paleta del radar de Bogotá no ofrece notas de Cali.

## 3. Pantallas

- [ ] 3.1 Matriz: `page.tsx` pide `repo.matriz` en el servidor y `VistaMatriz` muestra solo los hechos del radar (D1, D2, D3). Verificar en el navegador, con las dos fuentes, que la Matriz de Bogotá no muestra Cali y que la de Antioquia muestra sus hechos.
- [ ] 3.2 Verificación: `page.tsx` pide `repo.verificaciones` y la vista muestra las del radar, con sus enlaces. Verificar que un cliente con «Verificación» apagada ve el aviso y no recibe datos (red del navegador revisada en el script de 4.1).
- [ ] 3.3 Tendencias: `page.tsx` pide `repo.tendencias`; «Señal de medios» y «Google Trends» con las series de la base común, «Semana» con las entradas del radar y el «Mapa de actores» con los actores de sus hechos (D7). Verificar en el navegador, con las dos fuentes, que la pestaña Semana muestra las mismas cifras y la marca «Datos de ejemplo».
- [ ] 3.4 Medios: `page.tsx` pide la lista con su estado; agregar un medio sigue solo en la sesión (D4). Verificar en el navegador con las dos fuentes.
- [ ] 3.5 Ficha de la noticia: `/noticia/[id]` lee con `repo.noticia` con la base y responde «no existe» a una nota ajena; `generateStaticParams` queda solo para mocks (D5). Verificar con la cuenta del cliente B y una nota del radar de Bogotá.

## 4. Verificación

- [ ] 4.1 Escribir `web/scripts/probar-pantallas.ts` (`npm run probar:pantallas`): guarda en JSON lo que ven Matriz, Verificación, Tendencias y Medios con cada fuente, como administradora y como cliente A, a 1280 y 360 px, y los compara. Con supabase, revisa que no viajen datos de lo apagado (D8). Correrlo con las dos fuentes y comprobar que todo coincide.
- [ ] 4.2 Sumar a `web/scripts/probar-escenarios.ts` los escenarios de las specs: la Matriz sigue al radar, «Ver como usuario» igual al cliente, ficha ajena, paleta del radar, función y sección apagadas que no viajan, Semana después de guardar. Correrlo con las dos fuentes.
- [ ] 4.3 Comprobar que `probar:acceso`, `probar:hoy` y `probar:escenarios` siguen pasando con las dos fuentes. Verificar con los scripts.
- [ ] 4.4 Actualizar `CONTRIBUTING.md`: de dónde lee cada pantalla, el filtro por radar y `probar:pantallas`. Verificar que los pasos se pueden seguir tal como están escritos.
- [ ] 4.5 Correr `npm run lint`, `npm test`, `npm run test:base`, `supabase test db`, `openspec validate --all` y, al final, `npx next build` dentro de `web/`. Verificar que todo pasa.

## Workflow follow-up

- Archivar el cambio con `/openspec-archive-change` antes de pedir el merge.
- Cambio siguiente (escrituras): Calibrar con las notas de la base y marcas por cuenta, Ideas (leer, mover y «Convertir en idea») y Medios (agregar un medio y la línea editorial).
