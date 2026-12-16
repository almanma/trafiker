# Spec Delta

## MODIFIED Requirements

### Requirement: Ideas de contenido de cada radar
Las ideas de contenido SHALL pertenecer a un radar, porque son estrategia de ese cliente. Las ideas de un radar MUST NOT verse desde otro radar ni desde la cuenta de otro cliente. Cuando la plataforma lee de la base de datos, crear una idea y moverla de columna MUST guardarse en la base, para todo el equipo.

#### Scenario: Ideas que no se cruzan
- **WHEN** el radar de Bogotá tiene una idea de video sobre el metro y la cuenta del cliente de Antioquia pide sus ideas
- **THEN** no recibe la idea del radar de Bogotá

#### Scenario: Mover una idea queda guardado
- **WHEN** la administradora mueve una idea de «Sugerida» a «En producción» y otra persona del equipo abre Ideas en otro computador
- **THEN** la segunda ve la idea en «En producción»

#### Scenario: Falla el guardado de una idea
- **WHEN** alguien mueve una idea de columna y la base no responde
- **THEN** ve el aviso «No se pudo guardar» y la idea vuelve a su columna anterior

### Requirement: Línea editorial a validar
Todo medio nuevo SHALL entrar con su línea editorial «a validar». Solo un administrador MUST poder cambiarla, desde la pantalla Medios, y el sistema nunca la asigna por su cuenta. Cada cambio MUST guardar quién puso la línea y cuándo. Una línea puesta solo para la demostración MUST mostrarse como «de ejemplo» hasta que una administradora la valide.

#### Scenario: Medio recién agregado
- **WHEN** se agrega un medio nuevo a la base común
- **THEN** su línea editorial es «a validar» hasta que una administradora la ponga

#### Scenario: Validar la línea de un medio
- **WHEN** la administradora cambia en Medios la línea de El Tiempo de «a validar» a «centro»
- **THEN** El Tiempo queda con línea «centro», con su nombre y la fecha, y lo ve así cualquier persona del equipo

#### Scenario: Validar una línea de ejemplo
- **WHEN** la administradora elige «derecha» para Semana, que tenía «derecha» como línea de ejemplo
- **THEN** la línea de Semana deja de mostrarse como «de ejemplo»

#### Scenario: El cliente no puede cambiar la línea
- **WHEN** una cuenta de cliente intenta cambiar la línea editorial de un medio escribiendo directamente a la base de datos
- **THEN** la base rechaza el cambio y la línea queda igual

## ADDED Requirements

### Requirement: Agregar un medio al catálogo común
Una administradora SHALL poder agregar un medio desde la pantalla Medios, con su nombre, su tipo de fuente (RSS, Google News o GDELT), su feed o consulta y su región. El medio MUST entrar al catálogo común con su línea «a validar», no a un radar. La plataforma MUST rechazar un medio con el mismo nombre o el mismo feed que otro del catálogo, y una cuenta de cliente MUST NOT poder agregar medios.

#### Scenario: Agregar un medio
- **WHEN** la administradora agrega «Vanguardia», por RSS, con su feed y la región Santander
- **THEN** Vanguardia aparece en la lista de Medios con línea «a validar», y sigue ahí al recargar la página o abrirla en otro computador

#### Scenario: Medio repetido
- **WHEN** la administradora intenta agregar un medio con el mismo feed que El Tiempo
- **THEN** ve el aviso «Ya hay un medio con ese nombre o ese feed» y el catálogo queda igual

#### Scenario: El cliente no puede agregar medios
- **WHEN** una cuenta de cliente intenta agregar un medio escribiendo directamente a la base de datos
- **THEN** la base rechaza el medio

#### Scenario: El medio nuevo se puede elegir en un radar
- **WHEN** la administradora agregó Vanguardia y abre el paso «Medios» del asistente para crear un radar
- **THEN** Vanguardia aparece entre los medios que se pueden elegir
