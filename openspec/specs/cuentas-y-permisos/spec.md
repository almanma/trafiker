# cuentas-y-permisos Specification

## Purpose

Define quién entra a Trafiker y qué ve cada cuenta. La agencia administra los radares, y cada cliente ve solo los suyos, sin recibir nunca la parte privada (palabras clave, postura, relaciones de actores, motivos completos ni marcas de calibración).

## Requirements

### Requirement: Entrar con correo y contraseña
Cuando la plataforma lee de la base de datos, la pantalla `/login` SHALL dejar entrar solo a quien tenga una cuenta creada por la agencia, con su correo y su contraseña. Si el correo o la contraseña no coinciden, MUST mostrar un único mensaje que no diga cuál de los dos falló.

#### Scenario: Entrada correcta
- **WHEN** una persona con cuenta escribe su correo y su contraseña en `/login` y pulsa «Entrar»
- **THEN** entra a la plataforma y ve Hoy con sus radares

#### Scenario: Contraseña equivocada
- **WHEN** alguien escribe un correo que existe con una contraseña equivocada
- **THEN** sigue en `/login` y ve «Correo o contraseña incorrectos», sin saber si el correo existe

### Requirement: Sin sesión no se ve nada
Cuando la plataforma lee de la base de datos, toda pantalla distinta de `/login` SHALL pedir una sesión abierta. Sin sesión, MUST llevar a `/login` sin mostrar ningún dato, ni siquiera por un instante.

#### Scenario: Entrar por dirección sin sesión
- **WHEN** alguien sin sesión abre `/hoy` escribiendo la dirección
- **THEN** llega a `/login` y no ve ni recibe notas, radares ni nombres de clientes

#### Scenario: Salir
- **WHEN** una persona con sesión pulsa «Salir»
- **THEN** vuelve a `/login`, y al pulsar «Atrás» en el navegador no ve de nuevo la pantalla anterior con datos

### Requirement: El rol sale de la cuenta, no de un botón
Cuando la plataforma lee de la base de datos, el modo administrador SHALL existir solo para las cuentas de la agencia con rol de administrador. Una cuenta de cliente MUST ver siempre la vista de usuario, sin el botón para cambiar de modo. El administrador conserva «Ver como usuario».

#### Scenario: El cliente no puede pasar a administrador
- **WHEN** una cuenta de cliente entra a la plataforma
- **THEN** no ve el botón de modo administrador, y nada de lo que cambie en su navegador le da acceso a lo de administración

#### Scenario: El administrador revisa la vista del cliente
- **WHEN** una administradora pulsa «Ver como usuario»
- **THEN** ve la plataforma como la vería el cliente de ese radar y puede volver al modo administrador

### Requirement: Cada cliente ve solo sus radares
Una cuenta de cliente SHALL ver solo los radares de los clientes a los que pertenece. Los radares, notas seleccionadas, briefs e ideas de otros clientes MUST NOT aparecer en pantalla ni llegar a su navegador. Una persona puede pertenecer a varios clientes y ve los radares de todos ellos.

#### Scenario: Dos clientes no se cruzan
- **WHEN** la cuenta del cliente A abre el selector de radares
- **THEN** ve solo los radares del cliente A, y ningún radar del cliente B

#### Scenario: Pedir un radar ajeno
- **WHEN** la cuenta del cliente A intenta abrir un radar del cliente B, por ejemplo cambiando la dirección
- **THEN** no recibe ningún dato de ese radar y ve el mismo aviso que si el radar no existiera

#### Scenario: Asesor de dos clientes
- **WHEN** una persona pertenece a los clientes A y B
- **THEN** su selector muestra los radares de A y de B

### Requirement: La parte privada del radar nunca llega a un cliente
Las palabras clave, el tono y la postura, la relación de cada actor con el protagonista, los motivos completos del «Entró por…» y las marcas de calibración SHALL ser solo para administradores. Para una cuenta de cliente, la base de datos MUST negarlos aunque se pidan directamente, no solo esconderlos en pantalla.

#### Scenario: El cliente pide las palabras clave
- **WHEN** una cuenta de cliente pide a la base de datos las palabras clave de su propio radar, sin pasar por las pantallas
- **THEN** la base no devuelve ninguna

#### Scenario: El administrador sí las ve
- **WHEN** una administradora abre «Configurar vista» de un radar
- **THEN** ve sus palabras clave, su postura y la relación de cada actor

### Requirement: Pantallas de administración cerradas para clientes
Las pantallas de administración y herramientas («Configurar campaña / radar», «Configurar vista», «Calibrar criterio», «Guía de marca» y «Showcase») SHALL abrirse solo con una cuenta de administrador. Para una cuenta de cliente, el servidor MUST negarlas antes de enviar cualquier dato de la pantalla.

#### Scenario: El cliente escribe la dirección de calibrar
- **WHEN** una cuenta de cliente abre `/calibrar` escribiendo la dirección
- **THEN** ve «Esta pantalla es solo para administradores» y no recibe notas, marcas ni cifras de calibración

### Requirement: Nadie se da permisos a sí mismo
Una cuenta MUST NOT poder crear, cambiar ni borrar su propia pertenencia a una agencia o a un cliente, ni su rol. Solo un administrador de la agencia SHALL poder dar o quitar acceso.

#### Scenario: El cliente intenta volverse administrador
- **WHEN** una cuenta de cliente intenta cambiar su rol a administrador escribiendo directamente en la base de datos
- **THEN** la base rechaza el cambio y su rol sigue siendo de cliente

### Requirement: Registro de cambios de configuración
Cada cambio que un administrador haga en la configuración de un radar (datos, vista, palabras clave, postura o relaciones) SHALL quedar registrado con quién lo hizo, cuándo y qué cambió. Solo los administradores MUST poder leer ese registro.

#### Scenario: Se sabe quién quitó una palabra clave
- **WHEN** una administradora quita la palabra clave «metro» de un radar
- **THEN** el registro guarda su cuenta, la fecha y la hora, y que se quitó «metro» de ese radar

#### Scenario: El cliente no ve el registro
- **WHEN** una cuenta de cliente pide el registro de cambios
- **THEN** no recibe ninguna fila
