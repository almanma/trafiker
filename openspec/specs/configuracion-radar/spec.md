# configuracion-radar Specification

## Purpose

Define qué datos guarda cada radar de cliente cuando se crea o se edita, quién puede verlos y cómo se conservan los radares ya creados. Esos datos son el filtro que cada cliente aplicará sobre la base común del radar general.

## Requirements

### Requirement: El radar guarda todo lo que pide el asistente
Al terminar el asistente «Configurar campaña / radar», el sistema SHALL guardar en el radar todos los datos que pide el asistente: nombre, cliente, protagonista, otros nombres del protagonista, territorio (con los códigos de sus departamentos), alcance, objetivo, rol, medios elegidos con su canal, medios propios, actores con su relación, temas, palabras clave, tono, postura, briefs elegidos y su vista. Los temas MUST poder ser de cualquier grupo del asistente.

#### Scenario: Se guardan palabras clave, tono y postura
- **WHEN** la usuaria crea un radar con las palabras clave «seguridad» y «Bogotá», el tono «Firme» y una postura escrita
- **THEN** al abrir ese radar en «Configurar vista», aparecen esas mismas palabras clave, ese tono y esa postura

#### Scenario: Se guardan los medios con su canal
- **WHEN** la usuaria elige en el paso «Medios» Noticias Uno por YouTube y El Tiempo por prensa, y agrega un medio propio con su enlace
- **THEN** el radar guarda las dos lecturas con su canal («Noticias Uno (YouTube)», «El Tiempo (prensa)») y el medio propio con su enlace

#### Scenario: Los datos de contacto no se guardan todavía
- **WHEN** la usuaria escribe un correo o un teléfono en el paso «Recepción»
- **THEN** el radar guarda qué briefs eligió, pero no guarda el correo ni el teléfono

#### Scenario: Se guardan los códigos del territorio
- **WHEN** la usuaria elige Antioquia y Caldas en el mapa del paso «Territorio»
- **THEN** el radar guarda los códigos de esos dos departamentos, además del texto que se muestra

#### Scenario: Se guardan temas de cualquier grupo
- **WHEN** la usuaria elige los temas «Justicia», «Deportes» e «Investigación» en el paso de temas
- **THEN** al abrir ese radar en «Configurar vista», aparecen esos tres temas

### Requirement: Palabras clave y postura solo para administradores
Las palabras clave, el tono, la postura y la relación de cada actor con el protagonista SHALL mostrarse solo en el modo administrador. La vista de usuario MUST NOT mostrarlos. Ningún radar MUST mostrar las palabras clave, la postura ni las relaciones de actores de otro radar.

#### Scenario: El usuario no ve la postura
- **WHEN** la usuaria pasa a «Ver como usuario» en un radar que tiene postura y palabras clave
- **THEN** ninguna pantalla de la vista de usuario muestra esa postura ni esas palabras clave

#### Scenario: Cada radar muestra solo sus datos
- **WHEN** la usuaria tiene dos radares, cada uno con sus palabras clave, y abre la configuración de uno
- **THEN** solo ve las palabras clave de ese radar

#### Scenario: El usuario no ve quién es rival
- **WHEN** un actor del radar está marcado como «rival» y la usuaria pasa a «Ver como usuario»
- **THEN** ninguna pantalla de la vista de usuario muestra la palabra «rival» junto a ese actor

### Requirement: Los radares ya creados se conservan
Al abrir la versión nueva, el sistema SHALL pasar al formato nuevo cada radar guardado antes, sin perder ninguno. Los datos que un radar no tenía MUST quedar vacíos y marcarse como «sin dato»; el sistema MUST NOT completarlos con valores inventados ni de ejemplo.

#### Scenario: Radar viejo sin palabras clave
- **WHEN** la usuaria abre Trafiker con un radar creado antes de este cambio
- **THEN** el radar sigue en la lista con su nombre, territorio, temas y actores
- **AND** sus palabras clave, tono, postura y medios aparecen como «sin dato» en «Configurar vista»

#### Scenario: La configuración de vista anterior se respeta
- **WHEN** la usuaria había apagado secciones en «Configurar vista» antes de este cambio
- **THEN** los radares que ya existían conservan esas mismas secciones apagadas, esos bloques de Hoy y ese nombre de cliente

#### Scenario: Volver a la versión anterior no borra radares
- **WHEN** se vuelve a una versión anterior de Trafiker después de abrir la nueva
- **THEN** los radares que existían antes de este cambio siguen disponibles

### Requirement: Editar los datos de un radar
El administrador SHALL poder editar las palabras clave, el tono, la postura, los otros nombres y la relación de cada actor de un radar ya creado, desde «Configurar vista» o aplicando una sugerencia de «Calibrar criterio», que también puede agregar un actor como «solo seguimiento». La postura MUST tener como máximo 500 caracteres. Al guardar, las notas que entran al radar MUST recalcularse para Hoy.

#### Scenario: Agregar una palabra clave después
- **WHEN** la usuaria abre un radar en «Configurar vista», agrega la palabra clave «metro» y pulsa «Guardar cambios»
- **THEN** el radar guarda «metro» junto con las palabras clave que ya tenía

#### Scenario: Cambiar la relación de un actor
- **WHEN** la usuaria cambia en «Configurar vista» la relación del Concejo de Bogotá de «solo seguimiento» a «entidad o cargo» y guarda
- **THEN** el radar guarda la nueva relación y las notas que lo nombran suben a nivel «Cercana»

#### Scenario: Agregar un actor desde la calibración
- **WHEN** la usuaria aplica en «Calibrar criterio» la sugerencia de agregar un actor
- **THEN** el radar guarda ese actor como «solo seguimiento», sin pulsar otro botón, y aparece en «Configurar vista»

#### Scenario: Hoy refleja el cambio
- **WHEN** la administradora agrega al radar de Antioquia el actor «Concejo de Bogotá» y guarda
- **THEN** al abrir Hoy de ese radar aparecen las notas que nombran al Concejo de Bogotá y que antes no entraban

### Requirement: Relación de cada actor con el protagonista
Cada actor del radar SHALL tener una de estas relaciones con el protagonista: rival, aliado o partido, entidad o cargo, o solo seguimiento. La opción por defecto MUST ser «solo seguimiento». Se elige en el paso «Actores» del asistente.

#### Scenario: Actor nuevo sin tocar
- **WHEN** la usuaria agrega un actor en el paso «Actores» y no cambia su relación
- **THEN** el actor queda como «solo seguimiento»

#### Scenario: Marcar un rival
- **WHEN** la usuaria marca a un actor como «rival» en el paso «Actores»
- **THEN** el radar guarda ese actor con la relación «rival»

### Requirement: Otros nombres del protagonista
El radar SHALL guardar una lista de otros nombres del protagonista (apodo, nombre corto o cuenta), que se pide en el primer paso del asistente. El campo MUST advertir que se eviten nombres que compartan otras personas.

#### Scenario: Agregar otro nombre
- **WHEN** la usuaria escribe «Andrea» como otro nombre del protagonista
- **THEN** el radar guarda «Andrea» en la lista de otros nombres

### Requirement: Radares ya creados pasan al criterio
Al abrir esta versión, cada radar guardado antes SHALL conservarse. Sus actores MUST quedar como «solo seguimiento» y su lista de otros nombres vacía. Su territorio se convierte en códigos cuando el texto coincide con nombres de departamentos o con «Todo el territorio nacional». Si no coincide, MUST quedar «sin dato», sin adivinarlo.

#### Scenario: Territorio reconocible
- **WHEN** un radar viejo tiene el territorio «Antioquia, Cauca»
- **THEN** queda con los códigos de Antioquia y Cauca

#### Scenario: Territorio que no se reconoce
- **WHEN** un radar viejo tiene un territorio que no coincide con ningún departamento
- **THEN** su territorio aparece como «sin dato» en «Configurar vista», y las notas solo entran a ese radar por nombres, actores o palabras clave

### Requirement: Cada radar pertenece a un cliente
Cuando la plataforma lee de la base de datos, cada radar SHALL pertenecer a un cliente de la agencia. En el paso «Acceso y vista» del asistente, la administradora MUST elegir un cliente que ya existe o crear uno nuevo escribiendo su nombre. Las cuentas de ese cliente ven el radar; las de otros clientes, no. Con los datos de ejemplo, el paso pide solo el nombre del cliente, como antes.

#### Scenario: Radar nuevo para un cliente que ya existe
- **WHEN** la administradora crea un radar y en «Acceso y vista» elige el cliente «Andrea (ejemplo)»
- **THEN** al terminar, la cuenta del cliente A ve el radar nuevo en su selector de radares, y la del cliente B no lo ve

#### Scenario: Radar nuevo para un cliente nuevo
- **WHEN** la administradora elige «Cliente nuevo» y escribe «Campaña Caldas»
- **THEN** al terminar existe el cliente «Campaña Caldas» con ese radar, todavía sin cuentas de acceso

#### Scenario: Sin cliente no se termina
- **WHEN** la administradora llega al último paso sin elegir un cliente ni escribir el nombre de uno nuevo
- **THEN** el asistente no guarda el radar y le pide elegir o crear el cliente

### Requirement: Los radares se guardan para todo el equipo
Cuando la plataforma lee de la base de datos, crear, editar, archivar o restaurar un radar SHALL guardarse en la base, de modo que cualquier administradora de la agencia lo vea igual desde otro computador. Solo una administradora de la agencia del radar MUST poder hacerlo; una cuenta de cliente nunca cambia un radar. Si el guardado falla, la pantalla MUST decirlo y conservar lo que se estaba editando.

#### Scenario: Otra administradora ve el radar nuevo
- **WHEN** una administradora crea un radar y otra administradora de la agencia abre Trafiker en otro computador
- **THEN** la segunda ve el radar nuevo en su selector, con sus mismas palabras clave, actores y vista

#### Scenario: El cliente no puede cambiar su radar
- **WHEN** una cuenta de cliente intenta guardar un cambio en su radar escribiendo directamente en la base de datos
- **THEN** la base rechaza el cambio y el radar queda igual

#### Scenario: Falla el guardado
- **WHEN** la administradora pulsa «Guardar cambios» y la base no responde
- **THEN** ve el aviso «No se pudo guardar» y sus cambios siguen en pantalla, sin perderse

### Requirement: Guardar los cambios con un botón
En «Configurar vista», los cambios de un radar SHALL guardarse solo al pulsar «Guardar cambios», con las dos fuentes de datos. Mientras haya cambios sin guardar, la pantalla MUST indicarlo, ofrecer «Descartar» y avisar antes de salir de la pantalla o cambiar de radar. Aplicar una sugerencia de «Calibrar criterio» y su «Deshacer» se guardan en el acto, sin botón.

#### Scenario: Cambios sin guardar
- **WHEN** la administradora apaga «Matriz» en «Configurar vista» y todavía no pulsa «Guardar cambios»
- **THEN** la pantalla indica que hay cambios sin guardar, y la vista de usuario del radar sigue mostrando «Matriz»

#### Scenario: Salir con cambios sin guardar
- **WHEN** la administradora tiene cambios sin guardar y elige otro radar en el selector
- **THEN** la pantalla le pregunta si quiere salir sin guardar, y si dice que no, sigue en el mismo radar con sus cambios

#### Scenario: Descartar
- **WHEN** la administradora pulsa «Descartar»
- **THEN** la pantalla vuelve a mostrar el radar como estaba guardado

### Requirement: Dos administradoras editan el mismo radar
Si un radar cambió en la base después de que una administradora lo abrió, su «Guardar cambios» MUST NOT pisar ese cambio. La pantalla SHALL avisar que otra persona guardó el radar y ofrecer cargar la versión guardada.

#### Scenario: Guardar sobre un cambio ajeno
- **WHEN** dos administradoras abren el mismo radar, la primera agrega la palabra clave «metro» y guarda, y después la segunda cambia la postura y guarda
- **THEN** la segunda ve «Otra persona guardó este radar mientras lo editabas», su postura no se guarda y «metro» sigue en el radar

### Requirement: Archivar y restaurar un radar
Desde «Configurar vista», la administradora SHALL poder archivar un radar en lugar de eliminarlo. Un radar archivado MUST desaparecer del selector y de todas las pantallas de las cuentas de cliente. La administradora lo ve en una lista de radares archivados y lo puede restaurar, con su configuración y sus marcas de calibración intactas. La plataforma MUST NOT ofrecer borrar un radar.

#### Scenario: Archivar un radar
- **WHEN** la administradora archiva el radar de Antioquia
- **THEN** la cuenta del cliente B ya no ve ese radar, y la administradora lo ve en «Radares archivados»

#### Scenario: Restaurar un radar con sus marcas
- **WHEN** la administradora restaura un radar archivado que tenía notas marcadas en «Calibrar criterio»
- **THEN** el radar vuelve al selector con la misma configuración y las mismas marcas

#### Scenario: Archivar el radar activo
- **WHEN** la administradora archiva el radar que tiene activo
- **THEN** Trafiker pasa a otro radar de la agencia, o muestra que no hay radares si no queda ninguno

### Requirement: Responsable de calibrar en cada radar
Cada radar SHALL tener como máximo una responsable de calibrar, elegida entre las administradoras de la agencia. Al crear un radar, la responsable MUST ser quien lo creó. Solo una administradora MUST poder cambiarla, en «Configurar vista», y el cambio se guarda con «Guardar cambios» y queda en el registro de cambios. Una cuenta de cliente MUST NOT ver quién es la responsable.

#### Scenario: Radar nuevo
- **WHEN** Majo crea un radar con el asistente
- **THEN** «Configurar vista» de ese radar muestra a Majo como responsable de calibrar

#### Scenario: Elegir otra responsable
- **WHEN** la administradora elige a Alejandro como responsable de calibrar en «Configurar vista» y pulsa «Guardar cambios»
- **THEN** el radar queda con Alejandro como responsable y el registro de cambios guarda quién lo cambió y cuándo

#### Scenario: Solo administradoras de la agencia
- **WHEN** la administradora abre la lista para elegir la responsable de calibrar
- **THEN** la lista muestra solo las administradoras de la agencia del radar, sin ninguna cuenta de cliente

#### Scenario: El cliente no puede cambiarla
- **WHEN** una cuenta de cliente intenta cambiar la responsable de calibrar de su radar escribiendo directamente a la base de datos
- **THEN** la base rechaza el cambio y la responsable sigue siendo la misma
