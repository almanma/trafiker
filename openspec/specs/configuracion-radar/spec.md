# configuracion-radar Specification

## Purpose

Define qué datos guarda cada radar de cliente cuando se crea o se edita, quién puede verlos y cómo se conservan los radares ya creados. Esos datos son el filtro que cada cliente aplicará sobre la base común del radar general.

## Requirements

### Requirement: El radar guarda todo lo que pide el asistente
Al terminar el asistente «Configurar campaña / radar», el sistema SHALL guardar en el radar todos los datos que pide el asistente: nombre, protagonista, territorio, alcance, objetivo, rol, medios elegidos con su canal, medios propios, actores, temas, palabras clave, tono, postura, briefs elegidos y su vista.

#### Scenario: Se guardan palabras clave, tono y postura
- **WHEN** la usuaria crea un radar con las palabras clave «seguridad» y «Bogotá», el tono «Firme» y una postura escrita
- **THEN** al abrir ese radar en «Configurar vista», aparecen esas mismas palabras clave, ese tono y esa postura

#### Scenario: Se guardan los medios con su canal
- **WHEN** la usuaria elige en el paso «Medios» Noticias Uno por YouTube y El Tiempo por prensa, y agrega un medio propio con su enlace
- **THEN** el radar guarda las dos lecturas con su canal («Noticias Uno (YouTube)», «El Tiempo (prensa)») y el medio propio con su enlace

#### Scenario: Los datos de contacto no se guardan todavía
- **WHEN** la usuaria escribe un correo o un teléfono en el paso «Recepción»
- **THEN** el radar guarda qué briefs eligió, pero no guarda el correo ni el teléfono

### Requirement: Palabras clave y postura solo para administradores
Las palabras clave, el tono y la postura de un radar SHALL mostrarse solo en el modo administrador. La vista de usuario MUST NOT mostrarlos. Ningún radar MUST mostrar las palabras clave ni la postura de otro radar.

#### Scenario: El usuario no ve la postura
- **WHEN** la usuaria pasa a «Ver como usuario» en un radar que tiene postura y palabras clave
- **THEN** ninguna pantalla de la vista de usuario muestra esa postura ni esas palabras clave

#### Scenario: Cada radar muestra solo sus datos
- **WHEN** la usuaria tiene dos radares, cada uno con sus palabras clave, y abre la configuración de uno
- **THEN** solo ve las palabras clave de ese radar

### Requirement: Los radares ya creados se conservan
Al abrir la versión nueva, el sistema SHALL pasar al formato nuevo cada radar guardado antes, sin perder ninguno. Los datos que un radar no tenía MUST quedar vacíos y marcarse como «sin dato»; el sistema MUST NOT completarlos con valores inventados ni de ejemplo.

#### Scenario: Radar viejo sin palabras clave
- **WHEN** la usuaria abre Trafiker con un radar creado antes de este cambio
- **THEN** el radar sigue en la lista con su nombre, territorio, temas y actores
- **AND** sus palabras clave, tono, postura y medios aparecen como «sin dato» en «Configurar vista»

#### Scenario: La configuración de vista anterior se respeta
- **WHEN** la usuaria había apagado secciones en «Configurar vista» antes de este cambio
- **THEN** los radares que ya existían conservan esas mismas secciones apagadas, esos bloques de Hoy y ese nombre de cliente

#### Scenario: Volver a la versión anterior no borra radares
- **WHEN** se vuelve a una versión anterior de Trafiker después de abrir la nueva
- **THEN** los radares que existían antes de este cambio siguen disponibles

### Requirement: Editar los datos de un radar
El administrador SHALL poder editar las palabras clave, el tono y la postura de un radar ya creado, sin crearlo de nuevo. Los límites del asistente siguen valiendo: la postura MUST tener como máximo 500 caracteres.

#### Scenario: Agregar una palabra clave después
- **WHEN** la usuaria abre un radar en «Configurar vista» y agrega la palabra clave «metro»
- **THEN** el radar guarda «metro» junto con las palabras clave que ya tenía
