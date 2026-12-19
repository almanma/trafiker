"""Whisper en el PC (faster-whisper): gratis, privado, sin internet después de bajar el modelo.

En el ThinkPad (CPU, sin tarjeta gráfica) se usa int8. Cada trozo de audio se transcribe por separado;
una palabra puede quedar partida entre dos trozos (se mide en la prueba 3).
Nota Python 3.15: faster-whisper importa PyAV (decodificar archivos), que no compila en 3.15.
Aquí no se usa (el audio llega ya decodificado por ffmpeg), así que se registra un módulo vacío.
"""
import queue
import sys
import time
import types

from ..modelos import Segmento
from .base import Transcriptor

_FIN = object()


class TranscriptorLocal(Transcriptor):
    proveedor = "whisper_local"

    def __init__(self, modelo: str = "small", idioma: str = "es", hilos: int = 0):
        self.modelo_nombre, self.idioma, self.hilos = modelo, idioma, hilos
        self.modelo, self.cola = None, queue.Queue()
        self.proveedor = f"whisper_local:{modelo}"
        self.tiempos = []   # (segundos de audio, segundos de cómputo) por trozo

    def conectar(self) -> None:
        sys.modules.setdefault("av", types.ModuleType("av"))
        from faster_whisper import WhisperModel
        self.modelo = WhisperModel(self.modelo_nombre, device="cpu", compute_type="int8", cpu_threads=self.hilos)

    def enviar(self, trozo) -> None:
        self.cola.put(trozo)

    def terminar(self) -> None:
        self.cola.put(_FIN)

    def segmentos(self):
        import numpy as np
        while True:
            trozo = self.cola.get()
            if trozo is _FIN:
                return
            audio = np.frombuffer(trozo.pcm, dtype="<i2").astype("float32") / 32768.0
            if float(np.sqrt(np.mean(audio ** 2))) < 0.004:      # silencio: no se gasta CPU
                continue
            t = time.perf_counter()
            # temperature=0 sin reintentos: con música o ruido, los reintentos de Whisper multiplican el tiempo
            # (prueba 3B, 2026-12-19). El filtro de voz (VAD) necesita onnxruntime, que no existe para Python 3.15.
            partes, _ = self.modelo.transcribe(audio, language=self.idioma, beam_size=1, vad_filter=False,
                                               condition_on_previous_text=False, temperature=0.0)
            partes = list(partes)
            self.tiempos.append((len(audio) / 16000, time.perf_counter() - t))
            for p in partes:
                texto = p.text.strip()
                if texto:
                    seg = Segmento(round(trozo.inicio_s + p.start, 2), round(trozo.inicio_s + p.end, 2), texto, None, True)
                    seg.llegada = trozo.llegada          # cuándo llegó el audio de esta frase (para medir el retraso)
                    yield seg
