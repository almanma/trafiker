# Design

## Context

- **Lo que ya protege:** RLS (reglas dentro de la base que deciden qué filas ve cada cuenta), `web/src/proxy.ts` (sin sesión no se entra), un solo mensaje de error en `/login` y `audit_log` (cambios de configuración).
- **Lo que falta:** contar intentos, frenarlos y registrar los rechazos. `audit_log` anota cambios hechos, no intentos.
- **Dos detalles que condicionan el diseño:**
  1. `/login` entra desde el servidor, así que Supabase puede ver la dirección de Vercel y no la de la persona. Su límite por dirección (30 cada 5 minutos en `config.jsonc`) podría repartirse entre todos.
  2. La llave pública de Supabase no es un secreto por diseño, y la dirección aparece en los enlaces de los logos. Quien consiga las dos puede probar contraseñas directo contra Supabase, **sin pasar por `/login` ni por este módulo**. Quitar el prefijo `NEXT_PUBLIC_` lo hace más difícil, pero no lo impide: lo que protege es RLS y S2.

## Goals / Non-Goals

**Goals:** que los intentos se noten, que se frenen sin dejar por fuera a quien trabaja, y guardar lo mínimo.

**Non-Goals:** contraataques, DDoS, avisos externos, 2FA real.

## Decisions

### S1. Vive en el servidor de la web
El destino es `web/src/servicios/defensa/`, con `server-only`, que hace fallar la compilación si el código del navegador lo importa. El backend de Trafiker es Next.js más Supabase; un servicio aparte sería otra pieza que mantener y atacar.

### S2. Dos capas contra la prueba de contraseñas
El módulo cubre `/login`. Los intentos directos se frenan en Supabase Auth: registro cerrado, contraseña más larga y captcha. El captcha necesita un cambio en `/login`. Sin esta segunda capa, la primera se puede esquivar.

### S3. Se cuenta en la base, no en memoria
Vercel reparte los pedidos entre varias copias del servidor, y un contador en memoria no vería el total. Una función de la base anota y cuenta en un solo paso, para que dos pedidos simultáneos no se salten el límite.

### S4. Se frena el origen, no la cuenta
Si se bloqueara la cuenta, bastaría fallar 5 veces con el correo de Majo para dejarla por fuera. Se frena el origen. Muchos fallos contra una misma cuenta desde varios orígenes solo generan un evento de gravedad alta.

### S5. Origen y correo van cifrados en una sola vía
Se guarda un HMAC: una huella hecha con una clave secreta, que permite comparar pero no leer el dato. La dirección se toma solo de la cabecera que pone Vercel, porque las demás las puede inventar quien ataca.

### S6. Qué pasa si la defensa falla
- Límites y registro: se deja pasar y se anota en los registros del servidor. Una falla aquí no puede apagar Trafiker.
- Firmas y enlaces: se rechaza. Ante la duda, no se confía.

### S7. Límites iniciales
Están en `reglas.ts`. Son un punto de partida **sin medir**: se ajustan en modo `observar`.

### S8. La administradora lee, solo el servidor escribe
RLS deja leer los eventos solo a administradoras: los de su agencia, y los que no tienen agencia (un intento de entrada fallido no se sabe de quién es). La huella no se entrega a la pantalla. Los frenos no los lee nadie con sesión. La página va bajo `/admin`, que `proxy.ts` ya cierra a los clientes, pero la protección de fondo es la de la base.

### S9. Esqueleto fuera de `web/`
`modulos/defensa/` no se importa ni se compila, y su migración no está en `supabase/migrations/`. Al aplicar, cada pieza pasa a su lugar y la carpeta se borra.

### S10. Cuántos pedidos y con qué límite
**No se sabe cuántos pedidos aguanta Trafiker: nunca se ha medido.** Estos límites son un punto de partida, y se ajustan con la medición de la tarea 4.1.

| Tipo de pedido | Se cuenta por | Límite inicial |
|---|---|---|
| Abrir pantallas | origen | 120 por minuto |
| Entrar (`/login`), solo fallos | origen | 5 cada 15 minutos |
| Leer una noticia o buscar (⌘K) | cuenta | 60 por minuto |
| Guardar, mover, marcar | cuenta | 30 por minuto |
| Recalcular un radar | cuenta | 5 por minuto |
| Subir un logo | cuenta | 10 por hora |
| Avisos de WhatsApp (webhook) | servicio | 300 por minuto |
| **Total de Trafiker** | todos | alerta a los 600 por minuto |

Se cuentan en dos lugares:
- **Antes de llegar a la app**, en el firewall de Vercel: las pantallas y el total. Contarlos en la base haría que cada pedido de un ataque le costara una escritura, y el contador ayudaría a saturarla. Falta confirmar qué incluye el plan actual.
- **En la base** (S3): lo que ya pasó por una cuenta o por `/login`, que es poco y necesita exactitud.

### S11. Quién puede hacer qué
Es la única tabla de permisos. Las pantallas esconden, el servidor revisa y la base decide.

| Qué | Sin sesión | Cliente | Administradora |
|---|---|---|---|
| Entrar | sí | sí | sí |
| Ver radares y noticias | no | solo los suyos | los de su agencia |
| Palabras clave, postura, relaciones | no | no | los de su agencia |
| Crear y mover ideas | no | en sus radares | en los de su agencia |
| Crear o cambiar radares y clientes | no | no | los de su agencia |
| Agregar medios y validar su línea | no | no | sí |
| Marcar en Calibrar | no | no | solo la responsable del radar |
| Dar o quitar acceso | no | no | a otros, nunca a sí misma |
| Ver «Seguridad» | no | no | sí, solo lectura |

### S12. Validar en el servidor, con zod
La pantalla se puede saltar; el servidor no. Cada acción pasa por un esquema en `entradas.ts`, como ya hace `esquemaRadarGuardado`. No se «limpia» el texto quitándole símbolos: se limita, se guarda tal cual y React lo muestra como texto. La inyección SQL ya está cubierta, porque todo va por consultas con parámetros.

### S13. Lo cerrado se prueba, no se supone
RLS, rutas y llaves están bien hoy. El riesgo es que un cambio futuro los abra sin que nadie lo note. Por eso son pruebas automáticas: `verificar_tablas.sql`, una prueba de rutas y una búsqueda de llaves en lo compilado.

## Risks / Trade-offs

- **Oficinas con una sola conexión:** varias personas comparten origen. Por eso el freno es corto y se observa primero.
- **CSP** (la lista de sitios de los que la página puede cargar código) puede romper pantallas. Se empieza solo con las cabeceras contra marcos y la CSP completa va en modo de reporte.
- **El propio registro puede llenarse** en un ataque: los eventos iguales se agrupan por ventana de tiempo.

## Open Questions

- ¿Quién da acceso para revisar el proyecto remoto de Supabase?
- ¿Qué límites de pedidos incluye el plan actual de Vercel?
- ¿Quién revisa «Seguridad» y cada cuánto? No hay avisos: si nadie entra, nadie se entera.
- ¿Captcha de Cloudflare (Turnstile) o hCaptcha?
- ¿El 2FA real va justo después de este cambio?
