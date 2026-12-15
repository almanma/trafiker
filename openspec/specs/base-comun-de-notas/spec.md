# base-comun-de-notas Specification

## Purpose

Define cómo se guarda la base común del radar general: medios, notas, hechos y verificaciones que se recogen una sola vez y sirven a todos los radares, sin guardar nada privado de un cliente.

## Requirements

### Requirement: Cada nota se guarda una sola vez
Una nota SHALL guardarse una sola vez en la base común, identificada por su dirección (URL) limpia, sin parámetros de seguimiento. Si varios radares la usan o si una recolección la trae de nuevo, MUST seguir existiendo un único registro.

#### Scenario: Dos radares, una nota
- **WHEN** la misma nota de El Tiempo entra al radar de Bogotá y al de Antioquia
- **THEN** la base común tiene un solo registro de esa nota, y cada radar apunta a él

#### Scenario: La misma URL con seguimiento
- **WHEN** una recolección trae una nota cuya URL solo cambia en parámetros de seguimiento, como `?utm_source=...`
- **THEN** no se crea una nota nueva

### Requirement: Toda nota lleva su fuente
Toda nota de la base común SHALL guardar el medio que la publicó, la fecha y hora de publicación y el enlace a la nota original. Una nota sin enlace MUST NOT guardarse.

#### Scenario: Nota sin enlace
- **WHEN** una recolección trae una nota sin URL
- **THEN** la nota no se guarda

#### Scenario: Abrir la fuente desde Hoy
- **WHEN** la usuaria abre la fuente de una nota en Hoy
- **THEN** llega a la nota original del medio

### Requirement: Sin texto completo de las notas
La base común SHALL guardar de cada nota solo su titular, un extracto de máximo 500 caracteres y su enlace. El texto completo de la nota MUST NOT guardarse, para respetar los derechos de autor y las licencias de las fuentes.

#### Scenario: Extracto largo
- **WHEN** una recolección trae un extracto de 2.000 caracteres
- **THEN** la base rechaza el extracto o lo guarda recortado a 500 caracteres, nunca completo

### Requirement: Hechos que agrupan notas
Las notas de distintos medios sobre el mismo suceso SHALL agruparse en un hecho. El hecho guarda, por cada medio, su titular, su hora, su tono frente al hecho y su despliegue, para que la Matriz y la ficha de la noticia muestren quién cubrió qué.

#### Scenario: Un hecho, tres medios
- **WHEN** tres medios publican sobre el recorte presupuestal
- **THEN** la base guarda un solo hecho con las tres coberturas, cada una con su medio, su hora y su enlace

### Requirement: Nada privado en la base común
Las notas, los hechos y sus coberturas SHALL ser iguales para todos los radares. MUST NOT guardar palabras clave, postura, relaciones de actores ni el tono frente al protagonista de un radar. Ese tono se guarda aparte, en el resultado de cada radar.

#### Scenario: Tono frente al hecho y frente al protagonista
- **WHEN** una nota es crítica con la alcaldía y entra a dos radares con protagonistas distintos
- **THEN** la nota común guarda un solo tono frente al hecho, y el tono frente a cada protagonista queda en el resultado de cada radar

### Requirement: Verificaciones comunes
La verificación de un dato SHALL ser la misma para todos los radares que incluyan ese hecho: el dato, quién lo dijo con su enlace, la fuente de contraste con su enlace y el veredicto.

#### Scenario: El mismo veredicto en dos radares
- **WHEN** un dato del recorte presupuestal está marcado como «engañoso»
- **THEN** los dos radares que incluyen ese hecho leen la misma verificación: «engañoso», con los mismos enlaces

### Requirement: Ideas de contenido de cada radar
Las ideas de contenido SHALL pertenecer a un radar, porque son estrategia de ese cliente. Las ideas de un radar MUST NOT verse desde otro radar ni desde la cuenta de otro cliente.

#### Scenario: Ideas que no se cruzan
- **WHEN** el radar de Bogotá tiene una idea de video sobre el metro y la cuenta del cliente de Antioquia pide sus ideas
- **THEN** no recibe la idea del radar de Bogotá

### Requirement: Línea editorial a validar
Todo medio nuevo SHALL entrar con su línea editorial «a validar». Solo un administrador MUST poder cambiarla, y el sistema nunca la asigna por su cuenta.

#### Scenario: Medio recién agregado
- **WHEN** se agrega un medio nuevo a la base común
- **THEN** su línea editorial es «a validar» hasta que una administradora la ponga

### Requirement: Fechas en hora de Colombia
La fecha de un hecho y la de un brief SHALL ser fechas de Colombia (hora de Bogotá), sin importar dónde esté el servidor. Las horas de publicación MUST guardarse con su zona horaria.

#### Scenario: Nota de las 11 de la noche
- **WHEN** una nota se publica a las 11:30 p. m. del 24 de diciembre, hora de Bogotá
- **THEN** cuenta para el brief del 24 de diciembre, no del 25

### Requirement: Solo el servidor escribe en la base común
Medios, notas, hechos, coberturas, verificaciones y tendencias SHALL escribirse solo desde el servidor: la recolección y el análisis, o una acción de un administrador. Una cuenta de cliente MUST poder solo leer lo que le corresponde.

#### Scenario: El cliente intenta crear una nota
- **WHEN** una cuenta de cliente intenta guardar una nota escribiendo directamente en la base de datos
- **THEN** la base rechaza la escritura

### Requirement: Tendencias agregadas
Las tendencias de temas SHALL calcularse sobre la base común, con las notas de todos los medios. MUST NOT mostrar a un cliente las palabras clave, los actores ni la postura de otro radar, ni dejar que se deduzcan.

#### Scenario: Tendencias sin estrategia ajena
- **WHEN** se calculan las series de tendencias de un día
- **THEN** salen de contar las notas de cada tema en la base común, sin usar las palabras clave, los actores ni la postura de ningún radar

### Requirement: Datos de ejemplo iguales en las dos fuentes
La plataforma SHALL poder leer de los datos de ejemplo o de la base de datos, según una opción de configuración. Con los datos de ejemplo cargados en la base, Hoy, Matriz, Tendencias, Verificación, Medios, la ficha de una noticia y la paleta ⌘K MUST verse igual que con los datos de ejemplo, y seguir marcados como «Datos de ejemplo». Los medios y las notas MUST salir de la misma fuente en todas las pantallas.

#### Scenario: Cambiar de fuente no cambia Hoy
- **WHEN** el equipo cambia la fuente de datos de ejemplo a base de datos, con los datos de ejemplo cargados
- **THEN** Hoy muestra los mismos hechos, en el mismo orden y con el mismo nivel, marcados como «Datos de ejemplo»

#### Scenario: Cambiar de fuente no cambia las demás pantallas
- **WHEN** el equipo cambia la fuente de datos de ejemplo a base de datos, con los datos de ejemplo cargados, y abre Matriz, Tendencias, Verificación y Medios con el mismo radar
- **THEN** cada pantalla muestra los mismos hechos, medios, cifras y verificaciones que con los datos de ejemplo, con sus mismos enlaces de fuente

#### Scenario: Un medio que solo está en la base
- **WHEN** la base tiene un medio que no está en los datos de ejemplo y una nota del radar viene de ese medio
- **THEN** Hoy, la Matriz y la ficha de la noticia muestran el nombre y la línea editorial de ese medio, sin espacios vacíos
