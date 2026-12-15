# Spec Delta

## MODIFIED Requirements

### Requirement: Notas que entraron y notas que quedaron fuera
La pantalla SHALL listar las notas de la semana en dos grupos: las que entraron al radar activo, en el orden del criterio, con su nivel y su «Entró por…», y las que quedaron fuera. Cada nota MUST mostrar su titular, fecha, tema, territorio y el enlace a su fuente. Mientras las notas sean ficticias, MUST verse la marca «Datos de ejemplo». Cuando la plataforma lee de la base de datos, las notas MUST salir de la base común y llegar solo al navegador de una administradora.

#### Scenario: Ver los dos grupos
- **WHEN** la usuaria abre «Calibrar criterio» con el radar de ejemplo
- **THEN** ve el grupo «Entraron» y el grupo «Quedaron fuera», cada uno con su cantidad de notas

#### Scenario: Abrir la fuente de una nota
- **WHEN** la usuaria toca el enlace de una nota en cualquiera de los dos grupos
- **THEN** se abre la fuente en otra pestaña

#### Scenario: Marca de datos de ejemplo
- **WHEN** la usuaria abre «Calibrar criterio»
- **THEN** ve la marca «Datos de ejemplo»

#### Scenario: Las mismas notas con las dos fuentes
- **WHEN** la administradora abre «Calibrar criterio» del radar de Bogotá con los datos de ejemplo, primero desde el código y después cargados en la base
- **THEN** ve las mismas notas en «Entraron» y en «Quedaron fuera», con el mismo nivel y el mismo «Entró por…»

#### Scenario: Un cliente no recibe las notas de la calibración
- **WHEN** una cuenta de cliente entra por la dirección de «Calibrar criterio»
- **THEN** ve el aviso «Esta pantalla es solo para administradores» y su navegador no recibe ninguna nota ni marca de la calibración

### Requirement: Marcar si una nota importa
En cada nota, la responsable de calibrar el radar SHALL poder elegir «Importa», «No importa» o «Saltar», y cambiar su elección después. La marca MUST guardarse solo para el radar activo, una por nota, con quién marcó y cuándo. Cuando la plataforma lee de la base de datos, la marca MUST guardarse en la base, para todo el equipo; con los datos de ejemplo se guarda en el navegador, a nombre de «administración». Una nota saltada o sin marcar MUST NOT contar en las cifras.

#### Scenario: Marcar una nota
- **WHEN** la usuaria toca «No importa» en una nota
- **THEN** la nota queda marcada «No importa» y lo sigue estando al volver a abrir la pantalla

#### Scenario: Las marcas son de un solo radar
- **WHEN** la usuaria marca una nota «Importa» en un radar y luego cambia a otro radar
- **THEN** en el otro radar esa nota aparece sin marcar

#### Scenario: Ver solo las que faltan
- **WHEN** la usuaria activa «Solo sin marcar»
- **THEN** la lista oculta las notas ya marcadas como «Importa» o «No importa»

#### Scenario: La marca se ve desde otro computador
- **WHEN** la responsable marca una nota «Importa» y otra administradora de la agencia abre «Calibrar criterio» del mismo radar en otro computador
- **THEN** la segunda ve esa nota marcada «Importa», con el nombre de la responsable y la fecha de la marca

#### Scenario: Falla el guardado de una marca
- **WHEN** la responsable marca una nota y la base no responde
- **THEN** ve el aviso «No se pudo guardar la marca» y la nota vuelve a como estaba

### Requirement: Las marcas no salen de su radar
Las marcas de un radar SHALL ser información estratégica, como sus palabras clave. Ninguna pantalla de otro radar ni de la vista de usuario MUST mostrarlas, y MUST NOT llegar nunca al navegador de una cuenta de cliente.

#### Scenario: Otro radar no ve las marcas
- **WHEN** la usuaria marcó notas en un radar y abre «Calibrar criterio» en otro
- **THEN** no ve ninguna marca ni cifra del primer radar

#### Scenario: El cliente no puede leer las marcas
- **WHEN** una cuenta de cliente pide las marcas de su radar escribiendo directamente a la base de datos
- **THEN** no recibe ninguna marca

## ADDED Requirements

### Requirement: Solo la responsable calibra
En cada radar, solo su responsable de calibrar SHALL poder marcar notas, aplicar una sugerencia y deshacerla. Las demás administradoras de la agencia MUST ver las mismas marcas, cifras y sugerencias, sin los botones para marcar ni «Aplicar», y con el aviso de quién es la responsable. La base de datos MUST rechazar una marca de cualquier otra cuenta.

#### Scenario: Otra administradora solo mira
- **WHEN** Alejandro abre «Calibrar criterio» del radar de Bogotá, cuya responsable es Majo
- **THEN** ve las marcas y las cifras de ese radar, el aviso «Calibra este radar: Majo» y ningún botón para marcar ni «Aplicar»

#### Scenario: La base rechaza una marca ajena
- **WHEN** una administradora que no es la responsable intenta guardar una marca escribiendo directamente a la base de datos
- **THEN** la base rechaza la marca y las marcas del radar quedan igual

#### Scenario: Radar sin responsable
- **WHEN** la responsable de un radar deja de ser administradora de la agencia y nadie eligió otra
- **THEN** «Calibrar criterio» muestra las marcas y el aviso «Este radar no tiene responsable de calibrar. Elígela en Configurar vista.», y nadie puede marcar

### Requirement: Las marcas se quedan con el radar
Las marcas SHALL pertenecer al radar, no a la persona que las puso. Cuando cambia la responsable, la nueva MUST ver todas las marcas anteriores, cada una con quién la puso y cuándo, y MUST poder cambiar cualquiera de ellas.

#### Scenario: Cambia la responsable
- **WHEN** la responsable del radar de Bogotá marcó 12 notas y una administradora elige a Alejandro como nuevo responsable
- **THEN** Alejandro abre «Calibrar criterio» y ve las 12 marcas, con el nombre de quien las puso, y las mismas cifras

#### Scenario: La nueva responsable cambia una marca heredada
- **WHEN** Alejandro, ya responsable, cambia a «No importa» una nota que Majo había marcado «Importa»
- **THEN** la nota queda «No importa», marcada por Alejandro con la fecha de ese cambio
