# Proposal

## Why

Trafiker guarda la estrategia de campañas políticas: palabras clave, postura y relación con cada actor. Eso lo vuelve un blanco. La base ya impide que un cliente vea lo de otro, pero hoy nadie se entera si alguien prueba contraseñas toda la noche o hace miles de pedidos. Hace falta una pieza en el servidor que lo note, lo frene por un rato y deje registro.

## What Changes

- **Módulo de defensa contra ciberataques, en el servidor.** Anota eventos sospechosos, los compara con unas reglas y frena por un tiempo a quien las pasa.
- **Qué ataques cubre:**

| Ataque | Qué es | Respuesta |
|---|---|---|
| Adivinar contraseñas | Muchos intentos contra `/login` | Freno temporal, sin decir si el correo existe |
| Abuso de acciones | Una cuenta repite sin parar guardar o recalcular | Freno temporal a esa cuenta |
| Buscar lo ajeno | Una cuenta pide muchas veces algo sin permiso | Evento de gravedad alta |
| Avisos falsos | Alguien imita a WhatsApp u otro servicio (webhook) | Rechazo si la firma no es válida |
| Enlaces trampa | Un «medio propio» apunta a una dirección interna del servidor | Rechazo antes de abrirla |
| Página engañosa | Otro sitio mete a Trafiker en un marco para robar clics | Cabeceras de seguridad |

- **Solo lo ve la administradora.** Una página de solo lectura, «Seguridad», dentro de administración: qué pasó, cuándo, qué tan grave y si se frenó. El cliente no la ve, no aparece en su menú y la base no le entrega ningún evento.
- **Los nueve controles.** La columna «Hoy» sale de leer `main` el 20 de diciembre de 2026:

| # | Control | Hoy | Qué cambia |
|---|---|---|---|
| 1 | Cantidad de pedidos (requests) y su límite | No se cuentan ni se limitan | Un límite por tipo de pedido (ver `design.md`, S10) y una alerta por el total |
| 2 | Llaves en el servidor | La llave maestra (`service_role`) ya está solo en el servidor. La dirección y la llave pública llevan el prefijo `NEXT_PUBLIC_`, que permite que lleguen al navegador, aunque hoy ninguna pantalla las usa | Quitarles el prefijo y borrar `navegador.ts`, que nadie usa |
| 3 | Reglas de acceso por usuario y admin | Existen, en el servidor y en la base | Una sola tabla de permisos (S11), con una prueba por cada fila |
| 4 | Archivos `.env` | Git los ignora, y en el historial solo hay `.env.example` | Una revisión automática que impide subir una llave, y otra que avisa al arrancar si falta una |
| 5 | Validar lo que escribe el usuario | El radar se valida completo. Un medio nuevo y un cliente nuevo, no: aceptan textos sin tope, y el feed, cualquier dirección | Un esquema para cada acción |
| 6 | Tablas cerradas al público | Las 37 tablas tienen RLS y sin sesión no se lee ninguna | Una prueba que falla si alguien crea una tabla abierta |
| 7 | Protección de rutas | `proxy.ts` cierra todo, pero las rutas de administración son una lista escrita a mano | Una prueba que falla si aparece una ruta sin clasificar |
| 8 | Direcciones de administración y depuración | No hay direcciones de API ni de depuración. `/showcase` y `/guia` están publicadas | Que `/showcase` no exista en producción, y que los errores internos no lleguen a la pantalla |
| 9 | Registro para detectar ataques | No existe | `security_events`, que solo ve la administradora |

- **Primero observar, después frenar.** Arranca en modo `observar`: anota lo que habría frenado. Pasa a `frenar` cuando los límites estén probados con uso normal.
- **Cerrar huecos de configuración** que aparecieron al revisar `main`:
  - `supabase/config.jsonc` permite registrarse libremente (`enable_signup: true`), aunque la spec dice que las cuentas las crea la agencia. Una cuenta así no ve radares ni noticias, pero sí los catálogos abiertos a cualquier sesión: medios, temas, territorios, partes de la vista y series de tendencias;
  - la contraseña mínima es de 6 caracteres;
  - no hay captcha;
  - el segundo paso (2FA) es solo una muestra: con la base real no se pide;
  - `web/next.config.ts` no define cabeceras de seguridad;
  - `servicios/medios.ts`, `ideas.ts` y `calibracion.ts` muestran el mensaje interno de la base cuando algo falla. Eso le da pistas a quien ataca;
  - la recolección (#15) abre el feed de un medio sin revisar a dónde apunta, y sigue sus redirecciones.

  Esto se vio en los archivos del repo. **No se pudo revisar el proyecto remoto:** la cuenta conectada no lo ve.
- **Esqueleto aparte** en `modulos/defensa/`, con funciones vacías y sin conectar.

**Fuera de alcance:**
- responder o contraatacar: el módulo solo detecta, frena y anota;
- detener un ataque masivo de tráfico (DDoS), que se frena en Vercel, antes de llegar a la app;
- activar el 2FA real, que toca pantallas y va en otro cambio;
- avisos por correo o WhatsApp;
- ataques políticos o de reputación contra un cliente: eso es contenido del radar, no seguridad del sistema.

## Capabilities

### New Capabilities

- `defensa-ante-ataques`: detectar, frenar por un tiempo y registrar en el servidor los intentos de ataque contra la plataforma.

### Modified Capabilities

_(ninguna: cerrar el registro libre hace cumplir lo que `cuentas-y-permisos` ya dice)_

## Impact

- **Servidor, al aplicar:** código nuevo en `web/src/servicios/defensa/`, llamado desde `web/src/proxy.ts`, `web/src/app/login/acciones.ts`, `web/src/servicios/acciones.ts` y los webhooks futuros. Cambian los nombres de dos variables en Vercel y en cada `web/.env.local`. Las cabeceras van en `web/next.config.ts`.
- **Base de datos, al aplicar:** una migración con dos tablas (`security_events` y `security_blocks`) privadas: solo las administradoras leen los eventos, y solo el servidor los escribe.
- **Configuración:** `supabase/config.jsonc`. Cambiar el proyecto remoto necesita un OK aparte.
- **Pantallas:** una nueva, `web/src/app/(app)/admin/seguridad/page.tsx`, solo para administradoras. Además, `/login` podrá responder «Espera unos minutos y vuelve a intentar».
- **Privacidad:** no se guardan contraseñas, correos ni direcciones IP en claro. Los eventos se borran a los 30 días.
- **Otros PR:** `envio-whatsapp` (#17) usará la revisión de firmas, y `recoleccion-real` (#15), la revisión de enlaces. Ninguno depende de este para unirse.
- **Radar general:** no toca la base común, los filtros ni el criterio.
