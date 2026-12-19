# Spec Delta

## ADDED Requirements

### Requirement: Ventana propia, aparte de Trafiker
El módulo en vivo SHALL correr en su propia ventana, en `http://127.0.0.1:3020`, sin depender de la app web de Trafiker. Encenderlo o apagarlo MUST NOT cambiar nada en el puerto 3000.

#### Scenario: La app web sigue igual
- **WHEN** la usuaria enciende el módulo en vivo mientras Trafiker corre en el puerto 3000
- **THEN** la ventana abre en el puerto 3020, y Trafiker en el 3000 sigue funcionando igual

#### Scenario: Se apaga limpio
- **WHEN** la usuaria cierra el módulo
- **THEN** el puerto 3020 queda libre y no queda ningún proceso del módulo corriendo

### Requirement: Transcripción de una transmisión en vivo
Al pegar el enlace de un vivo de YouTube o TikTok, o al elegir «audio del PC», y pulsar «Iniciar», la ventana SHALL mostrar lo que se dice, frase por frase y con la hora de cada una. Cada frase MUST quedar guardada con el enlace de la transmisión de donde salió.

#### Scenario: Un vivo de YouTube
- **WHEN** la usuaria pega el enlace de un noticiero en vivo de YouTube y pulsa «Iniciar»
- **THEN** en pocos segundos la ventana muestra el título de la transmisión y las frases van apareciendo con su hora

#### Scenario: Una reunión de Meet
- **WHEN** la usuaria elige «audio del PC» con una reunión de Meet abierta y pulsa «Iniciar»
- **THEN** la ventana transcribe lo que suena en el equipo, sin que el módulo entre a la reunión

#### Scenario: Retraso
- **WHEN** alguien dice una frase en la transmisión
- **THEN** la frase aparece en la ventana en menos de 20 segundos

### Requirement: Palabras clave de cada cliente al instante
Cada cliente SHALL tener su lista de palabras clave. Cuando una aparece en lo transcrito, la ventana MUST marcarla al instante, con la frase donde aparece y su hora. La búsqueda MUST ignorar tildes, mayúsculas y singular/plural, y no usa IA.

#### Scenario: Aparece una palabra
- **WHEN** el cliente A vigila «colegio» y en la transmisión alguien dice «los Colegios del distrito»
- **THEN** el contador de «colegio» del cliente A sube en 1, y la frase se ve resaltada con su hora

#### Scenario: Cada cliente ve solo lo suyo
- **WHEN** la usuaria abre la vista del cliente A (`/?vigilancia=1`)
- **THEN** ve solo las palabras y los resúmenes del cliente A, y ninguno del cliente B

### Requirement: Resumen hasta el momento
Cada 3 minutos, la ventana SHALL actualizar el resumen de lo dicho hasta ese momento, con temas y compromisos o tareas. Si hay credenciales de Claude, el resumen MUST hacerse con Claude. Si no las hay o Claude falla, MUST hacerse con el resumen extractivo, sin detener la sesión. Cada resumen MUST decir con qué método se hizo.

#### Scenario: Sin credenciales de Claude
- **WHEN** la usuaria inicia una sesión con resumen por IA y no hay credenciales de Claude
- **THEN** los resúmenes llegan igual cada 3 minutos, marcados como «extractivo-sin-ia (respaldo)», y la transcripción sigue

#### Scenario: Un compromiso dicho en vivo
- **WHEN** alguien dice «nos comprometemos a entregar el informe en marzo»
- **THEN** el siguiente resumen lo lista en «tareas»

### Requirement: Los datos se guardan en tres capas
Cada sesión SHALL guardarse en tres capas:
- 01 crudo: lo que devolvió el servicio de voz a texto, que nunca se cambia ni se borra;
- 02 limpio: la transcripción, una por transmisión, compartida entre clientes;
- 03 final: las coincidencias y los resúmenes de cada cliente, por separado.

Los datos MUST quedarse en el equipo de quien corre el módulo y MUST NOT subir a git.

#### Scenario: La capa cruda no se toca
- **WHEN** algo intenta cambiar o borrar una fila de la capa cruda
- **THEN** la base lo rechaza y la fila queda igual

#### Scenario: Una ventana abierta tarde
- **WHEN** la usuaria abre la ventana cuando la sesión ya terminó
- **THEN** ve toda la transcripción, las coincidencias y los resúmenes, igual a lo que quedó guardado

### Requirement: Detener e informe final
Al pulsar «Detener», o cuando termina la transmisión, el módulo SHALL cerrar la sesión y dejar un informe final en Markdown. El informe lleva el título y el enlace de la fuente, la hora de cada coincidencia y el último resumen.

#### Scenario: Detener a la mitad
- **WHEN** la usuaria pulsa «Detener» a los 5 minutos de una transmisión
- **THEN** la sesión queda «detenida», con lo transcrito hasta ese momento y un informe parcial
