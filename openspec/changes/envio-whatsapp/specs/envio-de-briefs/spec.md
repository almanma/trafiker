# Spec Delta

## ADDED Requirements

### Requirement: Teléfono solo con autorización
Un teléfono SHALL guardarse como destinatario de un radar solo si la persona aceptó recibir el brief por WhatsApp. El sistema MUST guardar el número, quién lo autorizó, la fecha y el texto que aceptó. Sin esa autorización, el número MUST NOT guardarse.

#### Scenario: La persona autoriza
- **WHEN** en «Recepción» la administradora escribe el número 300 123 4567, marca «La persona autorizó recibir el brief por WhatsApp» y termina el asistente
- **THEN** el radar tiene ese destinatario como «autorizado», con la fecha y quién lo marcó

#### Scenario: Sin autorización no se guarda
- **WHEN** la administradora escribe un número pero no marca la autorización
- **THEN** el asistente no deja terminar con WhatsApp elegido, y le explica que falta la autorización

### Requirement: Los teléfonos son privados
Los destinatarios de un radar SHALL ser visibles y editables solo por las administradoras de la agencia de ese radar. Una cuenta de cliente MUST NOT ver ningún teléfono, ni siquiera el suyo, desde la base de datos.

#### Scenario: Un cliente intenta leer los teléfonos
- **WHEN** la cuenta del cliente A consulta directamente la tabla de destinatarios
- **THEN** la base no le devuelve ninguna fila

### Requirement: El brief listo llega por WhatsApp
Cuando un brief de un radar pasa a `listo`, el sistema SHALL enviar un WhatsApp con la plantilla aprobada a cada destinatario autorizado de ese radar que no esté de baja, a la hora en que empieza su edición (hora de Colombia), o apenas esté listo si ya pasó esa hora. El mensaje MUST llevar el nombre del radar, la edición, la fecha, las líneas de «en 30 segundos» y el enlace al brief. El brief completo MUST NOT ir en el mensaje.

#### Scenario: Brief de la mañana
- **WHEN** el brief mañana del 24 de diciembre del radar «Campaña Caldas» queda `listo` a las 4:40 a. m.
- **THEN** a las 5:00 a. m. (inicio de la edición mañana; tarde empieza a las 11:31 a. m. y noche a las 4:31 p. m.) cada destinatario autorizado de ese radar recibe un WhatsApp con «Brief mañana · 24 dic», sus 3 líneas y el enlace

#### Scenario: El enlace pide iniciar sesión
- **WHEN** alguien abre el enlace del mensaje sin haber iniciado sesión en Trafiker
- **THEN** ve la pantalla de entrada, y solo después de entrar con una cuenta que tiene acceso a ese radar ve el brief

#### Scenario: Cada cliente recibe solo su brief
- **WHEN** el cliente A y el cliente B tienen briefs listos a la misma hora
- **THEN** los destinatarios de A reciben solo el de A, y los de B solo el de B

### Requirement: Cada intento queda anotado y no se repite
Cada envío SHALL quedar en `deliveries`, con su brief, su destinatario, el canal `whatsapp`, el estado (`pendiente`, `enviado`, `entregado`, `leido` o `fallido`) y el error si lo hubo. Un mismo brief MUST NOT enviarse dos veces al mismo destinatario. Si un envío falla, el sistema MUST reintentarlo como máximo 3 veces y luego dejarlo en `fallido`, con su error.

#### Scenario: El envío corre dos veces
- **WHEN** el envío programado corre dos veces seguidas para el mismo brief
- **THEN** cada destinatario recibe un solo mensaje, y en `deliveries` hay una sola fila por destinatario

#### Scenario: Falla el envío
- **WHEN** WhatsApp rechaza el mensaje porque el número no existe
- **THEN** la fila queda `fallido` con el motivo, y la administradora lo ve junto a ese destinatario

#### Scenario: Se confirma la entrega
- **WHEN** WhatsApp avisa por el webhook que el mensaje se leyó
- **THEN** la fila de ese envío pasa a `leido`

### Requirement: Darse de baja
Un destinatario SHALL poder dejar de recibir mensajes respondiendo «BAJA». Desde ese momento, el sistema MUST NOT enviarle nada más, y la administradora MUST verlo como «de baja». Volver a recibir exige una autorización nueva.

#### Scenario: Responde BAJA
- **WHEN** un destinatario responde «BAJA» al mensaje del brief
- **THEN** queda «de baja», el siguiente brief no le llega, y en «Recepción» aparece con la fecha de la baja

### Requirement: Sin credenciales o sin brief no se envía
Si faltan las credenciales de WhatsApp, o un radar no tiene un brief `listo`, el envío SHALL terminar sin mandar nada y dejar dicho por qué. MUST NOT enviar un brief en `borrador`.

#### Scenario: Brief en borrador
- **WHEN** llega la hora del brief tarde y el brief sigue en `borrador`
- **THEN** no se envía nada, y el envío registra «brief no listo» para ese radar
