# Proposal

## Why

Trafiker se vende a varios clientes y cada uno contrata algo distinto. Hoy todos los radares muestran las mismas secciones, con el mismo orden y el mismo nombre de cliente, así que no se puede entregar a cada campaña solo lo que pagó ni con su identidad. Además, el asistente de creación pide palabras clave, tono, postura y medios, pero no los guarda. Sin esos datos no se puede construir el siguiente cambio: el criterio de selección de noticias.

## What Changes

- **Cada radar tiene su propia vista.** El administrador decide, radar por radar:
  - qué **secciones** ve el usuario: Hoy (siempre), Matriz, Tendencias, Verificación, Ideas y Medios;
  - qué **funciones** hay dentro de cada sección: los 5 bloques de Hoy, «Mismo hecho, tres miradas» y «Matriz» en Matriz, «Señal de medios», «Google Trends» y «Mapa de actores» en Tendencias, y el botón «Convertir en idea»;
  - el **orden** de las secciones en el menú y de los bloques de Hoy;
  - la **identidad**: el nombre del cliente y su logo.
- **El radar se ajusta a lo habilitado.** Lo apagado desaparece del menú, de la paleta de búsqueda (⌘K), de los atajos de teclado (G + letra) y de los enlaces internos. Si alguien entra por la dirección a algo apagado, ve un aviso y no la pantalla. Hoy la paleta, los atajos y las direcciones no respetan lo que apaga el administrador: este cambio lo corrige.
- **Nuevo paso «Acceso y vista»** en el asistente de «Configurar campaña / radar», antes de «Recepción». Así la vista se define al crear la campaña. Después se puede editar en «Configurar vista», ahora radar por radar.
- **El radar guarda todo lo que pide el asistente.** Se arregla el hueco: ahora también se guardan las palabras clave, el tono, la postura y los medios elegidos, con su canal (prensa, YouTube, etc.).
- Las palabras clave y la postura son **solo para administradores**: no se muestran en la vista de usuario.
- **Los radares ya guardados no se pierden.** Se pasan al formato nuevo:
  - si el administrador ya había configurado la vista, esa configuración se conserva;
  - los datos que esos radares nunca tuvieron (por ejemplo, palabras clave) quedan vacíos, sin inventarlos.
- **Fuera de alcance:**
  - usuarios reales, contraseñas y permisos por persona (cambio 5, con Supabase);
  - colores propios por cliente;
  - usar las palabras clave para filtrar noticias (cambio 2, criterio de selección);
  - guardar el correo y el teléfono del paso «Recepción», que son datos personales y esperan al servidor.

  Todo sigue guardado solo en el navegador, como el resto del prototipo.

## Capabilities

### New Capabilities

- `configuracion-radar`: qué datos guarda cada radar al crearlo o editarlo (territorio, alcance, rol, medios, actores, temas, palabras clave, tono, postura y briefs), quién puede verlos y cómo se conservan los radares ya creados.
- `vista-radar`: qué secciones, funciones, orden e identidad tiene cada radar, cómo los asigna el administrador y cómo se ajusta la plataforma a lo asignado.

### Modified Capabilities

Ninguna. Todavía no hay specs en `openspec/specs/`.

## Impact

- **Pantallas:**
  - «Configurar campaña / radar», con el paso nuevo y el guardado completo: `web/src/app/onboarding/Asistente.tsx` y un componente nuevo para el paso «Acceso y vista»;
  - «Configurar vista»: `web/src/app/(app)/admin/VistaAdmin.tsx`;
  - «Hoy»: `web/src/app/(app)/hoy/VistaHoy.tsx`;
  - «Matriz»: `web/src/app/(app)/matriz/VistaMatriz.tsx`;
  - «Tendencias»: `web/src/app/(app)/tendencias/VistaTendencias.tsx`;
  - el detalle de noticia: `web/src/components/firma/DetalleNoticia.tsx`.
- **Navegación:**
  - menú, atajos y aviso de sección no habilitada: `web/src/components/shell/Shell.tsx`;
  - paleta de búsqueda: `web/src/components/shell/Paleta.tsx`;
  - lista de secciones: `web/src/components/shell/Navegacion.tsx`.
- **Datos del prototipo:** el tipo `Radar` y su guardado en el navegador, en `web/src/components/shell/Estado.tsx`. La configuración global `vistaUsuario` pasa a vivir dentro de cada radar.
- **Radar general:** este cambio no recolecta nada. Lo que guarda cada radar (territorio, temas, actores, medios y palabras clave) es exactamente el **filtro** que ese cliente aplicará sobre la base común del radar general. Por eso conviene guardarlo completo desde ahora. La vista (secciones, orden e identidad) es solo presentación y no toca la base común. Las palabras clave y la postura de un cliente quedan dentro de su radar y nunca se muestran en otro.
- **Dependencias nuevas:** ninguna.
