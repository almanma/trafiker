# Spec Delta

## ADDED Requirements

### Requirement: Responsable de calibrar en cada radar
Cada radar SHALL tener como máximo una responsable de calibrar, elegida entre las administradoras de la agencia. Al crear un radar, la responsable MUST ser quien lo creó. Solo una administradora MUST poder cambiarla, en «Configurar vista», y el cambio se guarda con «Guardar cambios» y queda en el registro de cambios. Una cuenta de cliente MUST NOT ver quién es la responsable.

#### Scenario: Radar nuevo
- **WHEN** Majo crea un radar con el asistente
- **THEN** «Configurar vista» de ese radar muestra a Majo como responsable de calibrar

#### Scenario: Elegir otra responsable
- **WHEN** la administradora elige a Alejandro como responsable de calibrar en «Configurar vista» y pulsa «Guardar cambios»
- **THEN** el radar queda con Alejandro como responsable y el registro de cambios guarda quién lo cambió y cuándo

#### Scenario: Solo administradoras de la agencia
- **WHEN** la administradora abre la lista para elegir la responsable de calibrar
- **THEN** la lista muestra solo las administradoras de la agencia del radar, sin ninguna cuenta de cliente

#### Scenario: El cliente no puede cambiarla
- **WHEN** una cuenta de cliente intenta cambiar la responsable de calibrar de su radar escribiendo directamente a la base de datos
- **THEN** la base rechaza el cambio y la responsable sigue siendo la misma
