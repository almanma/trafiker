# Tasks

Todo corre en el equipo de quien lo prueba, dentro de `modulos/vivo/` y su `.venv`. Nada toca `web/` ni Supabase.

## 1. Esqueleto y datos (hecho fuera del repo, 2026-12-18)

- [x] 1.1 Contrato de entradas y salidas (`contrato.json`) y estructura de carpetas.
- [x] 1.2 Datos en tres capas (`datos_vivo/`): 01 crudo inmutable, 02 limpio compartido y 03 final por cliente. Verificado con la prueba 1 (10/10).
- [x] 1.3 Motor con fuente y transcriptor simulados, búsqueda de palabras, resumen extractivo, bus de eventos y ventana :3020. Verificado con la prueba 2 (10/10, retraso hasta la ventana de 61 ms).
- [x] 1.4 Vista por cliente (`?vigilancia=N`). Verificado en la prueba 2 (V10): con el cliente A se ven 0 datos del cliente B.

## 2. Audio real (hecho fuera del repo, 2026-12-19)

- [x] 2.1 `fuentes/youtube.py` y `fuentes/tiktok.py` con yt-dlp y ffmpeg.
- [x] 2.2 `transcribir/local.py` con Whisper local. Verificado con la prueba 3A:
  - con base, 18,6 % de palabras erradas;
  - con small, 13,3 %;
  - la referencia son subtítulos hechos por personas.
- [x] 2.3 Vivo real por la ventana. Verificado con la prueba 3B en France 24: retraso de proceso de 3,3 s de mediana.
- [x] 2.4 `fuentes/sistema.py`, audio del PC. Verificado con la prueba 3C.
- [x] 2.5 `analizar/resumen.py` con Claude y respaldo extractivo. Verificado sin credenciales (prueba 3B, B4).

## 3. Pendiente

- [ ] 3.1 Probar el resumen con Claude con credenciales (`ant auth login` o `ANTHROPIC_API_KEY` en `.env`).
- [ ] 3.2 Probar `transcribir/nube.py` con Deepgram y con Soniox. Comparar con 30 min de un debate colombiano real: precisión, retraso y costo.
- [ ] 3.3 Que no se corten palabras en el borde de los trozos (solapar trozos o cortar en silencios). Verificar con la prueba 3A que el error baja.
- [ ] 3.4 Correr las 3 pruebas desde `modulos/vivo/` en el repo y que pasen.

## 4. Fases siguientes (otro cambio)

- [ ] 4.1 Bot de reuniones (fase 3).
- [ ] 4.2 Sesiones a la base común del radar general (fase 4).
