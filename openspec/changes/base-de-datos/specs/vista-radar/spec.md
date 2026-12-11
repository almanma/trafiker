# Spec Delta

## MODIFIED Requirements

### Requirement: Lo apagado no se puede alcanzar
En la vista de usuario, una sección o función apagada MUST NOT aparecer en el menú, en la barra del celular, en la paleta de búsqueda (⌘K), en los atajos de teclado (G + letra), en la ayuda de atajos ni en los enlaces de otras pantallas, como las cifras de Hoy. Con una cuenta de cliente, los datos de un bloque o una sección apagada de Hoy MUST NOT llegar a su navegador.

#### Scenario: La paleta oculta lo apagado
- **WHEN** «Verificación» está apagada y la usuaria abre la paleta con ⌘K en la vista de usuario
- **THEN** la paleta no ofrece «Verificación»

#### Scenario: El atajo no lleva a lo apagado
- **WHEN** «Matriz» está apagada y la usuaria pulsa G y luego M en la vista de usuario
- **THEN** la pantalla no cambia

#### Scenario: Un bloque apagado no viaja
- **WHEN** el bloque «Medios» de Hoy está apagado en un radar y una cuenta de cliente abre Hoy
- **THEN** su navegador no recibe el estado de los medios, ni oculto ni vacío
