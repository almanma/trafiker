# Spec Delta

## ADDED Requirements

### Requirement: Cada radar toma solo notas de su tipo
Un radar real SHALL tomar solo notas reales, y un radar de ejemplo, solo notas de ejemplo. Ninguna pantalla de un radar real (Hoy, Matriz, Verificación, Tendencias, Medios, la semana de Calibrar, la ficha de una noticia y la paleta ⌘K) MUST mostrar datos de ejemplo. Donde un radar real todavía no tiene datos, la pantalla MUST decirlo en lugar de mostrar los de ejemplo.

#### Scenario: Radar real con notas de ejemplo que coinciden
- **WHEN** un radar real tiene el tema «Movilidad» en Bogotá y en la base hay notas de ejemplo de movilidad en Bogotá
- **THEN** esas notas de ejemplo no entran a ese radar

#### Scenario: Radar de ejemplo después de recolectar
- **WHEN** ya hay notas reales en la base y la usuaria abre el radar de ejemplo de Bogotá
- **THEN** Hoy muestra las mismas notas de ejemplo de siempre, marcadas como «Datos de ejemplo», y ninguna nota real

#### Scenario: Calibrar en un radar real
- **WHEN** la responsable abre Calibrar en un radar real
- **THEN** la semana solo trae notas reales, tanto las que entraron como las que quedaron fuera

#### Scenario: Tendencias sin series reales
- **WHEN** la usuaria abre Tendencias en un radar real y todavía no hay series reales
- **THEN** la pantalla dice que aún no hay datos de tendencias para este radar, sin mostrar las series de ejemplo

### Requirement: Marca «En tus medios»
Cada nota del radar que cubrió al menos uno de los medios que sigue el radar SHALL mostrar en Hoy y en la ficha de la noticia la marca «En tus medios:» con el nombre de esos medios. Cuenta cualquier canal por el que el radar siga al medio. Los medios propios del radar que no están en el catálogo común no cuentan. La marca MUST verse igual con los datos de ejemplo y con la base de datos.

#### Scenario: Una nota de El Tiempo en el radar de Bogotá
- **WHEN** el radar de ejemplo de Bogotá sigue a El Tiempo y una nota del radar la cubren El Tiempo y Caracol
- **THEN** la tarjeta dice «En tus medios: El Tiempo»

#### Scenario: Medio seguido por YouTube
- **WHEN** el radar sigue a Noticias Uno solo por YouTube y Noticias Uno cubre una nota del radar
- **THEN** la nota lleva «En tus medios: Noticias Uno»

#### Scenario: Ninguno de tus medios
- **WHEN** una nota del radar la cubren solo medios que el radar no sigue
- **THEN** la nota no lleva la marca

### Requirement: Prioridad de los medios del radar
Dentro de cada nivel, las notas que cubrió al menos uno de los medios que sigue el radar SHALL ir antes que las demás, por cualquier canal por el que el radar siga a ese medio. Los medios del radar MUST NOT cambiar qué notas entran: solo su orden.

#### Scenario: Tus medios van primero dentro del nivel
- **WHEN** dos notas tienen nivel «Cercana», una cubierta por 5 medios que el radar no sigue y otra cubierta por 2 medios, uno de ellos El Tiempo, que el radar sigue
- **THEN** la nota que cubrió El Tiempo aparece primero

#### Scenario: El nivel pesa más que tus medios
- **WHEN** una nota «Directa» no la cubre ningún medio del radar y una nota «De agenda» sí
- **THEN** la nota «Directa» aparece primero

#### Scenario: Tus medios no filtran
- **WHEN** una nota coincide con el criterio del radar pero ninguno de sus medios la cubrió
- **THEN** la nota igual entra al radar, después de las que sí cubrieron sus medios en el mismo nivel

## MODIFIED Requirements

### Requirement: Orden de las notas
Las notas del radar SHALL ordenarse primero por nivel, de Directa a Contexto, y luego por la prioridad de los medios del radar. Después, las notas de prensa se ordenan por cantidad de medios distintos que las cubren, luego por despliegue total y luego por hora, de la más reciente a la más antigua. El orden de prensa y el de redes MUST calcularse por separado y nunca sumarse en un mismo índice.

#### Scenario: Una directa con poca cobertura va antes que una de agenda muy cubierta
- **WHEN** una nota «Directa» la cubren 2 medios y una nota «De agenda» la cubren 9
- **THEN** la nota «Directa» aparece primero

#### Scenario: Mismo nivel
- **WHEN** dos notas tienen nivel «Cercana», una cubierta por 5 medios y otra por 3, y ninguna la cubre un medio del radar
- **THEN** la cubierta por 5 medios aparece primero
