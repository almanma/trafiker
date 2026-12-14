# Tasks

Todo corre en la **base local**. Nada sube al proyecto remoto dentro de estas tareas. Las pruebas de la base usan las cuentas de `supabase/seed.sql`.

## 1. Catálogos

- [x] 1.1 Crear la migración que agrega a `topics` los 16 temas del asistente que faltan, con su grupo (D8). Verificar con `supabase db reset` que `topics` tiene 30 temas.
- [x] 1.2 Escribir la prueba de Vitest que compara `gruposTemas` (`web/src/app/onboarding/opciones.ts`) con `topics` y falla si las listas se separan. Verificar que pasa, y que falla si se agrega un tema solo en `opciones.ts`.

## 2. Guardar un radar en la base

- [x] 2.1 Crear la migración con `public.guardar_radar(p_radar jsonb, p_version timestamptz)`: `security invoker`, crea o actualiza `radars` y ajusta las 9 tablas hijas cambiando solo lo que cambió, toca `updated_at` y rechaza con `conflicto` si la versión no coincide (D1, D3). Verificar con `supabase db reset` y regenerar `web/src/lib/db/database.types.ts`.
- [x] 2.2 Escribir pruebas pgTAP de `guardar_radar`:
  - la admin crea y edita un radar completo;
  - el cliente A y una admin de otra agencia no pueden;
  - una versión vieja responde `conflicto` y no cambia nada;
  - quitar la palabra clave «metro» deja en `audit_log` una sola fila de borrado de «metro», y ninguna de las demás palabras.

  Verificar que `supabase test db` pasa y que falla si la función pasa a `security definer`.
- [x] 2.3 Escribir pruebas pgTAP de archivar y restaurar con la sesión de la admin: el cliente B deja de ver su radar archivado, y las marcas de calibración siguen ahí al restaurar. Verificar con `supabase test db`.

## 3. Logo en Storage

- [x] 3.1 Crear la migración de la carpeta privada `logos` (150 KB; PNG, JPG o WebP) y sus reglas sobre `storage.objects`: escribe la admin del radar y lee quien tiene acceso al radar (D6). Verificar con `supabase db reset`.
- [x] 3.2 Escribir pruebas de los permisos del logo (`npm run test:base`):
  - la admin sube el logo del radar de Bogotá;
  - el cliente A lo baja;
  - el cliente B no lo baja ni con la ruta exacta;
  - un archivo de 200 KB o un PDF se rechazan.

  Verificar que pasan.

## 4. Servidor

- [ ] 4.1 Escribir en `web/src/dominio/radarGuardado.ts` la conversión del `Radar` de la pantalla a lo que recibe `guardar_radar`, y su validación con `zod` (D7). Verificar con Vitest que el radar de ejemplo pasa la validación y que una postura de 501 caracteres o un tema desconocido no pasan.
- [ ] 4.2 Escribir las acciones de `web/src/servicios/radares.ts`: `guardarRadar` (con recálculo), `archivarRadar`, `restaurarRadar`, `crearCliente` y la subida del logo al guardar (D2, D5, D6). Verificar con `npm run test:base`:
  - guardar el radar de ejemplo y volver a leerlo con `leerRadares` devuelve el mismo radar;
  - agregar el actor «Concejo de Bogotá» al radar de Antioquia suma notas en Hoy de ese radar;
  - una cuenta de cliente recibe `sin-permiso`.
- [ ] 4.3 Leer en `web/src/datos/supabase.ts` los clientes de la agencia, los radares archivados (solo para la admin), la versión de cada radar y la dirección firmada del logo. Verificar con `npm run test:base` que el cliente A no recibe radares archivados ni clientes ajenos.

## 5. Pantallas

- [ ] 5.1 Conectar `guardarRadar`, `actualizarRadar` y las nuevas `archivarRadar` y `restaurarRadar` de `web/src/components/shell/Estado.tsx` a las acciones del servidor cuando `DATA_SOURCE=supabase`, con los mensajes de cada error, y sumar `archivado` en `localStorage` con `mocks`. Verificar que `npx tsc --noEmit` y `npm test` pasan.
- [ ] 5.2 Pasar «Configurar vista» (`web/src/app/(app)/admin/VistaAdmin.tsx`) a un borrador con «Guardar cambios», «Descartar», el aviso de cambios sin guardar y la pregunta antes de salir o cambiar de radar (D4). Verificar en el navegador, con las dos fuentes, que apagar «Matriz» no cambia la vista de usuario hasta guardar.
- [ ] 5.3 Reemplazar «Eliminar» por «Archivar» y agregar la lista «Radares archivados» con «Restaurar» en «Configurar vista». Si se archiva el radar activo, pasar al siguiente. Verificar en el navegador con las dos fuentes.
- [ ] 5.4 Sumar al paso «Acceso y vista» del asistente (`web/src/app/onboarding/Asistente.tsx`) el selector de cliente con «Cliente nuevo» cuando `DATA_SOURCE=supabase`, y pasarle los medios de la base. Verificar que con `mocks` el asistente queda igual y que sin cliente no se puede terminar.
- [ ] 5.5 Hacer que aplicar una sugerencia y «Deshacer» en `web/src/app/(app)/calibrar/VistaCalibrar.tsx` guarden en la base y avisen si hay conflicto. Verificar en el navegador que una sugerencia aplicada sigue ahí después de recargar.

## 6. Verificación

- [ ] 6.1 Sumar a `web/scripts/probar-escenarios.ts` los escenarios de las specs. Correrlo con las dos fuentes, cuando aplique, y comprobar que pasa:
  - crear un radar para un cliente que ya existe y para uno nuevo, y que otra sesión de admin lo vea;
  - cambios sin guardar y «Descartar»;
  - el aviso de conflicto con dos sesiones de admin;
  - archivar y restaurar con sus marcas;
  - «Hoy refleja el cambio»;
  - el logo visible para el cliente A y no para el B;
  - temas de cualquier grupo.
- [ ] 6.2 Comprobar que, con `mocks`, Hoy sigue igual que en `main` a 1280 y 360 px, y que `probar:acceso` y `probar:hoy` siguen pasando con la base. Verificar con los scripts.
- [ ] 6.3 Actualizar `CONTRIBUTING.md`: cómo guardar radares con la base, el borrador de «Configurar vista», archivar en vez de borrar y la carpeta `logos`. Verificar que los pasos se pueden seguir tal como están escritos.
- [ ] 6.4 Correr `npm run lint`, `npm test`, `npm run test:base`, `supabase test db`, `openspec validate --all` y, al final, `npx next build` dentro de `web/`. Verificar que todo pasa.

## Workflow follow-up

- Archivar el cambio con `/openspec-archive-change` antes de pedir el merge.
- Pendientes para otros cambios: cuentas de acceso de los clientes (invitaciones), archivar clientes, borrar radares de verdad, conectar las demás pantallas y la paleta a la base.
