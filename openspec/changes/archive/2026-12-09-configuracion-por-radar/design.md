# Design

## Context

Hoy el prototipo guarda dos cosas por separado en el navegador (`localStorage`, un pequeño almacén de cada navegador; nada se envía):

- `trafiker-radares-v1`: la lista de radares, con nombre, territorio, temas, actores y briefs.
- `trafiker-vista-v1`: el modo (administrador o usuario) y **una sola** configuración de vista para todos los radares, con pestañas, bloques de Hoy y nombre de cliente.

Quién puede ver qué se decide en la función `puedeVer` de `Estado.tsx`. La usan el menú y Hoy, pero **no** la paleta (`Paleta.tsx`), los atajos (`Shell.tsx`) ni las direcciones escritas a mano. Además, el asistente arma en memoria las palabras clave, el tono, la postura y los medios, pero no los pasa a `guardarRadar`.

## Goals / Non-Goals

**Goals:**
- Una sola fuente de verdad para decidir qué se ve, usada en todos los lugares desde donde se puede navegar.
- Pasar los radares existentes al formato nuevo sin perder nada y con vuelta atrás posible.

**Non-Goals:**
- Seguridad real. En este prototipo, apagar una sección **oculta** la sección, pero no la **protege**: cualquiera con acceso al navegador puede pasar a modo administrador. La protección real llega con usuarios y permisos en el servidor (cambio 5).

## Decisions

### 1. La vista vive dentro de cada radar

El tipo `Radar` suma un campo `vista`, con secciones, funciones, orden e identidad, y deja de existir la `vistaUsuario` global.

- **Por qué:** si se borra un radar, su vista se va con él. Además, cuando exista la base de datos, un radar será una fila con todo lo suyo adentro.
- **Alternativa descartada:** guardar un mapa aparte del tipo «id de radar → vista». Obliga a mantener dos cosas sincronizadas y deja vistas huérfanas al borrar radares.
- El **modo** (administrador o usuario) sigue aparte en `trafiker-vista-v1`, porque es de quien usa el navegador y no del radar.

### 2. Un catálogo único de secciones y funciones

Un solo archivo declara cada sección y sus funciones, con su sección «madre», por ejemplo «Google Trends» → Tendencias. Una sola función, `puedeUsar(id)`, responde si algo se ve en el radar activo, aplicando las reglas de la spec:

- el administrador ve todo;
- una sección apagada apaga sus funciones;
- una sección sin funciones encendidas no se ve.

El menú, la barra del celular, la paleta, los atajos, la ayuda de atajos, los enlaces de Hoy, las pestañas internas, el botón «Convertir en idea» y el aviso por dirección usan esa misma función.

- **Por qué:** el hueco de la paleta y los atajos existe justamente porque cada lugar decidía por su cuenta.
- **Alternativa descartada:** agregar un `if` en cada pantalla. Es lo que hay hoy y es lo que falla.

### 3. El aviso por dirección se pone en el marco común

El marco que envuelve todas las pantallas de la app (`(app)/template.tsx` o `Shell.tsx`) mira la dirección actual. Si la sección está apagada para el usuario, muestra el aviso en lugar de la pantalla.

- **Por qué:** se resuelve en un solo lugar y vale para cualquier sección nueva que se agregue después.

### 4. Pasar los radares al formato nuevo con una clave nueva

Los radares se guardan en una clave nueva, `trafiker-radares-v2`.

- **La primera vez**, si `v2` no existe, se lee `v1` y se convierte:
  - cada radar recibe la vista que estaba en `trafiker-vista-v1`, si el administrador la había configurado, o la vista de partida si no;
  - los campos nuevos (palabras clave, tono, postura y medios) quedan vacíos, y la pantalla los muestra como «sin dato».
- **`v1` no se borra**, y así volver a la versión anterior es posible: la versión vieja sigue leyendo `v1`. Lo que se cree en la versión nueva no aparece en la vieja. Es aceptable en un prototipo.
- **Alternativa descartada:** reescribir `v1` en el formato nuevo. Si hay que volver atrás, la versión vieja no entendería los datos.

### 5. Los medios se guardan como lecturas con canal

Se guardan tal como los arma el asistente:

- **lecturas** con el formato `medio:canal`, por ejemplo `noticias-uno:youtube`;
- **medios propios**, con nombre, enlace, canal y alcance.

Por qué: así coinciden con lo que el recolector necesitará después. Cada lectura es una fuente aparte.

### 6. El logo se guarda dentro del radar, con un límite de tamaño

- **Cómo:** el logo se guarda como imagen incrustada en texto (un «data URL»).
- **Límites:**
  - como máximo 150 KB;
  - solo PNG, JPG o WebP.
- **Por qué:**
  - el almacén del navegador tiene unos 5 MB para todo, y varios logos sin límite lo llenarían;
  - SVG queda fuera porque puede traer código adentro;
  - no hace falta subir el archivo a ningún servidor.
- Si el navegador se queda sin espacio, el sistema avisa y no guarda, en lugar de fallar sin decir nada.

### 7. Orden con botones «subir» y «bajar»

El orden se cambia con botones de subir y bajar en cada fila, en lugar de arrastrar con el ratón.

- **Por qué:** funciona con teclado y en el celular, y no exige instalar nada.
- **Alternativa:** arrastrar y soltar. Se puede sumar después, pero sin quitar los botones.

## Risks / Trade-offs

- [Alguien cree que apagar una sección es seguridad] → La pantalla «Configurar vista» lo dice en una línea: «Ocultar no es proteger; los permisos reales llegan con usuarios».
- [Se llena el almacén del navegador por los logos] → Límite de 150 KB por logo y aviso claro si no hay espacio.
- [Un radar convertido aparece con huecos «sin dato»] → Es lo correcto según la regla de veracidad. El administrador los completa desde «Configurar vista».
- [La rama sale de `majo/chore-openspec`, aún sin unir] → Cuando se una el PR #7, se rebasa sobre `main` antes de pedir el merge de este cambio.

## Migration Plan

1. Al abrir la versión nueva, la conversión de `v1` a `v2` ocurre sola, una vez, en el navegador.
2. Para volver atrás, se revierte el código: `v1` sigue intacto y la versión anterior lo vuelve a leer.
