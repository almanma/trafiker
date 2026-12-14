# Spec Delta

## MODIFIED Requirements

### Requirement: Identidad del cliente
Cada radar SHALL poder tener el nombre de su cliente y un logo. La vista de usuario de ese radar MUST mostrarlos en el saludo de Hoy y en el encabezado. Si el radar no tiene logo, se muestra solo el nombre. El logo MUST llevar un texto alternativo con el nombre del cliente. Cuando la plataforma lee de la base de datos, el logo se guarda con el radar para todo el equipo, y MUST llegar solo a quien tiene acceso a ese radar.

#### Scenario: Radar con logo
- **WHEN** la usuaria sube un logo PNG al radar «Bogotá» y abre su vista de usuario
- **THEN** el encabezado muestra ese logo y el saludo de Hoy usa el nombre de cliente de ese radar

#### Scenario: Logo demasiado pesado o de otro tipo
- **WHEN** la usuaria intenta subir un archivo de más de 150 KB, o que no es PNG, JPG ni WebP
- **THEN** el sistema no lo guarda y explica el motivo y el límite

#### Scenario: El logo no sale de su radar
- **WHEN** la cuenta del cliente B pide el logo del radar de Bogotá, por ejemplo con su dirección
- **THEN** no lo recibe

#### Scenario: El logo se ve desde otro computador
- **WHEN** una administradora sube el logo de un radar y guarda, y la cuenta de ese cliente abre Trafiker en otro computador
- **THEN** el encabezado de la cuenta del cliente muestra ese logo
