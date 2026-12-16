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
