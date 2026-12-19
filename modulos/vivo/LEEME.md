# Trafiker Vivo · análisis de transmisiones en directo

Módulo aparte de la app web: corre en **su propia ventana**, `http://127.0.0.1:3020`, y no toca `web/` (puerto 3000).
Propuesta y requisitos: `openspec/changes/modulo-vivo/`.

## Qué hace
Pegas el enlace de un vivo (YouTube o TikTok), o eliges el audio que suena en el PC (Meet, Zoom), y escribes las palabras clave de cada cliente. Mientras transmite:
1. transcribe la voz con la hora de cada frase (Whisper local, sin claves);
2. marca al instante cada palabra clave, sin IA, ignorando tildes, mayúsculas y singular/plural;
3. cada 3 minutos actualiza el **resumen hasta el momento**, con sus temas y tareas. Lo hace con Claude si hay credenciales; si no, con un resumen extractivo, que copia las frases más importantes en vez de redactar uno nuevo;
4. al detenerlo, deja un informe final con el enlace de la fuente.

Para ver solo lo de un cliente: `http://127.0.0.1:3020/?vigilancia=N`.

## Instalar y probar (Windows, Python 3.15)
```
cd modulos\vivo
python -m venv .venv
.venv\Scripts\python -m pip install -r requisitos.txt
.venv\Scripts\python -m pip install --no-deps faster-whisper==1.2.1
.venv\Scripts\python pruebas\prueba_1_tuberia_datos.py      # tubería y datos, 1 s
.venv\Scripts\python pruebas\prueba_2_ventana_vivo.py       # ventana en vivo simulada, ~100 s
.venv\Scripts\python pruebas\prueba_3_audio_real.py A B C   # audio real, ~10 min, descarga Whisper la primera vez
.venv\Scripts\python -m vivo.salida.servidor --config config\vivo.prueba.json   # abrir la ventana a mano
```
Resumen con Claude: `ant auth login` (o `ANTHROPIC_API_KEY` en `.env`, ver `.env.example`).

## Resultados (2026-12-19)
- **Prueba 1** (tubería y datos), 10/10.
- **Prueba 2** (ventana en vivo), 10/10. Retraso hasta la ventana: 61 ms.
- **Prueba 3** (audio real), 9/9:
  - Whisper small se equivoca en el 13,3 % de las palabras (base, en el 18,6 %), comparado con subtítulos hechos por personas;
  - en un vivo de France 24, el retraso de proceso fue de 3,3 s de mediana, más 10 s del trozo de audio;
  - capturó bien el audio del PC.

## Carpetas
```
contrato.json        entradas y salidas del módulo
config/              ejemplo (yaml) y configuración de prueba (json)
datos_vivo/          datos en 3 capas: 01 crudo (inmutable) · 02 limpio (compartido) · 03 final (por cliente)
datos/               las bases SQLite (no va a git)
vivo/                motor: fuentes · transcribir · analizar · bus · salida/servidor.py
ventana/index.html   la ventana en vivo
pruebas/             3 pruebas y una transcripción FICTICIA (inventada, marcada como tal)
```
