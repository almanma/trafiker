# Tasks

Nada se programa hasta que Majo y Alejandro aprueben la propuesta y `recoleccion-real` (PR #15) esté en `main`. Todo corre en la base local.

## 1. Antes de programar

- [ ] 1.1 Majo y Alejandro aprueban la estructura, la guía de escritura y quién aprueba el brief de la mañana.
- [ ] 1.2 Escribir a mano 3 briefs con noticias reales de tres días distintos y mostrárselos a una persona del perfil del cliente. Ajustar la guía con lo que diga. Va antes del código: es lo más barato de corregir.

## 2. Armar el brief sin IA

- [ ] 2.1 Migración: `story_sheets`, `brief_items` y quién aprobó el brief, con reglas de acceso. Pruebas pgTAP: el cliente A no lee el brief de B, un cliente no lee un `borrador` y solo una administradora aprueba.
- [ ] 2.2 `web/src/dominio/brief.ts`: ventana, elección, orden y «Qué cambió», con pruebas de Vitest para días de 0, 2 y 10 hechos.
- [ ] 2.3 `web/src/servicios/brief.ts` y `npm run brief`: borrador armado con titulares. Verificar que correrlo dos veces no duplica ni toca un `listo`.

## 3. Redactar con IA

- [ ] 3.1 `web/src/dominio/revisarFicha.ts` (B3), con una prueba por cada motivo de descarte.
- [ ] 3.2 `web/src/brief/redactor.ts`: la interfaz, el redactor de prueba y el de Claude, con registro en `ai_runs`. Verificar con respuestas simuladas un rechazo y una respuesta cortada.
- [ ] 3.3 Con el OK para gastar tokens: las mismas 20 fichas con Opus 5.5, Sonnet 5.5 y Haiku 5.5, comparadas a ciegas. Anotar en `design.md` el modelo elegido, los errores y el costo real.

## 4. Leer, aprobar y compartir

- [ ] 4.1 Página `/brief/[id]`, legible a 360 px.
- [ ] 4.2 Revisión para administradoras: quitar un hecho, corregir una frase y aprobar.
- [ ] 4.3 «En 30 segundos» de Hoy desde el último brief `listo`.
- [ ] 4.4 Botón «Compartir por WhatsApp» (B9). Probarlo en un teléfono y en un computador.
- [ ] 4.5 Escenarios nuevos en `web/scripts/probar-escenarios.ts`.

## 5. Cierre

- [ ] 5.1 Una semana de briefs reales de uso interno: contar cuántas frases hubo que corregir.
- [ ] 5.2 Correr `npx next build` dentro de `web/` y que pase.
