# Design

## Context

- **Hoy ya lee de la base**, con un patrón que funciona:
  - `app/(app)/hoy/page.tsx` es un componente del servidor: pide los datos a `repositorio().hoy({ radarId, rol })` y se los pasa a `VistaHoy`.
  - Con mocks, el repositorio devuelve todas las notas y `entradas: null`, y la pantalla aplica el criterio con el radar del navegador.
  - Con la base, devuelve solo lo que entró al radar (`radar_story_matches`). A un cliente, además, no le llega lo apagado (`leerVisibles`).
- **Las demás páginas no piden nada al servidor.** `matriz/page.tsx`, `tendencias/page.tsx`, `verificacion/page.tsx` y `fuentes/page.tsx` solo dibujan su `Vista…`, y esa vista importa los mocks directamente.
- **Los componentes buscan los medios en los mocks.** `medioPorId` aparece en `ChipFuente`, `Expediente`, `Incidencia`, `Noticias`, `DetalleNoticia` y `BarraDeSesgo`. Con la base funciona solo porque los medios del seed tienen los mismos códigos que los mocks.
- **El panel de la noticia también sale de los mocks:** `Shell.tsx` abre `noticiaPorId[noticiaAbierta]`, y `TarjetaNoticia` busca el sello de verificación en `@/mocks/verificaciones`.
- **La página de una noticia se arma por adelantado:** `noticia/[id]/page.tsx` usa `generateStaticParams` con los mocks.
- **Lo apagado se esconde en el navegador.** `Shell.tsx` muestra «Esta sección no está habilitada para este radar» en lugar del contenido, pero hoy no hay datos que proteger porque vienen en el código.
- **La base ya tiene todo:**
  - 40 hechos de 14 días, con sus notas, actores, línea de tiempo, datos clave y tres miradas;
  - 6 verificaciones;
  - 864 puntos de tendencias (`medios` y `google_trends`, por hora y por día);
  - 12 medios con su estado.

  Las reglas de lectura también existen:
  - `can_see_story`: una administradora ve todos los hechos; un cliente, solo los que entraron a sus radares;
  - `media` y `trend_points` los lee cualquier cuenta.

## Goals / Non-Goals

**Goals:**
- Que cada pantalla lea de una sola fuente, la del repositorio, con las dos opciones de `DATA_SOURCE`.
- Que Matriz, Verificación, Mapa de actores, la paleta y la ficha muestren las notas del radar activo.
- Que a un cliente no le llegue nada apagado ni ajeno, decidido en el servidor.
- Que con los datos de ejemplo cargados, las dos fuentes se vean igual.

**Non-Goals:**
- Escribir en la base (Calibrar, Ideas, agregar medios, línea editorial): es el cambio siguiente.
- Cambiar cómo se ven las pantallas.
- Paginar o limitar por fechas para muchos datos: hoy son 40 hechos. Ver «Riesgos».

## Decisions

### D1. Cada página pide sus datos en el servidor, como Hoy

Cada `page.tsx` (Matriz, Tendencias, Verificación, Medios y la ficha) pasa a ser un componente del servidor que:
1. lee la cuenta y el radar activo (cookie `trafiker-radar`), como Hoy;
2. revisa si la sección está prendida para esa cuenta (D3);
3. pide al repositorio solo lo que la pantalla necesita;
4. se lo pasa a su `Vista…` como propiedades.

El repositorio (`datos/tipos.ts`) suma un método por pantalla: `matriz`, `tendencias`, `verificaciones`, `medios` y `noticia`. Todos reciben `{ radarId, rol }`, igual que `hoy`.

*Alternativa descartada:* un único «paquete del día» en el layout, con todo para todas las pantallas. Mandaría a cada página datos que no usa, y la privacidad por sección sería más difícil de revisar.

### D2. Las notas del radar: el mismo contrato que Hoy

- **Con la base:** el repositorio devuelve solo los hechos que entraron al radar (por `radar_story_matches`), con sus `entradas` (nivel y «Entró por…»). A un cliente le llega el texto de cliente, nunca los motivos completos, igual que en Hoy.
- **Con mocks:** devuelve todas las notas con `entradas: null`, y la pantalla aplica `seleccionar(notas, radarActivo)` en el navegador, porque los radares de mocks viven en `localStorage` y el servidor no los conoce.
- **Una sola función** en el navegador decide qué notas mostrar: si hay `entradas`, las usa; si no, aplica el criterio. Matriz, Verificación, la paleta, el Mapa de actores y Semana la comparten, para que ninguna se salte el filtro.

Como Hoy ya hace esto, la lectura de los hechos (`hoy` en `datos/supabase.ts`) se separa en una función común que reciben un rango de fechas: Hoy y la Matriz piden el día del brief, Semana los 14 días.

### D3. Lo apagado se decide en el servidor

Antes de pedir datos, la página revisa con `leerVisibles` (que ya existe para Hoy):
- **Sección apagada** (por ejemplo `/verificacion`) y cuenta de cliente: la página no pide nada y muestra el aviso de siempre.
- **Función apagada** (por ejemplo `tendencias:trends`): el repositorio no incluye esos datos.

Con una cuenta de administradora se pide todo, porque el modo administrador ve todo y marca lo oculto. El modo «usuario» de la administradora (el interruptor del navegador) sigue escondiendo en pantalla, como hoy; lo que importa para la privacidad es la cuenta.

### D4. Los medios salen del repositorio, para todos los componentes

- `layout.tsx` ya pide `repo.medios()` para el asistente. Pasa a pedirlo para **toda cuenta con sesión** (y con mocks, los de siempre), y `ProveedorApp` los ofrece con `useMedios()`: una lista y un buscador por código.
- Los componentes cambian `medioPorId[id]` por el buscador de `useMedios()`. Si un código no está, muestran el código tal cual y la línea «a validar», nunca un espacio vacío.
- Lo que viaja a todas las cuentas es la identidad del medio: código, nombre, inicial, línea y región. El **estado** (última lectura, errores, notas de hoy) solo lo pide la página de Medios, y el bloque «Medios» de Hoy, como ya hace.

### D5. La ficha de una noticia

- **Página `/noticia/[id]`:** con la base se arma en cada pedido con `repo.noticia({ id, radarId, rol })`. Si la cuenta no puede ver el hecho (`can_see_story`) o no entró al radar activo de un cliente, responde «no existe» (`notFound()`). `generateStaticParams` queda solo para mocks.
- **Panel lateral (desde las tarjetas):** hoy busca la noticia en los mocks. Con la base, lo abre una acción del servidor `leerNoticia(id)` con la sesión de la persona; mientras llega, el panel muestra su esqueleto. Con mocks sigue igual.
- **El sello de verificación** de cada tarjeta sale de las verificaciones que trae la pantalla, no de los mocks.

### D6. La paleta busca en las notas del radar

La paleta está en `Shell`, en todas las pantallas. El layout le pasa un **índice liviano** de las notas del día del radar activo: código, titular y tema, nada más. Con la base, el índice sale de las notas que entraron al radar; con mocks, de aplicar el criterio en el navegador (D2). Al elegir una, se abre el panel de D5.

### D7. Tendencias

- **«Señal de medios» y «Google Trends»:** series de `trend_points` (fuente `medios` o `google_trends`), de la base común. No dependen del radar, como pide la spec de tendencias agregadas. Se reutiliza `leerTemas`, que ya arma las series de 24 horas, 7 y 30 días.
- **«Semana»:** los hechos de los 14 días que entraron al radar, con su nivel y su «Entró por…» (D2). La tabla y las 5 notas de mayor incidencia se calculan igual que hoy en `PanelSemana`, pero sobre esas entradas.
- **«Mapa de actores»:** los actores de los hechos que entraron al radar (`story_actors`).
- Cada función apagada no viaja (D3).

### D8. Cómo se comprueba que las dos fuentes se ven igual

`probar:hoy` guarda en JSON lo que ve Hoy con cada fuente y los compara. Se suma un script hermano, `probar:pantallas`, que hace lo mismo con:
- **Matriz:** hechos y medios de cada fila;
- **Verificación:** datos y veredictos;
- **Tendencias:** temas y cifras de cada pestaña;
- **Medios:** la lista.

Lo hace con la administradora y con el cliente A, a 1280 y 360 px. Con supabase también revisa que no viajen datos de lo apagado.

## Risks / Trade-offs

- **[Con mocks, Matriz y Verificación muestran menos notas que hoy]** → Es la decisión confirmada: el radar es el filtro. Se anota en el PR para Alejandro.
- **[Más pedidos a la base por página]** → Cada pantalla pide solo lo suyo. Con 40 hechos es instantáneo. Cuando llegue la recolección real, Semana y Matriz pueden necesitar un límite de fechas; queda anotado.
- **[El panel de la noticia tarda un instante con la base]** → Muestra su esqueleto; la página completa no cambia.
- **[Romper una pantalla con mocks al tocar componentes compartidos]** → `probar:pantallas` compara las dos fuentes, y `probar:escenarios` sigue corriendo con las dos.
- **[Un medio de la base sin línea editorial validada]** → Se muestra «a validar», como pide la spec; nunca se asigna una.

## Migration Plan

1. Sin migraciones de base previstas: las tablas y las reglas de lectura existen. Si falta una regla, va con su prueba pgTAP.
2. Con mocks, las pantallas siguen leyendo los mismos datos, ahora por el repositorio, más el filtro por radar.
3. **Remoto:** nada se sube en este cambio.
4. **Cómo volver atrás:** revertir el PR; no hay datos que convertir.

## Notas de implementación

### Grupo 1

- **Los artículos de cada nota salen en un orden fijo: primero el que se publicó antes**, y si empatan, por medio y por enlace (`ordenarArticulos` en `dominio/hoy.ts`). La base no guarda un orden para los artículos y los devolvía distinto en cada lectura: la tarjeta y la ficha cambiaban el orden de los medios al recargar. Ya pasaba en `main`. Con la base se ordena por `publicado_at`. Con mocks, que solo traen la hora, una hora desde las 12:00 en las notas de Hoy cuenta como del día anterior, la misma regla con la que `generar-seed` fecha los artículos. Así las dos fuentes dan el mismo orden. Con mocks, el orden de los medios en las tarjetas cambia un poco respecto del que estaba escrito a mano.
- **Las series de Tendencias se leen en el orden del catálogo de temas**, por la misma razón: con horas empatadas, la base las devolvía en otro orden en cada lectura.
- **«Actores y términos en ascenso» con la base: todavía sin dato** (`enAscenso: null`). En los mocks las cifras están escritas a mano, y la base no tiene con qué calcularlas sin inventar. La pantalla dirá «sin dato» (grupo 3). Calcularlas queda para cuando haya recolección real.
- **Con «Mismo hecho, tres miradas» apagada para un cliente, no viajan las miradas escritas** (con sus palabras resaltadas). «Matriz» apagada no recorta nada (corregido en el grupo 3): cada nota con su medio, tono e intensidad ya la ve la cuenta en la ficha de Hoy, y recortarlas cambiaba las cifras de las miradas frente a «Ver como usuario».
- **La ficha de una nota sigue al radar activo también para la administradora**: si la nota no entró a ese radar, responde «no existe», como pide la spec («la ficha muestra solo las notas que entraron al radar activo»).
- **`medios()` devuelve el tipo `MedioIdentidad`** (código, nombre, inicial, tipo, región, alcance y línea). El estado (última lectura, errores, notas de hoy) solo sale de `estadoMedios()`, y a un cliente solo si su radar tiene «Medios» prendida.
- **Las pruebas de la base (`datos/pantallas.integracion.test.ts`) prenden y apagan secciones del radar A** con la llave de servicio, y al terminar dejan la vista y la auditoría como estaban.

### Grupo 2

- **Los medios llegan a toda cuenta desde el layout, también con mocks** (`useMedios()` en `Estado.tsx`: la lista y `medio(id)`). Ningún archivo de `components/` importa los medios de los mocks. Las ayudas que no son datos (líneas, nombres de línea, agrupar por línea, el medio desconocido) pasan a `dominio/medios.ts`. `contarPorLinea` y `medioPrincipal` reciben el buscador.
- **Una sola función decide qué notas mostrar:** `notasDelRadar` en `dominio/seleccion.ts`. Hoy ya la usa; la usarán Matriz, Verificación, el Mapa de actores y Semana (grupo 3).
- **El panel de la noticia, con la base, la pide con `leerNoticia(id, radarId)`.** El radar es el activo del navegador; la base igual revisa que la cuenta lo pueda ver y que la nota haya entrado a él. Mientras llega, el panel muestra su esqueleto; si no existe, lo dice dentro del panel.
- **La tarjeta ya no saca su sello de verificación de los mocks:** sin `veredicto`, no lleva sello. Hoy se lo pasa como antes; la Guía se lo pasa con sus datos de ejemplo.
- **Cambio respecto de D6: con la base, la paleta pide su índice al abrirse** (`leerIndice(radarId)`), no lo recibe del layout. Con el índice en el layout, toda página llevaba los titulares del día, también la respuesta 403 de `/calibrar` a un cliente, y `probar:acceso` exige que esa respuesta no traiga notas. Así, además, cada página pesa menos. El índice es lo mismo que la cuenta ve en Hoy: a un cliente no le llegan las notas de un bloque apagado. Con mocks, el layout pasa las notas y el navegador aplica el criterio, como antes.

### Grupo 3

- **Cada página resuelve primero el radar y después lee** (`pedidoDePantalla` en `datos/pedido.ts`, con `radarVigente`): el de la cookie si la cuenta lo puede ver; si no, el primero. Hoy reintentaba con el primer radar cuando no había datos, pero en estas pantallas «sin datos» también es «sección apagada», y reintentar le habría mostrado a un cliente con dos radares los datos del otro.
- **Si el servidor no entrega datos**, la página muestra `SinDatosDePantalla`: «Todavía no tienes un radar» o «Esta sección no está habilitada para este radar». Con la sección apagada, `Shell` ya pone su aviso; esto cubre el caso en que el navegador todavía cree que está prendida.
- **La marca «Datos de ejemplo»** de Matriz, Verificación, Tendencias y Semana sale de `esEjemplo`, como en Hoy. En Medios queda fija: el estado de lectura del seed también es de ejemplo.
- **«Notas leídas hoy» en Medios, con la base, cuenta las notas publicadas hoy de verdad** (`media_health`); con el seed, de noviembre, da 0. Con mocks son cifras de ejemplo. No se compara entre fuentes.
- **Las dos fuentes dan lo mismo en Tendencias y Medios:** el cambio de cada tema se calcula de su serie en las dos (`resumirSerie`, ahora en `dominio/temas.ts`; en los mocks estaba escrito a mano: Movilidad pasa de +64 % a +68 %, que es lo que dice su serie), y los medios se ordenan por nombre en las dos (`ordenarMedios`).
- **«Actores en ascenso» con la base dice «Sin dato todavía».**
- **El código del expediente**, con la base, son las primeras 8 letras de su UUID: las afirmaciones no tienen un código legible.
- **`/noticia/[id]` siempre declara los códigos de ejemplo en `generateStaticParams`.** Con Cache Components, Next no acepta una lista vacía (la usa para validar la página al compilar). Con la base, la página lee la sesión y se arma en cada pedido; una nota ajena responde «Esta página no está en el radar.» sin traer ningún dato de ella.

### Grupo 4

- **`probar:pantallas`** guarda lo que ven Matriz (filas y tres miradas), Verificación, Tendencias (pestañas, ranking y Semana) y la lista de Medios, como administradora y como usuario (con la base, el cliente A), a 1280 y 360 px, y compara las dos fuentes: las 16 capturas coinciden. Con la base revisa además que lo apagado no viaje: Matriz, Verificación y Medios del cliente A, y «Google Trends» apagada un momento (la pestaña desaparece y la respuesta trae `trends: []`). Al terminar deja la fila como estaba (`visible::int`, para no confundir `true` con `t`) y borra lo que su cambio dejó en la auditoría. Las capturas (`capturas/pantallas-*.json`) quedan fuera de git, como las de Hoy.
- **`probar:escenarios` suma, con la base:** la Matriz trae justo los hechos del radar activo, en Bogotá y al cambiar a Antioquia; «Ver como usuario» muestra la misma Matriz que el cliente A (con `/matriz` prendida un momento y vuelta a apagar); el cliente B abre la dirección de una nota de Bogotá y ve el aviso sin recibir ningún dato de ella; y Semana cuenta las notas nuevas después de guardar una palabra clave (4 → 8) y vuelve a 4 al quitarla. Con mocks: la Matriz del radar de Bogotá no trae hechos de Cali. Lo apagado que no viaja lo revisa `probar:pantallas`.
- **Las comparaciones de titulares ordenan en JavaScript**, no en SQL: la base ordena sin distinguir mayúsculas y daba otro orden.
