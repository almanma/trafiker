# Design

## Context

- `briefs` ya existe: una fila por radar, fecha y edición, con estado (`borrador`, `listo`, `enviado`, `error`) y `resumen` de hasta 3 líneas. El cliente solo puede leer los `listo` o `enviado`.
- `stories` ya tiene `resumen_ia`. Con el PR #15, el titular y el resumen de un hecho son textos copiados del medio: **la IA no escribe nada que llegue a la base**. Este cambio es el primero en el que la IA redacta, y por eso la revisión es la pieza más importante.
- El criterio (`web/src/dominio/criterio.ts`) ya decide qué entra a cada radar, con qué nivel y en qué orden.

## Goals / Non-Goals

**Goals:** un brief corto, siempre con la misma forma, verificable frase por frase y con el mismo costo de redacción para 1 cliente que para 10 que comparten hechos.

**Non-Goals:** aconsejar, enviar solo, o reemplazar la lectura de Hoy.

## Decisions

### B1. La IA redacta la ficha del hecho; el código arma el brief
Se consideraron dos caminos:
- **Que la IA escriba el brief completo de cada radar.** Sale más hilado, pero se paga por cliente, dos clientes pueden leer versiones distintas del mismo hecho, y habría que enviarle a la IA datos del radar.
- **Que la IA escriba una ficha por hecho y el código la reutilice (elegido).** Se paga una vez, se revisa una vez y no viaja nada privado. A cambio, las 3 líneas son independientes entre sí, no un párrafo hilado.

### B2. Quién escribe cada parte

| Parte | Quién | De dónde sale |
|---|---|---|
| `linea` (para los 30 segundos) | IA | Notas del hecho |
| Qué pasó | IA | Notas del hecho |
| Cómo lo cuentan | IA, más el conteo de tonos por código | Titulares de cada medio, `story_articles.tono` |
| Qué sigue | IA, solo si una nota trae fecha o próximo paso | Notas del hecho |
| Dato clave | Copiado | `story_facts`, con su fuente |
| Por qué entró | Código | `entro_por_usuario`, sin palabras clave |
| Elección, orden, qué cambió, pie | Código | Criterio, brief anterior, `ingestion_runs` |

La forma exacta de escribir está en `guia-de-escritura.md`, con un ejemplo completo.

### B3. La revisión, en código
Cada frase de la IA llega con los ids de las notas que la respaldan. `revisarFicha()` descarta la frase si:
- cita una nota que no es de ese hecho, o no cita ninguna;
- trae una cifra, una fecha o un nombre propio que no está en las notas citadas;
- trae comillas con un texto que no aparece tal cual;
- pasa del largo permitido o usa una palabra de la lista de juicios («escándalo», «polémico», «contundente»…) fuera de comillas.

Se pide una sola corrección. Si vuelve a fallar, la parte usa el titular del medio con su nombre («Según El Tiempo: …»).

**Lo que esta revisión no puede ver:** una frase con todos los nombres correctos pero con el sentido cambiado («aprobó» por «aplazó»). Por eso existe B4.

### B4. Una persona aprueba
Todo brief nace en `borrador` y una administradora lo pasa a `listo`. Se guarda quién y cuándo. Si lo cambia, se guarda el texto que publicó y el que había escrito la IA.

Esto tiene un costo real: para que salga a las 5:00 a. m., alguien lo aprueba antes de esa hora. Si nadie lo aprueba, el brief **espera**; nunca se publica solo. Cuando haya dos semanas de briefs con las correcciones medidas, se decide si algún radar pasa a publicación automática. Ese sería otro cambio.

### B5. Qué horas cubre
`ventana_desde` es el cierre del último brief `listo` de ese radar, con un máximo de 24 horas. `ventana_hasta` es el momento en que se genera. Así, un radar que solo pide la mañana cubre el día completo, y uno que pide las tres ediciones no repite. El brief de ejemplo de la base usa esas columnas para el horario de la edición: se corrige al aplicar.

### B6. El brief queda congelado
`story_sheets` guarda versiones: si llegan notas nuevas al hecho, se escribe otra versión. `brief_items` apunta a la versión que se usó. Un brief ya compartido no cambia por debajo; si hubo un error, se corrige con una nota visible de corrección.

### B7. Modelo y costo
El redactor va detrás de una interfaz, como el clasificador del PR #15. Se propone **Claude Opus 5.5** (`claude-opus-5-5`) porque aquí la calidad del texto es el producto. Se usa salida estructurada con zod; un rechazo (`refusal`) o una respuesta cortada deja la ficha con titulares, nunca el brief a medias.

Estimación por ficha, suponiendo unos 1.500 tokens de entrada y 800 de salida (contando lo que el modelo razona):

| Modelo | Precio por millón (entrada / salida) | Por ficha | 15 fichas al día, un mes |
|---|---|---|---|
| Claude Opus 5.5 | USD 4 / 20 | 0,022 | USD 9,90 |
| Claude Sonnet 5.5 | USD 2 / 10 | 0,011 | USD 4,95 |
| Claude Haiku 5.5 | USD 0,10 / 0,50 | 0,0006 | USD 0,25 |

Son cuentas, no mediciones. Antes de fijar el modelo se redactan las mismas 20 fichas con los tres y se comparan a ciegas.

### B8. Días flojos y fallas
- Menos de 3 hechos: salen menos líneas. No se rellena.
- Ningún hecho: el brief dice «Sin novedades para tu radar» y cuántos medios se leyeron. El silencio se confunde con una falla.
- Medios caídos: se nombran en el pie. Si falló más de la mitad, el borrador lo avisa arriba.
- Sin IA: el brief se arma con titulares y así lo dice.

### B9. El camino a WhatsApp

```
hechos reales (#15) → criterio del radar → fichas revisadas → BORRADOR
   → una administradora aprueba → LISTO → página /brief/[id] (pide sesión)
   → «Compartir por WhatsApp» → se abre el WhatsApp de la administradora
   → ella elige el contacto y envía
```

El botón abre un enlace `https://wa.me/?text=…` con el mensaje armado. Trafiker no guarda teléfonos, no usa la plataforma de Meta y no sabe a quién se envió. Se anota solo que alguien pulsó «Compartir».

**La restricción.** La sección «Policy on Government and Political Use» de la [política de WhatsApp Business](https://whatsappbusiness.com/policy/), leída el 20 de diciembre de 2026, prohíbe usar WhatsApp Business Platform (la API del PR #17) a partidos, políticos, candidatos y campañas, y a entidades que ofrecen servicios relacionados con política o con estrategia de campaña. Otra regla pide que quien publique sobre todo noticias esté registrado como página de noticias.

| Camino | Veredicto |
|---|---|
| Botón y envío por una persona | **Elegido.** Sirve ya para pocos clientes. No escala a decenas |
| API de Meta (PR #17) | **Frenado.** Solo si Meta confirma por escrito que Ágora puede usarla |
| Librerías no oficiales que manejan un WhatsApp | **No.** Incumplen las condiciones y pueden costar el número |
| Correo automático | El mejor candidato para automatizar. El canal ya existe en la base; va en otro cambio |

Si Meta lo autorizara, el PR #17 también debe cambiar la plantilla: el valor de una variable no admite saltos de línea, así que cada línea del resumen necesita su propia variable, y no una para las tres.

### B10. Listo para correr en ciclo
`generarBrief(radar, edicion, ahora)` recibe todo lo que necesita y se puede repetir sin duplicar: si el brief ya está `listo`, no lo toca. Así lo puede llamar una persona, un horario o, más adelante, un director que coordine los módulos.

## Risks / Trade-offs

- **Un error publicado cuesta la confianza del cliente.** Mitigación: B3, B4 y los enlaces en cada ficha.
- **Titular y extracto dan poco contexto.** Una ficha puede quedar corta. Es preferible a completar con lo que la IA «sabe».
- **El mensaje se puede reenviar.** Por eso no lleva postura, palabras clave ni relaciones, y el enlace pide sesión.
- **Las fuentes.** El Tiempo y Google News solo permiten uso personal no comercial. Vender el brief exige fuentes con licencia.

## Open Questions

- ¿Quién aprueba el brief de la mañana, y a qué hora?
- ¿Majo y Alejandro aprueban compartirlo con un cliente real?
- ¿Se le pregunta a Meta por escrito, o se descarta la API y se pasa a correo?
