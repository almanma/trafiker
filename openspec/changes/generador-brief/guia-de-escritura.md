# Guía de escritura del brief

Es la norma para la IA y para quien aprueba. De aquí salen las instrucciones del redactor.

## La prueba
Quien lee va caminando, a las 6 de la mañana, con el teléfono en la mano. Al terminar las 3 líneas debe poder contarle a otra persona qué pasó. Si necesita abrir el enlace para entender, la línea está mal escrita.

## Estructura de una ficha

| Parte | Regla | Largo |
|---|---|---|
| **Línea** | Quién + qué hizo + la consecuencia o la fecha. Se entiende sola | Hasta 140 caracteres |
| **Qué pasó** | El hecho primero, el contexto después | 1 a 2 frases, hasta 300 caracteres |
| **Dato clave** | Copiado de la nota, con el medio y el enlace | 1 dato |
| **Cómo lo cuentan** | En qué coinciden y en qué difieren, con el nombre de cada medio. Solo si hay 2 o más | 1 a 2 frases |
| **Qué sigue** | Solo una fecha o un paso que esté en las notas. Si no hay, no aparece | 1 frase |
| **Por qué está aquí** | Lo pone el código | 1 frase |

## Reglas

1. **El hecho va primero.** No «En medio de tensiones, el Concejo…».
2. **Verbos precisos.** «Aplazó», «radicó», «votó». «Aprobó» y «anunció» no son lo mismo.
3. **Sin adjetivos de juicio.** Si un medio usa uno, va entre comillas y con su nombre.
4. **Lo que alguien afirma se atribuye.** «Según…», «dice que…». Una acusación nunca se escribe como hecho.
5. **Un solo medio se dice:** «Solo lo reporta El Heraldo».
6. **Días con nombre.** «El jueves», no «mañana» ni «hoy»: el mensaje se lee a cualquier hora. La fecha exacta, solo si la nota la trae.
7. **Nada de lo que no está en las notas,** aunque se sepa.
8. **Ningún consejo.** Ni «conviene», ni «ojo con el rival», ni «oportunidad para».
9. **Ninguna línea editorial.** Se nombra el medio, no «la prensa de derecha».

| Mal | Bien | Por qué |
|---|---|---|
| Polémica en el Concejo por el metro | El Concejo no votó el cupo del metro por falta de quórum; el debate pasa al jueves | Dice qué pasó y qué sigue |
| La oposición hundió la reforma | La comisión del Senado aplazó por tercera vez la votación de la reforma a la salud | «Hundió» y «la oposición» son la versión de un lado |
| Andrea sorprende con una gran propuesta | Andrea propone carriles exclusivos para buses en la avenida Boyacá | El brief informa también cuando se trata del cliente |

## Ejemplo completo

Hecho a mano con las **notas de ejemplo** de la base (`supabase/seeds/ejemplo.sql`). Los hechos y los titulares son ficticios.

> **Radar de ejemplo · Bogotá — Brief mañana, martes 24 de noviembre**
>
> **En 30 segundos**
> 1. Andrea propone carriles exclusivos para buses en la avenida Boyacá; gremios de transporte piden conocer el costo.
> 2. El Concejo de Bogotá no votó el cupo de endeudamiento del metro por falta de quórum; el debate pasa al jueves.
> 3. La comisión del Senado aplazó por tercera vez la votación de la reforma a la salud.
>
> **Hechos clave**
>
> **El Concejo aplaza otra vez el cupo del metro** · Cercana · 8 medios
> - **Qué pasó:** la plenaria no alcanzó el quórum para votar el cupo de endeudamiento de la segunda línea.
> - **Dato clave:** «Faltaron cuatro concejales para el quórum decisorio» (El Tiempo).
> - **Cómo lo cuentan:** coinciden en el aplazamiento. Noticias Uno destaca que la oposición «exige ver las cuentas completas»; Semana, que «crece la presión al Distrito». Tono: 5 neutrales, 3 en contra.
> - **Qué sigue:** el debate se reprogramó para el jueves.
> - **Por qué está aquí:** Concejo de Bogotá, y el tema Movilidad en tu territorio.
>
> **Ojo con esto**
> «El recorte deja sin plata a todos los programas sociales», dijo un senador de la oposición. **Engañoso**, según Colombiacheck: el decreto aplaza partidas específicas y no todas las líneas sociales están incluidas.

En el brief real cada medio lleva su enlace.

## El mensaje de WhatsApp

```
*Radar Bogotá · Brief mañana · mar 24 nov*

1. Andrea propone carriles exclusivos para buses en la avenida Boyacá; gremios de transporte piden conocer el costo.

2. El Concejo de Bogotá no votó el cupo de endeudamiento del metro por falta de quórum; el debate pasa al jueves.

3. La comisión del Senado aplazó por tercera vez la votación de la reforma a la salud.

Brief completo, con fuentes: <enlace, pide iniciar sesión>
```

Sin emojis, sin PDF adjunto y sin «Buenos días»: las primeras palabras son las que se ven en la notificación.
