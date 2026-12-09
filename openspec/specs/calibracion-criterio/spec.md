# calibracion-criterio Specification

## Purpose

Permite comprobar qué tan bien elige notas el criterio de selección de un radar. La administradora marca qué notas importan, ve la precisión y la exhaustividad, y decide qué ajustes aplicar, viendo antes su efecto.

## Requirements

### Requirement: Pantalla «Calibrar criterio» solo para administradores
El sistema SHALL ofrecer la pantalla «Calibrar criterio» en el menú de administración, junto a «Configurar vista», para el radar activo. La vista de usuario MUST NOT mostrarla en el menú, en la paleta ni en los atajos. Si se entra por su dirección en la vista de usuario, MUST mostrar el aviso «Esta pantalla es solo para administradores».

#### Scenario: Entrar desde Configurar vista
- **WHEN** la usuaria, en modo administrador, toca «Calibrar criterio» en la tarjeta «Criterio de selección» de «Configurar vista»
- **THEN** se abre «Calibrar criterio» del radar activo

#### Scenario: La vista de usuario no la alcanza
- **WHEN** la usuaria está en «Ver como usuario» y escribe la dirección de «Calibrar criterio»
- **THEN** ve el aviso «Esta pantalla es solo para administradores» y ninguna nota ni cifra de la calibración

### Requirement: Notas que entraron y notas que quedaron fuera
La pantalla SHALL listar las notas de la semana en dos grupos: las que entraron al radar activo, en el orden del criterio, con su nivel y su «Entró por…», y las que quedaron fuera. Cada nota MUST mostrar su titular, fecha, tema, territorio y el enlace a su fuente. Mientras las notas sean ficticias, MUST verse la marca «Datos de ejemplo».

#### Scenario: Ver los dos grupos
- **WHEN** la usuaria abre «Calibrar criterio» con el radar de ejemplo
- **THEN** ve el grupo «Entraron» y el grupo «Quedaron fuera», cada uno con su cantidad de notas

#### Scenario: Abrir la fuente de una nota
- **WHEN** la usuaria toca el enlace de una nota en cualquiera de los dos grupos
- **THEN** se abre la fuente en otra pestaña

#### Scenario: Marca de datos de ejemplo
- **WHEN** la usuaria abre «Calibrar criterio»
- **THEN** ve la marca «Datos de ejemplo»

### Requirement: Marcar si una nota importa
En cada nota, la usuaria SHALL poder elegir «Importa», «No importa» o «Saltar», y cambiar su elección después. La marca MUST guardarse solo para el radar activo, con quién marcó y cuándo. Mientras no haya usuarios, quien marcó MUST guardarse como «administración». Una nota saltada o sin marcar MUST NOT contar en las cifras.

#### Scenario: Marcar una nota
- **WHEN** la usuaria toca «No importa» en una nota
- **THEN** la nota queda marcada «No importa» y lo sigue estando al volver a abrir la pantalla

#### Scenario: Las marcas son de un solo radar
- **WHEN** la usuaria marca una nota «Importa» en un radar y luego cambia a otro radar
- **THEN** en el otro radar esa nota aparece sin marcar

#### Scenario: Ver solo las que faltan
- **WHEN** la usuaria activa «Solo sin marcar»
- **THEN** la lista oculta las notas ya marcadas como «Importa» o «No importa»

### Requirement: Precisión y exhaustividad
La pantalla SHALL calcular, con las notas marcadas, la precisión (de las marcadas que entraron, cuántas importan) y la exhaustividad (de las marcadas «Importa», cuántas entraron). Cada cifra MUST mostrarse como «X de N» junto a su porcentaje. Si una cifra no tiene notas para calcularse, MUST mostrar «sin dato» en lugar de un número.

#### Scenario: Cifras con marcas
- **WHEN** de las notas que entraron la usuaria marcó 10, de ellas 8 «Importa», y de las que quedaron fuera marcó 2 «Importa»
- **THEN** la precisión dice «8 de 10 (80 %)» y la exhaustividad dice «8 de 10 (80 %)»

#### Scenario: Sin marcas
- **WHEN** la usuaria abre la pantalla sin haber marcado ninguna nota
- **THEN** la precisión y la exhaustividad dicen «sin dato»

#### Scenario: Las cifras siguen al criterio
- **WHEN** la usuaria quita en «Configurar vista» una palabra clave y vuelve a «Calibrar criterio»
- **THEN** las cifras se recalculan con el criterio nuevo y las mismas marcas

### Requirement: Precisión por nivel
La pantalla SHALL mostrar la precisión de cada nivel de incidencia (Directa, Cercana, De agenda, Contexto) por separado, con las mismas reglas de «X de N» y «sin dato».

#### Scenario: Nivel Contexto con poca precisión
- **WHEN** la usuaria marcó 6 notas de nivel Contexto y solo 2 «Importa»
- **THEN** el nivel Contexto muestra «2 de 6 (33 %)»

### Requirement: Aviso de pocas marcas
Si hay menos de 20 notas marcadas en total, la pantalla SHALL avisar junto a las cifras que todavía son débiles. Un nivel con menos de 5 notas marcadas MUST llevar el mismo aviso en su cifra.

#### Scenario: Pocas marcas en total
- **WHEN** la usuaria marcó 8 notas
- **THEN** junto a las cifras aparece un aviso de que hay pocas marcas y la cifra es débil

### Requirement: Notas que se colaron y notas que se perdieron
La pantalla SHALL listar aparte las notas que se colaron (entraron y están marcadas «No importa») y las que se perdieron (quedaron fuera y están marcadas «Importa»). Las que se colaron MUST mostrar su «Entró por…» completo.

#### Scenario: Una nota que se coló
- **WHEN** una nota entró solo por la palabra clave «comercio» y la usuaria la marcó «No importa»
- **THEN** aparece en «Se colaron» con «Entró por: palabra clave «comercio»»

#### Scenario: Una nota que se perdió
- **WHEN** una nota quedó fuera y la usuaria la marcó «Importa»
- **THEN** aparece en «Se perdieron»

### Requirement: Sugerencias de ajuste
La pantalla SHALL sugerir solo ajustes que se deducen de las marcas y de los datos de las notas: quitar una palabra clave, darle una relación a un actor «solo seguimiento», agregar un actor que aparece en notas perdidas. El sistema MUST NOT sugerir palabras clave nuevas ni inventar nombres que no estén en las notas.

#### Scenario: Palabra clave que trae notas que no importan
- **WHEN** quitar la palabra clave «comercio» sacaría del radar 3 notas marcadas «No importa» y ninguna marcada «Importa»
- **THEN** aparece la sugerencia de quitar «comercio», con esas cantidades

#### Scenario: Actor en notas que importan
- **WHEN** un actor «solo seguimiento» aparece en 2 o más notas marcadas «Importa»
- **THEN** aparece la sugerencia de darle una relación, para que esas notas suban a «Cercana»

#### Scenario: Actor que falta
- **WHEN** 2 o más notas marcadas «Importa» quedaron fuera y nombran al mismo actor que no está en el radar
- **THEN** aparece la sugerencia de agregar ese actor como «solo seguimiento»

### Requirement: Avisos que no se aplican
La pantalla SHALL avisar, sin ofrecer «Aplicar», cuando una nota perdida es de un tema del radar pero de otro territorio, y cuando un nivel con al menos 5 notas marcadas tiene una precisión menor a 50 %.

#### Scenario: Nota perdida de otro territorio
- **WHEN** una nota marcada «Importa» es de Movilidad, un tema del radar, pero de Antioquia, y el radar es de Bogotá
- **THEN** aparece un aviso para revisar el territorio del radar, sin botón «Aplicar»

### Requirement: Probar un ajuste antes de aplicarlo
Cada sugerencia SHALL mostrar cómo quedarían la precisión y la exhaustividad con el ajuste, calculadas con las mismas marcas, y qué notas entrarían o saldrían del radar. Ver el efecto MUST NOT cambiar el radar.

#### Scenario: Ver el efecto
- **WHEN** la usuaria toca «Probar» en la sugerencia de quitar «comercio»
- **THEN** ve las cifras de antes y de después y la lista de notas que saldrían, y el radar sigue con «comercio»

### Requirement: Aplicar y deshacer
Un ajuste SHALL cambiar el radar solo cuando la usuaria toca «Aplicar». Justo después, la pantalla MUST ofrecer «Deshacer», que deja el radar como estaba. Las marcas MUST conservarse al aplicar o deshacer.

#### Scenario: Aplicar una sugerencia
- **WHEN** la usuaria toca «Aplicar» en la sugerencia de quitar «comercio»
- **THEN** el radar deja de tener la palabra clave «comercio» y las cifras se recalculan

#### Scenario: Deshacer
- **WHEN** la usuaria toca «Deshacer» justo después de aplicar
- **THEN** el radar vuelve a tener «comercio» y las cifras vuelven a las de antes

### Requirement: Las marcas no salen de su radar
Las marcas de un radar SHALL ser información estratégica, como sus palabras clave. Ninguna pantalla de otro radar ni de la vista de usuario MUST mostrarlas.

#### Scenario: Otro radar no ve las marcas
- **WHEN** la usuaria marcó notas en un radar y abre «Calibrar criterio» en otro
- **THEN** no ve ninguna marca ni cifra del primer radar
