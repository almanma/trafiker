# Spec Delta

## MODIFIED Requirements

### Requirement: El radar guarda todo lo que pide el asistente
Al terminar el asistente «Configurar campaña / radar», el sistema SHALL guardar en el radar todos los datos que pide el asistente: nombre, cliente, protagonista, otros nombres del protagonista, territorio (con los códigos de sus departamentos), alcance, objetivo, rol, medios elegidos con su canal, medios propios, actores con su relación, temas, palabras clave, tono, postura, briefs elegidos y su vista. Los temas MUST poder ser de cualquier grupo del asistente.

#### Scenario: Se guardan palabras clave, tono y postura
- **WHEN** la usuaria crea un radar con las palabras clave «seguridad» y «Bogotá», el tono «Firme» y una postura escrita
- **THEN** al abrir ese radar en «Configurar vista», aparecen esas mismas palabras clave, ese tono y esa postura

#### Scenario: Se guardan los medios con su canal
- **WHEN** la usuaria elige en el paso «Medios» Noticias Uno por YouTube y El Tiempo por prensa, y agrega un medio propio con su enlace
- **THEN** el radar guarda las dos lecturas con su canal («Noticias Uno (YouTube)», «El Tiempo (prensa)») y el medio propio con su enlace

#### Scenario: Los datos de contacto no se guardan todavía
- **WHEN** la usuaria escribe un correo en el paso «Recepción»
- **THEN** el radar guarda qué briefs eligió, pero no guarda el correo; el teléfono solo se guarda como se describe en el escenario siguiente

#### Scenario: El teléfono se guarda con autorización
- **WHEN** la usuaria escribe un teléfono en el paso «Recepción», elige WhatsApp y marca la autorización
- **THEN** el radar guarda qué briefs eligió y el teléfono como destinatario privado y autorizado del radar (ver `envio-de-briefs`)

#### Scenario: Se guardan los códigos del territorio
- **WHEN** la usuaria elige Antioquia y Caldas en el mapa del paso «Territorio»
- **THEN** el radar guarda los códigos de esos dos departamentos, además del texto que se muestra

#### Scenario: Se guardan temas de cualquier grupo
- **WHEN** la usuaria elige los temas «Justicia», «Deportes» e «Investigación» en el paso de temas
- **THEN** al abrir ese radar en «Configurar vista», aparecen esos tres temas
