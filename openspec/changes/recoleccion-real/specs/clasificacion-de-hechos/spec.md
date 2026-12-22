# Spec Delta

## Purpose

Define cómo las notas reales se agrupan en hechos y se clasifican con IA (tema, territorio, actores, tono y datos clave), con reglas de veracidad, un tope diario y un registro del costo, una sola vez para todos los radares.

## ADDED Requirements

### Requirement: Agrupar las notas nuevas en hechos
Cada nota nueva SHALL quedar en un hecho: en uno de los últimos 2 días que cuente el mismo suceso, o en un hecho nuevo. Una nota MUST estar en un solo hecho. La fecha del hecho es la fecha de Colombia de su primera nota.

#### Scenario: Tres medios, un suceso
- **WHEN** El Tiempo, Caracol y Semana publican la misma mañana sobre el aplazamiento del cupo de endeudamiento
- **THEN** queda un solo hecho con las tres notas, y en la Matriz se ve quién lo cubrió

#### Scenario: El suceso sigue al día siguiente
- **WHEN** al día siguiente El Espectador publica una nota nueva sobre ese mismo aplazamiento
- **THEN** la nota se suma al hecho de ayer, en lugar de crear otro

### Requirement: Tema y territorio solo de los catálogos
El tema de cada hecho SHALL ser uno del catálogo de temas, y su territorio, uno del catálogo de territorios. Si la IA propone algo fuera del catálogo, o no está segura, el campo MUST quedar vacío en lugar de adivinar.

#### Scenario: Tema fuera del catálogo
- **WHEN** la IA propone el tema «Movilidad urbana sostenible», que no está en el catálogo
- **THEN** el hecho queda con el tema vacío

#### Scenario: Territorio dudoso
- **WHEN** las notas de un hecho no dicen en qué parte del país ocurre y la IA no está segura
- **THEN** el hecho queda sin territorio

### Requirement: Actores y datos clave escritos en las notas
La clasificación SHALL usar solo el titular y el extracto que publicó cada medio. Un actor MUST aparecer escrito en alguna nota del hecho, y un dato clave MUST aparecer tal cual en una de ellas; si no, se descarta. Cada dato clave se guarda con el nombre del medio y el enlace de esa nota.

#### Scenario: Actor que no aparece en el texto
- **WHEN** la IA nombra a un ministro que no aparece en el titular ni en el extracto de ninguna nota del hecho
- **THEN** ese actor no se guarda

#### Scenario: Dato clave con su fuente
- **WHEN** el extracto de El Tiempo dice «el cupo solicitado es de 2,3 billones de pesos» y la IA lo marca como dato clave
- **THEN** el dato se guarda con «El Tiempo» como fuente y el enlace de esa nota, y la ficha de la noticia lo muestra con ese enlace

#### Scenario: Dato que no está en las notas
- **WHEN** la IA propone un dato con una cifra que no está escrita en ninguna nota del hecho
- **THEN** el dato no se guarda

### Requirement: Resumen y tono sin texto de la IA
El resumen de cada hecho SHALL ser el extracto de una de sus notas, nunca un texto escrito por la IA. Cada nota MUST llevar su tono frente al hecho (a favor, neutral o en contra), o ninguno si no es claro.

#### Scenario: Resumen de un hecho nuevo
- **WHEN** se crea un hecho con notas de El Tiempo y Caracol
- **THEN** su resumen es el extracto de una de esas notas, igual a como lo publicó el medio, recortado

#### Scenario: Tono poco claro
- **WHEN** una nota solo cuenta el hecho sin tomar partido, o la IA no puede decidir
- **THEN** la nota queda con tono neutral o sin tono, nunca con uno inventado

### Requirement: Nada de los radares en lo que se envía a la IA
Lo que se envía a la IA SHALL ser solo las notas (medio, titular, extracto, enlace), los hechos recientes y los catálogos comunes de temas y territorios. MUST NOT incluir palabras clave, postura, protagonistas, relaciones de actores ni nada privado de un radar o de un cliente.

#### Scenario: Un radar con palabras clave
- **WHEN** un radar tiene la palabra clave «metro» y corre la recolección
- **THEN** la palabra «metro» no aparece en ninguna petición a la IA, salvo que esté escrita en el titular o el extracto de una nota

### Requirement: Tope diario de hechos nuevos
La clasificación SHALL crear como máximo 200 hechos nuevos por día de Colombia, sumando todas las corridas del día. Al llegar al tope, MUST detenerse y decirlo en el resumen. Las notas que no se alcanzaron a clasificar MUST quedar guardadas para la siguiente corrida.

#### Scenario: Se llega al tope
- **WHEN** en una corrida se llega a 200 hechos nuevos del día y quedan 35 notas por clasificar
- **THEN** la corrida para, el resumen dice «Tope diario alcanzado: 35 notas quedan para la próxima corrida» y esas notas siguen guardadas

#### Scenario: Notas pendientes en la corrida siguiente
- **WHEN** la corrida siguiente empieza y hay notas guardadas sin hecho
- **THEN** las clasifica junto con las nuevas, si aún no se llegó al tope del día

### Requirement: Registro del costo de cada corrida
Cada corrida SHALL guardar el modelo de IA usado, los tokens de entrada y de salida, el costo estimado en dólares y cuántos hechos creó o actualizó. Solo una administradora MUST poder leer ese registro.

#### Scenario: Revisar el gasto de la semana
- **WHEN** Majo revisa el registro después de una semana de corridas
- **THEN** ve, por corrida, el modelo, los tokens y el costo estimado

#### Scenario: El cliente no ve el costo
- **WHEN** una cuenta de cliente intenta leer el registro de corridas en la base
- **THEN** la base no le devuelve nada

### Requirement: Fallos de la IA sin perder notas
Si la IA no responde, rechaza una petición o devuelve algo que no se puede leer, la corrida SHALL dejar esas notas guardadas sin hecho, registrar el error y seguir con lo demás. MUST NOT crear hechos a medias.

#### Scenario: La IA no responde
- **WHEN** la conexión con la IA falla en medio de la corrida
- **THEN** las notas ya leídas quedan guardadas sin hecho, el resumen dice cuántas quedaron pendientes, y la corrida siguiente las clasifica

#### Scenario: Sin credenciales
- **WHEN** Majo corre la recolección sin haber conectado la IA
- **THEN** las notas se recolectan y se guardan, y el resumen dice que no se clasificaron porque falta conectar la IA, con el paso para hacerlo
