# criterio-seleccion Specification

## Purpose

Define qué notas entran al radar de un cliente, con qué nivel de incidencia en su candidato, en qué orden se muestran y cómo se explica por qué entró cada una.

## Requirements

### Requirement: Una nota entra si coincide con el radar
Una nota SHALL entrar al radar activo si coincide con al menos una de estas cosas: el protagonista o uno de sus otros nombres, un actor del radar, una palabra clave, o un tema del radar dentro de su territorio. Una nota sin ninguna coincidencia MUST NOT mostrarse en ese radar.

#### Scenario: Nota de otro territorio sin coincidencias
- **WHEN** la usuaria abre Hoy en un radar de Antioquia, y una nota trata de movilidad en Bogotá sin nombrar a nadie del radar ni a ninguna de sus palabras clave
- **THEN** esa nota no aparece en Hoy

#### Scenario: Nota que entra por palabra clave
- **WHEN** el radar tiene la palabra clave «peajes» y una nota de otro territorio dice «peajes» en su titular
- **THEN** la nota aparece en Hoy

### Requirement: Cómo se buscan los nombres y las palabras clave
El sistema SHALL buscar el protagonista, sus otros nombres, los actores y las palabras clave como palabras completas en el titular, el resumen y los titulares de cada medio de la nota. Un actor también coincide si figura en la lista de actores de la nota. La búsqueda MUST ignorar mayúsculas y tildes.

#### Scenario: Sin importar tildes ni mayúsculas
- **WHEN** la palabra clave es «bogota» y el titular dice «Bogotá»
- **THEN** la nota coincide

#### Scenario: Solo palabras completas
- **WHEN** la palabra clave es «metro» y el titular dice «metrópoli», pero no «metro»
- **THEN** la nota no coincide por esa palabra clave

### Requirement: Las notas nacionales valen para todo territorio
Una nota de alcance nacional SHALL contar como dentro del territorio de cualquier radar.

#### Scenario: Reforma nacional en un radar local
- **WHEN** el radar es de Bogotá con el tema «Salud», y una nota nacional trata de salud
- **THEN** la nota entra con nivel «De agenda»

### Requirement: Nivel de incidencia en el candidato
Cada nota que entra SHALL recibir un nivel. Si coincide con varios, recibe el más alto:
1. **Directa:** nombra al protagonista o a uno de sus otros nombres.
2. **Cercana:** nombra a un actor cuya relación es rival, aliado o partido, o entidad o cargo.
3. **De agenda:** trata un tema del radar dentro de su territorio.
4. **Contexto:** entra solo por una palabra clave o por un actor de solo seguimiento.

#### Scenario: Gana el nivel más alto
- **WHEN** una nota nombra al protagonista y además trata un tema del radar en su territorio
- **THEN** la nota tiene nivel «Directa»

#### Scenario: Actor de solo seguimiento
- **WHEN** una nota fuera del territorio nombra solo a la Registraduría, que en el radar es «solo seguimiento»
- **THEN** la nota tiene nivel «Contexto»

#### Scenario: Actor del entorno
- **WHEN** una nota nombra al Concejo de Bogotá, que en el radar es «entidad o cargo»
- **THEN** la nota tiene al menos nivel «Cercana»

### Requirement: Orden de las notas
Las notas del radar SHALL ordenarse primero por nivel, de Directa a Contexto. Dentro de cada nivel, las notas de prensa se ordenan por cantidad de medios distintos que las cubren, luego por despliegue total y luego por hora, de la más reciente a la más antigua. El orden de prensa y el de redes MUST calcularse por separado y nunca sumarse en un mismo índice.

#### Scenario: Una directa con poca cobertura va antes que una de agenda muy cubierta
- **WHEN** una nota «Directa» la cubren 2 medios y una nota «De agenda» la cubren 9
- **THEN** la nota «Directa» aparece primero

#### Scenario: Mismo nivel
- **WHEN** dos notas tienen nivel «Cercana», una cubierta por 5 medios y otra por 3
- **THEN** la cubierta por 5 medios aparece primero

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
