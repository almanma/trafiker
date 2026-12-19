"""Transcriptor SIMULADO: entrega los segmentos de la fuente simulada respetando sus tiempos
(divididos por la velocidad). Cada frase llega dos veces: parcial (mitad del texto) y final."""
import time

from ..modelos import Segmento
from .base import Transcriptor


class TranscriptorSimulado(Transcriptor):
    proveedor = "simulado"

    def __init__(self, fuente, velocidad: float = 1.0, detener=None):
        self.fuente, self.velocidad, self.detener = fuente, velocidad, detener

    def conectar(self) -> None:
        if self.fuente.datos is None:
            self.fuente.abrir()

    def enviar(self, trozo) -> None:
        pass

    def segmentos(self):
        t0 = time.monotonic()                  # reloj de la emisión: cada frase sale a su hora, sin acumular retrasos
        for item in self.fuente.datos["segmentos"]:
            if self.detener is not None and self.detener.is_set():
                return
            espera = t0 + item["inicio_s"] / self.velocidad - time.monotonic()
            if espera > 0:
                time.sleep(espera)
            palabras = item["texto"].split()
            yield Segmento(item["inicio_s"], item["fin_s"], " ".join(palabras[: max(1, len(palabras) // 2)]),
                           item.get("hablante"), final=False)
            yield Segmento(item["inicio_s"], item["fin_s"], item["texto"], item.get("hablante"), final=True)

    def cerrar(self) -> None:
        pass
