# Spec Delta

## MODIFIED Requirements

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
