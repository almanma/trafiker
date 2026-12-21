# Design

## Context

Ver `proposal.md` (Why). Lo que ya existe y condiciona el diseño:

- **La base ya tiene las piezas de salida** (`supabase/migrations/20261211205617_salida.sql`):
  - `briefs`: una fila por radar, fecha de Colombia y edición, con un estado (`borrador`, `listo`, `enviado` o `error`) y `resumen` de máximo 3 líneas;
  - `deliveries`: cada intento de envío, con su canal (`correo` o `whatsapp`) y su estado (`pendiente`, `enviado` o `fallido`). A propósito, sin datos de contacto (D13 de `base-de-datos`).
- **La pantalla ya pide el teléfono** (`web/src/app/onboarding/PasoBrief.tsx`, tipo `Entrega`), pero lo descarta al guardar.
- **Las ediciones y sus horarios** están en `web/src/app/onboarding/opciones.ts`: mañana de 5:00 a 11:30, tarde de 11:31 a 4:30 y noche de 4:31 a 3:00.
- **Todavía no se genera ningún brief real.** Eso llega con `recoleccion-real` (PR #15) y el script de reporte.

## Goals / Non-Goals

**Goals:**
- Que un brief `listo` llegue por WhatsApp a quien lo autorizó, una sola vez, y que se sepa si llegó.
- Que los teléfonos sean tan privados como las palabras clave y la postura: solo las administradoras.
- Que por WhatsApp viaje lo mínimo: el resumen y un enlace con login.

**Non-Goals:**
- Un bot que responda preguntas.
- Envío por correo.
- Campañas o mensajes masivos fuera del brief.

## Decisions

### E1. La API de WhatsApp de Meta, directa
Se usa la API de WhatsApp Business de Meta (Cloud API), sin un intermediario como Twilio o 360dialog. Es la fuente original, no suma la comisión de un intermediario y basta con un token y un número. Si más adelante hace falta soporte o varios canales, cambiar de proveedor toca solo `proveedor_meta.py`.

### E2. Plantilla con variables, no texto libre
WhatsApp solo deja que una empresa escriba primero con una **plantilla** aprobada por Meta. Los mensajes libres solo se permiten dentro de las 24 horas siguientes a que la persona escribió. Se pide una plantilla «brief_radar» de categoría utilidad, con estas variables:
- `{{1}}` el radar;
- `{{2}}` la edición y la fecha;
- `{{3}}`, `{{4}}` y `{{5}}`: una línea de «en 30 segundos» cada una, porque el valor de una variable no admite saltos de línea;
- un botón con el enlace al brief.

Si Meta la clasifica de otra forma, cambia el precio, no el diseño.

### E3. Destinatarios en una tabla privada nueva
`brief_recipients` guarda:
- `radar_id` y el teléfono en formato internacional (E.164, como `+573001234567`);
- `autorizado_por`, `autorizado_at` y `texto_autorizacion`;
- `baja_at`.

La protegen las reglas de la base (RLS, que deciden qué filas ve cada cuenta), igual que `radar_strategy`: solo las administradoras de la agencia. Así, D13 queda reemplazada para el teléfono. El correo sigue sin guardarse.

### E4. `deliveries` gana destinatario y estado de entrega
Se agregan a `deliveries`:
- `recipient_id`;
- `mensaje_id`, el identificador que devuelve WhatsApp;
- los estados `entregado` y `leido`;
- `unique (brief_id, recipient_id, canal)`.

La regla de unicidad es la que garantiza que nunca se envía dos veces el mismo brief a la misma persona, aunque el envío corra dos veces.

### E5. El envío es un script programado, el webhook vive en la web
- **Envío:** `scripts/enviar_briefs.py`, en Python como el resto de `scripts/`. Corre cada pocos minutos, programado como cron de GitHub Actions o tarea de Windows (por decidir). Toma los briefs `listo` cuya hora de edición ya llegó, crea las filas `pendiente` y envía.
- **Webhook:** necesita una dirección pública con HTTPS, así que va en la web de Vercel, en `web/src/app/api/whatsapp/route.ts`. Revisa la firma de Meta con el secreto de la app, actualiza los estados y marca las bajas.

### E6. El enlace del mensaje pide login
El botón lleva a la página del brief en Trafiker, que ya exige iniciar sesión y revisa el acceso al radar. Así, un mensaje reenviado no abre el brief a quien no tiene cuenta.

### E7. Esqueleto aparte antes del código
`modulos/envio-whatsapp/` tiene las piezas con funciones vacías:
- `enviador/` con principal, plantilla, destinatarios, registro y proveedor;
- `webhook/route.ts`;
- `borrador_migracion.sql`.

Nada lo importa ni lo corre: la migración no está en `supabase/migrations/` y el webhook no está dentro de `web/`. Al aplicar el cambio, cada pieza se mueve a su lugar final y la carpeta se borra.

## Risks / Trade-offs

- **Ley 1581:** sin autorización previa y demostrable no se puede escribir. Por eso se guarda el texto exacto que la persona aceptó, quién lo marcó y cuándo.
- **Meta puede rechazar o recategorizar la plantilla**, y eso cambia el costo. Mitigación: pedirla antes de programar el envío.
- **El número queda atado a la API:** el número que se use no puede seguir en la app normal de WhatsApp.
- **Reenvíos:** el resumen de 3 líneas sí puede reenviarse. Debe escribirse sin la postura ni las palabras clave privadas del radar. Esa regla también corresponde a quien genera el brief.

## Open Questions

- **Primero:** ¿Meta permite que Ágora use la API, siendo Trafiker un radar político? Su política dice que no (ver el aviso de `proposal.md`).
- ¿Majo y Alejandro aprueban cambiar la regla «nada se envía a nadie»?
- ¿Qué número y qué empresa verificada se usan (Ágora)?
- ¿El envío corre en GitHub Actions o en un PC encendido?
- ¿Texto exacto de la autorización? Conviene revisarlo con alguien que conozca la Ley 1581.
