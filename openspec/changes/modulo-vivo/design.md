# Design

## Context

Ver `proposal.md` (Why). El prototipo se armó y probó fuera del repo entre el 18 y el 19 de diciembre de 2026 (carpeta de Alejandro). Este cambio lo trae a `modulos/vivo/` tal como pasó las pruebas.

Cómo fluye la información:

```
fuente (youtube | tiktok | sistema | simulada)
  └─► trozos de audio mono 16 kHz cada 10 s (ffmpeg)
        └─► transcriptor (whisper local | nube por WebSocket | simulado)
              └─► datos 01 crudo ─► 02 limpio (frases)
                    ├─► palabras clave sin IA ─► 03 coincidencias por cliente
                    └─► resumen cada 180 s ─────► 03 resúmenes por cliente
                          └─► bus de eventos ─► SSE ─► ventana :3020
al detener ─► 03 informe final (Markdown)
```

## Goals / Non-Goals

**Goals:**
- Que funcione con audio real y sin claves (Whisper local).
- Que sea liviano: unos 30 MB de memoria y un servidor de la biblioteca estándar de Python.
- Que cambiar de proveedor de voz o de base de datos toque una sola carpeta.

**Non-Goals:**
- Supabase, login o cuentas: la ventana corre solo en `127.0.0.1`.
- Diarización (saber quién habla): queda para los proveedores en la nube.

## Decisions

1. **Ventana aparte, con un servidor de la biblioteca estándar de Python** (`ThreadingHTTPServer` y SSE). SSE (Server-Sent Events) es una conexión abierta por la que el servidor le manda eventos a la página. Así no hace falta Next.js ni otro servidor web, y no hay riesgo para la app principal.
2. **Dos monolitos.** Un monolito es un bloque que se despliega como una sola pieza.
   - El motor (`vivo/`) y los datos (`datos_vivo/`) se unen solo por `Repositorio`, la única puerta a los datos.
   - Pasar de SQLite a Supabase en la fase 4 cambiará solo `datos_vivo/`.
3. **Capa cruda inmutable.** Unos triggers de SQLite rechazan cualquier `UPDATE` o `DELETE`; un trigger es una regla que la base corre sola. Gracias a eso se puede auditar y volver a procesar sin pagar otra vez la transcripción.
4. **Voz a texto intercambiable** (`transcribir/base.py`: conectar, enviar, segmentos, terminar).
   - Whisper local es la opción por defecto, porque es gratis y no necesita clave.
   - Deepgram y Soniox ya están escritos, pero falta probarlos con sus claves.
5. **Palabras clave sin IA**, con la búsqueda normalizada (sin tildes, minúsculas, singular/plural). Así son gratis e instantáneas, y la IA se usa solo para resumir.
6. **Resumen incremental**, con respaldo. Se manda el resumen anterior más el texto nuevo. La salida es estructurada: un JSON con un esquema fijo de resumen, temas y tareas. Se usa el modelo `claude-opus-5-5` con esfuerzo bajo y `fallbacks` del servidor. Si algo falla, se usa el resumen extractivo.
7. **Velocidad en vivo con Whisper en CPU** (medido con la prueba 3):
   - el modelo se carga antes de abrir la sesión;
   - se usa `temperature=0`, sin reintentos, porque con música los reintentos multiplicaban el tiempo;
   - los trozos en silencio se saltan.

   Con eso, el retraso de proceso bajó de 21,5 s a 3,3 s de mediana, más los 10 s del trozo.
8. **Python 3.15 y faster-whisper.** PyAV no compila en 3.15. Como el módulo ya le pasa el audio decodificado, se instala faster-whisper con `--no-deps` y un sustituto vacío de `av`. Falta onnxruntime para 3.15, así que no hay filtro de voz (VAD).

## Risks / Trade-offs

- **Palabras cortadas en el borde del trozo de 10 s** («más allá de» salió «más altos. ya de»). Mitigación pendiente: solapar trozos o cortar en silencios.
- **Whisper alucina con música** (frases repetidas). Saltar el silencio lo reduce; un VAD lo resolvería cuando exista onnxruntime.
- **yt-dlp depende de YouTube**: puede dejar de funcionar si YouTube cambia. Se actualiza con `pip install -U yt-dlp`.
- **Bloqueo por país:** algunos vivos (por ejemplo, NTN24) no se ven desde todos los países.

## Open Questions

- ¿Proveedor principal en la nube? Hay que probar Soniox contra Deepgram con 30 min de un debate colombiano real.
- ¿Bot de reuniones propio o un servicio (Recall.ai)?
- ¿Cuándo pasan las sesiones a la base común (fase 4)?
