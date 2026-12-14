# vista-radar Specification

## Purpose

Define qué secciones, funciones, orden e identidad tiene la vista de usuario de cada radar, cómo los asigna el administrador y cómo se ajusta la plataforma para mostrar solo lo asignado.

## Requirements

### Requirement: Cada radar tiene su propia vista
Cada radar SHALL tener su propia vista de usuario: secciones, funciones, orden e identidad. Cambiar la vista de un radar MUST NOT cambiar la de ningún otro.

#### Scenario: Apagar una sección en un solo radar
- **WHEN** la usuaria apaga «Matriz» en el radar «Bogotá» y luego abre el radar «Antioquia»
- **THEN** «Antioquia» sigue mostrando «Matriz» si la tenía encendida

### Requirement: Catálogo de secciones y funciones
El administrador SHALL poder encender o apagar, radar por radar, estas secciones y funciones:
- Hoy, siempre encendida, con sus bloques cifras, resumen, hechos, otros y fuentes;
- Matriz, con «Mismo hecho, tres miradas» y «Matriz»;
- Tendencias, con «Señal de medios», «Google Trends», «Semana» y «Mapa de actores»;
- Verificación;
- Ideas, con «Convertir en idea»;
- Medios.

#### Scenario: Hoy no se puede apagar
- **WHEN** la usuaria intenta apagar «Hoy» en la configuración de un radar
- **THEN** el interruptor de «Hoy» aparece bloqueado y encendido

#### Scenario: Apagar una función dentro de una sección
- **WHEN** la usuaria deja encendida «Tendencias» pero apaga «Google Trends» en un radar
- **THEN** en la vista de usuario de ese radar, «Tendencias» se abre sin la pestaña «Google Trends»

#### Scenario: Semana encendida en radares nuevos y ya creados
- **WHEN** la usuaria abre un radar creado antes de este cambio, o crea uno nuevo con Tendencias encendida
- **THEN** la pestaña «Semana» está encendida, salvo que el administrador la apague

### Requirement: Una sección apagada apaga sus funciones
Si una sección está apagada, todas sus funciones SHALL quedar apagadas, también las que aparecen fuera de la sección. Una sección encendida sin ninguna función encendida MUST NOT mostrarse.

#### Scenario: Ideas apagada quita el botón de las noticias
- **WHEN** la usuaria apaga «Ideas» en un radar y abre el detalle de una noticia en la vista de usuario
- **THEN** el detalle no muestra el botón «Convertir en idea»

#### Scenario: Sección sin funciones encendidas
- **WHEN** la usuaria apaga «Mismo hecho, tres miradas» y «Matriz» dentro de la sección Matriz
- **THEN** «Matriz» no aparece en el menú de la vista de usuario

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

### Requirement: Aviso al entrar por dirección a algo apagado
Si en la vista de usuario se abre por su dirección una sección apagada, el sistema SHALL mostrar el aviso «Esta sección no está habilitada para este radar», con un enlace a Hoy, en lugar del contenido de la sección.

#### Scenario: Entrar escribiendo la dirección
- **WHEN** «Tendencias» está apagada y la usuaria escribe la dirección `/tendencias` en la vista de usuario
- **THEN** ve el aviso y el enlace a Hoy, y no ve ningún dato de tendencias

### Requirement: El administrador ve todo
En el modo administrador, el sistema SHALL mostrar todas las secciones y funciones, sin importar la vista del radar. Lo que está apagado para el usuario MUST llevar la marca «Oculto para el usuario».

#### Scenario: Administrador con una sección apagada
- **WHEN** «Ideas» está apagada en un radar y la usuaria está en modo administrador
- **THEN** ve «Ideas» en el menú, con la marca «Oculto para el usuario»

### Requirement: Orden de secciones y de bloques de Hoy
El administrador SHALL poder elegir, radar por radar, el orden de las secciones en el menú y el orden de los bloques de Hoy. Hoy MUST quedar siempre primera en el menú. Toda la vista de usuario de ese radar MUST respetar ese orden.

#### Scenario: Cambiar el orden del menú
- **WHEN** la usuaria pone «Ideas» antes que «Matriz» en un radar
- **THEN** en la vista de usuario de ese radar, el menú muestra Hoy, luego Ideas y luego Matriz

#### Scenario: Cambiar el orden de los bloques de Hoy
- **WHEN** la usuaria pone el bloque «hechos» antes que «cifras» en un radar
- **THEN** la pantalla Hoy de ese radar muestra primero los hechos y luego las cifras

#### Scenario: Ordenar sin ratón
- **WHEN** la usuaria usa solo el teclado en la configuración de la vista
- **THEN** puede subir y bajar cada sección y cada bloque con botones accesibles

### Requirement: Identidad del cliente
Cada radar SHALL poder tener el nombre de su cliente y un logo. La vista de usuario de ese radar MUST mostrarlos en el saludo de Hoy y en el encabezado. Si el radar no tiene logo, se muestra solo el nombre. El logo MUST llevar un texto alternativo con el nombre del cliente. Cuando la plataforma lee de la base de datos, el logo se guarda con el radar para todo el equipo, y MUST llegar solo a quien tiene acceso a ese radar.

#### Scenario: Radar con logo
- **WHEN** la usuaria sube un logo PNG al radar «Bogotá» y abre su vista de usuario
- **THEN** el encabezado muestra ese logo y el saludo de Hoy usa el nombre de cliente de ese radar

#### Scenario: Logo demasiado pesado o de otro tipo
- **WHEN** la usuaria intenta subir un archivo de más de 150 KB, o que no es PNG, JPG ni WebP
- **THEN** el sistema no lo guarda y explica el motivo y el límite

#### Scenario: El logo no sale de su radar
- **WHEN** la cuenta del cliente B pide el logo del radar de Bogotá, por ejemplo con su dirección
- **THEN** no lo recibe

#### Scenario: El logo se ve desde otro computador
- **WHEN** una administradora sube el logo de un radar y guarda, y la cuenta de ese cliente abre Trafiker en otro computador
- **THEN** el encabezado de la cuenta del cliente muestra ese logo

### Requirement: La vista se define al crear la campaña
El asistente «Configurar campaña / radar» SHALL incluir el paso «Acceso y vista», antes de «Recepción». En ese paso se eligen las secciones, las funciones, el orden y la identidad del radar nuevo. El paso MUST venir con una vista de partida ya armada. Después, la vista se puede editar en «Configurar vista».

#### Scenario: Crear un radar con su vista
- **WHEN** la usuaria crea un radar y en «Acceso y vista» apaga «Verificación» y escribe el nombre de cliente «Equipo Andrea»
- **THEN** al terminar, la vista de usuario del radar nuevo no tiene Verificación y saluda a «Equipo Andrea»

#### Scenario: Seguir sin tocar el paso
- **WHEN** la usuaria pasa por «Acceso y vista» sin cambiar nada
- **THEN** el radar se guarda con la vista de partida: Hoy, Tendencias e Ideas encendidas, y el nombre de cliente igual al protagonista

#### Scenario: Editar la vista después
- **WHEN** la usuaria elige un radar en «Configurar vista» y cambia sus secciones
- **THEN** los cambios se aplican solo a ese radar y la pantalla indica de qué radar es la configuración que se está editando
