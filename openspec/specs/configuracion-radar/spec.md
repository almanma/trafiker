# configuracion-radar Specification

## Purpose

Define qué datos guarda cada radar de cliente cuando se crea o se edita, quién puede verlos y cómo se conservan los radares ya creados. Esos datos son el filtro que cada cliente aplicará sobre la base común del radar general.

## Requirements

### Requirement: El radar guarda todo lo que pide el asistente
Al terminar el asistente «Configurar campaña / radar», el sistema SHALL guardar en el radar todos los datos que pide el asistente: nombre, protagonista, otros nombres del protagonista, territorio (con los códigos de sus departamentos), alcance, objetivo, rol, medios elegidos con su canal, medios propios, actores con su relación, temas, palabras clave, tono, postura, briefs elegidos y su vista.

#### Scenario: Se guardan palabras clave, tono y postura
- **WHEN** la usuaria crea un radar con las palabras clave «seguridad» y «Bogotá», el tono «Firme» y una postura escrita
- **THEN** al abrir ese radar en «Configurar vista», aparecen esas mismas palabras clave, ese tono y esa postura

#### Scenario: Se guardan los medios con su canal
- **WHEN** la usuaria elige en el paso «Medios» Noticias Uno por YouTube y El Tiempo por prensa, y agrega un medio propio con su enlace
- **THEN** el radar guarda las dos lecturas con su canal («Noticias Uno (YouTube)», «El Tiempo (prensa)») y el medio propio con su enlace

#### Scenario: Los datos de contacto no se guardan todavía
- **WHEN** la usuaria escribe un correo o un teléfono en el paso «Recepción»
- **THEN** el radar guarda qué briefs eligió, pero no guarda el correo ni el teléfono

#### Scenario: Se guardan los códigos del territorio
- **WHEN** la usuaria elige Antioquia y Caldas en el mapa del paso «Territorio»
- **THEN** el radar guarda los códigos de esos dos departamentos, además del texto que se muestra

### Requirement: Palabras clave y postura solo para administradores
Las palabras clave, el tono, la postura y la relación de cada actor con el protagonista SHALL mostrarse solo en el modo administrador. La vista de usuario MUST NOT mostrarlos. Ningún radar MUST mostrar las palabras clave, la postura ni las relaciones de actores de otro radar.

#### Scenario: El usuario no ve la postura
- **WHEN** la usuaria pasa a «Ver como usuario» en un radar que tiene postura y palabras clave
- **THEN** ninguna pantalla de la vista de usuario muestra esa postura ni esas palabras clave

#### Scenario: Cada radar muestra solo sus datos
- **WHEN** la usuaria tiene dos radares, cada uno con sus palabras clave, y abre la configuración de uno
- **THEN** solo ve las palabras clave de ese radar

#### Scenario: El usuario no ve quién es rival
- **WHEN** un actor del radar está marcado como «rival» y la usuaria pasa a «Ver como usuario»
- **THEN** ninguna pantalla de la vista de usuario muestra la palabra «rival» junto a ese actor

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
El administrador SHALL poder editar las palabras clave, el tono, la postura, los otros nombres del protagonista y la relación de cada actor de un radar ya creado, sin crearlo de nuevo, desde «Configurar vista» o aplicando una sugerencia de «Calibrar criterio». Aplicar una sugerencia también puede agregar un actor nuevo, que entra como «solo seguimiento». Los límites del asistente siguen valiendo: la postura MUST tener como máximo 500 caracteres.

#### Scenario: Agregar una palabra clave después
- **WHEN** la usuaria abre un radar en «Configurar vista» y agrega la palabra clave «metro»
- **THEN** el radar guarda «metro» junto con las palabras clave que ya tenía

#### Scenario: Cambiar la relación de un actor
- **WHEN** la usuaria cambia en «Configurar vista» la relación del Concejo de Bogotá de «solo seguimiento» a «entidad o cargo»
- **THEN** el radar guarda la nueva relación y las notas que lo nombran suben a nivel «Cercana»

#### Scenario: Agregar un actor desde la calibración
- **WHEN** la usuaria aplica en «Calibrar criterio» la sugerencia de agregar un actor
- **THEN** el radar guarda ese actor como «solo seguimiento» y aparece en «Configurar vista»

### Requirement: Relación de cada actor con el protagonista
Cada actor del radar SHALL tener una de estas relaciones con el protagonista: rival, aliado o partido, entidad o cargo, o solo seguimiento. La opción por defecto MUST ser «solo seguimiento». Se elige en el paso «Actores» del asistente.

#### Scenario: Actor nuevo sin tocar
- **WHEN** la usuaria agrega un actor en el paso «Actores» y no cambia su relación
- **THEN** el actor queda como «solo seguimiento»

#### Scenario: Marcar un rival
- **WHEN** la usuaria marca a un actor como «rival» en el paso «Actores»
- **THEN** el radar guarda ese actor con la relación «rival»

### Requirement: Otros nombres del protagonista
El radar SHALL guardar una lista de otros nombres del protagonista (apodo, nombre corto o cuenta), que se pide en el primer paso del asistente. El campo MUST advertir que se eviten nombres que compartan otras personas.

#### Scenario: Agregar otro nombre
- **WHEN** la usuaria escribe «Andrea» como otro nombre del protagonista
- **THEN** el radar guarda «Andrea» en la lista de otros nombres

### Requirement: Radares ya creados pasan al criterio
Al abrir esta versión, cada radar guardado antes SHALL conservarse. Sus actores MUST quedar como «solo seguimiento» y su lista de otros nombres vacía. Su territorio se convierte en códigos cuando el texto coincide con nombres de departamentos o con «Todo el territorio nacional». Si no coincide, MUST quedar «sin dato», sin adivinarlo.

#### Scenario: Territorio reconocible
- **WHEN** un radar viejo tiene el territorio «Antioquia, Cauca»
- **THEN** queda con los códigos de Antioquia y Cauca

#### Scenario: Territorio que no se reconoce
- **WHEN** un radar viejo tiene un territorio que no coincide con ningún departamento
- **THEN** su territorio aparece como «sin dato» en «Configurar vista», y las notas solo entran a ese radar por nombres, actores o palabras clave

### Requirement: Eliminar un radar borra sus marcas de calibración
Al eliminar un radar, el sistema SHALL borrar también todas sus marcas de «Calibrar criterio». Las marcas de los demás radares MUST quedar intactas.

#### Scenario: Eliminar un radar con marcas
- **WHEN** la usuaria elimina un radar que tenía notas marcadas, y otro radar también tiene marcas
- **THEN** las marcas del radar eliminado ya no existen y las del otro radar siguen iguales
