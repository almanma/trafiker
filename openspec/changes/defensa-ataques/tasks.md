# Tasks

No se programa hasta aprobar la propuesta. Todo corre en la **base local**; el proyecto remoto necesita un OK aparte.

## 0. Esqueleto

- [x] 0.1 Propuesta, diseño y specs.
- [x] 0.2 Esqueleto en `modulos/defensa/`, con funciones vacías y sin conectar.

## 1. Configuración

- [ ] 1.1 Revisar la configuración de Auth del proyecto remoto, sin cambiarla, y anotar las diferencias.
- [ ] 1.2 En `supabase/config.jsonc`: `enable_signup: false` y mínimo 12 caracteres. Verificar que las cuentas de prueba siguen entrando y que nadie puede registrarse.
- [ ] 1.3 Captcha en Supabase Auth y en `/login`.

## 2. Base de datos

- [ ] 2.1 Pasar `borrador_migracion.sql` a una migración nueva y programar el borrado a los 30 días. Verificar con `supabase db reset`.
- [ ] 2.2 Pruebas pgTAP: el cliente no lee nada; la administradora lee lo de su agencia y no lo de otra; ninguna escribe ni borra; dos intentos simultáneos cuentan como dos.

## 3. Servidor

- [ ] 3.1 Pasar `servidor/` a `web/src/servicios/defensa/` e implementarlo, con pruebas de Vitest para cada regla y cada modo.
- [ ] 3.2 Conectarlo a `login/acciones.ts` en modo `observar`.
- [ ] 3.3 Conectarlo a `servicios/acciones.ts`: límites y rechazos por permiso.
- [ ] 3.4 Revisión de enlaces, con pruebas de direcciones internas y redirecciones.
- [ ] 3.5 Cabeceras en `web/next.config.ts`.

- [ ] 3.6 Página «Seguridad» en `/admin/seguridad`, solo lectura, con escenarios en `web/scripts/probar-escenarios.ts` (administradora y cliente).

## 4. Encender

- [ ] 4.1 Observar una semana de uso normal, ajustar límites y pasar a `frenar` con OK.
- [ ] 4.2 Borrar `modulos/defensa/`.
- [ ] 4.3 Correr `npx next build` dentro de `web/` y que pase.
