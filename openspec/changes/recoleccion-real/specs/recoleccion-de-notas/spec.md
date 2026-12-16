# Spec Delta

## Purpose

Define cómo Trafiker trae las notas reales de los medios del catálogo común: una sola vez para todos los radares, sin repetirlas, respetando los límites de cada fuente y dejando un registro de cada lectura.

## ADDED Requirements

### Requirement: Recolectar con un comando
El equipo SHALL poder traer las notas reales con un solo comando en su computador, `npm run recolectar`, contra la base local. Una corrida MUST leer todos los medios activos del catálogo común, una sola vez cada uno, sin importar cuántos radares los sigan. Al terminar, MUST mostrar un resumen: medios leídos, notas leídas, notas nuevas, hechos creados, medios con error y costo estimado de la IA.

#### Scenario: Una corrida normal
- **WHEN** Majo corre `npm run recolectar` con la base local prendida
- **THEN** se leen los 12 medios activos del catálogo y al final aparece un resumen con cuántas notas nuevas entraron, cuántos hechos se crearon y cuánto costó la IA

#### Scenario: Un medio que siguen tres radares
- **WHEN** El Tiempo está en los medios de tres radares
- **THEN** la corrida lee El Tiempo una sola vez

#### Scenario: Medio desactivado
- **WHEN** un medio del catálogo está marcado como inactivo
- **THEN** la corrida no lo lee

#### Scenario: Sin la base prendida
- **WHEN** Majo corre `npm run recolectar` con Docker apagado
- **THEN** el comando para enseguida con el aviso de que la base local no responde, sin gastar tokens de IA

### Requirement: Cada fuente se lee según su tipo
Cada medio SHALL leerse según su tipo de fuente: RSS desde su feed, Google News desde su búsqueda y GDELT desde su consulta. Las peticiones a GDELT MUST ir de a una y con al menos 5 segundos entre una y otra. La corrida MUST NOT hacer scraping de páginas ni de X/Twitter, ni leer el texto completo de las notas.

#### Scenario: Dos medios por GDELT
- **WHEN** la corrida lee El Heraldo y El País Cali, que son de GDELT
- **THEN** entre la petición de uno y la del otro pasan al menos 5 segundos

#### Scenario: Nota de Google News
- **WHEN** Google News trae una nota de Semana con el titular «Titular de la nota - Semana»
- **THEN** la nota se guarda con el titular «Titular de la nota», como nota de Semana, con el enlace que lleva a la nota del medio

#### Scenario: Extracto con HTML
- **WHEN** un feed RSS trae el extracto con etiquetas HTML y 1.200 caracteres
- **THEN** se guarda el texto sin etiquetas, recortado a 500 caracteres

### Requirement: Una nota no entra dos veces
Una nota que ya está en la base SHALL reconocerse por su enlace limpio y MUST NOT guardarse de nuevo ni volver a enviarse a la IA, aunque la traigan dos corridas o dos fuentes distintas.

#### Scenario: Dos corridas el mismo día
- **WHEN** Majo corre la recolección a las 7 a. m. y otra vez a las 12 m., y un feed sigue trayendo la misma nota
- **THEN** la nota queda una sola vez y la segunda corrida la cuenta como leída, no como nueva

#### Scenario: El mismo enlace con seguimiento
- **WHEN** una nota llega con `?utm_source=rss` y otra vez sin ese parámetro
- **THEN** la base guarda una sola nota

### Requirement: Registro de lectura por medio
Cada corrida SHALL guardar, por cada medio, cuándo empezó y terminó, cuántas notas leyó, cuántas eran nuevas y, si falló, el error. Un medio que falla MUST NOT detener la lectura de los demás. La pantalla Medios MUST mostrar el estado de lectura a partir de este registro.

#### Scenario: Un feed caído
- **WHEN** el feed de La República no responde
- **THEN** la corrida sigue con los demás medios, el registro de La República queda «con error» con el motivo, y el resumen final lo nombra

#### Scenario: Medios muestra la última lectura real
- **WHEN** termina una corrida a las 7:05 a. m.
- **THEN** en Medios, cada medio leído muestra su última lectura a esa hora y su estado

### Requirement: Las notas reales no se mezclan con las de ejemplo
Las notas y los hechos que trae la recolección SHALL guardarse como reales, separados de los datos de ejemplo. La recolección MUST NOT cambiar ni borrar los hechos de ejemplo.

#### Scenario: Después de la primera corrida
- **WHEN** termina la primera corrida real
- **THEN** los 40 hechos de ejemplo siguen iguales y los radares de ejemplo muestran lo mismo que antes, salvo las líneas editoriales que vuelven a «a validar»
