# Proposal

## Why

Hoy Trafiker solo lee notas escritas (RSS, GDELT). Pero mucha de la conversación política pasa **en vivo**: conferencias de prensa, debates, transmisiones en YouTube y TikTok, reuniones por Meet o Zoom. Cuando sale una nota escrita sobre eso, ya pasaron horas. La agencia quiere seguir esas transmisiones mientras ocurren y saber al minuto cuándo alguien dice las palabras que le importan a cada cliente, con un resumen de lo dicho hasta ese momento.

## What Changes

- **Módulo nuevo e independiente `modulos/vivo/`**, en Python, con **su propia ventana** en `http://127.0.0.1:3020`. No toca la app web (`web/`, puerto 3000): se enciende y se apaga solo, y si falla no afecta a Trafiker.
- **Entradas:** el enlace de un vivo de YouTube o TikTok, o el audio que suena en el PC (sirve para Meet, Zoom o cualquier página). Además, las palabras clave de cada cliente y, si se quiere, un brief.
- **Salidas** (ver `modulos/vivo/contrato.json`):
  - la transcripción con la hora de cada frase;
  - cada vez que aparece una palabra clave, con su contexto. Se busca sin IA: es gratis e instantáneo, e ignora tildes, mayúsculas y singular/plural;
  - el resumen hasta el momento, cada 3 minutos: temas y compromisos o tareas. Se hace con Claude si hay credenciales. Si no las hay, con un resumen extractivo, que copia las frases más importantes del texto en vez de redactar uno nuevo;
  - al terminar, un informe final con el enlace de la fuente.
- **Vista por cliente:** `/?vigilancia=N` muestra solo las palabras y resúmenes de ese cliente.
- **Voz a texto intercambiable:** Whisper local (gratis, sin internet, probado) o un servicio en la nube (Deepgram, Soniox), que es más rápido pero necesita cuenta y clave.
- **Datos en tres capas** (`modulos/vivo/datos_vivo/`, SQLite local, fuera de git):
  - 01 crudo: lo que devolvió el proveedor, que nunca se cambia;
  - 02 limpio: la transcripción, una sola por transmisión;
  - 03 final: coincidencias y resúmenes, separados por cliente.

**Fuera de alcance:**
- conectar el módulo a Supabase o a los radares de clientes de la app web (fase 4);
- un bot que entre solo a las reuniones (fase 3);
- cualquier cosa de X/Twitter;
- publicar o enviar transcripciones a alguien: todo queda en el equipo de quien lo corre.

## Capabilities

### New Capabilities

- `transmisiones-en-vivo`: seguir una transmisión en vivo o el audio del PC, transcribirla, marcar las palabras clave de cada cliente, resumir lo dicho hasta el momento y mostrarlo en una ventana propia.

### Modified Capabilities

_(ninguna)_

## Impact

- **Archivos nuevos:**
  - `modulos/vivo/` con el motor (`vivo/`), los datos (`datos_vivo/`), la ventana (`ventana/index.html`), la configuración (`config/`), las pruebas (`pruebas/`) y `requisitos.txt`;
  - `modulos/vivo/.gitignore` para que `datos/`, `pruebas/resultados/` y `.venv/` nunca suban.
- **No cambia** nada en `web/`, `supabase/` ni `scripts/`.
- **Dependencias nuevas**, solo dentro del entorno del módulo (`modulos/vivo/.venv`): yt-dlp, imageio-ffmpeg (trae ffmpeg), faster-whisper, SoundCard, websockets y anthropic.
- **Costo:**
  - con Whisper local es US$0;
  - con un servicio en la nube, entre US$0,12 y US$0,46 por hora de emisión, según el proveedor;
  - el resumen con Claude suma sus tokens. Es incremental: manda el resumen anterior más lo nuevo, así que el costo por hora no crece con la duración.
- **Riesgos:**
  - las condiciones de uso de YouTube y TikTok;
  - en reuniones, el consentimiento de quienes hablan (Ley 1581 de datos personales). El módulo no graba audio: guarda solo el texto.
- **Cómo encaja con el radar general:** cada transmisión se transcribe **una sola vez** (capa 02, compartida), y cada cliente la filtra con sus palabras (capa 03). Es el mismo principio del radar general, en el que la nota se recoge una vez y cada radar es un filtro. En la fase 4, una transmisión entra a la base común como una fuente más.
