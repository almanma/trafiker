# Spec Delta

## ADDED Requirements

### Requirement: Convertir en idea funciona para el cliente
Si un radar tiene prendidas «Ideas» y «Convertir en idea», una cuenta de cliente de ese radar SHALL poder crear una idea desde el detalle de una noticia del radar, con el botón o la tecla E. La idea MUST tomar de la noticia su titular y su dato clave con la fuente y el enlace, sin inventar ningún dato. El cliente MUST NOT poder editar ni borrar ideas: solo crearlas así y moverlas de columna.

#### Scenario: El cliente crea una idea
- **WHEN** la administradora prende «Convertir en idea» en el radar de Bogotá y la cuenta del cliente A toca «Convertir en idea» en una noticia de ese radar
- **THEN** la idea aparece en la columna «Sugerida» de Ideas, con el titular de la noticia y el enlace a la fuente de su dato

#### Scenario: Función apagada
- **WHEN** «Convertir en idea» está apagada en el radar y la cuenta del cliente intenta crear una idea escribiendo directamente a la base de datos
- **THEN** la base rechaza la idea

#### Scenario: Noticia de otro radar
- **WHEN** la cuenta del cliente B intenta convertir en idea una noticia que no entró a su radar
- **THEN** la plataforma rechaza la idea y no se crea nada

#### Scenario: El cliente no edita ideas
- **WHEN** la cuenta del cliente intenta cambiar el título de una idea escribiendo directamente a la base de datos
- **THEN** la base rechaza el cambio y la idea queda igual

## MODIFIED Requirements

### Requirement: La vista se define al crear la campaña
El asistente «Configurar campaña / radar» SHALL incluir el paso «Acceso y vista», antes de «Recepción». En ese paso se eligen las secciones, las funciones, el orden y la identidad del radar nuevo. El paso MUST venir con una vista de partida ya armada, con «Convertir en idea» apagada: la administradora decide cuándo dársela a cada cliente. Después, la vista se puede editar en «Configurar vista».

#### Scenario: Crear un radar con su vista
- **WHEN** la usuaria crea un radar y en «Acceso y vista» apaga «Verificación» y escribe el nombre de cliente «Equipo Andrea»
- **THEN** al terminar, la vista de usuario del radar nuevo no tiene Verificación y saluda a «Equipo Andrea»

#### Scenario: Seguir sin tocar el paso
- **WHEN** la usuaria pasa por «Acceso y vista» sin cambiar nada
- **THEN** el radar se guarda con la vista de partida: Hoy, Tendencias e Ideas encendidas, «Convertir en idea» apagada, y el nombre de cliente igual al protagonista

#### Scenario: Editar la vista después
- **WHEN** la usuaria elige un radar en «Configurar vista» y cambia sus secciones
- **THEN** los cambios se aplican solo a ese radar y la pantalla indica de qué radar es la configuración que se está editando

#### Scenario: Los radares ya creados no cambian
- **WHEN** un radar creado antes de este cambio tenía «Convertir en idea» encendida
- **THEN** la sigue teniendo encendida hasta que la administradora la apague
