# Tasks

No se programa hasta aprobar la propuesta. Todo corre en la **base local**; el proyecto remoto necesita un OK aparte.

## 0. Esqueleto

- [x] 0.1 Propuesta, diseño y specs.
- [x] 0.2 Esqueleto en `modulos/defensa/`, con funciones vacías y sin conectar.

## 1. Configuración

- [ ] 1.1 Revisar Auth, tablas abiertas y avisos de seguridad del proyecto remoto, sin cambiar nada, y anotar las diferencias.
- [ ] 1.2 En `supabase/config.jsonc`: `enable_signup: false` y mínimo 12 caracteres. Verificar que las cuentas de prueba siguen entrando y que nadie puede registrarse.
- [ ] 1.3 Captcha en Supabase Auth y en `/login`.
- [ ] 1.4 Llaves: renombrar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` sin el prefijo (en `entorno.ts`, `proxy.ts`, Vercel y cada `.env.local`) y borrar `web/src/lib/supabase/navegador.ts`. Verificar que no aparecen en `web/.next/static`.
- [ ] 1.5 Revisión automática de llaves en cada PR.

## 2. Base de datos

- [ ] 2.1 Pasar `borrador_migracion.sql` a una migración nueva y programar el borrado a los 30 días. Verificar con `supabase db reset`.
- [ ] 2.2 Pruebas pgTAP: el cliente no lee nada; la administradora lee lo de su agencia y no lo de otra; ninguna escribe ni borra; dos intentos simultáneos cuentan como dos.
- [ ] 2.3 Pasar `verificar_tablas.sql` a `supabase/tests/` y verificar que falla si se crea una tabla sin RLS.

## 3. Servidor

- [ ] 3.1 Pasar `servidor/` a `web/src/servicios/defensa/` e implementarlo, con pruebas de Vitest para cada regla y cada modo.
- [ ] 3.2 Conectarlo a `login/acciones.ts` en modo `observar`.
- [ ] 3.3 Conectarlo a `servicios/acciones.ts`: límites y rechazos por permiso.
- [ ] 3.4 Revisión de enlaces en `agregar_medio` y en la descarga de feeds de `recoleccion-real` (coordinar con Majo), con pruebas de direcciones internas y redirecciones.
- [ ] 3.5 Cabeceras en `web/next.config.ts`.
- [ ] 3.6 Página «Seguridad» en `/admin/seguridad`, solo lectura, con escenarios en `web/scripts/probar-escenarios.ts` (administradora y cliente).
- [ ] 3.7 Un esquema por acción (S12): cliente nuevo, medio nuevo, línea, marcas e ideas. Ningún mensaje interno de la base llega a la pantalla.
- [ ] 3.8 Rutas cerradas por defecto, con la prueba que recorre `web/src/app`; `/showcase` fuera de producción.
- [ ] 3.9 Una prueba por cada fila de la tabla de permisos (S11).

## 4. Encender

- [ ] 4.1 Medir cuántos pedidos aguanta, en la **base local** y nunca contra la página publicada, y ajustar S10.
- [ ] 4.2 Observar una semana de uso normal, ajustar límites y pasar a `frenar` con OK.
- [ ] 4.3 Borrar `modulos/defensa/`.
- [ ] 4.4 Correr `npx next build` dentro de `web/` y que pase.
