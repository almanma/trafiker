# Proposal

## Why

Trafiker ya sabe qué notas le importan a cada cliente, y con `recoleccion-real` (PR #15) va a tener noticias reales. Pero el cliente no paga por una lista de notas: paga por **enterarse en 30 segundos de lo que pasó y poder confiar en eso**. Ese producto es el brief, y hoy nadie lo escribe: la tabla `briefs` existe y solo tiene un ejemplo puesto a mano.

Este cambio define cómo es el brief, cómo se escribe, quién lo aprueba y cómo llega al WhatsApp del cliente.

## What Changes

- **Un brief por edición** (mañana, tarde o noche), por radar, siempre con la misma estructura:
  1. **En 30 segundos:** hasta 3 líneas de máximo 140 caracteres. Es lo que viaja por WhatsApp.
  2. **Hechos clave:** hasta 6 fichas, máximo 2 por tema (la regla que ya usa Hoy). Cada ficha dice qué pasó, el dato clave, cómo lo cuentan los medios, qué sigue, por qué entró al radar y los enlaces.
  3. **Qué cambió** desde el brief anterior: hechos nuevos, hechos que siguen y hechos que dejaron de moverse.
  4. **Ojo con esto:** afirmaciones ya verificadas como falsas o engañosas. Si no hay, la sección no aparece.
  5. **Otros hechos:** hasta 8 titulares con enlace.
  6. **Pie:** qué horas cubre, cuántos medios se leyeron, cuáles fallaron y que se redactó con IA.
- **El brief informa, no aconseja.** No opina, no recomienda qué decir y no usa la postura ni las palabras clave del radar. La estrategia sigue en Ideas.
- **La IA escribe cada hecho una sola vez para todos los radares.** Esa «ficha del hecho» es común. El código arma el brief de cada cliente eligiendo y ordenando fichas. Así el costo crece con los hechos y no con los clientes, y nada privado de un cliente llega a la IA.
- **El código revisa lo que escribió la IA.** Cada frase dice de qué notas sale. Si trae una cifra, un nombre o una cita que no está en esas notas, se descarta y la ficha usa el titular del medio, con su nombre.
- **Una persona aprueba antes de publicar.** El brief nace en `borrador`. Una administradora lo lee, puede quitar un hecho o corregir una frase, y lo pasa a `listo`. El cliente solo ve los `listo`.
- **Página propia del brief**, `/brief/[id]`, que pide iniciar sesión.
- **El camino a WhatsApp lo da una persona, no un robot.** Con el brief `listo`, la administradora pulsa «Compartir por WhatsApp»: se abre su propio WhatsApp con el mensaje escrito, elige a quién enviarlo y lo envía.
  - **Por qué no automático:** la política de WhatsApp (actualizada el 23 de septiembre de 2026) prohíbe su plataforma de envíos a partidos, candidatos y campañas, y también a las empresas que ofrecen servicios relacionados con política. Trafiker, como radar político, cae ahí. Esto **frena el envío automático de `envio-whatsapp` (PR #17)**. Ver B9 en `design.md`.

**Fuera de alcance:**
- enviar algo de forma automática por WhatsApp, correo u otro canal;
- guardar teléfonos o correos;
- recomendaciones estratégicas o mensajes sugeridos para el cliente;
- verificar datos: la sección «Ojo con esto» solo muestra lo que ya esté en `fact_checks`, que hoy nadie llena con datos reales;
- leer el texto completo de las notas: se trabaja con titular y extracto, como en el PR #15;
- que el brief se genere solo a una hora: este cambio deja el comando; programarlo va con la puesta en línea;
- unir lo que se dice en vivo (PR #16).

## Capabilities

### New Capabilities

- `brief-informativo`: qué contiene el brief de cada edición, cómo se redacta y se revisa, quién lo aprueba, dónde se lee y cómo se comparte.

### Modified Capabilities

Ninguna. Hoy conserva su selección y su orden: el brief los reutiliza.

## Impact

- **Depende de** `recoleccion-real` (PR #15): sin hechos reales no hay qué resumir. Se programa después de que ese PR esté en `main`.
- **Código nuevo:**
  - `web/src/dominio/brief.ts`: elegir, ordenar, comparar con el brief anterior y armar. Sin IA.
  - `web/src/dominio/revisarFicha.ts`: la revisión de lo que escribió la IA.
  - `web/src/brief/redactor.ts`: la interfaz del redactor, el de Claude y uno de prueba que no gasta tokens.
  - `web/src/servicios/brief.ts` y `web/scripts/generar-brief.ts` (`npm run brief`).
- **Pantallas:**
  - `web/src/app/(app)/brief/[id]/page.tsx`: el brief;
  - revisión y aprobación, solo para administradoras;
  - `web/src/app/(app)/hoy/VistaHoy.tsx`: «En 30 segundos» sale del último brief `listo`; si no hay, lo dice.
- **Base de datos:** dos tablas nuevas, `story_sheets` (la ficha común) y `brief_items` (qué fichas llevó cada brief), más quién aprobó el brief y cuándo. Con reglas de acceso y pruebas pgTAP. Solo en la base local.
- **Costo de IA:** se registra en `ai_runs`, igual que la clasificación. Estimación en B7: unos 2 centavos de dólar por ficha con el modelo propuesto.
- **Cómo encaja con el radar general:** es el mismo principio. La nota se recoge una vez, se clasifica una vez y se redacta una vez. Cada radar solo filtra y ordena.
- **Reglas del repo:** «nada se envía a nadie» sigue vigente para el sistema, porque quien envía es una persona. Aun así, compartir con un cliente saca contenido del piloto interno: **Majo y Alejandro deben decidirlo**, junto con la licencia de las fuentes (los RSS de El Tiempo y Google News son solo para uso personal no comercial).
