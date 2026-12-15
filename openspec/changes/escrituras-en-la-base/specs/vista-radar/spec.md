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
