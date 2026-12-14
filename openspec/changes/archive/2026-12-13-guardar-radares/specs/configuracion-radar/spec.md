# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Eliminar un radar borra sus marcas de calibración
**Reason**: La plataforma ya no borra radares: «Eliminar» se reemplaza por «Archivar», que se puede deshacer y por eso conserva las marcas de calibración (ver «Archivar y restaurar un radar»).
**Migration**: Para quitar un radar de la vista, archivarlo desde «Configurar vista». Sus marcas quedan guardadas y vuelven si se restaura. Borrar un radar de verdad queda para un cambio posterior.
