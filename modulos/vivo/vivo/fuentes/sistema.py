"""Audio del PC: captura lo que suena en los parlantes o audífonos (loopback de Windows, vía soundcard).

Sirve para todo lo que se oiga en el equipo: Meet, Zoom, YouTube, TikTok, una emisora.
No depende de que la plataforma lo permita. Contra: el PC debe estar encendido y reproduciendo.
Reuniones: avisar a los participantes que hay una IA tomando notas (Ley 1581).
"""
import time

from ..modelos import Trozo
from .base import Fuente

FRECUENCIA = 16000


class FuenteSistema(Fuente):
    def __init__(self, dispositivo: str | None = None, trozo_s: int = 10, duracion_s: float | None = None):
        self.dispositivo, self.trozo_s, self.duracion_s = dispositivo, trozo_s, duracion_s
        self.titulo, self._grabador, self._detener = "Audio del equipo", None, False

    @staticmethod
    def listar_dispositivos() -> list[str]:
        import soundcard as sc
        return [m.name for m in sc.all_microphones(include_loopback=True) if m.isloopback]

    def abrir(self) -> None:
        import soundcard as sc
        nombre = self.dispositivo or sc.default_speaker().name
        mic = sc.get_microphone(id=nombre, include_loopback=True)
        self.titulo = f"Audio del equipo · {nombre}"
        self._grabador = mic.recorder(samplerate=FRECUENCIA, channels=1)
        self._grabador.__enter__()

    def trozos(self):
        import numpy as np
        inicio, t0 = 0.0, time.monotonic()
        while not self._detener:
            if self.duracion_s and inicio >= self.duracion_s:
                return
            datos = self._grabador.record(numframes=FRECUENCIA * self.trozo_s)
            pcm = (np.clip(datos[:, 0], -1, 1) * 32767).astype("<i2").tobytes()
            yield Trozo(inicio, pcm)
            inicio += self.trozo_s

    def cerrar(self) -> None:
        self._detener = True
        if self._grabador is not None:
            try:
                self._grabador.__exit__(None, None, None)
            except Exception:
                pass
            self._grabador = None
