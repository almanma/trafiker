# Spec Delta

## ADDED Requirements

### Requirement: Estructura fija del brief
Cada brief SHALL tener, en este orden: «En 30 segundos», «Hechos clave», «Qué cambió», «Ojo con esto», «Otros hechos» y el pie. «En 30 segundos» MUST tener como máximo 3 líneas de hasta 140 caracteres, una por cada uno de los primeros hechos clave. «Hechos clave» MUST tener como máximo 6 hechos y 2 por tema, en el orden del criterio del radar. Una sección sin contenido MUST NOT aparecer, salvo «En 30 segundos» y el pie.

#### Scenario: Brief de la mañana
- **WHEN** el cliente abre el brief mañana de su radar, con 5 hechos en la ventana
- **THEN** ve 3 líneas en «En 30 segundos», las fichas de los hechos clave con enlace a cada medio, y un pie con las horas que cubre y los medios leídos

#### Scenario: Día con dos hechos
- **WHEN** solo 2 hechos entran al radar en la ventana
- **THEN** «En 30 segundos» tiene 2 líneas y no se agrega ninguna de relleno

#### Scenario: Día sin hechos
- **WHEN** ningún hecho entra al radar en la ventana
- **THEN** el brief dice «Sin novedades para tu radar» y cuántos medios se leyeron

### Requirement: Cada edición cubre lo que pasó desde la anterior
El brief SHALL cubrir desde el cierre del último brief `listo` del radar, con un máximo de 24 horas, hasta el momento en que se genera. «Qué cambió» SHALL separar los hechos nuevos, los que siguen con notas nuevas y los que ya no tuvieron notas.

#### Scenario: Solo pide la mañana
- **WHEN** un radar que solo pide el brief mañana genera el del martes
- **THEN** ese brief cubre desde el cierre del brief del lunes

#### Scenario: Un hecho que sigue
- **WHEN** un hecho del brief mañana recibe 2 notas nuevas antes del brief tarde
- **THEN** en el brief tarde aparece en «Qué cambió» como un hecho que sigue

### Requirement: Cada hecho se redacta una vez
La ficha de un hecho SHALL redactarse una sola vez y servir para todos los radares donde entra ese hecho. Lo que se envía a la IA MUST NOT incluir datos de ningún radar ni cliente: ni protagonista, ni palabras clave, ni postura, ni relaciones.

#### Scenario: Dos clientes, el mismo hecho
- **WHEN** un hecho entra a los radares de los clientes A y B
- **THEN** los dos briefs muestran la misma ficha, y el registro de IA muestra una sola redacción

### Requirement: Nada sin respaldo en las notas
Cada frase escrita por IA SHALL estar respaldada por notas de ese hecho. Una frase con una cifra, una fecha, un nombre o una cita que no esté en sus notas MUST NOT mostrarse: en su lugar va el titular de un medio, con su nombre. El dato clave MUST llevar el enlace a su fuente.

#### Scenario: Cifra que no está en las notas
- **WHEN** la IA escribe «faltaron cinco concejales» y las notas dicen «cuatro»
- **THEN** esa frase no llega al brief, y la ficha usa el titular de un medio con su nombre

#### Scenario: Un solo medio
- **WHEN** un hecho clave lo reporta un solo medio
- **THEN** la ficha lo dice, con el nombre del medio, y no tiene la parte «Cómo lo cuentan»

### Requirement: El brief informa y no aconseja
El brief MUST NOT incluir recomendaciones, opiniones ni la línea editorial de un medio. MUST NOT mostrar las palabras clave, la postura, el tono buscado ni la relación de los actores del radar.

#### Scenario: Hecho que entró por palabra clave
- **WHEN** un hecho entró por la palabra clave «peajes» y el cliente abre el brief
- **THEN** lee «coincide con una palabra clave del radar», sin la palabra

### Requirement: Una persona aprueba antes de publicar
Todo brief SHALL crearse en `borrador` y solo una administradora de la agencia del radar puede pasarlo a `listo`. El sistema MUST guardar quién lo aprobó y cuándo. La administradora SHALL poder quitar un hecho o corregir una frase antes de aprobar. Un cliente MUST NOT ver un `borrador`.

#### Scenario: Nadie aprueba a tiempo
- **WHEN** son las 5:00 a. m. y el brief mañana sigue en `borrador`
- **THEN** el cliente ve el último brief aprobado con su fecha, y la administradora ve el borrador pendiente

#### Scenario: Se genera otra vez
- **WHEN** el generador corre de nuevo para un brief que ya está `listo`
- **THEN** ese brief no cambia

### Requirement: Compartir por WhatsApp lo hace una persona
En un brief `listo`, la administradora SHALL tener el botón «Compartir por WhatsApp», que abre su propio WhatsApp con el mensaje escrito: radar, edición, fecha, las líneas de «En 30 segundos» y el enlace. El sistema MUST NOT enviar el mensaje por su cuenta ni guardar a quién se envió.

#### Scenario: Compartir el brief de la mañana
- **WHEN** la administradora pulsa «Compartir por WhatsApp» en el brief mañana
- **THEN** se abre su WhatsApp con el mensaje listo, y nada sale hasta que ella elige el contacto y lo envía

#### Scenario: Un borrador no se comparte
- **WHEN** el brief está en `borrador`
- **THEN** el botón no aparece

#### Scenario: El enlace pide sesión
- **WHEN** alguien sin cuenta abre el enlace del mensaje
- **THEN** ve la pantalla de entrada y no el brief

### Requirement: Las fallas se dicen
El pie SHALL nombrar los medios que no se pudieron leer. Si la IA no responde, el brief SHALL armarse con los titulares de los medios y decirlo.

#### Scenario: La IA no responde
- **WHEN** la redacción falla para todos los hechos
- **THEN** el borrador muestra titulares con su medio y su enlace, y dice «Sin redacción de IA en esta edición»
