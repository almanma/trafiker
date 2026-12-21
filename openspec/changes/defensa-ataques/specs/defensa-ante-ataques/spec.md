# Spec Delta

## ADDED Requirements

### Requirement: Frenar intentos de adivinar contraseñas
Cuando se acumulan intentos fallidos de entrada desde un mismo origen, el sistema SHALL frenar ese origen por un tiempo. El mensaje MUST ser igual exista o no el correo. Los fallos de un desconocido MUST NOT dejar por fuera a la dueña de la cuenta que entra desde otro lugar.

#### Scenario: Muchos intentos seguidos
- **WHEN** desde un mismo origen se falla la contraseña 5 veces en 15 minutos
- **THEN** el siguiente intento muestra «Espera unos minutos y vuelve a intentar»

#### Scenario: La dueña de la cuenta entra
- **WHEN** alguien falla muchas veces con el correo de una administradora y ella entra desde otro lugar con su contraseña correcta
- **THEN** ella entra normalmente

### Requirement: Frenar el abuso de acciones
Una cuenta que repite una acción por encima de su límite SHALL quedar frenada para esa acción por un tiempo, sin afectar a las demás cuentas.

#### Scenario: Recalcular sin parar
- **WHEN** una cuenta supera el límite de recálculos por minuto
- **THEN** sus siguientes recálculos se rechazan por un rato, y las otras administradoras siguen trabajando igual

### Requirement: Registrar lo sospechoso sin guardar datos sensibles
Cada evento sospechoso SHALL quedar registrado con su tipo, gravedad y fecha. El registro MUST NOT contener contraseñas, claves, correos ni direcciones IP en claro, y MUST borrarse a los 30 días.

#### Scenario: Un cliente busca lo ajeno
- **WHEN** una cuenta de cliente intenta varias veces una acción de administradora
- **THEN** cada intento se rechaza y queda un evento de gravedad alta con esa cuenta

### Requirement: Solo la administradora ve los ataques
Los eventos SHALL verse solo en la página «Seguridad» de administración, en modo lectura. Una administradora MUST ver los eventos de su agencia y los que no tienen cuenta asociada, como los intentos de entrada. Una cuenta de cliente MUST NOT ver la página ni recibir ningún evento. Nadie con sesión MUST poder cambiar o borrar eventos.

#### Scenario: La administradora revisa
- **WHEN** una administradora abre «Seguridad»
- **THEN** ve los eventos de los últimos 30 días, con su fecha, tipo, gravedad, cuántas veces pasó y si se frenó

#### Scenario: El cliente intenta entrar
- **WHEN** una cuenta de cliente escribe la dirección de «Seguridad» o consulta los eventos directamente en la base
- **THEN** ve el aviso «solo para administradores», y la base no le entrega ninguna fila

#### Scenario: Nadie borra el rastro
- **WHEN** una cuenta de administradora intenta borrar un evento directamente en la base
- **THEN** la base lo rechaza

### Requirement: Rechazar avisos externos sin firma válida
Todo aviso de un servicio externo SHALL pasar la revisión de su firma antes de leer su contenido. Si la firma falta, no coincide o no se puede revisar, el sistema MUST rechazarlo.

#### Scenario: Aviso falso de WhatsApp
- **WHEN** alguien envía al webhook una baja inventada, sin firma válida
- **THEN** el sistema la rechaza y no cambia ningún destinatario

### Requirement: No abrir enlaces hacia adentro
Antes de que el servidor abra un enlace escrito por una persona, SHALL comprobar que sea `http` o `https` y que apunte a una dirección pública. La comprobación MUST repetirse en cada redirección.

#### Scenario: Medio propio con dirección interna
- **WHEN** alguien agrega un medio propio cuyo enlace lleva a una dirección interna del servidor
- **THEN** el servidor no lo abre y registra el evento

### Requirement: Observar antes de frenar
El módulo SHALL tener los modos `apagado`, `observar` y `frenar`. En `observar` MUST anotar lo que habría frenado sin frenar a nadie. Si el registro falla, las personas MUST poder seguir entrando y trabajando.

#### Scenario: Modo observar
- **WHEN** el modo es `observar` y un origen pasa el límite de intentos
- **THEN** queda anotado «se habría frenado» y la persona no nota nada

#### Scenario: El registro no responde
- **WHEN** la tabla de eventos no responde y una administradora entra con su contraseña correcta
- **THEN** ella entra, y la falla queda en los registros del servidor

### Requirement: Cabeceras de seguridad
Todas las páginas SHALL salir con cabeceras que impidan mostrarlas dentro de otro sitio.

#### Scenario: Trafiker dentro de otra página
- **WHEN** otro sitio intenta mostrar `/login` dentro de un marco
- **THEN** el navegador no lo muestra

### Requirement: Límite de pedidos
Cada tipo de pedido SHALL tener un límite por cuenta o por origen. Al pasarlo, el sistema MUST responder «demasiados pedidos» (429) y decir cuánto esperar. El total de pedidos por minuto MUST compararse con un tope de alerta.

#### Scenario: Una cuenta pasa su límite
- **WHEN** en modo `frenar`, una cuenta pasa el límite de guardados por minuto
- **THEN** recibe «Demasiados pedidos, espera un momento», y lo que estaba editando sigue en su pantalla

#### Scenario: El total se dispara
- **WHEN** el total de pedidos por minuto pasa el tope de alerta
- **THEN** queda un evento de gravedad alta con la cantidad y el tipo de pedido que más creció

### Requirement: Llaves solo en el servidor
Ninguna llave SHALL llegar al navegador ni al repo. Si falta una llave obligatoria, el servidor MUST decir su nombre, nunca su valor.

#### Scenario: Buscar llaves en lo publicado
- **WHEN** se revisan los archivos que descarga el navegador después de compilar
- **THEN** no aparece ninguna llave de Supabase, de IA ni de WhatsApp

#### Scenario: Subir una llave por error
- **WHEN** alguien intenta subir a GitHub un archivo con una llave
- **THEN** la revisión automática falla y dice en qué archivo está, sin mostrar la llave

### Requirement: Validar todo lo que entra
Toda acción SHALL revisar en el servidor el tipo, el largo y el formato de lo que recibe antes de usarlo. Lo que no cumpla MUST rechazarse con un mensaje claro y sin detalles internos.

#### Scenario: Texto enorme
- **WHEN** alguien envía un nombre de cliente de un millón de letras, saltándose la pantalla
- **THEN** el servidor lo rechaza y no llega a la base

#### Scenario: Código dentro de un texto
- **WHEN** alguien escribe código en el nombre de un radar
- **THEN** se muestra como texto y no se ejecuta

#### Scenario: Falla interna
- **WHEN** la base responde con un error inesperado
- **THEN** la persona ve «No se pudo guardar», y el detalle queda solo en los registros del servidor

### Requirement: Tablas cerradas por defecto
Toda tabla de la base SHALL tener sus reglas de acceso encendidas, y sin sesión MUST NOT leerse ninguna. Las tablas abiertas a cualquier sesión MUST estar en una lista aprobada.

#### Scenario: Una tabla nueva sin reglas
- **WHEN** alguien crea una tabla y olvida encender sus reglas de acceso
- **THEN** las pruebas de la base fallan y dicen cuál es

### Requirement: Rutas y acciones cerradas por defecto
Toda ruta y toda acción del servidor SHALL estar clasificada como pública, de usuario o de administradora. Una ruta sin clasificar MUST tratarse como de administradora. Las páginas de depuración MUST NOT existir en producción.

#### Scenario: Ruta nueva sin clasificar
- **WHEN** alguien agrega una página y no la clasifica
- **THEN** una cuenta de cliente no puede abrirla, y la prueba de rutas falla

#### Scenario: Showcase en producción
- **WHEN** alguien abre `/showcase` en la página publicada
- **THEN** recibe «no existe»
