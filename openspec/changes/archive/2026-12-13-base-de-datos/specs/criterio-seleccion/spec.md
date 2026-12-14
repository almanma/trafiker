# Spec Delta

## MODIFIED Requirements

### Requirement: «Entró por…» en cada nota
Cada nota del radar SHALL mostrar su nivel y por qué entró: qué nombre, actor, tema o palabra clave coincidió. En el modo administrador se ve el detalle exacto. En la vista de usuario MUST NOT aparecer el texto de las palabras clave ni la relación de los actores: se muestra «coincide con una palabra clave del radar» y el nombre del actor sin su relación.

#### Scenario: El administrador ve la palabra clave
- **WHEN** una nota entró por la palabra clave «metro» y la usuaria está en modo administrador
- **THEN** la tarjeta dice «Entró por: palabra clave «metro»»

#### Scenario: El usuario no ve la palabra clave
- **WHEN** la misma nota se ve en «Ver como usuario»
- **THEN** la tarjeta dice «coincide con una palabra clave del radar», sin la palabra

#### Scenario: Se ve qué otro nombre coincidió
- **WHEN** una nota entró porque dice «Andrea», uno de los otros nombres del protagonista
- **THEN** en modo administrador, la tarjeta dice que coincidió el nombre «Andrea»

#### Scenario: La cuenta de cliente recibe el texto ya escrito
- **WHEN** una cuenta de cliente abre Hoy y una nota entró por la palabra clave «metro»
- **THEN** su navegador recibe solo «coincide con una palabra clave del radar», ya escrito por el servidor, y la palabra «metro» no viaja en ninguna respuesta

### Requirement: Hoy muestra solo las notas del radar
«Hechos clave» y «Otros hechos» SHALL mostrar solo las notas que entran al radar activo, en el orden del criterio y con su nivel. Hechos clave mantiene su límite: hasta 6 notas, con un máximo de 2 por tema. Si ninguna nota coincide, Hoy MUST decirlo, en lugar de mostrar notas de otros radares. Cada nota conserva el enlace a sus fuentes. Con la base de datos, el criterio se calcula en el servidor y el navegador recibe solo las notas que entran.

#### Scenario: Cambiar de radar cambia los hechos
- **WHEN** la usuaria pasa del radar de Bogotá a uno de Antioquia
- **THEN** los hechos clave cambian a las notas que coinciden con el radar de Antioquia

#### Scenario: Radar sin coincidencias
- **WHEN** ninguna nota del día coincide con el radar activo
- **THEN** Hoy muestra «Ninguna nota de hoy coincide con este radar» y, solo al administrador, una sugerencia de revisar sus palabras clave, actores y temas

#### Scenario: Las notas que no entran no llegan
- **WHEN** una cuenta de cliente abre Hoy con la base de datos como fuente
- **THEN** su navegador recibe solo las notas que entran a su radar, no la lista completa de notas del día

#### Scenario: El resultado se actualiza al cambiar el radar
- **WHEN** una administradora agrega un actor al radar y guarda
- **THEN** la próxima vez que se abra Hoy, las notas reflejan el radar con ese actor
