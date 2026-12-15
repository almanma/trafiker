# Spec Delta

## ADDED Requirements

### Requirement: Las pantallas muestran las notas del radar activo
Matriz, Verificación, el Mapa de actores, la paleta ⌘K y la ficha de una noticia SHALL mostrar solo las notas que entraron al radar activo, como Hoy, con las dos fuentes de datos y en los dos modos. Cada nota MUST llevar el enlace a su fuente. Una cuenta de cliente MUST NOT recibir notas que no entraron a ninguno de sus radares, ni siquiera abriendo la ficha por su dirección.

#### Scenario: La Matriz sigue al radar
- **WHEN** la administradora abre la Matriz con el radar de Bogotá activo
- **THEN** ve solo los hechos que entraron a ese radar, cada uno con el enlace a la nota de cada medio, y no ve los hechos de Cali que no entraron

#### Scenario: Cambiar de radar cambia la Matriz
- **WHEN** la administradora cambia del radar de Bogotá al de Antioquia y vuelve a la Matriz
- **THEN** la Matriz muestra los hechos que entraron al radar de Antioquia

#### Scenario: Verificación del radar
- **WHEN** una cuenta abre Verificación
- **THEN** ve solo los datos verificados de notas que entraron al radar activo, cada uno con el enlace a quien lo dijo y a la fuente de contraste

#### Scenario: La paleta busca en el radar
- **WHEN** la usuaria abre la paleta con ⌘K y busca una nota
- **THEN** la paleta ofrece solo notas que entraron al radar activo

#### Scenario: Ver como usuario es lo que ve el cliente
- **WHEN** la administradora pulsa «Ver como usuario» en el radar de Bogotá y abre la Matriz
- **THEN** ve los mismos hechos que ve la cuenta del cliente A en su Matriz

#### Scenario: Ficha de una nota ajena
- **WHEN** la cuenta del cliente B abre por su dirección la ficha de una nota que solo entró al radar de Bogotá
- **THEN** ve el mismo aviso que si la nota no existiera y no recibe ningún dato de ella

## MODIFIED Requirements

### Requirement: Lo apagado no se puede alcanzar
En la vista de usuario, una sección o función apagada MUST NOT aparecer en el menú, en la barra del celular, en la paleta de búsqueda (⌘K), en los atajos de teclado (G + letra), en la ayuda de atajos ni en los enlaces de otras pantallas, como las cifras de Hoy. Con una cuenta de cliente, los datos de una sección, función o bloque apagado, en cualquier pantalla, MUST NOT llegar a su navegador.

#### Scenario: La paleta oculta lo apagado
- **WHEN** «Verificación» está apagada y la usuaria abre la paleta con ⌘K en la vista de usuario
- **THEN** la paleta no ofrece «Verificación»

#### Scenario: El atajo no lleva a lo apagado
- **WHEN** «Matriz» está apagada y la usuaria pulsa G y luego M en la vista de usuario
- **THEN** la pantalla no cambia

#### Scenario: Un bloque apagado no viaja
- **WHEN** el bloque «Medios» de Hoy está apagado en un radar y una cuenta de cliente abre Hoy
- **THEN** su navegador no recibe el estado de los medios, ni oculto ni vacío

#### Scenario: Una función apagada de Tendencias no viaja
- **WHEN** «Google Trends» está apagada en un radar y una cuenta de cliente abre Tendencias
- **THEN** ve Tendencias sin la pestaña «Google Trends», y su navegador no recibe las series de Google Trends

#### Scenario: Una sección apagada no viaja
- **WHEN** «Verificación» está apagada en un radar y una cuenta de cliente escribe la dirección `/verificacion`
- **THEN** ve el aviso «Esta sección no está habilitada para este radar» y su navegador no recibe ningún dato verificado
