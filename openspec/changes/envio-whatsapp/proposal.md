# Proposal

> **FRENADA (2026-12-20).** La [política de WhatsApp Business](https://whatsappbusiness.com/policy/), sección «Policy on Government and Political Use», prohíbe usar su plataforma (la API de esta propuesta) a partidos, candidatos y campañas, y a entidades que ofrecen servicios relacionados con política. No programar ni crear la cuenta hasta que Meta confirme por escrito que Ágora puede usarla. Mientras tanto, el camino es el botón «Compartir por WhatsApp» de `generador-brief`, que no usa la API ni guarda teléfonos.

## Why

El asistente ya le pregunta al cliente por dónde quiere recibir el radar, y le ofrece WhatsApp, pero hoy no se envía nada: la pantalla dice «En esta fase solo se genera el archivo; nada se envía». Un brief que el cliente tiene que ir a buscar se lee tarde o no se lee. En Colombia, WhatsApp es donde el equipo de una campaña ya está mirando a las 6 de la mañana. Si el resumen de 30 segundos le llega ahí, con un enlace al brief completo, el radar se vuelve parte de su rutina.

## What Changes

- **Guardar el teléfono con autorización.** En «Recepción», el teléfono se guarda solo si la persona acepta recibir mensajes. Se guarda quién autorizó, cuándo y con qué texto (Ley 1581 de datos personales). Hoy el teléfono no se guarda (decisión D13 de `base-de-datos`), así que este cambio reemplaza esa decisión. **BREAKING** de comportamiento.
- **Lista de destinatarios por radar.** Solo una administradora ve y cambia los teléfonos. Una cuenta de cliente nunca ve el número de otra persona.
- **Enviar el brief cuando está listo.** Cuando un brief pasa a `listo`, cada destinatario autorizado de ese radar recibe un WhatsApp, a la hora de su edición (mañana, tarde o noche), con:
  - el nombre del radar, la edición y la fecha;
  - las 3 líneas de «en 30 segundos»;
  - un enlace al brief completo en Trafiker, que pide iniciar sesión.

  El brief completo **no viaja por WhatsApp**.
- **Plantilla aprobada por Meta.** WhatsApp solo deja que una empresa escriba primero si usa una plantilla que Meta aprobó antes. Se crea una plantilla «brief del radar».
- **Cada intento queda anotado** en `deliveries`: a quién, cuándo, si se envió, se entregó, se leyó o falló, y por qué. Nunca se envía dos veces el mismo brief a la misma persona.
- **Darse de baja.** Si la persona responde «BAJA», o se bloquea el número, no se le envía más, y la administradora lo ve en la lista.
- **Cambio de regla del producto.** Hoy las reglas dicen «nada se publica ni se envía a nadie» (`CLAUDE.md` y `openspec/config.yaml`). Pasaría a decir: «solo se envía el resumen del brief, por WhatsApp, a destinatarios que lo autorizaron». **Majo y Alejandro deben aprobar este cambio antes de programar.**
- **Un esqueleto aparte** en `modulos/envio-whatsapp/`: las piezas con funciones vacías, sin conectar a la app ni a la base. Sirve para ver la forma antes de programar.

**Fuera de alcance:**
- el envío por correo (el canal `correo` ya existe en la base: va en otro cambio);
- enviar el brief completo, PDF o imágenes por WhatsApp;
- que el cliente le escriba preguntas al radar por WhatsApp (un bot);
- enviar el informe del módulo en vivo (`modulos/vivo/`): queda para después de su fase 4;
- generar el brief: eso es `recoleccion-real` (PR #15) y el script de reporte.

## Capabilities

### New Capabilities

- `envio-de-briefs`: destinatarios con autorización, envío del resumen por WhatsApp con plantilla aprobada, registro de cada intento y bajas.

### Modified Capabilities

- `configuracion-radar`: el paso «Recepción» guarda el teléfono cuando la persona autoriza los mensajes, en vez de descartarlo.

## Impact

- **Depende de:** que existan briefs reales en estado `listo` (`recoleccion-real`, PR #15, y el script de reporte). Sin eso, el envío no tiene nada que mandar. El código de este cambio va después de ese PR.
- **Base de datos** (`supabase/migrations/`, al aplicar):
  - una tabla privada nueva, `brief_recipients`, con teléfono, autorización y baja;
  - columnas nuevas en `deliveries`: destinatario, identificador del mensaje en WhatsApp y estado de entrega;
  - permisos: solo las administradoras de la agencia;
  - pruebas pgTAP en `supabase/tests/` y tipos regenerados en `web/src/lib/db/database.types.ts`.
- **Pantallas:**
  - `web/src/app/onboarding/PasoBrief.tsx`: casilla de autorización y texto legal;
  - `web/src/app/(app)/admin/VistaAdmin.tsx`: lista de destinatarios con su estado (autorizado, de baja) y el último envío.
- **Servidor:**
  - `web/src/app/api/whatsapp/route.ts`: el webhook, la dirección donde WhatsApp avisa si un mensaje se entregó o se leyó, y si alguien pidió la baja;
  - `scripts/enviar_briefs.py`: el envío programado de cada edición.
- **Cuenta y costo:**
  - una cuenta de WhatsApp Business de Meta, con la empresa verificada y un número propio que no esté en la app de WhatsApp;
  - Meta cobra por cada mensaje de plantilla, según su categoría y el país. Hay que revisar el precio vigente antes de activarlo.
- **Secretos:** el token de acceso, el identificador del número y el secreto del webhook van en `.env` o en los secretos de Vercel o Supabase, nunca en el repo.
- **Cómo encaja con el radar general:** el envío no toca la base común ni los filtros. Lee solo el brief ya hecho de un radar y lo entrega a quien ese radar autorizó. La separación entre clientes se mantiene: un destinatario pertenece a un solo radar y nunca recibe el brief de otro.
