# Tasks

Nada de esto se programa hasta que Majo y Alejandro aprueben la propuesta y el cambio de regla, y hasta que `recoleccion-real` (PR #15) esté en `main`. Todo corre en la **base local**: nada sube al proyecto remoto dentro de estas tareas.

## 0. Esqueleto (hecho 2026-12-20)

- [x] 0.1 Propuesta, diseño y specs de `envio-de-briefs`, y el cambio de `configuracion-radar`.
- [x] 0.2 Esqueleto aparte en `modulos/envio-whatsapp/`, con funciones vacías, sin conectar.

## 1. Antes de programar (lo hace Alejandro)

- [ ] 1.0 Tener por escrito la respuesta de Meta sobre el uso político. Sin eso, no seguir.
- [ ] 1.1 Aprobar el cambio de regla «nada se envía a nadie» y actualizar `CLAUDE.md` y `openspec/config.yaml`.
- [ ] 1.2 Crear la cuenta de WhatsApp Business de Meta, verificar la empresa y conectar un número propio.
- [ ] 1.3 Pedir la aprobación de la plantilla «brief_radar» (E2).
- [ ] 1.4 Poner el token, el identificador del número y el secreto de la app en `.env` y en los secretos de Vercel, nunca en el chat.

## 2. Base de datos

- [ ] 2.1 Mover `modulos/envio-whatsapp/borrador_migracion.sql` a una migración nueva (`supabase migration new envio_whatsapp`): `brief_recipients` con RLS solo para administradoras, más las columnas, estados y la regla `unique` de `deliveries` (E3, E4). Verificar con `supabase db reset` y regenerar los tipos.
- [ ] 2.2 Pruebas pgTAP:
  - el cliente A no lee ningún teléfono;
  - una administradora de otra agencia tampoco;
  - no se puede guardar un destinatario sin autorización;
  - un segundo envío del mismo brief a la misma persona falla por la regla `unique`.

  Verificar con `supabase test db`.

## 3. Pantallas

- [ ] 3.1 `PasoBrief.tsx`: casilla de autorización con el texto legal; el número se normaliza a +57.
- [ ] 3.2 `VistaAdmin.tsx`: lista de destinatarios del radar con su estado (autorizado, de baja) y el último envío.
- [ ] 3.3 Escenarios nuevos en `web/scripts/probar-escenarios.ts`.

## 4. Envío y webhook

- [ ] 4.1 `scripts/enviar_briefs.py`, a partir de `enviador/`: briefs `listo` cuya hora llegó, hasta 3 reintentos y el registro en `deliveries`. Probarlo primero con el número de prueba de Meta.
- [ ] 4.2 `web/src/app/api/whatsapp/route.ts`, a partir de `webhook/route.ts`: revisar la firma, actualizar los estados y marcar las bajas.
- [ ] 4.3 Programar el envío (E5) y borrar `modulos/envio-whatsapp/`.
- [ ] 4.4 Correr `npx next build` dentro de `web/` y que pase.
